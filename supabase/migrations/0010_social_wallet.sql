-- ============================================================
-- 한대장 — 커뮤니티 ② 토큰 지갑 · 티켓 · 결제 · 적립 심사 (2026-11-28 개발자 지시)
-- ------------------------------------------------------------
-- 0009 를 먼저 넣는다(머리말의 접근 규칙이 여기에도 그대로다 — 읽기는 자기 행·창, 쓰기는 함수로만).
--
-- 토큰 = 앱 안의 돈 한 종류. 장부에서는 **산 것(paid)** 과 **받은 것(free)** 을 따로 적는다
--   (환불은 산 것만 · 쓸 때는 받은 것부터 나간다).
-- 티켓 = **그 글에 지원·신청하는 값**. 🔴 값은 **올리는 사람이 정한다**(2026-12-04 개발자 지시 「티켓 가격은 올리는 사람이 정하는 걸로」
--   · 팀원 모집 글 · 과팅·학팅 글 · 「팀 구해요」 카드 — 0 ~ token_prices 'price.max'). 지갑에 쌓아 두는 티켓·'토큰으로 티켓 사기'는 없다.
--   신청할 때 그 값만큼 토큰을 **맡겨 두고**(hold) 상대가 받아 주면 쓰이고, 거절·무응답이면 돌아온다.
--   쓰인 토큰은 **사라진다** — 올린 사람에게 가지 않는다(⑤ · 같은 날 개발자 결정 「사라진다」).
--   종류마다 **매주 무료 횟수**가 있다(ticket_kinds.weekly_free) — 남아 있으면 값이 얼마든 토큰 대신 그것부터 쓴다. 쌓이지 않고 주마다 새로 센다.
--
-- 🔴 되돌리지 말 것
--   ① 장부(token_ledger)는 **덧붙이기만** 한다. 고치거나 지우는 길이 없다 — 접수 증빙 표(0003)와 같은 원칙.
--      학생은 자기 줄을 읽기만 한다. 넣는 것은 이 파일의 함수뿐이다.
--   ② 잔액은 0 아래로 못 내려간다(CHECK). 모자라면 함수가 'no_tokens' 로 멈춘다.
--   ③ 같은 적립이 두 번 와도 한 번만 적는다(idem 칸이 unique).
--   ④ 🔴 **결제는 서버가 결제사에 직접 물어 본 뒤에만** 적립한다(order_paid — service_role 만).
--      앱이 "결제했다"고 말하는 것은 믿지 않는다. 금액도 서버가 가진 값과 같아야 한다.
--   ⑤ 🔴 토큰은 **우리 서비스에서만** 쓴다. 남의 가게 물건을 사거나 학생끼리 주고받는 길을 만들지 말 것
--      — 그 순간 전자금융거래법의 선불전자지급수단이 된다(docs/designs/social.md 「법」).
--      질문 현상금·후기 열람 몫처럼 다른 학생에게 가는 토큰은 전부 **받은 것(free)** 으로만 적는다(환불 대상이 아니다).
--   ⑥ 값(token_prices · earn_rules · token_packs)은 이 표가 정본이다. 앱은 읽어서 보여 주기만 한다.
--      바꾸려면 대시보드에서 표의 숫자를 고친다(앱을 다시 올릴 필요가 없다).
-- ============================================================

-- ------------------------------------------------------------
-- 1. 표
-- ------------------------------------------------------------
create table if not exists public.wallets (
  user_id     uuid primary key references auth.users on delete cascade,
  paid        integer not null default 0 check (paid >= 0),
  free        integer not null default 0 check (free >= 0),
  updated_at  timestamptz not null default now()
);

create table if not exists public.token_ledger (
  id          bigint generated always as identity primary key,
  user_id     uuid not null references auth.users on delete cascade,
  d_paid      integer not null default 0,
  d_free      integer not null default 0,
  reason      text not null,          -- 'earn:<규칙>' · 'spend:<값 이름>' · 'buy' · 'refund' · 'revoke' · 'bounty' …
  ref         text,                   -- 무엇 때문인가('post:12' · 주문 번호 …)
  idem        text unique,            -- ③
  created_at  timestamptz not null default now()
);
create index if not exists token_ledger_user on public.token_ledger (user_id, id desc);
create index if not exists token_ledger_reason on public.token_ledger (user_id, reason, created_at);

