-- ============================================================
-- 한대장 — 커뮤니티 ③ 게시판 · 글 · 댓글 (2026-11-28 개발자 지시)
-- ------------------------------------------------------------
-- 0009 · 0010 을 먼저 넣는다. 접근 규칙은 0009 머리말 그대로 — 읽기는 창, 쓰기는 함수.
--
-- 게시판은 세 갈래다.
--   · 학교별로 갈라 보이는 공용 게시판(partition) — 판은 하나인데 글은 **같은 학교끼리만** 보인다(자유 · 질문 · 새내기)
--   · 모든 학교가 같이 보는 게시판 — 전체 자유 · **공고 이야기**(공고마다 붙는 글) · **합격 후기**
--   · **학생이 만든 게시판**(2026-11-28 개발자 지시 「학생 직접 제작 게시판 (승인 필요)」)
--       — 신청하면 '기다림'으로 들어가고 운영자가 승인해야 열린다. 자기 학교만 / 모든 학교 중에 고른다.
--
-- 🔴 되돌리지 말 것
--   ① **익명 글의 글쓴이는 서버만 안다.** 창(cm_posts_v · cm_comments_v)에는 계정 번호가 아예 없고,
--      '내 글인가'(mine)만 참/거짓으로 나간다. 표를 학생에게 직접 열지 말 것.
--   ② 닉네임·학교는 스냅숏 — 앱이 보낸 값이 아니라 회원 행에서 서버가 적는다.
--   ③ 합격 후기는 **합격 인증(배지)을 받은 그 공고에만** 쓸 수 있다. 본문은 값을 낸 사람과 글쓴이에게만 나간다
--      (창이 본문을 잘라서 준다 — 앱에서 가리는 것이 아니다).
--   ④ 현상금은 글을 쓸 때 글쓴이 지갑에서 먼저 나가고, 채택하면 답한 사람에게 **받은 것(free)** 으로 간다(0010 ⑤).
-- ============================================================

-- ------------------------------------------------------------
-- 1. 표
-- ------------------------------------------------------------
create table if not exists public.cm_boards (
  id             bigint generated always as identity primary key,
  slug           text unique,                 -- 공용 게시판만 가진다(앱이 이름으로 찾는다)
  name           text not null check (char_length(name) between 2 and 20),
  description    text check (description is null or char_length(description) <= 100),
  kind           text not null default 'student' check (kind in ('official', 'student')),
  partition      boolean not null default false,   -- 학교별로 갈라 보인다
  school         text,                             -- 학생이 만든 '우리 학교만' 게시판
  qna            boolean not null default false,   -- 채택·현상금
  review         boolean not null default false,   -- 합격 후기 ③
  ref_board      boolean not null default false,   -- 공고 이야기(글마다 공고가 붙는다)
  anon_ok        boolean not null default true,
  status         text not null default 'pending' check (status in ('pending', 'open', 'rejected', 'closed')),
  created_by     uuid references auth.users on delete set null,
  reject_reason  text,
  sort           integer not null default 100,
  created_at     timestamptz not null default now(),
  reviewed_at    timestamptz
);
create unique index if not exists cm_boards_name_live on public.cm_boards (lower(name), coalesce(school, ''))
  where status in ('pending', 'open');

create table if not exists public.cm_posts (
  id             bigint generated always as identity primary key,
  board_id       bigint not null references public.cm_boards on delete cascade,
  author         uuid not null references auth.users on delete cascade,
  nickname       text not null,          -- ②
  school         text not null,          -- ②
  anon           boolean not null default false,
  title          text not null check (char_length(title) between 1 and 60),
  body           text not null check (char_length(body) between 1 and 4000),
  ref_kind       text check (ref_kind is null or ref_kind in ('scholarship', 'activity')),
  ref_id         text check (ref_id is null or char_length(ref_id) <= 120),
  ref_title      text check (ref_title is null or char_length(ref_title) <= 120),
  bounty         integer not null default 0 check (bounty between 0 and 50),
  accepted_id    bigint,
  status         text not null default 'open' check (status in ('open', 'hidden', 'deleted')),
  like_count     integer not null default 0,
  comment_count  integer not null default 0,
  report_count   integer not null default 0,
  best_at        timestamptz,
  bumped_at      timestamptz not null default now(),
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);
create index if not exists cm_posts_board on public.cm_posts (board_id, status, bumped_at desc);
create index if not exists cm_posts_ref on public.cm_posts (ref_kind, ref_id) where ref_id is not null;
create index if not exists cm_posts_author on public.cm_posts (author, created_at desc);

