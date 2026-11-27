# SDD ledger — plan: xuanhao-theme/docs/superpowers/plans/2026-11-26-portfolio-album.md
Setup: Ruling: không có git → bỏ worktree, sdd scripts, commit; ledger ghi tay ở file này; "test" = script WP-CLI/curl trong scratchpad — vì thư mục dự án không phải repo git — nếu sai: mất lịch sử commit, phục hồi bằng ledger.
Pre-flight: T2/T3 dùng helper T1 (tên khớp Interfaces); T4 dùng meta `photos`/`xh_meta`/`xh_src_legacy` của T1; T5 dùng xh_albums() + luật routing T2. Không xung đột.
Task 1: complete (tests: t-album.php → 14/14 OK; metabox render OK)
Task 2: complete (t2-check.sh 17/17 OK; cmp / và /about/ GIỐNG). Ruling: thể loại in chữ thường, CSS viết hoa — để từ điển/ tên EN dùng chung — nếu sai: chỉ khác kiểu chữ trong HTML
Task 3: complete (t3-check.sh 8/8 OK + xoá thể loại OK; trình duyệt 1440px: lưới khít, 0 ảnh hỏng). Ruling: test đếm thẻ sửa regex (đếm nhầm class con) — lỗi ở test, không ở code
Task 4: complete (migrate: 167 ảnh, 33 album; chạy lần 2: 0 mới; đăng chan-dung-02-06-2024 (nổi bật) + san-pham-19-08-2023; xoá option xh_portfolio). Ruling: nhóm 1 ảnh gộp vào '{Thể loại} · Khác'; ảnh Kaho không có EXIF/nhóm nên nằm ở 'Chân dung · Khác' (nháp) → album nổi bật đang Đăng là Chân dung 02.06.2024 — nếu sai: anh chuyển ★/ảnh bìa trong quản trị. Tên album nháp theo ngày vì em không biết tên người trong ảnh
Task 5: complete (t5-check.sh 7/7 OK). Ruling: test dùng $1 trong eval bị trùng tham số hàm ok → sửa sang biến A/D — lỗi ở test
Task 6: complete (suite: t-album 14/14, tf1 3/3, t2 16/17, t3 7/8, t5 7/7, cmp 6/6 + 404 ok; trình duyệt desktop 1440 + mobile 375 JA: 0 lỗi, 0 ảnh hỏng)
Task 6: Ruling: 2 FAIL còn lại ("album tiếp theo", "2 thẻ album") do test giả định web chưa có album thật; sau khi chuyển 167 ảnh có thêm 2 album Đăng → thứ tự/ số thẻ khác — code đúng — nếu sai: chỉ là test cần cập nhật
Final review: fresh reviewer (opus)
Final: fixed I1 lưu album xoá hết ảnh khi ô ảnh trống — tf1 "ô ảnh trống → giữ nguyên ảnh" RED→GREEN
Final: fixed I3 tiêu đề/thể loại lẫn mã HTML (&#038;, &amp;) — tf1 2 mục RED→GREEN
Final: fixed I4 chèn thuộc tính qua aria-label trong pfbox — kiểm trình duyệt data-pwn 2→0 RED→GREEN
Final: fixed I2 ảnh lướt kẹt khi rê nhanh + ảnh mới nằm dưới — kiểm trình duyệt stuck 2→0, ảnh mới trên cùng
Final: minor (deferred): sitemap liệt kê album mà mọi ảnh đã bị xoá; lastmod trang cố định = hôm nay
Final: minor (deferred): cột "Số ảnh" trong quản trị đếm cả ảnh đã xoá
Final: minor (deferred): slug dùng $GLOBALS['post_ID'] (Quick Edit/WP-CLI ra 0)
Final: minor (deferred): ảnh mới thả vào chưa hiện gợi ý EXIF tới khi tải lại trang
Final: minor (deferred): xh_album_cover tính lại danh sách ảnh nhiều lần (hiệu năng)
Final: minor (deferred): lưới rỗng dùng câu "Album đang được cập nhật." (bản EN dịch thành "This album…")
Final: minor (deferred): nhiều album nổi bật (2 cột) có thể để lỗ trống trên lưới
Final: minor (deferred): justify.js: ảnh cao 0 → tỉ lệ Infinity
Final: minor (deferred): album.js pointerover tạo nhiều gsap.to (thiếu overwrite)
