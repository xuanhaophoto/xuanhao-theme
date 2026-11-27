# Đồng bộ style toàn web (bản chờ anh duyệt) — 2026-11-28

**Vì sao:** bản vuông vức hoàn toàn nhìn "gà", thiếu chuyên nghiệp; mỗi trang đặt cỡ chữ/màu/nút một kiểu. Mục tiêu: cả web nói cùng một ngôn ngữ — mềm, tròn kiểu ống kính, nhưng vẫn giữ chất máy ảnh (góc ngắm, HUD, Geist Mono cho thông số).
**Không làm:** đổi bố cục, nội dung, màu thương hiệu (kem / mực / cam #e49c23), animation riêng của từng trang.

## Hướng đã chọn: B — "ống kính tròn"
### 1. Bo góc (token `--r-*` trong tokens.css)
| Token | Giá trị | Dùng cho |
|---|---|---|
| `--r-pill` | 999px | mọi nút, chip, tab, tag, thanh tìm/lọc |
| `--r-lg` | 20px | thẻ lớn (thẻ giá, khung form, khung trình phát, ô Portfolio/album, khối Lưu ý) |
| `--r-md` | 14px | ảnh, video, thẻ nhỏ, ô "luôn đi kèm", menu thả xuống, danh sách tập |
| `--r-sm` | 10px | ô nhập, ô chọn (select), thumbnail nhỏ |
| `--r-xs` | 4px | chỉ chi tiết HUD (thanh pin, vạch playhead) |
| 50% | — | nút icon tròn, chấm REC, ô lấy nét (giữ nguyên) |
Ảnh trong khung bo: `overflow:hidden` ở khung; ảnh/video full-bleed (hero, nền) KHÔNG bo.
Góc ngắm 4 góc (viewfinder) giữ nguyên hình chữ L, chỉ ôm theo khung bo.

### 2. Nút — MỘT bộ, 3 biến thể, cùng hiệu ứng
- Cùng khung: cao 48px (nhỏ 40px trong thanh/trình phát), pill, chữ Manrope 600 14px, icon 18px, padding ngang 24px.
- Hover chung = **màn trập**: nền cam kéo từ dưới lên (đang có ở `.btn`), chữ chuyển mực, viền cam. Focus-visible giống hover.
- `Chính` (`.btn--solid`): nền mực, chữ kem — hành động ưu tiên (Đặt lịch, Gửi). `Phụ` (`.btn`): viền mảnh. `Chữ` (`.link-arrow`): gạch chân cam + mũi tên nhích.
- Nút chính trong khối/thẻ **canh giữa**; chỉ nút phụ đứng cạnh nó cùng hàng.
- Gộp: `.btn--book`, `.afbtn`, chip, pill trình phát, tab bảng giá, nút lọc portfolio → dùng bộ này (giữ riêng: vệt sáng/REC của nút Đặt lịch ở menu, 4 góc ngắm ở About nếu anh còn thích).

### 3. Thang chữ (tokens, mọi trang dùng lại — hết cỡ ghi tay)
| Token | Desktop | Dùng cho |
|---|---|---|
| `--fs-display` | 44–88px | câu lớn Hero, Câu chốt, tiêu đề đầu trang con (Bảng giá, Podcast, Portfolio, Tài nguyên, About) |
| `--fs-h2` | 34–58px | tiêu đề phần (mọi `section`) |
| `--fs-h3` | 20–24px | tiêu đề thẻ/gói/tập |
| `--fs-lead` | 20–30px | câu dẫn |
| `--fs-body` | 17px (16 điện thoại) | đoạn văn |
| `--fs-small` | 15px (14) | mô tả phụ, nút |
| `--fs-label` | 12px (11), Geist Mono, chữ hoa giãn | nhãn, HUD, số |
Cỡ lẻ (9/10/10.5/11/12.5/13/13.5…) gộp về `small` hoặc `label`. Trang có tiêu đề to hơn display (vd. chữ khổng lồ PHOTO/FILM/WEB, "Lời tự sự") là **trang trí**, được giữ.

### 4. Màu chữ
- Tiêu đề cùng cấp cùng màu: h2/h3 = `--ink`; nhãn nhỏ phía trên tiêu đề = `--label` (nâu cam); từ nhấn trong tiêu đề = `--accent`; chữ phụ = `--ink-2`. Trên nền tối: kem `#f4ebdc` (tiêu đề) / kem 70% (phụ).
- Hover thẻ: tiêu đề → cam (đang có ở Portfolio/Tài nguyên) áp cho mọi thẻ.

### 5. Font
Giữ: Manrope (mọi chữ) + Geist Mono (HUD/nhãn). Dọn các chỗ ghi `font-family` lẻ về `var(--font)` / `var(--font-mono)`.

## Thứ tự làm (mỗi đợt một commit, anh duyệt trên dev 5173/5174 rồi mới sang đợt sau)
1. Tokens + bộ nút trong `tokens.css` / `base.css` (chưa đụng từng trang).
2. Trang chủ (Hero, About, Podcast, Câu chốt, Nhiếp ảnh, Album, Quay dựng, Front-end, Bảng giá, Liên hệ, Footer/menu).
3. Bảng giá. 4. Podcast + trình phát. 5. Portfolio + album. 6. Tài nguyên + About + 404.
Mỗi đợt: đo 1746/1440/1180/920/520/390 (tràn ngang, chồng chữ, số dòng tiêu đề).

## Cần anh chốt
a) Giữ `.btn--book` (nút Đặt lịch menu có vệt sáng + chấm REC) và `.afbtn` (4 góc ngắm About) như điểm nhấn riêng, hay gộp luôn vào bộ nút chung? (Em khuyên: giữ nút Đặt lịch menu, gộp các nút còn lại.)
b) Thẻ lớn 20px hay 24px? (Em khuyên 20px.)
