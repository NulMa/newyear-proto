// 온라인 순위표 — Supabase(무료) REST API 를 fetch 로 직접 부른다 (SDK 없음).
// 서버 주소·공개 키는 board-config.js 에 있다. 비어 있으면 온라인 순위표는 꺼지고 각 게임은 기기 순위만 쓴다.
// 테이블·권한 설정 SQL: docs/서버_순위표.sql (누구나 등록·조회만 가능, 수정·삭제 불가)
import { BOARD } from './board-config.js';

export const online = !!(BOARD.url && BOARD.key);
const H = () => ({ apikey: BOARD.key, Authorization: `Bearer ${BOARD.key}`, 'Content-Type': 'application/json' });
const clean = s => String(s || '').replace(/[<>&"'`]/g, '').trim().slice(0, 10);

export const nickname = {
  get() { return localStorage.getItem('ny-nick') || ''; },
  set(v) { localStorage.setItem('ny-nick', clean(v)); return clean(v); },
};

/** 기록 등록. entry: { name, score, cleared, total } */
export async function submit(game, entry) {
  if (!online) return false;
  const body = { game, name: clean(entry.name) || '익명', score: Math.round(entry.score), cleared: entry.cleared | 0, total: Math.round(entry.total || 0) };
  const r = await fetch(`${BOARD.url}/rest/v1/scores`, { method: 'POST', headers: { ...H(), Prefer: 'return=minimal' }, body: JSON.stringify(body) });
  return r.ok;
}

/** 상위 n개 */
export async function top(game, n = 10) {
  if (!online) return null;
  const q = `select=name,score,cleared,total,created_at&game=eq.${encodeURIComponent(game)}&order=score.desc,created_at.asc&limit=${n}`;
  const r = await fetch(`${BOARD.url}/rest/v1/scores?${q}`, { headers: H() });
  if (!r.ok) return null;
  return r.json();
}

/** 내 점수가 전체 몇 등인지 (점수가 더 높은 기록 수 + 1) */
export async function rankOf(game, score) {
  if (!online) return null;
  const r = await fetch(`${BOARD.url}/rest/v1/scores?select=id&game=eq.${encodeURIComponent(game)}&score=gt.${Math.round(score)}`, { headers: { ...H(), Prefer: 'count=exact', Range: '0-0' } });
  const m = (r.headers.get('content-range') || '').match(/\/(\d+)/);
  return m ? +m[1] + 1 : null;
}

export const escapeHtml = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
