// Trang Đặt lịch (/dat-lich/): form 3 bước (dịch vụ → gói + ngày → liên hệ) + thẻ tóm tắt; gửi vào /send.php như form cũ.
// HTML: templates/dat-lich.php · CSS: styles/dat-lich.css (+ dùng lại ô nhập/thẻ chọn của sections/contact.css)
import '@fontsource-variable/manrope';
import '@fontsource/geist-mono/400.css';
import '@fontsource/geist-mono/500.css';
import '@fontsource/geist-mono/600.css';
import { lang, t } from './core/i18n.js';
if (lang === 'ja') { import('@fontsource/noto-sans-jp/400.css'); import('@fontsource/noto-sans-jp/700.css'); }
import './styles/tokens.css';
import './styles/base.css';
import './styles/lightbg.css';
import './styles/bang-gia.css'; // khung ngắm đầu trang dùng chung với /bang-gia/
import './styles/sections/contact.css';
import './styles/dat-lich.css';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { renderIcons } from './core/icons.js';
import { initCursor } from './core/cursor.js';
import { initSubpage } from './core/subpage.js';
import { initCurtain } from './core/curtain.js';
import { initLightBg } from './core/lightbg.js';
import { datepick } from './core/datepick.js';

gsap.registerPlugin(ScrollTrigger);
const curtainOpened = initCurtain(gsap); // màn tách khung logo: vào web + chuyển trang
if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

