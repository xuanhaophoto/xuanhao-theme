// Ống kính 3D dựng hoàn toàn bằng code (không cần file model).
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

const ACCENT = '#e49c23';

function canvasTex(w, h, draw, { repeat = 1, srgb = true } = {}) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = THREE.RepeatWrapping;
  t.repeat.x = repeat;
  t.anisotropy = 8;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// Vòng có rãnh khía: map (màu + chữ in) và bump (khía)
function ringTextures(kind) {
  // tỉ lệ canvas = chu vi : bề rộng vòng, để chữ không bị kéo giãn
  const H = kind === 'focus' ? 138 : 296;
  const map = canvasTex(2048, H, (g, w, h) => {
    g.fillStyle = kind === 'focus' ? '#141414' : '#161616';
    g.fillRect(0, 0, w, h);
    if (kind === 'focus') {
      // dải thang khoảng cách ở mép trên
      g.fillStyle = '#1b1b1b'; g.fillRect(0, 0, w, h * 0.34);
      g.font = '600 26px "Manrope Variable", sans-serif';
      g.textAlign = 'center'; g.textBaseline = 'middle';
      const marks = ['0.45', '0.5', '0.7', '1', '1.5', '2', '3', '5', '10', '∞'];
      marks.forEach((m, i) => {
        const x = 120 + i * 80;
        g.fillStyle = '#f2f2f2';
        g.fillText(m, x, h * 0.15);
        g.fillRect(x - 1, h * 0.25, 2, 12);
      });
      g.fillStyle = '#bdbdbd'; g.font = '600 20px "Manrope Variable", sans-serif';
      g.fillText('m', 960, h * 0.15);
      g.fillStyle = '#3a3a3a'; g.fillRect(0, h * 0.34, w, 4);
    } else {
      g.fillStyle = '#f2f2f2';
      g.font = '600 30px "Manrope Variable", sans-serif';
      g.textAlign = 'center';
      ['24', '35', '50', '70'].forEach((m, i) => g.fillText(m, 300 + i * 110, h * 0.16));
      g.fillStyle = '#f2f2f2'; g.fillRect(760, h * 0.05, 4, 30);
    }
  });
  const bump = canvasTex(2048, H, (g, w, h) => {
    g.fillStyle = '#808080'; g.fillRect(0, 0, w, h);
    const y0 = kind === 'focus' ? h * 0.36 : h * 0.3;
    const step = kind === 'focus' ? 10 : 26;
    for (let x = 0; x < w; x += step) {
      const grd = g.createLinearGradient(x, 0, x + step, 0);
      grd.addColorStop(0, '#202020'); grd.addColorStop(0.5, '#ffffff'); grd.addColorStop(1, '#202020');
      g.fillStyle = grd;
      g.fillRect(x, y0, step, h - y0 - (kind === 'focus' ? 0 : h * 0.08));
    }
  }, { srgb: false });
  return { map, bump };
}

function frontRingTexture() {
  // vòng mặt trước là RingGeometry 0.9 → 1.0: trên canvas 2048 tương ứng bán kính 922 → 1024 px
  return canvasTex(2048, 2048, (g, w, h) => {
    g.fillStyle = '#121212'; g.fillRect(0, 0, w, h);
    g.translate(w / 2, h / 2);
    const r = 973; // giữa dải chữ
    // chữ đặt dọc theo cung, khoảng cách theo bề rộng thật của từng ký tự
    const write = (text, startDeg, font, color) => {
      g.font = font;
      g.textAlign = 'center'; g.textBaseline = 'middle';
      let a = (startDeg * Math.PI) / 180;
      for (const ch of text) {
        const cw = g.measureText(ch).width + 6;
        a += cw / 2 / r;
        g.save(); g.rotate(a); g.fillStyle = color; g.fillText(ch, 0, -r); g.restore();
        a += cw / 2 / r;
      }
    };
    write('XH ZOOM LENS 24-70mm 1:2.8', -78, '600 62px "Manrope Variable", sans-serif', '#f4f4f4');
    write('ø82mm', 112, '600 58px "Manrope Variable", sans-serif', '#d0d0d0');
    write('XUÂN HÀO', 150, '700 58px "Manrope Variable", sans-serif', '#f4f4f4');
  }, { repeat: 1 });
}