create table if not exists public.cm_comments (
  id            bigint generated always as identity primary key,
  post_id       bigint not null references public.cm_posts on delete cascade,
  parent_id     bigint references public.cm_comments on delete cascade,
  author        uuid not null references auth.users on delete cascade,
  nickname      text not null,
  anon          boolean not null default false,
  anon_no       smallint not null default 0,     -- 그 글에서 몇 번째 익명인가(0 = 글쓴이)
  body          text not null check (char_length(body) between 1 and 1000),
  status        text not null default 'open' check (status in ('open', 'hidden', 'deleted')),
  report_count  integer not null default 0,
  created_at    timestamptz not null default now()
);
create index if not exists cm_comments_post on public.cm_comments (post_id, id);

create table if not exists public.cm_votes (
  post_id     bigint not null references public.cm_posts on delete cascade,
  user_id     uuid not null references auth.users on delete cascade,
  created_at  timestamptz not null default now(),
  primary key (post_id, user_id)
);
create table if not exists public.cm_bookmarks (
  user_id     uuid not null references auth.users on delete cascade,
  post_id     bigint not null references public.cm_posts on delete cascade,
  created_at  timestamptz not null default now(),
  primary key (user_id, post_id)
);

-- 공용 게시판
insert into public.cm_boards (slug, name, description, kind, partition, qna, review, ref_board, anon_ok, status, sort) values
  ('free',        '자유게시판',   '우리 학교 학생끼리',                     'official', true,  false, false, false, true,  'open', 10),
  ('qna',         '질문게시판',   '우리 학교 학생에게 묻고 답하기',         'official', true,  true,  false, false, true,  'open', 20),
  ('freshman',    '새내기게시판', '신입생이 묻고 선배가 답하는 곳',         'official', true,  true,  false, false, true,  'open', 30),
  ('all',         '전체 대학',    '모든 학교가 같이 보는 곳',               'official', false, false, false, false, true,  'open', 40),
  ('notice-talk', '공고 이야기',  '장학금·활동 공고마다 나누는 이야기',     'official', false, true,  false, true,  true,  'open', 50),
  ('review',      '합격 후기',    '합격을 인증한 학생이 남긴 후기',         'official', false, false, true,  false, false, 'open', 60)
on conflict (slug) do nothing;

-- ------------------------------------------------------------
-- 2. 도우미
-- ------------------------------------------------------------
-- 이 게시판의 이 학교 글을 내가 볼 수 있는가
create or replace function public.cm_board_visible(p_board bigint, p_post_school text) returns boolean
  language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.cm_boards b
    where b.id = p_board and b.status = 'open'
      and (b.school is null or b.school = public.my_school())
      and (not b.partition or p_post_school = public.my_school())
  );
$$;

create or replace function public.cm_post_visible(p_post bigint) returns boolean
  language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.cm_posts p
    where p.id = p_post
      and ((p.status = 'open' and public.cm_board_visible(p.board_id, p.school) and not public.is_blocked_item(auth.uid(), p.author, p.anon))
           or (p.author = auth.uid() and p.status <> 'deleted'))
  );
$$;

drop trigger if exists cm_posts_touch on public.cm_posts;
create trigger cm_posts_touch before update of title, body on public.cm_posts
  for each row execute function public.social_touch();

-- ------------------------------------------------------------
-- 3. 학생이 부르는 함수
-- ------------------------------------------------------------

-- 게시판 만들기 신청 — 운영자가 승인해야 열린다. 기다리는 신청은 하나 · 연 게시판은 셋까지.
create or replace function public.board_request(p_name text, p_description text, p_scope text) returns bigint
  language plpgsql security definer set search_path = public as $$
