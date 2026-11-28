// Khởi động: font, Lenis, GSAP, rồi gọi từng phần
import '@fontsource-variable/manrope';
import '@fontsource/geist-mono/400.css';
import '@fontsource/geist-mono/500.css';
import '@fontsource/geist-mono/600.css';
import { lang } from './core/i18n.js';
if (lang === 'ja') { import('@fontsource/noto-sans-jp/400.css'); import('@fontsource/noto-sans-jp/700.css'); }
import './styles/tokens.css';
import './styles/base.css';
import './styles/sections/hero.css';
import './styles/sections/about.css';
import './styles/sections/photo.css';
import './styles/sections/video.css';
import './styles/sections/frontend.css';
import './styles/sections/webbuild.css';
import './styles/sections/podcast.css';
import './styles/sections/pricing.css';
import './styles/sections/finale.css';
import './styles/sections/contact.css';
import './styles/pfbox.css';

import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import Lenis from 'lenis';
import 'lenis/dist/lenis.css';

import { renderIcons, initIconMotion } from './core/icons.js';
import { initCurtain } from './core/curtain.js';
import { initHud } from './core/hud.js';
import { initCursor } from './core/cursor.js';
import { initViewfinder, viewfinder } from './core/viewfinder.js';
import { initReveals } from './core/motion.js';
import { initBackdrop } from './core/backdrop.js';
import { initHeader } from './sections/header.js';
import { initHero } from './sections/hero.js';
import { initAbout } from './sections/about.js';
import { initPhoto } from './sections/photo.js';
import { initVideo } from './sections/video.js';
import { initWebBuild } from './sections/webbuild.js';
import { initPodcast } from './sections/podcast.js';
import { initEpPlayer } from './core/epplayer.js';
import { initPricing } from './sections/pricing.js';
import { initFinale } from './sections/finale.js';
import { initSnap } from './core/snap.js';
import { initContact } from './sections/contact.js';

gsap.registerPlugin(ScrollTrigger, SplitText);
const curtainOpened = initCurtain(gsap); // màn tách khung logo: vào web + chuyển trang
document.documentElement.classList.add('js');
if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
scrollTo(0, 0);

const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const mobile = matchMedia('(max-width: 900px), (pointer: coarse)').matches;

// Cuộn mượt kiểu điện ảnh (tắt khi giảm chuyển động)
let lenis = null;
if (!reduced) {
  lenis = new Lenis({ lerp: 0.09, wheelMultiplier: 0.9 });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((t) => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
  lenis.stop();
}
window.__lenis = lenis;
window.__vf = viewfinder;
if (import.meta.env.DEV) window.ST = ScrollTrigger;

renderIcons();
const mm = gsap.matchMedia();
const ctx = { reduced, mobile, mm, lenis, viewfinder };

(async () => {
  const header = initHeader(gsap, ScrollTrigger, lenis);
  const hero = await initHero(gsap, ScrollTrigger, ctx);
  initAbout(gsap, ScrollTrigger, ctx);
  initFinale(gsap, ScrollTrigger, ctx); // khởi tạo đúng thứ tự trên trang (ngay sau About) để các đoạn ghim tính vị trí đúng
  initPhoto(gsap, ScrollTrigger, ctx);
  initVideo(gsap, ScrollTrigger, ctx);
  initWebBuild(gsap, ScrollTrigger, ctx);
  initPodcast(gsap, ScrollTrigger, ctx);
  initEpPlayer(); // tập podcast: xem ngay trên trang
  initPricing(gsap, ScrollTrigger, ctx);
  initContact(gsap, ScrollTrigger, ctx);
  header.initNav();
  initReveals(gsap, SplitText, ScrollTrigger);
  initIconMotion(gsap, ScrollTrigger);
  initBackdrop(gsap, ScrollTrigger, ctx);
  initHud(gsap, ScrollTrigger);
  initViewfinder(gsap, ScrollTrigger);
  initCursor(gsap);
  initSnap(gsap, ctx, { hero }); // lăn 1 nhịp = sang thẳng mục kế ở Hero + Câu chốt (máy tính)

  await curtainOpened;
  header.intro();
  hero.intro();
  lenis?.start();
  ScrollTrigger.refresh();
  // mở trang kèm #mục (vd. từ Portfolio bấm "Xem bảng giá") → cuộn tới mục đó
  const target = location.hash && document.querySelector(location.hash);
  if (target) setTimeout(() => (lenis ? lenis.scrollTo(target, { immediate: true, force: true }) : target.scrollIntoView()), 300); // nhảy thẳng, khỏi vướng các phần ghim
})();

// link nội bộ cuộn mượt qua Lenis
document.addEventListener('click', (e) => {
  const a = e.target.closest('a[href]');
  if (!a || !lenis || e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || a.target === '_blank') return;
  let id = a.getAttribute('href');
  // logo / Home trỏ "/" (không đuôi #top): đang ở chính trang đó thì cuộn lên đầu, giữ địa chỉ sạch
  if (!id.startsWith('#')) {
    const u = new URL(a.href, location.href);
    if (u.origin === location.origin && u.pathname === location.pathname && !u.hash && !u.search) id = '#top'; else return;
  }
  const el = id === '#top' ? 0 : document.querySelector(id);
  if (el === null) return;
  e.preventDefault();
  // cuộn tới nơi thì hiện lại thanh menu
  lenis.scrollTo(el, { duration: 1.6, onComplete: () => document.querySelector('.header')?.classList.remove('is-hidden') });
});
