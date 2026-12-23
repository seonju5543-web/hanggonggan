-- ============================================================
-- 한대장 — 커뮤니티 ① 회원 확인 · 신고·차단 · 대화방 (2026-11-28 개발자 지시)
-- ------------------------------------------------------------
-- 0009~0013 은 **한 세트**다 — 다섯 파일을 번호 차례로 전부 넣는다(뒤 파일의 함수를 앞 파일이 부른다).
--   0009 회원 확인(학교 메일 · 서류 · 본인확인) · 신고·차단 · 대화방
--   0010 토큰 지갑 · 티켓 · 결제 · 적립 심사
--   0011 커뮤니티(게시판 · 글 · 댓글)
--   0012 팀 빌딩(팀원 모집 · 영입 · 지원)
--   0013 과팅·학팅
-- 적용: Supabase 대시보드 → SQL Editor 에 파일을 통째로 붙여넣고 실행(다시 실행해도 된다).
--
-- 이 앱에서 **학생끼리 서로를 보는** 표다. 지금까지의 표는 전부 "자기 행만"이었다.
-- 그래서 접근 규칙을 한 가지로 굳혔다 —
--
-- 🔴 **읽기는 창(view)으로, 쓰기는 함수(RPC)로만.**
--   · 학생(authenticated)은 이 표들에 **직접 넣기·고치기·지우기 권한이 하나도 없다.**
--     전부 `security definer` 함수가 규칙을 확인하고 대신 쓴다.
--   · 남의 행이 섞인 표는 직접 읽지도 못한다 — `…_v` 창이 보여 줄 칸만 골라 보여 준다
--     (익명 글의 글쓴이·남의 계정 번호는 창에 아예 없다).
--   · 자기 행만 있는 표(members·지갑·내 서류)만 RLS "자기 행 읽기" 정책으로 직접 읽는다.
--   · anon(로그인 안 한 요청)은 표도 창도 함수도 **아무것도 못 쓴다.**
--   · 운영자·서버가 하는 일(인증 확정 · 승인 · 제재 · 적립)은 `service_role` 만 부르는 함수다.
--     그 열쇠는 저장소에 없다 — 워커 시크릿뿐이다(server/social/README.md).
--
-- 🔴 되돌리지 말 것
--   ① security definer 함수에는 반드시 `set search_path = public` — 없으면 권한 상승 구멍.
--   ② 파일 끝의 권한 블록(이름 목록 둘)이 **유일한 문**이다. 새 함수를 만들면 반드시 둘 중 한 목록에 넣는다
--      — 안 넣으면 Supabase 기본값(모두에게 실행 권한)이 그대로 남는다. 관문 verify/verify-social-sql.mjs 가 센다.
--   ③ 닉네임·학교·학과는 글·방에 **스냅숏으로 서버가 적는다.** 앱이 보낸 값은 받지 않는다(사칭).
--   ④ 학교 이메일 · 본인확인 결과는 **해시만** 남긴다(같은 사람이 계정 둘을 못 만들게 하는 용도뿐).
-- ============================================================

-- ------------------------------------------------------------
-- 1. 표
-- ------------------------------------------------------------

-- 회원 확인 — 학교 확인을 통과한 학생만 행이 생긴다. 행을 만드는 것은 서버뿐.
create table if not exists public.members (
  user_id            uuid primary key references auth.users on delete cascade,
  nickname           text
    check (nickname is null or (nickname ~ '^[가-힣a-zA-Z0-9]{2,10}$' and nickname !~* '(운영자|관리자|한대장|익명)')),
  school             text not null,            -- 학교 이름. 도메인 표에 없는 학교 메일이면 도메인 그대로(지어내지 않는다)
  dept               text check (dept is null or char_length(dept) <= 40),
  verified_via       text not null check (verified_via in ('mail', 'doc')),   -- 학교 메일 / 학생증·재학증명서
  verified_domain    text,
  verified_at        timestamptz not null default now(),
  verify_until       date not null,            -- 이 날이 지나면 다시 확인한다(졸업생 거르기)
  school_email_hash  text unique,              -- ④
  adult_at           timestamptz,              -- 휴대폰 본인확인으로 성인임을 확인한 때(과팅 · 결제)
  idv_hash           text unique,              -- ④ 본인확인 기관이 준 사람 식별값의 해시 — 1인 1계정
  nick_changed_at    timestamptz,
  status             text not null default 'ok' check (status in ('ok', 'suspended')),
  suspended_until    timestamptz,
  suspend_reason     text,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);
create unique index if not exists members_nickname_lower on public.members (lower(nickname)) where nickname is not null;

-- 학교 메일 인증 번호 — 서버만. 번호 원문은 없고 해시뿐이다.
create table if not exists public.school_verifications (
  id           bigint generated always as identity primary key,
  user_id      uuid not null references auth.users on delete cascade,
  email_hash   text not null,
  domain       text not null,
  code_hash    text not null,
  expires_at   timestamptz not null,
  attempts     smallint not null default 0,
  sent_at      timestamptz not null default now(),
  consumed_at  timestamptz
);
create index if not exists school_verifications_user on public.school_verifications (user_id, sent_at desc);

-- 서류 확인 — 학생증·재학증명서 사진을 올리면 운영자가 본다(학교 메일이 없는 학생).
-- 사진은 Storage `social-private/verify/<내 번호>/…` 에. 🔴 확인이 끝나면 서버가 사진을 지운다(file_path 는 null).
create table if not exists public.verify_docs (
  id           bigint generated always as identity primary key,
  user_id      uuid not null references auth.users on delete cascade,
  kind         text not null check (kind in ('student_id', 'enrollment')),
  school       text not null check (char_length(school) between 2 and 40),
  dept         text check (dept is null or char_length(dept) <= 40),
  file_path    text,
  status       text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  reason       text,
  created_at   timestamptz not null default now(),
  reviewed_at  timestamptz
);
create index if not exists verify_docs_pending on public.verify_docs (status, created_at);

