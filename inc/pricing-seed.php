<?php
// Các gói của bảng giá chốt 2026-11-27 (docs/bang-gia-de-xuat.md) → "Bảng giá" (xh_plan).
// Chạy: quản trị Bảng giá → Nhập gói bảng giá (bấm nút), hoặc WP-CLI: wp eval-file docs/nhap-goi-bang-gia.php
// - Gói cũ thuộc nhóm anh/phim/web cũ → Thùng rác (khôi phục được).
// - Gói trùng tên + nhóm thì cập nhật, không tạo thêm. Đổi tên gói = gói mới (gói tên cũ tự cho vào Thùng rác bên dưới nếu có trong danh sách).
if (!defined('ABSPATH')) exit;

function xh_pricing_seed(): array {
  $log = [];

  $T = 'Giao ảnh chỉnh màu sau 3 ngày, ảnh sửa kỹ sau 5 ngày';
  $T_en = 'Colour-graded photos in 3 days, retouched in 5 days';
  $T_ja = 'カラー調整3日・レタッチ5日で納品';
  $C = 'Ảnh chỉnh màu sau 5 ngày, sửa kỹ sau 7 ngày kể từ khi bạn chọn ảnh';
  $C_en = 'Colour-graded in 5 days, retouched 7 days after you pick';
  $C_ja = 'カラー調整5日・お選びいただいてから7日でレタッチ納品';

  // [nhóm, biểu tượng, giá, nổi bật, [vi, en, ja] tên, đơn vị, bạn nhận, không gồm, thời gian]
  $plans = [
    // ---------- Tết ----------
    ['tet', 'p-aodai', 1800000, 0, ['Áo dài Tết – ngoại cảnh', 'Tết áo dài – outdoor', 'テトのアオザイ – ロケ'], ['', '', ''],
      ["1 địa điểm ngoại cảnh, chụp thoải mái 2 giờ\n1 bộ áo dài bạn mang theo\n15 ảnh sửa kỹ\nToàn bộ ảnh bạn chọn được chỉnh màu",
       "1 outdoor location, a relaxed 2 hours\n1 áo dài outfit you bring\n15 retouched photos\nEvery photo you pick, colour-graded",
       "ロケ地1か所、ゆったり2時間\nお持ち込みのアオザイ1着\nレタッチ写真15枚\nお選びいただいた写真はすべてカラー調整"],
      ["Make up & làm tóc (bạn tự chuẩn bị)\nThuê áo dài, vé vào địa điểm",
       "Make-up & hair (you prepare)\nÁo dài rental, location entry fees",
       "メイク&ヘア（ご自身でご用意）\nアオザイのレンタル、入場料"],
      [$T, $T_en, $T_ja]],
    ['tet', 'p-aodai', 2500000, 1, ['Áo dài Tết – trọn gói', 'Tết áo dài – all-in', 'テトのアオザイ – フルセット'], ['', '', ''],
      ["Make up + làm tóc đẹp như thơ như nhạc, bạn chỉ việc đến và tỏa sáng\n1 địa điểm ngoại cảnh, chụp thoải mái 3 giờ\nTối đa 2 bộ áo dài bạn mang theo\n30 ảnh sửa kỹ\nToàn bộ ảnh bạn chọn được chỉnh màu",
       "Make-up + hair done beautifully, just show up and shine\n1 outdoor location, a relaxed 3 hours\nUp to 2 áo dài outfits you bring\n30 retouched photos\nEvery photo you pick, colour-graded",
       "メイク＋ヘアで詩のように美しく、来るだけでOK\nロケ地1か所、ゆったり3時間\nお持ち込みのアオザイ最大2着\nレタッチ写真30枚\nお選びいただいた写真はすべてカラー調整"],
      ["Thuê áo dài\nVé vào địa điểm", "Áo dài rental\nLocation entry fees", "アオザイのレンタル\n入場料"],
      [$T, $T_en, $T_ja]],
    ['tet', 'p-family', 2500000, 0, ['Gia đình / nhóm bạn Tết', 'Tết family / friends', 'テトの家族・友人撮影'], ['', '', ''],
      ["Tối đa 5 người, thêm người +200.000/người\nMỗi người 1 bộ trang phục\nChụp thoải mái 3 giờ tại 1 địa điểm\n30 ảnh sửa kỹ\nToàn bộ ảnh bạn chọn được chỉnh màu",
       "Up to 5 people, +200,000₫ per extra person\n1 outfit per person\nA relaxed 3 hours at 1 location\n30 retouched photos\nEvery photo you pick, colour-graded",
       "最大5名、追加1名につき＋200,000₫\n衣装はお一人1着\n1か所でゆったり3時間\nレタッチ写真30枚\nお選びいただいた写真はすべてカラー調整"],
      ["Make up & làm tóc: nếu cần, thêm 500.000/người\nThuê trang phục, vé vào địa điểm",
       "Make-up & hair: if needed, +500,000₫/person\nOutfit rental, location entry fees",
       "メイク&ヘア：ご希望の場合は1名＋500,000₫\n衣装レンタル、入場料"],
      [$T, $T_en, $T_ja]],
    ['tet', 'p-gift', 3000000, 0, ['Ảnh quà Tết cho shop', 'Tết gift photos for shops', 'ショップ向けテトギフト撮影'], ['', '', ''],
      ["Tối đa 10 sản phẩm\nNền Tết đơn giản, làm nổi sản phẩm\n3–4 góc chụp cho mỗi sản phẩm",
       "Up to 10 products\nSimple Tết backdrop that makes products pop\n3–4 angles per product",
       "最大10商品\n商品が映えるシンプルなテト背景\n1商品につき3〜4アングル"],
      ["Reel bán hàng (có ở gói Quà Tết + Reel)", "Sales reel (see Tết gifts + Reel)", "販促リール（「テトギフト＋リール」プランにあり）"],
      [$T, $T_en, $T_ja]],
    ['tet', 'p-reel', 5000000, 1, ['Quà Tết + Reel bán hàng', 'Tết gifts + sales reel', 'テトギフト＋販促リール'], ['', '', ''],
      ["Tối đa 15 sản phẩm, nền Tết đơn giản\n3–4 góc chụp cho mỗi sản phẩm\n1 reel dọc 15–30 giây, sẵn sàng đăng TikTok, Reels",
       "Up to 15 products, simple Tết backdrop\n3–4 angles per product\n1 vertical reel, 15–30 seconds, ready for TikTok & Reels",
       "最大15商品、シンプルなテト背景\n1商品につき3〜4アングル\n縦型リール1本（15〜30秒）、TikTok・リールにすぐ投稿可"],
      ['', '', ''],
      [$T, $T_en, $T_ja]],
    ['tet', 'p-dish', 300000, 0, ['Menu Tết nhà hàng', 'Tết restaurant menu', 'レストランのテトメニュー'], ['/món', '/dish', '/品'],
      ["Nhận từ 10 món trở lên\n4–5 góc chụp cho mỗi món",
       "From 10 dishes\n4–5 angles per dish",
       "10品から承ります\n1品につき4〜5アングル"],
      ['', '', ''],
      [$T, $T_en, $T_ja]],

    // ---------- Cá nhân ----------
    ['canhan', 'p-home', 1700000, 0, ['Beauty trong nhà – tự chuẩn bị', 'Indoor beauty – self-styled', '室内ビューティー – セルフ'], ['', '', ''],
      ["Chụp tại nhà\nChụp trên phông giấy\n1,5 giờ chụp, 1 bộ trang phục\n12 ảnh sửa kỹ + khoảng 50 ảnh chỉnh màu\nMuốn chụp cùng gia đình, bạn bè? | Thêm 200.000/người, mỗi người 1 bộ, người đi cùng tự make up (cần make up thì +500.000/người), tối đa 5 người",
       "At home\nShot on a paper backdrop\n1.5 hours, 1 outfit\n12 retouched + about 50 colour-graded photos\nBringing family or friends? | +200,000₫ per person, 1 outfit each, companions do their own make-up (need make-up? +500,000₫/person), up to 5 people",
       "ご自宅で撮影\nペーパー背景で撮影\n撮影1.5時間、衣装1着\nレタッチ12枚＋カラー調整約50枚\nご家族・ご友人と一緒に | 1名＋200,000₫、お一人1着、同行者のメイクはご自身で（メイクご希望は1名＋500,000₫）、最大5名"],
      ["Make up & làm tóc (bạn tự chuẩn bị)\nThuê trang phục",
       "Make-up & hair (you prepare)\nOutfit rental",
       "メイク&ヘア（ご自身でご用意）\n衣装レンタル"],
      [$C, $C_en, $C_ja]],
    ['canhan', 'p-home', 2200000, 0, ['Beauty trong nhà – trọn gói', 'Indoor beauty – all-in', '室内ビューティー – フルセット'], ['', '', ''],
      ["Make up + làm tóc đẹp như thơ như nhạc, bạn chỉ việc đến và tỏa sáng\nChụp tại nhà\nChụp trên phông giấy\n2,5 giờ chụp, 2 bộ trang phục\n30 ảnh sửa kỹ + khoảng 90 ảnh chỉnh màu\nMuốn chụp cùng gia đình, bạn bè? | Thêm 200.000/người, mỗi người 1 bộ, người đi cùng tự make up (cần make up thì +500.000/người), tối đa 5 người",
       "Make-up + hair done beautifully, just show up and shine\nAt home\nShot on a paper backdrop\n2.5 hours, 2 outfits\n30 retouched + about 90 colour-graded photos\nBringing family or friends? | +200,000₫ per person, 1 outfit each, companions do their own make-up (need make-up? +500,000₫/person), up to 5 people",
       "メイク＋ヘアで詩のように美しく、来るだけでOK\nご自宅で撮影\nペーパー背景で撮影\n撮影2.5時間、衣装2着\nレタッチ30枚＋カラー調整約90枚\nご家族・ご友人と一緒に | 1名＋200,000₫、お一人1着、同行者のメイクはご自身で（メイクご希望は1名＋500,000₫）、最大5名"],
      ["Thuê trang phục", "Outfit rental", "衣装レンタル"],
      [$C, $C_en, $C_ja]],
    ['canhan', 'p-outdoor', 2000000, 0, ['Ngoại cảnh – tự chuẩn bị', 'Outdoor – self-styled', 'ロケ撮影 – セルフ'], ['', '', ''],
      ["1 địa điểm trong nội thành, 2–3 giờ chụp\nTối đa 2 bộ trang phục\n20 ảnh sửa kỹ + khoảng 40–60 ảnh chỉnh màu\nMuốn chụp cùng gia đình, bạn bè? | Thêm 200.000/người, mỗi người 1 bộ, người đi cùng tự make up (cần make up thì +500.000/người), tối đa 5 người",
       "1 location in the city, 2–3 hours\nUp to 2 outfits\n20 retouched + about 40–60 colour-graded photos\nBringing family or friends? | +200,000₫ per person, 1 outfit each, companions do their own make-up (need make-up? +500,000₫/person), up to 5 people",
       "市内のロケ地1か所、撮影2〜3時間\n衣装最大2着\nレタッチ20枚＋カラー調整約40〜60枚\nご家族・ご友人と一緒に | 1名＋200,000₫、お一人1着、同行者のメイクはご自身で（メイクご希望は1名＋500,000₫）、最大5名"],
      ["Make up & làm tóc (bạn tự chuẩn bị)\nThuê trang phục, vé vào địa điểm", "Make-up & hair (you prepare)\nOutfit rental, location entry fees", "メイク&ヘア（ご自身でご用意）\n衣装レンタル、入場料"],
      [$C, $C_en, $C_ja]],
    ['canhan', 'p-outdoor', 2700000, 1, ['Ngoại cảnh – trọn gói', 'Outdoor – all-in', 'ロケ撮影 – フルセット'], ['', '', ''],
      ["Make up + làm tóc đẹp như thơ như nhạc, bạn chỉ việc đến và tỏa sáng\n1 địa điểm trong nội thành, chụp thoải mái 3 giờ\nTối đa 3 bộ trang phục\n40 ảnh sửa kỹ\nToàn bộ ảnh đã lọc (80–100 ảnh) được chỉnh màu\nMuốn chụp cùng gia đình, bạn bè? | Thêm 200.000/người, mỗi người 1 bộ, người đi cùng tự make up (cần make up thì +500.000/người), tối đa 5 người",
       "Make-up + hair done beautifully, just show up and shine\n1 location in the city, a relaxed 3 hours\nUp to 3 outfits\n40 retouched photos\nAll selected shots (80–100) colour-graded\nBringing family or friends? | +200,000₫ per person, 1 outfit each, companions do their own make-up (need make-up? +500,000₫/person), up to 5 people",
       "メイク＋ヘアで詩のように美しく、来るだけでOK\n市内のロケ地1か所、ゆったり3時間\n衣装最大3着\nレタッチ写真40枚\nセレクトした写真（80〜100枚）はすべてカラー調整\nご家族・ご友人と一緒に | 1名＋200,000₫、お一人1着、同行者のメイクはご自身で（メイクご希望は1名＋500,000₫）、最大5名"],
      ["Thuê trang phục, vé vào địa điểm", "Outfit rental, location entry fees", "衣装レンタル、入場料"],
      [$C, $C_en, $C_ja]],

    // ---------- Tiệc & Cưới ----------
    ['tiec', 'p-glass', 1800000, 0, ['Tiệc nhỏ', 'Small party', '小さなパーティー'], ['', '', ''],
      ["Sinh nhật, thôi nôi, họp lớp, tiệc công ty\n2 giờ chụp\nKhoảng 120 ảnh chỉnh màu + 10 ảnh sửa kỹ",
       "Birthdays, first-birthday parties, reunions, company parties\n2 hours\nAbout 120 colour-graded + 10 retouched photos",
       "誕生日、1歳のお祝い、同窓会、会社のパーティー\n撮影2時間\nカラー調整約120枚＋レタッチ10枚"],
      ['', '', ''],
      ['Giao ảnh sau 5 ngày', 'Delivered in 5 days', '5日で納品']],
    ['tiec', 'p-glass', 2500000, 1, ['Tiệc trọn gói', 'Full party', 'パーティー – フル'], ['', '', ''],
      ["Sinh nhật, thôi nôi, họp lớp, tiệc công ty\n3–4 giờ chụp, theo trọn buổi tiệc\nKhoảng 250 ảnh chỉnh màu + 20 ảnh sửa kỹ",
       "Birthdays, first-birthday parties, reunions, company parties\n3–4 hours, covering the whole party\nAbout 250 colour-graded + 20 retouched photos",
       "誕生日、1歳のお祝い、同窓会、会社のパーティー\n撮影3〜4時間、パーティー全体をカバー\nカラー調整約250枚＋レタッチ20枚"],
      ['', '', ''],
      ['Giao ảnh sau 5 ngày', 'Delivered in 5 days', '5日で納品']],
    ['tiec', 'p-rings', 3500000, 0, ['Lễ gia tiên', 'Family ceremony', '家族の儀式'], ['', '', ''],
      ["1 lễ: ăn hỏi hoặc rước dâu, khoảng 4 giờ\nKhoảng 200 ảnh chỉnh màu + 20 ảnh sửa kỹ\nAlbum online để gửi cả nhà cùng xem",
       "1 ceremony: engagement or bride-fetching, about 4 hours\nAbout 200 colour-graded + 20 retouched photos\nOnline album to share with the whole family",
       "儀式1回：婚約式または花嫁の迎え、約4時間\nカラー調整約200枚＋レタッチ20枚\n家族みんなで見られるオンラインアルバム"],
      ["Make up cô dâu, váy áo\nAlbum in (báo giá riêng)", "Bridal make-up, gowns\nPrinted album (quoted separately)", "新婦メイク、衣装\nプリントアルバム（別途見積り）"],
      ['Giao ảnh sau 10 ngày', 'Delivered in 10 days', '10日で納品']],
    ['tiec', 'p-rings', 6000000, 1, ['Gia tiên + tiệc cưới', 'Ceremony + reception', '儀式＋披露宴'], ['', '', ''],
      ["Lễ gia tiên + tiệc cưới trong ngày\nKhoảng 400 ảnh chỉnh màu + 30 ảnh sửa kỹ\nAlbum online để gửi cả nhà cùng xem",
       "Family ceremony + wedding reception on the day\nAbout 400 colour-graded + 30 retouched photos\nOnline album to share with the whole family",
       "当日の家族の儀式＋披露宴\nカラー調整約400枚＋レタッチ30枚\n家族みんなで見られるオンラインアルバム"],
      ["Make up cô dâu, váy áo\nAlbum in (báo giá riêng)", "Bridal make-up, gowns\nPrinted album (quoted separately)", "新婦メイク、衣装\nプリントアルバム（別途見積り）"],
      ['Giao ảnh sau 14 ngày', 'Delivered in 14 days', '14日で納品']],
    ['tiec', 'p-rings', 10000000, 0, ['Trọn ngày cưới', 'Full wedding day', '結婚式まるごと1日'], ['', '', ''],
      ["Ngoại cảnh 1 địa điểm + lễ gia tiên + tiệc cưới\nKhoảng 500 ảnh chỉnh màu + 40 ảnh sửa kỹ\nAlbum online để gửi cả nhà cùng xem\nThêm reel cảm xúc 60 giây (quay lúc chụp ngoại cảnh): +2.000.000",
       "1 outdoor location + family ceremony + reception\nAbout 500 colour-graded + 40 retouched photos\nOnline album to share with the whole family\nAdd a 60-second emotional reel (filmed at the outdoor shoot): +2,000,000₫",
       "ロケ1か所＋家族の儀式＋披露宴\nカラー調整約500枚＋レタッチ40枚\n家族みんなで見られるオンラインアルバム\n60秒のエモーショナルリール追加（ロケ撮影時に撮影）：＋2,000,000₫"],
      ["Make up cô dâu, váy áo\nAlbum in (báo giá riêng)\nĐi tỉnh xa (tính theo km)", "Bridal make-up, gowns\nPrinted album (quoted separately)\nLong-distance travel (by km)", "新婦メイク、衣装\nプリントアルバム（別途見積り）\n遠方への出張（距離による）"],
      ['Giao ảnh sau 21 ngày', 'Delivered in 21 days', '21日で納品']],

    // ---------- Doanh nghiệp ----------
    ['dn', 'p-dish', 3000000, 0, ['Món ăn / Sản phẩm', 'Food / Products', '料理・商品撮影'], ['', '', ''],
      ["Tối đa 10 món hoặc sản phẩm\n4–5 góc chụp cho mỗi món\nMón thêm: 300.000/món",
       "Up to 10 dishes or products\n4–5 angles each\nExtra item: 300,000₫",
       "料理・商品 最大10点\n1点につき4〜5アングル\n追加1点：300,000₫"],
      ["Reel (có ở gói Món ăn / Sản phẩm + Reel)", "Reel (see Food / Products + Reel)", "リール（「料理・商品＋リール」プランにあり）"],
      ['', '', '']],
    ['dn', 'p-reel', 6500000, 1, ['Món ăn / Sản phẩm + Reel', 'Food / Products + Reel', '料理・商品＋リール'], ['', '', ''],
      ["Tối đa 20 món hoặc sản phẩm\n1 reel dọc để đăng TikTok, Reels\nMón thêm: 300.000/món",
       "Up to 20 dishes or products\n1 vertical reel for TikTok & Reels\nExtra item: 300,000₫",
       "料理・商品 最大20点\nTikTok・リール用の縦型リール1本\n追加1点：300,000₫"],
      ['', '', ''],
      ['', '', '']],
    ['dn', 'p-portrait', 2500000, 0, ['Profile nhân viên', 'Staff profiles', '社員プロフィール撮影'], ['', '', ''],
      ["Chụp ngay tại công ty bạn\nTối đa 5 người\nThêm người: +350.000/người",
       "Shot right at your office\nUp to 5 people\nExtra person: +350,000₫",
       "御社にて撮影\n最大5名\n追加1名：＋350,000₫"],
      ['', '', ''],
      ['', '', '']],
    ['dn', 'p-catalog', 0, 0, ['Số lượng lớn / catalogue', 'Large orders / catalogue', '大量撮影・カタログ'], ['', '', ''],
      ["Dành cho shop, nhà hàng cần nhiều ảnh\nTính theo số ảnh thành phẩm\nNhắn mình danh sách, mình báo giá nhanh",
       "For shops and restaurants that need lots of images\nPriced by number of final images\nSend me your list for a quick quote",
       "多くの写真が必要なショップ・レストラン向け\n完成写真の枚数で料金計算\nリストをお送りいただければすぐにお見積りします"],
      ['', '', ''],
      ['', '', '']],

    // ---------- Website ----------
    ['web', 'p-landing', 5000000, 0, ['Landing page', 'Landing page', 'ランディングページ'], ['', '', ''],
      ["1 trang dài, 6–8 phần\nThiết kế theo logo & màu thương hiệu\nẢnh bạn gửi hoặc ảnh miễn phí bản quyền\nNội dung chữ bạn gửi, mình sắp xếp\n1 ngôn ngữ\nForm gửi về email + nút Zalo/gọi\nSEO cơ bản: tiêu đề, mô tả, ảnh khi chia sẻ Facebook\n2 lần chỉnh sửa\nVideo quay màn hình hướng dẫn tự sửa",
       "1 long page, 6–8 sections\nDesigned around your logo & brand colours\nYour photos or royalty-free images\nYou send the text, I arrange it\n1 language\nForm to your email + Zalo/call buttons\nBasic SEO: title, description, Facebook share image\n2 rounds of revisions\nScreen-recorded video on editing it yourself",
       "1ページ構成、6〜8セクション\nロゴとブランドカラーに合わせたデザイン\nお客様の写真またはフリー素材\n文章はお客様からいただき、こちらで構成\n1言語\nメール送信フォーム＋Zalo・電話ボタン\n基本SEO：タイトル、説明文、Facebookシェア画像\n修正2回\n更新方法の画面録画動画"],
      ['', '', ''],
      ['Hoàn thành trong 7–10 ngày', 'Ready in 7–10 days', '7〜10日で完成']],
    ['web', 'p-pages', 15000000, 1, ['Website + ảnh thật', 'Website + real photos', 'Webサイト＋撮り下ろし写真'], ['', '', ''],
      ["5–7 trang: Trang chủ, Giới thiệu, Dịch vụ/Sản phẩm, Dự án, Tin tức, Liên hệ\nThiết kế theo nhận diện thương hiệu\n1 buổi chụp tối đa 3 giờ, 30 ảnh sửa kỹ, dùng cho web + mạng xã hội\nMình viết gọn lại nội dung từ ý bạn\n1 ngôn ngữ\nForm + Zalo/gọi + bản đồ chỉ đường Google Maps (nếu có địa chỉ)\nSEO từng trang + gắn Google Business\n3 lần chỉnh sửa\n1 buổi gọi video hướng dẫn + video",
       "5–7 pages: Home, About, Services/Products, Projects, News, Contact\nDesigned to your brand identity\n1 photo shoot up to 3 hours, 30 retouched photos for web + social\nI tidy up the text from your ideas\n1 language\nForm + Zalo/call + Google Maps directions (if you have an address)\nSEO on every page + Google Business setup\n3 rounds of revisions\n1 video-call walkthrough + video guide",
       "5〜7ページ：トップ、紹介、サービス・商品、実績、ニュース、お問い合わせ\nブランドイメージに合わせたデザイン\n撮影1回（最大3時間）、レタッチ30枚（Web・SNS用）\nお客様のアイデアから文章を整えます\n1言語\nフォーム＋Zalo・電話＋Googleマップ（住所がある場合）\n全ページのSEO＋Googleビジネス登録\n修正3回\nビデオ通話での説明1回＋解説動画"],
      ['', '', ''],
      ['Hoàn thành trong 3 tuần', 'Ready in 3 weeks', '3週間で完成']],
    ['web', 'p-cube', 25000000, 0, ['Website cao cấp', 'Premium website', 'プレミアムWebサイト'], ['', '', ''],
      ["Số trang theo nhu cầu, thiết kế riêng hoàn toàn\nHiệu ứng cuộn, chuyển động\nBuổi chụp + video giới thiệu 30–60 giây\nMình viết gọn lại nội dung từ ý bạn\n2–3 ngôn ngữ (VI/EN/…)\nForm + Zalo/gọi + bản đồ chỉ đường Google Maps\nSEO từng trang + gắn Google Business\n3 lần chỉnh sửa\n1 buổi gọi video hướng dẫn + video",
       "As many pages as you need, fully custom design\nScroll effects and motion\nPhoto shoot + 30–60-second intro video\nI tidy up the text from your ideas\n2–3 languages (VI/EN/…)\nForm + Zalo/call + Google Maps directions\nSEO on every page + Google Business setup\n3 rounds of revisions\n1 video-call walkthrough + video guide",
       "必要なページ数で、完全オリジナルデザイン\nスクロール演出・モーション\n撮影＋紹介動画30〜60秒\nお客様のアイデアから文章を整えます\n2〜3言語（VI/EN/…）\nフォーム＋Zalo・電話＋Googleマップ\n全ページのSEO＋Googleビジネス登録\n修正3回\nビデオ通話での説明1回＋解説動画"],
      ['', '', ''],
      ['Hoàn thành trong 4–6 tuần', 'Ready in 4–6 weeks', '4〜6週間で完成']],
  ];

  // gói cũ (nhóm anh/phim/web của bảng giá trước) → Thùng rác
  $old = get_posts(['post_type' => 'xh_plan', 'post_status' => 'any', 'numberposts' => -1]);
  foreach ($old as $p) if (in_array(get_post_meta($p->ID, 'group', true), ['anh', 'phim'], true) || ($p->ID <= 13 && get_post_meta($p->ID, 'group', true) === 'web' && !get_post_meta($p->ID, 'time_vi', true))) { wp_trash_post($p->ID); $log[] = "Thùng rác: {$p->ID} {$p->post_title}"; }

  $keys = ['unit', 'feats', 'excl', 'time'];
  foreach ($plans as $i => [$g, $ico, $price, $hot, $title, $unit, $feats, $excl, $time]) {
    $found = get_posts(['post_type' => 'xh_plan', 'post_status' => 'publish', 'title' => $title[0], 'numberposts' => 1, 'meta_key' => 'group', 'meta_value' => $g]);
    $id = $found ? $found[0]->ID : wp_insert_post(['post_type' => 'xh_plan', 'post_status' => 'publish', 'post_title' => $title[0], 'menu_order' => $i]);
    wp_update_post(['ID' => $id, 'menu_order' => $i]);
    update_post_meta($id, 'group', $g);
    update_post_meta($id, 'icon', $ico);
    update_post_meta($id, 'price', $price ? (string) $price : '');
    update_post_meta($id, 'hot', $hot ? '1' : '');
    update_post_meta($id, 'title_en', $title[1]);
    update_post_meta($id, 'title_ja', $title[2]);
    foreach (['unit' => $unit, 'feats' => $feats, 'excl' => $excl, 'time' => $time] as $k => $v)
      foreach (['vi', 'en', 'ja'] as $j => $l) update_post_meta($id, "{$k}_$l", $v[$j]);
    $log[] = ($found ? 'Cập nhật' : 'Thêm') . ": $id {$title[0]}";
  }
  // gói đã đổi tên (tên cũ) → Thùng rác
  foreach (get_posts(['post_type' => 'xh_plan', 'post_status' => 'publish', 'title' => 'Áo dài Tết trọn gói', 'numberposts' => -1]) as $p) { wp_trash_post($p->ID); $log[] = "Thùng rác: {$p->ID} {$p->post_title}"; }
  return $log;
}
