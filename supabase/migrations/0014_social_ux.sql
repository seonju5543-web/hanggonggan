-- ============================================================
-- 한대장 — 커뮤니티 재설계의 서버 몫 (2026-12 · 사양 docs/designs/community-research/synthesis.md 5절)
-- ------------------------------------------------------------
-- 0009 ~ 0013 을 먼저 넣는다. 접근 규칙은 그대로다 — **읽기는 창(…_v · security_barrier), 쓰기는 함수(security definer · search_path 고정)**.
-- 학생에게 표 쓰기 권한을 주지 않는다 · 새 함수는 이 파일 끝 권한 블록에 빠짐없이 · 창용 도우미에 계정 번호 둘을 받는 꼴을 열지 않는다(social.md 11절).
--
-- 재설계 단계마다 이 한 파일에 덧붙인다(결정 D9 — '무엇을 바꿨나'를 한눈에). 지금 든 것:
--
--   ■ R4 게시판(BD-02 · 03 · 11 · 15)
--     창   cm_boards_v   + last_post_at  — 게시판의 마지막 새 글 시각(새 글 점) · 🔴 학교별 게시판은 내 학교 글만 센다
--          cm_posts_v    + preview       — 목록 미리보기(본문 앞 80자 · 줄바꿈·여러 칸은 빈칸 하나) · 🔴 잠긴 후기는 창이 자른 본문에서만 만든다
--                        + edited        — 쓴 지 1분 넘어 제목·본문을 바꾼 글(「고침」)
--          cm_comments_v (칸은 그대로)    — 차단 자리 · 🔴 방향을 가른다(synthesis 9절 3 — 원안대로면 '나를 차단한 사람'이 드러났다)
--     함수 post_edit                      — 질문 게시판(qna) 글은 남의 답(열림·내려감 — 지운 것 빼고)이 달리면 고치지 못한다(has_comments)
--
--   ■ 다음 단계 몫(synthesis 5절 표 — 단계가 오면 여기 덧붙인다): 팀 모집(team_post_create · team_apply · team_offer_answer …) ·
--     대화(room_block · room_mute …) · 과팅(gating_apply · gating_invite · gating_run_expiry · gating_profile_save …) ·
--     지갑(wallet_me · earn_grant · ticket_hold · ticket_settle …)
--
-- 🔴 덮어쓰기 규칙
--   · 함수는 같은 서명으로만 바꾼다(create or replace — 권한이 그대로 남는다 · 끝의 권한 블록이 한 번 더 준다). 인자 꼴이 바뀌면 drop 뒤 새로.
--   · 창에 칸을 더할 때는 **끝에 붙인다**(Postgres 는 create or replace view 로 칸을 줄이거나 차례를 바꾸지 못한다).
--     그래서 0011 은 이 파일 뒤에 다시 넣어도 되게 칸이 늘어난 창 둘(cm_boards_v · cm_posts_v)을 지우고 다시 만든다(그 파일의 「5. 창」 머리).
--   · 이 파일을 두 번 넣어도 된다(검사 verify-social-sql.mjs [0] 이 0009 → 0014 를 두 바퀴 넣는다).
-- ============================================================

-- ------------------------------------------------------------
-- 1. 창 — R4 게시판
-- ------------------------------------------------------------

-- 게시판 — 0011 그대로 + 끝에 last_post_at(이 게시판에서 내가 볼 수 있는 열린 글 중 가장 늦게 쓴 시각 · 없으면 null).
--   학교별로 갈라 보이는 게시판(partition)은 내 학교 글만 · 나와 서로 막은 사람의 글은 세지 않는다(목록에 안 보이는 글로 점이 켜지면 헛걸음이다).
create or replace view public.cm_boards_v with (security_barrier = true) as
  select b.id, b.slug, b.name, b.description, b.kind, b.partition, b.qna, b.review, b.ref_board, b.anon_ok,
    b.status, b.reject_reason, b.sort, (b.school is not null) as school_only, (b.created_by = auth.uid()) as mine,
    (select max(p.created_at) from public.cm_posts p
      where p.board_id = b.id and b.status = 'open' and p.status = 'open'
        and (not b.partition or p.school = public.my_school())
        and not exists (select 1 from public.member_blocks x where x.via_anon = p.anon
          and ((x.blocker = auth.uid() and x.blocked = p.author) or (x.blocker = p.author and x.blocked = auth.uid())))) as last_post_at
  from public.cm_boards b
  where (b.status = 'open' and (b.school is null or b.school = public.my_school()) and (not b.partition or public.my_school() is not null))
     or (b.created_by = auth.uid() and b.status in ('pending', 'rejected'));