-- 차단 — 양쪽 모두에게 서로의 글·말이 안 보인다. 익명 글쓴이도 막을 수 있어야 해서
-- 학생은 이 표를 직접 못 보고(상대 계정 번호가 드러난다) 창 my_blocks_v 로 본다.
create table if not exists public.member_blocks (
  id          bigint generated always as identity primary key,
  blocker     uuid not null references auth.users on delete cascade,
  blocked     uuid not null references auth.users on delete cascade,
  label       text not null default '익명',     -- 막을 때 보이던 이름(익명 글이면 '익명')
  -- 🔴 익명 글·댓글을 가리켜 막았는가. 익명으로 막은 것은 그 사람의 **익명 글에만**, 이름 있는 글로 막은 것은 이름 있는 글·대화에만 듣는다.
  --    가르지 않으면 익명 글 하나를 막았을 때 그 사람의 이름 있는 글까지 사라져 **글쓴이가 드러난다**(2026-11-30 독립 리뷰 1번 · 재현).
  via_anon    boolean not null default false,
  created_at  timestamptz not null default now(),
  unique (blocker, blocked, via_anon),
  check (blocker <> blocked)
);

-- 신고 — 넣기만. 서로 다른 세 사람이 신고하면 그 글은 운영자가 볼 때까지 스스로 내려간다.
create table if not exists public.member_reports (
  id           bigint generated always as identity primary key,
  reporter     uuid not null references auth.users on delete cascade,
  target_type  text not null check (target_type in ('post', 'comment', 'team_post', 'gating_post', 'message', 'board', 'photo')),
  target_id    bigint not null,
  target_user  uuid,
  reason       text not null check (reason in ('욕설·비방', '광고·도배', '연락처·외부유도', '사칭·허위', '음란·불쾌', '기타')),
  detail       text check (detail is null or char_length(detail) <= 200),
  status       text not null default 'open' check (status in ('open', 'done')),
  action       text,
  created_at   timestamptz not null default now(),
  handled_at   timestamptz,
  unique (reporter, target_type, target_id)
);
create index if not exists member_reports_open on public.member_reports (status, created_at);

-- 대화방 — 팀 방 · 과팅 방이 같이 쓴다. 방은 서버 함수만 만든다.
create table if not exists public.rooms (
  id          bigint generated always as identity primary key,
  kind        text not null check (kind in ('team', 'gating', 'gating_match')),
  ref_id      bigint,                    -- 팀 모집 글 · 과팅 글 번호
  title       text not null default '',
  created_at  timestamptz not null default now(),
  closed_at   timestamptz
);
create unique index if not exists rooms_one_per_ref on public.rooms (kind, ref_id) where ref_id is not null;

create table if not exists public.room_members (
  room_id       bigint not null references public.rooms on delete cascade,
  user_id       uuid not null references auth.users on delete cascade,
  no            smallint not null,       -- 방 안 자리 번호 — 창은 계정 번호 대신 이것으로 말한 사람을 가린다
  nickname      text not null default '',
  school        text,
  side          text,                    -- 과팅 방에서 어느 팀인가('host'·'guest')
  joined_at     timestamptz not null default now(),
  last_read_id  bigint not null default 0,
  left_at       timestamptz,
  primary key (room_id, user_id),
  unique (room_id, no)
);

create table if not exists public.room_messages (
  id            bigint generated always as identity primary key,
  room_id       bigint not null references public.rooms on delete cascade,
  sender        uuid not null references auth.users on delete cascade,
  sender_no     smallint not null,
  body          text not null check (char_length(body) between 1 and 500),
  status        text not null default 'open' check (status in ('open', 'hidden')),
  report_count  integer not null default 0,
  created_at    timestamptz not null default now()
);
create index if not exists room_messages_room on public.room_messages (room_id, id);

-- ------------------------------------------------------------
-- 2. 도우미 (서버 안에서만 쓴다 — 학생에게 실행 권한이 없다)
-- ------------------------------------------------------------
create or replace function public.social_uid() returns uuid
  language plpgsql stable security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'login'; end if;
  return auth.uid();
end;
$$;

create or replace function public.social_service_only() returns void
  language plpgsql stable security definer set search_path = public as $$
begin
  if auth.role() is distinct from 'service_role' then raise exception 'service_only'; end if;
end;
$$;

-- 다음 재확인 날 — 다가오는 3월 31일. 석 달이 안 남았으면 그다음 해.
create or replace function public.social_verify_until(p_from date) returns date
  language sql immutable set search_path = public as $$
  select case
    when make_date(extract(year from p_from)::int, 3, 31) - p_from >= 90 then make_date(extract(year from p_from)::int, 3, 31)
    else make_date(extract(year from p_from)::int + 1, 3, 31)
  end
$$;

create or replace function public.is_member(p_uid uuid) returns boolean
  language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.members m
    where m.user_id = p_uid and m.nickname is not null and m.verify_until >= current_date
      and (m.status = 'ok' or (m.suspended_until is not null and m.suspended_until < now()))
  );
$$;

-- 글을 쓰거나 신청할 자격이 있는 내 행 — 없으면 까닭을 말하고 멈춘다.
create or replace function public.member_need() returns public.members
  language plpgsql stable security definer set search_path = public as $$
