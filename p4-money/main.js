// p4 용돈은 넣어두세요ㅎ — 팀원 제안서 반영판 (docs/기획_p4_용돈.md)
// 목표 3택 → 친척 5명 사양/받기 → 목표 달성 시 다음 스테이지(기믹 3택) → 실패/완주 시 점수·리더보드
import { STAGES, MAX_STEP, GOALS1, GIMMICKS, LINES, STAR_LINES, failAt, incAt, nextGoals, lineup, score } from './rules.js';
import * as view from './scene.js';
import { sfx } from '../shared/audio.js';

const $ = id => document.getElementById(id);
const W = n => n.toLocaleString('ko-KR') + ' W';
const pct = p => (p * 100 >= 10 ? (p * 100).toFixed(0) : (p * 100).toFixed(1)) + '%';
/** 운빨 확률 표기: 아주 작은 값도 의미 있게 */
const luckPct = p => { const v = p * 100; return v >= 1 ? v.toFixed(1) + '%' : v >= 0.01 ? v.toFixed(3) + '%' : v.toExponential(2) + '%'; };
const params = new URLSearchParams(location.search);
const TIER_NAME = ['下', '中', '上'], TIER_COLOR = ['#1fa35a', '#f2a01d', '#e0442e'];

let G;   // 판 전체 상태
let S;   // 현재 스테이지
let R;   // 현재 친척
const portraits = {};

// ---------- 흐름 ----------
function newGame() {
  G = { stage: 0, total: 0, cleared: 0, luck: 1, goal: 0, item: '', tier: 0, gimmick: null };
  showPick(GOALS1.map(g => ({ ...g, gimmick: null })), '이번 설날 목표는?', '목표를 높게 잡을수록 어른들이 크게 주시지만… 그만큼 빠듯합니다.');
}

function showPick(opts, title, sub) {
  $('pickTitle').textContent = title; $('pickSub').textContent = sub;
  $('cards').innerHTML = '';
  opts.forEach(o => {
    const b = document.createElement('button'); b.className = 'card';
    const gm = o.gimmick ? GIMMICKS[o.gimmick] : null;
    b.innerHTML = `<span class="tier" style="background:${TIER_COLOR[o.tier]}">목표 ${'ABC'[o.tier]} (${TIER_NAME[o.tier]})</span>
      <span class="ic">${o.icon}</span><span>${o.item}</span><span class="goal">${W(o.goal)}</span>
      ${gm ? `<span class="gm">${gm.icon} <b>${gm.name}</b>\n${gm.desc}</span>` : ''}`;
    b.onclick = () => { sfx.play('select'); $('pick').classList.add('hidden'); startStage(o); };
    $('cards').appendChild(b);
  });
  $('pick').classList.remove('hidden');
}

function startStage(o) {
  Object.assign(G, { goal: o.goal, item: o.item, tier: o.tier, gimmick: o.gimmick });
  const ctx = { stage: G.stage, goal: G.goal, gimmick: G.gimmick, tier: G.tier, order: params.get('order') };
  S = { ctx, list: lineup(ctx), idx: 0, wallet: 0, luck: 1 };
  $('relTotal').textContent = S.list.length;
  const gm = G.gimmick && GIMMICKS[G.gimmick];
  $('gimmickTag').classList.toggle('hidden', !gm);
  if (gm) $('gimmickTag').textContent = `${gm.icon} ${gm.name}`;
  nextRelative();
}

async function nextRelative() {
  const { rel, base } = S.list[S.idx];
  R = { rel, base, amount: base, step: 0, state: 'offer', luck: 1, marks: [] };
  $('relN').textContent = S.idx + 1;
  $('relName').textContent = rel.name; $('relStatus').textContent = rel.status;
  $('pfp').src = portraits[rel.model] || '';
  if (!portraits[rel.model]) view.portrait(rel.model).then(u => { portraits[rel.model] = u; if (R.rel === rel) $('pfp').src = u; });
  say(rel.star ? STAR_LINES[0] : LINES[0]);
  await view.setRelative(rel.model);
  view.setBills(R.amount);
  if (rel.star) sfx.play('clear', { rate: 1.3 });
  render();
}

