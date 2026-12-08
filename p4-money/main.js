// 4. 용돈은 넣어두세요 — ForgeTax식 단계 푸시유어럭
// 사양 1회 = 망치질 1회. 금액↑ / 실패확률↑. 살짝(안전) vs 강하게(도박). 넉살 모드 = 일시 무적.
const GOAL = 300000;
const MAX_STEP = 10;
const NERVE_MAX = 3, NERVE_TURNS = 2;
const RELATIVES = [
  { name: '할머니', color: '#b07ad9', base: 20000, p0: 0.03, pInc: 0.035, lose: '아이고 그래, 할미가 맛있는 거 사 먹으마~' },
  { name: '큰아버지', color: '#5a7ad9', base: 30000, p0: 0.05, pInc: 0.045, lose: '그래? 그럼 말고~ (주머니에 쏙)' },
  { name: '이모', color: '#d95a8a', base: 10000, p0: 0.06, pInc: 0.06, lose: '어머 얘 봐~ 그럼 이모가 쓴다!' },
  { name: '사촌형', color: '#3aa37a', base: 5000, p0: 0.08, pInc: 0.07, lose: 'ㅇㅋ 안 받는다며 ㅋㅋ' },
  { name: '할아버지', color: '#8a6a3a', base: 50000, p0: 0.02, pInc: 0.05, lose: '허허, 요즘 애들은 돈이 많구나' },
];
const LINES = ['옜다, 세뱃돈이다~', '아니야 받아~ 받아~', '어허! 어른이 주면 받는 거야', '이거 받으라니까?!',
  '(지갑을 다시 연다) 이것도 얹어줄게!', '너 진짜 안 받을래?!?!', '(지갑을 통째로 내민다)', '(통장을 꺼낸다…)',
  '(ATM으로 간다)', '(적금을 깬다…)', '(집문서를…?)'];

// ---------- 규칙 (확률표와 판정이 같은 함수를 쓴다) ----------
const r1000 = n => Math.round(n / 1000) * 1000;
const softInc = (rel, n) => Math.max(1000, r1000(rel.base * 0.3 * (1 + 0.25 * n)));
const hardInc = (rel, n) => r1000(softInc(rel, n) * 2);
const softP = (rel, n) => Math.min(0.9, rel.p0 + rel.pInc * n);
const hardP = (rel, n) => Math.min(0.95, softP(rel, n) * 2 + 0.06);

const $ = id => document.getElementById(id);
const won = n => n.toLocaleString('ko-KR') + '원';
const pct = p => (p * 100).toFixed(0) + '%';
let round, wallet, rel, amount, step, state, nerve, nerveLeft, history, ladder;

function startRound() {
  rel = RELATIVES[round];
  amount = rel.base; step = 0; state = 'offer'; ladder = [];
  $('round').textContent = round + 1;
  $('whoBody').style.background = rel.color;
  $('whoName').textContent = rel.name;
  $('bubble').textContent = LINES[0];
  render();
}

function refuse(kind) {
  if (state !== 'offer' || step >= MAX_STEP) return;
  const p = nerveLeft > 0 ? 0 : (kind === 'hard' ? hardP : softP)(rel, step);
  const inc = (kind === 'hard' ? hardInc : softInc)(rel, step);
  if (nerveLeft > 0) nerveLeft--;
  if (Math.random() < p) {
    state = 'lost';
    ladder.push({ kind, ok: false, p });
    $('bubble').textContent = rel.lose;
    history.push({ name: rel.name, got: 0, lost: amount + inc });
    return finish();
  }
  amount += inc; step++;
  ladder.push({ kind, ok: true, p, inc });
  if (kind === 'hard' && nerveLeft === 0) nerve = Math.min(NERVE_MAX, nerve + 1);
  $('bubble').textContent = LINES[Math.min(step, LINES.length - 1)];
  render();
}
function take() {
  if (state !== 'offer') return;
  state = 'took';
  wallet += amount;
  $('bubble').textContent = step === 0 ? '그래, 착하다~' : '진작 받을 것이지~';
  history.push({ name: rel.name, got: amount });
  finish();
}
function useNerve() {
  if (state !== 'offer' || nerve < NERVE_MAX || nerveLeft > 0) return;
  nerve = 0; nerveLeft = NERVE_TURNS;
  $('bubble').textContent = '(넉살 좋게 웃는다) …허허, 이 녀석 봐라?';
  render();
}
function finish() {
  render();
  setTimeout(() => { round++; round >= RELATIVES.length ? end() : startRound(); }, 1800);
}
function end() {
  $('endTitle').textContent = `설날 수익: ${won(wallet)}`;
  $('endSub').textContent = wallet >= GOAL ? '🎮 새 게임기 구매 성공!' : `게임기까지 ${won(GOAL - wallet)} 부족…`;
  $('end').classList.remove('hidden');
}