let lenis = null;
if (!reduced) {
  lenis = new Lenis({ lerp: 0.09 });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((t) => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
  window.__lenis = lenis;
}
renderIcons();
initCursor(gsap);
initSubpage(gsap, ScrollTrigger, lenis);
initLightBg(gsap, reduced);

// "Anh/chị gọi … giúp mình nhé." — số điện thoại lấy từ menu (Thông tin chung trong trang quản trị)
const callMe = () => {
  const pretty = document.querySelector('.mobile-menu__tel')?.textContent.trim() || '077 2529 177';
  const intl = '+84 ' + pretty.replace(/\D/g, '').replace(/^0/, '').replace(/^(\d{2})(\d{4})(\d+)$/, '$1 $2 $3');
  return t('Anh/chị gọi 077 2529 177 giúp mình nhé.').replace('+84 77 2529 177', intl).replace('077 2529 177', pretty);
};

// ---------- Form 3 bước ----------
const form = document.querySelector('.dl-form');
const steps = [...form.querySelectorAll('.dl-step')];
const prog = [...document.querySelectorAll('.dl-prog button')];
const sum = document.querySelector('.dl-sum');
const msg = form.querySelector('.form__msg');
const sendBtn = form.querySelector('.dl-send');
const done = form.querySelector('.dl-done');
const svcTiles = [...form.querySelectorAll('[name="service"]')];
const groups = [...form.querySelectorAll('.dl-plans')];
let cur = 1, maxStep = 1;
sum.querySelectorAll('[data-none]').forEach((el) => { el.dataset.none = el.textContent; }); // chữ "Chưa chọn" đã dịch theo ngôn ngữ trang
form.elements.ts.value = Date.now(); form.elements.lang.value = document.documentElement.lang;
datepick(form.querySelector('#f-date'), form.elements.date, { lang }); // lịch riêng của web, ngày đã qua không chọn được

const scrollTop = () => {
  const top = document.querySelector('.dl-wrap');
  if (!lenis) { top.scrollIntoView({ behavior: 'smooth' }); return; }
  // đổi bước làm trang ngắn lại đột ngột → Lenis còn nhớ vị trí cũ, tính sai đích (dừng gần cuối trang). Đồng bộ lại vị trí thật rồi mới cuộn lên đầu khung nhập.
  lenis.resize();
  lenis.scrollTo(window.scrollY, { immediate: true, force: true });
  // điện thoại: thẻ tóm tắt nằm trên → cuộn thẳng tới tiêu đề bước đang nhập; máy tính: tới đầu khung (thanh 1-2-3)
  const phone = matchMedia('(max-width: 900px)').matches;
  const el = (phone && document.querySelector('.dl-step:not([hidden]) .dl-step__title, .dl-done:not([hidden])')) || top;
  lenis.scrollTo(Math.max(0, el.getBoundingClientRect().top + window.scrollY - (phone ? 90 : 100)), { duration: 1, force: true });
};

function go(n, { scroll = true } = {}) {
  n = Math.max(1, Math.min(3, n));
  maxStep = Math.max(maxStep, n);
  steps.forEach((s) => { s.hidden = s.dataset.step !== String(n); });
  done.hidden = true;
  cur = n;
  prog.forEach((b, i) => {
    b.disabled = i + 1 > maxStep;
    b.classList.toggle('is-on', i + 1 === n);
    b.classList.toggle('is-done', i + 1 < n);
  });
  const step = steps[n - 1];
  if (!reduced) gsap.fromTo(step.children, { y: 18, opacity: 0 }, { y: 0, opacity: 1, duration: 0.5, stagger: 0.06, ease: 'power3.out', clearProps: 'transform,opacity' });
  step.querySelector('.dl-step__title').focus({ preventScroll: true });
  if (scroll) scrollTop();
}

// chọn dịch vụ → hiện đúng nhóm gói
function showPlans(svc) {
  groups.forEach((g) => {
    const on = g.dataset.svc === svc;
    g.hidden = !on;
    g.querySelectorAll('input').forEach((i) => { i.disabled = !on; });
    if (on) pickGroup(g, g.querySelector('.dl-plan:not(.dl-plan--none) input:checked')?.closest('.dl-group')?.id || ''); // gói đã chọn sẵn → mở đúng nhóm
  });
}
const svc = () => form.querySelector('[name="service"]:checked')?.value || '';
// chip nhóm = tab (anh chọn 2.12): chọn nhóm nào mới hiện gói của nhóm đó, đỡ cuộn dài. Dịch vụ chỉ 1 nhóm (không có chip) thì hiện luôn.
function pickGroup(box, id) {
  const chips = [...box.querySelectorAll('.dl-chip')];
  if (!chips.length) { box.querySelectorAll('.dl-group').forEach((g) => { g.hidden = false; }); return; }
  chips.forEach((c) => { const on = c.dataset.jump === id; c.classList.toggle('is-on', on); c.setAttribute('aria-pressed', String(on)); });
  box.querySelectorAll('.dl-group').forEach((g) => {
    const was = !g.hidden; g.hidden = g.id !== id;
    if (!g.hidden && !was && !reduced) gsap.fromTo(g.querySelectorAll('.dl-pw'), { y: 14, opacity: 0 }, { y: 0, opacity: 1, duration: 0.45, stagger: 0.05, ease: 'power3.out', clearProps: 'transform,opacity' });
  });
  box.classList.toggle('is-picked', !!id);
}
form.querySelectorAll('[data-jump]').forEach((b) => b.addEventListener('click', () => pickGroup(b.closest('.dl-plans'), b.dataset.jump)));
const pkgInput = () => form.querySelector('.dl-plans:not([hidden]) [name="package"]:checked');

// chi tiết gói (Bạn nhận / Không gồm / thời gian) hiện ở thẻ tóm tắt: rê chuột vào gói = xem trước, chọn gói = giữ. Điện thoại: chi tiết bung ngay dưới gói đã chọn (CSS)
const more = sum.querySelector('.dl-sum__more');
function showMore(input) {
  const src = input?.closest('.dl-pw')?.querySelector('.dl-more');
  more.hidden = !src; more.innerHTML = src ? src.innerHTML : '';
}
form.querySelectorAll('.dl-pw').forEach((w) => {
  w.addEventListener('mouseenter', () => showMore(w.querySelector('input')));
  w.addEventListener('focusin', () => showMore(w.querySelector('input')));
  w.addEventListener('mouseleave', () => { const c = pkgInput(); showMore(c && c.value ? c : null); });
});

function updateSummary() {
  const tile = form.querySelector('[name="service"]:checked')?.closest('.svc__tile');
  const p = pkgInput();
  const set = (k, v) => { const el = sum.querySelector(`[data-sum="${k}"]`); el.textContent = v || el.dataset.none || ''; el.classList.toggle('is-set', !!v); };
  set('svc', tile?.querySelector('b').textContent);
  set('pkg', p && p.value ? p.closest('.dl-plan').querySelector('.dl-plan__t b').textContent : '');
  const price = +(p?.dataset.price || 0);
  const row = sum.querySelector('.dl-sum__price');
  row.hidden = !price;
  if (price) row.querySelector('dd').textContent = price.toLocaleString('vi-VN') + '₫';
  const d = form.elements.date.value;
  set('date', d ? new Date(d + 'T00:00').toLocaleDateString(lang === 'vi' ? 'vi-VN' : lang === 'ja' ? 'ja-JP' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric' }) : '');
  sum.classList.toggle('is-empty', !tile);
  showMore(p && p.value ? p : null);
}

svcTiles.forEach((r) => r.addEventListener('change', () => {
  showPlans(r.value);
  form.querySelector('.dl-svc').classList.remove('is-error');
  updateSummary();
  setTimeout(() => go(2), reduced ? 0 : 260);
}));
form.addEventListener('change', (e) => { if (e.target.name === 'package' || e.target.name === 'date') updateSummary(); });
form.querySelectorAll('[data-go]').forEach((b) => b.addEventListener('click', () => go(+b.dataset.go)));
prog.forEach((b) => b.addEventListener('click', () => go(+b.dataset.go)));
form.querySelector('[data-next="3"]').addEventListener('click', () => go(3));

// vào từ nút khác: ?dv=photo|video|web → bước 2 · &goi=<thứ tự gói trong dịch vụ> → bước 3 với gói đã chọn
function preselect() {
  const qs = new URLSearchParams(location.search);
  const dv = qs.get('dv');
  const r = dv && form.querySelector(`[name="service"][value="${CSS.escape(dv)}"]`);
  if (!r) return false;
  r.checked = true; showPlans(dv);
  const goi = +qs.get('goi');
  const pk = goi && [...form.querySelectorAll(`.dl-plans[data-svc="${dv}"] .dl-plan:not(.dl-plan--none) input`)][goi - 1];
  if (pk) { pk.checked = true; pickGroup(pk.closest('.dl-plans'), pk.closest('.dl-group')?.id || ''); } // mở sẵn nhóm của gói đã chọn
  maxStep = pk ? 3 : 2;
  updateSummary();
  go(pk ? 3 : 2, { scroll: false });
  return true;
}
if (!preselect()) go(1, { scroll: false });
// vào từ nút "Đặt lịch" ở trang khác (đã chọn sẵn): xem xong hiệu ứng đầu trang thì tự cuộn tới form
else Promise.resolve(curtainOpened).then(() => setTimeout(scrollTop, reduced ? 0 : 1700));

// ---------- gửi ----------
const reset = () => {
  form.reset(); form.querySelector('#f-date').value = ''; form.elements.ts.value = Date.now(); form.elements.lang.value = document.documentElement.lang;
  groups.forEach((g) => { g.hidden = true; g.querySelectorAll('input').forEach((i) => { i.disabled = true; }); });
  msg.textContent = ''; maxStep = 1; updateSummary(); go(1);
  document.querySelector('.dl-card').classList.remove('is-done');
};
form.querySelector('.dl-again').addEventListener('click', reset);

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  msg.className = 'form__msg';
  if (!svc()) { go(1); form.querySelector('.dl-svc').classList.add('is-error'); msg.textContent = t('Chọn giúp mình dịch vụ bạn cần nhé.'); return; }
  let ok = true;
  form.querySelectorAll('.dl-step[data-step="3"] .field [required], .dl-step[data-step="3"] [type="email"]').forEach((f) => {
    const v = f.value.trim();
    const bad = (f.required && !v) || (v && f.pattern && !new RegExp(`^${f.pattern}$`).test(v)) || (v && f.type === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v));
    f.closest('.field').classList.toggle('is-error', !!bad);
    if (bad) ok = false;
  });
  if (!ok) {
    msg.textContent = t('Anh/chị kiểm tra lại họ tên và số điện thoại giúp mình nhé.');
    gsap.fromTo(form.querySelector('.is-error'), { x: -8 }, { x: 0, duration: 0.5, ease: 'elastic.out(1, 0.3)' });
    return;
  }
  sendBtn.disabled = true; sendBtn.classList.add('is-busy');
  msg.textContent = t('Đang gửi…');
  try {
    const res = await fetch(form.action, { method: 'POST', body: new URLSearchParams(new FormData(form)), headers: { Accept: 'application/json' } });
    const data = await res.json();
    if (!data.ok) throw new Error(data.error || t('Gửi chưa được'));
    gsap.fromTo(document.querySelector('.flash'), { autoAlpha: 0.7 }, { autoAlpha: 0, duration: 0.5 });
    const name = form.elements.name.value.trim(), via = form.querySelector('[name="via"]:checked')?.value || 'Zalo';
    const p = pkgInput();
    done.querySelector('.dl-done__text').textContent = t('Cảm ơn {n}! Mình sẽ liên hệ {v} trong 24 giờ.').replace('{n}', name).replace('{v}', t({ Zalo: 'qua Zalo', 'Gọi điện': 'bằng điện thoại', Email: 'qua email' }[via])) + (p && p.value ? ` (${p.value})` : '');
    msg.textContent = '';
    steps.forEach((s) => { s.hidden = true; });
    prog.forEach((b) => { b.classList.add('is-done'); b.classList.remove('is-on'); b.disabled = true; });
    done.hidden = false;
    document.querySelector('.dl-card').classList.add('is-done');
    gsap.fromTo(done.children, { y: 24, opacity: 0 }, { y: 0, opacity: 1, duration: 0.6, stagger: 0.08, ease: 'power3.out' });
    gsap.fromTo(done.querySelector('.ico g'), { rotate: 0 }, { rotate: 120, transformOrigin: '50% 50%', duration: 0.7, ease: 'back.out(3)' });
    done.querySelector('.dl-done__title').focus({ preventScroll: true });
    scrollTop();
  } catch (err) {
    msg.textContent = `${t('Chưa gửi được')} (${err.message.includes('JSON') ? t('máy chủ chưa chạy PHP') : err.message}). ${callMe()}`;
  } finally { sendBtn.disabled = false; sendBtn.classList.remove('is-busy'); }
});