function refuse() {
  if (!R || R.state !== 'offer' || R.step >= MAX_STEP) return;
  const p = failAt(R.rel, R.step, S.ctx), inc = incAt(R.rel, R.step, R.base);
  if (Math.random() < p) {
    R.state = 'lost'; R.luck *= p; R.marks.push('x');
    say(R.rel.lose);
    view.fx.leave();
    sfx.play('error'); sfx.play('drop', { delay: 0.15 });
    return finishRelative(0, R.amount + inc);
  }
  R.luck *= 1 - p; R.amount += inc; R.step++; R.marks.push('ok');
  const lines = R.rel.star ? STAR_LINES : LINES;
  say(lines[Math.min(R.step, lines.length - 1)]);
  view.fx.shake(); view.setBills(R.amount);
  const big = inc >= G.goal * 0.1;
  sfx.play(big ? 'chips_big' : ['chip1', 'chip2', 'chip3'][R.step % 3], { rate: 1 + R.step * 0.06, vol: 0.9 });
  render();
}

function take() {
  if (!R || R.state !== 'offer') return;
  R.state = 'took';
  let got = R.amount;
  const doubled = G.gimmick === 'double7' && R.step >= 7;
  if (doubled) got *= 2;
  say(doubled ? '7번이나?! 그 근성에 두 배다!!' : R.step === 0 ? '그래, 착하다~' : R.step >= 5 ? '아이고 이 녀석… 진작 받을 것이지!' : '진작 받을 것이지~');
  view.fx.joy();
  sfx.play('coins', { vol: 0.9 }); if (got >= G.goal * 0.2) sfx.play('chips_big', { delay: 0.2 });
  coinBurst(Math.min(60, 8 + Math.round(got / G.goal * 60)));
  finishRelative(got, 0);
}

function finishRelative(got, lostAmt) {
  S.wallet += got; S.luck *= R.luck;
  render();
  const msg = got ? `<b>+${W(got)}</b>` : `<b style="color:#e0442e">날아간 돈 ${W(lostAmt)}</b>`;
  toast(`${R.rel.name}: ${msg}<div class="luck">이 결과가 나올 확률 ${luckPct(R.luck)}</div>`, 1500);
  setTimeout(() => {
    S.idx++;
    if (S.idx < S.list.length) nextRelative(); else endStage();
  }, 1700);
}

function endStage() {
  G.total += S.wallet; G.luck *= S.luck;
  R = null; render();
  if (S.wallet >= G.goal) {
    G.cleared++; G.stage++;
    sfx.play('clear');
    const msg = `🎉 ${G.item} 구매 성공!<div class="luck">당신은 <b>${luckPct(S.luck)}</b>의 확률로 용돈을 쟁취했습니다!</div>`;
    toast(msg, 2400);
    setTimeout(() => {
      if (G.stage >= STAGES) return endGame(true);
      showPick(nextGoals(G.stage, G.goal), `스테이지 ${G.stage + 1} 목표 선택`, `다음 목표는 이번 목표(${W(G.goal)})보다 커야 합니다. 대신 특별한 일이 생깁니다!`);
    }, 2600);
  } else {
    if (G.gimmick === 'steal30') { const s = Math.round(G.goal * 0.3); G.total = Math.max(0, G.total - s); toast(`🦝 너구리가 주머니에서 ${W(s)}을 훔쳐갔다!`, 1800); }
    sfx.play('error', { rate: 0.8 });
    setTimeout(() => endGame(false), G.gimmick === 'steal30' ? 2000 : 300);
  }
}

