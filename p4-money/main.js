// p4 용돈은 넣어두세요ㅎ — 팀원 제안서 반영판 (docs/기획_p4_용돈.md)
// 목표 3택 → 친척 5명 사양/받기 → 목표 달성 시 다음 스테이지(기믹 3택) → 실패/완주 시 점수·리더보드
import { STAGES, MAX_STEP, GOALS1, GIMMICKS, LINES, failAt, incAt, nextGoals, lineup, score } from './rules.js';
import * as view from './scene.js';
import { sfx, mountSoundPanel } from '../shared/audio.js';
import { pixelLayer } from '../shared/pfx.js';
import { online, submit, top, rankOf, nickname, escapeHtml } from '../shared/board.js';
const GAME = 'p4-money';

const $ = id => document.getElementById(id);
const W = n => n.toLocaleString('ko-KR') + ' W';
const pct = p => (p * 100 >= 10 ? (p * 100).toFixed(0) : (p * 100).toFixed(1)) + '%';
/** 운빨 확률 표기: 아주 작은 값도 의미 있게 */
// 아주 작은 확률도 지수 표기(3e-3) 없이 소수로 보여 준다. 1% 미만이면 "약 N분의 1"을 덧붙인다
const luckPct = p => { const v = p * 100; if (v >= 1) return v.toFixed(1) + '%'; const d = v.toLocaleString('en', { maximumSignificantDigits: 2, maximumFractionDigits: 20 }); return `${d}% (약 ${Math.round(1 / Math.max(p, 1e-12)).toLocaleString()}분의 1)`; };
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
  Object.assign(G, { goal: o.goal, item: o.item, tier: o.tier, gimmick: params.has('star') ? 'star' : o.gimmick });   // ?star 는 테스트용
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
  $('relName').textContent = rel.name; $('relStatus').textContent = rel.tag ? `${rel.tag} · ${rel.status}` : rel.status;
  pfx.clear(); pfxBack.clear();
  $('pfp').src = portraits[rel.model] || '';
  if (!portraits[rel.model]) view.portrait(rel.model).then(u => { portraits[rel.model] = u; if (R.rel === rel) $('pfp').src = u; });
  say((rel.lines || LINES)[0]);
  await view.setRelative(rel.model, rel);
  talk('talk', 3);
  view.setBills(R.amount);
  if (rel.star) {   // 슈퍼스타 등장: 금빛 후광 + 폭죽 + 환호
    sfx.play('clear', { rate: 1.3 });
    pfxBack.play('sunburst', { u: 0.42, v: 0.36, light: 1.3 });
    pfx.play('confetti', { u: 0.5, v: 0.97 });
    if (base >= G.goal * 0.3) setTimeout(() => pfx.play('firework', { u: 0.5, v: 0.45 }), 500);
  }
  render();
}

function refuse() {
  if (!R || R.state !== 'offer' || R.step >= MAX_STEP) return;
  const p = failAt(R.rel, R.step, S.ctx), inc = incAt(R.rel, R.step, R.base);
  if (Math.random() < p) {
    R.state = 'lost'; R.luck *= p; R.marks.push('x');
    say(R.rel.lose); talk('sad', 3);
    view.fx.leave();
    sfx.play('error'); sfx.play('drop', { delay: 0.15 });
    return finishRelative(0, R.amount + inc);
  }
  R.luck *= 1 - p; R.amount += inc; R.step++; R.marks.push('ok');
  const lines = R.rel.lines || LINES;
  say(lines[Math.min(R.step, lines.length - 1)]);
  talk('urge', 3 + Math.min(4, R.step));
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
  view.fx.joy(); talk('happy', 4);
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
    sfx.play('clear'); pfx.play('confetti', { u: 0.5, v: 0.97 });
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
  G.entry = { score: sc, cleared: G.cleared, total: G.total };
  $('submitRow').classList.toggle('hidden', !online || sc <= 0);   // 0점은 등록하지 않는다
  $('submitBtn').disabled = false; $('nick').value = nickname.get();
  showWorld($('worldBoard'));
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
  return `<div>📱 이 기기 TOP 10</div><ol>${list.map((e, i) => `<li class="${i === mine ? 'me' : ''}">${e.score.toLocaleString()}점 · ${e.cleared}스테이지 · ${W(e.total)}</li>`).join('')}</ol>`;
}

