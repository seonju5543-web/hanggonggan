-- ============================================================
-- 한대장 — 커뮤니티 ④ 팀 빌딩 — 팀원 모집 · 영입 · 지원 (2026-11-28 개발자 지시)
-- ------------------------------------------------------------
-- 0009 · 0010 을 먼저 넣는다. 접근 규칙은 0009 머리말 그대로.
--
-- 공모전·대외활동 중 팀으로 나가는 공고에서
--   ① **이미 만든 팀이 팀원을 데려온다(영입)** — 팀장이 「팀 구해요」 카드를 보고 제안한다. 값은 **카드를 올린 학생이 정한다**(team_cards.price).
--   ② **이미 만든 팀에 들어간다(지원)** — 학생이 모집 글에 지원한다. 값은 **글을 올린 팀장이 정한다**(team_posts.price).
--   (2026-12-04 개발자 지시 「티켓 가격은 올리는 사람이 정하는 걸로」 — 0 = 값 없음 · 위는 token_prices 'price.max' · 정산은 0010 ticket_hold)
-- 둘 다 상대가 **받아 주면** 팀 방(대화방)에 들어가고 맡긴 값이 쓰인다(사라진다). 거절·72시간 무응답이면 돌아온다.
--
-- 모집 글은 공고(data/activities.json 의 id)에 붙을 수 있다 — 그 공고 카드 안과 커뮤니티 「팀 모집」 양쪽에 보인다
-- (2026-11-28 개발자 지시 「각 공고별로 카드 안에 팀원 모집 글 표시시키고 커뮤니티에도 표시」).
--
-- 🔴 되돌리지 말 것
--   ① 값은 신청할 때 **맡기고**(hold) 답이 났을 때 정산한다 — 신청과 동시에 써 버리지 말 것(무응답 팀장에게 토큰만 잃는다).
--      🔴 쓰인 값은 올린 사람에게 주지 않는다(학생끼리 토큰이 오가면 가짜 글로 모으는 길이 생기고 선불 수단 문제가 된다 — 0010 ⑤).
--   ② 모집 글·카드에는 연락처·링크를 못 적는다(DB 가 막는다). 연락은 팀 방 안에서.
--   ③ 지원한 사람의 카드는 팀장만, 영입 제안은 받은 사람만 본다(창 team_offers_v).
-- ============================================================

create table if not exists public.team_posts (
  id              bigint generated always as identity primary key,
  author          uuid not null references auth.users on delete cascade,
  nickname        text not null,
  school          text not null,
  activity_id     text check (activity_id is null or char_length(activity_id) <= 120),      -- 붙은 공고(없어도 된다)
  activity_title  text check (activity_title is null or char_length(activity_title) <= 120),
  title           text not null check (char_length(title) between 2 and 60),
  body            text not null check (char_length(body) between 1 and 1500),
  roles           text[] not null default '{}',     -- 찾는 역할(기획 · 디자인 · 개발 …)
  need            smallint not null check (need between 1 and 10),
  joined          smallint not null default 0,
  same_school     boolean not null default false,   -- 우리 학교만
  price           integer not null default 0 check (price >= 0),   -- 이 글에 지원하는 값(토큰) — 팀장이 정한다
  status          text not null default 'open' check (status in ('open', 'closed', 'hidden')),
  report_count    integer not null default 0,
  created_at      timestamptz not null default now(),
  expires_at      timestamptz not null default now() + interval '30 days'
);
create index if not exists team_posts_open on public.team_posts (status, created_at desc);
create index if not exists team_posts_activity on public.team_posts (activity_id) where activity_id is not null;

-- 「팀 구해요」 카드 — 한 사람에 하나
create table if not exists public.team_cards (
  id          bigint generated always as identity primary key,
  user_id     uuid not null unique references auth.users on delete cascade,
  roles       text[] not null default '{}',
  skills      text check (skills is null or char_length(skills) <= 200),
  intro       text check (intro is null or char_length(intro) <= 300),
  open        boolean not null default true,
  price       integer not null default 0 check (price >= 0),   -- 나에게 영입 제안을 보내는 값(토큰) — 카드 주인이 정한다
  updated_at  timestamptz not null default now()
);