declare m public.members;
begin
  select * into m from public.members where user_id = public.social_uid();
  if not found then raise exception 'not_verified'; end if;
  if m.verify_until < current_date then raise exception 'reverify'; end if;
  if m.status = 'suspended' and (m.suspended_until is null or m.suspended_until >= now()) then raise exception 'suspended'; end if;
  if m.nickname is null then raise exception 'need_nickname'; end if;
  return m;
end;
$$;

create or replace function public.my_school() returns text
  language sql stable security definer set search_path = public as $$
  select m.school from public.members m where m.user_id = auth.uid() and m.verify_until >= current_date
$$;

create or replace function public.is_blocked_pair(a uuid, b uuid) returns boolean
  language sql stable security definer set search_path = public as $$
  -- 이름을 알고 막은 사이인가(익명 글로 막은 것은 여기 안 든다 — 위 via_anon)
  select exists (
    select 1 from public.member_blocks x
    where not x.via_anon and ((x.blocker = a and x.blocked = b) or (x.blocker = b and x.blocked = a))
  );
$$;

-- 글·댓글 한 건이 차단으로 가려지는가 — 익명 글은 익명으로 막은 것만, 이름 있는 글은 이름으로 막은 것만 본다
create or replace function public.is_blocked_item(a uuid, b uuid, p_anon boolean) returns boolean
  language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.member_blocks x
    where x.via_anon = coalesce(p_anon, false) and ((x.blocker = a and x.blocked = b) or (x.blocker = b and x.blocked = a))
  );
$$;

create or replace function public.is_room_member(p_room bigint, p_uid uuid) returns boolean
  language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.room_members m where m.room_id = p_room and m.user_id = p_uid and m.left_at is null);
$$;

-- 🔴 창이 부르는 도우미 — Postgres 는 창 안의 함수를 **창을 읽는 사람의 권한**으로 부른다
--    (2026-11-28 실제로 돌려 보고 알았다 — 도우미를 전부 막았더니 창이 통째로 "permission denied").
--    그래서 창에 쓰는 것은 따로 두고 학생에게 연다. 규칙 하나: **'나'에 대한 참/거짓만** 돌려준다
--    (남의 계정 번호를 넣어 관계를 캐묻는 꼴 — is_blocked_pair(a, b) · is_member(누구) — 은 열지 않는다.
--     🔴 '나와 막힌 사이인가'를 번호 하나로 묻는 도우미도 두지 않는다 — 과팅 사진 주소에 계정 번호가 들어 있어 캐묻는 길이 된다(리뷰 1번).
--        차단은 창 안에 풀어 쓴다(창이 표를 읽는 것은 창 주인의 권한이라 학생에게 열 것이 없다)).
create or replace function public.in_room(p_room bigint) returns boolean
  language sql stable security definer set search_path = public as $$
  select public.is_room_member(p_room, auth.uid())
$$;
create or replace function public.i_am_member() returns boolean
  language sql stable security definer set search_path = public as $$
  select public.is_member(auth.uid())
$$;

-- 공개되는 글자에 연락처·메신저 주소가 있는가 — 글·댓글·모집 글이 같이 쓴다(대화방 밖으로 사람을 빼 가는 길을 막는다).
-- p_strict 면 링크 전부를 막는다(과팅·팀 모집 글 — 오픈채팅 링크로 즉석 만남을 끄는 것이 알려진 위험이다).
-- 커뮤니티 글은 공고·기사 링크를 나눌 수 있어야 해서 메신저 주소만 막는다.
create or replace function public.social_has_contact(p_text text, p_strict boolean) returns boolean
  language sql immutable set search_path = public as $$
  select p_text ~ '01[016789][-. ]?[0-9]{3,4}[-. ]?[0-9]{4}'
      or p_text ~* 'open\.kakao|kakao\.com|instagram\.com|t\.me/|\.link/'
      or (p_strict and p_text ~* 'https?://')
$$;

-- 하루 상한 — 표 이름은 이 파일들의 함수가 글자로 넘긴다(학생 입력이 아니다).
create or replace function public.social_rate(p_table regclass, p_col text, p_uid uuid, p_max integer, p_code text) returns void
  language plpgsql security definer set search_path = public as $$
declare n integer;
begin
  execute format('select count(*) from %s where %I = $1 and created_at > now() - interval ''24 hours''', p_table, p_col)
    into n using p_uid;
  if n >= p_max then raise exception 'rate:%', p_code; end if;
end;
$$;

-- 신고·차단이 가리키는 것 → 표 · 글쓴이 칸 · 스스로 내릴 수 있는가
create or replace function public.social_target(p_type text, out tbl regclass, out author_col text, out hideable boolean)
  language plpgsql stable security definer set search_path = public as $$
begin
  case p_type
    when 'post'        then tbl := to_regclass('public.cm_posts');      author_col := 'author';     hideable := true;
    when 'comment'     then tbl := to_regclass('public.cm_comments');   author_col := 'author';     hideable := true;
    when 'team_post'   then tbl := to_regclass('public.team_posts');    author_col := 'author';     hideable := true;
    when 'gating_post' then tbl := to_regclass('public.gating_posts');  author_col := 'author';     hideable := true;
    when 'message'     then tbl := to_regclass('public.room_messages'); author_col := 'sender';     hideable := true;
    when 'board'       then tbl := to_regclass('public.cm_boards');     author_col := 'created_by'; hideable := false;
    when 'photo'       then tbl := to_regclass('public.gating_profiles'); author_col := 'user_id';  hideable := false;
    else raise exception 'bad_target';
  end case;
  if tbl is null then raise exception 'bad_target'; end if;
end;
$$;

