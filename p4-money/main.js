// 4. 용돈은 넣어두세요 — 그래프(크래시) 게임
// 사양하는 동안 금액이 지수적으로 오른다. 숨은 한계(crash)에 닿으면 "그럼 말고~" 하고 사라진다.
const RELATIVES = [
  { name: '할머니', color: '#b07ad9', base: 20000, speed: 0.10, edge: 0.99, lose: '아이고 그래, 할미가 맛있는 거 사 먹으마~' },
  { name: '큰아버지', color: '#5a7ad9', base: 30000, speed: 0.13, edge: 0.95, lose: '그래? 그럼 말고~ (주머니에 쏙)' },
  { name: '이모', color: '#d95a8a', base: 10000, speed: 0.19, edge: 0.93, lose: '어머 얘 봐~ 그럼 이모가 쓴다!' },
  { name: '사촌형', color: '#3aa37a', base: 5000, speed: 0.16, edge: 0.88, lose: 'ㅇㅋ 안 받는다며 ㅋㅋ' },
  { name: '할아버지', color: '#8a6a3a', base: 50000, speed: 0.08, edge: 0.97, lose: '허허, 요즘 애들은 돈이 많구나' },
];
const LINES = [
  [1.0, '옜다, 세뱃돈이다~'],
  [1.25, '아니야 받아~ 받아~'],
  [1.6, '어허! 어른이 주면 받는 거야'],
  [2.2, '이거 받으라니까?!'],
  [3.2, '(지갑을 다시 연다) 이것도 얹어줄게!'],
  [5, '너 진짜 안 받을래?!?!'],
  [8, '(지갑을 통째로 내민다)'],
  [13, '(통장을 꺼낸다…)'],
];

const $ = id => document.getElementById(id);
const gc = $('graph'), g = gc.getContext('2d');
let round, wallet, state, rel, crashAt, t, mult, pts, history;

// 크래시 지점: 하우스 엣지 반영 (edge/(1-U)), 1 미만이면 즉시 "그럼 말고"
function rollCrash(edge) { const u = Math.random(); return Math.max(1, Math.min(40, edge / (1 - u))); }
const won = n => (Math.floor(n / 1000) * 1000).toLocaleString('ko-KR') + '원';

function startRound() {
  rel = RELATIVES[round];
  crashAt = rollCrash(rel.edge);
  t = 0; mult = 1; pts = [[0, 1]]; state = 'offer';
  $('round').textContent = round + 1;
  $('whoBody').style.background = rel.color;
  $('whoName').textContent = rel.name;
  $('bubble').textContent = LINES[0][1];
  $('refuse').disabled = false; $('take').disabled = false;
  $('refuse').textContent = '🙅 아유 넣어두세요';
  render();
}

function refuse() {
  if (state !== 'offer') return;
  state = 'rising';
  $('refuse').disabled = true;
  $('refuse').textContent = '🙅 (계속 사양하는 중…)';
}
function take() {
  if (state !== 'offer' && state !== 'rising') return;
  state = 'done';
  const got = rel.base * mult;
  wallet += got;
  $('bubble').textContent = mult < 1.05 ? '그래, 착하다~' : '진작 받을 것이지~';
  history.push({ m: mult, ok: true });
  finish();
}
function crash() {
  state = 'done';
  $('bubble').textContent = rel.lose;
  history.push({ m: crashAt, ok: false });
  finish();
}
function finish() {
  $('refuse').disabled = $('take').disabled = true;
  $('wallet').textContent = won(wallet);
  render();
  setTimeout(() => {
    round++;
    if (round >= RELATIVES.length) return end();
    startRound();
  }, 1800);
}
function end() {
  const ideal = RELATIVES.reduce((s, r) => s + r.base, 0);
  $('endTitle').textContent = `설날 수익: ${won(wallet)}`;
  $('endSub').textContent = wallet === 0 ? '다 사양하다 빈손…' : wallet > ideal * 2 ? '사양의 달인' : wallet >= ideal ? '무난한 조카' : '눈치가 부족했다';
  $('end').classList.remove('hidden');
}

function render() {
  const amt = rel.base * mult;
  $('amount').textContent = won(amt);
  $('amount').style.color = state === 'done' && history.at(-1) && !history.at(-1).ok ? '#ff5a4a' : '#fff';
  $('mult').textContent = `x${mult.toFixed(2)}`;
  $('history').innerHTML = history.map(h => `<span style="color:${h.ok ? '#6f6' : '#f66'}">${h.ok ? '받음' : '날림'} x${h.m.toFixed(2)}</span>`).join('');

  // 그래프
  const W = gc.width = gc.clientWidth * devicePixelRatio, H = gc.height = gc.clientHeight * devicePixelRatio;
  const pad = 30 * devicePixelRatio;
  const tMax = Math.max(8, t * 1.15), mMax = Math.max(2, mult * 1.2);
  const X = tt => pad + (tt / tMax) * (W - pad * 1.5), Y = m => H - pad - ((m - 1) / (mMax - 1)) * (H - pad * 1.6);
  g.fillStyle = '#10142a'; g.fillRect(0, 0, W, H);
  g.strokeStyle = '#2a3060'; g.fillStyle = '#667'; g.font = `${11 * devicePixelRatio}px sans-serif`; g.lineWidth = 1;
  const stepM = mMax > 8 ? 2 : mMax > 4 ? 1 : 0.5;
  for (let m = 1; m <= mMax; m += stepM) { g.beginPath(); g.moveTo(pad, Y(m)); g.lineTo(W, Y(m)); g.stroke(); g.fillText(won(rel.base * m), 2, Y(m) - 2); }
  const lost = state === 'done' && history.at(-1) && !history.at(-1).ok;
  g.strokeStyle = lost ? '#ff5a4a' : '#4ade80'; g.lineWidth = 3 * devicePixelRatio;
  g.beginPath(); pts.forEach(([tt, m], i) => i ? g.lineTo(X(tt), Y(m)) : g.moveTo(X(tt), Y(m))); g.stroke();
  const [lt, lm] = pts.at(-1);
  g.fillStyle = g.strokeStyle; g.beginPath(); g.arc(X(lt), Y(lm), 5 * devicePixelRatio, 0, Math.PI * 2); g.fill();
  if (lost) { g.font = `bold ${22 * devicePixelRatio}px sans-serif`; g.fillText('💸 그럼 말고~', X(lt) - 120 * devicePixelRatio, Y(lm) - 12); }
}

let last = performance.now();
function loop(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (state === 'rising') {
    t += dt;
    mult = Math.exp(rel.speed * t * (1 + t * 0.02));
    if (mult >= crashAt) { mult = crashAt; pts.push([t, mult]); crash(); }
    else {
      pts.push([t, mult]);
      const line = LINES.filter(([m]) => mult >= m).at(-1)[1];
      if ($('bubble').textContent !== line) $('bubble').textContent = line;
      render();
    }
  }
  requestAnimationFrame(loop);
}

$('refuse').onclick = refuse;
$('take').onclick = take;
addEventListener('keydown', e => { if (e.key === ' ') { e.preventDefault(); state === 'offer' ? refuse() : take(); } });
addEventListener('resize', () => rel && render());
function begin() { round = 0; wallet = 0; history = []; $('wallet').textContent = '0원'; $('end').classList.add('hidden'); startRound(); }
$('retry').onclick = begin;
begin();
requestAnimationFrame(loop);
