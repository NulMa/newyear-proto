// p4 규칙 — 화면과 분리 (node 로 밸런스 시뮬레이션 가능: node p4-money/sim.mjs)
// 확률표와 판정이 같은 함수(failAt/incAt)를 쓴다 = 표시 확률이 실제 확률

export const STAGES = 5;
export const MAX_STEP = 10;

// 자리(1번 최고 연장자 → 5번 젊은 사람). w = 목표 대비 기본 금액 비율, p0/pInc = 실패 확률 기본/증가
export const SEATS = [
  { key: 'ggm', name: '증조할머니', model: 'grandmother-in-a-rebozo-4d5190', voice: ['female_standard', 0.78], w: 0.12, p0: 0.01, pInc: 0.030,
    status: '손주들 보는 낙으로 산다', lose: '아이고… 그래, 할미가 맛있는 거 사 먹으마~' },
  { key: 'gf', name: '할아버지', model: 'organillero-67b687', voice: ['male_deep', 0.82], w: 0.10, p0: 0.02, pInc: 0.035,
    status: '건강이 최고', lose: '허허, 요즘 애들은 돈이 많구나' },
  { key: 'gm', name: '할머니', model: 'motel-clerk-950c39', voice: ['female_standard', 0.9], w: 0.08, p0: 0.03, pInc: 0.040,
    status: '밥은 먹고 다니냐', lose: '그래? 그럼 할미가 적금 넣지 뭐~' },
  { key: 'uncle', name: '큰아버지', model: 'salaryman-commuter-4170c1', voice: ['male_deep', 1.0], w: 0.06, p0: 0.05, pInc: 0.050,
    status: '골프 치는 중 ⛳', lose: '그래? 그럼 말고~ (주머니에 쏙)' },
  { key: 'young', name: '이모', model: 'passenger-ac425a', voice: ['female_light', 1.05], w: 0.05, p0: 0.07, pInc: 0.065,
    status: '퇴사각 재는 중', lose: '어머 얘 봐~ 그럼 이모가 쓴다!' },
];
// 5번 자리는 이모 또는 젊은 삼촌 (판마다 무작위), '친척 한 명 더' 기믹은 나머지 한 명
export const YOUNG_ALT = { key: 'young2', name: '젊은 삼촌', model: 'standing-worker-on-a-8a0f9a', voice: ['male_standard', 1.08], w: 0.05, p0: 0.08, pInc: 0.07,
  status: '코인 -42% 😇', lose: 'ㅇㅋ 안 받는다며 ㅋㅋ 삼촌 치킨 시킨다' };
// 슈퍼스타 삼촌 (실존 인물 패러디 이름 — 실명·상표 아님). 판마다 둘 중 하나가 온다
export const STARS = [
  { key: 'star', name: '호놀두 삼촌', tag: '⚽ 발롱도르 축구스타', model: 'outfield-player-2b742a', voice: ['male_standard', 1.15],
    props: [{ id: 'trophy-8b9bd5', at: [-0.95, 0, 0.1] }], shades: true, w: 0.08, p0: 0.12, pInc: 0.10,
    status: '전세기 타고 옴 ✈️', lose: '오케이~ 시우우~!! 바이~ 👋', star: true,
    lines: ['시우우~~~!! 🙌 새해 복 많이 받아라!', '이건 이적료 일부야, 받아~', '사인 유니폼도 얹어줄게!', '이건 우승 상금이야!!', '…진짜 안 받아? 발롱도르 삼촌인데?'] },
  { key: 'star2', name: 'BTZ 삼촌', tag: '🎤 월드투어 아이돌', model: 'lounge-crooner-ad77ec', voice: ['male_standard', 1.25],
    props: [{ id: 'vintage-microphone-stand-c5ba82', at: [-0.8, 0, 0.1] }], crown: 'crown-a294ce', shades: true, w: 0.08, p0: 0.12, pInc: 0.10,
    status: '투어 중 잠깐 들름', lose: '오케이~ 팬서비스 끝! 바이~ 👋', star: true,
    lines: ['Happy New Year~ 🎤', '팬이라며? 받아~', '사인도 해줄게!', '이건 콘서트 수익이야', '…진짜 안 받아? 나 월드스타인데?'] },
];
export const STAR = STARS[1];

export const LINES = ['옜다, 세뱃돈이다~', '아니야 받아~ 받아~', '어허! 어른이 주면 받는 거야', '이거 받으라니까?!',
  '(지갑을 다시 연다) 이것도 얹어줄게!', '정말 안 받을 거니?', '너 진짜 안 받을래?!?!', '(지갑을 통째로 내민다)',
  '(통장을 꺼낸다…)', '(적금을 깬다…)', '(집문서를…?)'];

