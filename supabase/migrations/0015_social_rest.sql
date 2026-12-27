-- ============================================================
-- 한대장 — 커뮤니티 서버 남은 몫 (2026-12-27 개발자 「네」 · docs/designs/social.md 13-4 차례 4)
-- ------------------------------------------------------------
-- 0009 ~ 0014 를 먼저 넣는다(번호 순서대로 일곱 파일). 접근 규칙은 그대로 — 읽기는 창, 쓰기는 함수 · 학생에게 표 쓰기 권한 없음 · 새 함수는 끝 권한 블록에.
--
--   ① 영입 제안에 맡을 역할(team_scout 넷째 인자) — 전에는 역할 자리를 둔 글에서 받으면 총원만 차고 역할 자리는 비어 보였다
--   ② 주선자가 거절한 사람(host_declined)은 다른 팀원의 초대로도 · 부르기 링크로도 못 들어온다 — 주선자 본인의 닉네임 초대만 된다
--      (0014 까지는 「앉은 팀의 결정」으로 열어 두었다 — 개발자가 막기로 했다). 까닭은 여전히 가린다(cannot_invite · 빈 답 · cannot_join)
--   ③ 틀린 코드 시도 상한 — 초대 코드 하루 10번 · 부르기 링크 하루 30번(rate:codes)
--      🔴 틀렸을 때 raise 로 끝내면 적어 둔 시도까지 되돌려져 상한이 영영 안 걸린다 — invite_use_code 는 없는 코드면 오류 대신 글자 'not_found' 를 돌려준다
--   ④ 환불 — 요청 뒤 토큰을 써 버린 주문을 운영자가 누르면(used) 요청 표시를 지운다(운영자 목록에서 빠지고 · 학생은 토큰이 다시 모이면 또 요청할 수 있다)
--   ⑤ 지갑에 이번 달 받음·씀(한국 달 · 이번 달 안에 맡겼다 돌려받은 짝은 뺀다)
-- ============================================================

-- ------------------------------------------------------------
-- 1. 틀린 코드 시도 장부 — 학생은 읽지도 쓰지도 못한다 · 하루 지난 줄은 다음 시도 때 지운다
-- ------------------------------------------------------------
create table if not exists public.social_code_tries (
  id          bigint generated always as identity primary key,
  user_id     uuid not null references auth.users on delete cascade,
  kind        text not null check (kind in ('invite', 'join')),
  created_at  timestamptz not null default now()
);
create index if not exists social_code_tries_user on public.social_code_tries (user_id, kind, created_at);
create index if not exists social_code_tries_when on public.social_code_tries (created_at);
alter table public.social_code_tries enable row level security;
revoke all on table public.social_code_tries from public, anon, authenticated;

-- 지난 24시간에 틀린 횟수가 상한이면 멈춘다(코드가 있는지 보기 **전에** 부른다). 같은 사람의 동시 요청은 줄을 세운다(함께 세어 상한을 넘지 않게). 서버만.
create or replace function public.social_code_gate(p_uid uuid, p_kind text, p_max integer) returns void
  language plpgsql security definer set search_path = public as $$
begin
  perform pg_advisory_xact_lock(hashtextextended('code:' || p_kind || ':' || p_uid::text, 0));
  if (select count(*) from public.social_code_tries where user_id = p_uid and kind = p_kind and created_at > now() - interval '24 hours') >= p_max then
    raise exception 'rate:codes';
  end if;
end;
$$;
-- 틀린 것 하나 적기. 🔴 부른 함수가 그 뒤에 raise 하면 이 줄도 되돌려진다 — 값으로 답하고 끝낸다. 서버만.
create or replace function public.social_code_miss(p_uid uuid, p_kind text) returns void
  language plpgsql security definer set search_path = public as $$
begin
  delete from public.social_code_tries where created_at < now() - interval '24 hours';
  insert into public.social_code_tries (user_id, kind) values (p_uid, p_kind);
end;
$$;

-- ------------------------------------------------------------
-- 2. 영입 제안 — 0012 의 team_scout 에 맡을 역할. 🔴 인자 꼴이 바뀌므로 옛 3인자를 지운다
--    역할 규칙은 지원(0014 team_apply)과 같다: 그 글의 역할만(bad_role) · 역할 자리를 둔 글은 꼭 골라야(bad_role) · 다 찬 역할은 role_full
-- ------------------------------------------------------------
drop function if exists public.team_scout(bigint, bigint, text);
create or replace function public.team_scout(p_post bigint, p_card bigint, p_message text, p_role text default null) returns bigint
  language plpgsql security definer set search_path = public as $$
