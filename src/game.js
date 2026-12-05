// Trang /game/: game chém đá "Vũ Điệu Pha Lê" chạy toàn màn hình (code trong src/game/).
import '@fontsource-variable/manrope';
import '@fontsource/geist-mono/600.css';
import './styles/game.css';
import { mountChemDa } from './game/chem-da.js';

const lang = location.pathname.match(/^\/(en|ja)(\/|$)/);
window.chemDa = mountChemDa(document.getElementById('game'), { home: lang ? `/${lang[1]}/` : '/', sounds: '' });
