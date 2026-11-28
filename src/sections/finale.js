// Câu chốt: một màn hình, tự chạy mỗi lần hiện ra (cuộn xuống hoặc cuộn ngược lên) (không ghim, không tua theo cuộn)
// 1) "Ba cách khác nhau," hiện ra  2) 3 thẻ ảnh · phim · web bay vào, dàn hàng ngang
// 3) 3 thẻ trượt vào giữa, chồng khít làm một  4) khung AF nở ra từ cỡ thẻ, câu "một câu chuyện." lấy nét từng chữ  5) khung khoá cam, AF LOCKED
export function initFinale(gsap, ScrollTrigger, { mm, mobile }) {
  const sec = document.querySelector('.finale');
  const pin = sec.querySelector('.finale__pin');
  const stage = sec.querySelector('.finale__stage');
  const cards = [...sec.querySelectorAll('.finale__card')];
  const frame = sec.querySelector('.finale__frame');
  const corners = frame.querySelectorAll('i');
  const num = sec.querySelector('.finale__num');
  const leadT = sec.querySelector('.finale__lead-t');
  const big = sec.querySelector('.finale__big');
  const under = sec.querySelector('.finale__under');
  const lock = sec.querySelector('.finale__lock');
  const vig = sec.querySelector('.finale__vignette');

  // tách câu chốt thành từng chữ (giữ nguyên .finale__under ở cuối)
  const text = big.firstChild;
  const chars = [...text.textContent].map((ch) => { const s = document.createElement('span'); s.className = 'c'; s.textContent = ch === ' ' ? ' ' : ch; return s; });
  text.replaceWith(...chars);

  // ĐIỆN THOẠI: không dùng chuỗi hoạt ảnh gắn vị trí cuộn (thanh địa chỉ Safari đổi cỡ liên tục → chữ lúc hiện lúc mất).
  // Bố cục tĩnh: tiêu đề → 3 thẻ → câu chốt, hiện dần bằng CSS khi mục vào màn hình, hiện rồi là ở lại (không trả về đầu).
  if (mobile) {
    sec.classList.add('finale--m');
    const items = [sec.querySelector('.finale__lead'), ...cards, big];
    items.forEach((el, i) => el.style.setProperty('--d', `${i * 0.16}s`));
    const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { sec.classList.add('is-in'); io.disconnect(); } }, { threshold: 0.25 });
    io.observe(sec);
    return;
  }

  mm.add('(prefers-reduced-motion: no-preference)', () => {
    // dàn 3 thẻ: máy tính xếp hàng ngang; điện thoại (màn hẹp) xếp hàng dọc cho khỏi chồng chữ
    const narrow = () => stage.clientWidth < 600;
    const spread = () => (narrow() ? 0 : Math.min(stage.clientWidth * 0.33, cards[0].offsetWidth + 60));
    const spreadY = () => (narrow() ? cards[0].offsetHeight + 14 : 0);
    const fromScale = (axis) => (axis === 'x' ? cards[0].offsetWidth / stage.clientWidth : cards[0].offsetHeight / stage.clientHeight);
    gsap.set(cards, { opacity: 0 });
    gsap.set([frame, big, lock], { opacity: 0 });

    // KHÔNG ghim, KHÔNG gắn vào cuộn: mục này đúng 1 màn hình; vào tới nơi (core/snap.js dừng hẳn ở đây khi lăn 1 nhịp) là tự chạy một lần
    const H = 0.18;
    const tl = gsap.timeline({ paused: true });
    // chạy LẠI mỗi lần mục hiện ra (cuộn xuống hay cuộn ngược lên); rời khỏi hẳn thì trả về trạng thái đầu (sau ~1s để không mất hình khi đang trượt đi)
    let rt = null;
    const play = () => { if (rt) rt.kill(); tl.restart(); };
    const reset = () => { if (rt) rt.kill(); rt = gsap.delayedCall(1.1, () => { if (!st.isActive) tl.pause(0); }); };
    // Điện thoại: không có "dừng hẳn" nên chạy ngay khi mục mới ló lên (top 85%) và chỉ trả về đầu khi đã ra khỏi màn hẳn
    // (trước đây trả về khi mục còn 60% trên màn → chữ biến mất lúc anh còn đang nhìn).
    const st = ScrollTrigger.create(mobile
      ? { trigger: sec, start: 'top 85%', end: 'bottom 5%', onEnter: play, onEnterBack: play, onLeave: reset, onLeaveBack: reset }
      : { trigger: sec, start: 'top 30%', end: 'bottom 60%', onEnter: play, onEnterBack: play, onLeave: reset, onLeaveBack: reset });
    addEventListener('resize', () => { if (!tl.isActive()) tl.invalidate(); });
    // Điện thoại: bỏ blur (filter làm iPhone giật), chỉ dùng mờ + trượt; chạy gọn ~2,6s
    const blur = (px) => (mobile ? {} : { filter: `blur(${px}px)` });
    tl.from(leadT, { opacity: 0, x: 30, ...blur(8), duration: 0.12 }, 0)
      .from(num, { opacity: 0, scale: 0.6, duration: 0.08 }, 0.03)
      // 3 thẻ bay vào từ trái · trên · phải, dàn hàng ngang, hơi nghiêng
      .fromTo(cards, { x: (i) => (narrow() ? [-1, 0, 1][i] * stage.clientWidth : [-1.8, 0, 1.8][i] * spread()), y: (i) => (narrow() ? 0 : [0, -260, 0][i]), rotation: (i) => [-14, 0, 14][i], opacity: 0 },
        { x: (i) => [-1, 0, 1][i] * spread(), y: (i) => [-1, 0, 1][i] * spreadY(), rotation: (i) => [-4, 0, 4][i], opacity: 1, duration: 0.2, stagger: 0.04, ease: 'power3.out' }, 0.05)
      .to(vig, { opacity: 1, duration: 0.2 }, 0.2)
      // trượt vào giữa, chồng khít làm một
      // (H = khoảng dừng để khách kịp đọc 3 thẻ khi đã dàn hàng: 0,18 đơn vị ≈ 0,5 giây thật)
      .to(cards, { x: 0, y: (i) => [-6, 0, 6][i], rotation: 0, scale: 0.96, duration: 0.18, ease: 'power2.inOut', stagger: 0.02 }, 0.38 + H)
      .to(cards, { y: 0, scale: 1, duration: 0.06 }, 0.58 + H)
      // khung AF nở ra từ cỡ thẻ, thẻ tan đi
      .fromTo(frame, { opacity: 1, scaleX: () => fromScale('x'), scaleY: () => fromScale('y') }, { scaleX: 1, scaleY: 1, duration: 0.16, ease: 'power3.inOut', immediateRender: false }, 0.64 + H)
      .to(cards, { opacity: 0, scale: 1.25, duration: 0.12 }, 0.64 + H)
      // câu chốt lấy nét từng chữ
      .set(big, { opacity: 1 }, 0.72 + H)
      .from(chars, { opacity: 0, y: 24, ...blur(14), duration: 0.1, stagger: 0.006 }, 0.72 + H)
      // khoá nét: góc khung chuyển cam, hiện AF LOCKED, gạch chân
      .to(corners, { borderColor: '#e49c23', duration: 0.03 }, 0.9 + H)
      .to(lock, { opacity: 1, duration: 0.04 }, 0.9 + H)
      .from(under, { scaleX: 0, duration: 0.06, ease: 'power2.out' }, 0.92 + H)
      .to(vig, { opacity: 0, duration: 0.08, ease: 'none' }, 1.02 + H) // tắt viền tối trước khi hết ghim → không thành vệt ngang khi trôi lên
      .to({}, { duration: 0.06 });
    tl.duration(mobile ? 2.6 : 3.5); // 1,08 đơn vị cũ = 3,0s → thêm H = 0,18 đơn vị ≈ +0,5s (giữ 2,78s/đơn vị)
  });
}