-- 글 — 0011 그대로(① 글쓴이 번호 없음 · 익명이면 이름·학교 없음 · ③ 합격 후기 본문은 값을 낸 사람·글쓴이에게만) + 끝에 preview · edited.
--   잠겼는가(locked)는 한 번만 셈한다(lk) — 본문 · 잠김 · 미리보기가 같은 판정을 본다(갈라지면 미리보기로 잠긴 본문이 샌다).
create or replace view public.cm_posts_v with (security_barrier = true) as
  select p.id, p.board_id, b.slug as board_slug, b.name as board_name, b.review,
    case when p.anon then '익명' else p.nickname end as nickname,
    case when p.anon then null else p.school end as school,
    p.anon, p.title,
    case when lk.locked then left(p.body, 40) else p.body end as body,
    lk.locked,
    p.ref_kind, p.ref_id, p.ref_title, p.bounty, p.accepted_id, p.status,
    p.like_count, p.comment_count, (p.best_at is not null) as best, p.bumped_at, p.created_at,
    (p.author = auth.uid()) as mine,
    exists (select 1 from public.cm_votes v where v.post_id = p.id and v.user_id = auth.uid()) as liked,
    exists (select 1 from public.cm_bookmarks k where k.post_id = p.id and k.user_id = auth.uid()) as saved,
    btrim(left(regexp_replace(case when lk.locked then left(p.body, 40) else p.body end, '\s+', ' ', 'g'), 80)) as preview,
    (p.updated_at > p.created_at + interval '1 minute') as edited
  from public.cm_posts p join public.cm_boards b on b.id = p.board_id
  cross join lateral (select (b.review and p.author <> auth.uid()
      and not exists (select 1 from public.unlocks u where u.user_id = auth.uid() and u.key = 'review.read' and u.ref = p.id::text)) as locked) lk
  where (p.status = 'open' and public.cm_board_visible(p.board_id, p.school) and not exists (select 1 from public.member_blocks x where x.via_anon = p.anon and ((x.blocker = auth.uid() and x.blocked = p.author) or (x.blocker = p.author and x.blocked = auth.uid()))))
     or (p.author = auth.uid() and p.status <> 'deleted');

-- 댓글 — 칸은 0011 그대로. 바뀐 것은 차단과 열리지 않은 줄(BD-11):
--   · 전에는 막은 사이의 댓글을 걸러 내기만 해서 **그 댓글에 남이 단 답글까지** 화면에서 사라졌다(앱은 맨 윗댓글 밑에 답글을 그린다).
--   · 이제 막은 사이의 댓글도 **내게 보이는 열린 답글이 있을 때만** 자리를 남긴다 — 🔴 방향을 가른다(synthesis 9절 3):
--       내가 막은 사람 → status 'blocked'(「차단한 사람의 댓글이에요」 — 내 차단 목록에 있는 사람이라 새로 드러나는 것이 없다)
--       나를 막은 사람 → status 'deleted'(지운 댓글과 같은 얼굴 — 'blocked' 로 두면 내 목록에 없는 사람의 차단 자리가 떠 **차단당한 사실이 드러난다**)
--     두 경우 다 글자·이름을 비우고 글쓴이 표시·채택도 지운다(지운 댓글은 채택될 수 없어 채택 표시가 남으면 꾸민 자리임이 드러난다).
--   · 열리지 않은 줄(지운·내려간 댓글)은 이름도 비운다(누가 지웠는지 남기지 않는다) · 익명/이름 가름(via_anon)은 그대로 — 익명으로 막은 것은 이름 댓글에 번지지 않는다.
--   · 답글이 있느냐는 **내게 보이는 열린 답글**만 센다(제 댓글에 제가 단 답글 · 막은 사이의 답글로는 자리가 서지 않는다).
create or replace view public.cm_comments_v with (security_barrier = true) as
  select c.id, c.post_id, c.parent_id,
    case when c.status <> 'open' or bk.mine_blocks or bk.blocks_me then '' else c.body end as body,
    case when c.status <> 'open' or bk.mine_blocks or bk.blocks_me then ''
         when c.author = p.author then '글쓴이'
         when c.anon then '익명' || c.anon_no::text else c.nickname end as name,
    (c.author = p.author and not bk.mine_blocks and not bk.blocks_me) as by_author,
    case when c.status <> 'open' then c.status when bk.mine_blocks then 'blocked' when bk.blocks_me then 'deleted' else c.status end as status,
    c.created_at,
    (c.author = auth.uid()) as mine,
    (p.accepted_id = c.id and not bk.mine_blocks and not bk.blocks_me) as accepted
  from public.cm_comments c join public.cm_posts p on p.id = c.post_id
  cross join lateral (select
      exists (select 1 from public.member_blocks x where x.via_anon = c.anon and x.blocker = auth.uid() and x.blocked = c.author) as mine_blocks,
      exists (select 1 from public.member_blocks x where x.via_anon = c.anon and x.blocker = c.author and x.blocked = auth.uid()) as blocks_me) bk
  where public.cm_post_visible(c.post_id)
    and ((c.status = 'open' and not bk.mine_blocks and not bk.blocks_me)
         or exists (select 1 from public.cm_comments r
                    where r.parent_id = c.id and r.status = 'open'
                      and not exists (select 1 from public.member_blocks y where y.via_anon = r.anon
                        and ((y.blocker = auth.uid() and y.blocked = r.author) or (y.blocker = r.author and y.blocked = auth.uid())))));

