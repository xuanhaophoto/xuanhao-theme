"""Kiểm tra trước khi up host (Maika tự chạy; hook của Claude Code cũng gọi trước `tools/deploy.py`).

Dùng (trong thư mục xuanhao-theme):
  python -X utf8 tools/kiem-truoc-up.py          # chạy các phép kiểm, in kết quả
  python -X utf8 tools/kiem-truoc-up.py --hook   # chế độ hook: đọc lệnh Bash từ stdin, chỉ kiểm khi lệnh là up code thật

Kiểm: git sạch · ghi chú CSS /* */ khớp · JSON i18n đúng cú pháp · PHP không lỗi cú pháp ·
các trang chính trên dev trả 200 (bỏ qua nếu dev đang tắt) · nhắc ảnh/video mới phải up riêng.
Lỗi nặng → mã thoát 2 (hook chặn lệnh up). Cảnh báo → vẫn cho up.
"""
import glob, json, os, re, subprocess, sys, urllib.error, urllib.request

THEME = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PHP = os.path.expandvars(r'%APPDATA%\Local\lightning-services\php-8.4.4+2\bin\win64\php.exe')
DEV = 'http://localhost:5174'
PAGES = ['/', '/miracle-glow/', '/game/', '/about/', '/bang-gia/', '/podcast/', '/portfolio/', '/nhiep-anh/', '/quay-dung/',
         '/thiet-ke-website/', '/en/', '/ja/']
SKIP = ('node_modules', 'dist', '.git')


def git(*a):
    r = subprocess.run(['git', *a], cwd=THEME, capture_output=True, text=True, encoding='utf8', errors='replace')
    return r.stdout.strip()


def files(pattern):
    return [p for p in glob.glob(os.path.join(THEME, pattern), recursive=True)
            if not any(s in p.replace('\\', '/').split('/') for s in SKIP)]


def check():
    errs, warns = [], []

    dirty = git('status', '--porcelain')
    if dirty:
        errs.append('Git chưa sạch (deploy.py sẽ từ chối):\n    ' + dirty.replace('\n', '\n    '))

    for p in files('src/**/*.css'):
        t = open(p, encoding='utf8').read()
        a, b = t.count('/*'), t.count('*/')
        if a != b:
            errs.append(f'CSS ghi chú lệch ({a} "/*" vs {b} "*/"): {os.path.relpath(p, THEME)}')

    for p in files('i18n/*.json'):
        try:
            json.load(open(p, encoding='utf8'))
        except Exception as e:
            errs.append(f'JSON hỏng {os.path.relpath(p, THEME)}: {e}')

    if os.path.exists(PHP):
        for p in files('**/*.php'):
            r = subprocess.run([PHP, '-n', '-l', p], capture_output=True, text=True, encoding='utf8', errors='replace')
            if r.returncode:
                errs.append(f'PHP lỗi cú pháp {os.path.relpath(p, THEME)}: {(r.stdout + r.stderr).strip()[:300]}')
    else:
        warns.append('Không thấy php.exe của LocalWP → bỏ qua kiểm PHP')

    def code(url):
        try:
            return urllib.request.urlopen(url, timeout=20).status
        except urllib.error.HTTPError as e:
            return e.code
        except Exception:
            return None

    if code(DEV + '/') is None:
        warns.append('Dev 5174 đang tắt → chưa kiểm trang 200 (mở Local + Start site rồi chạy lại nếu muốn)')
    else:
        bad = [f'{u} → {c}' for u in PAGES if (c := code(DEV + u)) != 200]
        if bad:
            errs.append('Trang không trả 200 trên dev: ' + ', '.join(bad))
        if code(DEV + '/giao-anh/khongcomanay0/') != 404:
            errs.append('Giao ảnh: mã sai không trả 404')
        if code(DEV + '/khong-co-trang-nay-xh/') != 404:
            errs.append('Trang không tồn tại không trả 404')

    tags = [t for t in git('tag', '--list', 'host-*', '--sort=-creatordate').splitlines() if t]
    if tags:
        media = [f for f in git('diff', '--name-only', tags[0], 'HEAD', '--', 'public/img', 'public/video').splitlines() if f]
        if media:
            warns.append(f'Ảnh/video mới so với {tags[0]} — deploy.py KHÔNG chép, phải up riêng qua FTP:\n    '
                         + '\n    '.join(media))
    return errs, warns


def main():
    if '--hook' in sys.argv:
        try:
            cmd = json.load(sys.stdin).get('tool_input', {}).get('command', '')
        except Exception:
            return 0
        run = re.search(r'python[^|;&\n]*deploy\.py[^|;&\n]*', cmd)  # chỉ lệnh CHẠY deploy.py (grep/đọc file thì bỏ qua)
        if not run or re.search(r'--(dry|zip|media|version)\b', run.group(0)):
            return 0
    errs, warns = check()
    for w in warns:
        print('⚠ ' + w, file=sys.stderr)
    for e in errs:
        print('✗ ' + e, file=sys.stderr)
    if errs:
        print(f'KIỂM TRƯỚC KHI UP: {len(errs)} lỗi → chặn up host. Sửa xong chạy lại.', file=sys.stderr)
        return 2
    print('KIỂM TRƯỚC KHI UP: đạt' + (f' ({len(warns)} cảnh báo)' if warns else ''), file=sys.stderr)
    return 0


if __name__ == '__main__':
    sys.exit(main())