declare m public.members := public.member_need(); nm text := btrim(coalesce(p_name, '')); rid bigint;
begin
  if p_scope not in ('school', 'all') then raise exception 'bad_scope'; end if;
  if char_length(nm) not between 2 and 20 or nm ~* '(운영자|관리자|한대장|공지)' then raise exception 'bad_name'; end if;
  if public.social_has_contact(nm || ' ' || coalesce(p_description, ''), true) then raise exception 'contact'; end if;
  if exists (select 1 from public.cm_boards where created_by = m.user_id and status = 'pending') then raise exception 'board_pending'; end if;
  if (select count(*) from public.cm_boards where created_by = m.user_id and status = 'open') >= 3 then raise exception 'rate:boards'; end if;
  begin
    insert into public.cm_boards (name, description, kind, school, created_by, status)
      values (nm, nullif(btrim(coalesce(p_description, '')), ''), 'student',
              case when p_scope = 'school' then m.school else null end, m.user_id, 'pending')
      returning id into rid;
  exception when unique_violation then
    raise exception 'board_exists';
  end;
  return rid;
end;
$$;

create or replace function public.post_create(
  p_board bigint, p_title text, p_body text, p_anon boolean,
  p_ref_kind text, p_ref_id text, p_ref_title text, p_bounty integer
) returns bigint
  language plpgsql security definer set search_path = public as $$
declare
  m public.members := public.member_need(); b public.cm_boards; pid bigint;
  v_title text := btrim(coalesce(p_title, '')); v_body text := btrim(coalesce(p_body, '')); v_bounty integer := coalesce(p_bounty, 0);
begin
  select * into b from public.cm_boards where id = p_board;
  if not found or not public.cm_board_visible(b.id, m.school) then raise exception 'board_closed'; end if;
  if coalesce(p_anon, false) and not b.anon_ok then raise exception 'anon_off'; end if;
  if public.social_has_contact(v_title || ' ' || v_body, false) then raise exception 'contact'; end if;
  if b.ref_board and (p_ref_id is null or p_ref_kind is null) then raise exception 'need_ref'; end if;
  if b.review then   -- ③
    if p_ref_id is null or not exists (select 1 from public.member_badges where user_id = m.user_id and kind = 'win' and ref = p_ref_id) then
      raise exception 'need_badge';
    end if;
    -- 🔴 지운 후기도 센다 — 한 공고에 후기는 한 번이다. 지웠다 다시 쓰면 적립이 또 나왔다(리뷰 6번 · 재현). 고치려면 「고치기」.
    if exists (select 1 from public.cm_posts where board_id = b.id and author = m.user_id and ref_id = p_ref_id) then
      raise exception 'review_exists';
    end if;
  end if;
  if v_bounty > 0 and not b.qna then raise exception 'bounty_off'; end if;
  perform public.social_rate('public.cm_posts', 'author', m.user_id, 10, 'posts');
  insert into public.cm_posts (board_id, author, nickname, school, anon, title, body, ref_kind, ref_id, ref_title, bounty)
    values (b.id, m.user_id, m.nickname, m.school, coalesce(p_anon, false), v_title, v_body,
            p_ref_kind, nullif(btrim(coalesce(p_ref_id, '')), ''), nullif(btrim(coalesce(p_ref_title, '')), ''), v_bounty)
    returning id into pid;
  if v_bounty > 0 then perform public.wallet_spend(m.user_id, v_bounty, 'bounty', 'post:' || pid, 'bounty:' || pid); end if;   -- ④
  if b.review then perform public.earn_grant(m.user_id, 'review.write', 'post:' || pid); end if;
  return pid;
end;
$$;

create or replace function public.post_edit(p_id bigint, p_title text, p_body text) returns void
  language plpgsql security definer set search_path = public as $$
declare m public.members := public.member_need(); v_title text := btrim(coalesce(p_title, '')); v_body text := btrim(coalesce(p_body, ''));
begin
  if public.social_has_contact(v_title || ' ' || v_body, false) then raise exception 'contact'; end if;
  update public.cm_posts set title = v_title, body = v_body where id = p_id and author = m.user_id and status = 'open';
  if not found then raise exception 'not_found'; end if;
end;
$$;

