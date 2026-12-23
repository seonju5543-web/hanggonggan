-- ============================================================
-- 한대장 — 커뮤니티 재설계의 서버 몫 (2026-12 · 사양 docs/designs/community-research/synthesis.md 5절)
-- ------------------------------------------------------------
-- 0009 ~ 0013 을 먼저 넣는다. 접근 규칙은 그대로다 — **읽기는 창(…_v · security_barrier), 쓰기는 함수(security definer · search_path 고정)**.
-- 학생에게 표 쓰기 권한을 주지 않는다 · 새 함수는 이 파일 끝 권한 블록에 빠짐없이 · 창용 도우미에 계정 번호 둘을 받는 꼴을 열지 않는다(social.md 11절).
--
-- 재설계 단계마다 이 한 파일에 덧붙인다(결정 D9 — '무엇을 바꿨나'를 한눈에). 지금 든 것:
--
--   ■ R4 게시판(BD-02 · 03 · 11 · 15)
--     창   cm_boards_v   + last_post_at  — 게시판의 마지막 새 글 시각(새 글 점 — 남이 쓴 글) · 🔴 학교별 게시판은 내 학교 글만 센다
--          cm_posts_v    + preview       — 목록 미리보기(본문 앞 80자 · 줄바꿈·여러 칸은 빈칸 하나) · 🔴 잠긴 후기는 창이 자른 본문에서만 만든다
--                        + edited        — 쓴 지 1분 넘어 제목·본문을 바꾼 글(「고침」)
--                        comment_count   — 🔴 (R4 검토) 보는 사람 기준 — 서로 막은 사이의 댓글은 세지 않는다(글 화면 「댓글 n」과 같은 수)
--          cm_comments_v (칸은 그대로)    — 차단 자리 · 🔴 방향을 가른다(synthesis 9절 3 — 원안대로면 '나를 차단한 사람'이 드러났다)
--     함수 post_edit                      — 질문 게시판(qna) 글은 남의 답(열림·내려감 — 지운 것 빼고)이 달리면 고치지 못한다(has_comments)
--
--   ■ R4 검토(2026-12-23) — '나를 막은 사실'이 차단 자리 옆에서 새던 길을 막는다(진짜 Postgres 로 재현한 것)
--     덮어쓰는 함수 social_target_visible(0009) — 댓글은 창에 **열린** 줄로 보일 때만 신고·차단 대상(지운 얼굴 줄을 막아 보면 'blocked' 로 바뀌고,
--                                                진짜 지운 이름 댓글을 막으면 차단 목록에 지운 사람 닉네임이 남았다)
--                  comment_accept(0011)        — 막은 사이의 답은 지운 답과 같은 not_found(지운 얼굴 줄을 채택하면 되던 길 · 현상금이 나갔다)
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

-- 게시판 — 0011 그대로 + 끝에 last_post_at(이 게시판에서 내가 볼 수 있는 남의 열린 글 중 가장 늦게 쓴 시각 · 없으면 null).
--   학교별로 갈라 보이는 게시판(partition)은 내 학교 글만 · 나와 서로 막은 사람의 글은 세지 않는다(목록에 안 보이는 글로 점이 켜지면 헛걸음이다) ·
--   🔴 (R4 검토) 내 글도 세지 않는다 — 새 글 점은 남이 쓴 새 글을 알리는 자리다(보고 있지 않은 게시판에 쓰면 내 글로 점이 켜졌다)
create or replace view public.cm_boards_v with (security_barrier = true) as
  select b.id, b.slug, b.name, b.description, b.kind, b.partition, b.qna, b.review, b.ref_board, b.anon_ok,
    b.status, b.reject_reason, b.sort, (b.school is not null) as school_only, (b.created_by = auth.uid()) as mine,
    (select max(p.created_at) from public.cm_posts p
      where p.board_id = b.id and b.status = 'open' and p.status = 'open' and p.author <> auth.uid()
        and (not b.partition or p.school = public.my_school())
        and not exists (select 1 from public.member_blocks x where x.via_anon = p.anon
          and ((x.blocker = auth.uid() and x.blocked = p.author) or (x.blocker = p.author and x.blocked = auth.uid())))) as last_post_at
  from public.cm_boards b
  where (b.status = 'open' and (b.school is null or b.school = public.my_school()) and (not b.partition or public.my_school() is not null))
     or (b.created_by = auth.uid() and b.status in ('pending', 'rejected'));

