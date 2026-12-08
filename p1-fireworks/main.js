// 1. 내가 그리는 불꽃놀이 — 그리기 에디터 + 결과 쇼
const COLORS = ['#ff4b4b', '#ffb13b', '#ffe94a', '#5dff7a', '#4ad9ff', '#7a6bff', '#ff6bd5', '#ffffff'];
const MAX_SLOTS = 5;
const RES = 512;

const pad = document.getElementById('pad');
const pctx = pad.getContext('2d');
pad.width = pad.height = RES;

let color = COLORS[0];
let strokes = [];          // [{color, pts:[[nx,ny],...]}]  nx,ny ∈ [-1,1]
let designs = [];          // 장전된 strokes 배열들
let drawing = null;

// ---------- 팔레트 ----------
const palette = document.getElementById('palette');
COLORS.forEach(c => {
  const b = document.createElement('button');
  b.className = 'sw' + (c === color ? ' on' : '');
  b.style.background = c;
  b.onclick = () => {
    color = c;
    palette.querySelectorAll('.sw').forEach(s => s.classList.remove('on'));
    b.classList.add('on');
  };
  palette.appendChild(b);
});

// ---------- 그리기 ----------
function toNorm(e) {
  const r = pad.getBoundingClientRect();
  const x = ((e.clientX - r.left) / r.width) * 2 - 1;
  const y = ((e.clientY - r.top) / r.height) * 2 - 1;
  const d = Math.hypot(x, y);
  return d > 0.97 ? [x / d * 0.97, y / d * 0.97] : [x, y];
}
pad.addEventListener('pointerdown', e => {
  pad.setPointerCapture(e.pointerId);
  drawing = { color, pts: [toNorm(e)] };
  strokes.push(drawing);
  renderPad();
});
pad.addEventListener('pointermove', e => {
  if (!drawing) return;
  const p = toNorm(e), last = drawing.pts[drawing.pts.length - 1];
  if (Math.hypot(p[0] - last[0], p[1] - last[1]) > 0.012) { drawing.pts.push(p); renderPad(); }
});
const endStroke = () => { drawing = null; };
pad.addEventListener('pointerup', endStroke);
pad.addEventListener('pointercancel', endStroke);

function drawStrokes(ctx, list, size, glow) {
  ctx.lineCap = ctx.lineJoin = 'round';
  for (const s of list) {
    ctx.strokeStyle = ctx.fillStyle = s.color;
    ctx.lineWidth = size * 0.022;
    if (glow) { ctx.shadowColor = s.color; ctx.shadowBlur = size * 0.03; }
    const P = ([x, y]) => [(x + 1) / 2 * size, (y + 1) / 2 * size];
    if (s.pts.length === 1) {
      const [x, y] = P(s.pts[0]);
      ctx.beginPath(); ctx.arc(x, y, size * 0.014, 0, Math.PI * 2); ctx.fill();
      continue;
    }
    ctx.beginPath();
    s.pts.forEach((p, i) => { const [x, y] = P(p); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); });
    ctx.stroke();
  }
  ctx.shadowBlur = 0;
}
function renderPad() {
  pctx.clearRect(0, 0, RES, RES);
  pctx.strokeStyle = '#1b2040'; pctx.lineWidth = 1;
  for (let r = 0.25; r < 1; r += 0.25) { pctx.beginPath(); pctx.arc(RES / 2, RES / 2, r * RES / 2, 0, Math.PI * 2); pctx.stroke(); }
  pctx.fillStyle = '#334'; pctx.beginPath(); pctx.arc(RES / 2, RES / 2, 3, 0, Math.PI * 2); pctx.fill();
  drawStrokes(pctx, strokes, RES, true);
}

