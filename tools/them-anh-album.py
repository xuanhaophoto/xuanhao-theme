"""Thêm ảnh từ Source/album vào album Portfolio — BƯỚC 1: chuẩn bị ảnh.

Dùng (trong xuanhao-theme):
  python -X utf8 tools/them-anh-album.py          # xem sẽ làm gì
  python -X utf8 tools/them-anh-album.py --make   # tạo ảnh web + zoom vào Source/album/_web, ghi _web/nhap.json
Rồi BƯỚC 2: wp eval-file tools/nhap-anh-album.php  (đưa vào Thư viện WP + nối vào album)

- Thư mục "<Tên> [slug]" = album có sẵn; thư mục không có [slug] = album mới (tên = tên thư mục, thể loại = thư mục cha).
- Bỏ qua ảnh đã có trong CHÍNH album đó (so theo số ảnh trong tên file) và ảnh đã nhập lần trước (_web/da-nhap.json).
- Ảnh web: WebP rộng 2560 q85 (giống ảnh cũ). Ảnh zoom: cạnh dài 4000 q78 → "<tên>-zoom.webp".
"""
import json, os, re, subprocess, sys
from concurrent.futures import ThreadPoolExecutor

THEME = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ROOT = os.path.join(os.path.dirname(THEME), 'Source', 'album')
WEB = os.path.join(ROOT, '_web')
STATE = os.path.join(WEB, 'da-nhap.json')        # src đã nhập → tên file trên web
CUR = os.path.join(WEB, 'album-hien-tai.json')   # do nhap-anh-album.php --xuat ghi: {slug: [tên file]}, used: [tên file]
CATS = {'Chân dung': 'portrait', 'Trẻ em': 'kids', 'Sản phẩm': 'product', 'Ẩm thực': 'food', 'Nội thất': 'interior', 'Cưới': 'wedding', 'Sự kiện': 'event'}

key = lambda n: re.sub(r'[^a-z0-9]', '', os.path.splitext(n)[0].lower())
def wpname(n):  # gần giống sanitize_file_name của WP
    b = os.path.splitext(n)[0].lower()
    b = re.sub(r'[^a-z0-9]+', '-', b).strip('-')
    return b or 'anh'

def dims(p):
    s = json.loads(subprocess.run(['ffprobe', '-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height',
                                   '-of', 'json', p], capture_output=True, text=True).stdout)['streams'][0]
    return s['width'], s['height']

def conv(job):
    src, web, zoom = job['src'], os.path.join(WEB, job['name'] + '.webp'), os.path.join(WEB, job['name'] + '-zoom.webp')
    w, h = dims(src)
    run = lambda vf, q, out: subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', src, '-vf', vf, '-c:v', 'libwebp', '-quality', q, out], check=True)
    run(f'scale={min(2560, w)}:-2:flags=lanczos', '85', web)
    run(f'scale={min(4000, w)}:-2:flags=lanczos' if w >= h else f'scale=-2:{min(4000, h)}:flags=lanczos', '78', zoom)
    return os.path.getsize(web) + os.path.getsize(zoom)

def main():
    os.makedirs(WEB, exist_ok=True)
    if not os.path.exists(CUR):
        sys.exit('Thiếu _web/album-hien-tai.json → chạy trước: wp eval-file tools/nhap-anh-album.php xuat')
    cur = json.load(open(CUR, encoding='utf8'))
    done = json.load(open(STATE, encoding='utf8')) if os.path.exists(STATE) else {}
    used = set(cur['used']) | set(done.values())
    jobs, skip = [], []
    for cat in sorted(os.listdir(ROOT)):
        cdir = os.path.join(ROOT, cat)
        if cat.startswith('_') or not os.path.isdir(cdir): continue
        for al in sorted(os.listdir(cdir)):
            adir = os.path.join(cdir, al)
            if not os.path.isdir(adir): continue
            m = re.search(r'\[([a-z0-9-]+)\]\s*$', al)
            slug, title = (m.group(1), None) if m else (None, al.strip())
            have = {key(f) for f in cur['albums'].get(slug, [])} if slug else set()
            for f in sorted(os.listdir(adir), key=str.lower):
                if not f.lower().endswith(('.jpg', '.jpeg', '.png', '.webp')): continue
                src = os.path.join(adir, f)
                rel = os.path.relpath(src, ROOT).replace('\\', '/')
                if rel in done or key(f) in have: skip.append(rel); continue
                base, n = wpname(f), 2
                name = base
                while name + '.webp' in used: name = f'{base}-{n}'; n += 1
                used.add(name + '.webp')
                jobs.append({'src': src, 'rel': rel, 'name': name, 'album': slug, 'newTitle': title, 'cat': CATS.get(cat, '')})
    by = {}
    for j in jobs: by[j['album'] or 'MỚI: ' + j['newTitle']] = by.get(j['album'] or 'MỚI: ' + j['newTitle'], 0) + 1
    print(f'Ảnh mới: {len(jobs)} | bỏ qua (đã có): {len(skip)}')
    for k, v in by.items(): print(f'  {v:4d}  {k}')
    if '--make' not in sys.argv: return
    with ThreadPoolExecutor(8) as ex:
        total = sum(ex.map(conv, jobs))
    json.dump(jobs, open(os.path.join(WEB, 'nhap.json'), 'w', encoding='utf8'), ensure_ascii=False, indent=1)
    print(f'Đã tạo {len(jobs)} ảnh (web + zoom), tổng {total / 1048576:.0f}MB → {WEB}')

if __name__ == '__main__':
    main()
