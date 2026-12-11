// 공용 사운드: WebAudio 로 효과음(겹쳐 재생·피치 변화)과 BGM 루프, 음소거(기기에 저장)
// 브라우저 자동재생 정책 때문에 첫 터치/클릭 전에는 소리가 나지 않는다 → unlock() 을 시작 버튼에서 부른다
const BASE = new URL('./sfx/', import.meta.url);
let ctx = null, master = null, bgmGain = null, bgmSrc = null, bgmName = null;
const buffers = new Map();
let muted = localStorage.getItem('ny-muted') === '1';

function ensure() {
  if (ctx) return ctx;
  ctx = new (window.AudioContext || window.webkitAudioContext)();
  master = ctx.createGain(); master.gain.value = muted ? 0 : 1; master.connect(ctx.destination);
  bgmGain = ctx.createGain(); bgmGain.gain.value = 0.35; bgmGain.connect(master);
  return ctx;
}

async function load(name) {
  if (buffers.has(name)) return buffers.get(name);
  const p = fetch(new URL(name + '.mp3', BASE)).then(r => r.arrayBuffer()).then(b => ensure().decodeAudioData(b)).catch(() => null);
  buffers.set(name, p);
  return p;
}

export const sfx = {
  preload(names) { ensure(); return Promise.all(names.map(load)); },
  unlock() { ensure(); if (ctx.state === 'suspended') ctx.resume(); },
  async play(name, { vol = 1, rate = 1, delay = 0 } = {}) {
    if (muted) return;
    const buf = await load(name); if (!buf) return;
    const s = ctx.createBufferSource(); s.buffer = buf; s.playbackRate.value = rate;
    const g = ctx.createGain(); g.gain.value = vol;
    s.connect(g).connect(master); s.start(ctx.currentTime + delay);
  },
  async bgm(name) {
    ensure();
    if (bgmName === name) return;
    bgmName = name;
    if (bgmSrc) { try { bgmSrc.stop(); } catch (e) {} bgmSrc = null; }
    if (!name) return;
    const buf = await load(name); if (!buf || bgmName !== name) return;
    bgmSrc = ctx.createBufferSource(); bgmSrc.buffer = buf; bgmSrc.loop = true;
    bgmSrc.connect(bgmGain); bgmSrc.start();
  },
  get muted() { return muted; },
  toggleMute() {
    muted = !muted; localStorage.setItem('ny-muted', muted ? '1' : '0');
    if (master) master.gain.value = muted ? 0 : 1;
    return muted;
  },
};