create or replace function public.social_target_author(p_type text, p_id bigint) returns uuid
  language plpgsql stable security definer set search_path = public as $$
declare t record; who uuid;
begin
  t := public.social_target(p_type);
  if p_type = 'photo' then
    execute format('select user_id from %s where photo_id = $1', t.tbl) into who using p_id;
  else
    execute format('select %I from %s where id = $1', t.author_col, t.tbl) into who using p_id;
  end if;
  if who is null then raise exception 'not_found'; end if;
  return who;
end;
$$;

-- 신고·차단하려는 것이 **내게 보이는 것인가** — 학생이 읽는 창으로 그대로 묻는다(창이 곧 볼 수 있는 범위다).
-- 없으면 방 밖 사람이 남의 대화 번호를 찍어 신고·차단할 수 있고(세 명이면 내려간다), 막은 목록에 그 사람 닉네임이 남는다(리뷰 5번 · 재현).
create or replace function public.social_target_visible(p_type text, p_id bigint) returns boolean
  language plpgsql stable security definer set search_path = public as $$
declare v text; col text := 'id'; ok boolean;
begin
  case p_type
    when 'post'        then v := 'public.cm_posts_v';
    when 'comment'     then v := 'public.cm_comments_v';
    when 'team_post'   then v := 'public.team_posts_v';
    when 'gating_post' then v := 'public.gating_posts_v';
    when 'message'     then v := 'public.room_messages_v';
    when 'board'       then v := 'public.cm_boards_v';
    when 'photo'       then v := 'public.gating_seats_v'; col := 'photo_id';
    else return false;
  end case;
  if to_regclass(v) is null then return false; end if;
  execute format('select exists (select 1 from %s where %I = $1)', v, col) into ok using p_id;
  return coalesce(ok, false);
end;
$$;

create or replace function public.social_touch() returns trigger
  language plpgsql set search_path = public as $$
begin new.updated_at := now(); return new; end;
$$;
drop trigger if exists members_touch on public.members;
create trigger members_touch before update on public.members
  for each row execute function public.social_touch();

-- ------------------------------------------------------------
-- 3. 학생이 부르는 함수
-- ------------------------------------------------------------

-- 내 확인 상태 한 번에 — 화면이 어느 문턱에 서 있는지 가른다.
create or replace function public.member_me() returns json
  language plpgsql stable security definer set search_path = public as $$
declare uid uuid := public.social_uid(); m public.members; d public.verify_docs;
begin
  select * into m from public.members where user_id = uid;
  select * into d from public.verify_docs where user_id = uid order by id desc limit 1;
  return json_build_object(
    'member', case when m.user_id is null then null else json_build_object(
      'nickname', m.nickname, 'school', m.school, 'dept', m.dept, 'via', m.verified_via,
      'verified_at', m.verified_at, 'verify_until', m.verify_until, 'expired', m.verify_until < current_date,
      'adult', m.adult_at is not null,
      'suspended', m.status = 'suspended' and (m.suspended_until is null or m.suspended_until >= now()),
      'suspended_until', m.suspended_until, 'nick_changed_at', m.nick_changed_at) end,
    'doc', case when d.id is null then null else json_build_object(
      'id', d.id, 'kind', d.kind, 'school', d.school, 'status', d.status, 'reason', d.reason, 'created_at', d.created_at) end
  );
end;
$$;

-- 닉네임·학과 — 첫 닉네임은 그냥 정하고, 바꾸는 것은 토큰을 쓴다(값은 token_prices 'nick.change').
create or replace function public.member_set_profile(p_nickname text, p_dept text) returns void
  language plpgsql security definer set search_path = public as $$
declare uid uuid := public.social_uid(); m public.members; nick text := btrim(coalesce(p_nickname, ''));
begin
  select * into m from public.members where user_id = uid for update;
  if not found then raise exception 'not_verified'; end if;
  if nick !~ '^[가-힣a-zA-Z0-9]{2,10}$' or nick ~* '(운영자|관리자|한대장|익명)' then raise exception 'bad_nickname'; end if;
  if exists (select 1 from public.members where lower(nickname) = lower(nick) and user_id <> uid) then raise exception 'nickname_taken'; end if;
  if m.nickname is not null and lower(m.nickname) <> lower(nick) then
    perform public.wallet_spend(uid, public.token_price('nick.change'), 'nick.change', null, null);
    update public.members set nick_changed_at = now() where user_id = uid;
  end if;
  update public.members set nickname = nick, dept = nullif(btrim(coalesce(p_dept, '')), '') where user_id = uid;
end;
$$;

-- 서류 올리기 — 기다리는 것은 하나만 · 이레에 세 번까지.
create or replace function public.verify_doc_submit(p_kind text, p_school text, p_dept text, p_path text) returns bigint
  language plpgsql security definer set search_path = public as $$
declare uid uuid := public.social_uid(); rid bigint;
begin
  if p_path is null or p_path not like 'verify/' || uid::text || '/%' then raise exception 'bad_path'; end if;
  if exists (select 1 from public.verify_docs where user_id = uid and status = 'pending') then raise exception 'doc_pending'; end if;
  if (select count(*) from public.verify_docs where user_id = uid and created_at > now() - interval '7 days') >= 3 then
    raise exception 'rate:docs';
  end if;
  insert into public.verify_docs (user_id, kind, school, dept, file_path)
    values (uid, p_kind, btrim(p_school), nullif(btrim(coalesce(p_dept, '')), ''), p_path)
    returning id into rid;
  return rid;
end;
$$;

-- 신고
create or replace function public.report_create(p_type text, p_id bigint, p_reason text, p_detail text) returns void
  language plpgsql security definer set search_path = public as $$
