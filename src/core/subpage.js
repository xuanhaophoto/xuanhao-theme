// Phần chung cho mọi trang con (Portfolio, About, trang mới…): menu + footer giống trang chủ, nút âm thanh, nút về đầu trang.
// HTML: <!-- @header --> sau <body>, <!-- @footer --> trước <script> cuối trang.
// Trang mới: đặt <!-- @header --> ngay sau <body> trong HTML, rồi gọi initSubpage() trong file JS của trang.
import { initHeader } from '../sections/header.js';
import { initSoundButton } from './sound.js';
import { initToTop } from './totop.js';

export function initSubpage(gsap, ScrollTrigger, lenis) {
  const header = initHeader(gsap, ScrollTrigger, lenis);
  header.intro();
  initSoundButton();
  initToTop(gsap, lenis); // footer: nút về đầu trang
  return header;
}
