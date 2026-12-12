// 온라인 순위표 서버 설정. Supabase 프로젝트의 Project URL 과 anon(public) 키를 넣는다.
// anon 키는 원래 웹페이지에 공개되는 키다 (권한은 docs/서버_순위표.sql 의 정책으로 막는다).
// service_role 키는 절대 넣지 않는다.
export const BOARD = {
  url: '',
  key: '',
};