declare m public.members := public.member_need(); uid uuid := m.user_id; who uuid; t record; n integer;
begin
  perform public.social_rate('public.member_reports', 'reporter', uid, 10, 'reports');
  if not public.social_target_visible(p_type, p_id) then raise exception 'not_found'; end if;
  who := public.social_target_author(p_type, p_id);
  if who = uid then raise exception 'own_target'; end if;
  insert into public.member_reports (reporter, target_type, target_id, target_user, reason, detail)
    values (uid, p_type, p_id, who, p_reason, nullif(btrim(coalesce(p_detail, '')), ''))
    on conflict (reporter, target_type, target_id) do nothing;
  t := public.social_target(p_type);
  if t.hideable then
    select count(distinct reporter) into n from public.member_reports where target_type = p_type and target_id = p_id;
    execute format('update %s set report_count = $1, status = case when $1 >= 3 and status = ''open'' then ''hidden'' else status end where id = $2', t.tbl)
      using n, p_id;
  end if;
end;
$$;

-- 차단 — 글·댓글·말을 가리켜 그 글쓴이를 막는다(익명이어도 된다 — 누구인지는 서버만 안다).
create or replace function public.block_by_target(p_type text, p_id bigint) returns void
  language plpgsql security definer set search_path = public as $$
declare m public.members := public.member_need(); uid uuid := m.user_id; who uuid; lbl text; anon boolean := false;
begin
  if not public.social_target_visible(p_type, p_id) then raise exception 'not_found'; end if;
  who := public.social_target_author(p_type, p_id);
  if who = uid then raise exception 'own_target'; end if;
  if (select count(*) from public.member_blocks where blocker = uid) >= 200 then raise exception 'rate:blocks'; end if;
  if p_type = 'post' then
    select p.anon, p.nickname into anon, lbl from public.cm_posts p where p.id = p_id;
  elsif p_type = 'comment' then
    select c.anon, c.nickname into anon, lbl from public.cm_comments c where c.id = p_id;
  else
    select nickname into lbl from public.members where user_id = who;
  end if;
  -- 익명 글이면 이름을 남기지 않는다(막은 사람이 목록에서 글쓴이를 알아내면 안 된다) · 그 차단은 익명 글에만 듣는다
  if coalesce(anon, false) then lbl := '익명'; end if;
  insert into public.member_blocks (blocker, blocked, label, via_anon) values (uid, who, coalesce(lbl, '익명'), coalesce(anon, false))
    on conflict (blocker, blocked, via_anon) do nothing;
end;
$$;

create or replace function public.block_remove(p_id bigint) returns void
  language plpgsql security definer set search_path = public as $$
begin
  delete from public.member_blocks where id = p_id and blocker = public.social_uid();
end;
$$;

-- 대화방에서 말하기 · 읽음 · 나가기
create or replace function public.room_send(p_room bigint, p_body text) returns bigint
  language plpgsql security definer set search_path = public as $$
declare uid uuid := public.social_uid(); me public.room_members; mid bigint; v_body text := btrim(coalesce(p_body, ''));
begin
  perform public.member_need();
  select * into me from public.room_members where room_id = p_room and user_id = uid and left_at is null;
  if not found then raise exception 'not_member'; end if;
  if exists (select 1 from public.rooms r where r.id = p_room and r.closed_at is not null) then raise exception 'room_closed'; end if;
  if (select count(*) from public.room_messages where sender = uid and created_at > now() - interval '1 minute') >= 30 then
    raise exception 'rate:messages';
  end if;
  insert into public.room_messages (room_id, sender, sender_no, body) values (p_room, uid, me.no, v_body) returning id into mid;
  update public.room_members set last_read_id = mid where room_id = p_room and user_id = uid;
  return mid;
end;
$$;

create or replace function public.room_read(p_room bigint, p_last bigint) returns void
  language plpgsql security definer set search_path = public as $$
begin
  update public.room_members set last_read_id = greatest(last_read_id, coalesce(p_last, 0))
    where room_id = p_room and user_id = public.social_uid();
end;
$$;

create or replace function public.room_leave(p_room bigint) returns void
  language plpgsql security definer set search_path = public as $$
begin
  update public.room_members set left_at = now() where room_id = p_room and user_id = public.social_uid() and left_at is null;
end;
$$;

-- 탈퇴 — 커뮤니티에 남긴 것을 지운다. 뒤 파일들이 자기 표를 지우는 함수를 여기에 건다(social_forget_hooks).
-- 🔴 신고 기록·토큰 장부·결제 기록은 남는다(분쟁·환불·법이 정한 보관 — terms.html).
create table if not exists public.social_forget_hooks (fn regproc primary key);
create or replace function public.social_forget_me() returns void
  language plpgsql security definer set search_path = public as $$
declare uid uuid := public.social_uid(); h record;
begin
  -- 🔴 이용 정지 중인 회원은 커뮤니티 기록을 지우지 못한다 — 회원 행(정지 · 학교 메일 해시)이 지워지면 같은 메일로 곧바로 다시 확인받는다(리뷰 2번 · 재현).
  --    앱의 탈퇴는 이 함수가 실패해도 이어진다(장학금 프로필은 지워진다 · supabase-client.js) — 남는 것은 닉네임·학교와 정지 사실뿐이다.
  if exists (select 1 from public.members where user_id = uid and status = 'suspended'
             and (suspended_until is null or suspended_until >= now())) then
    raise exception 'suspended';
  end if;
  for h in select fn from public.social_forget_hooks order by fn::text loop
    execute format('select %s($1)', h.fn) using uid;
  end loop;
  delete from public.room_messages where sender = uid;
  delete from public.room_members where user_id = uid;
  delete from public.member_blocks where blocker = uid or blocked = uid;
  delete from public.school_verifications where user_id = uid;
  delete from public.verify_docs where user_id = uid;
  delete from public.members where user_id = uid;
