"""Up file ảnh Portfolio lên host qua FTP (chỉ file host CHƯA có), rồi up uploads/xh-sync/portfolio.json.

Dùng (trong xuanhao-theme), sau khi chạy `wp eval-file tools/xuat-dong-bo.php`:
  python -X utf8 tools/up-portfolio.py --dry   # chỉ đếm sẽ up gì
  python -X utf8 tools/up-portfolio.py         # up thật
Gồm: mọi file của ảnh trong album (bản chính + các cỡ + -zoom.webp), ảnh zoom trang chủ (public/img/photo/*-zoom.webp → /img/photo/).
Rồi vào wp-admin host → Album → Đồng bộ từ máy → Xem trước → Áp dụng.
"""
import json, os, sys, ftplib, posixpath
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import deploy

THEME = deploy.THEME
UP = os.path.expanduser('~/Local Sites/xuanhao/app/public/wp-content/uploads')


def files():
    d = json.load(open(os.path.join(UP, 'xh-sync', 'portfolio.json'), encoding='utf8'))
    out = {}
    for a in d['attachments']:
        rel = a['file']; folder = posixpath.dirname(rel)
        names = [posixpath.basename(rel), posixpath.splitext(posixpath.basename(rel))[0] + '-zoom.webp']
        names += [s['file'] for s in (a['meta'] or {}).get('sizes', {}).values()]
        for n in names:
            loc = os.path.join(UP, folder, n)
            if os.path.exists(loc): out[f'/wp-content/uploads/{folder}/{n}'] = loc
    for n in os.listdir(os.path.join(THEME, 'public', 'img', 'photo')):
        if n.endswith('-zoom.webp'): out[f'/img/photo/{n}'] = os.path.join(THEME, 'public', 'img', 'photo', n)
    return out


def main():
    want = files()
    ftp = deploy.connect(deploy.read_env())
    ftp.cwd('/')
    have = {}  # thư mục → {tên: dung lượng} (so cả dung lượng: file up dở khi đứt mạng sẽ được up lại)
    for d in sorted({posixpath.dirname(r) for r in want}):
        try: have[d] = {n: int(f.get('size', -1)) for n, f in ftp.mlsd(d, facts=['size'])}
        except ftplib.error_perm: have[d] = {}
    todo = [(r, l) for r, l in want.items() if have[posixpath.dirname(r)].get(posixpath.basename(r)) != os.path.getsize(l)]
    size = sum(os.path.getsize(l) for _, l in todo)
    print(f'Tổng {len(want)} file, host đã có {len(want) - len(todo)}, cần up {len(todo)} ({size / 1048576:.0f}MB)')
    if '--dry' in sys.argv: return
    for i, (r, l) in enumerate(todo, 1):
        for tries in range(5):  # host hay ngắt kết nối giữa chừng → nối lại rồi up lại file đó
            try:
                with open(l, 'rb') as fh:
                    ftp.storbinary('STOR ' + r, fh)
                break
            except (EOFError, OSError, ftplib.error_temp) as e:
                print(f'  mất kết nối ({type(e).__name__}) ở {r}, nối lại…', flush=True)
                try: ftp.close()
                except Exception: pass
                ftp = deploy.connect(deploy.read_env()); ftp.cwd('/')
        else:
            sys.exit(f'Up không được {r} sau 5 lần')
        if i % 100 == 0: print(f'… {i}/{len(todo)}', flush=True)
    try: ftp.mkd('/wp-content/uploads/xh-sync')
    except ftplib.error_perm: pass
    with open(os.path.join(UP, 'xh-sync', 'portfolio.json'), 'rb') as fh:
        ftp.storbinary('STOR /wp-content/uploads/xh-sync/portfolio.json', fh)
    print(f'Xong: up {len(todo)} file + portfolio.json')
    ftp.quit()


if __name__ == '__main__':
    main()
