/* 첫 화면 3D 장면 — 「교수설계부터 납품까지 한 팀이」
 * 원고지 격자 위로 제작 단계 카드 5장(교수설계 → 스토리보드 → 촬영 → 모션그래픽 → 개발·납품)이
 * 차례로 내려앉아 한 과정(1차시)으로 쌓인다. 맨 위 카드에만 라임 형광펜이 들어간다.
 * - 들어올 때 한 번만 움직이고, 그 뒤에는 멈춰 있다(마우스를 움직이면 살짝 기울어짐)
 * - 움직임 줄이기 설정이면 처음부터 쌓인 상태로 그린다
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

  const INK = '#15171A', MUTED = '#8A908B', LINE = '#D9DCD2', PAPER = '#FBFBF7', LIME = '#C9F04A';
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  const LOOK = new THREE.Vector3(0.05, 0.2, 0.55);
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
  camera.position.set(4.6, 6.4, 7.0);
  camera.lookAt(LOOK);

  scene.add(new THREE.HemisphereLight(0xffffff, 0xdfe2d8, 2.3));
  const sun = new THREE.DirectionalLight(0xffffff, 1.9);
  sun.position.set(-4, 9, 5);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -4; sun.shadow.camera.right = 4; sun.shadow.camera.top = 4; sun.shadow.camera.bottom = -4;
  sun.shadow.radius = 6;
  sun.shadow.bias = -0.0004;
  scene.add(sun);

  const ground = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), new THREE.ShadowMaterial({ opacity: 0.1 }));
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  /* 원고지 격자: 바닥에 깔린 칸 (얇은 선) */
  const grid = new THREE.Group();
  const gmat = new THREE.LineBasicMaterial({ color: 0x9aa096, transparent: true, opacity: 0.28 });
  const N = 8, S = 0.62, half = (N * S) / 2;
  const pts = [];
  for (let i = 0; i <= N; i++) {
    const p = -half + i * S;
    pts.push(new THREE.Vector3(p, 0.001, -half), new THREE.Vector3(p, 0.001, half));
    pts.push(new THREE.Vector3(-half, 0.001, p), new THREE.Vector3(half, 0.001, p));
  }
  grid.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pts), gmat));
  grid.position.set(0, 0, 0.2);
  scene.add(grid);

  /* 카드 앞면 그림 (캔버스 텍스처) */
  const W = 1024, H = 704;
  function face(no, title, draw, top) {
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const g = c.getContext('2d');
    g.fillStyle = PAPER; g.fillRect(0, 0, W, H);
    g.strokeStyle = LINE; g.lineWidth = 4; g.strokeRect(2, 2, W - 4, H - 4);
    g.font = '500 44px "IBM Plex Mono", monospace'; g.fillStyle = MUTED; g.textBaseline = 'alphabetic';
    g.fillText(no, 64, 104);
    g.font = '600 58px "IBM Plex Sans KR", "Noto Sans KR", sans-serif'; g.fillStyle = INK;
    const tx = 160;
    if (top) {                                            // 형광펜: 맨 위 카드 제목에만
      const w = g.measureText(title).width;
      g.fillStyle = LIME; g.fillRect(tx - 8, 72, w + 16, 40);
      g.fillStyle = INK;
    }
    g.fillText(title, tx, 104);
    g.strokeStyle = LINE; g.lineWidth = 3; g.beginPath(); g.moveTo(64, 148); g.lineTo(W - 64, 148); g.stroke();
    g.save(); g.translate(64, 188); draw(g, W - 128, H - 252); g.restore();
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = renderer.capabilities.getMaxAnisotropy();
    return t;
  }
  const ln = (g, x1, y1, x2, y2, w = 4, col = '#C2C6BD') => { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); };
  const rr = (g, x, y, w, h, r) => { g.beginPath(); g.roundRect(x, y, w, h, r); };

  const CARDS = [
    ['01', '교수설계', (g, w, h) => {                        // 원고지 칸 + 학습목표 줄
      const s = 44, cols = Math.floor(w / s), rows = 4;
      g.strokeStyle = '#D3D7CC'; g.lineWidth = 2;
      for (let r = 0; r < rows; r++) for (let k = 0; k < cols; k++) g.strokeRect(k * s, r * (s + 14), s, s);
      for (let i = 0; i < 3; i++) ln(g, 0, 300 + i * 52, w * (0.92 - i * 0.18), 300 + i * 52, 10);
    }],
    ['02', '스토리보드', (g, w, h) => {                      // 장면 칸 3개 + 설명 줄
      const fw = (w - 48) / 3;
      for (let i = 0; i < 3; i++) {
        g.strokeStyle = '#B9BEB4'; g.lineWidth = 4; rr(g, i * (fw + 24), 0, fw, fw * 0.62, 12); g.stroke();
        ln(g, i * (fw + 24), fw * 0.62 + 44, i * (fw + 24) + fw * 0.85, fw * 0.62 + 44, 9);
        ln(g, i * (fw + 24), fw * 0.62 + 84, i * (fw + 24) + fw * 0.55, fw * 0.62 + 84, 9);
      }
    }],
    ['03', '촬영', (g, w, h) => {                            // 뷰파인더 모서리 + 인물 실루엣
      const x = 40, y = 0, fw = w - 80, fh = h - 20, k = 56;
      g.strokeStyle = '#8F958C'; g.lineWidth = 6;
      [[x, y, 1, 1], [x + fw, y, -1, 1], [x, y + fh, 1, -1], [x + fw, y + fh, -1, -1]].forEach(([px, py, dx, dy]) => {
        g.beginPath(); g.moveTo(px, py + dy * k); g.lineTo(px, py); g.lineTo(px + dx * k, py); g.stroke(); });
      g.fillStyle = '#D6D9D0'; g.beginPath(); g.arc(x + fw / 2, y + fh * 0.4, 62, 0, Math.PI * 2); g.fill();
      rr(g, x + fw / 2 - 130, y + fh * 0.4 + 82, 260, 140, 70); g.fill();
      g.fillStyle = '#C2453D'; g.beginPath(); g.arc(x + 44, y + 44, 12, 0, Math.PI * 2); g.fill();
    }],
    ['04', '모션그래픽', (g, w, h) => {                       // 키프레임 곡선
      g.strokeStyle = '#8F958C'; g.lineWidth = 7; g.lineCap = 'round';
      g.beginPath(); g.moveTo(0, h - 40); g.bezierCurveTo(w * 0.3, h - 40, w * 0.35, 20, w * 0.62, 40); g.bezierCurveTo(w * 0.82, 52, w * 0.86, h * 0.5, w, h * 0.42); g.stroke();
      g.fillStyle = INK; [[0, h - 40], [w * 0.62, 40], [w, h * 0.42]].forEach(([px, py]) => { g.save(); g.translate(px, py); g.rotate(Math.PI / 4); g.fillRect(-12, -12, 24, 24); g.restore(); });
      ln(g, 0, h + 20, w, h + 20, 3, '#D3D7CC');
    }],
    ['05', '1차시 완성', (g, w, h) => {                        // 완성된 강의 화면 (재생 막대)
      g.fillStyle = '#1E2220'; rr(g, 0, 0, w, h - 56, 14); g.fill();
      g.fillStyle = '#F5F6F0'; g.font = '600 46px "IBM Plex Sans KR", sans-serif'; g.fillText('직장 내 괴롭힘 예방교육', 52, 110);
      g.fillStyle = '#9BA29C'; g.font = '400 34px "IBM Plex Sans KR", sans-serif'; g.fillText('교수설계 · 촬영 · 모션그래픽 · 검수 완료', 52, 166);
      g.fillStyle = 'rgba(255,255,255,.22)'; rr(g, 52, h - 120, w - 104, 10, 5); g.fill();
      g.fillStyle = LIME; rr(g, 52, h - 120, (w - 104) * 0.38, 10, 5); g.fill();
      g.beginPath(); g.arc(52 + (w - 104) * 0.38, h - 115, 16, 0, Math.PI * 2); g.fill();
      const px = w * 0.8, py = h * 0.5; g.fillStyle = 'rgba(255,255,255,.12)'; g.beginPath(); g.arc(px, py, 64, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#F5F6F0'; g.beginPath(); g.moveTo(px - 18, py - 28); g.lineTo(px + 30, py); g.lineTo(px - 18, py + 28); g.closePath(); g.fill();
    }, true]
  ];

  const CW = 3.3, CD = 2.27, CT = 0.045;                  // 카드 크기 (A4 가로 비율에 가깝게)
  const edge = new THREE.MeshStandardMaterial({ color: 0xeef0e8, roughness: 0.9 });
  const cards = CARDS.map(([no, title, draw, top], i) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(CW, CT, CD), edge);   // 종이 두께
    m.castShadow = true; m.receiveShadow = true;
    const front = new THREE.Mesh(new THREE.PlaneGeometry(CW, CD), new THREE.MeshStandardMaterial({ map: face(no, title, draw, top), roughness: 0.82 }));
    front.rotation.x = -Math.PI / 2; front.position.y = CT / 2 + 0.001; front.receiveShadow = true;   // 윗면 그림: 위쪽이 화면 안쪽
    m.add(front);
    const rest = { x: -0.4 + i * 0.12, y: 0.04 + i * 0.12, z: -1.25 + i * 0.64, ry: 0.05 - i * 0.025 };   // 아래 카드의 제목 줄이 보이도록 앞쪽으로 조금씩 밀어 쌓음
    m.userData.rest = rest;
    scene.add(m);
    return m;
  });

  /* 크기 맞추기 */
  function fit() {
    const r = box.getBoundingClientRect();
    const w = Math.max(1, r.width), h = Math.max(1, r.height);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.fov = w / h < 1 ? 38 : 30;                    // 세로로 좁은 화면은 조금 넓게
    camera.updateProjectionMatrix();
  }
  fit();
  box.appendChild(canvas);
  new ResizeObserver(() => { fit(); render(); }).observe(box);

  /* 들어오는 움직임: 위에서 차례로 내려앉음 (한 번만) */
  const ease = t => 1 - Math.pow(1 - t, 3);
  const T0 = performance.now(), STAG = 170, DUR = 900;
  function place(now) {
    let done = true;
    cards.forEach((m, i) => {
      const r = m.userData.rest;
      const t = reduce ? 1 : Math.min(1, Math.max(0, (now - T0 - 250 - i * STAG) / DUR));
      if (t < 1) done = false;
      const e = ease(t);
      m.position.set(r.x - (1 - e) * 0.6, r.y + (1 - e) * 2.6, r.z + (1 - e) * 0.4);
      m.rotation.set((1 - e) * -0.35, r.ry + (1 - e) * 0.25, (1 - e) * 0.12);
      m.visible = t > 0;
    });
    return done;
  }

  /* 마우스에 따라 살짝 기울어짐 (±4°) — 움직임 줄이기면 꺼짐 */
  const group = { x: 0, y: 0, tx: 0, ty: 0 };
  if (!reduce && matchMedia('(pointer:fine)').matches) {
    document.getElementById('hero').addEventListener('pointermove', e => {
      group.tx = (e.clientX / innerWidth - 0.5) * 0.1; group.ty = (e.clientY / innerHeight - 0.5) * 0.06; kick();
    });
  }
  const base = camera.position.clone();
  function render() {
    camera.position.set(base.x + group.x * 6, base.y - group.y * 4, base.z - group.x * 4);
    camera.lookAt(LOOK);
    renderer.render(scene, camera);
  }

  let running = false, visible = true;
  new IntersectionObserver(es => { visible = es[0].isIntersecting; if (visible) kick(); }).observe(box);
  function loop(now) {
    const settled = place(now);
    group.x += (group.tx - group.x) * 0.08; group.y += (group.ty - group.y) * 0.08;
    const still = Math.abs(group.tx - group.x) < 1e-4 && Math.abs(group.ty - group.y) < 1e-4;
    render();
    if (visible && !(settled && still)) requestAnimationFrame(loop); else running = false;  // 멈추면 그리기 중단
  }
  function kick() { if (!running) { running = true; requestAnimationFrame(loop); } }
  kick();
  box.classList.add('ready');                            // 정지 이미지 → 3D 로 교체
}