declare m public.members := public.member_need(); p public.team_posts; c public.team_cards; oid bigint; hid bigint;
  v_role text := nullif(btrim(coalesce(p_role, '')), '');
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
  if v_role is not null and not (v_role = any (p.roles)) then raise exception 'bad_role'; end if;
  if v_role is null and exists (select 1 from public.team_post_roles r where r.post_id = p_post) then raise exception 'bad_role'; end if;
  if v_role is not null and exists (select 1 from public.team_post_roles r where r.post_id = p_post and r.role = v_role and r.joined >= r.need) then
    raise exception 'role_full';
  end if;
  if public.social_has_contact(coalesce(p_message, ''), true) then raise exception 'contact'; end if;
  hid := public.ticket_hold(m.user_id, 'team_scout', c.price, 'team_post', p_post);
  insert into public.team_offers (kind, post_id, from_user, to_user, message, hold_id, role)
    values ('scout', p_post, m.user_id, c.user_id, nullif(btrim(coalesce(p_message, '')), ''), hid, v_role) returning id into oid;
  return oid;
end;
$$;

-- ------------------------------------------------------------
-- 3. 과팅 — 주선자가 거절한 사람은 다른 길로도 못 들어온다(② · 같은 서명으로 덮어쓴다 · 나머지는 0014 그대로)
-- ------------------------------------------------------------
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
  begin
    if who is null or public.is_blocked_pair(g.user_id, who) then raise exception 'x'; end if;
    -- 주선자가 거절한 사람 — 주선자 본인의 초대만 된다(마음을 바꾼 것)
    if p.author <> g.user_id and exists (select 1 from public.gating_seats where post_id = p_post and user_id = who and host_declined) then raise exception 'x'; end if;
    perform public.gating_check_seat(p, who, me.side);
  exception when others then
    raise exception 'cannot_invite';
  end;
  if (select count(*) from public.gating_seats where post_id = p_post and side = me.side and status in ('joined', 'invited')) >= p.size then
    raise exception 'side_full';
  end if;
  insert into public.gating_seats (post_id, side, user_id, status, invited_by, expires_at) values (p_post, me.side, who, 'invited', g.user_id, now() + interval '72 hours')
    on conflict (post_id, user_id) do update set side = excluded.side, status = 'invited', invited_by = excluded.invited_by,
      expires_at = excluded.expires_at, ended = null
      where public.gating_seats.status in ('declined', 'left')
    returning id into sid;
  if sid is null then raise exception 'seat_exists'; end if;
  return sid;
end;
$$;

-- 링크를 연 친구에게 알려 주기 — ② 주선자가 거절한 사람에게는 빈 답 · ③ 빈 답이면 시도 하나를 적는다(어느 까닭이든 똑같이 — 까닭을 가린다)
create or replace function public.gating_join_code_peek(p_code text) returns json
  language plpgsql security definer set search_path = public as $$
declare g public.gating_profiles := public.gating_need(); c public.gating_join_codes; p public.gating_posts;
begin
  perform public.social_code_gate(g.user_id, 'join', 30);
  <<look>>
  begin
  select * into c from public.gating_join_codes where code = btrim(coalesce(p_code, '')) and used_at is null and expires_at > now() for update;
  if not found or (c.peeked_by is not null and c.peeked_by <> g.user_id) then exit look; end if;
  select * into p from public.gating_posts where id = c.post_id and status = 'open' and expires_at > now();
  if not found then exit look; end if;
  if not exists (select 1 from public.gating_seats where post_id = p.id and user_id = c.made_by and status = 'joined') then exit look; end if;
  if exists (select 1 from public.gating_seats where post_id = p.id and user_id = g.user_id and status in ('joined', 'applied', 'invited')) then exit look; end if;
  if exists (select 1 from public.gating_seats where post_id = p.id and user_id = g.user_id and host_declined) then exit look; end if;
  begin
    perform public.gating_check_seat(p, g.user_id, c.side);
  exception when others then
    exit look;
  end;
  if c.peeked_by is null then update public.gating_join_codes set peeked_by = g.user_id where code = c.code; end if;
  return json_build_object('post', p.id, 'side', c.side);
  end;
  perform public.social_code_miss(g.user_id, 'join');
  return null;
end;
$$;

-- 링크로 앉기 — ② 주선자가 거절한 사람은 cannot_join · ③ 상한에 걸린 사람은 여기서도 멈춘다(실패는 raise 라 이 길에서는 세지 않는다 — 코드는 32자라 맞힐 수 없다)
create or replace function public.gating_join_code_use(p_code text) returns bigint
  language plpgsql security definer set search_path = public as $$
