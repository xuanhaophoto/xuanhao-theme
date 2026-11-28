"""Up bộ ảnh Giao ảnh lên host qua FTP (hoặc xoá bộ ảnh trên host).

Dùng (trong xuanhao-theme), sau khi chạy them-anh-giao.py:
  python -X utf8 tools/up-giao-anh.py "<thư mục JPG của khách>" <mã> --dry   # chỉ đếm
  python -X utf8 tools/up-giao-anh.py "<thư mục JPG của khách>" <mã>         # up thật (chỉ file host chưa có / khác dung lượng)
  python -X utf8 tools/up-giao-anh.py - <mã> --xoa                           # xoá cả thư mục /anh-giao/<mã>/ trên host
Ảnh nằm ở /anh-giao/<mã>/{v,t}/ ngoài Thư viện WordPress. Gốc FTP = gốc web. Host hay ngắt FTP → tự nối lại.
"""
import ftplib, os, re, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import deploy

NOINDEX = b''  # index.html rỗng: chặn liệt kê thư mục (an toàn hơn .htaccess "Options": host cấm override sẽ lỗi 500)


def reconnect():
    ftp = deploy.connect(deploy.read_env())
    ftp.cwd('/')
    return ftp


def ensure(ftp, path):
    cur = ''
    for p in [x for x in path.split('/') if x]:
        cur += '/' + p
        try:
            ftp.mkd(cur)
        except ftplib.error_perm:
            pass


def rmtree(ftp, path):
    for name, f in list(ftp.mlsd(path, facts=['type'])):
        if name in ('.', '..'):
            continue
        p = path + '/' + name
        if f.get('type') == 'dir':
            rmtree(ftp, p)
        else:
            ftp.delete(p)
    ftp.rmd(path)


def main():
    args = [a for a in sys.argv[1:] if not a.startswith('--')]
    if len(args) < 2 or not re.fullmatch(r'[a-z0-9]{12}', args[1]):
        sys.exit('Dùng: up-giao-anh.py "<thư mục JPG>" <mã> [--dry | --xoa]')
    folder, token = args
    remote = '/anh-giao/' + token
    ftp = reconnect()
    if '--xoa' in sys.argv:
        try:
            rmtree(ftp, remote)
            print(f'Đã xoá {remote} trên host.')
        except ftplib.error_perm as e:
            sys.exit(f'Không xoá được ({e}). Thư mục có thể không còn, hoặc host không cho xoá.')
        return
    local = os.path.join(folder, '_web', token)
    if not os.path.isdir(local):
        sys.exit('Chưa có thư mục _web — chạy them-anh-giao.py trước.')
    want = {}
    for d in ('v', 't'):
        for n in os.listdir(os.path.join(local, d)):
            want[f'{remote}/{d}/{n}'] = os.path.join(local, d, n)
    want[f'{remote}/manifest.json'] = os.path.join(local, 'manifest.json')
    have = {}
    for d in (remote + '/v', remote + '/t', remote):
        try:
            have[d] = {n: int(f.get('size', -1)) for n, f in ftp.mlsd(d, facts=['size'])}
        except ftplib.error_perm:
            have[d] = {}
    todo = [(r, l) for r, l in want.items() if have[os.path.dirname(r).replace('\\', '/')].get(os.path.basename(r)) != os.path.getsize(l)]
    mb = sum(os.path.getsize(l) for _, l in todo) / 1048576
    print(f'Tổng {len(want)} file, host đã có {len(want) - len(todo)}, cần up {len(todo)} ({mb:.0f}MB)')
    if '--dry' in sys.argv:
        return
    ensure(ftp, remote + '/v'); ensure(ftp, remote + '/t')
    for base in ('/anh-giao', remote):  # không cho liệt kê thư mục
        try:
            from io import BytesIO
            ftp.storbinary(f'STOR {base}/index.html', BytesIO(NOINDEX))
        except ftplib.error_perm:
            pass
    for i, (r, l) in enumerate(todo, 1):
        for tries in range(5):
            try:
                with open(l, 'rb') as fh:
                    ftp.storbinary('STOR ' + r, fh)
                break
            except (EOFError, OSError, ftplib.error_temp) as e:
                print(f'  mất kết nối ({type(e).__name__}) ở {r}, nối lại…', flush=True)
                try: ftp.close()
                except Exception: pass
                ftp = reconnect()
        else:
            sys.exit(f'Up không được {r} sau 5 lần')
        if i % 50 == 0:
            print(f'… {i}/{len(todo)}', flush=True)
    # ảnh anh đã bỏ khỏi thư mục máy → xoá luôn trên host (không còn hiện trong lưới của khách)
    gone = [f'{d}/{n}' for d in (remote + '/v', remote + '/t') for n in have.get(d, {}) if n not in ('.', '..') and f'{d}/{n}' not in want]
    for r in gone:
        try: ftp.delete(r)
        except ftplib.error_perm: pass
    if gone: print(f'Đã xoá {len(gone)} file thừa trên host')
    print(f'Xong: up {len(todo)} file. Link khách: https://xuanhaophoto.com/giao-anh/{token}/')
    ftp.quit()


if __name__ == '__main__':
    main()
