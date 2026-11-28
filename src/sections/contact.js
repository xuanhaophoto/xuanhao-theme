import { initToTop } from '../core/totop.js';
import { t } from '../core/i18n.js';
import { sound } from '../core/sound.js';
import { niceSelect } from '../core/niceselect.js';

// "Anh/chị gọi … giúp mình nhé." — số điện thoại lấy từ trang (Thông tin chung trong trang quản trị)
const callMe = () => {
  const pretty = document.querySelector('.mobile-menu__tel')?.textContent.trim() || '077 2529 177';
  const intl = '+84 ' + pretty.replace(/\D/g, '').replace(/^0/, '').replace(/^(\d{2})(\d{4})(\d+)$/, '$1 $2 $3');
  return t('Anh/chị gọi 077 2529 177 giúp mình nhé.').replace('+84 77 2529 177', intl).replace('077 2529 177', pretty);
};

export function initContact(gsap, ScrollTrigger, { lenis, viewfinder }) {
  const sec = document.querySelector('.contact');
  const avatar = sec.querySelector('.avatar');
  const main = avatar.querySelector('.avatar__main');
  const dot = avatar.querySelector('.avatar__dot');
  const L = 2 * Math.PI * 88;
  gsap.set(main, { strokeDasharray: L, strokeDashoffset: L, rotate: -90, svgOrigin: '100 100' });
  gsap.set(dot, { opacity: 0 });

  // khung ngắm bay tới avatar rồi "cuộn tròn" thành vòng cam
  ScrollTrigger.create({
    trigger: avatar, start: 'top 75%', once: true,
    onEnter: () => {
      gsap.timeline({ delay: 0.5 })
        .to(main, { strokeDashoffset: 0, duration: 1.4, ease: 'power2.inOut' })
        .set(dot, { opacity: 1 }, 0)
        .fromTo(dot, { rotate: 0 }, { rotate: 360, svgOrigin: '100 100', duration: 1.4, ease: 'power2.inOut' }, 0)
        .to(dot, { rotate: '+=360', duration: 8, ease: 'none', repeat: -1 });
    },
  });


  gsap.from(sec.querySelectorAll('.contact__id > *:not(.avatar)'), { y: 20, opacity: 0, filter: 'blur(8px)', duration: 0.6, stagger: 0.08, ease: 'power2.out', scrollTrigger: { trigger: sec, start: 'top 70%', once: true } });

  // ---------- Form đặt lịch ----------
  const form = sec.querySelector('.form');
  const msg = form.querySelector('.form__msg');
  const btn = form.querySelector('.form__send');
  const pkgSel = form.querySelector('#f-package');
  niceSelect(pkgSel); // bảng chọn gói tùy biến (máy tính)
  const pick = form.querySelector('.pick');
  const done = form.querySelector('.form__done');
  form.elements.ts.value = Date.now(); form.elements.lang.value = document.documentElement.lang;

  // danh sách gói lấy thẳng từ bảng giá (tên + giá đã dịch theo ngôn ngữ trang)
  // mỗi khung tab có data-svc (photo|web); nhiều nhóm cùng dịch vụ thì nối danh sách theo thứ tự trên trang
  const plans = {};
  document.querySelectorAll('.pricing__panels .plans').forEach((p) => {
    const svc = p.dataset.svc;
    if (!svc) return;
    plans[svc] = (plans[svc] || []).concat([...p.querySelectorAll('.plan')].map((pl) => ({ name: pl.querySelector('h3').textContent.trim(), price: pl.querySelector('.plan__price').textContent.replace(/\s+/g, ' ').trim(), el: pl })));
  });
  const firstOpt = pkgSel.options[0].textContent;
  const fillPackages = (svc) => {
    pkgSel.innerHTML = `<option value="">${firstOpt}</option>` + (plans[svc] || []).map((p) => `<option value="${p.name}">${p.name} · ${p.price}</option>`).join('');
    showPick();
  };
  const showPick = () => {
    const svc = form.service.value;
    const p = (plans[svc] || []).find((x) => x.name === pkgSel.value);
    pick.hidden = !p;
    if (p) { pick.querySelector('.pick__name').textContent = p.name; pick.querySelector('.pick__price').textContent = p.price; gsap.fromTo(pick, { y: -6, opacity: 0 }, { y: 0, opacity: 1, duration: 0.4, ease: 'power3.out' }); }
  };
  form.querySelectorAll('[name="service"]').forEach((r) => r.addEventListener('change', () => { fillPackages(r.value); form.querySelector('.svc').classList.remove('is-error'); }));
  pkgSel.addEventListener('change', showPick);

  // bấm "Đặt lịch" ở 1 trong 9 gói → chọn sẵn dịch vụ + gói rồi cuộn tới form
  const bookPlan = (svc, name) => {
    const radio = form.querySelector(`[name="service"][value="${svc}"]`);
    if (radio) { radio.checked = true; fillPackages(svc); pkgSel.value = name || ''; showPick(); }
    if (done.hidden === false) reset();
    const go = () => { form.querySelector('#f-name').focus({ preventScroll: true }); gsap.fromTo(form, { boxShadow: '0 0 0 0 rgba(228,156,35,.6)' }, { boxShadow: '0 0 0 14px rgba(228,156,35,0)', duration: 1.1, ease: 'power2.out' }); };
    if (lenis) lenis.scrollTo(form, { offset: -110, duration: 1.4, onComplete: go }); else { form.scrollIntoView({ behavior: 'smooth' }); setTimeout(go, 600); }
  };
  // đến từ trang khác với ?dv=photo|video|web (vd. nút "Đặt lịch chụp như thế này" ở album) → chọn sẵn dịch vụ
  // + &goi=<thứ tự gói trong nhóm> (nút "Đặt lịch" ở trang /bang-gia/) → chọn sẵn cả gói
  const qs = new URLSearchParams(location.search);
  const dv = qs.get('dv');
  if (dv && form.querySelector(`[name="service"][value="${CSS.escape(dv)}"]`)) bookPlan(dv, plans[dv]?.[+qs.get('goi') - 1]?.name);
  Object.entries(plans).forEach(([svc, list]) => list.forEach((p) => p.el.querySelector('.btn').addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); bookPlan(svc, p.name); }, true)));

  const reset = () => { form.reset(); form.elements.ts.value = Date.now(); form.elements.lang.value = document.documentElement.lang; pkgSel.innerHTML = `<option value="">${firstOpt}</option>`; pick.hidden = true; done.hidden = true; form.classList.remove('is-done'); msg.textContent = ''; };
  form.querySelector('.form__again').addEventListener('click', reset);

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    msg.className = 'form__msg';
    let ok = true;
    form.querySelectorAll('.field [required], .field [type="email"]').forEach((f) => {
      const v = f.value.trim();
      const bad = (f.required && !v) || (v && f.pattern && !new RegExp(`^${f.pattern}$`).test(v)) || (v && f.type === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v));
      f.closest('.field').classList.toggle('is-error', !!bad);
      if (bad) ok = false;
    });
    const noSvc = !form.service.value;
    form.querySelector('.svc').classList.toggle('is-error', noSvc);
    if (noSvc || !ok) {
      msg.textContent = noSvc ? t('Chọn giúp mình dịch vụ bạn cần nhé.') : t('Anh/chị kiểm tra lại họ tên và số điện thoại giúp mình nhé.');
      gsap.fromTo(form.querySelector(noSvc ? '.svc' : '.is-error'), { x: -8 }, { x: 0, duration: 0.5, ease: 'elastic.out(1, 0.3)' });
      return;
    }
    btn.disabled = true; btn.classList.add('is-busy');
    msg.textContent = t('Đang gửi…');
    try {
      const res = await fetch(form.action, { method: 'POST', body: new URLSearchParams(new FormData(form)), headers: { Accept: 'application/json' } });
      const data = await res.json();
      if (!data.ok) throw new Error(data.error || t('Gửi chưa được'));
      sound.shutter();
      gsap.fromTo(document.querySelector('.flash'), { autoAlpha: 0.7 }, { autoAlpha: 0, duration: 0.5 });
      // màn hình "Đã nhận": tóm tắt yêu cầu vừa gửi
      const name = form.elements.name.value.trim(), via = form.querySelector('[name="via"]:checked')?.value || 'Zalo';
      done.querySelector('.form__done-text').textContent = t('Cảm ơn {n}! Mình sẽ liên hệ {v} trong 24 giờ.').replace('{n}', name).replace('{v}', t({ Zalo: 'qua Zalo', 'Gọi điện': 'bằng điện thoại', Email: 'qua email' }[via])) + (pkgSel.value ? ` (${pkgSel.value})` : '');
      msg.textContent = '';
      form.classList.add('is-done'); done.hidden = false;
      gsap.fromTo(done.children, { y: 24, opacity: 0 }, { y: 0, opacity: 1, duration: 0.6, stagger: 0.08, ease: 'power3.out' });
      gsap.fromTo(done.querySelector('.ico g'), { rotate: 0 }, { rotate: 120, transformOrigin: '50% 50%', duration: 0.7, ease: 'back.out(3)' });
    } catch (err) {
      msg.textContent = `${t('Chưa gửi được')} (${err.message.includes('JSON') ? t('máy chủ chưa chạy PHP') : err.message}). ${callMe()}`;
    } finally { btn.disabled = false; btn.classList.remove('is-busy'); }
  });

  initToTop(gsap, lenis); // nút về đầu trang (dùng chung mọi trang)
}