// ---------- 온라인 순위표 (서버 설정이 있을 때만) ----------
async function showWorld(el, mine) {
  if (!online) { el.innerHTML = ''; return; }
  el.innerHTML = '<div>🌏 전체 TOP 10</div><div style="opacity:.6;font-size:13px">불러오는 중…</div>';
  const list = await top(GAME, 10).catch(() => null);
  if (!list) { el.innerHTML = '<div>🌏 전체 순위를 불러오지 못했어요</div>'; return; }
  if (!list.length) { el.innerHTML = '<div>🌏 전체 TOP 10</div><div style="opacity:.7;font-size:13px">아직 기록이 없어요. 첫 번째 주인공이 되어 보세요!</div>'; return; }
  el.innerHTML = `<div>🌏 전체 TOP 10</div><ol>${list.map(e => `<li class="${mine && e.name === mine.name && e.score === mine.score ? 'me' : ''}">${escapeHtml(e.name)} · ${(+e.score).toLocaleString()}점 · ${e.cleared}스테이지</li>`).join('')}</ol>`;
}
async function registerScore() {
  const name = nickname.set($('nick').value);
  if (!name) { toast('닉네임을 적어 주세요', 1200); $('nick').focus(); return; }
  $('submitBtn').disabled = true;
  const ok = await submit(GAME, { name, ...G.entry }).catch(() => false);
  if (!ok) { $('submitBtn').disabled = false; toast('등록하지 못했어요. 잠시 후 다시 시도해 주세요', 1600); return; }
  const rank = await rankOf(GAME, G.entry.score).catch(() => null);
  sfx.play('clear'); pfx.play('confetti', { u: 0.5, v: 0.97 });
  toast(rank ? `🌏 전체 <b>${rank}등</b>으로 등록했어요!` : '등록했어요!', 1800);
  $('submitRow').classList.add('hidden');
  if (rank) G.shareText += `
(전체 ${rank}등!)`;
  showWorld($('worldBoard'), { name, score: G.entry.score });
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
mountSoundPanel($('mute'));
const pfx = pixelLayer($('pfx'), 220), pfxBack = pixelLayer($('pfxBack'), 150);   // 앞(꽃가루·불꽃) / 인물 뒤(후광)
// 친척 반응 옹알이 (버튼을 누르는 순간 친척이 반응하는 느낌)
function talk(mood, n) { const v = R?.rel?.voice; if (v) sfx.voice(v[0], { pitch: v[1], n, mood }); }
$('startBtn').onclick = () => { sfx.unlock(); sfx.bgm('bgm_cakewalk'); sfx.play('click'); $('title').classList.add('hidden'); newGame(); };
$('submitBtn').onclick = registerScore;
$('nick').addEventListener('keydown', e => { if (e.key === 'Enter') registerScore(); });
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
  if (online) { $('titleBoard').innerHTML = '<div class="board" id="titleWorld" style="margin-top:6px"></div>'; showWorld($('titleWorld')); }
  $('startBtn').disabled = true; $('loading').textContent = '친척들이 오는 중…';
  G = { stage: 0, goal: 1, item: '', total: 0 };
  await view.init($('gl'));
  sfx.preloadVoices(); pfx.preload(['sunburst', 'confetti', 'firework']);
  sfx.preload(['chip1', 'chip2', 'chip3', 'chips_big', 'coins', 'error', 'drop', 'clear', 'click', 'select']);
  $('loading').textContent = ''; $('startBtn').disabled = false;
})();