-- 지우기 — 흔적만 남긴다(deleted). 현상금 글은 댓글이 달린 뒤에는 못 지운다(답만 받고 지우는 것을 막는다).
create or replace function public.post_delete(p_id bigint) returns void
  language plpgsql security definer set search_path = public as $$
declare uid uuid := public.social_uid(); p public.cm_posts; b public.cm_boards;
begin
  select * into p from public.cm_posts where id = p_id and author = uid and status <> 'deleted' for update;
  if not found then raise exception 'not_found'; end if;
  select * into b from public.cm_boards where id = p.board_id;
  if p.bounty > 0 and p.accepted_id is null then
    -- 🔴 댓글 수 칸(comment_count)을 믿지 않고 지금 세어 본다 — 신고로 내려간 답도 답이다. 그 칸은 신고·운영자 처리 때 다시 세지 않아
    --    '0'으로 보일 수 있고, 그러면 현상금을 돌려받은 뒤 되살아난 답을 채택해 또 줄 수 있었다(리뷰 7번 · 재현).
    if exists (select 1 from public.cm_comments c where c.post_id = p.id and c.author <> uid and c.status <> 'deleted') then
      raise exception 'has_comments';
    end if;
    perform public.wallet_add(uid, 0, p.bounty, 'bounty_back', 'post:' || p.id, 'bounty_back:' || p.id);
  end if;
  if b.review then
    if exists (select 1 from public.unlocks u where u.key = 'review.read' and u.ref = p.id::text) then raise exception 'has_readers'; end if;
    perform public.earn_revoke(uid, 'post', p.id::text);
  end if;
  update public.cm_posts set status = 'deleted' where id = p_id;
end;
$$;

-- 추천 — 다시 누르면 거둔다. 내 글에는 못 한다.
create or replace function public.post_vote(p_id bigint) returns boolean
  language plpgsql security definer set search_path = public as $$
declare m public.members := public.member_need(); p public.cm_posts; liked boolean;
begin
  select * into p from public.cm_posts where id = p_id and status = 'open' for update;
  if not found or not public.cm_post_visible(p_id) then raise exception 'not_found'; end if;
  if p.author = m.user_id then raise exception 'own_target'; end if;
  delete from public.cm_votes where post_id = p_id and user_id = m.user_id;
  if found then liked := false;
  else insert into public.cm_votes (post_id, user_id) values (p_id, m.user_id); liked := true;
  end if;
  update public.cm_posts set like_count = (select count(*) from public.cm_votes where post_id = p_id) where id = p_id;
  return liked;
end;
$$;

-- 끌어올리기 — 토큰을 쓰고 목록 맨 위로. 한 글에 하루 한 번.
create or replace function public.post_bump(p_id bigint) returns void
  language plpgsql security definer set search_path = public as $$
declare m public.members := public.member_need(); p public.cm_posts;
begin
  select * into p from public.cm_posts where id = p_id and author = m.user_id and status = 'open' for update;
  if not found then raise exception 'not_found'; end if;
  if p.bumped_at > now() - interval '24 hours' and p.bumped_at <> p.created_at then raise exception 'rate:bump'; end if;
  perform public.wallet_spend(m.user_id, public.token_price('post.bump'), 'post.bump', 'post:' || p_id, null);
  update public.cm_posts set bumped_at = now() where id = p_id;
end;
$$;

create or replace function public.comment_create(p_post bigint, p_body text, p_anon boolean, p_parent bigint) returns bigint
  language plpgsql security definer set search_path = public as $$
declare
  m public.members := public.member_need(); p public.cm_posts; b public.cm_boards; cid bigint; n smallint;
  v_body text := btrim(coalesce(p_body, ''));
