// 4. 용돈은 넣어두세요 — ForgeTax식 단계 푸시유어럭
// 사양 1회 = 망치질 1회. 금액↑ / 실패확률↑. 선택지는 사양 / 받기 두 개.
const GOAL = 250000;
const MAX_STEP = 10;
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
const incAt = (rel, n) => Math.max(1000, r1000(rel.base * 0.45 * (1 + 0.25 * n)));
const failAt = (rel, n) => Math.min(0.9, (rel.p0 + rel.pInc * n) * 1.4 + 0.02);

const $ = id => document.getElementById(id);
const won = n => n.toLocaleString('ko-KR') + '원';
const pct = p => (p * 100).toFixed(0) + '%';
let round, wallet, rel, amount, step, state, history, ladder;

function startRound() {
  rel = RELATIVES[round];
  amount = rel.base; step = 0; state = 'offer'; ladder = [];
  $('round').textContent = round + 1;
  $('whoBody').style.background = rel.color;
  $('whoName').textContent = rel.name;
  $('bubble').textContent = LINES[0];
  render();
}

function refuse() {
  if (state !== "offer" || step >= MAX_STEP) return;
  const p = failAt(rel, step), inc = incAt(rel, step);
  if (Math.random() < p) {
    state = "lost";
    ladder.push({ ok: false });
    $("bubble").textContent = rel.lose;
    history.push({ name: rel.name, got: 0, lost: amount + inc });
    return finish();
  }
  amount += inc; step++;
  ladder.push({ ok: true, inc });
  $("bubble").textContent = LINES[Math.min(step, LINES.length - 1)];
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
  $('amount').textContent = won(state === 'lost' ? 0 : amount);
  $('amount').style.color = state === 'lost' ? '#ff5a4a' : '#fff';
  $('step').textContent = `${step}단계 / 최대 ${MAX_STEP}단계`;
  $('wallet').textContent = won(wallet);
  $('goalTxt').textContent = won(GOAL);
  document.querySelector('#goal div').style.width = Math.min(100, wallet / GOAL * 100) + '%';

  const canPush = !busy && step < MAX_STEP;
  const inc = incAt(rel, step);
  $("refuse").innerHTML = `🙅 아유 넣어두세요${canPush ? `<small>→ ${won(amount + inc)} <b>(+${won(inc)})</b></small><small class="risk">실패 확률 ${pct(failAt(rel, step))}</small>` : "<small>더는 못 버팀</small>"}`;
  $("take").innerHTML = `🙇 감사히 받겠습니다<small>${won(amount)} 확정</small><small>&nbsp;</small>`;
  $("refuse").disabled = !canPush;
  $("take").disabled = busy;
  if (!busy && step >= MAX_STEP) $('bubble').textContent = '(더는 버틸 수 없다. 받아야 한다)';


  $('ladder').innerHTML = ladder.map((l, i) => `<span style="color:${l.ok ? '#9cc0ff' : '#f66'}">${i + 1}단계 ${l.ok ? '+' + (l.inc / 1000) + 'k' : '✕'}</span>`).join('');

  // 확률 고지 표
  $('probWho').textContent = `${rel.name} (기본 ${won(rel.base)})`;
  let h = "<tr><th>단계</th><th>사양 시 증가</th><th>성공 시 금액</th><th>실패 확률</th></tr>";
  let cum = rel.base;
  for (let n = 0; n < MAX_STEP; n++) {
    cum += incAt(rel, n);
    h += `<tr class="${n === step && !busy ? "cur" : ""}"><td>${n + 1}</td><td>+${won(incAt(rel, n))}</td><td>${won(cum)}</td><td>${pct(failAt(rel, n))}</td></tr>`;
  }
  $('probTable').innerHTML = h;

  $('history').innerHTML = history.map(x => `<span style="color:${x.got ? '#6f6' : '#f66'}">${x.name} ${x.got ? won(x.got) : '날림(' + won(x.lost) + ')'}</span>`).join('');
}

$("refuse").onclick = refuse;
$("take").onclick = take;
addEventListener('keydown', e => {
  if (e.key === "1") refuse();
  if (e.key === "2" || e.key === " ") { e.preventDefault(); take(); }
});
function begin() {
  round = 0; wallet = 0; history = [];
  $('end').classList.add('hidden');
  startRound();
}
$('retry').onclick = begin;
begin();