-- 글 — 0011 그대로(① 글쓴이 번호 없음 · 익명이면 이름·학교 없음 · ③ 합격 후기 본문은 값을 낸 사람·글쓴이에게만) + 끝에 preview · edited.
--   잠겼는가(locked)는 한 번만 셈한다(lk) — 본문 · 잠김 · 미리보기가 같은 판정을 본다(갈라지면 미리보기로 잠긴 본문이 샌다).
--   🔴 (R4 검토) comment_count 는 **보는 사람 기준**(자리·꼴은 그대로) — 표의 칸(열린 댓글 전부)을 그대로 내면 서로 막은 사이의 댓글까지 세어
--      목록 줄 「댓글 3」 · 글 화면 「댓글 2」(그려진 열린 수 · BD-11)가 되고, 아무도 막은 적 없는 학생은 '이 글의 누군가가 나를 막았다'를 안다.
--      열린 댓글 중 막은 사이(어느 쪽이든 · 익명/이름 가름 via_anon 그대로)가 아닌 것만 센다 = cm_comments_v 의 열린 줄 수.
create or replace view public.cm_posts_v with (security_barrier = true) as
  select p.id, p.board_id, b.slug as board_slug, b.name as board_name, b.review,
    case when p.anon then '익명' else p.nickname end as nickname,
    case when p.anon then null else p.school end as school,
    p.anon, p.title,
    case when lk.locked then left(p.body, 40) else p.body end as body,
    lk.locked,
    p.ref_kind, p.ref_id, p.ref_title, p.bounty, p.accepted_id, p.status,
    p.like_count,
    (select count(*) from public.cm_comments c where c.post_id = p.id and c.status = 'open'
      and not exists (select 1 from public.member_blocks y where y.via_anon = c.anon
        and ((y.blocker = auth.uid() and y.blocked = c.author) or (y.blocker = c.author and y.blocked = auth.uid()))))::integer as comment_count,
    (p.best_at is not null) as best, p.bumped_at, p.created_at,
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
--     두 경우 다 글자·이름을 비우고 글쓴이 표시를 지운다 · 내가 막은 사람의 줄은 채택 표시도 지운다.
--     🔴 (R4 검토) 나를 막은 사람의 **채택된 답**은 'hidden'(내려간 댓글 얼굴) + 채택 표시 그대로 — 채택된 답은 지울 수 없어서(comment_delete 'accepted' ·
--        탈퇴는 행째 지운다) 'deleted' 로 두면 글의 accepted_id 가 가리키는 '채택된 지운 댓글'이라는 있을 수 없는 꼴로 꾸민 자리임이 드러났다.
--        신고로 내려간 채택 답(status hidden · 채택 그대로)과 같은 꼴이다.
--   · 열리지 않은 줄(지운·내려간 댓글)은 이름도 글쓴이 표시도 비운다(누가 지웠는지 남기지 않는다 · 나를 막은 사람의 얼굴과도 같아진다) ·
--     익명/이름 가름(via_anon)은 그대로 — 익명으로 막은 것은 이름 댓글에 번지지 않는다.
--   · 답글이 있느냐는 **내게 보이는 열린 답글**만 센다(제 댓글에 제가 단 답글 · 막은 사이의 답글로는 자리가 서지 않는다).
--   · 🔴 이 얼굴 줄을 가리키는 서버 함수도 진짜 지운 줄과 같게 대한다 — 신고·차단(social_target_visible)·채택(comment_accept)은 아래 2절.
create or replace view public.cm_comments_v with (security_barrier = true) as
  select c.id, c.post_id, c.parent_id,
    case when c.status <> 'open' or bk.mine_blocks or bk.blocks_me then '' else c.body end as body,
    case when c.status <> 'open' or bk.mine_blocks or bk.blocks_me then ''
         when c.author = p.author then '글쓴이'
         when c.anon then '익명' || c.anon_no::text else c.nickname end as name,
    (c.author = p.author and c.status = 'open' and not bk.mine_blocks and not bk.blocks_me) as by_author,
    case when c.status <> 'open' then c.status when bk.mine_blocks then 'blocked'
         when bk.blocks_me then (case when p.accepted_id = c.id then 'hidden' else 'deleted' end) else c.status end as status,
    c.created_at,
    (c.author = auth.uid()) as mine,
    (p.accepted_id = c.id and not bk.mine_blocks) as accepted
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

-- 답 채택(0011 의 comment_accept 를 같은 서명으로 덮어쓴다 · R4 검토) — 🔴 막은 사이(어느 쪽이든 · via_anon 가름)의 답은 지운 답과 같은 not_found.
--   0014 창은 나를 막은 사람의 답을 지운 댓글 얼굴로 준다 — 그 줄을 채택해 보면 되고(현상금이 나갔다) 진짜 지운 줄은 not_found 라, 함수의 대답으로 '나를 막았다'가 드러났다.
--   내가 막은 사람의 답도 화면에는 「차단한 사람의 댓글이에요」 자리뿐이다 — 채택하려면 차단을 푼다. 나머지는 0011 그대로.
create or replace function public.comment_accept(p_comment bigint) returns void
  language plpgsql security definer set search_path = public as $$
