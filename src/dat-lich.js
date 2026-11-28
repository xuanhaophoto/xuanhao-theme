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
import { sound } from './core/sound.js';
import { datepick } from './core/datepick.js';

gsap.registerPlugin(ScrollTrigger);
initCurtain(gsap);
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
  if (lenis) lenis.scrollTo(top, { offset: -100, duration: 1 }); else top.scrollIntoView({ behavior: 'smooth' });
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
  });
}
const svc = () => form.querySelector('[name="service"]:checked')?.value || '';
// chip nhóm: nhảy tới nhóm gói (không ẩn gì)
form.querySelectorAll('[data-jump]').forEach((b) => b.addEventListener('click', () => { const el = document.getElementById(b.dataset.jump); if (lenis) lenis.scrollTo(el, { offset: -110, duration: 1 }); else el.scrollIntoView({ behavior: 'smooth' }); }));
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
  if (pk) pk.checked = true;
  maxStep = pk ? 3 : 2;
  updateSummary();
  go(pk ? 3 : 2, { scroll: false });
  return true;
}
if (!preselect()) go(1, { scroll: false });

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
    sound.shutter();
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

// trồi hero + thẻ khi vào trang
if (!reduced) {
  gsap.from('.dl-hero > *', { y: 22, opacity: 0, filter: 'blur(8px)', duration: 0.7, stagger: 0.1, ease: 'power2.out', delay: 0.2 });
  gsap.from('.dl-card, .dl-sum', { y: 28, opacity: 0, duration: 0.8, stagger: 0.12, ease: 'power3.out', delay: 0.45, clearProps: 'transform,opacity' });
}
