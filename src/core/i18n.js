// Chữ nằm trong JS (thông báo form, nhãn nút…) theo ngôn ngữ trang: <html lang="vi|en|ja">
export const lang = document.documentElement.lang || 'vi';
const DICT = {
  en: {
    'Tắt âm thanh': 'Turn sound off', 'Bật âm thanh': 'Turn sound on',
    'Đóng menu': 'Close menu', 'Mở menu': 'Open menu',
    'Anh/chị kiểm tra lại họ tên và số điện thoại giúp mình nhé.': 'Please check your name and phone number.',
    'Đang gửi…': 'Sending…', 'Gửi chưa được': 'Could not send',
    'Đã nhận, mình sẽ liên hệ trong 24 giờ.': 'Received! I will get back to you within 24 hours.',
    'máy chủ chưa chạy PHP': 'server is not running PHP',
    'Chưa gửi được': 'Not sent', 'Anh/chị gọi 077 2529 177 giúp mình nhé.': 'Please call +84 77 2529 177.',
    'Gia tiên · nến & thiệp': 'Ceremony · candles & cards', 'Gia tiên · cổng hoa': 'Ceremony · flower arch', 'Officia · bên sông': 'Officia · by the river',
    'Chọn giúp mình dịch vụ bạn cần nhé.': 'Please choose a service.', 'Cảm ơn {n}! Mình sẽ liên hệ {v} trong 24 giờ.': 'Thank you, {n}! I will contact you {v} within 24 hours.', 'qua Zalo': 'via Zalo', 'bằng điện thoại': 'by phone', 'qua email': 'by email',
  },
  ja: {
    'Tắt âm thanh': 'サウンドをオフ', 'Bật âm thanh': 'サウンドをオン',
    'Đóng menu': 'メニューを閉じる', 'Mở menu': 'メニューを開く',
    'Anh/chị kiểm tra lại họ tên và số điện thoại giúp mình nhé.': 'お名前と電話番号をご確認ください。',
    'Đang gửi…': '送信中…', 'Gửi chưa được': '送信できませんでした',
    'Đã nhận, mình sẽ liên hệ trong 24 giờ.': '受け付けました。24時間以内にご連絡いたします。',
    'máy chủ chưa chạy PHP': 'サーバーでPHPが動作していません',
    'Chưa gửi được': '送信できませんでした', 'Anh/chị gọi 077 2529 177 giúp mình nhé.': 'お手数ですが +84 77 2529 177 までお電話ください。',
    'Gia tiên · nến & thiệp': '結納 · ろうそくと招待状', 'Gia tiên · cổng hoa': '結納 · 花のアーチ', 'Officia · bên sông': 'Officia · 川辺にて',
    'Chọn giúp mình dịch vụ bạn cần nhé.': 'ご希望のサービスをお選びください。', 'Cảm ơn {n}! Mình sẽ liên hệ {v} trong 24 giờ.': '{n}様、ありがとうございます。24時間以内に{v}ご連絡いたします。', 'qua Zalo': 'Zaloで', 'bằng điện thoại': 'お電話で', 'qua email': 'メールで',
  },
};
export const t = (vi) => DICT[lang]?.[vi] ?? vi;