declare uid uuid := public.social_uid(); c public.cm_comments; p public.cm_posts; b public.cm_boards;
begin
  select * into c from public.cm_comments where id = p_comment and status = 'open';
  if not found then raise exception 'not_found'; end if;
  select * into p from public.cm_posts where id = c.post_id for update;
  select * into b from public.cm_boards where id = p.board_id;
  if p.author <> uid then raise exception 'not_author'; end if;
  -- 🔴 (R4 검토) 막은 사이의 답 = 지운 답(글쓴이 확인 뒤에 묻는다 — 글쓴이가 아닌 사람에게는 막은 사이든 아니든 not_author 하나라 이 대답으로 가를 것이 없다)
  if public.is_blocked_item(uid, c.author, c.anon) then raise exception 'not_found'; end if;
  if p.status <> 'open' then raise exception 'not_found'; end if;   -- 지웠거나 내려간 글의 답은 채택하지 못한다(현상금을 돌려받은 뒤일 수 있다 — 리뷰 7번)
  if not b.qna then raise exception 'bounty_off'; end if;
  if p.accepted_id is not null then raise exception 'already_answered'; end if;
  if c.author = uid then raise exception 'own_target'; end if;
  update public.cm_posts set accepted_id = c.id where id = p.id;
  if p.bounty > 0 then perform public.wallet_add(c.author, 0, p.bounty, 'bounty', 'post:' || p.id, 'bounty_to:' || p.id); end if;
  perform public.earn_grant(c.author, 'answer.accepted', 'comment:' || c.id);
end;
$$;

-- ------------------------------------------------------------
-- 2-1. 서버만 부르는 도우미 — R4 검토
-- ------------------------------------------------------------

-- 신고·차단하려는 것이 내게 보이는가(0009 의 social_target_visible 을 같은 서명으로 덮어쓴다 — 서버만 · 신고 report_create · 차단 block_by_target 이 부른다).
--   🔴 댓글은 창(cm_comments_v)에 **열린** 줄로 보일 때만 대상이다. 0014 창은 지운·내려간 댓글과 막은 사이의 댓글을 답글이 있으면 자리(글자·이름 없음)로 내주는데,
--      그 자리를 가리켜 ① 막으면 나를 막은 사람의 얼굴('deleted')이 'blocked' 로 바뀌어 '나를 막았다'가 드러났고 ② 진짜 지운 이름 댓글을 막으면
--      차단 목록(my_blocks_v)에 지운 사람의 닉네임이 남았다(창이 비운 이름이 이 길로 샜다) ③ 막힌 사람이 나를 막은 사람의 살아 있는 댓글을 신고할 수 있었다.
--      자리 줄은 화면에도 신고·차단 단추가 없다 — 이제 서버도 진짜 지운 줄과 똑같이 not_found. 나머지 갈래는 0009 그대로.
create or replace function public.social_target_visible(p_type text, p_id bigint) returns boolean
  language plpgsql stable security definer set search_path = public as $$
declare v text; col text := 'id'; cond text := ''; ok boolean;
begin
  case p_type
    when 'post'        then v := 'public.cm_posts_v';
    when 'comment'     then v := 'public.cm_comments_v'; cond := ' and status = ''open''';
    when 'team_post'   then v := 'public.team_posts_v';
    when 'gating_post' then v := 'public.gating_posts_v';
    when 'message'     then v := 'public.room_messages_v';
    when 'board'       then v := 'public.cm_boards_v';
    when 'photo'       then v := 'public.gating_seats_v'; col := 'photo_id';
    else return false;
  end case;
  if to_regclass(v) is null then return false; end if;
  execute format('select exists (select 1 from %s where %I = $1%s)', v, col, cond) into ok using p_id;
  return coalesce(ok, false);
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
  client_fns text[] := array['post_edit', 'comment_accept'];
  -- 서버만(도우미) — 덮어써도 권한은 남지만 이 파일만 넣었을 때도 닫혀 있게 한 번 더(학생·anon 실행 금지)
  server_fns text[] := array['social_target_visible'];
  f record;
begin
  for f in select p.oid::regprocedure as sig, p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and p.proname = any (client_fns || server_fns) loop
    execute format('revoke all on function %s from public, anon, authenticated', f.sig);
    execute format('grant execute on function %s to service_role', f.sig);
    if f.proname = any (client_fns) then execute format('grant execute on function %s to authenticated', f.sig); end if;
  end loop;
end $$;