// ---------- 화면 ----------
function render() {
  const busy = state !== 'offer';
  const safe = nerveLeft > 0;
  $('amount').textContent = won(state === 'lost' ? 0 : amount);
  $('amount').style.color = state === 'lost' ? '#ff5a4a' : '#fff';
  $('step').textContent = `${step}단계 / 최대 ${MAX_STEP}단계`;
  $('wallet').textContent = won(wallet);
  $('goalTxt').textContent = won(GOAL);
  document.querySelector('#goal div').style.width = Math.min(100, wallet / GOAL * 100) + '%';

  const canPush = !busy && step < MAX_STEP;
  const sI = softInc(rel, step), hI = hardInc(rel, step);
  const sP = safe ? 0 : softP(rel, step), hP = safe ? 0 : hardP(rel, step);
  $('soft').innerHTML = `🙂 아유 괜찮아요 (살짝 사양)<small>→ ${won(amount + sI)} <b>(+${won(sI)})</b></small><small class="risk">실패 ${pct(sP)}</small>`;
  $('hard').innerHTML = `🙅 절대 못 받아요! (강하게 사양)<small>→ ${won(amount + hI)} <b>(+${won(hI)})</b></small><small class="risk">실패 ${pct(hP)}${safe ? '' : ' · 성공 시 넉살 +1'}</small>`;
  $('take').innerHTML = `🙇 감사히 받겠습니다<small>${won(amount)} 확정</small>`;
  $('soft').disabled = $('hard').disabled = !canPush;
  $('take').disabled = busy;
  if (!busy && step >= MAX_STEP) $('bubble').textContent = '(더는 버틸 수 없다. 받아야 한다)';

  $('nerveBar').innerHTML = Array.from({ length: NERVE_MAX }, (_, i) => `<i class="${i < nerve ? 'on' : ''}"></i>`).join('');
  $('nerveBtn').disabled = busy || nerve < NERVE_MAX || safe;
  $('nerveInfo').textContent = safe ? `넉살 모드: 남은 ${nerveLeft}회 실패 0%` : '';

  $('ladder').innerHTML = ladder.map((l, i) => `<span style="color:${l.ok ? (l.kind === 'hard' ? '#c9a0ff' : '#9cc0ff') : '#f66'}">${i + 1}${l.kind === 'hard' ? '강' : '살'} ${l.ok ? '+' + (l.inc / 1000) + 'k' : '✕'}</span>`).join('');

  // 확률 고지 표
  $('probWho').textContent = `${rel.name} (기본 ${won(rel.base)})`;
  let h = '<tr><th>단계</th><th>살짝 증가</th><th>살짝 실패</th><th>강하게 증가</th><th>강하게 실패</th></tr>';
  for (let n = 0; n < MAX_STEP; n++) {
    h += `<tr class="${n === step && !busy ? 'cur' : ''}"><td>${n + 1}</td><td>+${won(softInc(rel, n))}</td><td>${pct(softP(rel, n))}</td><td>+${won(hardInc(rel, n))}</td><td>${pct(hardP(rel, n))}</td></tr>`;
  }
  $('probTable').innerHTML = h;

  $('history').innerHTML = history.map(x => `<span style="color:${x.got ? '#6f6' : '#f66'}">${x.name} ${x.got ? won(x.got) : '날림(' + won(x.lost) + ')'}</span>`).join('');
}

$('soft').onclick = () => refuse('soft');
$('hard').onclick = () => refuse('hard');
$('take').onclick = take;
$('nerveBtn').onclick = useNerve;
addEventListener('keydown', e => {
  if (e.key === '1') refuse('soft');
  if (e.key === '2') refuse('hard');
  if (e.key === '3' || e.key === ' ') { e.preventDefault(); take(); }
  if (e.key === '4') useNerve();
});
function begin() {
  round = 0; wallet = 0; nerve = 0; nerveLeft = 0; history = [];
  $('end').classList.add('hidden');
  startRound();
}
$('retry').onclick = begin;
begin();
