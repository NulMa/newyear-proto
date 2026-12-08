// 2. 지옥철 사람 피하기 — 무한의 계단식 판정 + 3인칭 등 뒤 카메라 (전부 박스)
import * as THREE from 'three';

const STEP = 1.7;           // 사람 간 간격 (z)
const SEG = 12;             // 객차 세그먼트 길이
const AHEAD = 14;           // 앞에 유지할 사람 수
const TYPES = [
  { body: 0x2f6bd9, name: '지나갈게요' },
  { body: 0xd9442b, name: '죄송합니다' },
  { body: 0xc9a21a, name: 'custom' },
];

// ---------- 씬 ----------
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(2, devicePixelRatio));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
document.body.prepend(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x1a1d2a);
scene.fog = new THREE.Fog(0x1a1d2a, 8, 26);
const camera = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 0.1, 100);
addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

scene.add(new THREE.HemisphereLight(0xdfe8ff, 0x303040, 1.6));
const sun = new THREE.DirectionalLight(0xffffff, 1.4);
sun.position.set(2, 8, 3); sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
Object.assign(sun.shadow.camera, { left: -6, right: 6, top: 10, bottom: -10, near: 0.5, far: 30 });
scene.add(sun, sun.target);

const mat = c => new THREE.MeshLambertMaterial({ color: c });
const box = (w, h, d, c) => {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(c));
  m.castShadow = m.receiveShadow = true;
  return m;
};

// 객차 세그먼트
const segments = new Map();
function buildSegment(i) {
  const g = new THREE.Group();
  const z0 = -i * SEG;
  const floor = box(3.4, 0.1, SEG, 0x55586a); floor.position.set(0, -0.05, z0 - SEG / 2); g.add(floor);
  const ceil = box(3.4, 0.1, SEG, 0xcfd3dc); ceil.position.set(0, 3.6, z0 - SEG / 2); g.add(ceil);
  for (const sx of [-1, 1]) {
    const wall = box(0.1, 3.7, SEG, 0xb9bfcc); wall.position.set(sx * 1.75, 1.8, z0 - SEG / 2); g.add(wall);
    const win = box(0.05, 0.7, SEG * 0.8, 0x0e1020); win.position.set(sx * 1.69, 1.7, z0 - SEG / 2); g.add(win);
    const seat = box(0.5, 0.45, SEG * 0.7, 0x2e8a5a); seat.position.set(sx * 1.45, 0.22, z0 - SEG / 2); g.add(seat);
    // 앉은 사람들
    for (let k = 0; k < 6; k++) {
      const s = box(0.4, 0.6, 0.4, [0x6b6f80, 0x7a5a4a, 0x4a5a7a, 0x8a8a5a][(i * 7 + k) % 4]);
      s.position.set(sx * 1.4, 0.75, z0 - 1.6 - k * 1.45); g.add(s);
      const h = box(0.28, 0.28, 0.28, 0xe8c4a0); h.position.set(sx * 1.4, 1.2, z0 - 1.6 - k * 1.45); g.add(h);
    }
    const rail = box(0.04, 0.04, SEG, 0xdddddd); rail.position.set(sx * 1.1, 2.3, z0 - SEG / 2); g.add(rail);
  }
  const lamp = box(0.5, 0.04, SEG * 0.9, 0xffffee); lamp.material = new THREE.MeshBasicMaterial({ color: 0xfffbe8 });
  lamp.position.set(0, 3.54, z0 - SEG / 2); g.add(lamp);
  const pole = box(0.06, 3.6, 0.06, 0xeeeeee); pole.position.set(1.2, 1.8, z0 - 3); g.add(pole);
  const pole2 = pole.clone(); pole2.position.set(-1.2, 1.8, z0 - 9); g.add(pole2);
  scene.add(g); segments.set(i, g);
}
function syncSegments(z) {
  const cur = Math.floor(-z / SEG);
  for (let i = cur - 1; i <= cur + 3; i++) if (!segments.has(i) && i >= -1) buildSegment(i);
  for (const [i, g] of segments) if (i < cur - 1) { scene.remove(g); segments.delete(i); }
}

