"""Up theme lên host bằng FTP (chỉ file đã đổi).

Dùng (chạy trong thư mục xuanhao-theme):
  python -X utf8 tools/deploy.py                 # build + up bản hiện tại (git phải sạch)
  python -X utf8 tools/deploy.py --dry           # chỉ liệt kê sẽ up/xoá gì, không đụng host
  python -X utf8 tools/deploy.py --version TAG   # up lại 1 bản cũ trong git (quay lại phiên bản)
  python -X utf8 tools/deploy.py --zip           # chỉ đóng zip (thư mục gốc xuanhao/) để up tay

Tài khoản FTP đọc từ ../deploy/ftp.env (NGOÀI git, anh tự điền):
  FTP_HOST=...   FTP_USER=...   FTP_PASS=...
  FTP_DIR=/      (thư mục theme trên host; tài khoản FTP riêng trỏ thẳng vào themes/xuanhao thì để /)
  FTP_TLS=1      (1 = FTP bảo mật; chỉ đặt 0 nếu host không hỗ trợ)
Trên host lưu danh sách file + mã băm ở .xh-deploy.json để lần sau chỉ up file đổi và xoá file cũ thừa.
"""
import argparse, datetime, ftplib, hashlib, io, json, os, shutil, ssl, subprocess, sys, tempfile, time, zipfile

THEME = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ROOT = os.path.dirname(THEME)
ENV = os.path.join(ROOT, 'deploy', 'ftp.env')
SKIP_DIRS = {'node_modules', 'src', 'docs', 'public', '.superpowers', 'tools', '.git'}
SKIP_FILES = {'hot', 'hot.off', 'package.json', 'package-lock.json', 'vite.config.js', '.gitignore', 'README.md'}
STATE = '.xh-deploy.json'


def run(cmd, cwd):
    print('>', ' '.join(cmd))
    r = subprocess.run(cmd, cwd=cwd, shell=(os.name == 'nt'), capture_output=True, text=True, encoding='utf8', errors='replace')
    if r.returncode:
        print(r.stdout[-3000:], r.stderr[-3000:]); sys.exit('Lỗi khi chạy: ' + ' '.join(cmd))
    return r.stdout


def collect(src):
    files = {}
    for root, dirs, names in os.walk(src):
        rel = os.path.relpath(root, src)
        if rel == '.':
            dirs[:] = [d for d in dirs if d not in SKIP_DIRS]
        for f in names:
            if rel == '.' and f in SKIP_FILES:
                continue
            p = os.path.join(root, f)
            r = os.path.relpath(p, src).replace('\\', '/')
            with open(p, 'rb') as fh:
                files[r] = hashlib.sha1(fh.read()).hexdigest()
    return files


def prepare(version):
    """Trả về thư mục nguồn đã build. version=None → thư mục theme hiện tại."""
    if not version:
        dirty = run(['git', 'status', '--porcelain'], THEME).strip()
        if dirty:
            sys.exit('Còn thay đổi chưa lưu bản (git commit) — lưu bản trước rồi mới up:\n' + dirty)
        run(['npm', 'run', 'build'], THEME)
        return THEME, run(['git', 'rev-parse', '--short', 'HEAD'], THEME).strip()
    tmp = os.path.join(tempfile.gettempdir(), 'xh-deploy-' + version.replace('/', '-'))
    if os.path.exists(tmp):
        run(['git', 'worktree', 'remove', '--force', tmp], THEME)
    run(['git', 'worktree', 'add', '--detach', tmp, version], THEME)
    subprocess.run(['cmd', '/c', 'mklink', '/J', os.path.join(tmp, 'node_modules'), os.path.join(THEME, 'node_modules')], capture_output=True)
    run(['npm', 'run', 'build'], tmp)
    return tmp, version


def make_zip(src, files):
    out = os.path.join(ROOT, 'deploy', 'xuanhao-theme-' + datetime.datetime.now().strftime('%Y-%m-%d-%H%M') + '.zip')
    with zipfile.ZipFile(out, 'w', zipfile.ZIP_DEFLATED) as z:
        for r in sorted(files):
            z.write(os.path.join(src, r), 'xuanhao/' + r)
    print('Đã đóng zip:', out, len(files), 'file')


def read_env():
    if not os.path.exists(ENV):
        sys.exit('Chưa có ' + ENV + ' (anh điền tài khoản FTP vào đó).')
    env = {}
    for line in open(ENV, encoding='utf8'):
        line = line.strip()
        if line and not line.startswith('#') and '=' in line:
            k, v = line.split('=', 1); env[k.strip()] = v.strip()
    for k in ('FTP_HOST', 'FTP_USER', 'FTP_PASS'):
        if not env.get(k):
            sys.exit('Thiếu ' + k + ' trong ' + ENV)
    return env


def connect(env):
    if env.get('FTP_TLS', '1') != '0':
        ctx = ssl.create_default_context()
        if env.get('FTP_TLS_NOVERIFY') == '1':
            ctx.check_hostname = False; ctx.verify_mode = ssl.CERT_NONE
        ftp = ftplib.FTP_TLS(env['FTP_HOST'], timeout=60, context=ctx)
        ftp.login(env['FTP_USER'], env['FTP_PASS']); ftp.prot_p()
    else:
        ftp = ftplib.FTP(env['FTP_HOST'], timeout=60)
        ftp.login(env['FTP_USER'], env['FTP_PASS'])
    ftp.encoding = 'utf-8'
    d = env.get('FTP_DIR', '/') or '/'
    ftp.cwd(d)
    return ftp