function endGame(won) {
  const sc = score(G.total, G.cleared);
  const board = saveBoard({ score: sc, cleared: G.cleared, total: G.total, at: Date.now() });
  $('endTitle').textContent = won ? '🏆 설날 완전 정복!' : `${G.item}까지 ${W(Math.max(0, G.goal - S.wallet))} 부족…`;
  $('endSub').innerHTML = `클리어 ${G.cleared}/${STAGES} 스테이지 · 총 용돈 ${W(G.total)}<br><b style="font-size:26px">점수 ${sc.toLocaleString()}</b>`;
  $('endLuck').textContent = won
    ? `당신은 ${luckPct(G.luck)}의 확률로 모든 용돈을 쟁취했습니다!`
    : `당신은 ${luckPct(S.luck)}의 확률로 용돈 획득에 실패했습니다!`;
  $('board').innerHTML = boardHtml(board.list, board.mine);
  $('end').classList.remove('hidden');
  G.shareText = `🧧 용돈은 넣어두세요ㅎ\n${G.cleared}스테이지 클리어 · 총 ${W(G.total)} · 점수 ${sc.toLocaleString()}\n운빨: ${won ? luckPct(G.luck) : luckPct(S.luck)} 확률의 결과\n너는 얼마나 깼어?`;
}

// ---------- 리더보드 (이 기기) ----------
function loadBoard() { try { return JSON.parse(localStorage.getItem('p4-board') || '[]'); } catch (e) { return []; } }
function saveBoard(entry) {
  const list = [...loadBoard(), entry].sort((a, b) => b.score - a.score).slice(0, 10);
  localStorage.setItem('p4-board', JSON.stringify(list));
  return { list, mine: list.indexOf(list.find(e => e.at === entry.at)) };
}
function boardHtml(list, mine = -1) {
  if (!list.length) return '';
  return `<div>🏅 이 기기 TOP 10</div><ol>${list.map((e, i) => `<li class="${i === mine ? 'me' : ''}">${e.score.toLocaleString()}점 · ${e.cleared}스테이지 · ${W(e.total)}</li>`).join('')}</ol>`;
}

// ---------- 화면 ----------
function say(t) { $('bubble').textContent = t; }
let toastT;
function toast(html, ms) {
  $('toast').innerHTML = html; $('toast').classList.remove('hidden');
  clearTimeout(toastT); toastT = setTimeout(() => $('toast').classList.add('hidden'), ms);
}

function render() {
  $('stageN').textContent = Math.min(STAGES, G.stage + 1);
  $('wallet').textContent = W(S ? S.wallet : 0);
  $('goalTxt').textContent = `목표: ${G.item} ${W(G.goal)}`;
  document.querySelector('#goalbar div').style.width = (S ? Math.min(100, S.wallet / G.goal * 100) : 0) + '%';
  const active = R && R.state === 'offer';
  const canPush = active && R.step < MAX_STEP;
  $('amount').textContent = R ? W(R.state === 'lost' ? 0 : R.amount) : '';
  $('amount').style.color = R && R.state === 'lost' ? '#e0442e' : '';
  $('step').textContent = R ? `${R.step}/${MAX_STEP}회 사양` : '';
  $('ladder').innerHTML = R ? Array.from({ length: MAX_STEP }, (_, i) => `<span class="${R.marks[i] || ''}"></span>`).join('') : '';
  if (R) {
    const p = failAt(R.rel, R.step, S.ctx), inc = incAt(R.rel, R.step, R.base);
    const danger = canPush && (p >= 0.3 || R.amount >= G.goal * 0.3);
    $('refuse').classList.toggle('danger', danger);
    $('refuse').style.setProperty('--s', (1 + p * 8).toFixed(1));
    $('refuse').innerHTML = canPush
      ? `🙅 넣어 두세요<small>→ ${W(R.amount + inc)}</small><small class="risk">실패 ${pct(p)}</small>`
      : `🙅 넣어 두세요<small>${R.step >= MAX_STEP ? '더는 못 버팀' : '—'}</small>`;
    const dbl = G.gimmick === 'double7' && R.step >= 7;
    $('take').innerHTML = `🙇 감사히 받겠습니다<small>${W(R.amount * (dbl ? 2 : 1))}${dbl ? ' (2배!)' : ''}</small><small>확정</small>`;
    // 운빨 라인 (h)
    $('luckLine').classList.remove('hidden');
    $('luckLine').textContent = `🍀 지금까지 일어난 일의 확률 ${luckPct(S.luck * R.luck)}`;
    // 확률표 (f)
    $('probWho').textContent = `${R.rel.name} (기본 ${W(R.base)})`;
    let h = '<tr><th>단계</th><th>성공 시 금액</th><th>실패 확률</th></tr>', cum = R.base;
    for (let n = 0; n < MAX_STEP; n++) {
      cum += incAt(R.rel, n, R.base);
      h += `<tr class="${n === R.step && active ? 'cur' : ''}"><td>${n + 1}</td><td>${W(cum)}</td><td>${pct(failAt(R.rel, n, S.ctx))}</td></tr>`;
    }
    $('probTable').innerHTML = h;
  }
  $('refuse').disabled = !canPush;
  $('take').disabled = !active;
}