// ---------- 사람 ----------
function makePerson(type) {
  const g = new THREE.Group();
  const col = TYPES[type].body;
  const legs = box(0.42, 0.8, 0.26, 0x2a2a35); legs.position.y = 0.4; g.add(legs);
  const torso = box(0.55, 0.7, 0.32, col); torso.position.y = 1.15; g.add(torso);
  const head = box(0.32, 0.32, 0.32, 0xe8c4a0); head.position.y = 1.68; g.add(head);
  if (type === 0) {
    // 등 돌림: 플레이어 쪽(+z)에 백팩, 얼굴은 -z
    const bag = box(0.42, 0.5, 0.22, 0x1c2a4a); bag.position.set(0, 1.15, 0.27); g.add(bag);
    const hair = box(0.34, 0.2, 0.08, 0x2a1a10); hair.position.set(0, 1.74, 0.17); g.add(hair);
  } else if (type === 1) {
    // 나를 봄: 플레이어 쪽(+z)에 얼굴
    for (const ex of [-0.07, 0.07]) { const eye = box(0.05, 0.05, 0.02, 0x111111); eye.position.set(ex, 1.72, 0.17); g.add(eye); }
    const mouth = box(0.14, 0.03, 0.02, 0x772222); mouth.position.set(0, 1.6, 0.17); g.add(mouth);
    for (const ax of [-0.34, 0.34]) { const arm = box(0.12, 0.5, 0.12, col); arm.position.set(ax, 1.25, 0.12); arm.rotation.x = -0.6; g.add(arm); }
  } else {
    // 통화 중 + 캐리어
    const phone = box(0.06, 0.16, 0.1, 0x111111); phone.position.set(0.2, 1.7, 0); g.add(phone);
    const arm = box(0.12, 0.45, 0.12, col); arm.position.set(0.3, 1.45, 0); arm.rotation.z = 0.5; g.add(arm);
    const lug = box(0.45, 0.65, 0.28, 0xff8a2a); lug.position.set(-0.55, 0.33, 0.1); g.add(lug);
    const handle = box(0.04, 0.35, 0.04, 0x333333); handle.position.set(-0.55, 0.83, 0.1); g.add(handle);
  }
  return g;
}

// ---------- 플레이어 (레그돌용으로 파츠 분리) ----------
const player = new THREE.Group();
scene.add(player);
const PARTS = [
  ['legL', [0.18, 0.8, 0.22], [-0.11, 0.4, 0], 0x333344],
  ['legR', [0.18, 0.8, 0.22], [0.11, 0.4, 0], 0x333344],
  ['torso', [0.55, 0.7, 0.32], [0, 1.15, 0], 0xf2f2f2],
  ['armL', [0.13, 0.62, 0.13], [-0.36, 1.12, 0], 0xf2f2f2],
  ['armR', [0.13, 0.62, 0.13], [0.36, 1.12, 0], 0xf2f2f2],
  ['head', [0.32, 0.32, 0.32], [0, 1.68, 0], 0xe8c4a0],
  ['hair', [0.34, 0.12, 0.34], [0, 1.86, 0], 0x1a1010],
];
const parts = PARTS.map(([name, size, pos, c]) => {
  const m = box(...size, c);
  m.userData = { name, size, home: new THREE.Vector3(...pos) };
  player.add(m); return m;
});
function resetPlayer() {
  for (const m of parts) {
    m.position.copy(m.userData.home); m.rotation.set(0, 0, 0); m.scale.set(1, 1, 1);
    m.userData.v = null; m.material.emissive?.setHex(0);
  }
}

// ---------- 상태 ----------
let people = [];       // {type, g, idx, x}
let idx = 0;           // 플레이어가 서 있는 칸
let score = 0, timer = 1, state = 'ready', failKind = '';
let moveFrom = new THREE.Vector3(), moveTo = new THREE.Vector3(), moveT = 1;
let shake = 0;
let lastType = -1, sameRun = 0;

function slotZ(i) { return -i * STEP; }
function laneX(i) { return Math.sin(i * 1.7) * 0.35; }