-- 값표 셋 — ⑥
create table if not exists public.token_prices (
  key     text primary key,
  tokens  integer not null check (tokens >= 0),
  label   text not null
);
create table if not exists public.earn_rules (
  key      text primary key,
  tokens   integer not null check (tokens >= 0),
  per_day  integer not null default 0,    -- 하루 몇 번까지(0 = 상한 없음 — ref 하나에 한 번은 늘 지킨다)
  label    text not null
);
create table if not exists public.ticket_kinds (
  kind           text primary key,
  label          text not null,
  weekly_free    integer not null default 0 check (weekly_free >= 0),     -- 매주 토큰 없이 쓸 수 있는 횟수(쌓이지 않는다)
  default_price  integer not null default 0 check (default_price >= 0)    -- 글 쓰는 화면이 처음 골라 두는 값 · 'gating_open' 은 이 값이 곧 여는 값(서버가 정한다)
);
create table if not exists public.token_packs (
  key        text primary key,
  tokens     integer not null check (tokens > 0),
  price_krw  integer not null check (price_krw > 0),
  label      text not null,
  active     boolean not null default false   -- 🔴 값이 정해지고 결제가 열리기 전에는 꺼 둔다
);

-- 맡겨 둔 값 한 건 — 토큰(d_paid + d_free = price) 이거나 이번 주 무료 한 번(free_week). 돌려줄 때 **맡길 때 나간 그대로**(산 것·받은 것) 돌아간다.
create table if not exists public.ticket_holds (
  id          bigint generated always as identity primary key,
  user_id     uuid not null references auth.users on delete cascade,
  kind        text not null references public.ticket_kinds,
  ref_type    text not null,
  ref_id      bigint not null,
  price       integer not null check (price > 0),                 -- 신청한 순간 그 글의 값(뒤에 글의 값이 바뀌어도 이 줄은 그대로)
  d_paid      integer not null default 0 check (d_paid >= 0),
  d_free      integer not null default 0 check (d_free >= 0),
  free_week   text,                                                -- 무료 횟수로 냈으면 그 주('IYYY-IW')
  status      text not null default 'held' check (status in ('held', 'consumed', 'returned')),
  created_at  timestamptz not null default now(),
  settled_at  timestamptz,
  check ((free_week is not null and d_paid + d_free = 0) or (free_week is null and d_paid + d_free = price))
);
create index if not exists ticket_holds_user on public.ticket_holds (user_id, status);
-- 이번 주에 무료로 쓴 횟수(종류마다) — 주가 바뀌면 새 줄이라 저절로 0 부터다
create table if not exists public.ticket_free_uses (
  user_id  uuid not null references auth.users on delete cascade,
  week     text not null,
  kind     text not null references public.ticket_kinds,
  used     integer not null default 0 check (used >= 0),
  primary key (user_id, week, kind)
);

-- 한 번 값을 낸 것(후기 열람 · 프로필 보기 · 신청 준비 …) — 같은 것에 두 번 받지 않는다
create table if not exists public.unlocks (
  user_id     uuid not null references auth.users on delete cascade,
  key         text not null,
  ref         text not null,
  created_at  timestamptz not null default now(),
  primary key (user_id, key, ref)
);

-- 결제 주문 — ④
create table if not exists public.token_orders (
  id           text primary key,                  -- 결제사에 넘기는 주문 번호
  user_id      uuid not null references auth.users on delete cascade,
  pack         text not null,
  tokens       integer not null,
  amount_krw   integer not null,
  status       text not null default 'ready' check (status in ('ready', 'paid', 'refunded', 'failed')),
  payment_id   text unique,
  created_at   timestamptz not null default now(),
  paid_at      timestamptz,
  refunded_at  timestamptz
);
create index if not exists token_orders_user on public.token_orders (user_id, created_at desc);

-- 적립 심사 — 운영자가 보고 토큰을 준다(합격 증빙 · 영수증 · 링크 제보 · 틀린 정보 · 장소 제안)
create table if not exists public.earn_claims (
  id           bigint generated always as identity primary key,
  user_id      uuid not null references auth.users on delete cascade,
  kind         text not null check (kind in ('win_proof', 'receipt', 'link_tip', 'fix_report', 'map_suggest')),
  ref          text not null check (char_length(ref) between 1 and 300),   -- 공고 id · 가게 · 주소
  title        text check (title is null or char_length(title) <= 120),
  note         text check (note is null or char_length(note) <= 500),
  file_path    text,                       -- social-private/claims/<내 번호>/… · 🔴 심사가 끝나면 서버가 지운다
  status       text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  reason       text,
  tokens       integer not null default 0,
  created_at   timestamptz not null default now(),
  reviewed_at  timestamptz,
  unique (user_id, kind, ref)
);
create index if not exists earn_claims_pending on public.earn_claims (status, created_at);