begin
  select * into p from public.cm_posts where id = p_post and status = 'open' for update;
  if not found or not public.cm_post_visible(p_post) then raise exception 'not_found'; end if;
  select * into b from public.cm_boards where id = p.board_id;
  if coalesce(p_anon, false) and not b.anon_ok then raise exception 'anon_off'; end if;
  if public.social_has_contact(v_body, false) then raise exception 'contact'; end if;
  if p_parent is not null and not exists (select 1 from public.cm_comments where id = p_parent and post_id = p_post and parent_id is null) then
    raise exception 'bad_parent';
  end if;
  perform public.social_rate('public.cm_comments', 'author', m.user_id, 100, 'comments');
  if p.author = m.user_id then n := 0;
  else
    select anon_no into n from public.cm_comments where post_id = p_post and author = m.user_id limit 1;
    if n is null then
      select coalesce(max(anon_no), 0) + 1 into n from public.cm_comments where post_id = p_post;
    end if;
  end if;
  insert into public.cm_comments (post_id, parent_id, author, nickname, anon, anon_no, body)
    values (p_post, p_parent, m.user_id, m.nickname, coalesce(p_anon, false), n, v_body) returning id into cid;
  update public.cm_posts set comment_count = (select count(*) from public.cm_comments where post_id = p_post and status = 'open') where id = p_post;
  return cid;
end;
$$;

create or replace function public.comment_delete(p_id bigint) returns void
  language plpgsql security definer set search_path = public as $$
declare uid uuid := public.social_uid(); c public.cm_comments;
begin
  select * into c from public.cm_comments where id = p_id and author = uid and status <> 'deleted';
  if not found then raise exception 'not_found'; end if;
  if exists (select 1 from public.cm_posts where id = c.post_id and accepted_id = c.id) then raise exception 'accepted'; end if;
  update public.cm_comments set status = 'deleted' where id = p_id;
  update public.cm_posts set comment_count = (select count(*) from public.cm_comments where post_id = c.post_id and status = 'open') where id = c.post_id;
end;
$$;

-- 채택 — 질문 글쓴이가 답 하나를 고른다. 현상금이 그 사람에게 가고, 채택 적립도 준다.
create or replace function public.comment_accept(p_comment bigint) returns void
  language plpgsql security definer set search_path = public as $$
declare uid uuid := public.social_uid(); c public.cm_comments; p public.cm_posts; b public.cm_boards;
begin
  select * into c from public.cm_comments where id = p_comment and status = 'open';
  if not found then raise exception 'not_found'; end if;
  select * into p from public.cm_posts where id = c.post_id for update;
  select * into b from public.cm_boards where id = p.board_id;
  if p.author <> uid then raise exception 'not_author'; end if;
  if p.status <> 'open' then raise exception 'not_found'; end if;   -- 지웠거나 내려간 글의 답은 채택하지 못한다(현상금을 돌려받은 뒤일 수 있다 — 리뷰 7번)
  if not b.qna then raise exception 'bounty_off'; end if;
  if p.accepted_id is not null then raise exception 'already_answered'; end if;
  if c.author = uid then raise exception 'own_target'; end if;
  update public.cm_posts set accepted_id = c.id where id = p.id;
  if p.bounty > 0 then perform public.wallet_add(c.author, 0, p.bounty, 'bounty', 'post:' || p.id, 'bounty_to:' || p.id); end if;
  perform public.earn_grant(c.author, 'answer.accepted', 'comment:' || c.id);
end;
$$;

create or replace function public.bookmark_toggle(p_post bigint) returns boolean
  language plpgsql security definer set search_path = public as $$
declare uid uuid := public.social_uid();
begin
  delete from public.cm_bookmarks where user_id = uid and post_id = p_post;
  if found then return false; end if;
  if not public.cm_post_visible(p_post) then raise exception 'not_found'; end if;
  insert into public.cm_bookmarks (user_id, post_id) values (uid, p_post);
  return true;
end;
$$;

-- 합격 후기 열기 — 값을 내면 본문이 나온다. 글쓴이에게 열람 몫이 간다(받은 것으로 · 0010 ⑤).
create or replace function public.review_unlock(p_post bigint) returns boolean
  language plpgsql security definer set search_path = public as $$
declare m public.members := public.member_need(); p public.cm_posts; paid boolean;
begin
  select p2.* into p from public.cm_posts p2 join public.cm_boards b on b.id = p2.board_id
    where p2.id = p_post and b.review and p2.status = 'open';
  if not found then raise exception 'not_found'; end if;
  if p.author = m.user_id then return false; end if;
  paid := public.unlock_pay(m.user_id, 'review.read', p_post::text);
  -- 글쓴이 장부(ref)에 읽은 사람의 계정 번호를 남기지 않는다(리뷰 14번)
  if paid then perform public.earn_grant(p.author, 'review.read_share', 'read:' || p_post || ':' || md5(m.user_id::text)); end if;
  return paid;