document.getElementById('undo').onclick = () => { strokes.pop(); renderPad(); };
document.getElementById('clear').onclick = () => { strokes = []; renderPad(); };
document.getElementById('add').onclick = () => {
  if (!strokes.length || designs.length >= MAX_SLOTS) return;
  designs.push(strokes); strokes = []; renderPad(); renderSlots();
};
function renderSlots() {
  const el = document.getElementById('slots');
  el.innerHTML = '';
  for (let i = 0; i < MAX_SLOTS; i++) {
    const c = document.createElement('canvas');
    c.width = c.height = 96;
    if (designs[i]) {
      drawStrokes(c.getContext('2d'), designs[i], 96, false);
      c.title = '클릭해서 빼기';
      c.style.cursor = 'pointer';
      c.onclick = () => { designs.splice(i, 1); renderSlots(); };
    }
    el.appendChild(c);
  }
}

// ---------- 결과 쇼 ----------
const show = document.getElementById('show');
const sctx = show.getContext('2d');
const editor = document.getElementById('editor');
const showUi = document.getElementById('showUi');
let W = 0, H = 0, rockets = [], sparks = [], stars = [], running = false, last = 0;

function resize() {
  W = show.width = innerWidth * devicePixelRatio;
  H = show.height = innerHeight * devicePixelRatio;
  stars = Array.from({ length: 120 }, () => [Math.random() * W, Math.random() * H * 0.7, Math.random()]);
}
addEventListener('resize', () => { if (running) resize(); });

// 획을 일정 간격 점으로 재샘플링
function samplePoints(list) {
  const out = [];
  const step = 0.035;
  for (const s of list) {
    if (s.pts.length === 1) { out.push({ x: s.pts[0][0], y: s.pts[0][1], c: s.color }); continue; }
    let acc = 0;
    out.push({ x: s.pts[0][0], y: s.pts[0][1], c: s.color });
    for (let i = 1; i < s.pts.length; i++) {
      const [ax, ay] = s.pts[i - 1], [bx, by] = s.pts[i];
      const len = Math.hypot(bx - ax, by - ay);
      let t = step - acc;
      while (t <= len) { out.push({ x: ax + (bx - ax) * t / len, y: ay + (by - ay) * t / len, c: s.color }); t += step; }
      acc = (acc + len) % step;
    }
  }
  // 너무 많으면 솎기
  if (out.length > 600) { const k = out.length / 600; return Array.from({ length: 600 }, (_, i) => out[Math.floor(i * k)]); }
  return out;
}

function startShow() {
  if (strokes.length && designs.length < MAX_SLOTS) { designs.push(strokes); strokes = []; renderPad(); renderSlots(); }
  if (!designs.length) return;
  editor.classList.add('hidden');
  show.classList.remove('hidden');
  showUi.classList.remove('hidden');
  resize();
  rockets = []; sparks = [];
  designs.forEach((d, i) => {
    rockets.push({
      delay: 0.4 + i * 1.7,
      x: W * (0.2 + Math.random() * 0.6), y: H,
      ty: H * (0.25 + Math.random() * 0.15),
      t: 0, pts: samplePoints(d), exploded: false,
      R: Math.min(W, H) * (0.18 + Math.random() * 0.06),
      rot: (Math.random() - 0.5) * 0.4,
    });
  });
  if (!running) { running = true; last = performance.now(); requestAnimationFrame(loop); }
}

function explode(r) {
  const cos = Math.cos(r.rot), sin = Math.sin(r.rot);
  for (const p of r.pts) {
    const ox = (p.x * cos - p.y * sin) * r.R, oy = (p.x * sin + p.y * cos) * r.R;
    sparks.push({ cx: r.x, cy: r.y, ox, oy, t: 0, c: p.c, vy: 0, dy: 0, jitter: Math.random() * 0.15 });
  }
  // 바깥 링 잔불
  for (let i = 0; i < 40; i++) {
    const a = Math.random() * Math.PI * 2, s = r.R * (1.1 + Math.random() * 0.3);
    sparks.push({ cx: r.x, cy: r.y, ox: Math.cos(a) * s, oy: Math.sin(a) * s, t: 0, c: '#fff8d0', vy: 0, dy: 0, jitter: 0.3, small: true });
  }
  r.flash = 1;
}

