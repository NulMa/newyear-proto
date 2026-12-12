-- 온라인 순위표 (Supabase SQL Editor 에 붙여 넣고 Run)
-- 누구나 기록을 "등록"하고 "조회"만 할 수 있다. 수정·삭제는 불가 (관리자는 대시보드에서 직접).

create table if not exists public.scores (
  id         bigint generated always as identity primary key,
  game       text        not null check (game in ('p4-money', 'p3-photo')),
  name       text        not null check (char_length(name) between 1 and 10),
  score      bigint      not null check (score >= 0 and score <= 100000000000),
  cleared    int         not null default 0 check (cleared between 0 and 5),
  total      bigint      not null default 0 check (total >= 0),
  created_at timestamptz not null default now()
);
create index if not exists scores_game_score on public.scores (game, score desc);

alter table public.scores enable row level security;

drop policy if exists "anyone can read" on public.scores;
create policy "anyone can read" on public.scores for select to anon using (true);

drop policy if exists "anyone can insert" on public.scores;
create policy "anyone can insert" on public.scores for insert to anon with check (true);
-- update / delete 정책은 만들지 않는다 → anon 은 수정·삭제 불가