// ---------- Đầu trang: khung ngắm khép vào → ô lấy nét săn nét rồi khoá (chớp sáng) → chữ trồi từng từ, dòng 2 màu nâu cam ----------
const hero = document.querySelector('.dl-hero');
// tách chữ: mỗi dòng (theo <br>) một nhóm, dòng cuối tô màu nhấn; tiếng Nhật tách từng chữ
const splitLines = (el) => {
  const lines = el.innerHTML.split(/<br\s*\/?>/i).map((l) => l.replace(/<[^>]+>/g, '').trim());
  el.setAttribute('aria-label', lines.join(' '));
  el.innerHTML = lines.map((l, i) => (lang === 'ja' ? [...l] : l.split(/\s+/)).map((w) => `<span class="w${i === lines.length - 1 ? ' w--acc' : ''}" aria-hidden="true"><span>${w}</span></span>`).join(lang === 'ja' ? '' : ' ')).join('<br />');
  return el.querySelectorAll('.w > span');
};
const words = splitLines(hero.querySelector('.dl-hero__title'));
const unmask = function () { this.targets().forEach((x) => x.parentNode.classList.add('is-done')); }; // trồi xong bỏ khe che để dấu không bị cắt

// ngày hôm nay + mã thời gian chạy như máy quay đang ghi (25 hình/giây)
const p2 = (n) => String(n).padStart(2, '0');
const now = new Date();
hero.querySelector('.dl-hud-date').textContent = `${p2(now.getDate())}.${p2(now.getMonth() + 1)}.${now.getFullYear()}`;
const tc = hero.querySelector('.bg-tc');
const t0 = performance.now();
const tick = () => { const f = Math.floor((performance.now() - t0) / 40); tc.textContent = `${p2(Math.floor(f / 90000) % 24)}:${p2(Math.floor(f / 1500) % 60)}:${p2(Math.floor(f / 25) % 60)}:${p2(f % 25)}`; };
reduced ? tick() : gsap.ticker.add(tick);