-- 확인된 배지 — 합격 증빙이 승인되면 생긴다(팀 구직 카드의 「수상 인증」 · 「인증 후기」 자격)
create table if not exists public.member_badges (
  id          bigint generated always as identity primary key,
  user_id     uuid not null references auth.users on delete cascade,
  kind        text not null check (kind in ('win')),
  ref         text not null,
  title       text,
  created_at  timestamptz not null default now(),
  unique (user_id, kind, ref)
);

-- 친구 초대 — 초대받은 사람이 학교 확인을 끝낸 뒤 초대한 사람의 닉네임을 적는다(한 번)
create table if not exists public.member_invites (
  invitee     uuid primary key references auth.users on delete cascade,
  inviter     uuid not null references auth.users on delete cascade,
  created_at  timestamptz not null default now()
);

-- ------------------------------------------------------------
-- 2. 값 — 🔴 전부 **가정값**이다. 켜기 전에 개발자가 대시보드에서 고친다(docs/designs/social.md 「값」).
-- ------------------------------------------------------------
insert into public.token_prices (key, tokens, label) values
  ('price.max',         20, '올리는 사람이 정할 수 있는 가장 큰 값'),
  ('apply.prep',         1, '공고 신청 준비'),
  ('essay.draft',        6, 'AI 지원서 초안'),
  ('review.read',        3, '합격 후기 열람'),
  ('profile.peek',       2, '과팅 프로필 더 보기'),
  ('match.extra',        5, '과팅 매칭 추가 신청'),
  ('post.bump',          3, '글 끌어올리기'),
  ('nick.change',       10, '닉네임 바꾸기')
on conflict (key) do nothing;

insert into public.earn_rules (key, tokens, per_day, label) values
  ('welcome',            5, 0, '첫 로그인'),
  ('verify.done',       30, 0, '학교 확인 완료'),
  ('post.best',         10, 1, '베스트 글'),
  ('answer.accepted',    3, 5, '채택된 답변'),
  ('review.write',      15, 2, '합격 후기 작성'),
  ('review.read_share',  1, 20, '내 후기가 열람됨'),
  ('win.proof',         20, 0, '합격 인증'),
  ('map.review',         2, 5, '가게 리뷰(별점+글)'),
  ('map.review_visit',   5, 3, '방문 인증 리뷰'),
  ('map.suggest',        5, 0, '장소 제안 채택'),
  ('link.tip',          10, 0, '새 공고·게시판 링크 제보 채택'),
  ('fix.report',         3, 0, '틀린 정보 알리기 확인'),
  ('invite',            10, 0, '친구 초대'),
  ('team.done',          5, 0, '팀 활동 완료')
on conflict (key) do nothing;

insert into public.ticket_kinds (kind, label, weekly_free, default_price) values
  ('team_apply',  '팀 지원', 2, 2),
  ('team_scout',  '팀 영입 제안', 1, 3),
  ('gating_open', '과팅 글 열기', 1, 5),
  ('gating_join', '과팅 참가 신청', 1, 5)
on conflict (kind) do nothing;

-- 묶음 — 꺼 둔 채로 넣는다(active=false). 값·이름은 개발자가 정해 켠다.
insert into public.token_packs (key, tokens, price_krw, label, active) values
  ('pack_s', 30, 3000, '토큰 30개', false),
  ('pack_m', 55, 5000, '토큰 55개', false),
  ('pack_l', 120, 10000, '토큰 120개', false)
on conflict (key) do nothing;

-- ------------------------------------------------------------
-- 3. 장부 함수 (서버 안에서만)
-- ------------------------------------------------------------
create or replace function public.token_price(p_key text) returns integer
  language plpgsql stable security definer set search_path = public as $$
declare n integer;
begin
  select tokens into n from public.token_prices where key = p_key;
  if not found then raise exception 'no_price'; end if;
  return n;
end;
$$;

-- 더하기 — 같은 idem 이 이미 있으면 아무것도 안 하고 false.
create or replace function public.wallet_add(p_uid uuid, p_paid integer, p_free integer, p_reason text, p_ref text, p_idem text) returns boolean
  language plpgsql security definer set search_path = public as $$
begin
  if coalesce(p_paid, 0) < 0 or coalesce(p_free, 0) < 0 then raise exception 'bad_amount'; end if;
  if coalesce(p_paid, 0) = 0 and coalesce(p_free, 0) = 0 then return false; end if;
  begin
    insert into public.token_ledger (user_id, d_paid, d_free, reason, ref, idem)
      values (p_uid, coalesce(p_paid, 0), coalesce(p_free, 0), p_reason, p_ref, p_idem);
  exception when unique_violation then
    return false;
  end;
  insert into public.wallets (user_id, paid, free) values (p_uid, coalesce(p_paid, 0), coalesce(p_free, 0))
    on conflict (user_id) do update set paid = public.wallets.paid + excluded.paid,
      free = public.wallets.free + excluded.free, updated_at = now();
  return true;
