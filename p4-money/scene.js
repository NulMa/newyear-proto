// p4 3D 장면: 친척(polyfork 인물, Idle) + 손에 든 가상의 W 지폐 다발 + 카톡 프사용 얼굴 렌더
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';

const loader = new GLTFLoader();
const cache = new Map();
const load = id => { if (!cache.has(id)) cache.set(id, loader.loadAsync(`assets/${id}.glb`)); return cache.get(id); };

let renderer, scene, camera, clock, holder, rel = null, mixer = null, bills = null, hand = null, spot = null, extras = [];
let shake = 0, hop = 0, leave = 0, joy = 0;
const billTex = {};

// ---------- 가상 지폐 (실제 화폐 도안 아님) ----------
function makeBillTexture(value, c1, c2) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 128;
  const g = c.getContext('2d');
  const grd = g.createLinearGradient(0, 0, 256, 128); grd.addColorStop(0, c1); grd.addColorStop(1, c2);
  g.fillStyle = grd; g.fillRect(0, 0, 256, 128);
  g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = 4; g.strokeRect(6, 6, 244, 116);
  g.strokeStyle = 'rgba(255,255,255,.25)'; g.lineWidth = 1;
  for (let i = 0; i < 12; i++) { g.beginPath(); g.arc(196, 64, 10 + i * 4, 0, Math.PI * 2); g.stroke(); }
  g.fillStyle = 'rgba(255,255,255,.9)'; g.beginPath(); g.arc(196, 64, 30, 0, Math.PI * 2); g.fill();
  g.fillStyle = c2; g.font = 'bold 40px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('W', 196, 66);
  g.fillStyle = '#fff'; g.textAlign = 'left'; g.font = 'bold 30px sans-serif'; g.fillText(value.toLocaleString(), 18, 40);
  g.font = 'bold 15px sans-serif'; g.fillText('세뱃돈은행  WIN', 18, 92);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

export async function init(canvas) {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(Math.min(2, devicePixelRatio));
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(30, 1, 0.05, 50);
  camera.position.set(0, 1.25, 4.1); camera.lookAt(0, 0.95, 0);
  scene.add(new THREE.HemisphereLight(0xfff4e0, 0x6a5040, 2.2));
  const key = new THREE.DirectionalLight(0xffffff, 2.2); key.position.set(2, 4, 3); scene.add(key);
  // 바닥 (거실 장판 느낌)
  const floor = new THREE.Mesh(new THREE.CircleGeometry(3, 40), new THREE.MeshLambertMaterial({ color: 0xd9a86c }));
  floor.rotation.x = -Math.PI / 2; scene.add(floor);
  holder = new THREE.Group(); scene.add(holder);
  // 슈퍼스타 등장용 금빛 핀 조명 (평소엔 꺼 둠)
  spot = new THREE.SpotLight(0xffd36a, 0, 9, 0.32, 0.5, 1.2); spot.position.set(-0.3, 4.2, 1.2);
  spot.target.position.set(-0.3, 0.9, 0); scene.add(spot, spot.target);
  billTex[50000] = makeBillTexture(50000, '#e0a52a', '#a8641a');
  billTex[10000] = makeBillTexture(10000, '#3aa38a', '#1d6b5c');
  billTex[1000] = makeBillTexture(1000, '#5f7fd6', '#36509e');
  // 돈을 내미는 손 (화면 오른쪽 아래에서 들어옴)
  try {
    const h = await load('base-hand-e3398a');
    hand = h.scene; hand.scale.setScalar(2.2);
    hand.position.set(0.48, 0.78, 1.55); hand.rotation.set(-0.15, -2.2, 0.0);
    scene.add(hand);
  } catch (e) { hand = null; }
  bills = new THREE.Group(); scene.add(bills);
  clock = new THREE.Clock();
  resize();
  addEventListener('resize', resize);
  renderer.setAnimationLoop(tick);
}

function resize() {
  const c = renderer.domElement, w = c.clientWidth || 1, h = c.clientHeight || 1;
  renderer.setSize(w, h, false); camera.aspect = w / h;
  // 세로 화면에서도 인물이 들어오도록 화각 보정
  camera.fov = w / h < 0.9 ? 40 : 30;
  camera.updateProjectionMatrix();
}

function prep(model) {
  model.traverse(o => { if (o.isMesh) { o.frustumCulled = false; } });
  return model;
}

function boneOf(root, re) { let b = null; root.traverse(o => { if (!b && o.isBone && re.test(o.name)) b = o; }); return b; }
// 선글라스: 머리 뼈에 붙이는 검은 렌즈 두 개 + 다리
function shades() {
  const g = new THREE.Group(), m = new THREE.MeshStandardMaterial({ color: 0x111111, metalness: 0.6, roughness: 0.2 });
  for (const sx of [-1, 1]) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.045, 0.012), m); l.position.set(sx * 0.045, 0, 0); g.add(l); }
  const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.01, 0.01), m); g.add(bridge);
  return g;
}