end;
$$;

-- ------------------------------------------------------------
-- 4. 서버(운영자·워커)만 부르는 함수
-- ------------------------------------------------------------

-- 방 만들기 · 사람 넣기 (다른 함수들이 부른다)
create or replace function public.room_open(p_kind text, p_ref bigint, p_title text) returns bigint
  language plpgsql security definer set search_path = public as $$
declare rid bigint;
begin
  select id into rid from public.rooms where kind = p_kind and ref_id = p_ref;
  if found then return rid; end if;
  insert into public.rooms (kind, ref_id, title) values (p_kind, p_ref, coalesce(p_title, '')) returning id into rid;
  return rid;
end;
$$;

create or replace function public.room_add(p_room bigint, p_uid uuid, p_side text) returns void
  language plpgsql security definer set search_path = public as $$
declare m public.members; n smallint;
begin
  if exists (select 1 from public.room_members where room_id = p_room and user_id = p_uid) then
    update public.room_members set left_at = null where room_id = p_room and user_id = p_uid;
    return;
  end if;
  select * into m from public.members where user_id = p_uid;
  select coalesce(max(no), 0) + 1 into n from public.room_members where room_id = p_room;
  insert into public.room_members (room_id, user_id, no, nickname, school, side)
    values (p_room, p_uid, n, coalesce(m.nickname, ''), m.school, p_side);
end;
$$;

-- 학교 메일 인증 확정 — 워커가 번호를 맞춘 뒤 부른다.
create or replace function public.member_verify_mail(p_uid uuid, p_email_hash text, p_domain text, p_school text) returns void
  language plpgsql security definer set search_path = public as $$
begin
  perform public.social_service_only();
  if exists (select 1 from public.members where school_email_hash = p_email_hash and user_id <> p_uid) then
    raise exception 'email_taken';
  end if;
  insert into public.members (user_id, school, verified_via, verified_domain, verify_until, school_email_hash)
    values (p_uid, coalesce(nullif(p_school, ''), p_domain), 'mail', p_domain, public.social_verify_until(current_date), p_email_hash)
  on conflict (user_id) do update set
    school = excluded.school, verified_via = 'mail', verified_domain = excluded.verified_domain,
    verified_at = now(), verify_until = excluded.verify_until, school_email_hash = excluded.school_email_hash;
  perform public.earn_grant(p_uid, 'verify.done', 'once');
end;
$$;

-- 서류 확인 — 운영자. 승인하면 회원 행이 생긴다. 사진 지우기는 워커가 이어서 한다.
create or replace function public.verify_doc_review(p_id bigint, p_ok boolean, p_reason text, p_school text) returns text
  language plpgsql security definer set search_path = public as $$
declare d public.verify_docs; path text; v_school text;
begin
  perform public.social_service_only();
  select * into d from public.verify_docs where id = p_id for update;
  if not found then raise exception 'not_found'; end if;
  if d.status <> 'pending' then raise exception 'already_answered'; end if;
  path := d.file_path;
  -- 학생이 적은 학교 이름은 자유 글자다(「한국외대」) — 운영자가 사진을 보고 앱의 학교 이름으로 바로잡는다.
  -- 안 맞으면 같은 학교인데 게시판이 갈라지고 「우리 학교만」·과팅 팀 규칙이 어긋난다(리뷰 16번).
  v_school := coalesce(nullif(btrim(coalesce(p_school, '')), ''), d.school);
  update public.verify_docs set status = case when p_ok then 'approved' else 'rejected' end, school = v_school,
    reason = nullif(btrim(coalesce(p_reason, '')), ''), reviewed_at = now(), file_path = null where id = p_id;
  if p_ok then
    insert into public.members (user_id, school, dept, verified_via, verify_until)
      values (d.user_id, v_school, d.dept, 'doc', public.social_verify_until(current_date))
    on conflict (user_id) do update set
      school = excluded.school, dept = coalesce(public.members.dept, excluded.dept), verified_via = 'doc',
      verified_domain = null, verified_at = now(), verify_until = excluded.verify_until;
    perform public.earn_grant(d.user_id, 'verify.done', 'once');
  end if;
  return path;   -- 워커가 이 사진을 Storage 에서 지운다
end;
$$;

-- 본인확인 결과 — 워커가 기관에 물어 본 뒤 부른다. 성인이 아니면 아무것도 적지 않는다.
create or replace function public.member_set_adult(p_uid uuid, p_idv_hash text, p_adult boolean) returns text
  language plpgsql security definer set search_path = public as $$
begin
  perform public.social_service_only();
  if not exists (select 1 from public.members where user_id = p_uid) then raise exception 'not_verified'; end if;
  if not p_adult then return 'minor'; end if;
  if exists (select 1 from public.members where idv_hash = p_idv_hash and user_id <> p_uid) then raise exception 'idv_taken'; end if;
  update public.members set adult_at = now(), idv_hash = p_idv_hash where user_id = p_uid;
  return 'adult';
end;
$$;

-- 신고 처리 — 운영자. action: none(문제없음 · 되살림) · hide(내림) · suspend7 · suspend30 · ban
create or replace function public.mod_resolve(p_report bigint, p_action text) returns void
  language plpgsql security definer set search_path = public as $$