function spawnUntil(n) {
  while (people.length === 0 || people[people.length - 1].idx < n) {
    const i = people.length ? people[people.length - 1].idx + 1 : 1;
    // 같은 타입 3연속 제한
    let t = Math.floor(Math.random() * 3);
    if (t === lastType && sameRun >= 2) t = (t + 1 + Math.floor(Math.random() * 2)) % 3;
    sameRun = t === lastType ? sameRun + 1 : 0; lastType = t;
    const g = makePerson(t);
    const x = laneX(i);
    g.position.set(x, 0, slotZ(i));
    g.rotation.y = (Math.random() - 0.5) * 0.3;
    scene.add(g);
    people.push({ type: t, g, idx: i, x, away: 0, side: x > 0 ? 1 : -1 });
  }
}

function reset() {
  for (const p of people) scene.remove(p.g);
  people = []; idx = 0; score = 0; timer = 1; lastType = -1; sameRun = 0;
  resetPlayer();
  player.position.set(laneX(0), 0, slotZ(0)); player.scale.set(1, 1, 1); player.rotation.set(0, 0, 0);
  moveT = 1;
  spawnUntil(AHEAD);
  syncSegments(0);
  document.getElementById('score').textContent = '0';
}

// ---------- 입력 ----------
function press(choice) {
  if (state !== 'play' || moveT < 1) return;
  const front = people.find(p => p.idx === idx + 1);
  if (!front) return;
  if (front.type === choice) {
    score++;
    document.getElementById('score').textContent = score;
    timer = Math.min(1, timer + 0.14);
    front.away = 0.001;                 // 옆으로 비켜서기 시작
    idx++;
    moveFrom.copy(player.position);
    moveTo.set(laneX(idx) - front.side * 0.25, 0, slotZ(idx));
    moveT = 0;
    spawnUntil(idx + AHEAD);
  } else {
    fail('squash');
  }
}
const btnIdx = { '1': 0, 'a': 0, 'j': 0, '2': 1, 's': 1, 'k': 1, '3': 2, 'd': 2, 'l': 2 };
addEventListener('keydown', e => {
  const k = e.key.toLowerCase();
  if (k in btnIdx) press(btnIdx[k]);
  if ((k === ' ' || k === 'enter') && state !== 'play') begin();
});
[0, 1, 2].forEach(i => document.getElementById('b' + i).addEventListener('pointerdown', e => { e.preventDefault(); press(i); }));

// ---------- 실패: 레그돌 + 찌그러짐 ----------
function fail(kind) {
  state = 'dead'; failKind = kind; shake = 0.5;
  for (const m of parts) {
    m.material.emissive?.setHex(0x550000);
    const out = new THREE.Vector3((Math.random() - 0.5) * 2.5, 1.5 + Math.random() * 2, -0.5 - Math.random());
    if (kind === 'crush') out.set((Math.random() - 0.5) * 0.6, 1 + Math.random(), (Math.random() - 0.5) * 0.6);
    m.userData.v = out;
    m.userData.w = new THREE.Vector3(Math.random() * 8 - 4, Math.random() * 8 - 4, Math.random() * 8 - 4);
    m.userData.landed = false;
  }
  // 앞사람이 들이받는 연출
  const front = people.find(p => p.idx === idx + 1);
  if (front && kind === 'squash') front.bump = 0.001;
  // 시간초과: 양옆에서 사람이 조여옴
  if (kind === 'crush') {
    for (const sx of [-1, 1]) {
      const g = makePerson(1); g.position.set(player.position.x + sx * 1.6, 0, player.position.z);
      g.rotation.y = -sx * Math.PI / 2; g.userData.squeeze = sx; scene.add(g);
      people.push({ type: 1, g, idx: -999, x: g.position.x, away: 0, side: sx });
    }
  }
  setTimeout(() => {
    document.getElementById('overTitle').textContent = kind === 'crush' ? '끼어서 찌부됐다' : '부딪혀서 납작해졌다';
    document.getElementById('overScore').textContent = `지나친 사람: ${score}명`;
    document.getElementById('over').classList.remove('hidden');
  }, 1300);
}