declare g public.gating_profiles := public.gating_need(); c public.gating_join_codes; p public.gating_posts; sid bigint;
begin
  perform public.social_code_gate(g.user_id, 'join', 30);
  select * into c from public.gating_join_codes where code = btrim(coalesce(p_code, '')) for update;
  -- (R10 검토) 남이 먼저 연(잡은) 코드는 못 쓴다 — 링크가 밖으로 퍼져도 처음 연 사람 하나만(D21)
  if not found or c.used_at is not null or c.expires_at <= now() or (c.peeked_by is not null and c.peeked_by <> g.user_id) then raise exception 'cannot_join'; end if;
  select * into p from public.gating_posts where id = c.post_id for update;
  if p.status <> 'open' or p.expires_at <= now() then raise exception 'cannot_join'; end if;
  if not exists (select 1 from public.gating_seats where post_id = p.id and user_id = c.made_by and status = 'joined') then raise exception 'cannot_join'; end if;
  if exists (select 1 from public.gating_seats where post_id = p.id and user_id = g.user_id and host_declined) then raise exception 'cannot_join'; end if;
  begin
    perform public.gating_check_seat(p, g.user_id, c.side);
  exception when others then
    raise exception 'cannot_join';
  end;
  if public.gating_joined(p.id, c.side) >= p.size then raise exception 'cannot_join'; end if;
  if exists (select 1 from public.gating_seats where post_id = p.id and user_id = g.user_id and status in ('joined', 'applied', 'invited')) then
    raise exception 'cannot_join';
  end if;
  insert into public.gating_seats (post_id, side, user_id, status, invited_by) values (p.id, c.side, g.user_id, 'joined', c.made_by)
    on conflict (post_id, user_id) do update set side = excluded.side, status = 'joined', invited_by = excluded.invited_by, hold_id = null,
      expires_at = null, ended = null
      where public.gating_seats.status in ('declined', 'left')
    returning id into sid;
  if sid is null then raise exception 'cannot_join'; end if;
  update public.gating_join_codes set used_at = now() where code = c.code;
  return public.gating_try_match(p.id);
end;
$$;

-- ------------------------------------------------------------
-- 4. 초대 코드(③) — 돌려주는 꼴이 바뀌므로 지우고 새로 만든다: 'ok' · 'not_found'(없는 코드 — 시도 하나를 적는다). 나머지 까닭은 0014 처럼 오류
-- ------------------------------------------------------------
drop function if exists public.invite_use_code(text);
create or replace function public.invite_use_code(p_code text) returns text
  language plpgsql security definer set search_path = public as $$
declare m public.members := public.member_need(); who uuid;
begin
  if m.verified_at < now() - interval '14 days' then raise exception 'invite_late'; end if;
  perform public.social_code_gate(m.user_id, 'invite', 10);
  select user_id into who from public.members where invite_code = upper(btrim(coalesce(p_code, '')));
  if who is null then
    perform public.social_code_miss(m.user_id, 'invite');
    return 'not_found';
  end if;
  if who = m.user_id then raise exception 'own_target'; end if;
  begin
    insert into public.member_invites (invitee, inviter) values (m.user_id, who);
  exception when unique_violation then
    raise exception 'invite_used';
  end;
  if (select count(*) from public.member_invites where inviter = who and created_at > now() - interval '30 days') <= 10 then
    perform public.earn_grant(who, 'invite', md5(m.user_id::text));
  end if;
  return 'ok';
end;
$$;

-- ------------------------------------------------------------
-- 5. 환불(④ · 0010 의 order_refund 를 같은 서명으로 덮어쓴다 · 서버만) — used 면 요청 표시를 지운다. 나머지는 0010 그대로
-- ------------------------------------------------------------
-- 결제사 취소까지 끝난 때 — 워커가 취소를 확인한 뒤 적는다. 🔴 환불됨(refunded)인데 이 칸이 비면 '토큰은 거뒀는데 돈이 아직'이다(관리자 목록에 남는다)
alter table public.token_orders add column if not exists refund_done_at timestamptz;
create or replace function public.order_refund(p_order text) returns text
  language plpgsql security definer set search_path = public as $$
declare o public.token_orders; w public.wallets;
begin
  perform public.social_service_only();
  select * into o from public.token_orders where id = p_order for update;
  if not found then raise exception 'not_found'; end if;
  if o.status <> 'paid' then return 'not_paid'; end if;
  select * into w from public.wallets where user_id = o.user_id for update;
  if coalesce(w.paid, 0) < o.tokens then
    update public.token_orders set refund_requested_at = null where id = p_order;
    return 'used';
  end if;
  insert into public.token_ledger (user_id, d_paid, reason, ref, idem) values (o.user_id, -o.tokens, 'refund', o.id, 'refund:' || o.id);
  update public.wallets set paid = paid - o.tokens, updated_at = now() where user_id = o.user_id;
  update public.token_orders set status = 'refunded', refunded_at = now() where id = p_order;
  return 'refunded';
end;
$$;