create table if not exists public.team_offers (
  id          bigint generated always as identity primary key,
  kind        text not null check (kind in ('apply', 'scout')),
  post_id     bigint not null references public.team_posts on delete cascade,
  from_user   uuid not null references auth.users on delete cascade,
  to_user     uuid not null references auth.users on delete cascade,
  message     text check (message is null or char_length(message) <= 300),
  status      text not null default 'waiting' check (status in ('waiting', 'accepted', 'declined', 'expired', 'cancelled')),
  hold_id     bigint references public.ticket_holds,
  created_at  timestamptz not null default now(),
  expires_at  timestamptz not null default now() + interval '72 hours'
);
create unique index if not exists team_offers_one_waiting on public.team_offers (post_id, from_user, to_user) where status = 'waiting';
create index if not exists team_offers_to on public.team_offers (to_user, status);

-- ------------------------------------------------------------
-- 도우미
-- ------------------------------------------------------------
create or replace function public.team_roles_ok(p_roles text[]) returns boolean
  language sql immutable set search_path = public as $$
  select coalesce(array_length(p_roles, 1), 0) <= 6
     and not exists (select 1 from unnest(coalesce(p_roles, '{}')) r where char_length(r) not between 1 and 12)
$$;

create or replace function public.team_post_visible(p public.team_posts) returns boolean
  language sql stable security definer set search_path = public as $$
  select p.author = auth.uid()
      or (p.status = 'open' and p.expires_at > now()
          and (not p.same_school or p.school = public.my_school())
          and not public.is_blocked_pair(auth.uid(), p.author))
      or exists (select 1 from public.team_offers o
                 where o.post_id = p.id and o.status in ('waiting', 'accepted') and auth.uid() in (o.from_user, o.to_user))
$$;

-- ------------------------------------------------------------
-- 학생이 부르는 함수
-- ------------------------------------------------------------
create or replace function public.team_post_create(
  p_activity_id text, p_activity_title text, p_title text, p_body text,
  p_roles text[], p_need integer, p_same_school boolean, p_days integer, p_price integer
) returns bigint
  language plpgsql security definer set search_path = public as $$
declare m public.members := public.member_need(); pid bigint;
  v_title text := btrim(coalesce(p_title, '')); v_body text := btrim(coalesce(p_body, ''));
  v_price integer := public.ticket_price_ok(p_price);
begin
  if not public.team_roles_ok(p_roles) then raise exception 'bad_roles'; end if;
  if public.social_has_contact(v_title || ' ' || v_body || ' ' || array_to_string(coalesce(p_roles, '{}'), ' '), true) then raise exception 'contact'; end if;   -- ②
  perform public.social_rate('public.team_posts', 'author', m.user_id, 5, 'team_posts');
  insert into public.team_posts (author, nickname, school, activity_id, activity_title, title, body, roles, need, same_school, price, expires_at)
    values (m.user_id, m.nickname, m.school, nullif(btrim(coalesce(p_activity_id, '')), ''), nullif(btrim(coalesce(p_activity_title, '')), ''),
            v_title, v_body, coalesce(p_roles, '{}'), p_need, coalesce(p_same_school, false), v_price,
            now() + make_interval(days => least(greatest(coalesce(p_days, 30), 1), 60)))
    returning id into pid;
  return pid;
end;
$$;

-- 마감 — 기다리던 지원·제안은 맡긴 값을 돌려준다
create or replace function public.team_post_close(p_id bigint) returns void
  language plpgsql security definer set search_path = public as $$