-- ------------------------------------------------------------
-- 2. 학생이 부르는 함수 — R4 게시판
-- ------------------------------------------------------------

-- 글 고치기(0011 의 post_edit 을 같은 서명으로 덮어쓴다) — 🔴 질문 게시판(qna)의 글은 남의 답이 달리면 고치지 못한다(BD-15).
--   답이 달린 뒤 질문을 바꿔 답을 엉뚱하게 만들 수 있었다(현상금 글은 지우기만 막혀 있었다). 지운 답은 세지 않는다 · 신고로 내려간 답은 센다.
--   현상금 글 지우기(post_delete)와 같은 셈 — 댓글 수 칸(comment_count)을 믿지 않고 지금 센다(그 칸은 내려간 답을 세지 않는다 · 리뷰 7번).
create or replace function public.post_edit(p_id bigint, p_title text, p_body text) returns void
  language plpgsql security definer set search_path = public as $$
declare m public.members := public.member_need(); p public.cm_posts; v_title text := btrim(coalesce(p_title, '')); v_body text := btrim(coalesce(p_body, ''));
begin
  if public.social_has_contact(v_title || ' ' || v_body, false) then raise exception 'contact'; end if;
  select * into p from public.cm_posts where id = p_id and author = m.user_id and status = 'open' for update;
  if not found then raise exception 'not_found'; end if;
  if exists (select 1 from public.cm_boards b where b.id = p.board_id and b.qna)
     and exists (select 1 from public.cm_comments c where c.post_id = p.id and c.author <> m.user_id and c.status <> 'deleted') then
    raise exception 'has_comments';
  end if;
  update public.cm_posts set title = v_title, body = v_body where id = p_id;
end;
$$;

-- ------------------------------------------------------------
-- 3. 권한 — 이 파일이 만들거나 덮어쓴 것
-- ------------------------------------------------------------
revoke all on table public.cm_boards_v, public.cm_posts_v, public.cm_comments_v from public, anon, authenticated;
grant select on table public.cm_boards_v, public.cm_posts_v, public.cm_comments_v to authenticated;

do $$
declare
  -- 학생이 부른다 — 단계마다 여기에 이름을 더한다(빠지면 Supabase 기본값 '모두 실행'이 남는다 · 검사 [1] 이 잡는다)
  client_fns text[] := array['post_edit'];
  f record;
begin
  for f in select p.oid::regprocedure as sig, p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and p.proname = any (client_fns) loop
    execute format('revoke all on function %s from public, anon, authenticated', f.sig);
    execute format('grant execute on function %s to service_role', f.sig);
    execute format('grant execute on function %s to authenticated', f.sig);
  end loop;
end $$;
