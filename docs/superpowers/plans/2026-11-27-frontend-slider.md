# Front-end "Thiết kế ↔ Trang thật" Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans (làm tại chỗ, không subagent — anh Hào dặn).

**Goal:** Thay "ống kính soi" ở phần Front-end trang chủ bằng sân khấu rộng có thanh trượt Thiết kế ↔ Trang thật.

**Architecture:** Cùng một ảnh `fe-live-1440.webp` xếp 2 lớp trong `.fx__view`; lớp trên là "bản thiết kế" (CSS filter xám + lưới + SVG/HTML nhãn đo) bị `clip-path: inset(0 X% 0 0)` theo biến `--p` (0–100). JS chỉ đặt `--p`.

**Tech Stack:** WordPress theme, Vite, GSAP (đã có), CSS thuần, pointer events.

**Spec:** `docs/superpowers/specs/2026-11-27-frontend-slider-design.md`

## Global Constraints
- Không gắn hiệu ứng vào cuộn (không pin/scrub); chỉ tự chạy 1 vòng khi vào khung, rồi khi khách kéo.
- Không `max-width` lên `.section`; dùng `padding-inline: max(var(--pad-x), calc((100% - 1280px)/2))`.
- Tiêu đề line-height ≥ 1.32; `.sec-icon .ico` thu về cỡ chữ.
- Màu: nền kem, vàng `var(--accent)`; font `--font-mono` cho nhãn code.
- Chữ mới → `i18n/en.json` + `ja.json`. Không thêm thư viện.
- Xem trên dev 5174, không build, không up host. Mỗi việc một commit.

## Review Focus
- Chạm dọc để cuộn trang không bị thanh nuốt (`touch-action: pan-y` trên stage, kéo ngang mới đổi `--p`).
- `prefers-reduced-motion`: không tự chạy vòng, thanh đứng ở 50%.
- Kéo ra ngoài khung / thả chuột ngoài khung vẫn nhả đúng (pointer capture).
- Cỡ 390px: nhãn đo không chồng chữ, không tràn ngang.
- /en/ và /ja/: nhãn mới không còn tiếng Việt.

---

### Task 1: Markup + CSS sân khấu

**Files:**
- Modify: `templates/home.php:233-256` (section `.fe`)
- Modify: `src/styles/sections/frontend.css` (viết lại phần `.fe`, `.fx*`; giữ `.skills`, `.browser__bar`, `.browser__url`, `.fe__hint*`)

**Interfaces:**
- Produces: `.fx__view[data-slider]` chứa `.fx__live` (img trang thật), `.fx__design` (lớp trên, bị clip), `.fx__handle[role=slider][tabindex=0][aria-valuemin=0][aria-valuemax=100]`, hai nhãn `.fx__tag--l`, `.fx__tag--r`; biến CSS `--p` (số 0–100, mặc định 50) đặt trên `.fx__view`.

- [ ] **Step 1: Đổi markup** `.fe` thành 1 cột: `.sec-head` (căn giữa) + `.fe__note` + `.fx` + `.skills` + `.fe__hint`. Trong `.fx__design`: ảnh `fe-live-1440.webp` (alt rỗng, `aria-hidden`), lưới, 5–6 `.fx__dim` (nhãn đo: tiêu đề `font 64/1.1`, `padding 48`, nút `h 40`, lề trái `5%`…) đặt theo %, số lấy từ CSS trang Portfolio (đọc `src/styles/pages/portfolio*.css`, không bịa). Bỏ `.fx__xray`, `.fx__lens`, `.fx__hud`, `.fx__box`.
- [ ] **Step 2: CSS** — `.fe` padding-inline theo công thức Global Constraints; `.fx__view` `aspect-ratio:16/10`; `.fx__design { clip-path: inset(0 calc(100% - var(--p)*1%) 0 0); filter: grayscale(1) contrast(.9) brightness(1.08); }` + lưới 8px bằng `repeating-linear-gradient`; `.fx__handle` `left: calc(var(--p)*1%)` đường vàng 2px + ô lấy nét 4 góc 44px ở giữa; nhãn góc `--font-mono`. ≤900px: ẩn bớt `.fx__dim` (`:nth-child(n+4)`).
- [ ] **Step 3: Kiểm** — `curl -s http://localhost:5174/ | grep -c fx__design` ra `1`; mở trang, thanh đứng giữa, hai nửa khác nhau rõ.
- [ ] **Step 4: Commit** `git add -A && git commit -m "Front-end: bố cục sân khấu rộng + lớp thiết kế/trang thật"`

### Task 2: JS kéo thanh + tự chạy một vòng

**Files:**
- Modify: `src/sections/frontend.js` (viết lại toàn bộ, giữ chữ ký `initFrontend(gsap, ScrollTrigger, { reduced })` vì `main.js:80` gọi)

**Interfaces:**
- Consumes: Task 1 markup (`.fx__view`, `.fx__handle`, biến `--p`).
- Produces: `initFrontend(gsap, ScrollTrigger, ctx) -> void`.

- [ ] **Step 1: Cài đặt** `setP(v)`: kẹp 0–100, đặt `--p`, cập nhật `aria-valuenow`. Pointer events trên `.fx__view`: `pointerdown` → `setPointerCapture`, `pointermove` khi đang kéo đổi `setP` theo `(clientX-left)/width*100`; `pointerup/cancel` nhả. Phím ←/→ ±5 trên handle.
- [ ] **Step 2: Tự chạy một lần** — `ScrollTrigger.create({trigger: view, start:'top 70%', once:true, onEnter})` chạy `gsap.timeline` đưa `--p` 50→12→88→50 (≈2,8s). Bất kỳ `pointerdown`/phím nào → `kill()`. `reduced` → bỏ qua, đứng 50.
- [ ] **Step 3: Kiểm** — kéo bằng chuột và bằng cảm ứng mô phỏng, giá trị `--p` đổi; cuộn dọc bằng ngón tay vẫn được; không lỗi console.
- [ ] **Step 4: Commit** `git commit -am "Front-end: kéo thanh trượt, tự chạy một vòng khi cuộn tới"`

### Task 3: Dịch + dọn + đo đủ cỡ màn

**Files:**
- Modify: `i18n/en.json`, `i18n/ja.json` (nhãn "THIẾT KẾ · PSD", "TRANG THẬT · HTML", dòng gợi ý mới, nhãn đo nếu có chữ)
- Modify: `README.md` (mục CẬP NHẬT đầu, ngắn)

- [ ] **Step 1: Dịch** — thêm câu EN/JA; kiểm `curl -s localhost:5174/en/ | grep -c "THIẾT KẾ"` = `0`, tương tự `/ja/`.
- [ ] **Step 2: Đo** bằng 1 lần JS ở 1746/1440/1180/920/520/390: `scrollWidth <= innerWidth`, số dòng `h2`, các `.fx__dim` không chồng nhau (so `getBoundingClientRect`), `.fx__view` đúng tỉ lệ. Ghi số đo thật.
- [ ] **Step 3: README** — thêm mục CẬP NHẬT: đã làm, CHƯA lên host, file chính, ảnh `fe-xray-1440.webp` đã bỏ dùng (chưa xoá).
- [ ] **Step 4: Commit** `git commit -am "Front-end: dịch EN/JA, ghi bàn giao"`
- [ ] **Step 5:** gọi `superpowers:verification-before-completion` trước khi báo xong.
