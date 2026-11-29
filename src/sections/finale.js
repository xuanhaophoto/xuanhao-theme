// Câu chốt — cuộn bình thường (2026-11-29, anh bỏ kiểu "dừng hẳn 1 màn"): cuộn tới là tự chạy, rời khỏi hẳn thì trả về đầu để lần sau chạy lại.
// 1) số 3 + "cách khác nhau," hiện ra  2) 3 thẻ ảnh · phim · web bay vào dàn hàng (2 thẻ bên hơi nghiêng)
// 3) khung AF thu vào ôm câu "một câu chuyện.", chữ lấy nét từng chữ  4) khoá nét: góc cam, AF LOCKED, gạch chân
export function initFinale(gsap, ScrollTrigger, { mm, mobile }) {
  const sec = document.querySelector('.finale');
  const cards = [...sec.querySelectorAll('.finale__card')];
  const frame = sec.querySelector('.finale__frame');
  const corners = frame.querySelectorAll('i');
  const num = sec.querySelector('.finale__num');
  const leadT = sec.querySelector('.finale__lead-t');
  const big = sec.querySelector('.finale__big');
  const under = sec.querySelector('.finale__under');
  const lock = sec.querySelector('.finale__lock');

  // tách câu chốt thành từng chữ (giữ nguyên .finale__under ở cuối); khoảng trắng dùng khoảng trắng cứng (nbsp) vì inline-block nuốt khoảng trắng thường
  const text = big.firstChild;
  const chars = [...text.textContent].map((ch) => { const s = document.createElement('span'); s.className = 'c'; s.textContent = ch === ' ' ? ' ' : ch; return s; });
  text.replaceWith(...chars);

  mm.add('(prefers-reduced-motion: no-preference)', () => {
    const narrow = () => innerWidth <= 640; // điện thoại: thẻ xếp dọc, bay lên thẳng, không nghiêng
    const blur = (px) => (mobile ? {} : { filter: `blur(${px}px)` }); // iPhone: bỏ blur cho khỏi giật
    // LUẬT: chỉ dùng fromTo (giá trị đầu + cuối rõ ràng), KHÔNG dùng .from(): iPhone co thanh địa chỉ → resize → tl.invalidate() lúc đang ở trạng thái ẩn → .from() ghi nhầm "ẩn" làm trạng thái cuối → chữ mất hẳn.
    const tl = gsap.timeline({ paused: true })
      .fromTo(num, { opacity: 0, scale: 0.5 }, { opacity: 1, scale: 1, duration: 0.6, ease: 'back.out(2)' }, 0)
      .fromTo(leadT, { opacity: 0, x: 30, ...blur(8) }, { opacity: 1, x: 0, ...blur(0), duration: 0.6, ease: 'power3.out' }, 0.12)
      .fromTo(cards,
        { opacity: 0, x: (i) => (narrow() ? 0 : [-140, 0, 140][i]), y: (i) => (narrow() ? 36 : [50, 110, 50][i]), rotation: (i) => (narrow() ? 0 : [-16, 0, 16][i]), scale: 0.9 },
        { opacity: 1, x: 0, y: (i) => (narrow() ? 0 : [12, 0, 12][i]), rotation: (i) => (narrow() ? 0 : [-4, 0, 4][i]), scale: 1, duration: 0.9, stagger: 0.12, ease: 'power3.out' }, 0.3)
      .fromTo(frame, { opacity: 0, scale: 1.3 }, { opacity: 1, scale: 1, duration: 0.6, ease: 'power3.out' }, 0.95)
      .fromTo(chars, { opacity: 0, y: 24, ...blur(14) }, { opacity: 1, y: 0, ...blur(0), duration: 0.5, stagger: 0.03, ease: 'power3.out' }, 1.05)
      .to(corners, { borderColor: '#e49c23', duration: 0.15 }, 1.7)
      .fromTo(lock, { opacity: 0 }, { opacity: 1, duration: 0.2 }, 1.7)
      .fromTo(under, { scaleX: 0 }, { scaleX: 1, duration: 0.4, ease: 'power2.out' }, 1.75);
    const play = () => { if (tl.progress() === 0) tl.play(); };
    const st1 = ScrollTrigger.create({ trigger: sec, start: 'top 70%', end: 'bottom 30%', onEnter: play, onEnterBack: play });
    const st2 = ScrollTrigger.create({ trigger: sec, start: 'top bottom', end: 'bottom top', onLeave: () => tl.pause(0), onLeaveBack: () => tl.pause(0) });
    const rs = () => { if (!tl.isActive()) tl.invalidate(); };
    addEventListener('resize', rs);
    return () => { removeEventListener('resize', rs); st1.kill(); st2.kill(); tl.revert(); };
  });
}
