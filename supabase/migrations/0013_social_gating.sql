-- ============================================================
-- 한대장 — 커뮤니티 ⑤ 과팅 · 학팅 (2026-11-28 개발자 지시 · 2026-09-21 과팅 탭 설계를 잇는다)
-- ------------------------------------------------------------
-- 0009 · 0010 을 먼저 넣는다. 접근 규칙은 0009 머리말 그대로.
--
-- 과팅 = 학과 단위 미팅 · 학팅 = 학교 대 학교 미팅. 한 글이 **n:n 자리**를 가진다(3:3 이면 양쪽 세 자리씩).
--   · 글을 여는 사람(주선자)은 **여는 값**을 맡긴다 — 이 값만 서버가 정한다(ticket_kinds 'gating_open' 의 default_price).
--   · 같은 팀 친구는 닉네임으로 **초대**한다(받은 사람이 자기 계정으로 수락 — 남의 정보를 대신 적지 않는다).
--   · 모르는 사람은 **그 글의 참가 값**을 맡기고 자리를 신청한다 — 상대 팀 자리, 또는 (글이 열어 두었으면) 같은 팀 자리.
--     🔴 참가 값은 **주선자가 정한다**(gating_posts.price · 0 ~ 'price.max' · 2026-12-04 개발자 지시 「티켓 가격은 올리는 사람이 정하는 걸로」).
--     주선자가 받아 줘야 앉는다. 🔴 이것이 팀 빌딩과 같은 「영입 · 합류 + 티켓」 흐름이다(개발자 지시).
--   · 양쪽 자리가 다 차면 **성사** — 단체 대화방이 열리고 맡긴 값이 쓰인다(사라진다 — 주선자에게 가지 않는다). 성사 전에 닫히거나 기한이 지나면 전부 돌아온다.
-- 자동 매칭(매주 화·금 밤 9시 · 2026-09-21 결정)은 그대로 — 팀 대표끼리 1:1 방이 열린다.
--
-- 문턱: 학교 확인 + **휴대폰 본인확인으로 성인 확인** + 과팅 프로필(성별). 셋 다 서버가 확인한 값이다.
--
-- 🔴 되돌리지 말 것
--   ① 성별·학교·학과는 서버가 프로필·회원 행에서 적는다. 성별은 한 번 정하면 못 바꾼다(반대편 자리에 앉으려는 속임).
--   ② 사진은 운영자가 **확인한 뒤에만** 남에게 보인다(photo_status = 'approved').
--      소개·사진은 값을 낸 사람(profile.peek) · 같은 글에 함께 앉은 사람 · 본인에게만 나간다 — 창과 Storage 정책이 같은 함수를 쓴다.
--   ③ 2026-09-21 결정 그대로: 자동 매칭은 남↔여만 · 같은 학교 같은 학과끼리는 맺지 않는다 · 30일 안에 같은 사람과 다시 맺지 않는다.
--   ④ 글에는 연락처·링크를 못 적는다(DB 가 막는다) — 오픈채팅 링크로 즉석 만남을 끄는 것이 알려진 위험이다.
-- ============================================================