declare uid uuid := public.social_uid(); o record;
begin
  update public.team_posts set status = 'closed' where id = p_id and author = uid and status = 'open';
  if not found then raise exception 'not_found'; end if;
  for o in select id, hold_id from public.team_offers where post_id = p_id and status = 'waiting' loop
    update public.team_offers set status = 'cancelled' where id = o.id;
    perform public.ticket_settle(o.hold_id, 'returned');
  end loop;
end;
$$;

-- 값을 바꿔도 이미 와 있는 제안은 그때 맡긴 값 그대로다(ticket_holds.price)
create or replace function public.team_card_save(p_roles text[], p_skills text, p_intro text, p_open boolean, p_price integer) returns void
  language plpgsql security definer set search_path = public as $$
declare m public.members := public.member_need(); v_price integer := public.ticket_price_ok(p_price);
begin
  if not public.team_roles_ok(p_roles) then raise exception 'bad_roles'; end if;
  if public.social_has_contact(coalesce(p_skills, '') || ' ' || coalesce(p_intro, ''), true) then raise exception 'contact'; end if;   -- ②
  insert into public.team_cards (user_id, roles, skills, intro, open, price)
    values (m.user_id, coalesce(p_roles, '{}'), nullif(btrim(coalesce(p_skills, '')), ''), nullif(btrim(coalesce(p_intro, '')), ''), coalesce(p_open, true), v_price)
  on conflict (user_id) do update set roles = excluded.roles, skills = excluded.skills, intro = excluded.intro,
    open = excluded.open, price = excluded.price, updated_at = now();
end;
$$;

-- 지원 — 그 글의 값(팀장이 정한 것)을 맡긴다 ①
create or replace function public.team_apply(p_post bigint, p_message text) returns bigint
  language plpgsql security definer set search_path = public as $$
declare m public.members := public.member_need(); p public.team_posts; oid bigint; hid bigint;
begin
  select * into p from public.team_posts where id = p_post for update;
  if not found or p.status <> 'open' or p.expires_at <= now() then raise exception 'post_closed'; end if;
  if p.author = m.user_id then raise exception 'own_target'; end if;
  if p.same_school and p.school <> m.school then raise exception 'other_school'; end if;
  if public.is_blocked_pair(m.user_id, p.author) then raise exception 'blocked'; end if;
  if exists (select 1 from public.team_offers where post_id = p_post and status in ('waiting', 'accepted')
             and ((from_user = m.user_id and to_user = p.author) or (from_user = p.author and to_user = m.user_id))) then
    raise exception 'offer_exists';
  end if;
  if public.social_has_contact(coalesce(p_message, ''), true) then raise exception 'contact'; end if;
  hid := public.ticket_hold(m.user_id, 'team_apply', p.price, 'team_post', p_post);
  insert into public.team_offers (kind, post_id, from_user, to_user, message, hold_id)
    values ('apply', p_post, m.user_id, p.author, nullif(btrim(coalesce(p_message, '')), ''), hid) returning id into oid;
  return oid;
end;
$$;

-- 영입 — 내 모집 글로, 「팀 구해요」 카드의 주인에게. 그 카드의 값(카드 주인이 정한 것)을 맡긴다 ①
create or replace function public.team_scout(p_post bigint, p_card bigint, p_message text) returns bigint
  language plpgsql security definer set search_path = public as $$
declare m public.members := public.member_need(); p public.team_posts; c public.team_cards; oid bigint; hid bigint;
begin
  select * into p from public.team_posts where id = p_post and author = m.user_id for update;
  if not found or p.status <> 'open' or p.expires_at <= now() then raise exception 'post_closed'; end if;
  select * into c from public.team_cards where id = p_card and open;
  if not found then raise exception 'not_found'; end if;
  if c.user_id = m.user_id then raise exception 'own_target'; end if;
  if not public.is_member(c.user_id) then raise exception 'not_found'; end if;
  if public.is_blocked_pair(m.user_id, c.user_id) then raise exception 'blocked'; end if;
  if exists (select 1 from public.team_offers where post_id = p_post and status in ('waiting', 'accepted')
             and ((from_user = m.user_id and to_user = c.user_id) or (from_user = c.user_id and to_user = m.user_id))) then
    raise exception 'offer_exists';
  end if;
  if public.social_has_contact(coalesce(p_message, ''), true) then raise exception 'contact'; end if;
  hid := public.ticket_hold(m.user_id, 'team_scout', c.price, 'team_post', p_post);
  insert into public.team_offers (kind, post_id, from_user, to_user, message, hold_id)
    values ('scout', p_post, m.user_id, c.user_id, nullif(btrim(coalesce(p_message, '')), ''), hid) returning id into oid;
  return oid;
