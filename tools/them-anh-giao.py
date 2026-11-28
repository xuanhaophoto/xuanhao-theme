"""Làm bản xem cho một bộ ảnh giao khách (Giao ảnh).

Dùng (trong xuanhao-theme):
  python -X utf8 tools/them-anh-giao.py "<thư mục JPG của khách>" <mã 12 ký tự lấy từ wp-admin → Giao ảnh>
Ra: <thư mục>/_web/<mã>/v/*.jpg (cạnh dài 1920, bản xem + tải), t/*.jpg (cạnh dài 600, cho lưới), manifest.json.
Giữ NGUYÊN tên file (chỉ đổi đuôi thành .jpg); bỏ thông tin EXIF/GPS; ảnh xoay đúng chiều theo EXIF.
Dừng nếu hai ảnh trùng tên sau khi đổi đuôi (host phân biệt hoa/thường, Windows thì không).
Dùng ffmpeg (đã có sẵn; máy này không có Pillow), giống them-anh-album.py.
"""
import json, os, re, subprocess, sys
from concurrent.futures import ThreadPoolExecutor

LONG_V, LONG_T = 1920, 600
Q_V, Q_T = '4', '5'  # chất lượng JPEG của ffmpeg (số nhỏ = đẹp hơn); 4 ≈ 300–400KB ở 1920px


def make(src, out, long_side, q):
    vf = f"scale=w='min({long_side},iw)':h='min({long_side},ih)':force_original_aspect_ratio=decrease"
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', src, '-vf', vf, '-q:v', q, '-map_metadata', '-1', out], check=True)


def size(path):
    r = subprocess.run(['ffprobe', '-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height', '-of', 'csv=p=0:s=x', path],
                       capture_output=True, text=True, check=True)
    w, h = r.stdout.strip().split('x')
    return int(w), int(h)


def main():
    if len(sys.argv) < 3 or not re.fullmatch(r'[a-z0-9]{12}', sys.argv[2]):
        sys.exit('Dùng: them-anh-giao.py "<thư mục JPG>" <mã 12 ký tự a-z0-9>')
    folder, token = sys.argv[1], sys.argv[2]
    srcs = sorted(f for f in os.listdir(folder) if re.search(r'\.jpe?g$', f, re.I) and os.path.isfile(os.path.join(folder, f)))
    if not srcs:
        sys.exit('Không thấy file JPG nào trong thư mục.')
    bad = [f for f in srcs if '%' in f]
    if bad:
        sys.exit('Tên file có dấu % (ffmpeg hiểu nhầm): ' + ', '.join(bad[:5]) + ' — đổi tên rồi chạy lại.')
    names = {}
    for f in srcs:
        n = os.path.splitext(f)[0] + '.jpg'
        if n in names:
            sys.exit(f'Trùng tên sau khi đổi đuôi: {names[n]} và {f}. Đổi tên một trong hai rồi chạy lại.')
        names[n] = f
    lower = {}
    for n in names:
        if n.lower() in lower:
            sys.exit(f'Trùng tên (chỉ khác hoa/thường): {lower[n.lower()]} và {n}. Đổi tên một trong hai rồi chạy lại.')
        lower[n.lower()] = n
    out = os.path.join(folder, '_web', token)
    for d in ('v', 't'):
        os.makedirs(os.path.join(out, d), exist_ok=True)

    def job(item):
        n, f = item
        src = os.path.join(folder, f)
        make(src, os.path.join(out, 'v', n), LONG_V, Q_V)
        make(src, os.path.join(out, 't', n), LONG_T, Q_T)
        return n, size(os.path.join(out, 't', n))

    with ThreadPoolExecutor(max_workers=min(8, os.cpu_count() or 4)) as ex:
        res = list(ex.map(job, names.items()))
    manifest = {n: list(wh) for n, wh in res}
    with open(os.path.join(out, 'manifest.json'), 'w', encoding='utf8') as fh:
        json.dump(manifest, fh, ensure_ascii=False)
    mb = sum(os.path.getsize(os.path.join(out, d, n)) for n in names for d in ('v', 't')) / 1048576
    print(f'Xong {len(names)} ảnh → {out} ({mb:.0f}MB). Bước sau: python -X utf8 tools/up-giao-anh.py "{folder}" {token}')


if __name__ == '__main__':
    main()