/** 친척을 세운다. opts: { props:[{id, at}], crown, shades, star } — 슈퍼스타는 소품·왕관·선글라스·핀 조명 */
export async function setRelative(id, opts = {}) {
  const g = await load(id);
  if (rel) holder.remove(rel);
  for (const e of extras) holder.remove(e); extras = [];
  spot.intensity = opts.star ? 60 : 0;
  rel = prep(SkeletonUtils.clone(g.scene));
  rel.position.set(-0.25, 0, 0); rel.rotation.y = 0.15;
  holder.add(rel);
  mixer = new THREE.AnimationMixer(rel);
  const idle = g.animations.find(a => a.name === 'Idle');
  if (idle) mixer.clipAction(idle).play();
  for (const p of opts.props || []) {
    const o = (await load(p.id)).scene.clone(true); o.position.set(...p.at); o.rotation.y = 0.3;
    holder.add(o); extras.push(o);
  }
  const head = boneOf(rel, /Head$/);
  if (head) {
    rel.updateMatrixWorld(true);
    const hs = 1 / head.getWorldScale(new THREE.Vector3()).y;   // 뼈 스케일을 상쇄해 실제 미터로 붙인다
    if (opts.shades) { const sh = shades(); sh.scale.setScalar(hs); sh.position.set(0, 0.075 * hs, 0.1 * hs); head.add(sh); }
    if (opts.crown) { const c = (await load(opts.crown)).scene.clone(true); c.scale.setScalar(0.75 * hs); c.position.set(0, 0.2 * hs, 0); c.rotation.z = 0.15; head.add(c); }
  }
  holder.position.set(0, 0, 0); holder.rotation.y = 0; leave = 0; joy = 0;
}

/** 금액만큼 지폐를 부채꼴로 쌓는다 */
export function setBills(amount) {
  bills.clear();
  let rest = amount; const notes = [];
  for (const v of [50000, 10000, 1000]) { while (rest >= v && notes.length < 40) { notes.push(v); rest -= v; } }
  notes.reverse();   // 큰 지폐가 맨 앞에 보이게
  const n = notes.length;
  notes.forEach((v, i) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.13), new THREE.MeshBasicMaterial({ map: billTex[v], side: THREE.DoubleSide }));
    const a = (i - (n - 1) / 2) * Math.min(0.09, 1.4 / Math.max(1, n));
    m.position.set(Math.sin(a) * 0.12, Math.cos(a) * 0.12 - 0.12, i * 0.0015);
    m.rotation.z = -a;
    bills.add(m);
  });
  bills.position.set(0.36, 0.98, 1.6);
  bills.rotation.set(-0.25, -0.35, 0.1);
  bills.scale.setScalar(0.9 + Math.min(0.5, n * 0.012));
  hop = 1;
}

export const fx = {
  shake() { shake = 1; },          // 사양 성공: 친척이 움찔
  leave() { leave = 0.0001; },     // 실패: 돌아서 퇴장
  joy() { joy = 1; },              // 받기: 들썩
};

function tick() {
  const dt = Math.min(0.05, clock.getDelta()), t = clock.elapsedTime;
  mixer?.update(dt);
  if (rel) {
    shake = Math.max(0, shake - dt * 3);
    joy = Math.max(0, joy - dt * 1.5);
    rel.position.x = -0.25 + Math.sin(t * 60) * 0.03 * shake;
    rel.position.y = Math.abs(Math.sin(t * 12)) * 0.08 * joy;
    if (leave > 0) {
      leave = Math.min(1, leave + dt * 1.6);
      holder.rotation.y = Math.min(Math.PI * 0.9, leave * 4);
      holder.position.x = -leave * 2.2;
    }
  }
  if (bills) {
    hop = Math.max(0, hop - dt * 4);
    bills.position.y = 0.98 + Math.sin(hop * Math.PI) * 0.05 + Math.sin(t * 2) * 0.008;
    bills.visible = !(leave > 0);
    if (hand) { hand.visible = bills.visible; hand.position.y = bills.position.y - 0.2; }
  }
  renderer.render(scene, camera);
}

/** 카톡 프사: 인물 얼굴을 한 장 렌더해 dataURL 로 */
export async function portrait(id) {
  const g = await load(id);
  const m = prep(SkeletonUtils.clone(g.scene));
  const s = new THREE.Scene(); s.background = new THREE.Color(0xf3e6cf);
  s.add(new THREE.HemisphereLight(0xffffff, 0x887766, 2.6));
  const d = new THREE.DirectionalLight(0xffffff, 1.6); d.position.set(1, 2, 3); s.add(d);
  s.add(m);
  const box = new THREE.Box3().setFromObject(m), top = box.max.y;
  const cam = new THREE.PerspectiveCamera(24, 1, 0.05, 20);
  cam.position.set(0.25, top - 0.15, 1.5); cam.lookAt(0, top - 0.22, 0);
  const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  r.setSize(160, 160);
  r.render(s, cam);
  const url = r.domElement.toDataURL('image/png');
  r.dispose();
  return url;
}