function loop(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  sctx.globalCompositeOperation = 'source-over';
  sctx.fillStyle = 'rgba(2,3,12,0.28)';
  sctx.fillRect(0, 0, W, H);
  for (const [x, y, b] of stars) { sctx.fillStyle = `rgba(255,255,255,${0.2 + 0.3 * b * Math.random()})`; sctx.fillRect(x, y, 2, 2); }
  // 지평선 실루엣
  sctx.fillStyle = '#05060a';
  for (let i = 0; i < 12; i++) { const bw = W / 12; sctx.fillRect(i * bw, H - H * (0.06 + ((i * 37) % 7) / 60), bw - 2, H); }

  sctx.globalCompositeOperation = 'lighter';
  for (const r of rockets) {
    r.t += dt;
    if (r.t < r.delay || r.exploded) {
      if (r.flash > 0) {
        r.flash -= dt * 3;
        const g = sctx.createRadialGradient(r.x, r.y, 0, r.x, r.y, r.R * 1.4);
        g.addColorStop(0, `rgba(255,240,200,${0.35 * r.flash})`); g.addColorStop(1, 'rgba(0,0,0,0)');
        sctx.fillStyle = g; sctx.fillRect(r.x - r.R * 1.5, r.y - r.R * 1.5, r.R * 3, r.R * 3);
      }
      continue;
    }
    const k = Math.min(1, (r.t - r.delay) / 1.1);
    const e = 1 - Math.pow(1 - k, 2);
    const y = H + (r.ty - H) * e;
    const x = r.x + Math.sin(k * 20) * 2;
    sctx.fillStyle = '#ffd890';
    sctx.beginPath(); sctx.arc(x, y, 3 * devicePixelRatio, 0, Math.PI * 2); sctx.fill();
    sparks.push({ cx: x, cy: y, ox: (Math.random() - 0.5) * 4, oy: 0, t: 0.9, c: '#ffae50', vy: 0, dy: 0, jitter: 0, small: true, trail: true });
    if (k >= 1) { r.y = r.ty; r.exploded = true; explode(r); }
  }

  const g = H * 0.12;
  sparks = sparks.filter(s => {
    s.t += dt;
    const EXP = 0.55, HOLD = 0.7, FADE = 1.6;
    let k = Math.min(1, s.t / EXP);
    k = 1 - Math.pow(1 - k, 3);
    if (s.t > EXP + HOLD) { s.vy += g * dt; s.dy += s.vy * dt; }
    const a = s.t < EXP + HOLD ? 1 : 1 - (s.t - EXP - HOLD) / FADE;
    if (a <= 0) return false;
    const x = s.cx + s.ox * k, y = s.cy + s.oy * k + s.dy;
    const flick = 0.7 + Math.random() * 0.3;
    sctx.globalAlpha = Math.max(0, a * flick * (s.trail ? 0.5 : 1));
    sctx.fillStyle = s.c;
    const sz = (s.small ? 1.5 : 2.6) * devicePixelRatio;
    sctx.beginPath(); sctx.arc(x, y, sz, 0, Math.PI * 2); sctx.fill();
    if (!s.small) { sctx.globalAlpha *= 0.25; sctx.beginPath(); sctx.arc(x, y, sz * 3, 0, Math.PI * 2); sctx.fill(); }
    sctx.globalAlpha = 1;
    return true;
  });

  if (running) requestAnimationFrame(loop);
}

document.getElementById('go').onclick = startShow;
document.getElementById('replay').onclick = startShow;
document.getElementById('edit').onclick = () => {
  running = false;
  show.classList.add('hidden'); showUi.classList.add('hidden'); editor.classList.remove('hidden');
};

renderPad();
renderSlots();
