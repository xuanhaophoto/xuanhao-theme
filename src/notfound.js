// Trang 404 (host trả về khi gõ sai link — .htaccess: ErrorDocument 404 /404.html)
// Nhẹ: chỉ menu/footer dùng chung + nền sáng; hiệu ứng "mất nét" chạy bằng CSS (src/styles/notfound.css)
import '@fontsource-variable/manrope';
import '@fontsource/geist-mono/500.css';
import './styles/tokens.css';
import './styles/base.css';
import './styles/lightbg.css';
import './styles/notfound.css';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { renderIcons } from './core/icons.js';
import { initSubpage } from './core/subpage.js';
import { initCurtain } from './core/curtain.js';
import { initLightBg } from './core/lightbg.js';

gsap.registerPlugin(ScrollTrigger);
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const opened = initCurtain(gsap);
renderIcons();
initLightBg(gsap, reduced);
initSubpage(gsap, ScrollTrigger, null);
opened.then(() => document.documentElement.classList.add('nf-go')); // màn tách khung mở xong mới chạy hiệu ứng lấy nét