end;
$$;

-- 쓰기 — 받은 것(free)부터 나간다. 모자라면 'no_tokens'.
create or replace function public.wallet_spend(p_uid uuid, p_amount integer, p_reason text, p_ref text, p_idem text) returns void
  language plpgsql security definer set search_path = public as $$
declare w public.wallets; use_free integer; use_paid integer;
begin
  if p_amount is null or p_amount < 0 then raise exception 'bad_amount'; end if;
  if p_amount = 0 then return; end if;
  insert into public.wallets (user_id) values (p_uid) on conflict (user_id) do nothing;
  select * into w from public.wallets where user_id = p_uid for update;
  if w.paid + w.free < p_amount then raise exception 'no_tokens'; end if;
  use_free := least(w.free, p_amount);
  use_paid := p_amount - use_free;
  insert into public.token_ledger (user_id, d_paid, d_free, reason, ref, idem)
    values (p_uid, -use_paid, -use_free, 'spend:' || p_reason, p_ref, p_idem);
  update public.wallets set paid = paid - use_paid, free = free - use_free, updated_at = now() where user_id = p_uid;
end;
$$;

-- 적립 — 규칙표의 값만큼. ref 하나에 한 번 · 하루 상한. 준 개수를 돌려준다(0 = 안 줌).
create or replace function public.earn_grant(p_uid uuid, p_rule text, p_ref text) returns integer
  language plpgsql security definer set search_path = public as $$
declare r public.earn_rules; n integer;
begin
  select * into r from public.earn_rules where key = p_rule;
  if not found or r.tokens = 0 then return 0; end if;
  if r.per_day > 0 then
    select count(*) into n from public.token_ledger
      where user_id = p_uid and reason = 'earn:' || p_rule and created_at > now() - interval '24 hours';
    if n >= r.per_day then return 0; end if;
  end if;
  if public.wallet_add(p_uid, 0, r.tokens, 'earn:' || p_rule, p_ref, 'earn:' || p_rule || ':' || p_uid::text || ':' || coalesce(p_ref, '')) then
    return r.tokens;
  end if;
  return 0;
end;
$$;

-- 거두기 — 신고로 내려간 글로 받은 토큰. 이미 써 버렸으면 남은 만큼만.
create or replace function public.earn_revoke(p_uid uuid, p_type text, p_id text) returns void
  language plpgsql security definer set search_path = public as $$
declare got integer; w public.wallets; take integer; key text := p_type || ':' || p_id;
begin
  select coalesce(sum(d_free), 0) into got from public.token_ledger
    where user_id = p_uid and ref = key and reason like 'earn:%';
  if got <= 0 then return; end if;
  if exists (select 1 from public.token_ledger where idem = 'revoke:' || p_uid::text || ':' || key) then return; end if;
  select * into w from public.wallets where user_id = p_uid for update;
  take := least(got, coalesce(w.free, 0));
  insert into public.token_ledger (user_id, d_free, reason, ref, idem)
    values (p_uid, -take, 'revoke', key, 'revoke:' || p_uid::text || ':' || key);
  update public.wallets set free = free - take, updated_at = now() where user_id = p_uid;
end;
$$;

-- 한 번 값 내기 — 이미 냈으면 그냥 지나간다. 새로 냈으면 true.
create or replace function public.unlock_pay(p_uid uuid, p_key text, p_ref text) returns boolean
  language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from public.unlocks where user_id = p_uid and key = p_key and ref = p_ref) then return false; end if;
  perform public.wallet_spend(p_uid, public.token_price(p_key), p_key, p_ref, null);
  insert into public.unlocks (user_id, key, ref) values (p_uid, p_key, p_ref);
  return true;
end;
$$;

-- 올리는 사람이 정한 값이 받아들일 수 있는 값인가 — 0(값 없음) ~ 'price.max'. 정리한 값을 돌려준다.
create or replace function public.ticket_price_ok(p_price integer) returns integer
  language plpgsql stable security definer set search_path = public as $$
begin
  if p_price is null or p_price < 0 or p_price > public.token_price('price.max') then raise exception 'bad_price'; end if;
  return p_price;
end;
$$;

-- 종류의 기본값('gating_open' 은 이 값이 곧 글 여는 값이다)
create or replace function public.ticket_default_price(p_kind text) returns integer
  language plpgsql stable security definer set search_path = public as $$