end;
$$;

-- 답하기 — 받은 사람만. 받아 주면 팀 방이 열리고(이미 있으면 들어가고) 맡긴 값이 쓰인다. 방 번호를 돌려준다.
create or replace function public.team_offer_answer(p_offer bigint, p_accept boolean) returns bigint
  language plpgsql security definer set search_path = public as $$
declare m public.members := public.member_need(); o public.team_offers; p public.team_posts; rid bigint; newbie uuid; pid bigint;
begin
  -- 잠그는 차례는 글 → 신청(글을 닫는 함수와 같은 차례 — 엇갈리면 서로를 기다린다)
  select post_id into pid from public.team_offers where id = p_offer and to_user = m.user_id;
  if pid is null then raise exception 'not_found'; end if;
  select * into p from public.team_posts where id = pid for update;
  select * into o from public.team_offers where id = p_offer and to_user = m.user_id for update;
  if not found then raise exception 'not_found'; end if;
  if o.status <> 'waiting' then raise exception 'already_answered'; end if;
  if o.expires_at <= now() then
    -- 🔴 여기서 오류를 내면 위 두 줄이 함께 되돌려진다(만료 처리가 스스로 지워진다 — 리뷰 15번). 오류 대신 -1 을 돌려준다(앱이 '기한이 지났다'고 말한다).
    update public.team_offers set status = 'expired' where id = o.id;
    perform public.ticket_settle(o.hold_id, 'returned');
    return -1;
  end if;
  if not coalesce(p_accept, false) then
    update public.team_offers set status = 'declined' where id = o.id;
    perform public.ticket_settle(o.hold_id, 'returned');
    return null;
  end if;
  if p.status <> 'open' or p.joined >= p.need then raise exception 'post_closed'; end if;
  newbie := case when o.kind = 'apply' then o.from_user else o.to_user end;
  update public.team_offers set status = 'accepted' where id = o.id;
  perform public.ticket_settle(o.hold_id, 'consumed');
  rid := public.room_open('team', p.id, p.title);
  perform public.room_add(rid, p.author, null);
  perform public.room_add(rid, newbie, null);
  update public.team_posts set joined = joined + 1,
    status = case when joined + 1 >= need then 'closed' else status end where id = p.id;
  return rid;
end;
$$;

-- 거두기 — 보낸 사람이 기다리는 동안
create or replace function public.team_offer_cancel(p_offer bigint) returns void
  language plpgsql security definer set search_path = public as $$
declare uid uuid := public.social_uid(); o public.team_offers;
begin
  select * into o from public.team_offers where id = p_offer and from_user = uid and status = 'waiting' for update;
  if not found then raise exception 'not_found'; end if;
  update public.team_offers set status = 'cancelled' where id = o.id;
  perform public.ticket_settle(o.hold_id, 'returned');
end;
$$;

create or replace function public.team_forget(p_uid uuid) returns void
  language plpgsql security definer set search_path = public as $$
declare o record;
begin
  for o in select id, hold_id from public.team_offers where status = 'waiting' and p_uid in (from_user, to_user) loop
    update public.team_offers set status = 'cancelled' where id = o.id;
    perform public.ticket_settle(o.hold_id, 'returned');
  end loop;
  delete from public.team_offers where from_user = p_uid or to_user = p_uid;
  delete from public.team_cards where user_id = p_uid;
  delete from public.team_posts where author = p_uid;