function updateRagdoll(dt) {
  for (const m of parts) {
    const u = m.userData;
    if (!u.v) continue;
    if (!u.landed) {
      u.v.y -= 14 * dt;
      m.position.addScaledVector(u.v, dt);
      m.rotation.x += u.w.x * dt; m.rotation.y += u.w.y * dt; m.rotation.z += u.w.z * dt;
      const floorY = 0.06;
      if (m.position.y <= floorY && u.v.y < 0) {
        m.position.y = floorY; u.landed = true;
        m.rotation.x = Math.round(m.rotation.x / (Math.PI / 2)) * Math.PI / 2;
        m.rotation.z = Math.round(m.rotation.z / (Math.PI / 2)) * Math.PI / 2;
      }
    }
    // 찌그러짐
    const target = failKind === 'crush' ? new THREE.Vector3(0.25, 1.3, 1) : new THREE.Vector3(1.7, 0.2, 1.7);
    m.scale.lerp(target, Math.min(1, dt * (u.landed ? 6 : 1.5)));
  }
}

// ---------- 루프 ----------
const clock = new THREE.Clock();
const camPos = new THREE.Vector3(), camLook = new THREE.Vector3();
function tick() {
  const dt = Math.min(0.05, clock.getDelta());

  if (state === 'play') {
    const drain = 0.18 + Math.min(0.9, score * 0.012);
    timer -= drain * dt;
    if (timer <= 0) { timer = 0; fail('crush'); }
  }
  document.querySelector('#timer div').style.width = (timer * 100) + '%';
  document.querySelector('#timer div').style.background = timer < 0.3 ? '#ff4b3a' : '#ffcf3a';

  if (moveT < 1) {
    moveT = Math.min(1, moveT + dt / 0.14);
    const e = 1 - Math.pow(1 - moveT, 2);
    player.position.lerpVectors(moveFrom, moveTo, e);
    player.position.y = Math.sin(moveT * Math.PI) * 0.08;
    player.rotation.y = Math.sin(moveT * Math.PI) * 0.5 * Math.sign(moveTo.x - moveFrom.x);
  }
  // 걷는 듯한 팔다리
  if (state === 'play') {
    const sw = Math.sin(performance.now() / 90) * (moveT < 1 ? 0.6 : 0.05);
    parts[0].rotation.x = sw; parts[1].rotation.x = -sw; parts[3].rotation.x = -sw; parts[4].rotation.x = sw;
  }

  for (const p of people) {
    if (p.away > 0 && p.away < 1) {
      p.away = Math.min(1, p.away + dt / 0.25);
      p.g.position.x = p.x + p.side * 0.85 * p.away;
      p.g.rotation.y = p.side * 0.9 * p.away;
    }
    if (p.bump > 0 && p.bump < 1) {
      p.bump = Math.min(1, p.bump + dt / 0.15);
      p.g.position.z = slotZ(p.idx) + Math.sin(p.bump * Math.PI) * 0.6;
    }
    if (p.g.userData.squeeze) {
      const sx = p.g.userData.squeeze;
      p.g.position.x += (player.position.x + sx * 0.35 - p.g.position.x) * Math.min(1, dt * 5);
    }
  }
  // 뒤로 지난 사람 정리
  people = people.filter(p => {
    if (p.idx !== -999 && p.idx < idx - 3) { scene.remove(p.g); return false; }
    return true;
  });

  if (state === 'dead') updateRagdoll(dt);

  // 카메라: 등 뒤 3인칭
  const px = player.position.x, pz = player.position.z;
  camPos.set(px * 0.6, 3.25, pz + 2.6);
  camLook.set(px * 0.3, 0.9, pz - 2.4);
  if (shake > 0) { shake -= dt; camPos.x += (Math.random() - 0.5) * shake * 0.4; camPos.y += (Math.random() - 0.5) * shake * 0.4; }
  camera.position.lerp(camPos, Math.min(1, dt * 10));
  camera.lookAt(camLook);
  sun.position.set(px + 2, 8, pz + 3); sun.target.position.set(px, 0, pz - 3);

  syncSegments(pz);
  renderer.render(scene, camera);
  requestAnimationFrame(tick);
}

function begin() {
  const label = (document.getElementById('custom').value.trim() || '잠시만요~').slice(0, 10);
  document.getElementById('b2label').textContent = label;
  document.getElementById('start').classList.add('hidden');
  document.getElementById('over').classList.add('hidden');
  reset();
  state = 'play';
}
document.getElementById('startBtn').onclick = begin;
document.getElementById('retry').onclick = begin;

reset();
tick();
window.__front = () => people.find(p => p.idx === idx + 1)?.type; window.__press = press;