declare n integer;
begin
  select default_price into n from public.ticket_kinds where kind = p_kind;
  if not found then raise exception 'bad_kind'; end if;
  return n;
end;
$$;

-- 값 맡기기 — 값이 0 이면 맡길 것이 없다(null). 이번 주 무료 횟수가 남았으면 그것부터, 아니면 토큰(받은 것부터).
-- 모자라면 'no_tokens'. 맡긴 토큰은 이 순간 잔액에서 빠진다(장부 'hold:종류') — 같은 토큰으로 두 군데에 신청할 수 없다.
create or replace function public.ticket_hold(p_uid uuid, p_kind text, p_price integer, p_ref_type text, p_ref_id bigint) returns bigint
  language plpgsql security definer set search_path = public as $$
declare hid bigint; k public.ticket_kinds; w public.wallets; use_free integer; use_paid integer; wk text := to_char(now(), 'IYYY-IW');
begin
  select * into k from public.ticket_kinds where kind = p_kind;
  if not found then raise exception 'bad_kind'; end if;
  if p_price is null or p_price < 0 then raise exception 'bad_price'; end if;
  if p_price = 0 then return null; end if;
  if k.weekly_free > 0 then
    insert into public.ticket_free_uses (user_id, week, kind, used) values (p_uid, wk, p_kind, 1)
      on conflict (user_id, week, kind) do update set used = public.ticket_free_uses.used + 1
      where public.ticket_free_uses.used < k.weekly_free;
    if found then
      insert into public.ticket_holds (user_id, kind, ref_type, ref_id, price, free_week)
        values (p_uid, p_kind, p_ref_type, p_ref_id, p_price, wk) returning id into hid;
      return hid;
    end if;
  end if;
  insert into public.wallets (user_id) values (p_uid) on conflict (user_id) do nothing;
  select * into w from public.wallets where user_id = p_uid for update;
  if w.paid + w.free < p_price then raise exception 'no_tokens'; end if;
  use_free := least(w.free, p_price);
  use_paid := p_price - use_free;
  insert into public.ticket_holds (user_id, kind, ref_type, ref_id, price, d_paid, d_free)
    values (p_uid, p_kind, p_ref_type, p_ref_id, p_price, use_paid, use_free) returning id into hid;
  insert into public.token_ledger (user_id, d_paid, d_free, reason, ref, idem)
    values (p_uid, -use_paid, -use_free, 'hold:' || p_kind, p_ref_type || ':' || p_ref_id::text, 'hold:' || hid::text);
  update public.wallets set paid = paid - use_paid, free = free - use_free, updated_at = now() where user_id = p_uid;
  return hid;
end;
$$;

-- 정산 — consumed: 맡긴 값이 쓰인다(사라진다 · 누구에게도 가지 않는다 ⑤). returned: 맡길 때 나간 그대로 돌아온다.
-- 무료 횟수로 낸 것은 같은 주 안에 돌아올 때만 횟수를 되살린다(주가 지났으면 이미 새 주다).
create or replace function public.ticket_settle(p_hold bigint, p_outcome text) returns void
  language plpgsql security definer set search_path = public as $$
declare h public.ticket_holds;
begin
  if p_hold is null then return; end if;
  if p_outcome not in ('consumed', 'returned') then raise exception 'bad_outcome'; end if;
  select * into h from public.ticket_holds where id = p_hold for update;
  if not found or h.status <> 'held' then return; end if;
  update public.ticket_holds set status = p_outcome, settled_at = now() where id = p_hold;
  if p_outcome <> 'returned' then return; end if;
  if h.free_week is not null then
    update public.ticket_free_uses set used = greatest(used - 1, 0)
      where user_id = h.user_id and kind = h.kind and week = h.free_week and h.free_week = to_char(now(), 'IYYY-IW');
    return;
  end if;
  insert into public.token_ledger (user_id, d_paid, d_free, reason, ref, idem)
    values (h.user_id, h.d_paid, h.d_free, 'release:' || h.kind, h.ref_type || ':' || h.ref_id::text, 'release:' || h.id::text);
  insert into public.wallets (user_id, paid, free) values (h.user_id, h.d_paid, h.d_free)
    on conflict (user_id) do update set paid = public.wallets.paid + excluded.paid, free = public.wallets.free + excluded.free, updated_at = now();
end;
$$;

-- ------------------------------------------------------------
-- 4. 학생이 부르는 함수
-- ------------------------------------------------------------

-- 지갑 한 번에 — 잔액 · 맡겨 둔 값 · 종류마다 이번 주 무료 횟수가 몇 번 남았나 · 값표 · 묶음
create or replace function public.wallet_me() returns json
  language plpgsql stable security definer set search_path = public as $$