create table if not exists public.gating_profiles (
  user_id       uuid primary key references auth.users on delete cascade,
  photo_id      bigint generated always as identity unique,   -- 신고가 사진을 가리킬 때 쓰는 번호(계정 번호 대신)
  gender        text not null check (gender in ('남', '여')),
  class_year    smallint check (class_year is null or class_year between 10 and 40),   -- 학번 두 자리(예: 24)
  intro         text check (intro is null or char_length(intro) <= 200),
  tags          text[] not null default '{}',
  photo_path    text,
  photo_status  text not null default 'none' check (photo_status in ('none', 'pending', 'approved', 'rejected')),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

-- 성별 고정 — **사람**(본인확인 값의 해시)에 묶는다. 과팅 프로필이나 회원 행에 두면 탈퇴하고 다시 들어와 반대편 성별을 고를 수 있었다(리뷰 2번 · 재현).
-- 탈퇴해도 남는다(해시와 성별뿐 — 약관에 적는다 · docs/designs/social.md 8절).
create table if not exists public.gating_gender_locks (
  idv_hash    text primary key,
  gender      text not null check (gender in ('남', '여')),
  created_at  timestamptz not null default now()
);

create table if not exists public.gating_posts (
  id            bigint generated always as identity primary key,
  author        uuid not null references auth.users on delete cascade,
  nickname      text not null,
  school        text not null,
  dept          text,
  gender        text not null,                    -- 주선자 쪽 성별 ①
  mode          text not null check (mode in ('gwating', 'hakting')),
  size          smallint not null check (size between 2 and 6),   -- 한쪽 인원 (3:3 이면 3)
  open_mates    boolean not null default false,   -- 같은 팀 자리도 모르는 사람에게 연다
  when_pref     text not null default 'any' check (when_pref in ('weekday_eve', 'weekend_day', 'weekend_eve', 'any')),
  area          text check (area is null or char_length(area) <= 20),
  body          text not null check (char_length(body) between 1 and 300),
  price         integer not null default 0 check (price >= 0),   -- 이 글에 참가 신청하는 값(토큰) — 주선자가 정한다
  status        text not null default 'open' check (status in ('open', 'matched', 'closed', 'hidden')),
  report_count  integer not null default 0,
  hold_id       bigint references public.ticket_holds,
  created_at    timestamptz not null default now(),
  expires_at    timestamptz not null default now() + interval '14 days'
);
create index if not exists gating_posts_open on public.gating_posts (status, created_at desc);

create table if not exists public.gating_seats (
  id          bigint generated always as identity primary key,
  post_id     bigint not null references public.gating_posts on delete cascade,
  side        text not null check (side in ('host', 'guest')),
  user_id     uuid not null references auth.users on delete cascade,
  status      text not null check (status in ('invited', 'applied', 'joined', 'declined', 'left')),
  invited_by  uuid references auth.users on delete set null,
  hold_id     bigint references public.ticket_holds,
  created_at  timestamptz not null default now(),
  unique (post_id, user_id)
);
create index if not exists gating_seats_user on public.gating_seats (user_id, status);

-- 자동 매칭 요청 · 짝 (2026-09-21 설계 그대로)
create table if not exists public.gating_requests (
  id           bigint generated always as identity primary key,
  user_id      uuid not null references auth.users on delete cascade,
  school       text not null,
  dept         text,
  gender       text not null,
  headcount    smallint not null check (headcount between 2 and 6),
  want_school  text not null default 'any' check (want_school in ('same', 'any')),
  when_pref    text not null default 'any' check (when_pref in ('weekday_eve', 'weekend_day', 'weekend_eve', 'any')),
  status       text not null default 'waiting' check (status in ('waiting', 'matched', 'cancelled', 'expired')),
  created_at   timestamptz not null default now(),
  expires_at   timestamptz not null default now() + interval '7 days'
);
create index if not exists gating_requests_waiting on public.gating_requests (status, created_at);
create table if not exists public.gating_matches (
  id          bigint generated always as identity primary key,
  req_a       bigint not null references public.gating_requests on delete cascade,
  req_b       bigint not null references public.gating_requests on delete cascade,
  user_a      uuid not null references auth.users on delete cascade,   -- ③ 30일 재매칭 금지용
  user_b      uuid not null references auth.users on delete cascade,
  room_id     bigint not null references public.rooms on delete cascade,
  created_at  timestamptz not null default now(),
  unique (req_a, req_b)
);

-- ------------------------------------------------------------
-- 도우미
-- ------------------------------------------------------------
-- 과팅을 쓸 자격 — 학교 확인 · 성인 확인 · 과팅 프로필. 없으면 까닭을 말하고 멈춘다.
create or replace function public.gating_need() returns public.gating_profiles
  language plpgsql stable security definer set search_path = public as $$
declare m public.members := public.member_need(); g public.gating_profiles;
begin
  if m.adult_at is null then raise exception 'need_adult'; end if;
  select * into g from public.gating_profiles where user_id = m.user_id;
  if not found then raise exception 'need_gating_profile'; end if;
  return g;
end;
$$;

create or replace function public.gating_ready(p_uid uuid) returns boolean
  language sql stable security definer set search_path = public as $$
  select public.is_member(p_uid)
     and exists (select 1 from public.members m where m.user_id = p_uid and m.adult_at is not null)
     and exists (select 1 from public.gating_profiles g where g.user_id = p_uid)
$$;

create or replace function public.i_am_gating_ready() returns boolean
  language sql stable security definer set search_path = public as $$
  select public.gating_ready(auth.uid())
$$;

create or replace function public.gating_joined(p_post bigint, p_side text) returns integer
  language sql stable security definer set search_path = public as $$
  select count(*)::integer from public.gating_seats where post_id = p_post and side = p_side and status = 'joined'
$$;

-- 그 사람의 소개·사진을 내가 볼 수 있는가 ② — 창과 Storage 정책이 같이 쓴다
create or replace function public.gating_can_open(p_owner uuid) returns boolean
  language sql stable security definer set search_path = public as $$
  select p_owner = auth.uid()
      or (public.gating_ready(auth.uid()) and not public.is_blocked_pair(auth.uid(), p_owner) and (
           exists (select 1 from public.unlocks u join public.gating_profiles g on g.photo_id::text = u.ref
                   where u.user_id = auth.uid() and u.key = 'profile.peek' and g.user_id = p_owner)
        -- 🔴 **성사된** 글에 함께 앉은 사이만 그냥 본다. 성사 전까지 열면 주선자가 신청을 받아 소개·사진을 보고 글을 닫아(티켓은 전부 돌아온다)
        --    값을 내지 않고 몇 번이고 볼 수 있었다(리뷰 9번 · 재현).
        or exists (select 1 from public.gating_seats a join public.gating_seats b on b.post_id = a.post_id
                   join public.gating_posts gp on gp.id = a.post_id
                   where a.user_id = auth.uid() and b.user_id = p_owner and a.status = 'joined' and b.status = 'joined' and gp.status = 'matched')
        or exists (select 1 from public.gating_matches x
                   where (x.user_a = auth.uid() and x.user_b = p_owner) or (x.user_b = auth.uid() and x.user_a = p_owner))))
$$;

create or replace function public.gating_photo_visible(p_name text) returns boolean
  language plpgsql stable security definer set search_path = public as $$
declare owner uuid;
begin
  begin owner := ((storage.foldername(p_name))[2])::uuid; exception when others then return false; end;
  if owner = auth.uid() then return true; end if;
  return public.gating_can_open(owner)
     and exists (select 1 from public.gating_profiles g where g.user_id = owner and g.photo_status = 'approved' and g.photo_path = p_name);
end;
$$;

-- 성사 — 양쪽이 다 찼으면 방을 열고 맡긴 티켓을 쓴다. 아직이면 아무것도 안 한다.
create or replace function public.gating_try_match(p_post bigint) returns bigint
  language plpgsql security definer set search_path = public as $$
declare p public.gating_posts; s record; rid bigint;
begin
  select * into p from public.gating_posts where id = p_post for update;
  if p.status <> 'open' then return null; end if;
  if public.gating_joined(p_post, 'host') < p.size or public.gating_joined(p_post, 'guest') < p.size then return null; end if;
  update public.gating_posts set status = 'matched' where id = p_post;
  perform public.ticket_settle(p.hold_id, 'consumed');
  rid := public.room_open('gating', p_post, p.size || ':' || p.size || ' ' || case when p.mode = 'hakting' then '학팅' else '과팅' end);
  for s in select * from public.gating_seats where post_id = p_post order by id loop
    if s.status = 'joined' then
      perform public.ticket_settle(s.hold_id, 'consumed');
      perform public.room_add(rid, s.user_id, s.side);
    elsif s.status in ('applied', 'invited') then
      update public.gating_seats set status = 'declined' where id = s.id;
      perform public.ticket_settle(s.hold_id, 'returned');
    end if;
  end loop;
  return rid;
end;
$$;

-- 글을 닫으며 맡긴 티켓을 전부 돌려준다(성사 전)
create or replace function public.gating_refund_post(p_post bigint, p_status text) returns void
  language plpgsql security definer set search_path = public as $$
declare p public.gating_posts; s record;
begin
  select * into p from public.gating_posts where id = p_post for update;
  -- 🔴 신고로 내려간 글(hidden)도 닫는다 — 'open' 만 보면 내려간 글에 맡긴 티켓이 영영 묶였다(닫기·자리 물리기·만료·탈퇴가 전부 건너뛰었다 — 리뷰 3번 · 재현)
  if not found or p.status not in ('open', 'hidden') then return; end if;
  update public.gating_posts set status = p_status where id = p_post;
  perform public.ticket_settle(p.hold_id, 'returned');
  for s in select id, hold_id from public.gating_seats where post_id = p_post and status in ('joined', 'applied', 'invited') loop
    perform public.ticket_settle(s.hold_id, 'returned');
    update public.gating_seats set status = 'left' where id = s.id;   -- 닫힌 글에 '앉아 있는' 자리가 남지 않게(리뷰 9번)
  end loop;
end;
$$;

-- ------------------------------------------------------------
-- 학생이 부르는 함수
-- ------------------------------------------------------------
create or replace function public.gating_me() returns json
  language plpgsql stable security definer set search_path = public as $$
declare uid uuid := public.social_uid(); g public.gating_profiles;
begin
  select * into g from public.gating_profiles where user_id = uid;
  if not found then return null; end if;
  return json_build_object('gender', g.gender, 'class_year', g.class_year, 'intro', g.intro, 'tags', g.tags,
    'photo_path', g.photo_path, 'photo_status', g.photo_status);
end;
$$;

-- 과팅 프로필 — 성인 확인을 마친 회원만 만든다. 성별은 처음 한 번만 ①. 사진을 바꾸면 다시 확인을 기다린다 ②.
create or replace function public.gating_profile_save(p_gender text, p_class_year integer, p_intro text, p_tags text[], p_photo_path text) returns void
  language plpgsql security definer set search_path = public as $$
declare m public.members := public.member_need(); g public.gating_profiles; v_intro text := nullif(btrim(coalesce(p_intro, '')), '');
begin
  if m.adult_at is null then raise exception 'need_adult'; end if;
  if p_photo_path is not null and p_photo_path not like 'gating/' || m.user_id::text || '/%' then raise exception 'bad_path'; end if;
  if coalesce(array_length(p_tags, 1), 0) > 5 or exists (select 1 from unnest(coalesce(p_tags, '{}')) t where char_length(t) not between 1 and 10) then
    raise exception 'bad_tags';
  end if;
  if public.social_has_contact(coalesce(v_intro, '') || ' ' || array_to_string(coalesce(p_tags, '{}'), ' '), true) then raise exception 'contact'; end if;
  select * into g from public.gating_profiles where user_id = m.user_id for update;
  if not found then
    if p_gender is null or p_gender not in ('남', '여') then raise exception 'bad_gender'; end if;
    -- 이 사람이 전에 정한 성별이 있으면 그것만 된다(위 gating_gender_locks)
    insert into public.gating_gender_locks (idv_hash, gender) values (m.idv_hash, p_gender) on conflict (idv_hash) do nothing;
    if (select gender from public.gating_gender_locks where idv_hash = m.idv_hash) <> p_gender then raise exception 'gender_fixed'; end if;
    insert into public.gating_profiles (user_id, gender, class_year, intro, tags, photo_path, photo_status)
      values (m.user_id, p_gender, p_class_year, v_intro, coalesce(p_tags, '{}'), p_photo_path,
              case when p_photo_path is null then 'none' else 'pending' end);
    return;
  end if;
  if p_gender is not null and p_gender <> g.gender then raise exception 'gender_fixed'; end if;
  update public.gating_profiles set class_year = p_class_year, intro = v_intro, tags = coalesce(p_tags, '{}'),
    photo_path = p_photo_path,
    photo_status = case when p_photo_path is null then 'none'
                        when p_photo_path is distinct from g.photo_path then 'pending' else g.photo_status end,
    updated_at = now()
    where user_id = m.user_id;
end;
$$;

-- 글 열기 — 여는 값(서버가 정한 것)을 맡긴다. 참가 값(p_price)은 주선자가 정한다. 주선자가 첫 자리에 앉는다.
create or replace function public.gating_post_create(p_mode text, p_size integer, p_open_mates boolean, p_when text, p_area text, p_body text, p_price integer) returns bigint
  language plpgsql security definer set search_path = public as $$
declare g public.gating_profiles := public.gating_need(); m public.members; pid bigint; hid bigint;
  v_body text := btrim(coalesce(p_body, '')); v_area text := nullif(btrim(coalesce(p_area, '')), '');
  v_price integer := public.ticket_price_ok(p_price);
begin
  select * into m from public.members where user_id = g.user_id;
  if public.social_has_contact(v_body || ' ' || coalesce(v_area, ''), true) then raise exception 'contact'; end if;   -- ④
  if exists (select 1 from public.gating_posts where author = g.user_id and status = 'open') then raise exception 'rate:gating_posts'; end if;
  insert into public.gating_posts (author, nickname, school, dept, gender, mode, size, open_mates, when_pref, area, body, price)
    values (g.user_id, m.nickname, m.school, m.dept, g.gender, p_mode, p_size, coalesce(p_open_mates, false),
            coalesce(p_when, 'any'), v_area, v_body, v_price)
    returning id into pid;
  hid := public.ticket_hold(g.user_id, 'gating_open', public.ticket_default_price('gating_open'), 'gating_post', pid);
  update public.gating_posts set hold_id = hid where id = pid;
  insert into public.gating_seats (post_id, side, user_id, status) values (pid, 'host', g.user_id, 'joined');
  return pid;
end;
$$;

create or replace function public.gating_post_close(p_id bigint) returns void
  language plpgsql security definer set search_path = public as $$
declare uid uuid := public.social_uid();
begin
  if not exists (select 1 from public.gating_posts where id = p_id and author = uid and status in ('open', 'hidden')) then raise exception 'not_found'; end if;
  perform public.gating_refund_post(p_id, 'closed');
end;
$$;

-- 앉을 수 있는 사람인가 — 초대·신청·수락이 같이 쓴다. 어긋나면 까닭을 말하고 멈춘다.
create or replace function public.gating_check_seat(p public.gating_posts, p_uid uuid, p_side text) returns void
  language plpgsql stable security definer set search_path = public as $$
declare m public.members; g public.gating_profiles; first public.members;
begin
  if not public.gating_ready(p_uid) then raise exception 'not_ready'; end if;
  select * into m from public.members where user_id = p_uid;
  select * into g from public.gating_profiles where user_id = p_uid;
  if public.is_blocked_pair(p_uid, p.author) then raise exception 'blocked'; end if;
  if p_side = 'host' then
    if g.gender <> p.gender then raise exception 'side_gender'; end if;
    if m.school <> p.school then raise exception 'side_school'; end if;
  else
    if g.gender = p.gender then raise exception 'side_gender'; end if;
    -- 손님 팀은 서로 같은 학교여야 한다(먼저 앉은 사람 기준)
    select mm.* into first from public.gating_seats s join public.members mm on mm.user_id = s.user_id
      where s.post_id = p.id and s.side = 'guest' and s.status = 'joined' order by s.id limit 1;
    if found and first.school <> m.school then raise exception 'side_school'; end if;
    -- 학팅은 다른 학교끼리 · 과팅은 같은 학교 같은 학과만 아니면 된다
    if p.mode = 'hakting' and m.school = p.school then raise exception 'same_school'; end if;
    if p.mode = 'gwating' and m.school = p.school and coalesce(m.dept, '') = coalesce(p.dept, '') then raise exception 'same_dept'; end if;
  end if;
end;
$$;

-- 초대 — 그 글에 앉아 있는 사람이 자기 팀 자리에 친구를 닉네임으로 부른다(티켓 없음 · 받은 사람이 수락).
create or replace function public.gating_invite(p_post bigint, p_nickname text) returns bigint
  language plpgsql security definer set search_path = public as $$
declare g public.gating_profiles := public.gating_need(); p public.gating_posts; me public.gating_seats; who uuid; sid bigint;
begin
  select * into p from public.gating_posts where id = p_post and status = 'open' for update;
  if not found then raise exception 'post_closed'; end if;
  select * into me from public.gating_seats where post_id = p_post and user_id = g.user_id and status = 'joined';
  if not found then raise exception 'not_member'; end if;
  select user_id into who from public.members where lower(nickname) = lower(btrim(coalesce(p_nickname, '')));
  if who = g.user_id then raise exception 'own_target'; end if;
  -- 🔴 부를 수 없는 까닭을 가려 말하지 않는다 — 가려 말하면 커뮤니티에서 본 닉네임을 넣어 그 사람이 과팅을 쓰는지·성별·학교를 알아낼 수 있었다(리뷰 11번 · 재현)
  begin
    if who is null or public.is_blocked_pair(g.user_id, who) then raise exception 'x'; end if;
    perform public.gating_check_seat(p, who, me.side);
  exception when others then
    raise exception 'cannot_invite';
  end;
  if (select count(*) from public.gating_seats where post_id = p_post and side = me.side and status in ('joined', 'invited')) >= p.size then
    raise exception 'side_full';
  end if;
  insert into public.gating_seats (post_id, side, user_id, status, invited_by) values (p_post, me.side, who, 'invited', g.user_id)
    on conflict (post_id, user_id) do update set side = excluded.side, status = 'invited', invited_by = excluded.invited_by
      where public.gating_seats.status in ('declined', 'left')
    returning id into sid;
  if sid is null then raise exception 'seat_exists'; end if;
  return sid;
end;
$$;

create or replace function public.gating_invite_answer(p_seat bigint, p_accept boolean) returns bigint
  language plpgsql security definer set search_path = public as $$
declare g public.gating_profiles := public.gating_need(); s public.gating_seats; p public.gating_posts; pid bigint;
begin
  -- 🔴 잠그는 차례는 늘 **글 → 자리**다(자리를 바꾸는 함수 전부 — 차례가 엇갈리면 성사와 자리 물리기가 서로를 기다린다 · 리뷰 10번)
  select post_id into pid from public.gating_seats where id = p_seat and user_id = g.user_id;
  if pid is null then raise exception 'not_found'; end if;
  select * into p from public.gating_posts where id = pid for update;
  select * into s from public.gating_seats where id = p_seat and user_id = g.user_id and status = 'invited' for update;
  if not found then raise exception 'not_found'; end if;
  if not coalesce(p_accept, false) then
    update public.gating_seats set status = 'declined' where id = s.id;
    return null;
  end if;
  if p.status <> 'open' then raise exception 'post_closed'; end if;
  perform public.gating_check_seat(p, g.user_id, s.side);
  if public.gating_joined(p.id, s.side) >= p.size then raise exception 'side_full'; end if;
  update public.gating_seats set status = 'joined' where id = s.id;
  return public.gating_try_match(p.id);
end;
$$;

-- 자리 신청 — 그 글의 참가 값(주선자가 정한 것)을 맡긴다. 주선자가 받아 줘야 앉는다.
create or replace function public.gating_apply(p_post bigint, p_side text) returns bigint
  language plpgsql security definer set search_path = public as $$
declare g public.gating_profiles := public.gating_need(); p public.gating_posts; sid bigint; hid bigint;
begin
  if p_side not in ('host', 'guest') then raise exception 'bad_side'; end if;
  select * into p from public.gating_posts where id = p_post and status = 'open' and expires_at > now() for update;
  if not found then raise exception 'post_closed'; end if;
  if p.author = g.user_id then raise exception 'own_target'; end if;
  if p_side = 'host' and not p.open_mates then raise exception 'mates_closed'; end if;
  perform public.gating_check_seat(p, g.user_id, p_side);
  if public.gating_joined(p_post, p_side) >= p.size then raise exception 'side_full'; end if;
  if exists (select 1 from public.gating_seats where post_id = p_post and user_id = g.user_id and status in ('joined', 'applied', 'invited')) then
    raise exception 'seat_exists';
  end if;
  hid := public.ticket_hold(g.user_id, 'gating_join', p.price, 'gating_post', p_post);
  insert into public.gating_seats (post_id, side, user_id, status, hold_id) values (p_post, p_side, g.user_id, 'applied', hid)
    on conflict (post_id, user_id) do update set side = excluded.side, status = 'applied', hold_id = excluded.hold_id, invited_by = null
    returning id into sid;
  return sid;
end;
$$;

-- 신청에 답하기 — 주선자만. 받아 주면 앉고, 양쪽이 다 차면 성사된다(방 번호를 돌려준다).
create or replace function public.gating_seat_answer(p_seat bigint, p_accept boolean) returns bigint
  language plpgsql security definer set search_path = public as $$
declare uid uuid := public.social_uid(); s public.gating_seats; p public.gating_posts; pid bigint;
begin
  select post_id into pid from public.gating_seats where id = p_seat;
  if pid is null then raise exception 'not_found'; end if;
  select * into p from public.gating_posts where id = pid for update;   -- 글 → 자리(위 gating_invite_answer 의 🔴)
  if p.author <> uid then raise exception 'not_author'; end if;
  select * into s from public.gating_seats where id = p_seat and status = 'applied' for update;
  if not found then raise exception 'not_found'; end if;
  if not coalesce(p_accept, false) then
    update public.gating_seats set status = 'declined' where id = s.id;
    perform public.ticket_settle(s.hold_id, 'returned');
    return null;
  end if;
  if p.status <> 'open' then raise exception 'post_closed'; end if;
  perform public.gating_check_seat(p, s.user_id, s.side);
  if public.gating_joined(p.id, s.side) >= p.size then raise exception 'side_full'; end if;
  update public.gating_seats set status = 'joined' where id = s.id;
  return public.gating_try_match(p.id);
end;
$$;

-- 자리에서 일어나기(성사 전) — 맡긴 티켓이 돌아온다. 주선자는 글 닫기를 쓴다.
create or replace function public.gating_seat_leave(p_seat bigint) returns void
  language plpgsql security definer set search_path = public as $$
declare uid uuid := public.social_uid(); s public.gating_seats; p public.gating_posts; pid bigint;
begin
  select post_id into pid from public.gating_seats where id = p_seat and user_id = uid;
  if pid is null then raise exception 'not_found'; end if;
  -- 🔴 글 줄을 먼저 잠근다 — 안 잠그면 주선자가 마지막 자리를 받는 순간(성사) 물린 자리가 '물렸는데 티켓은 쓰이고 방에는 들어간' 꼴이 됐다(리뷰 10번 · 재현)
  select * into p from public.gating_posts where id = pid for update;
  if p.author = uid then raise exception 'host_cannot_leave'; end if;
  if p.status not in ('open', 'hidden') then raise exception 'post_closed'; end if;   -- 내려간 글에서도 물릴 수 있다(티켓이 묶이지 않게 — 리뷰 3번)
  select * into s from public.gating_seats where id = p_seat and user_id = uid and status in ('joined', 'applied', 'invited') for update;
  if not found then raise exception 'not_found'; end if;
  update public.gating_seats set status = 'left' where id = s.id;
  perform public.ticket_settle(s.hold_id, 'returned');
end;
$$;

-- 프로필 더 보기 — 값을 내면 그 사람의 소개·사진이 보인다(한 사람에 한 번만 낸다)
create or replace function public.gating_peek(p_seat bigint) returns boolean
  language plpgsql security definer set search_path = public as $$
declare g public.gating_profiles := public.gating_need(); s public.gating_seats;
begin
  select * into s from public.gating_seats where id = p_seat and status in ('joined', 'applied');
  if not found then raise exception 'not_found'; end if;
  if s.user_id = g.user_id or public.gating_can_open(s.user_id) then return false; end if;
  if public.is_blocked_pair(g.user_id, s.user_id) then raise exception 'blocked'; end if;
  -- 값 낸 기록(unlocks.ref)은 학생이 읽는다 — 상대의 계정 번호 대신 프로필 번호를 적는다(리뷰 14번)
  return public.unlock_pay(g.user_id, 'profile.peek', (select photo_id::text from public.gating_profiles where user_id = s.user_id));
end;
$$;

-- 자동 매칭 요청 — 기다리는 요청은 하나. 이레 안에 또 내면 토큰을 쓴다(match.extra).
create or replace function public.gating_request_create(p_headcount integer, p_want_school text, p_when text) returns bigint
  language plpgsql security definer set search_path = public as $$
declare g public.gating_profiles := public.gating_need(); m public.members; rid bigint;
begin
  select * into m from public.members where user_id = g.user_id;
  if exists (select 1 from public.gating_requests where user_id = g.user_id and status = 'waiting') then raise exception 'rate:requests'; end if;
  if exists (select 1 from public.gating_requests where user_id = g.user_id and created_at > now() - interval '7 days') then
    perform public.wallet_spend(g.user_id, public.token_price('match.extra'), 'match.extra', null, null);
  end if;
  insert into public.gating_requests (user_id, school, dept, gender, headcount, want_school, when_pref)
    values (g.user_id, m.school, m.dept, g.gender, p_headcount, coalesce(p_want_school, 'any'), coalesce(p_when, 'any'))
    returning id into rid;
  return rid;
end;
$$;

create or replace function public.gating_request_cancel(p_id bigint) returns void
  language plpgsql security definer set search_path = public as $$
begin
  update public.gating_requests set status = 'cancelled' where id = p_id and user_id = public.social_uid() and status = 'waiting';
  if not found then raise exception 'not_found'; end if;
end;
$$;

create or replace function public.gating_forget(p_uid uuid) returns void
  language plpgsql security definer set search_path = public as $$
declare r record;
begin
  for r in select id from public.gating_posts where author = p_uid and status in ('open', 'hidden') loop
    perform public.gating_refund_post(r.id, 'closed');
  end loop;
  for r in select id, hold_id from public.gating_seats where user_id = p_uid and status in ('joined', 'applied', 'invited') loop
    perform public.ticket_settle(r.hold_id, 'returned');
  end loop;
  delete from public.gating_seats where user_id = p_uid;
  delete from public.gating_matches where user_a = p_uid or user_b = p_uid;
  delete from public.gating_requests where user_id = p_uid;
  delete from public.gating_posts where author = p_uid;
  delete from public.gating_profiles where user_id = p_uid;
end;
$$;
insert into public.social_forget_hooks (fn) values ('public.gating_forget'::regproc) on conflict do nothing;

-- ------------------------------------------------------------
-- 서버만
-- ------------------------------------------------------------
-- 사진 확인 — 운영자. 거절하면 사진 주소를 돌려준다(워커가 Storage 에서 지운다).
create or replace function public.gating_photo_review(p_photo bigint, p_ok boolean) returns text
  language plpgsql security definer set search_path = public as $$
declare g public.gating_profiles;
begin
  perform public.social_service_only();
  select * into g from public.gating_profiles where photo_id = p_photo for update;
  if not found or g.photo_path is null then raise exception 'not_found'; end if;
  if p_ok then
    update public.gating_profiles set photo_status = 'approved' where user_id = g.user_id;
    return null;
  end if;
  update public.gating_profiles set photo_status = 'rejected', photo_path = null where user_id = g.user_id;
  return g.photo_path;
end;
$$;

-- 자동 매칭 확정 — 워커가 고른 짝을 한 번에 굳힌다
create or replace function public.gating_commit_match(a bigint, b bigint) returns bigint
  language plpgsql security definer set search_path = public as $$
declare ra public.gating_requests; rb public.gating_requests; rid bigint;
begin
  perform public.social_service_only();
  select * into ra from public.gating_requests where id = a for update;
  select * into rb from public.gating_requests where id = b for update;
  if ra.status <> 'waiting' or rb.status <> 'waiting' then raise exception 'already_matched'; end if;
  if ra.user_id = rb.user_id then raise exception 'same_user'; end if;
  insert into public.rooms (kind, title) values ('gating_match', ra.headcount || ':' || rb.headcount || ' 매칭') returning id into rid;
  perform public.room_add(rid, ra.user_id, 'host');
  perform public.room_add(rid, rb.user_id, 'guest');
  insert into public.gating_matches (req_a, req_b, user_a, user_b, room_id) values (a, b, ra.user_id, rb.user_id, rid);
  update public.gating_requests set status = 'matched' where id in (a, b);
  return rid;
end;
$$;

-- 만료 정리 — 기한 지난 글(티켓 반환) · 요청 · 30일 말 없는 방 · 하루 지난 인증 번호
create or replace function public.gating_run_expiry() returns void
  language plpgsql security definer set search_path = public as $$
declare r record;
begin
  perform public.social_service_only();
  for r in select id from public.gating_posts where status in ('open', 'hidden') and expires_at <= now() loop
    perform public.gating_refund_post(r.id, 'closed');
  end loop;
  update public.gating_requests set status = 'expired' where status = 'waiting' and expires_at <= now();
  update public.rooms set closed_at = now()
    where closed_at is null and created_at < now() - interval '30 days'
      and not exists (select 1 from public.room_messages m where m.room_id = rooms.id and m.created_at > now() - interval '30 days');
  delete from public.school_verifications where sent_at < now() - interval '1 day';
end;
$$;

-- ------------------------------------------------------------
-- 창
-- ------------------------------------------------------------
-- 🔴 (2026-12-23 · 커뮤니티 재설계 R7) 0014 가 이 창 끝에 칸(my_invited)을 더한다 — 이 파일을 0014 뒤에 다시 넣어도 넘어지지 않게 지우고 다시 만든다
--    (create or replace view 는 칸을 줄이지 못한다 · 0011 cm_boards_v·cm_posts_v · 0012 team_offers_v · 0009 room_members_v 와 같은 꼴 · 검사 verify-social-sql [0] 두 바퀴). 이 줄을 빼지 말 것.
drop view if exists public.gating_posts_v;
create or replace view public.gating_posts_v with (security_barrier = true) as
  select p.id, p.nickname, p.school, p.dept, p.gender, p.mode, p.size, p.open_mates, p.when_pref, p.area, p.body, p.price,
    p.status, p.created_at, p.expires_at, (p.author = auth.uid()) as mine,
    (select count(*)::integer from public.gating_seats s where s.post_id = p.id and s.side = 'host' and s.status = 'joined') as host_joined,
    (select count(*)::integer from public.gating_seats s where s.post_id = p.id and s.side = 'guest' and s.status = 'joined') as guest_joined,
    (select s.status from public.gating_seats s where s.post_id = p.id and s.user_id = auth.uid()) as my_status,
    (select s.side from public.gating_seats s where s.post_id = p.id and s.user_id = auth.uid()) as my_side,
    (select s.id from public.gating_seats s where s.post_id = p.id and s.user_id = auth.uid()) as my_seat,
    (select r.id from public.rooms r where r.kind = 'gating' and r.ref_id = p.id and public.in_room(r.id)) as room_id,
    (select count(*) from public.gating_seats s where s.post_id = p.id and s.status = 'applied' and p.author = auth.uid()) as waiting
  from public.gating_posts p
  where public.i_am_gating_ready()
    and ((p.status = 'open' and p.expires_at > now() and not exists (select 1 from public.member_blocks x where x.via_anon = false and ((x.blocker = auth.uid() and x.blocked = p.author) or (x.blocker = p.author and x.blocked = auth.uid()))))
         or exists (select 1 from public.gating_seats s where s.post_id = p.id and s.user_id = auth.uid() and s.status in ('joined', 'applied', 'invited')));

-- 자리 — 앉은 사람은 그 글을 보는 모두에게 · 신청은 주선자와 본인에게만 · 초대는 부른 사람과 본인에게만.
-- 소개·태그·사진은 ② 의 조건을 채울 때만 나간다.
-- 🔴 0014(커뮤니티 재설계 R10)가 이 창의 끝에 칸(expires_at)을 더하고 피하기 조건을 넣는다 — 이 파일을 그 뒤에 다시 넣어도 되게 먼저 지우고 만든다(위 gating_posts_v 와 같은 수법)
drop view if exists public.gating_seats_v;
create or replace view public.gating_seats_v with (security_barrier = true) as
  select s.id, s.post_id, s.side, s.status, m.nickname, m.school, m.dept, g.class_year, (s.user_id = auth.uid()) as mine,
    public.gating_can_open(s.user_id) as opened,
    case when public.gating_can_open(s.user_id) then g.intro end as intro,
    case when public.gating_can_open(s.user_id) then g.tags end as tags,
    case when public.gating_can_open(s.user_id) and (g.photo_status = 'approved' or s.user_id = auth.uid()) then g.photo_path end as photo_path,
    (g.photo_status = 'approved') as has_photo, g.photo_id
  from public.gating_seats s
  join public.gating_posts p on p.id = s.post_id
  join public.members m on m.user_id = s.user_id
  join public.gating_profiles g on g.user_id = s.user_id
  where public.i_am_gating_ready()
    and not exists (select 1 from public.member_blocks x where x.via_anon = false and ((x.blocker = auth.uid() and x.blocked = s.user_id) or (x.blocker = s.user_id and x.blocked = auth.uid())))
    and (s.user_id = auth.uid()
      or (s.status = 'joined' and (p.status = 'open' or exists (
            select 1 from public.gating_seats me where me.post_id = p.id and me.user_id = auth.uid() and me.status = 'joined')))
      or (s.status = 'applied' and p.author = auth.uid())
      or (s.status = 'invited' and s.invited_by = auth.uid()));

-- 🔴 0014(커뮤니티 재설계 R10)가 이 창의 끝에 칸(matched_at)을 더한다 — 위와 같은 까닭으로 먼저 지우고 만든다
drop view if exists public.gating_requests_v;
create or replace view public.gating_requests_v with (security_barrier = true) as
  select r.id, r.headcount, r.want_school, r.when_pref, r.status, r.created_at, r.expires_at,
    (select x.room_id from public.gating_matches x where x.req_a = r.id or x.req_b = r.id limit 1) as room_id
  from public.gating_requests r where r.user_id = auth.uid();

-- 남의 과팅 사진 읽기 ② (자기 사진은 0009 의 「자기 파일 읽기」 정책)
drop policy if exists "social 과팅 사진 읽기" on storage.objects;
create policy "social 과팅 사진 읽기" on storage.objects for select to authenticated
  using (bucket_id = 'social-private' and (storage.foldername(name))[1] = 'gating' and public.gating_photo_visible(name));

-- ------------------------------------------------------------
-- 권한
-- ------------------------------------------------------------
alter table public.gating_profiles enable row level security;
alter table public.gating_posts enable row level security;
alter table public.gating_seats enable row level security;
alter table public.gating_requests enable row level security;
alter table public.gating_matches enable row level security;
alter table public.gating_gender_locks enable row level security;

revoke all on table public.gating_gender_locks, public.gating_profiles, public.gating_posts, public.gating_seats, public.gating_requests, public.gating_matches,
  public.gating_posts_v, public.gating_seats_v, public.gating_requests_v
  from public, anon, authenticated;
grant select on table public.gating_posts_v, public.gating_seats_v, public.gating_requests_v to authenticated;

do $$
declare
  client_fns text[] := array['gating_me', 'gating_profile_save', 'gating_post_create', 'gating_post_close', 'gating_invite',
    'gating_invite_answer', 'gating_apply', 'gating_seat_answer', 'gating_seat_leave', 'gating_peek',
    'gating_request_create', 'gating_request_cancel'];
  -- 창·Storage 정책이 부른다 — 내가 준비됐는가 · 그 사람의 소개·사진을 내가 볼 수 있는가(참/거짓)
  view_fns text[] := array['i_am_gating_ready', 'gating_can_open', 'gating_photo_visible'];
  server_fns text[] := array['gating_need', 'gating_ready', 'gating_joined', 'gating_try_match',
    'gating_refund_post', 'gating_check_seat', 'gating_forget', 'gating_photo_review', 'gating_commit_match', 'gating_run_expiry'];
  f record;
begin
  for f in select p.oid::regprocedure as sig, p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and p.proname = any (client_fns || view_fns || server_fns) loop
    execute format('revoke all on function %s from public, anon, authenticated', f.sig);
    execute format('grant execute on function %s to service_role', f.sig);
    if f.proname = any (client_fns || view_fns) then execute format('grant execute on function %s to authenticated', f.sig); end if;
  end loop;
end $$;