declare r public.member_reports; t record;
begin
  perform public.social_service_only();
  if p_action not in ('none', 'hide', 'suspend7', 'suspend30', 'ban') then raise exception 'bad_action'; end if;
  select * into r from public.member_reports where id = p_report for update;
  if not found then raise exception 'not_found'; end if;
  t := public.social_target(r.target_type);
  if t.hideable then
    execute format('update %s set status = $1 where id = $2 and status in (''open'', ''hidden'')', t.tbl)
      using case when p_action = 'none' then 'open' else 'hidden' end, r.target_id;
  end if;
  if p_action in ('suspend7', 'suspend30', 'ban') and r.target_user is not null then
    update public.members set status = 'suspended', suspend_reason = r.reason,
      suspended_until = case p_action when 'suspend7' then now() + interval '7 days'
                                      when 'suspend30' then now() + interval '30 days' else null end
      where user_id = r.target_user;
  end if;
  -- 과팅 글을 내리면 그 글에 맡겨 둔 티켓을 전부 돌려준다(0013 · 내려간 글에 티켓이 묶이지 않게 — 리뷰 3번)
  if r.target_type = 'gating_post' and p_action <> 'none' and to_regprocedure('public.gating_refund_post(bigint,text)') is not null then
    perform public.gating_refund_post(r.target_id, 'hidden');
  end if;
  -- 같은 것을 가리킨 신고는 함께 닫는다
  update public.member_reports set status = 'done', action = p_action, handled_at = now()
    where target_type = r.target_type and target_id = r.target_id and status = 'open';
  -- 내려간 글로 받은 토큰은 거둔다(0010 · 없으면 건너뛴다)
  if p_action <> 'none' and to_regprocedure('public.earn_revoke(uuid,text,text)') is not null and r.target_user is not null then
    perform public.earn_revoke(r.target_user, r.target_type, r.target_id::text);
  end if;
end;
$$;

-- ------------------------------------------------------------
-- 5. 창 — 학생이 읽는 곳
-- ------------------------------------------------------------
create or replace view public.my_blocks_v with (security_barrier = true) as
  select b.id, b.label, b.created_at from public.member_blocks b where b.blocker = auth.uid();

-- 내 방 목록 — 마지막 말 한 줄 · 안 읽은 수
-- 🔴 0014(커뮤니티 재설계 R10)가 이 창의 끝에 칸을 더한다(muted · last_deleted) — 이 파일을 그 뒤에 다시 넣어도 되게 먼저 지우고 만든다(아래 room_members_v 와 같은 수법)
drop view if exists public.rooms_v;
create or replace view public.rooms_v with (security_barrier = true) as
  select r.id, r.kind, r.ref_id, r.title, r.created_at, r.closed_at, me.no as my_no, me.side as my_side,
    (select count(*) from public.room_members x where x.room_id = r.id and x.left_at is null) as people,
    lm.body as last_body, lm.created_at as last_at, lm.id as last_id, (lm.sender = auth.uid()) as last_mine,
    (select count(*) from public.room_messages m
       where m.room_id = r.id and m.id > me.last_read_id and m.sender <> auth.uid() and m.status = 'open'
         and not exists (select 1 from public.member_blocks x where x.via_anon = false and ((x.blocker = auth.uid() and x.blocked = m.sender) or (x.blocker = m.sender and x.blocked = auth.uid())))) as unread
  from public.rooms r
  join public.room_members me on me.room_id = r.id and me.user_id = auth.uid() and me.left_at is null
  left join lateral (
    select m.id, m.body, m.created_at, m.sender from public.room_messages m
    where m.room_id = r.id and m.status = 'open' and not exists (select 1 from public.member_blocks x where x.via_anon = false and ((x.blocker = auth.uid() and x.blocked = m.sender) or (x.blocker = m.sender and x.blocked = auth.uid())))
    order by m.id desc limit 1
  ) lm on true;

-- 방 사람 — 🔴 0014(커뮤니티 재설계 R6)가 이 창의 끝에 칸을 더한다(last_read_id · joined_at · left_at · blocked_by_me). 이 파일을 그 뒤에 다시 넣으면
--    칸이 적은 create or replace 가 막힌다(Postgres 는 창의 칸을 줄이지 못한다) — 그래서 먼저 지우고 만든다(0011 「5. 창」 머리 · 0012 team_offers_v 와 같은 수법).
--    권한은 이 파일 끝에서 다시 주고, 0014 를 다시 넣으면 칸이 돌아온다(검사 verify-social-sql.mjs [0] 이 두 바퀴 넣는다).
drop view if exists public.room_members_v;
create or replace view public.room_members_v with (security_barrier = true) as
  select m.room_id, m.no, m.nickname, m.school, m.side, (m.user_id = auth.uid()) as me, (m.left_at is not null) as gone
  from public.room_members m
  where public.in_room(m.room_id);

-- 🔴 0014(커뮤니티 재설계 R10)가 이 창의 끝에 칸(deleted)을 더하고 지운 말의 본문을 비운다 — 이 파일을 그 뒤에 다시 넣어도 되게 먼저 지우고 만든다
drop view if exists public.room_messages_v;
create or replace view public.room_messages_v with (security_barrier = true) as
  select m.id, m.room_id, m.sender_no, m.body, m.created_at, (m.sender = auth.uid()) as mine
  from public.room_messages m
  where public.in_room(m.room_id) and m.status = 'open'
    and not exists (select 1 from public.member_blocks x where x.via_anon = false and ((x.blocker = auth.uid() and x.blocked = m.sender) or (x.blocker = m.sender and x.blocked = auth.uid())));