declare uid uuid := public.social_uid(); w public.wallets;
begin
  select * into w from public.wallets where user_id = uid;
  return json_build_object(
    'paid', coalesce(w.paid, 0), 'free', coalesce(w.free, 0),
    'held', (select count(*) from public.ticket_holds where user_id = uid and status = 'held'),
    'held_tokens', (select coalesce(sum(d_paid + d_free), 0) from public.ticket_holds where user_id = uid and status = 'held'),
    'kinds', (select coalesce(json_agg(json_build_object('kind', k.kind, 'label', k.label, 'weekly_free', k.weekly_free,
                'default_price', k.default_price,
                'free_left', greatest(k.weekly_free - coalesce((select u.used from public.ticket_free_uses u
                   where u.user_id = uid and u.kind = k.kind and u.week = to_char(now(), 'IYYY-IW')), 0), 0)) order by k.kind), '[]'::json)
              from public.ticket_kinds k),
    'prices', (select coalesce(json_object_agg(key, tokens), '{}'::json) from public.token_prices),
    'earn', (select coalesce(json_agg(json_build_object('key', key, 'tokens', tokens, 'per_day', per_day, 'label', label) order by tokens desc, key), '[]'::json)
             from public.earn_rules where tokens > 0),
    'packs', (select coalesce(json_agg(json_build_object('key', key, 'tokens', tokens, 'price_krw', price_krw, 'label', label) order by price_krw), '[]'::json)
              from public.token_packs where active),
    'badges', (select count(*) from public.member_badges where user_id = uid)
  );
end;
$$;

-- 앱 안에서 도는 기능의 값 내기(공고 신청 준비 · AI 초안). 여기서 열 수 있는 값 이름은 이 둘뿐이다 —
-- 후기 열람·프로필 보기는 대상이 맞는지 서버가 봐야 해서 자기 함수가 따로 있다(0011 · 0013).
create or replace function public.token_unlock(p_key text, p_ref text) returns boolean
  language plpgsql security definer set search_path = public as $$
declare uid uuid := public.social_uid();
begin
  if p_key not in ('apply.prep', 'essay.draft') then raise exception 'bad_key'; end if;
  if p_ref is null or char_length(p_ref) not between 1 and 120 then raise exception 'bad_ref'; end if;
  -- 로그인만 한 학생도 신청 준비를 몇 번은 쓸 수 있게 — 첫 로그인 적립(계정에 한 번 · 값은 earn_rules 'welcome').
  -- 🔴 이 값은 AI 초안 값보다 작아야 한다(학교 확인 없는 계정이 돈 드는 기능을 쓰게 된다 — 관문이 잰다).
  perform public.earn_grant(uid, 'welcome', 'once');
  return public.unlock_pay(uid, p_key, p_ref);
end;
$$;

-- 결제 주문 만들기 — 금액은 서버 표에서 온다. 성인 확인을 마친 회원만(미성년 결제는 취소될 수 있다).
create or replace function public.order_create(p_pack text) returns json
  language plpgsql security definer set search_path = public as $$
declare m public.members := public.member_need(); p public.token_packs; oid text;
begin
  if m.adult_at is null then raise exception 'need_adult'; end if;
  select * into p from public.token_packs where key = p_pack and active;
  if not found then raise exception 'bad_pack'; end if;
  if (select count(*) from public.token_orders where user_id = m.user_id and created_at > now() - interval '1 hour') >= 10 then
    raise exception 'rate:orders';
  end if;
  oid := 'ord_' || replace(gen_random_uuid()::text, '-', '');
  insert into public.token_orders (id, user_id, pack, tokens, amount_krw) values (oid, m.user_id, p.key, p.tokens, p.price_krw);
  return json_build_object('order_id', oid, 'amount', p.price_krw, 'tokens', p.tokens, 'name', p.label);
end;
$$;

-- 적립 심사 신청 — 증빙 사진은 social-private/claims/<내 번호>/… 에 먼저 올린다
create or replace function public.claim_submit(p_kind text, p_ref text, p_title text, p_note text, p_path text) returns bigint
  language plpgsql security definer set search_path = public as $$
declare m public.members := public.member_need(); rid bigint;
begin
  if p_path is not null and p_path not like 'claims/' || m.user_id::text || '/%' then raise exception 'bad_path'; end if;
  if p_kind in ('win_proof', 'receipt') and p_path is null then raise exception 'need_file'; end if;
  perform public.social_rate('public.earn_claims', 'user_id', m.user_id, 10, 'claims');
  begin
    insert into public.earn_claims (user_id, kind, ref, title, note, file_path)
      values (m.user_id, p_kind, btrim(p_ref), nullif(btrim(coalesce(p_title, '')), ''), nullif(btrim(coalesce(p_note, '')), ''), p_path)
      returning id into rid;
  exception when unique_violation then
    raise exception 'claim_exists';
  end;
  return rid;