end;
$$;
insert into public.social_forget_hooks (fn) values ('public.team_forget'::regproc) on conflict do nothing;

-- ------------------------------------------------------------
-- 서버만 — 만료 정리(무응답 72시간 → 맡긴 값 반환 · 기한 지난 글 마감)
-- ------------------------------------------------------------
create or replace function public.team_run_expiry() returns integer
  language plpgsql security definer set search_path = public as $$
declare o record; n integer := 0;
begin
  perform public.social_service_only();
  for o in select id, hold_id from public.team_offers where status = 'waiting' and expires_at <= now() for update loop
    update public.team_offers set status = 'expired' where id = o.id;
    perform public.ticket_settle(o.hold_id, 'returned');
    n := n + 1;
  end loop;
  update public.team_posts set status = 'closed' where status = 'open' and expires_at <= now();
  return n;
end;
$$;

-- ------------------------------------------------------------
-- 창
-- ------------------------------------------------------------
-- 🔴 0014(커뮤니티 재설계 R10)가 이 창의 끝에 칸을 더한다(mode · area · seats · author_wins · reply_hours · apply_n · seen_n) — 이 파일을 그 뒤에 다시 넣어도 되게
--    먼저 지우고 만든다(아래 team_offers_v 와 같은 수법 · 검사 verify-social-sql.mjs [0] 두 바퀴). 이 줄을 빼지 말 것.
drop view if exists public.team_posts_v;
create or replace view public.team_posts_v with (security_barrier = true) as
  select p.id, p.nickname, p.school, p.activity_id, p.activity_title, p.title, p.body, p.roles, p.need, p.joined,
    p.same_school, p.price, p.status, p.created_at, p.expires_at, (p.author = auth.uid()) as mine,
    (select o.status from public.team_offers o
       where o.post_id = p.id and auth.uid() in (o.from_user, o.to_user) and p.author <> auth.uid()
       order by o.id desc limit 1) as my_offer,
    (select r.id from public.rooms r where r.kind = 'team' and r.ref_id = p.id and public.in_room(r.id)) as room_id,
    (select count(*) from public.team_offers o where o.post_id = p.id and o.to_user = auth.uid() and o.status = 'waiting' and p.author = auth.uid()) as waiting
  from public.team_posts p
  where auth.uid() is not null and public.team_post_visible(p);

-- 공고마다 열린 모집 글이 몇 건인가 — 공고 카드에 「팀원 모집 n」
create or replace view public.team_post_counts_v with (security_barrier = true) as
  select p.activity_id, count(*) as posts
  from public.team_posts p
  where auth.uid() is not null and p.activity_id is not null and p.status = 'open' and p.expires_at > now()
    and (not p.same_school or p.school = public.my_school())
    and not exists (select 1 from public.member_blocks x where x.via_anon = false and ((x.blocker = auth.uid() and x.blocked = p.author) or (x.blocker = p.author and x.blocked = auth.uid())))
  group by p.activity_id;

-- 🔴 0014(커뮤니티 재설계 R10)가 이 창의 끝에 칸을 더한다(activity_ids · reply_hours) — 위와 같은 까닭으로 먼저 지우고 만든다
drop view if exists public.team_cards_v;
create or replace view public.team_cards_v with (security_barrier = true) as
  select c.id, m.nickname, m.school, m.dept, c.roles, c.skills, c.intro, c.open, c.price, c.updated_at, (c.user_id = auth.uid()) as mine,
    (select count(*) from public.member_badges b where b.user_id = c.user_id and b.kind = 'win') as wins,
    (select coalesce(array_agg(t.title), '{}') from (
       select b.title from public.member_badges b where b.user_id = c.user_id and b.kind = 'win' and b.title is not null
       order by b.id desc limit 3) t) as win_titles
  from public.team_cards c join public.members m on m.user_id = c.user_id
  where c.user_id = auth.uid()
     or (c.open and public.i_am_member() and not exists (select 1 from public.member_blocks x where x.via_anon = false and ((x.blocker = auth.uid() and x.blocked = c.user_id) or (x.blocker = c.user_id and x.blocked = auth.uid())))
         and m.nickname is not null and m.verify_until >= current_date
         and (m.status = 'ok' or (m.suspended_until is not null and m.suspended_until < now())));