-- 이 파일이 지금 쓰이고 있는가 — Storage 지우기 정책이 학생 권한으로 부른다('내 파일'에 대한 참/거짓만 돌려준다).
-- 과팅 표·적립 표는 뒤 파일에서 생기므로 있을 때만 본다.
create or replace function public.social_file_locked(p_name text) returns boolean
  language plpgsql stable security definer set search_path = public as $$
declare hit boolean := false;
begin
  if exists (select 1 from public.verify_docs d where d.file_path = p_name and d.status = 'pending') then return true; end if;
  if to_regclass('public.earn_claims') is not null then
    execute 'select exists (select 1 from public.earn_claims c where c.file_path = $1 and c.status = ''pending'')' into hit using p_name;
    if hit then return true; end if;
  end if;
  if to_regclass('public.gating_profiles') is not null then
    execute 'select exists (select 1 from public.gating_profiles g where g.photo_path = $1)' into hit using p_name;
    if hit then return true; end if;
  end if;
  return false;
end;
$$;

-- ------------------------------------------------------------
-- 6. 저장소(Storage) — 비공개 통 하나
-- ------------------------------------------------------------
-- social-private/<갈래>/<내 번호>/<파일>  · 갈래: verify(학생증·재학증명서) · claims(합격 증빙·영수증) · gating(과팅 사진)
-- 올리기는 자기 폴더에만 · 읽기는 자기 것(과팅 사진의 남의 것은 0013 이 조건을 더한다) · 그림만 · 5MB.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  values ('social-private', 'social-private', false, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
  on conflict (id) do nothing;

drop policy if exists "social 자기 폴더에 올리기" on storage.objects;
create policy "social 자기 폴더에 올리기" on storage.objects for insert to authenticated
  with check (
    bucket_id = 'social-private'
    and (storage.foldername(name))[1] in ('verify', 'claims', 'gating')
    and (storage.foldername(name))[2] = auth.uid()::text
  );
drop policy if exists "social 자기 파일 읽기" on storage.objects;
create policy "social 자기 파일 읽기" on storage.objects for select to authenticated
  using (bucket_id = 'social-private' and (storage.foldername(name))[2] = auth.uid()::text);
-- 🔴 지금 쓰이고 있는 사진(과팅 프로필에 걸린 것 · 심사를 기다리는 서류·증빙)은 지우지 못한다.
--    지울 수 있으면 운영자가 확인한 사진을 지우고 **같은 이름으로 다른 사진**을 올려 확인 없이 바꿔치기한다(리뷰 4번).
--    사진을 바꾸려면 새 이름으로 올리고 프로필을 저장한다 — 그러면 다시 확인을 기다린다(0013 gating_profile_save).
drop policy if exists "social 자기 파일 지우기" on storage.objects;
create policy "social 자기 파일 지우기" on storage.objects for delete to authenticated
  using (bucket_id = 'social-private' and (storage.foldername(name))[2] = auth.uid()::text and not public.social_file_locked(name));

-- ------------------------------------------------------------
-- 7. 권한 — 🔴 이 블록이 유일한 문이다(머리말 ②)
-- ------------------------------------------------------------
alter table public.members enable row level security;
alter table public.school_verifications enable row level security;
alter table public.verify_docs enable row level security;
alter table public.member_blocks enable row level security;
alter table public.member_reports enable row level security;
alter table public.rooms enable row level security;
alter table public.room_members enable row level security;
alter table public.room_messages enable row level security;
alter table public.social_forget_hooks enable row level security;

revoke all on table public.members, public.school_verifications, public.verify_docs, public.member_blocks,
  public.member_reports, public.rooms, public.room_members, public.room_messages, public.social_forget_hooks,
  public.my_blocks_v, public.rooms_v, public.room_members_v, public.room_messages_v
  from public, anon, authenticated;

-- 자기 행만 있는 표 — 읽기만
grant select on table public.members, public.verify_docs to authenticated;
drop policy if exists "회원 자기 행 읽기" on public.members;
create policy "회원 자기 행 읽기" on public.members for select to authenticated using (auth.uid() = user_id);
drop policy if exists "서류 자기 행 읽기" on public.verify_docs;
create policy "서류 자기 행 읽기" on public.verify_docs for select to authenticated using (auth.uid() = user_id);

grant select on table public.my_blocks_v, public.rooms_v, public.room_members_v, public.room_messages_v to authenticated;

do $$
declare
  -- 학생이 부른다
  client_fns text[] := array['member_me', 'member_set_profile', 'verify_doc_submit', 'report_create',
    'block_by_target', 'block_remove', 'room_send', 'room_read', 'room_leave', 'social_forget_me'];
  -- 창이 부른다 — '나'에 대한 참/거짓·내 학교만 돌려준다(위 도우미 절의 🔴)
  view_fns text[] := array['my_school', 'in_room', 'i_am_member', 'social_file_locked'];
  -- 서버만 (도우미 포함)
  server_fns text[] := array['social_uid', 'social_service_only', 'social_verify_until', 'is_member', 'member_need',
    'is_blocked_pair', 'is_blocked_item', 'social_target_visible', 'is_room_member', 'social_has_contact', 'social_rate', 'social_target',
    'social_target_author', 'social_touch', 'room_open', 'room_add', 'member_verify_mail', 'verify_doc_review',
    'member_set_adult', 'mod_resolve'];
  f record;
begin
  for f in select p.oid::regprocedure as sig, p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and p.proname = any (client_fns || view_fns || server_fns) loop
    execute format('revoke all on function %s from public, anon, authenticated', f.sig);
    execute format('grant execute on function %s to service_role', f.sig);
    if f.proname = any (client_fns || view_fns) then execute format('grant execute on function %s to authenticated', f.sig); end if;
  end loop;
end $$;