// ---------- 동전 이펙트 ----------
const fxc = $('coinFx'), fx = fxc.getContext('2d');
let coins = [];
function coinBurst(n) {
  const r = $('stageBox').getBoundingClientRect();
  for (let i = 0; i < n; i++) coins.push({ x: r.left + r.width * 0.6, y: r.top + r.height * 0.45, vx: (Math.random() - 0.5) * 9, vy: -6 - Math.random() * 8, r: 9 + Math.random() * 6, a: Math.random() * 6 });
}
(function fxLoop() {
  fxc.width = innerWidth; fxc.height = innerHeight;
  coins = coins.filter(c => c.y < innerHeight + 30);
  for (const c of coins) {
    c.vy += 0.45; c.x += c.vx; c.y += c.vy; c.a += 0.25;
    fx.save(); fx.translate(c.x, c.y); fx.scale(Math.abs(Math.cos(c.a)) + 0.15, 1);
    fx.fillStyle = '#f2b51d'; fx.beginPath(); fx.arc(0, 0, c.r, 0, 7); fx.fill();
    fx.fillStyle = '#a8641a'; fx.font = `bold ${c.r}px sans-serif`; fx.textAlign = 'center'; fx.textBaseline = 'middle'; fx.fillText('W', 0, 1);
    fx.restore();
  }
  requestAnimationFrame(fxLoop);
})();

// ---------- 입력 ----------
$('refuse').onclick = refuse;
$('take').onclick = take;
addEventListener('keydown', e => {
  if (e.key === '1') refuse();
  if (e.key === '2' || e.key === ' ') { e.preventDefault(); take(); }
});
$('mute').textContent = sfx.muted ? '🔇' : '🔊';
$('mute').onclick = () => { $('mute').textContent = sfx.toggleMute() ? '🔇' : '🔊'; };
$('startBtn').onclick = () => { sfx.unlock(); sfx.bgm('bgm_money'); sfx.play('click'); $('title').classList.add('hidden'); newGame(); };
$('retry').onclick = () => { sfx.play('click'); $('end').classList.add('hidden'); newGame(); };
$('share').onclick = async () => {
  const data = { title: '용돈은 넣어두세요ㅎ', text: G.shareText, url: location.href.split('?')[0] };
  try { if (navigator.share) return await navigator.share(data); } catch (e) { if (e.name === 'AbortError') return; }
  try { await navigator.clipboard.writeText(`${data.text}\n${data.url}`); toast('복사했어요! 단톡방에 붙여 넣으세요', 1500); } catch (e) { toast('복사하지 못했어요', 1500); }
};

// ---------- 시작 ----------
(async () => {
  $('titleBoard').innerHTML = `<div id="board" style="margin-top:6px">${boardHtml(loadBoard())}</div>`;
  if (!loadBoard().length) $('titleBoard').innerHTML = '';
  $('startBtn').disabled = true; $('loading').textContent = '친척들이 오는 중…';
  G = { stage: 0, goal: 1, item: '', total: 0 };
  await view.init($('gl'));
  sfx.preload(['chip1', 'chip2', 'chip3', 'chips_big', 'coins', 'error', 'drop', 'clear', 'click', 'select']);
  $('loading').textContent = ''; $('startBtn').disabled = false;
})();
