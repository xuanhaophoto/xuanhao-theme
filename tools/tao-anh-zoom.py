import glob, json, os, re, subprocess, sys
from concurrent.futures import ThreadPoolExecutor
SRC = r'F:/Claude AI phim/XuanHao-Website/Source'
U = os.path.expanduser('~/Local Sites/xuanhao/app/public/wp-content/uploads')
LONG = 4000

def dims(p):
    s = json.loads(subprocess.run(['ffprobe', '-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height',
                                   '-of', 'json', p], capture_output=True, text=True).stdout)['streams'][0]
    return s['width'], s['height']

key = lambda p: re.sub(r'[^a-z0-9]', '', os.path.splitext(os.path.basename(p))[0].lower())
src = {}
for p in glob.glob(SRC + '/portfolio/**/*.jp*g', recursive=True):
    src.setdefault(key(p), p)
att = [p for p in glob.glob(U + '/**/*.webp', recursive=True)
       if not re.search(r'-(\d+x\d+|zoom)\.webp$', p) and 'podcast' not in os.path.basename(p)]

def job(a):
    s = src.get(key(a))
    if not s: return ('THIẾU GỐC', a, 0)
    w, h = dims(s); aw, ah = dims(a)
    if abs(w / h - aw / ah) > 0.01: return ('LỆCH KHUNG', a, 0)
    out = a[:-5] + '-zoom.webp'
    vf = f'scale={min(LONG, w)}:-2:flags=lanczos' if w >= h else f'scale=-2:{min(LONG, h)}:flags=lanczos'
    if '--make' in sys.argv:
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', s, '-vf', vf, '-c:v', 'libwebp', '-quality', '78', out], check=True)
        return ('OK', a, os.path.getsize(out))
    return ('SẼ LÀM', a, 0)

with ThreadPoolExecutor(8) as ex:
    res = list(ex.map(job, att))
ok = [r for r in res if r[0] in ('OK', 'SẼ LÀM')]
print('tổng', len(att), '| làm', len(ok), '| tổng dung lượng', sum(r[2] for r in ok) // 1048576, 'MB',
      '| lớn nhất', max((r[2] for r in ok), default=0) // 1024, 'KB')
for r in res:
    if r[0] not in ('OK', 'SẼ LÀM'): print(r[0], os.path.basename(r[1]))
