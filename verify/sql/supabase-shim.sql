-- ============================================================
-- 검사 전용 — Supabase 흉내 (2026-11-28)
-- ------------------------------------------------------------
-- verify/verify-social-sql.mjs 가 **빈 Postgres** 에 이 파일을 먼저 넣고 그 위에
-- supabase/migrations/0009~0013 을 그대로 올려 실제로 돌려 본다.
-- 🔴 운영 Supabase 에는 넣지 않는다 — 거기에는 진짜가 이미 있다.
--
-- 흉내 내는 것은 migration 이 기대는 것뿐이다:
--   · 역할 셋(anon · authenticated · service_role) — service_role 만 RLS 를 건너뛴다
--   · auth.users · auth.uid() · auth.role() — PostgREST 가 요청마다 심는 `request.jwt.claims` 를 읽는다
--   · storage.buckets · storage.objects · storage.foldername()
--   · 🔴 public 의 새 표·함수에 세 역할 모두에게 권한을 주는 **기본값** — Supabase 가 실제로 그렇게 한다.
--     그래서 migration 의 revoke 가 빠지면 여기서도 똑같이 뚫린다(검사가 그것을 잡는다).
-- ============================================================
do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon nologin; end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated nologin; end if;
  if not exists (select 1 from pg_roles where rolname = 'service_role') then create role service_role nologin bypassrls; end if;
end $$;

create schema if not exists auth;
create table if not exists auth.users (
  id uuid primary key default gen_random_uuid(),
  email text
);
create or replace function auth.uid() returns uuid language sql stable as $$
  select nullif(current_setting('request.jwt.claims', true)::json ->> 'sub', '')::uuid
$$;
create or replace function auth.role() returns text language sql stable as $$
  select coalesce(current_setting('request.jwt.claims', true)::json ->> 'role', 'anon')
$$;

create schema if not exists storage;
create table if not exists storage.buckets (
  id text primary key, name text not null, public boolean default false,
  file_size_limit bigint, allowed_mime_types text[]
);
create table if not exists storage.objects (
  id uuid primary key default gen_random_uuid(),
  bucket_id text references storage.buckets, name text, owner uuid,
  created_at timestamptz default now()
);
alter table storage.objects enable row level security;
create or replace function storage.foldername(name text) returns text[] language sql immutable as $$
  select (string_to_array(name, '/'))[1 : array_length(string_to_array(name, '/'), 1) - 1]
$$;

grant usage on schema public, auth, storage to anon, authenticated, service_role;
grant all on all tables in schema storage to anon, authenticated, service_role;
grant select on auth.users to service_role;
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;
alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;
