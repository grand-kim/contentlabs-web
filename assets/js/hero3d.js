/* 첫 화면 3D 장면 — 「모션그래픽 작업 중인 책상」
 * 모니터 안에서 모션그래픽 툴이 실제로 돌아간다: 미리보기 창의 강의 인트로가 움직이고,
 * 아래 타임라인의 재생 막대가 키프레임을 지나가며, 오른쪽 속성 값이 따라 바뀐다(6초 반복).
 * 책상 위에는 키보드, 펜 태블릿, 스토리보드 메모.
 * - 화면 안 애니메이션은 이 영역이 보일 때만 돌린다(화면 밖이면 멈춤)
 * - 움직임 줄이기 설정이면 한 장면에서 멈춘 채로 그린다
 * - WebGL 을 못 쓰면 assets/img/hero/hero-3d.webp 정지 이미지가 그대로 보인다
 * three.js(MIT) 는 assets/vendor 에 함께 올려 둠 — 외부 CDN 에 기대지 않는다 */
import * as THREE from '../vendor/three.module.min.js';

const box = document.getElementById('hero3d');
if (box) start(box).catch(() => {});

async function start(box) {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'low-power', preserveDrawingBuffer: true }); }
  catch (e) { return; }                                   // WebGL 없음 → 정지 이미지 유지
  if (document.fonts && document.fonts.ready) { try { await document.fonts.ready; } catch (e) {} }

  const LIME = '#C9F04A', SANS = '"IBM Plex Sans KR", "Noto Sans KR", sans-serif', MONO = '"IBM Plex Mono", monospace';
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const aniso = renderer.capabilities.getMaxAnisotropy();

  const scene = new THREE.Scene();
  const LOOK = new THREE.Vector3(0.15, 1.15, 0.35);
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
  camera.position.set(2.3, 3.0, 7.6);
  camera.lookAt(LOOK);

  scene.add(new THREE.HemisphereLight(0xffffff, 0xdfe2d8, 2.2));
  const sun = new THREE.DirectionalLight(0xffffff, 1.8);
  sun.position.set(-2, 10, 5);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4 });
  sun.shadow.radius = 8;
  sun.shadow.bias = -0.0004;
  scene.add(sun);

  const ground = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), new THREE.ShadowMaterial({ opacity: 0.06 }));
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  const mat = (color, rough = 0.6, metal = 0) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal });
  const tex = c => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso; return t; };
  const cv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
  const rr = (g, x, y, w, h, r) => { g.beginPath(); g.roundRect(x, y, w, h, r); };
  function addBox(parent, w, h, d, m, x, y, z, shadow = true) {
    const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
    o.position.set(x, y, z); o.castShadow = shadow; o.receiveShadow = true; parent.add(o); return o;
  }
  function topFace(parent, w, d, map, y) {                 // 상자 윗면에 그림 붙이기 (그림 위쪽 = 안쪽)
    const p = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshStandardMaterial({ map, roughness: 0.75 }));
    p.rotation.x = -Math.PI / 2; p.position.y = y; p.receiveShadow = true; parent.add(p); return p;
  }

  /* ───────── 모니터 화면: 모션그래픽 툴 (매 프레임 다시 그림) ───────── */
  const SW = 1600, SH = 1000, LOOP = 6;
  const [sc, g] = cv(SW, SH);
  const screenTex = tex(sc);
  const clamp = v => Math.max(0, Math.min(1, v));
  const ease = v => 1 - Math.pow(1 - v, 3);
  const prog = (t, a, b) => ease(clamp((t - a) / (b - a)));

  const PV = { x: 76, y: 64, w: 992, h: 558 };             // 미리보기 (16:9)
  const TL = { x: 300, x2: 1560, y: 664 };                 // 타임라인 눈금 구간
  const tx = s => TL.x + (TL.x2 - TL.x) * (s / LOOP);
  const LAYERS = [                                         // 이름, 시작, 끝, 키프레임
    ['배경', 0, 6, [0, 5.2]],
    ['원형', 0.3, 6, [0.3, 1.0, 5.2]],
    ['라벨', 0.6, 6, [0.6, 1.1]],
    ['제목', 0.8, 6, [0.8, 1.6, 5.2, 5.9]],
    ['밑줄', 1.4, 6, [1.4, 2.2]],
    ['부제', 2.0, 6, [2.0, 2.6]],
    ['아이콘', 2.6, 6, [2.6, 3.0, 3.4]],
  ];
  const SEL = 3;                                           // 선택된 레이어: 제목

  function drawScreen(t) {
    g.fillStyle = '#141615'; g.fillRect(0, 0, SW, SH);
    // 위쪽 막대
    g.fillStyle = '#1C1F1E'; g.fillRect(0, 0, SW, 44);
    ['#3A3F3C', '#3A3F3C', '#3A3F3C'].forEach((c, i) => { g.fillStyle = c; g.beginPath(); g.arc(24 + i * 22, 22, 6, 0, 7); g.fill(); });
    g.font = `500 20px ${MONO}`; g.fillStyle = '#8A918C'; g.textBaseline = 'middle';
    g.fillText('01차시_인트로  —  모션그래픽', 104, 23);
    const sec = Math.floor(t), fr = Math.floor((t % 1) * 30);
    g.fillStyle = LIME; g.textAlign = 'right'; g.fillText(`00:00:0${sec}:${String(fr).padStart(2, '0')}`, SW - 24, 23); g.textAlign = 'left';
    // 왼쪽 도구 줄
    for (let i = 0; i < 6; i++) { g.fillStyle = i === 1 ? '#2E3330' : '#1F2321'; rr(g, 18, 70 + i * 52, 38, 38, 8); g.fill();
      g.strokeStyle = i === 1 ? LIME : '#59605B'; g.lineWidth = 3; g.strokeRect(29, 81 + i * 52, 16, 16); }

    drawPreview(t);
    drawProps(t);
    drawTimeline(t);
  }

  function drawPreview(t) {
    const { x, y, w, h } = PV;
    const out = 1 - prog(t, 5.2, 5.9);                     // 끝에서 사라짐
    g.save(); rr(g, x, y, w, h, 6); g.clip();
    g.fillStyle = '#F4F5EF'; g.fillRect(x, y, w, h);
    // 큰 원 (라임)
    const cs = prog(t, 0.3, 1.0) * out;
    g.fillStyle = LIME; g.beginPath(); g.arc(x + w * 0.80, y + h * 0.46, 210 * cs, 0, 7); g.fill();
    g.strokeStyle = '#15171A'; g.lineWidth = 3; g.beginPath(); g.arc(x + w * 0.80, y + h * 0.46, 250 * cs, -0.6, 1.9); g.stroke();
    // 라벨
    const la = prog(t, 0.6, 1.1) * out;
    g.globalAlpha = la; g.fillStyle = '#15171A'; rr(g, x + 72, y + 120 - (1 - la) * 20, 132, 44, 22); g.fill();
    g.fillStyle = '#F4F5EF'; g.font = `600 22px ${SANS}`; g.textBaseline = 'middle'; g.fillText('제 1 차시', x + 96, y + 143 - (1 - la) * 20);
    // 제목 (선택된 레이어)
    const ta = prog(t, 0.8, 1.6) * out, tdx = (1 - ta) * -60;
    g.globalAlpha = ta; g.fillStyle = '#15171A'; g.font = `700 62px ${SANS}`; g.textBaseline = 'alphabetic';
    g.fillText('직장 내 괴롭힘', x + 72 + tdx, y + 252); g.fillText('예방교육', x + 72 + tdx, y + 332);
    // 밑줄
    const ua = prog(t, 1.4, 2.2) * out;
    g.globalAlpha = out; g.fillStyle = LIME; g.fillRect(x + 72, y + 352, 250 * ua, 12); g.fillStyle = '#15171A'; g.fillRect(x + 72, y + 364, 250 * ua, 3);
    // 부제
    const sa = prog(t, 2.0, 2.6) * out;
    g.globalAlpha = sa; g.fillStyle = '#5B615C'; g.font = `500 26px ${SANS}`; g.fillText('존중하는 일터를 위한 첫걸음', x + 72, y + 420 + (1 - sa) * 14);
    // 아이콘 세 개
    [0, 1, 2].forEach(i => {
      const a = prog(t, 2.6 + i * 0.2, 3.0 + i * 0.2) * out, cx = x + 96 + i * 76, cy = y + 486, r = 24 * a;
      g.globalAlpha = Math.min(1, a * 1.5); g.fillStyle = ['#15171A', '#FFFFFF', '#15171A'][i];
      if (i === 1) { g.strokeStyle = '#15171A'; g.lineWidth = 3; g.beginPath(); g.arc(cx, cy, r, 0, 7); g.fill(); g.stroke(); }
      else if (i === 0) { rr(g, cx - r, cy - r, r * 2, r * 2, 6); g.fill(); }
      else { g.beginPath(); g.moveTo(cx, cy - r); g.lineTo(cx + r, cy + r); g.lineTo(cx - r, cy + r); g.closePath(); g.fill(); }
    });
    g.globalAlpha = 1;
    // 안전 영역 점선
    g.setLineDash([8, 8]); g.strokeStyle = 'rgba(21,23,26,.18)'; g.lineWidth = 2; g.strokeRect(x + 40, y + 30, w - 80, h - 60); g.setLineDash([]);
    // 선택 상자 (제목)
    if (ta > 0.05) {
      const bx = x + 60 + tdx, by = y + 196, bw = 470, bh = 150;
      g.globalAlpha = ta; g.strokeStyle = '#3B82F6'; g.lineWidth = 2; g.strokeRect(bx, by, bw, bh);
      g.fillStyle = '#FFFFFF';
      [[bx, by], [bx + bw, by], [bx, by + bh], [bx + bw, by + bh], [bx + bw / 2, by], [bx + bw / 2, by + bh]].forEach(([px, py]) => {
        g.fillRect(px - 6, py - 6, 12, 12); g.strokeRect(px - 6, py - 6, 12, 12); });
      g.globalAlpha = 1;
    }
    g.restore();
  }

  function drawProps(t) {
    const x = 1092, y = 64, w = 484;
    g.fillStyle = '#1B1E1D'; rr(g, x, y, w, 558, 8); g.fill();
    g.textBaseline = 'middle'; g.font = `600 24px ${SANS}`; g.fillStyle = '#E8EAE4'; g.fillText('제목', x + 24, y + 36);
    g.font = `500 18px ${MONO}`; g.fillStyle = '#6E756F'; g.textAlign = 'right'; g.fillText('텍스트 레이어', x + w - 24, y + 37); g.textAlign = 'left';
    g.fillStyle = '#2A2E2C'; g.fillRect(x + 24, y + 64, w - 48, 2);
    const ta = prog(t, 0.8, 1.6) * (1 - prog(t, 5.2, 5.9));
    const rows = [
      ['위치 X', (-60 * (1 - ta) + 148).toFixed(0), ta],
      ['위치 Y', '252', 1],
      ['크기', `${(90 + 10 * ta).toFixed(0)}%`, 0.9 + 0.1 * ta],
      ['투명도', `${(100 * ta).toFixed(0)}%`, ta],
      ['회전', '0°', 0],
    ];
    rows.forEach(([k, v, p], i) => {
      const ry = y + 104 + i * 54;
      g.font = `500 21px ${SANS}`; g.fillStyle = '#A3AAA4'; g.fillText(k, x + 24, ry);
      g.font = `500 21px ${MONO}`; g.fillStyle = i === 0 || i === 3 ? LIME : '#D7DAD3'; g.textAlign = 'right'; g.fillText(v, x + w - 24, ry); g.textAlign = 'left';
      g.fillStyle = '#2A2E2C'; rr(g, x + 150, ry - 4, 200, 8, 4); g.fill();
      g.fillStyle = i === 0 || i === 3 ? LIME : '#59605B'; rr(g, x + 150, ry - 4, 200 * clamp(p), 8, 4); g.fill();
    });
    // 이징 그래프
    const gx = x + 24, gy = y + 380, gw = w - 48, gh = 150;
    g.fillStyle = '#141615'; rr(g, gx, gy, gw, gh, 6); g.fill();
    g.font = `500 17px ${SANS}`; g.fillStyle = '#6E756F'; g.fillText('속도 곡선', gx + 14, gy + 22);
    g.strokeStyle = '#2A2E2C'; g.lineWidth = 1; for (let i = 1; i < 4; i++) { g.beginPath(); g.moveTo(gx + gw * i / 4, gy + 40); g.lineTo(gx + gw * i / 4, gy + gh - 12); g.stroke(); }
    const P = u => [gx + 20 + (gw - 40) * u, gy + gh - 18 - (gh - 62) * ease(u)];
    g.strokeStyle = '#D7DAD3'; g.lineWidth = 3; g.beginPath(); for (let u = 0; u <= 1.001; u += 0.04) { const [px, py] = P(u); u ? g.lineTo(px, py) : g.moveTo(px, py); } g.stroke();
    const u = clamp((t - 0.8) / 0.8), [dx, dy] = P(u);
    g.fillStyle = LIME; g.beginPath(); g.arc(dx, dy, 9, 0, 7); g.fill();
  }

  function drawTimeline(t) {
    const y = TL.y;
    g.fillStyle = '#1B1E1D'; g.fillRect(0, y - 24, SW, SH - y + 24);
    // 눈금
    g.font = `500 17px ${MONO}`; g.textBaseline = 'middle'; g.fillStyle = '#6E756F';
    for (let s = 0; s <= LOOP * 2; s++) {
      const px = tx(s / 2); g.fillStyle = '#3A3F3C'; g.fillRect(px, y + 2, 2, s % 2 ? 8 : 14);
      if (s % 2 === 0) { g.fillStyle = '#6E756F'; g.fillText(`${s / 2}s`, px + 6, y + 10); }
    }
    g.fillStyle = '#2A2E2C'; g.fillRect(24, y + 30, SW - 48, 2);
    // 레이어 줄
    LAYERS.forEach(([name, a, b, keys], i) => {
      const ry = y + 46 + i * 41, sel = i === SEL;
      if (sel) { g.fillStyle = '#242826'; g.fillRect(24, ry - 4, SW - 48, 38); }
      g.fillStyle = sel ? LIME : '#59605B'; g.fillRect(36, ry + 8, 14, 14);
      g.font = `500 20px ${SANS}`; g.fillStyle = sel ? '#F1F3EC' : '#A3AAA4'; g.fillText(name, 66, ry + 16);
      g.fillStyle = sel ? 'rgba(201,240,74,.22)' : '#2B302D'; rr(g, tx(a), ry + 4, tx(b) - tx(a), 24, 5); g.fill();
      keys.forEach(k => {
        const px = tx(k), on = t >= k;
        g.save(); g.translate(px, ry + 16); g.rotate(Math.PI / 4);
        g.fillStyle = on ? (sel ? LIME : '#E8EAE4') : '#59605B'; g.fillRect(-7, -7, 14, 14); g.restore();
      });
    });
    // 재생 막대
    const px = tx(t);
    g.fillStyle = LIME; g.fillRect(px - 1.5, y - 6, 3, SH - y + 6);
    g.beginPath(); g.moveTo(px - 11, y - 18); g.lineTo(px + 11, y - 18); g.lineTo(px + 11, y - 4); g.lineTo(px, y + 6); g.lineTo(px - 11, y - 4); g.closePath(); g.fill();
  }

  /* ───────── 모니터 ───────── */
  const desk = new THREE.Group(); scene.add(desk);
  const mon = new THREE.Group(); desk.add(mon);
  const MW = 3.36, MH = 2.1, dark = mat(0x1E2120, 0.45, 0.2), alu = mat(0xC9CCC5, 0.35, 0.6);
  addBox(mon, MW + 0.1, MH + 0.1, 0.07, dark, 0, 0, 0);                         // 테두리
  addBox(mon, MW * 0.6, MH * 0.6, 0.12, mat(0xD8DBD4, 0.5, 0.3), 0, 0, -0.08);  // 뒤판
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(MW, MH), new THREE.MeshBasicMaterial({ map: screenTex, toneMapped: false }));
  screen.position.z = 0.036; mon.add(screen);
  mon.position.set(0, 1.86, -0.35);
  const neck = addBox(desk, 0.26, 1.2, 0.08, alu, 0, 0.62, -0.62); neck.rotation.x = -0.12;
  addBox(desk, 1.05, 0.035, 0.66, alu, 0, 0.018, -0.5);                         // 받침
  desk.rotation.y = -0.1;

  /* ───────── 키보드 ───────── */
  const [kc, kg] = cv(1024, 340);
  kg.fillStyle = '#E4E6DF'; kg.fillRect(0, 0, 1024, 340);
  for (let r = 0; r < 5; r++) for (let k = 0; k < 15; k++) {
    let kx = 22 + k * 66 + (r % 2) * 16, kw = 56;
    if (r === 4) { if (k > 9) continue; if (k === 3) kw = 56 * 4 + 30; if (k > 3) kx += 56 * 3 + 30; }
    if (kx + kw > 1004) continue;
    kg.fillStyle = '#FBFBF7'; rr(kg, kx, 20 + r * 63, kw, 54, 8); kg.fill();
    kg.fillStyle = 'rgba(0,0,0,.06)'; kg.fillRect(kx + 4, 20 + r * 63 + 48, kw - 8, 6);
  }
  const kb = new THREE.Group(); scene.add(kb);
  addBox(kb, 2.4, 0.07, 0.8, mat(0xDADDD5, 0.7), 0, 0.035, 0);
  topFace(kb, 2.36, 0.76, tex(kc), 0.071);
  kb.position.set(-0.25, 0, 1.25); kb.rotation.y = -0.08;

  /* ───────── 펜 태블릿 + 펜 ───────── */
  const [tc, tg] = cv(640, 440);
  tg.fillStyle = '#25282A'; tg.fillRect(0, 0, 640, 440);
  tg.strokeStyle = '#3D4240'; tg.lineWidth = 4; rr(tg, 70, 50, 520, 340, 10); tg.stroke();
  [[90, 70], [570, 70], [90, 370], [570, 370]].forEach(([px, py]) => { tg.fillStyle = '#4A504D'; tg.beginPath(); tg.arc(px, py, 5, 0, 7); tg.fill(); });
  for (let i = 0; i < 4; i++) { tg.fillStyle = '#353A37'; rr(tg, 20, 90 + i * 70, 30, 50, 6); tg.fill(); }
  const tb = new THREE.Group(); scene.add(tb);
  addBox(tb, 1.2, 0.035, 0.82, mat(0x25282A, 0.55), 0, 0.018, 0);
  topFace(tb, 1.2, 0.82, tex(tc), 0.0365);
  const pen = new THREE.Group(); tb.add(pen);
  const penBody = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.03, 0.82, 20), mat(0x1A1C1B, 0.4));
  penBody.castShadow = true; pen.add(penBody);
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.031, 0.031, 0.08, 20), mat(LIME, 0.5)); band.position.y = 0.18; pen.add(band);
  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.09, 20), mat(0x9AA096, 0.4)); tip.position.y = -0.455; tip.rotation.x = Math.PI; pen.add(tip);
  pen.rotation.set(0, 0.5, Math.PI / 2); pen.position.set(0.05, 0.075, 0.05);
  tb.position.set(1.95, 0, 1.15); tb.rotation.y = -0.28;

  /* ───────── 스토리보드 메모 ───────── */
  const [nc, ng] = cv(400, 400);
  ng.fillStyle = LIME; ng.fillRect(0, 0, 400, 400);
  ng.fillStyle = '#15171A'; ng.font = `700 46px ${SANS}`; ng.fillText('스토리보드', 34, 82);
  ng.font = `500 34px ${SANS}`; ng.fillText('#3 장면 확정', 34, 140);
  ng.strokeStyle = '#15171A'; ng.lineWidth = 4; ng.strokeRect(34, 186, 150, 100); ng.strokeRect(214, 186, 150, 100);
  ng.beginPath(); ng.moveTo(184, 236); ng.lineTo(214, 236); ng.stroke();
  ng.fillRect(34, 320, 260, 8);
  const note = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.008, 0.62), mat(0xC9F04A, 0.8));
  note.castShadow = true; note.receiveShadow = true;
  topFace(note, 0.62, 0.62, tex(nc), 0.0045);
  note.position.set(-2.05, 0.004, 0.95); note.rotation.y = 0.22; scene.add(note);

  /* 크기 맞추기 */
  function fit() {
    const r = box.getBoundingClientRect();
    const w = Math.max(1, r.width), h = Math.max(1, r.height);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    const hf = 39 * Math.PI / 180;                       // 가로 화각을 일정하게 유지 → 좁은 화면에서도 책상 전체가 보임
    camera.fov = Math.min(46, 2 * Math.atan(Math.tan(hf / 2) / camera.aspect) * 180 / Math.PI);
    camera.updateProjectionMatrix();
  }
  fit();
  box.appendChild(canvas);
  new ResizeObserver(() => { fit(); render(); }).observe(box);

  /* 마우스에 따라 살짝 시점 이동 — 움직임 줄이기면 꺼짐 */
  const pt = { x: 0, y: 0, tx: 0, ty: 0 };
  if (!reduce && matchMedia('(pointer:fine)').matches) {
    document.getElementById('hero').addEventListener('pointermove', e => {
      pt.tx = (e.clientX / innerWidth - 0.5) * 0.1; pt.ty = (e.clientY / innerHeight - 0.5) * 0.06;
    });
  }
  const base = camera.position.clone();
  function render() {
    camera.position.set(base.x + pt.x * 6, base.y - pt.y * 4, base.z - pt.x * 2);
    camera.lookAt(LOOK);
    renderer.render(scene, camera);
  }

  /* 들어올 때: 모니터가 살짝 떠올랐다 자리 잡음 (한 번) */
  const T0 = performance.now();
  const monY = mon.position.y;
  function enter(now) {
    const e = reduce ? 1 : ease(clamp((now - T0 - 150) / 900));
    desk.position.y = (1 - e) * -0.25; desk.rotation.y = -0.1 + (1 - e) * 0.18;
    mon.position.y = monY;
  }

  if (reduce) { drawScreen(3.6); screenTex.needsUpdate = true; enter(0); render(); box.classList.add('ready'); return; }

  let visible = true, running = false, last = 0;
  new IntersectionObserver(es => { visible = es[0].isIntersecting; if (visible && !running) { running = true; requestAnimationFrame(loop); } }).observe(box);
  function loop(now) {
    if (!visible || document.hidden) { running = false; return; }
    if (now - last > 33) {                                 // 화면 그림은 초당 30번
      drawScreen(((now - T0) / 1000) % LOOP); screenTex.needsUpdate = true; last = now;
    }
    enter(now);
    pt.x += (pt.tx - pt.x) * 0.08; pt.y += (pt.ty - pt.y) * 0.08;
    render();
    requestAnimationFrame(loop);
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden && visible && !running) { running = true; requestAnimationFrame(loop); } });
  drawScreen(0); screenTex.needsUpdate = true;
  running = true; requestAnimationFrame(loop);
  box.classList.add('ready');                            // 정지 이미지 → 3D 로 교체
}
