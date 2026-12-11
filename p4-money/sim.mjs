// 밸런스 시뮬레이션: node p4-money/sim.mjs
// 봇 = "이 친척을 k번 사양하고 받는다" 고정 전략. 스테이지별 클리어율과 점수 분포를 본다
import { STAGES, MAX_STEP, GOALS1, failAt, incAt, nextGoals, lineup, score } from './rules.js';

let seed = 12345;
const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32);

function playOne(k, tierPick) {
  let t0 = tierPick(0), goal = GOALS1[t0].goal, tier = t0, gimmick = null, total = 0, cleared = 0;
  for (let stage = 0; stage < STAGES; stage++) {
    const ctx = { stage, goal, gimmick, tier };
    let wallet = 0;
    for (const { rel, base } of lineup(ctx, rnd)) {
      let amount = base, n = 0, lost = false;
      while (n < k && n < MAX_STEP) {
        if (rnd() < failAt(rel, n, ctx)) { lost = true; break; }
        amount += incAt(rel, n, base); n++;
      }
      if (!lost) wallet += gimmick === 'double7' && n >= 7 ? amount * 2 : amount;
    }
    total += wallet;
    if (wallet < goal) { if (gimmick === 'steal30') total = Math.max(0, total - Math.round(goal * 0.3)); return { reached: stage, cleared, score: score(total, cleared) }; }
    cleared++;
    const opts = nextGoals(stage + 1, goal, rnd);
    const o = opts[tierPick(stage + 1)];
    goal = o.goal; gimmick = o.gimmick; tier = o.tier;
  }
  return { reached: STAGES, cleared, score: score(total, cleared) };
}

const N = 20000;
for (const [label, pick] of [['下만', () => 0], ['中만', () => 1], ['上만', () => 2], ['무작위', () => Math.floor(rnd() * 3)]]) {
  for (const k of [2, 3, 4, 5]) {
    const clr = Array(STAGES + 1).fill(0); const sc = [];
    for (let i = 0; i < N; i++) { const r = playOne(k, pick); clr[r.cleared]++; sc.push(r.score); }
    sc.sort((a, b) => a - b);
    const atLeast = s => (100 * clr.slice(s).reduce((a, b) => a + b, 0) / N).toFixed(0).padStart(3);
    console.log(`${label} k=${k}  1클리어 ${atLeast(1)}%  2클 ${atLeast(2)}%  3클 ${atLeast(3)}%  완주 ${atLeast(5)}%  점수P50 ${sc[N / 2].toLocaleString()}  P90 ${sc[Math.floor(N * 0.9)].toLocaleString()}`);
  }
}
