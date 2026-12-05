# Sinh mẫu 3 phương án thanh kéo + tiêu đề mục (chạy: python ve.py)
F = '../../../node_modules/'
def face(fam, path, w, rng):
    return f"@font-face{{font-family:'{fam}';src:url('{F}{path}') format('woff2');font-weight:{w};unicode-range:{rng}}}"
VI = 'U+0102-0103,U+0110-0111,U+0128-0129,U+0168-0169,U+01A0-01A1,U+01AF-01B0,U+0300-0301,U+0303-0304,U+0308-0309,U+0323,U+0329,U+1EA0-1EF9,U+20AB'
LA = 'U+0000-00FF,U+2000-206F,U+2212'
fonts = ''.join(face('M', f'@fontsource-variable/manrope/files/manrope-{s}-wght-normal.woff2', '200 800', r) for s, r in (('latin', LA), ('vietnamese', VI)))
fonts += face('G', '@fontsource/geist-mono/files/geist-mono-latin-500-normal.woff2', 500, LA)

ROWS = [('Thon mặt', 35), ('Gọt hàm V-Line', 0), ('Gò má', -20), ('Đầy thái dương', 0), ('Chiều dài cằm', 12)]
ONE_WAY = {'Thon mặt', 'Gọt hàm V-Line'}
def row(name, v, kind):
    lo = 0 if name in ONE_WAY else -100
    pos = (v - lo) / (100 - lo) * 100
    zero = (0 - lo) / (100 - lo) * 100
    a, b = sorted((zero, pos))
    val = f'+{v}' if v > 0 and lo < 0 else str(v)
    lit = ' lit' if v else ''
    tr = f'<span class="tr"><i class="fill" style="left:{a}%;width:{b-a}%"></i><i class="zero" style="left:{zero}%"></i><i class="kn" style="left:{pos}%"></i></span>'
    return f'<div class="row{lit}"><label>{name}</label><output>{val}</output>{tr}</div>'
def panel(kind, title, desc):
    rows = ''.join(row(n, v, kind) for n, v in ROWS)
    heads = lambda t, n='': f'<div class="head"><b>{t}</b>{n}<s></s></div>'
    return f'''<figure><figcaption><strong>{title}</strong><span>{desc}</span></figcaption>
<div class="panel {kind}"><div class="seg"><b class="on">Ngũ quan</b><b>Vóc dáng</b></div>
<section class="open">{heads('Dáng mặt', '<em>3</em>')}<div class="body">{rows}</div></section>
<section>{heads('Mắt')}</section><section>{heads('Mũi')}</section><section>{heads('Môi &amp; miệng')}</section></div></figure>'''

css = '''
*{box-sizing:border-box;margin:0}
body{background:#0e0b16;color:#e4ddf6;font-family:M;padding:28px;width:1056px}
main{display:flex;gap:30px}
figure{width:312px}
figcaption{height:62px;display:flex;flex-direction:column;gap:5px}
figcaption strong{font-size:17px;font-weight:800}
figcaption span{font-size:12px;color:#a79fc0;line-height:1.45}
.panel{background:#1e1929;border:1px solid #2f2840;border-radius:16px;padding:14px;height:640px}
.seg{display:grid;grid-template-columns:1fr 1fr;gap:3px;padding:3px;border-radius:10px;background:#15111f;margin-bottom:12px}
.seg b{font-size:13px;font-weight:600;text-align:center;padding:8px;border-radius:8px;color:#a79fc0}
.seg b.on{background:#352c4b;color:#fff}
.head{display:flex;align-items:center;gap:8px;height:44px;white-space:nowrap}
.head b{font-size:14px;font-weight:700}
.head em{font:500 11px/18px G;font-style:normal;color:#c7a9ff;background:#33284d;border-radius:9px;min-width:18px;text-align:center}
.head s{margin-left:auto;width:8px;height:8px;border-right:2px solid #9b92b5;border-bottom:2px solid #9b92b5;transform:rotate(45deg) translate(-2px,-2px)}
.open .head s{transform:rotate(225deg) translate(-2px,-2px)}
label{font-size:13px;font-weight:500;color:#cfc8e4;white-space:nowrap}
output{font:500 12px G;color:#8f87a8;text-align:right}
.lit label{color:#fff}.lit output{color:#c7a9ff}
.tr{position:relative;display:block;height:3px;border-radius:3px;background:#40374f}
.fill{position:absolute;top:0;height:100%;border-radius:3px;background:#a97dff}
.zero{position:absolute;top:-3px;width:1px;height:9px;background:#6d6385}
.kn{position:absolute;top:50%;translate:-50% -50%}

/* A */
.a section{border-top:1px solid #2f2840}
.a .row{display:grid;grid-template-columns:1fr auto;row-gap:11px;padding:7px 0 11px}
.a .tr{grid-column:1/-1}
.a .kn{width:13px;height:13px;border-radius:50%;background:#f4f1fc;box-shadow:0 1px 4px #0009}
.a .body{padding-bottom:8px}

/* B */
.b section{margin-bottom:6px;border-radius:10px;overflow:hidden;background:#251f33}
.b .head{height:38px;padding:0 12px}
.b .open .head{background:#322a45}
.b .body{padding:6px 12px 8px}
.b .row{display:grid;grid-template-columns:104px 1fr 30px;grid-template-areas:"l t o";column-gap:10px;align-items:center;height:36px}
.b label{grid-area:l;font-size:12px}.b output{grid-area:o}.b .tr{grid-area:t;height:2px}
.b .kn{width:11px;height:11px;border-radius:50%;background:#1e1929;border:2px solid #e9e3fa}
.b .lit .kn{background:#a97dff;border-color:#fff}

/* C */
.c section{margin-bottom:8px;border-radius:12px;border:1px solid #312944}
.c .head{padding:0 12px;position:relative}
.c .open{background:#241e33;border-color:#4a3b6e}
.c .open .head::before{content:"";position:absolute;left:-1px;top:11px;bottom:11px;width:3px;border-radius:0 3px 3px 0;background:linear-gradient(#c9a5ff,#e58fd0)}
.c .body{padding:0 12px 8px}
.c .row{display:grid;grid-template-columns:1fr auto;row-gap:11px;padding:7px 0 11px}
.c .tr{grid-column:1/-1}
.c .fill{background:linear-gradient(90deg,#8f5cfa,#d08be8)}
.c .kn{width:12px;height:18px;background:linear-gradient(135deg,#fff 0 35%,#c9a5ff 35% 65%,#9a68f5 65%);clip-path:polygon(50% 0,100% 32%,100% 68%,50% 100%,0 68%,0 32%)}
'''
html = f'<!doctype html><meta charset="utf-8"><title>Mẫu thanh kéo</title><style>{fonts}{css}</style><main>' + \
  panel('a', 'A · Studio sạch', 'Kiểu Lightroom: nút tròn trắng, rãnh mảnh, mục chia bằng đường kẻ.') + \
  panel('b', 'B · Gọn một hàng', 'Tên, thanh, số cùng một hàng: thấy nhiều thanh hơn, ít phải cuộn.') + \
  panel('c', 'C · Glow tiết chế', 'Giữ chất pha lê: núm cắt giác nhỏ, bỏ tia sét và hạt sáng.') + '</main>'
open('index.html', 'w', encoding='utf-8').write(html)