-- ------------------------------------------------------------
-- 6. 지갑(⑤ · 0014 R10 판을 같은 서명으로 덮어쓴다) — 끝에 month {m, got, spent}
--    셈은 앱의 옛 셈(scLedMonth)과 같다: 이번 달 안의 hold:<번호> ↔ release:<번호> 짝은 둘 다 뺀다 · 달은 **한국 달**
-- ------------------------------------------------------------
create or replace function public.wallet_me() returns json
  language plpgsql stable security definer set search_path = public as $$
declare uid uuid := public.social_uid(); w public.wallets; d0 timestamptz := public.social_day_start(now()); wk text := public.social_week_key(now());
  m0 timestamptz := date_trunc('month', now() at time zone 'Asia/Seoul') at time zone 'Asia/Seoul';
begin
  select * into w from public.wallets where user_id = uid;
  return json_build_object(
    'paid', coalesce(w.paid, 0), 'free', coalesce(w.free, 0),
    'held', (select count(*) from public.ticket_holds where user_id = uid and status = 'held'),
    'held_tokens', (select coalesce(sum(d_paid + d_free), 0) from public.ticket_holds where user_id = uid and status = 'held'),
    'kinds', (select coalesce(json_agg(json_build_object('kind', k.kind, 'label', k.label, 'weekly_free', k.weekly_free,
                'default_price', k.default_price,
                'free_left', greatest(k.weekly_free - coalesce((select u.used from public.ticket_free_uses u
                   where u.user_id = uid and u.kind = k.kind and u.week = wk), 0), 0)) order by k.kind), '[]'::json)
              from public.ticket_kinds k),
    'prices', (select coalesce(json_object_agg(key, tokens), '{}'::json) from public.token_prices),
    'earn', (select coalesce(json_agg(json_build_object('key', r.key, 'tokens', r.tokens, 'per_day', r.per_day, 'label', r.label,
                'used', (select count(*) from public.token_ledger l where l.user_id = uid and l.reason = 'earn:' || r.key and l.created_at >= d0),
                'done', exists (select 1 from public.token_ledger l where l.idem = 'earn:' || r.key || ':' || uid::text || ':once'))
              order by r.tokens desc, r.key), '[]'::json)
             from public.earn_rules r where r.tokens > 0),
    'packs', (select coalesce(json_agg(json_build_object('key', key, 'tokens', tokens, 'price_krw', price_krw, 'label', label) order by price_krw), '[]'::json)
              from public.token_packs where active),
    'badges', (select count(*) from public.member_badges where user_id = uid),
    'claims_pending', (select count(*) from public.earn_claims c where c.user_id = uid and c.status = 'pending'),
    'week_resets_at', (date_trunc('week', now() at time zone 'Asia/Seoul') + interval '7 days') at time zone 'Asia/Seoul',
    'month', (select json_build_object('m', extract(month from now() at time zone 'Asia/Seoul')::integer,
                'got', coalesce(sum(x.n) filter (where x.n > 0), 0), 'spent', coalesce(-sum(x.n) filter (where x.n < 0), 0))
              from (select l.d_paid + l.d_free as n from public.token_ledger l
                     where l.user_id = uid and l.created_at >= m0
                       and not (l.idem ~ '^(hold|release):[0-9]+$' and exists (select 1 from public.token_ledger y
                         where y.user_id = uid and y.created_at >= m0
                           and y.idem = case when l.idem like 'hold:%' then 'release:' else 'hold:' end || split_part(l.idem, ':', 2)))) x)
  );
end;
$$;

-- ------------------------------------------------------------
-- 7. 탈퇴 — 시도 장부도 지운다(계정 표가 남는 탈퇴라 연쇄로 안 지워진다)
-- ------------------------------------------------------------
create or replace function public.social_rest_forget(p_uid uuid) returns void
  language plpgsql security definer set search_path = public as $$
begin
  delete from public.social_code_tries where user_id = p_uid;
end;
$$;
insert into public.social_forget_hooks (fn) values ('public.social_rest_forget'::regproc) on conflict do nothing;

-- ------------------------------------------------------------
-- 8. 권한 — 이 파일이 만들거나 덮어쓴 것
-- ------------------------------------------------------------
do $$
declare
  client_fns text[] := array['team_scout', 'gating_invite', 'gating_join_code_peek', 'gating_join_code_use', 'invite_use_code', 'wallet_me'];
  server_fns text[] := array['social_code_gate', 'social_code_miss', 'order_refund', 'social_rest_forget'];
  f record;
begin
  for f in select p.oid::regprocedure as sig, p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and p.proname = any (client_fns || server_fns) loop
    execute format('revoke all on function %s from public, anon, authenticated', f.sig);
    execute format('grant execute on function %s to service_role', f.sig);
    if f.proname = any (client_fns) then execute format('grant execute on function %s to authenticated', f.sig); end if;
  end loop;
end $$;