end;
$$;

-- 친구 초대 — 학교 확인을 끝낸 지 14일 안에, 한 번. 초대한 사람에게 토큰.
create or replace function public.invite_use(p_nickname text) returns void
  language plpgsql security definer set search_path = public as $$
declare m public.members := public.member_need(); who uuid;
begin
  if m.verified_at < now() - interval '14 days' then raise exception 'invite_late'; end if;
  select user_id into who from public.members where lower(nickname) = lower(btrim(coalesce(p_nickname, '')));
  if who is null then raise exception 'not_found'; end if;
  if who = m.user_id then raise exception 'own_target'; end if;
  begin
    insert into public.member_invites (invitee, inviter) values (m.user_id, who);
  exception when unique_violation then
    raise exception 'invite_used';
  end;
  -- 한 사람이 한 달에 받는 초대 적립은 열 번까지
  if (select count(*) from public.member_invites where inviter = who and created_at > now() - interval '30 days') <= 10 then
    -- 장부의 ref 는 초대한 사람이 읽는다 — 초대받은 사람의 계정 번호를 그대로 적지 않는다(리뷰 14번)
    perform public.earn_grant(who, 'invite', md5(m.user_id::text));
  end if;
end;
$$;

-- ------------------------------------------------------------
-- 5. 서버만 부르는 함수
-- ------------------------------------------------------------

-- 결제 확정 — 워커가 결제사에 직접 물어 '결제됨 · 이 금액'을 확인한 뒤에만 부른다. ④
create or replace function public.order_paid(p_order text, p_payment text, p_amount integer) returns text
  language plpgsql security definer set search_path = public as $$
declare o public.token_orders;
begin
  perform public.social_service_only();
  select * into o from public.token_orders where id = p_order for update;
  if not found then raise exception 'not_found'; end if;
  if o.status = 'paid' then return 'already'; end if;
  if o.status <> 'ready' then raise exception 'bad_status'; end if;
  if p_amount is distinct from o.amount_krw then
    update public.token_orders set status = 'failed' where id = p_order;
    return 'amount_mismatch';
  end if;
  update public.token_orders set status = 'paid', payment_id = p_payment, paid_at = now() where id = p_order;
  perform public.wallet_add(o.user_id, o.tokens, 0, 'buy', o.id, 'buy:' || o.id);
  return 'paid';
end;
$$;

-- 환불 — 그 주문으로 산 토큰이 **그대로 남아 있을 때만**(산 것 잔액이 그만큼 있어야 한다).
-- 결제사 쪽 취소는 워커가 이 함수가 'refunded' 를 돌려준 뒤에 한다.
create or replace function public.order_refund(p_order text) returns text
  language plpgsql security definer set search_path = public as $$
declare o public.token_orders; w public.wallets;
begin
  perform public.social_service_only();
  select * into o from public.token_orders where id = p_order for update;
  if not found then raise exception 'not_found'; end if;
  if o.status <> 'paid' then return 'not_paid'; end if;
  select * into w from public.wallets where user_id = o.user_id for update;
  if coalesce(w.paid, 0) < o.tokens then return 'used'; end if;
  insert into public.token_ledger (user_id, d_paid, reason, ref, idem) values (o.user_id, -o.tokens, 'refund', o.id, 'refund:' || o.id);
  update public.wallets set paid = paid - o.tokens, updated_at = now() where user_id = o.user_id;
  update public.token_orders set status = 'refunded', refunded_at = now() where id = p_order;
  return 'refunded';
end;
$$;

-- 적립 심사 — 운영자. 승인하면 규칙표의 값만큼 준다. 합격 증빙이면 배지도 만든다.
create or replace function public.claim_review(p_id bigint, p_ok boolean, p_reason text) returns text
  language plpgsql security definer set search_path = public as $$