// mũi tên "bắt đầu": cuộn mượt tới form
hero.querySelector('.dl-cue').addEventListener('click', (e) => { e.preventDefault(); scrollTop(); });

if (!reduced) {
  const flash = document.querySelector('.flash');
  const frame = hero.querySelectorAll('.bg-hero__frame > i');
  const af = hero.querySelector('.bg-hero__af');
  gsap.set([document.querySelector('.dl-card'), sum], { y: 40, opacity: 0 });
  const tl = gsap.timeline({ paused: true, delay: 0.15 });
  tl.from(frame, { x: (i) => (i % 2 ? 60 : -60), y: (i) => (i < 2 ? -40 : 40), opacity: 0, duration: 1.1, ease: 'expo.out', stagger: 0.04 })
    .from(hero.querySelectorAll('.bg-hud'), { opacity: 0, y: (i) => (i < 2 ? -8 : 8), duration: 0.6, stagger: 0.06, ease: 'power2.out' }, 0.3)
    .fromTo(af, { scale: 1.5, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.7, ease: 'power3.out' }, 0.2)
    .to(af, { scale: 0.96, duration: 0.12, yoyo: true, repeat: 3, ease: 'power1.inOut' }) // săn nét
    .add(() => { if (flash) gsap.fromTo(flash, { autoAlpha: 0.55 }, { autoAlpha: 0, duration: 0.6, ease: 'power2.out' }); }) // khoá nét: chớp
    .to(af, { opacity: 0, scale: 1.04, duration: 0.6, ease: 'power2.in' }, '+=0.25')
    .fromTo(hero.querySelector('.dl-live'), { clipPath: 'inset(0% 50% 0% 50% round 999px)', opacity: 0 }, { clipPath: 'inset(0% 0% 0% 0% round 999px)', opacity: 1, duration: 0.8, ease: 'expo.out', clearProps: 'clipPath' }, 0.5)
    .from(words, { yPercent: 140, rotate: 4, onComplete: unmask, duration: 1.1, ease: 'expo.out', stagger: 0.06 }, 0.6)
    .from(hero.querySelector('.dl-hero__lead'), { opacity: 0, y: 20, filter: 'blur(8px)', duration: 0.8, ease: 'power3.out' }, 1.05)
    .from(hero.querySelector('.dl-cue'), { opacity: 0, scale: 0.6, duration: 0.7, ease: 'back.out(2)' }, 1.3)
    // form + thẻ tóm tắt trồi lên sau cùng
    .to([document.querySelector('.dl-card'), sum], { y: 0, opacity: 1, duration: 0.9, stagger: 0.12, ease: 'power3.out', clearProps: 'transform,opacity' }, 1.25);
  Promise.resolve(curtainOpened).then(() => tl.play());
  // cuộn qua: chữ trôi nhẹ lên, khung ngắm nở ra rồi mờ
  gsap.to(hero.querySelector('.bg-hero__in'), { yPercent: -14, opacity: 0.25, ease: 'none', scrollTrigger: { trigger: hero, start: 'top top', end: 'bottom top', scrub: true } });
  gsap.to(hero.querySelector('.bg-hero__frame'), { scale: 1.06, opacity: 0, ease: 'none', scrollTrigger: { trigger: hero, start: '30% top', end: 'bottom top', scrub: true } });
}