-- 내가 보냈거나 받은 지원·제안 ③
-- 🔴 0014(커뮤니티 재설계 R5)가 이 창의 끝에 칸을 더한다(role · ended_by · reason · answered_at). 이 파일을 그 뒤에 다시 넣으면
--    칸이 적은 create or replace 가 막힌다(Postgres 는 창의 칸을 줄이지 못한다) — 그래서 먼저 지우고 만든다(0011 「5. 창」 머리와 같은 수법).
--    권한은 이 파일 끝에서 다시 주고, 0014 를 다시 넣으면 칸이 돌아온다(검사 verify-social-sql.mjs [0] 이 두 바퀴 넣는다).
drop view if exists public.team_offers_v;
create or replace view public.team_offers_v with (security_barrier = true) as
  select o.id, o.kind, o.post_id, p.title as post_title, p.activity_title, o.message, o.status, o.created_at, o.expires_at,
    (o.to_user = auth.uid()) as incoming,
    -- 내가 보낸 것에만: 무엇을 맡겼나(토큰 몇 개 · 또는 이번 주 무료 한 번). 받은 쪽에는 상대의 지갑 사정을 알리지 않는다.
    case when o.from_user = auth.uid() then (select h.d_paid + h.d_free from public.ticket_holds h where h.id = o.hold_id) end as held_tokens,
    case when o.from_user = auth.uid() then (select h.free_week is not null from public.ticket_holds h where h.id = o.hold_id) end as held_free,
    om.nickname as other_nickname, om.school as other_school, om.dept as other_dept,
    oc.roles as other_roles, oc.skills as other_skills, oc.intro as other_intro,
    (select count(*) from public.member_badges b where b.user_id = om.user_id and b.kind = 'win') as other_wins
  from public.team_offers o
  join public.team_posts p on p.id = o.post_id
  join public.members om on om.user_id = case when o.to_user = auth.uid() then o.from_user else o.to_user end
  left join public.team_cards oc on oc.user_id = om.user_id
  where auth.uid() in (o.from_user, o.to_user);

-- ------------------------------------------------------------
-- 권한
-- ------------------------------------------------------------
alter table public.team_posts enable row level security;
alter table public.team_cards enable row level security;
alter table public.team_offers enable row level security;

revoke all on table public.team_posts, public.team_cards, public.team_offers,
  public.team_posts_v, public.team_post_counts_v, public.team_cards_v, public.team_offers_v
  from public, anon, authenticated;
grant select on table public.team_posts_v, public.team_post_counts_v, public.team_cards_v, public.team_offers_v to authenticated;

do $$
declare
  client_fns text[] := array['team_post_create', 'team_post_close', 'team_card_save', 'team_apply', 'team_scout',
    'team_offer_answer', 'team_offer_cancel'];
  -- 창이 부른다 — 내가 그 모집 글을 볼 수 있는가(참/거짓)
  view_fns text[] := array['team_post_visible'];
  server_fns text[] := array['team_roles_ok', 'team_forget', 'team_run_expiry'];
  f record;
begin
  for f in select p.oid::regprocedure as sig, p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and p.proname = any (client_fns || view_fns || server_fns) loop
    execute format('revoke all on function %s from public, anon, authenticated', f.sig);
    execute format('grant execute on function %s to service_role', f.sig);
    if f.proname = any (client_fns || view_fns) then execute format('grant execute on function %s to authenticated', f.sig); end if;
  end loop;
end $$;