end;
$$;

create or replace function public.cm_forget(p_uid uuid) returns void
  language plpgsql security definer set search_path = public as $$
begin
  delete from public.cm_votes where user_id = p_uid;
  delete from public.cm_bookmarks where user_id = p_uid;
  delete from public.cm_comments where author = p_uid;
  delete from public.cm_posts where author = p_uid;
  update public.cm_boards set created_by = null where created_by = p_uid;
end;
$$;
insert into public.social_forget_hooks (fn) values ('public.cm_forget'::regproc) on conflict do nothing;

-- ------------------------------------------------------------
-- 4. 서버만 부르는 함수
-- ------------------------------------------------------------
-- 게시판 신청 심사 — 운영자
create or replace function public.board_review(p_id bigint, p_ok boolean, p_reason text) returns void
  language plpgsql security definer set search_path = public as $$
begin
  perform public.social_service_only();
  update public.cm_boards set status = case when p_ok then 'open' else 'rejected' end,
    reject_reason = nullif(btrim(coalesce(p_reason, '')), ''), reviewed_at = now()
    where id = p_id and status = 'pending';
  if not found then raise exception 'not_found'; end if;
end;
$$;

-- 베스트 글 — 이레 안의 글 중 추천이 기준을 넘은 것. 글쓴이에게 적립(하루 상한은 규칙표). 고른 수를 돌려준다.
create or replace function public.run_best_posts(p_min_likes integer) returns integer
  language plpgsql security definer set search_path = public as $$
declare r record; n integer := 0;
begin
  perform public.social_service_only();
  for r in select id, author from public.cm_posts
           where status = 'open' and best_at is null and report_count = 0
             and created_at > now() - interval '7 days' and like_count >= greatest(coalesce(p_min_likes, 10), 2)
           order by like_count desc limit 50 loop
    update public.cm_posts set best_at = now() where id = r.id;
    perform public.earn_grant(r.author, 'post.best', 'post:' || r.id);
    n := n + 1;
  end loop;
  return n;
end;
$$;

-- ------------------------------------------------------------
-- 5. 창
-- ------------------------------------------------------------
-- 🔴 0014(커뮤니티 재설계)가 아래 창 둘의 끝에 칸을 더한다(last_post_at · preview · edited). 이 파일을 그 뒤에 다시 넣으면
--    칸이 적은 create or replace 가 막힌다(Postgres 는 창의 칸을 줄이지 못한다) — 그래서 먼저 지우고 만든다.
--    권한은 이 파일 끝에서 다시 주고, 0014 를 다시 넣으면 칸이 돌아온다(검사 verify-social-sql.mjs [0] 이 두 바퀴 넣는다).
drop view if exists public.cm_boards_v;
drop view if exists public.cm_posts_v;
-- 게시판 — 열린 것 중 내가 볼 수 있는 것 + 내가 신청한 것(기다림·거절도 보인다)
create or replace view public.cm_boards_v with (security_barrier = true) as
  select b.id, b.slug, b.name, b.description, b.kind, b.partition, b.qna, b.review, b.ref_board, b.anon_ok,
    b.status, b.reject_reason, b.sort, (b.school is not null) as school_only, (b.created_by = auth.uid()) as mine
  from public.cm_boards b
  where (b.status = 'open' and (b.school is null or b.school = public.my_school()) and (not b.partition or public.my_school() is not null))
     or (b.created_by = auth.uid() and b.status in ('pending', 'rejected'));