declare c public.earn_claims; path text; rule text; got integer := 0;
begin
  perform public.social_service_only();
  select * into c from public.earn_claims where id = p_id for update;
  if not found then raise exception 'not_found'; end if;
  if c.status <> 'pending' then raise exception 'already_answered'; end if;
  path := c.file_path;
  if p_ok then
    rule := case c.kind when 'win_proof' then 'win.proof' when 'receipt' then 'map.review_visit'
                        when 'link_tip' then 'link.tip' when 'fix_report' then 'fix.report' else 'map.suggest' end;
    got := public.earn_grant(c.user_id, rule, 'claim:' || c.id::text);
    if c.kind = 'win_proof' then
      insert into public.member_badges (user_id, kind, ref, title) values (c.user_id, 'win', c.ref, c.title)
        on conflict (user_id, kind, ref) do nothing;
    end if;
  end if;
  update public.earn_claims set status = case when p_ok then 'approved' else 'rejected' end, tokens = got,
    reason = nullif(btrim(coalesce(p_reason, '')), ''), reviewed_at = now(), file_path = null where id = p_id;
  return path;   -- 워커가 이 사진을 Storage 에서 지운다
end;
$$;

-- 서버가 직접 확인한 적립(예: 지도 리뷰 — 지도 서버가 리뷰를 받은 뒤)
create or replace function public.earn_grant_server(p_uid uuid, p_rule text, p_ref text) returns integer
  language plpgsql security definer set search_path = public as $$
begin
  perform public.social_service_only();
  if not public.is_member(p_uid) then return 0; end if;
  return public.earn_grant(p_uid, p_rule, p_ref);
end;
$$;

-- ------------------------------------------------------------
-- 6. 권한
-- ------------------------------------------------------------
alter table public.wallets enable row level security;
alter table public.token_ledger enable row level security;
alter table public.token_prices enable row level security;
alter table public.earn_rules enable row level security;
alter table public.ticket_kinds enable row level security;
alter table public.token_packs enable row level security;
alter table public.ticket_holds enable row level security;
alter table public.ticket_free_uses enable row level security;
alter table public.unlocks enable row level security;
alter table public.token_orders enable row level security;
alter table public.earn_claims enable row level security;
alter table public.member_badges enable row level security;
alter table public.member_invites enable row level security;

revoke all on table public.wallets, public.token_ledger, public.token_prices, public.earn_rules, public.ticket_kinds,
  public.token_packs, public.ticket_holds, public.ticket_free_uses, public.unlocks, public.token_orders,
  public.earn_claims, public.member_badges, public.member_invites
  from public, anon, authenticated;

-- 자기 행 읽기만 (① 넣기·고치기·지우기 정책은 만들지 않는다)
grant select on table public.wallets, public.token_ledger, public.ticket_holds, public.unlocks,
  public.token_orders, public.earn_claims, public.member_badges to authenticated;
drop policy if exists "지갑 자기 행 읽기" on public.wallets;
create policy "지갑 자기 행 읽기" on public.wallets for select to authenticated using (auth.uid() = user_id);
drop policy if exists "장부 자기 줄 읽기" on public.token_ledger;
create policy "장부 자기 줄 읽기" on public.token_ledger for select to authenticated using (auth.uid() = user_id);
drop policy if exists "맡긴 값 자기 행 읽기" on public.ticket_holds;
create policy "맡긴 값 자기 행 읽기" on public.ticket_holds for select to authenticated using (auth.uid() = user_id);
drop policy if exists "값 낸 것 자기 행 읽기" on public.unlocks;
create policy "값 낸 것 자기 행 읽기" on public.unlocks for select to authenticated using (auth.uid() = user_id);
drop policy if exists "주문 자기 행 읽기" on public.token_orders;
create policy "주문 자기 행 읽기" on public.token_orders for select to authenticated using (auth.uid() = user_id);
drop policy if exists "심사 자기 행 읽기" on public.earn_claims;
create policy "심사 자기 행 읽기" on public.earn_claims for select to authenticated using (auth.uid() = user_id);
drop policy if exists "배지 자기 행 읽기" on public.member_badges;
create policy "배지 자기 행 읽기" on public.member_badges for select to authenticated using (auth.uid() = user_id);

do $$
declare
  client_fns text[] := array['wallet_me', 'token_unlock', 'order_create',
    'claim_submit', 'invite_use'];
  view_fns text[] := array[]::text[];
  server_fns text[] := array['token_price', 'wallet_add', 'wallet_spend', 'earn_grant', 'earn_revoke', 'unlock_pay',
    'ticket_price_ok', 'ticket_default_price', 'ticket_hold', 'ticket_settle', 'order_paid', 'order_refund', 'claim_review', 'earn_grant_server'];
  f record;
begin
  for f in select p.oid::regprocedure as sig, p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and p.proname = any (client_fns || view_fns || server_fns) loop
    execute format('revoke all on function %s from public, anon, authenticated', f.sig);
    execute format('grant execute on function %s to service_role', f.sig);
    if f.proname = any (client_fns || view_fns) then execute format('grant execute on function %s to authenticated', f.sig); end if;
  end loop;
end $$;