export const GOALS1 = [
  { tier: 0, item: '논텐도 스위치', icon: '🎮', goal: 100000 },
  { tier: 1, item: '아이뽄 17 프로', icon: '📱', goal: 350000 },
  { tier: 2, item: '지포쓰 RTX 그래픽카드', icon: '🖥️', goal: 500000 },
];
const NEXT_ITEMS = [
  ['조니뭐커 블루 양주', '최고급 도자기', '에일리언붸어 게이밍 PC'],
  ['루이뷔똥 가방', '전동 킥보드', '맥뿍 프로'],
  ['제주도 여행', '중고 벤쯔 계약금', '해외 여행'],
  ['내 집 마련의 꿈 (계약금의 계약금)', '전세 보증금 일부', '건물주의 첫걸음'],
];
const NEXT_ICONS = [['🍾', '🏺', '💻'], ['👜', '🛴', '💻'], ['🏝️', '🚗', '✈️'], ['🏠', '🔑', '🏢']];

export const GIMMICKS = {
  star:    { icon: '🌟', name: '슈퍼스타 삼촌 방문', desc: '마지막에 슈퍼스타 삼촌이 찾아옵니다!\n아주 큰 돈을 줄 수도 있어요!' },
  double7: { icon: '🙅', name: '7번 사양하면 2배', desc: '한 사람에게 7번 이상 사양하고 받으면\n2배의 돈을 받습니다!' },
  steal30: { icon: '🦝', name: '실패하면 30% 뺏김', desc: '이번 목표에 실패하면\n목표 금액의 30%를 주머니에서 훔쳐갑니다!' },
  extra:   { icon: '👋', name: '친척 한 명 더', desc: '친척이 한 명 더 찾아옵니다!' },
  luck:    { icon: '🍀', name: '덕담 버프', desc: '이번 스테이지 동안 모든 실패 확률이\n20% 줄어듭니다!' },
};
const GIMMICK_POOL = [['star', 'extra', 'luck'], ['double7', 'luck', 'star'], ['steal30', 'double7']];
const NEXT_MUL = [1.6, 2.2, 3.0];

export const r1000 = n => Math.round(n / 1000) * 1000;
// 난이도: 下는 친척이 목표 대비 넉넉하게, 上은 빠듯하게 준다
export const TIER_W = [1.6, 1.2, 0.95];

/** 스테이지 s(0부터)에서 이 친척의 n번째 사양 실패 확률 */
export function failAt(rel, n, ctx) {
  let p = (rel.p0 + rel.pInc * n) * 1.4 + 0.02 + 0.02 * ctx.stage;
  if (ctx.gimmick === 'luck') p *= 0.8;
  return Math.min(0.9, Math.max(0.01, p));
}
/** n번째 사양 성공 시 오르는 금액 */
export function incAt(rel, n, base) { return Math.max(1000, r1000(base * 0.45 * (1 + 0.25 * n))); }

/** 다음 스테이지 목표 3택 */
export function nextGoals(stage, prevGoal, rnd = Math.random) {
  const items = NEXT_ITEMS[Math.min(stage - 1, NEXT_ITEMS.length - 1)], icons = NEXT_ICONS[Math.min(stage - 1, NEXT_ICONS.length - 1)];
  return [0, 1, 2].map(t => {
    const pool = GIMMICK_POOL[t];
    return { tier: t, item: items[t], icon: icons[t], goal: r1000(prevGoal * NEXT_MUL[t]), gimmick: pool[Math.floor(rnd() * pool.length)] };
  });
}

/** 한 스테이지에 찾아올 친척 목록 */
export function lineup(ctx, rnd = Math.random) {
  const swap = rnd() < 0.5;
  const seats = SEATS.map(s => s.key === 'young' && swap ? YOUNG_ALT : s);
  const extra = swap ? SEATS[4] : YOUNG_ALT;
  let list = ctx.order === 'old' ? seats : [...seats].reverse();   // 팀 결정(B-3): 막내부터 어른 순서
  if (ctx.gimmick === 'extra') list = [...list, extra];
  if (ctx.gimmick === 'star') list = [...list, STARS[Math.floor(rnd() * STARS.length)]];
  return list.map(rel => {
    let base = r1000(ctx.goal * rel.w * TIER_W[ctx.tier ?? 1]);
    if (rel.star) base = rnd() < 0.3 ? r1000(ctx.goal * 0.45) : r1000(ctx.goal * 0.06);   // 30% 확률로 대박
    return { rel, base: Math.max(1000, base) };
  });
}

export const score = (total, cleared) => Math.round(total * (1 + 0.5 * cleared));