-- 글 — ① 글쓴이 번호가 없다. 익명이면 이름·학교도 없다. ③ 합격 후기 본문은 값을 낸 사람·글쓴이에게만.
create or replace view public.cm_posts_v with (security_barrier = true) as
  select p.id, p.board_id, b.slug as board_slug, b.name as board_name, b.review,
    case when p.anon then '익명' else p.nickname end as nickname,
    case when p.anon then null else p.school end as school,
    p.anon, p.title,
    case when b.review and p.author <> auth.uid()
              and not exists (select 1 from public.unlocks u where u.user_id = auth.uid() and u.key = 'review.read' and u.ref = p.id::text)
         then left(p.body, 40) else p.body end as body,
    (b.review and p.author <> auth.uid()
       and not exists (select 1 from public.unlocks u where u.user_id = auth.uid() and u.key = 'review.read' and u.ref = p.id::text)) as locked,
    p.ref_kind, p.ref_id, p.ref_title, p.bounty, p.accepted_id, p.status,
    p.like_count, p.comment_count, (p.best_at is not null) as best, p.bumped_at, p.created_at,
    (p.author = auth.uid()) as mine,
    exists (select 1 from public.cm_votes v where v.post_id = p.id and v.user_id = auth.uid()) as liked,
    exists (select 1 from public.cm_bookmarks k where k.post_id = p.id and k.user_id = auth.uid()) as saved
  from public.cm_posts p join public.cm_boards b on b.id = p.board_id
  where (p.status = 'open' and public.cm_board_visible(p.board_id, p.school) and not exists (select 1 from public.member_blocks x where x.via_anon = p.anon and ((x.blocker = auth.uid() and x.blocked = p.author) or (x.blocker = p.author and x.blocked = auth.uid()))))
     or (p.author = auth.uid() and p.status <> 'deleted');

create or replace view public.cm_comments_v with (security_barrier = true) as
  select c.id, c.post_id, c.parent_id,
    case when c.status <> 'open' then '' else c.body end as body,
    case when c.author = p.author then '글쓴이'
         when c.anon then '익명' || c.anon_no::text else c.nickname end as name,
    (c.author = p.author) as by_author, c.status, c.created_at,
    (c.author = auth.uid()) as mine, (p.accepted_id = c.id) as accepted
  from public.cm_comments c join public.cm_posts p on p.id = c.post_id
  where public.cm_post_visible(c.post_id)
    and (c.status = 'open' or exists (select 1 from public.cm_comments r where r.parent_id = c.id and r.status = 'open'))
    and not exists (select 1 from public.member_blocks x where x.via_anon = c.anon and ((x.blocker = auth.uid() and x.blocked = c.author) or (x.blocker = c.author and x.blocked = auth.uid())));

-- 공고마다 이야기가 몇 건인가 — 카드에 「이야기 n」
create or replace view public.cm_ref_counts_v with (security_barrier = true) as
  select p.ref_kind, p.ref_id, count(*) as posts
  from public.cm_posts p
  where p.ref_id is not null and p.status = 'open' and public.cm_board_visible(p.board_id, p.school)
  group by p.ref_kind, p.ref_id;

-- ------------------------------------------------------------
-- 6. 권한
-- ------------------------------------------------------------
alter table public.cm_boards enable row level security;
alter table public.cm_posts enable row level security;
alter table public.cm_comments enable row level security;
alter table public.cm_votes enable row level security;
alter table public.cm_bookmarks enable row level security;

revoke all on table public.cm_boards, public.cm_posts, public.cm_comments, public.cm_votes, public.cm_bookmarks,
  public.cm_boards_v, public.cm_posts_v, public.cm_comments_v, public.cm_ref_counts_v
  from public, anon, authenticated;
grant select on table public.cm_boards_v, public.cm_posts_v, public.cm_comments_v, public.cm_ref_counts_v to authenticated;

do $$
declare
  client_fns text[] := array['board_request', 'post_create', 'post_edit', 'post_delete', 'post_vote', 'post_bump',
    'comment_create', 'comment_delete', 'comment_accept', 'bookmark_toggle', 'review_unlock'];
  -- 창이 부른다 — 내가 그 게시판·글을 볼 수 있는가(참/거짓)
  view_fns text[] := array['cm_board_visible', 'cm_post_visible'];
  server_fns text[] := array['cm_forget', 'board_review', 'run_best_posts'];
  f record;
begin
  for f in select p.oid::regprocedure as sig, p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and p.proname = any (client_fns || view_fns || server_fns) loop
    execute format('revoke all on function %s from public, anon, authenticated', f.sig);
    execute format('grant execute on function %s to service_role', f.sig);
    if f.proname = any (client_fns || view_fns) then execute format('grant execute on function %s to authenticated', f.sig); end if;
  end loop;
end $$;