export function createLens(canvas, { lite = false } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !lite, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, lite ? 1.5 : 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

  const camera = new THREE.PerspectiveCamera(30, 1, 0.05, 100);
  camera.position.set(0, 0, 9);

  // Ánh sáng: đèn chính ấm trên-trái, đèn viền cam phía sau
  const key = new THREE.DirectionalLight('#ffffff', 2.4);
  key.position.set(-4, 5, 5);
  scene.add(key);
  const rim = new THREE.PointLight('#ffffff', 18, 20, 1.6);
  rim.position.set(2.5, 1.5, -2.5);
  scene.add(rim);
  scene.add(new THREE.AmbientLight('#ffffff', 0.3));

  const root = new THREE.Group();      // nghiêng theo chuột
  const lens = new THREE.Group();      // trục ống kính dọc theo +Z
  root.add(lens);
  scene.add(root);

  const seg = lite ? 64 : 160;
  // Ống 24-70 f/2.8: thân đen sơn mờ, vòng zoom cao su rộng, vòng nét hẹp, vạch cam thay vạch đỏ
  const paint = lite
    ? new THREE.MeshStandardMaterial({ color: '#161616', metalness: 0.35, roughness: 0.48 })
    : new THREE.MeshPhysicalMaterial({ color: '#161616', metalness: 0.35, roughness: 0.48, clearcoat: 0.4, clearcoatRoughness: 0.35 });
  const black = new THREE.MeshStandardMaterial({ color: '#111111', metalness: 0.2, roughness: 0.75 });
  const chrome = new THREE.MeshStandardMaterial({ color: '#cfcfcf', metalness: 1, roughness: 0.22 });
  const accentMat = new THREE.MeshStandardMaterial({ color: '#c8102e', emissive: '#c8102e', emissiveIntensity: 0.25, metalness: 0.3, roughness: 0.4 });

  const lathe = (pts, mat) => {
    const m = new THREE.Mesh(new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg), mat);
    m.rotation.x = Math.PI / 2;
    lens.add(m);
    return m;
  };
  const tube = (r, len, z, mat) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, seg, 1, true), mat);
    m.rotation.x = Math.PI / 2;
    m.position.z = z;
    lens.add(m);
    return m;
  };

  // thân: đuôi thu nhỏ → thân thẳng → miệng loe có ngàm hood
  lathe([
    [0.8, -1.36], [0.9, -1.36], [0.92, -1.28], [0.96, -1.2], [0.97, 1.05], [1.0, 1.1],
    [1.03, 1.18], [1.03, 1.3], [1.0, 1.34], [0.93, 1.34], [0.9, 1.28],
  ], paint);
  const mount = new THREE.Mesh(new THREE.TorusGeometry(0.8, 0.035, 12, seg), chrome);
  mount.position.z = -1.38;
  lens.add(mount);

  // lòng ống tối
  const inner = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.72, 2.5, seg, 1, true), new THREE.MeshStandardMaterial({ color: '#060606', roughness: 0.9, side: THREE.BackSide }));
  inner.rotation.x = Math.PI / 2;
  inner.position.z = 0.05;
  lens.add(inner);

  // vòng zoom (rộng, phía sau) & vòng lấy nét (hẹp, phía trước)
  const zt = ringTextures('zoom');
  const zoomRing = tube(0.99, 0.9, -0.38, new THREE.MeshStandardMaterial({ map: zt.map, bumpMap: zt.bump, bumpScale: 8, metalness: 0.15, roughness: 0.78 }));
  const ft = ringTextures('focus');
  const focusRing = tube(0.99, 0.42, 0.72, new THREE.MeshStandardMaterial({ map: ft.map, bumpMap: ft.bump, bumpScale: 6, metalness: 0.25, roughness: 0.68 }));
  [-0.83].forEach((z) => { // anh Hào bỏ vạch trắng ở z 0.07, 0.51 và 0.93 (sát vòng đỏ)
    const t = new THREE.Mesh(new THREE.TorusGeometry(0.975, 0.014, 8, seg), chrome);
    t.position.z = z;
    lens.add(t);
  });
  // vạch cam quanh miệng ống
  const accentLine = new THREE.Mesh(new THREE.TorusGeometry(1.012, 0.013, 8, seg), accentMat);
  accentLine.position.z = 1.12;
  lens.add(accentLine);

  // anh Hào bỏ cửa sổ thang khoảng cách (khối đen bên hông) và công tắc AF/MF

  // chữ in trên thân
  const label = new THREE.Mesh(
    new THREE.CylinderGeometry(0.975, 0.975, 0.16, seg, 1, true, Math.PI * 0.15, Math.PI * 0.7),
    new THREE.MeshBasicMaterial({
      map: canvasTex(1024, 128, (g, w, h) => {
        g.clearRect(0, 0, w, h);
        g.font = '600 50px "Manrope Variable", sans-serif';
        g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillStyle = '#f0f0f0';
        g.fillText('XH  ZOOM LENS  24-70mm  1:2.8', w / 2, h / 2);
      }),
      transparent: true, depthWrite: false,
    }),
  );
  label.rotation.x = Math.PI / 2;
  label.position.z = -1.04;
  lens.add(label);

  // Vòng chữ mặt trước
  const frontRing = new THREE.Mesh(
    new THREE.RingGeometry(0.9, 1.0, seg, 1),
    new THREE.MeshStandardMaterial({ map: frontRingTexture(), metalness: 0.3, roughness: 0.55 }),
  );
  frontRing.position.z = 1.343; // nằm trước mép miệng ống để chữ không bị che
  lens.add(frontRing);

  // 9 lá khẩu
  const bladeMat = new THREE.MeshStandardMaterial({ color: '#0d0d0d', metalness: 0.6, roughness: 0.38, side: THREE.DoubleSide });
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.quadraticCurveTo(-0.45, 0.32, -1.02, 0.12);
  shape.quadraticCurveTo(-0.6, -0.06, -0.05, -0.22);
  shape.closePath();
  const bladeGeo = new THREE.ShapeGeometry(shape, 12);
  const aperture = new THREE.Group();
  aperture.position.z = 0.45;
  aperture.scale.setScalar(0.88);
  const blades = [];
  const N = 9;
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2;
    const pivot = new THREE.Group();
    pivot.position.set(Math.cos(a) * 0.98, Math.sin(a) * 0.98, i * 0.002);
    pivot.rotation.z = a;
    const m = new THREE.Mesh(bladeGeo, bladeMat);
    pivot.add(m);
    aperture.add(pivot);
    blades.push(m);
  }
  lens.add(aperture);

  // 3 lớp kính
  const glassMat = lite
    ? new THREE.MeshStandardMaterial({ color: '#2a2a2e', metalness: 1, roughness: 0.04, transparent: true, opacity: 0.38 })
    : new THREE.MeshPhysicalMaterial({
      color: '#ffffff', metalness: 0, roughness: 0.03, transmission: 1, thickness: 0.35, ior: 1.5,
      transparent: true, specularIntensity: 1, specularColor: new THREE.Color('#ffffff'),
      iridescence: 0.55, iridescenceIOR: 1.35, iridescenceThicknessRange: [380, 520], clearcoat: 1, envMapIntensity: 1.6,
    });
  const glassZ = [1.24, 0.9, 0.15];
  const glassR = [0.9, 0.86, 0.8];
  glassZ.forEach((z, i) => {
    const R = glassR[i] * 2.4;
    const theta = Math.asin(glassR[i] / R);
    const g = new THREE.Mesh(new THREE.SphereGeometry(R, lite ? 32 : 64, 12, 0, Math.PI * 2, 0, theta), glassMat);
    g.rotation.x = Math.PI / 2;
    g.position.z = z - R * Math.cos(theta);
    lens.add(g);
  });

  // vệt sáng lia trên mặt kính
  const sheen = new THREE.Mesh(
    new THREE.CircleGeometry(0.9, 48),
    new THREE.MeshBasicMaterial({
      map: canvasTex(512, 512, (g, w, h) => {
        const grd = g.createLinearGradient(0, 0, w, h);
        grd.addColorStop(0.35, 'rgba(255,255,255,0)');
        grd.addColorStop(0.48, 'rgba(255,255,255,0.55)');
        grd.addColorStop(0.52, 'rgba(235,240,255,0.25)');
        grd.addColorStop(0.65, 'rgba(255,255,255,0)');
        g.fillStyle = grd; g.fillRect(0, 0, w, h);
      }),
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.6,
    }),
  );
  sheen.position.z = 1.26;
  lens.add(sheen);

  // Tư thế mặc định 3/4
  const base = { rx: 0.2, ry: -0.62 };
  lens.rotation.set(base.rx, base.ry, 0);
  root.position.y = 0.6;
  lens.scale.setScalar(0.58);

  // ay: tâm ống kính theo phần trăm chiều cao màn hình; size: chiều cao ống kính theo phần trăm màn hình
  const st = { f: 16, focus: 0, tiltX: 0, tiltY: 0, mx: 0, my: 0, dive: 0, auto: lite, t: 0, ay: 0.4, size: 0.3 };
  // đổi phần trăm màn hình → đơn vị 3D tại khoảng cách camera ban đầu
  const viewH = () => 2 * (camera.aspect < 0.8 ? 12 : 9) * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  const baseY = () => (0.5 - st.ay) * viewH();
  const baseScale = () => (st.size * viewH()) / 2.38; // +5%

  function setAperture(f) {
    st.f = f;
    // f/1.8 → mở rộng; f/16 → khép gần kín
    const open = THREE.MathUtils.clamp((Math.log2(f) - Math.log2(1.8)) / (Math.log2(16) - Math.log2(1.8)), 0, 1);
    const rot = THREE.MathUtils.lerp(-1.05, 0.08, open);
    blades.forEach((b) => { b.rotation.z = rot; });
  }
  setAperture(16);

  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // màn hình dọc: lùi camera để ống kính không tràn
    camera.position.z = (w / h < 0.8 ? 12 : 9) * (1 - st.dive) + 1.05 * st.dive;
    camera.updateProjectionMatrix();
  }

  let running = false;
  let raf = 0;
  const clock = new THREE.Clock();
  function frame() {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(clock.getDelta(), 0.05);
    st.t += dt;
    if (st.auto) { st.mx = Math.sin(st.t * 0.4) * 0.5; st.my = Math.cos(st.t * 0.3) * 0.3; }
    const k = 1 - Math.pow(0.001, dt);
    const maxTilt = THREE.MathUtils.degToRad(12) * (1 - st.dive);
    st.tiltY += (st.mx * maxTilt - st.tiltY) * k;
    st.tiltX += (-st.my * maxTilt - st.tiltX) * k;
    root.rotation.set(st.tiltX, st.tiltY, 0);
    lens.rotation.x = base.rx * (1 - st.dive);
    lens.rotation.y = base.ry * (1 - st.dive);
    root.position.y = baseY() * (1 - st.dive);
    lens.scale.setScalar(THREE.MathUtils.lerp(baseScale(), 1, st.dive));
    focusRing.rotation.y = st.focus;
    zoomRing.rotation.y = st.focus * 0.3;
    sheen.material.map.offset.set(st.tiltY * 1.6 + 0.1 * Math.sin(st.t * 0.5), st.tiltX * 1.6);
    const portrait = camera.aspect < 0.8;
    camera.position.z = THREE.MathUtils.lerp(portrait ? 12 : 9, 1.05, Math.pow(st.dive, 1.6));
    camera.lookAt(0, 0, 0);
    renderer.render(scene, camera);
  }

  return {
    st,
    setAperture,
    setFocus(v) { st.focus = v; },
    setDive(v) { st.dive = v; },
    pointer(x, y) { if (!st.auto) { st.mx = x; st.my = y; } },
    // đặt ống kính vào đúng ô chừa sẵn trong bố cục Hero
    place(ay, size) { st.ay = ay; st.size = size; },
    resize,
    start() { if (!running) { running = true; clock.getDelta(); frame(); } },
    stop() { running = false; cancelAnimationFrame(raf); },
    get running() { return running; },
  };
}