def remote_state(ftp):
    buf = io.BytesIO()
    try:
        ftp.retrbinary('RETR ' + STATE, buf.write)
        return json.loads(buf.getvalue().decode('utf8'))
    except ftplib.error_perm:
        return None


def ensure_dirs(ftp, path, made):
    parts = path.split('/')[:-1]
    for i in range(1, len(parts) + 1):
        d = '/'.join(parts[:i])
        if d in made:
            continue
        try:
            ftp.mkd(d)
        except ftplib.error_perm:
            pass
        made.add(d)


def order(r):
    # Bản build mới (assets có mã băm) lên trước, manifest + PHP lên sau cùng để trang không gọi file chưa có.
    if r.startswith('dist/assets/'):
        return 0
    if r.endswith('manifest.json'):
        return 2
    if r.endswith('.php'):
        return 3
    return 1


def media(dry):
    """Up video podcast (public/video/podcast/tap-N.mp4|m4a) lên /video/podcast của host — chỉ file chưa có hoặc khác dung lượng."""
    src = os.path.join(THEME, 'public', 'video', 'podcast')
    files = sorted(f for f in os.listdir(src) if f.startswith('tap-') and f.endswith(('.mp4', '.m4a')))
    env = read_env()
    env['FTP_DIR'] = '/'
    ftp = connect(env)
    for d in ('video', 'video/podcast'):
        try:
            ftp.mkd(d)
        except ftplib.error_perm:
            pass
    ftp.cwd('/video/podcast')
    ftp.voidcmd('TYPE I')
    todo = []
    for f in files:
        size = os.path.getsize(os.path.join(src, f))
        try:
            same = ftp.size(f) == size
        except ftplib.error_perm:
            same = False
        if not same:
            todo.append((f, size))
    print(f'{len(files)} file trên máy, cần up {len(todo)} file ({sum(s for _, s in todo) // 1048576} MB).')
    if dry:
        for f, s in todo: print('  up', f, s // 1048576, 'MB')
        ftp.quit(); return
    for k, (f, s) in enumerate(todo, 1):
        for t in range(5):
            try:
                with open(os.path.join(src, f), 'rb') as fh:
                    ftp.storbinary('STOR ' + f, fh, blocksize=1 << 20)
                break
            except (EOFError, OSError, ftplib.error_temp) as x:
                print(f'  (mất kết nối {type(x).__name__}, nối lại)')
                time.sleep(3)
                try:
                    ftp.close()
                except Exception:
                    pass
                ftp = connect(env); ftp.cwd('/video/podcast')
        else:
            sys.exit('Không up được ' + f)
        print(f'  [{k}/{len(todo)}] {f} {s // 1048576} MB')
    ftp.quit()
    print('XONG video.')


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--dry', action='store_true')
    ap.add_argument('--zip', action='store_true')
    ap.add_argument('--media', action='store_true', help='up video podcast')
    ap.add_argument('--version')
    a = ap.parse_args()
    if a.media:
        media(a.dry); return

    src, ver = prepare(a.version)
    files = collect(src)
    if a.zip:
        make_zip(src, files); return

    env = read_env()
    ftp = connect(env)
    old = remote_state(ftp)
    old_files = (old or {}).get('files', {})
    up = sorted([r for r, h in files.items() if old_files.get(r) != h], key=lambda r: (order(r), r))
    rm = sorted(r for r in old_files if r not in files)
    print(f'Bản trên host: {(old or {}).get("version", "chưa rõ (lần đầu)")} → bản này: {ver}')
    print(f'Sẽ up {len(up)} file, xoá {len(rm)} file cũ.')
    if a.dry:
        for r in up[:60]: print('  up ', r)
        for r in rm[:60]: print('  xoá', r)
        ftp.quit(); return

    made = set()
    conn = [ftp]

    def do(fn):
        # Host hay ngắt kết nối giữa chừng → kết nối lại và thử lại (tối đa 5 lần).
        for t in range(5):
            try:
                return fn(conn[0])
            except (EOFError, OSError, ftplib.error_temp) as x:
                print(f'  (mất kết nối: {type(x).__name__}, nối lại lần {t + 1})')
                try:
                    conn[0].close()
                except Exception:
                    pass
                time.sleep(2 + t * 3)
                conn[0] = connect(env)
        sys.exit('Không up được sau 5 lần thử.')

    for i, r in enumerate(up, 1):
        def put(f, r=r):
            ensure_dirs(f, r, made)
            with open(os.path.join(src, r), 'rb') as fh:
                f.storbinary('STOR ' + r, fh)
        do(put)
        if i % 50 == 0 or i == len(up):
            print(f'  đã up {i}/{len(up)}')
    for r in rm:
        def dele(f, r=r):
            try:
                f.delete(r)
            except ftplib.error_perm:
                pass
        do(dele)
    state = {'version': ver, 'time': datetime.datetime.now().isoformat(timespec='seconds'), 'files': files}
    do(lambda f: f.storbinary('STOR ' + STATE, io.BytesIO(json.dumps(state).encode('utf8'))))
    try:
        conn[0].quit()
    except Exception:
        pass

    tag = 'host-' + datetime.datetime.now().strftime('%Y-%m-%d-%H%M')
    subprocess.run(['git', 'tag', '-f', tag, ver if a.version else 'HEAD'], cwd=THEME, capture_output=True)
    if a.version:
        subprocess.run(['git', 'worktree', 'remove', '--force', src], cwd=THEME, capture_output=True)
    print('XONG. Đánh dấu bản đang chạy trên host:', tag)


if __name__ == '__main__':
    main()
