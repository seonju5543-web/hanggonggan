/* 커뮤니티 서버 표 검증 — supabase/migrations/0009 이후의 `_social_` 파일 전부를 **진짜 Postgres** 에 올려 실제로 돌려 본다.
   (2026-11-28 · 커뮤니티 · 팀 빌딩 · 과팅 · 토큰 지갑)

   글자만 읽는 검사로는 권한 구멍을 못 본다 — "학생이 자기 지갑을 고칠 수 있는가"는 고쳐 봐야 안다.
   그래서 빈 DB 에 Supabase 흉내(verify/sql/supabase-shim.sql)를 깔고 다섯 파일을 그대로 넣은 뒤,
   학생·남의 학교 학생·로그인 안 한 사람·서버 역할로 번갈아 찔러 본다.

   ① 문(권한) — 학생은 표에 직접 못 쓴다 · anon 은 아무것도 못 한다 · 모든 함수가 두 목록 중 하나에 있다
   ② 회원 확인 — 학교 메일 · 서류 · 성인 확인 · 닉네임
   ③ 지갑 — 장부는 덧붙이기만 · 잔액 0 아래 금지 · 결제는 서버만 · 같은 적립 한 번
   ③-1 (0014 · 재설계 R8) 지갑 — 하루는 한국 날짜(0시 = UTC 15:00 경계 두 시각) · 받는 법 줄마다 오늘 받은 수(used)·한 번짜리를 받았나(done) ·
        앱에 길이 없는 적립은 값 0 · 확인 중 수(claims_pending) · 남의 맡긴 값·심사·장부·지갑·주문을 읽는 길이 없다 · 맡긴 값 ↔ 신청을 잇는 열쇠(같은 때)
   ④ 커뮤니티 — 학교별로 갈라 보임 · 익명의 글쓴이는 안 나감 · 신고 셋이면 내려감 · 학생이 만든 게시판은 승인 뒤
      · (0014 · 재설계 R4) 목록 미리보기(잠긴 후기는 40자 안) · 「고침」 · 질문 글 고치기 잠금 · 게시판의 마지막 새 글 시각(학교별 게시판은 내 학교 글만) ·
        차단 자리(내가 막은 사람 = blocked · 나를 막은 사람 = 지운 댓글 얼굴 · 남의 답글이 있을 때만)
   ⑤ 팀 빌딩 — 티켓을 맡겼다가 수락되면 쓰고 거절·무응답이면 돌려준다 · 방은 구성원만
      · (0014 · 재설계 R5) 맡을 역할(그 글의 역할 중 하나) · 거절 까닭(정해진 낱말)·답한 때 · 거절된 사람은 같은 글에 다시 못 낸다(declined_before) ·
        끝난 까닭(거둠 sender · 글 닫힘 post) · 정원이 차 저절로 닫히면 기다리던 신청도 곧바로 돌려준다 · 옛 2인자 함수가 남지 않는다
   ⑥ 과팅 — 성인 확인 문턱 · n:n 자리 · 다 차면 성사 · 사진·소개는 값을 낸 사람과 함께 앉은 사람만
   ⑥-2 (0014 · 재설계 R7) 과팅 — 주선자가 거절한 신청은 같은 글에 다시 못 낸다(declined_before · D23) · 내가 거절한 초대·물린 자리는 막지 않는다(my_invited) ·
        자리 셈(host_joined · guest_joined · waiting)은 보는 사람 기준(막은 사이의 자리는 세지 않는다 — 자리 창의 칸 수와 같다) · 내 확인 상태의 gating 칸 ·
        (R7 검토) 문턱은 서버가 지킨다(확인 전 · 성인 전 · 프로필 전 사람이 과팅 함수를 바로 불러도 거절) · 정지·기한 지난 주선자는 받지 못한다(거절은 된다) · 내려간 글의 셈 = 칸
   ⑥-1 (0014 · 재설계 R6) 대화방 — 방 메뉴의 사람 차단(room_block · 방 밖은 not_member · 막은 사람의 말은 양쪽 다 빠짐 · 보내기와 엇갈려도) ·
        참여자 칸(읽은 자리 · 들어온 때 · 나간 때 · 내가 막았나 — 나를 막은 사람은 드러나지 않는다 · 다른 방 사람에게는 한 줄도 안 보인다)
   ⑦ 탈퇴 — 남긴 것이 지워진다
   ⑧ (0014 · 재설계 R10) 팀 모집 P1 — 역할별 자리(다 찬 역할 role_full · 모든 역할이 차면 마감) · 진행·지역(연락처 막음) · 고치기·다시 열기·팀에서 나가기 ·
        지원 수·확인 수(남에게는 3건부터 — D24) · 팀장이 봤나(받은 사람만 적는다 · 보낸 사람 창에만) · 평균 응답(3건부터 · 올림 칸) · 카드의 찾는 공고 · 공고마다 팀 찾는 사람 수 · 맡긴 값 번호
   ⑨ (0014 · 재설계 R10) 대화 P1 — 방 알림 끄기(내 줄만) · 내 말 지우기(10분 · 본문은 서버에 · 안 읽은 수에서 뺌) · 약속(방 사람만 · 60일 · 연락처 · 하루 20 · 막은 사이 거름 · 탈퇴하면 지움)
   ⑩ (0014 · 재설계 R10) 과팅 P1 — 신청·초대 72시간 기한과 반환(만료는 「거절됨」이 아니다 · 성사와 엇갈려도 한 번) · D23 초대 우회 막기 ·
        친구 부르기 링크(한 코드 한 자리 · 48시간 · 까닭을 가리지 않는 한 답) · 같은 학교·학과 피하기(창 안에 풀어 쓴 조건 · 서버도 막음 · 도우미는 서버만) · 맺어진 때
   ⑪ (0014 · 재설계 R10) 지갑 P1 — 이번 주는 한국 주(월요일 0시) · 다시 생기는 때 · 친구 초대 코드 · 환불 요청(때만 적는다 · 토큰 그대로 · 한 시간 세 번)

   실행: node verify/verify-social-sql.mjs      (실패 시 exit 1)
     · Postgres 를 스스로 띄운다(initdb · pg_ctl). 이미 떠 있는 것을 쓰려면
       SOCIAL_PG_HOST=<소켓 폴더> SOCIAL_PG_PORT=<포트> [SOCIAL_PG_USER=postgres]
     · 🔴 Postgres 가 없으면 **조용히 지나가지 않는다** — REQUIRE_PG=1(관문 verify-ui.yml)이면 실패,
       아니면 '건너뜀'을 크게 적고 exit 0. */
import { spawn, spawnSync } from 'node:child_process';
import { readFileSync, readdirSync, existsSync, mkdtempSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { socialMigrations } from './social-migrations.mjs';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
/* 🔴 파일 목록은 폴더에서 읽는다(2026-12-07 · 커뮤니티 재설계 R0) — 손으로 적은 다섯 줄은 0014 를 더해도 그 파일을 안 올려,
   0014 의 새 함수가 [1] 「모든 함수가 세 목록 중 하나에」에서 **조용히 빠졌다**. 목록 규칙은 verify/social-migrations.mjs 한 곳(test-collector 와 같이 쓴다) */
const MIG = socialMigrations();
const read = (f) => readFileSync(path.join(ROOT, f), 'utf8');

let fail = 0, count = 0;
const ok = (cond, label, extra) => {
  count++;
  console.log((cond ? '  ✓ ' : '  ✗ ') + label + (cond || extra === undefined ? '' : ' → ' + JSON.stringify(extra)));
  if (!cond) fail++;
};

/* ---------- Postgres 찾기 · 띄우기 ---------- */
function findBin() {
  const r = spawnSync('pg_config', ['--bindir'], { encoding: 'utf8' });
  if (r.status === 0 && existsSync(path.join(r.stdout.trim(), 'initdb'))) return r.stdout.trim();
  const base = '/usr/lib/postgresql';
  if (existsSync(base)) {
    for (const v of readdirSync(base).sort((a, b) => Number(b) - Number(a))) {
      if (existsSync(path.join(base, v, 'bin', 'initdb'))) return path.join(base, v, 'bin');
    }
  }
  return '';
}
let HOST = process.env.SOCIAL_PG_HOST || '', PORT = process.env.SOCIAL_PG_PORT || '', USER = process.env.SOCIAL_PG_USER || 'postgres';
let stopCluster = () => {};
if (!HOST) {
  const bin = findBin();
  const isRoot = typeof process.getuid === 'function' && process.getuid() === 0;
  if (!bin || isRoot) {
    const why = !bin ? 'Postgres(initdb)를 찾지 못했습니다' : 'root 로는 Postgres 를 띄울 수 없습니다 — SOCIAL_PG_HOST·SOCIAL_PG_PORT 로 떠 있는 것을 알려 주세요';
    if (process.env.REQUIRE_PG === '1') { console.log(`\n❌ ${why}\n`); process.exit(1); }
    console.log(`\n⚠️⚠️ 건너뜀 — ${why}. 이 검사는 **돌지 않았습니다**(통과가 아닙니다).\n`);
    process.exit(0);
  }
  const dir = mkdtempSync(path.join(os.tmpdir(), 'hdj-social-pg-'));
  HOST = dir; PORT = String(54000 + Math.floor(Math.random() * 900)); USER = 'postgres';
  let r = spawnSync(path.join(bin, 'initdb'), ['-D', path.join(dir, 'data'), '-A', 'trust', '-U', 'postgres'], { encoding: 'utf8' });
  if (r.status !== 0) { console.log('❌ initdb 실패\n' + r.stderr); process.exit(1); }
  r = spawnSync(path.join(bin, 'pg_ctl'), ['-D', path.join(dir, 'data'), '-w', '-l', path.join(dir, 'log'),
    '-o', `-p ${PORT} -k ${dir} -c listen_addresses= -c fsync=off`, 'start'], { encoding: 'utf8' });
  if (r.status !== 0) { console.log('❌ Postgres 시작 실패\n' + r.stdout + r.stderr); process.exit(1); }
  stopCluster = () => {
    spawnSync(path.join(bin, 'pg_ctl'), ['-D', path.join(dir, 'data'), '-m', 'immediate', 'stop']);
    try { rmSync(dir, { recursive: true, force: true }); } catch { /* 임시 폴더 */ }
  };
}
const DB = 'social_' + process.pid;
function psql(db, input) {
  const r = spawnSync('psql', ['-h', HOST, '-p', PORT, '-U', USER, '-d', db, '-At', '-q', '-v', 'ON_ERROR_STOP=1', '-f', '-'], { input, encoding: 'utf8' });
  const err = (r.stderr || '').split('\n').filter((l) => /ERROR|FATAL/.test(l)).map((l) => l.replace(/^.*?(ERROR|FATAL):\s*/, '')).join(' | ');
  return { ok: r.status === 0, out: (r.stdout || '').trim(), err: err || (r.status === 0 ? '' : (r.stderr || '').trim()) };
}
const done = (code) => { if (process.env.KEEP_DB !== '1') psql('postgres', `drop database if exists ${DB};`); else console.log('(KEEP_DB=1 — DB ' + DB + ' 를 남겨 둔다)'); stopCluster(); process.exit(code); };

/* ---------- DB 만들고 파일 올리기 ---------- */
let r = psql('postgres', `drop database if exists ${DB}; create database ${DB};`);
if (!r.ok) { console.log('❌ DB 를 만들지 못했습니다 → ' + r.err); stopCluster(); process.exit(1); }
console.log(`\n[0] 파일 ${MIG.length}개(${MIG.map((f) => f.slice(0, 4)).join('·')})가 오류 없이 올라간다 (두 번 넣어도 된다)`);
{
  const want = ['0009_social_members.sql', '0010_social_wallet.sql', '0011_social_community.sql', '0012_social_team.sql', '0013_social_gating.sql'];
  ok(JSON.stringify(MIG.slice(0, 5)) === JSON.stringify(want), '폴더에서 읽은 목록에 0009~0013 이 차례대로 있다(못 읽으면 아래가 헛돈다)', MIG);
}
r = psql(DB, read('verify/sql/supabase-shim.sql'));
ok(r.ok, 'Supabase 흉내', r.err);
for (const f of MIG) { r = psql(DB, read('supabase/migrations/' + f)); ok(r.ok, f, r.err); }
for (const f of MIG) { r = psql(DB, read('supabase/migrations/' + f)); ok(r.ok, f + ' — 다시 넣어도 된다', r.err); }
if (fail) { console.log(`\n❌ 실패 ${fail}건 — 파일이 올라가지 않아 뒤 검사를 멈춥니다\n`); done(1); }

/* ---------- 역할을 바꿔 묻는 도우미 ---------- */
const wrap = (role, claims, sql) => `begin;\nset local role ${role};\n\\o /dev/null\nselect set_config('request.jwt.claims', '${JSON.stringify(claims)}', true);\n\\o\n${sql};\ncommit;\n`;
const su = (sql) => psql(DB, sql + ';');
const svc = (sql) => psql(DB, wrap('service_role', { role: 'service_role' }, sql));
const as = (uid, sql) => psql(DB, wrap('authenticated', { sub: uid, role: 'authenticated' }, sql));
const anon = (sql) => psql(DB, wrap('anon', { role: 'anon' }, sql));
const good = (res, label) => ok(res.ok, label, res.err);
const bad = (res, re, label) => ok(!res.ok && re.test(res.err), label, res.ok ? '(막히지 않았다) ' + res.out : res.err);
const eq = (got, want, label) => ok(JSON.stringify(got) === JSON.stringify(want), label, got);
/* 지갑을 바깥에서 재는 도우미(운영자 눈) — 토큰 잔액 · 이번 주 무료 횟수가 몇 번 남았나 */
const tok = (uid) => Number(su(`select coalesce((select paid + free from public.wallets where user_id = '${uid}'), 0)`).out);
/* 이번 주 열쇠는 **한국 주**(0014 · 재설계 R10 · W12 — 월요일 0시 KST에 바뀐다). DB 시간대 주로 재면 월요일 0~9시(KST)에 돌린 검사가 엇갈린다 */
const WEEK = `to_char(now() at time zone 'Asia/Seoul', 'IYYY-IW')`;
const freeLeft = (uid, kind) => Number(su(`select greatest((select weekly_free from public.ticket_kinds where kind = '${kind}')
  - coalesce((select used from public.ticket_free_uses where user_id = '${uid}' and kind = '${kind}' and week = ${WEEK}), 0), 0)`).out);
const useUpFree = (uid, kind) => su(`insert into public.ticket_free_uses (user_id, week, kind, used)
  values ('${uid}', ${WEEK}, '${kind}', (select weekly_free from public.ticket_kinds where kind = '${kind}'))
  on conflict (user_id, week, kind) do update set used = excluded.used`);
const resetFree = (uid, kind) => su(`delete from public.ticket_free_uses where user_id = '${uid}'${kind ? ` and kind = '${kind}'` : ''}`);
const val = (res, want, label) => ok(res.ok && res.out === String(want), label, res.ok ? res.out : res.err);

const U = {};
for (const k of ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h']) {
  U[k] = su(`insert into auth.users (email) values ('${k}@t.test') returning id`).out;
}
/* 회원 만들기(서버) — 학교 메일 확인을 통과한 것처럼 */
const verify = (k, school, nick, dept) => {
  const a = svc(`select public.member_verify_mail('${U[k]}', 'hash-${k}', '${school}.ac.kr', '${school}')`);
  const b = as(U[k], `select public.member_set_profile('${nick}', '${dept || ''}')`);
  return a.ok && b.ok ? null : (a.err || b.err);
};

/* ============================================================ */
console.log('\n[1] 문 — 권한');
{
  const tables = su(`select string_agg(c.relname, ',' order by c.relname) from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind = 'r'`).out.split(',');
  ok(tables.length >= 30, `표 ${tables.length}개가 생겼다`, tables.length);
  val(su(`select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity`),
    0, '모든 표에 RLS 가 켜져 있다');
  val(su(`select coalesce(string_agg(c.relname || ':' || p, ','), '') from pg_class c join pg_namespace n on n.oid = c.relnamespace,
    unnest(array['INSERT','UPDATE','DELETE','TRUNCATE']) p
    where n.nspname = 'public' and c.relkind in ('r','v') and has_table_privilege('authenticated', c.oid, p)`),
    '', '🔴 학생(authenticated)은 어떤 표·창에도 직접 넣기·고치기·지우기 권한이 없다');
  val(su(`select coalesce(string_agg(c.relname, ','), '') from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind in ('r','v') and has_table_privilege('anon', c.oid, 'SELECT')`),
    '', '🔴 anon 은 어떤 표·창도 못 읽는다');
  val(su(`select coalesce(string_agg(p.proname, ','), '') from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and has_function_privilege('anon', p.oid, 'EXECUTE')`),
    '', '🔴 anon 은 어떤 함수도 못 부른다');
  val(su(`select coalesce(string_agg(p.proname, ','), '') from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.prosecdef and not exists (select 1 from unnest(coalesce(p.proconfig, '{}')) c where c like 'search_path=%')`),
    '', '🔴 security definer 함수는 전부 search_path 를 고정했다');
  /* 파일의 두 목록 = 실제 권한 */
  const lists = { client: new Set(), view: new Set(), server: new Set() };
  for (const f of MIG) {
    const src = read('supabase/migrations/' + f);
    for (const [key, re] of [['client', /client_fns text\[\] := array\[([^\]]+)\]/], ['view', /view_fns text\[\] := array\[([^\]]+)\]/], ['server', /server_fns text\[\] := array\[([^\]]+)\]/]]) {
      const m = src.match(re);
      if (m) m[1].replace(/'([a-z_0-9]+)'/g, (_, n) => lists[key].add(n));
    }
  }
  const all = su(`select string_agg(distinct p.proname, ',') from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public'`).out.split(',');
  const orphan = all.filter((n) => !lists.client.has(n) && !lists.view.has(n) && !lists.server.has(n));
  ok(orphan.length === 0, '🔴 모든 함수가 세 목록(학생용·창용·서버용) 중 하나에 있다 — 빠지면 기본 권한(모두 실행)이 남는다', orphan);
  const both = [...lists.client, ...lists.view].filter((n) => lists.server.has(n));
  ok(both.length === 0, '서버용 목록과 겹치는 이름이 없다', both);
  /* 창용 함수는 '나'에 대한 것만 — 계정 번호 둘을 받는 꼴(관계를 캐묻는 꼴)이 없다 */
  val(su(`select coalesce(string_agg(p.proname, ','), '') from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname = any (array[${[...lists.view].map((n) => `'${n}'`).join(',')}])
      and (select count(*) from unnest(p.proargtypes::oid[]) t where t = 'uuid'::regtype) >= 2`),
    '', '🔴 창용 함수는 계정 번호 둘을 받지 않는다(남의 관계를 캐물을 수 없다)');
  const canExec = su(`select string_agg(distinct p.proname, ',') from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and has_function_privilege('authenticated', p.oid, 'EXECUTE')`).out.split(',').sort();
  const allowed = new Set([...lists.client, ...lists.view]);
  ok(JSON.stringify(canExec) === JSON.stringify([...allowed].sort()), '학생이 부를 수 있는 함수 = 학생용 + 창용 목록 그대로',
    { 더: canExec.filter((n) => !allowed.has(n)), 덜: [...allowed].filter((n) => !canExec.includes(n)) });
  bad(as(U.a, `select public.is_blocked_pair('${U.a}', '${U.b}')`), /permission denied/, '… 관계를 캐묻는 도우미는 학생이 못 부른다');
  /* (0014 · 재설계 R5) 인자가 늘어난 함수는 옛 꼴을 지우고 새로 만든다 — 옛 꼴이 남으면 2인자 부름이 어느 쪽인지 갈리지 않아 넘어지고(ambiguous),
     옛 꼴은 새 규칙(역할 · 거절 뒤 다시 지원 막기 · 까닭)을 모른 채 학생이 부를 수 있는 길로 남는다 */
  val(su(`select coalesce(string_agg(p.oid::regprocedure::text, ','), '') from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and ((p.proname = 'team_apply' and p.pronargs <> 3) or (p.proname = 'team_offer_answer' and p.pronargs <> 3))`),
    '', '🔴 (0014) 서명이 바뀐 함수(team_apply · team_offer_answer)의 옛 꼴(2인자)이 남지 않는다');
  /* 창에 계정 번호가 없다 */
  val(su(`select coalesce(string_agg(c.relname || '.' || a.attname, ','), '') from pg_class c join pg_namespace n on n.oid = c.relnamespace
    join pg_attribute a on a.attrelid = c.oid and a.attnum > 0
    where n.nspname = 'public' and c.relkind = 'v'
      and a.attname in ('author','user_id','sender','from_user','to_user','blocker','blocked','created_by','reporter','target_user','invited_by','user_a','user_b')`),
    '', '🔴 창(view)에는 계정 번호 칸이 하나도 없다');
  val(su(`select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and c.relkind = 'v'
    and not coalesce((select true from unnest(coalesce(c.reloptions, '{}')) o where o = 'security_barrier=true'), false)`),
    0, '창은 전부 security_barrier');
  bad(as(U.a, `insert into public.members (user_id, school, verified_via, verify_until) values ('${U.a}', '가짜대', 'mail', current_date + 300)`),
    /permission denied/, '학생이 스스로 회원 행을 만들 수 없다');
  bad(as(U.a, `select public.member_verify_mail('${U.a}', 'x', 'x.ac.kr', '가짜대')`), /permission denied/, '학생이 인증 확정 함수를 못 부른다');
  bad(anon(`select public.member_me()`), /permission denied/, 'anon 은 member_me 도 못 부른다');
}

/* ============================================================ */
console.log('\n[2] 회원 확인 — 학교 메일 · 서류 · 성인 확인 · 닉네임');
{
  val(as(U.a, `select (public.member_me() ->> 'member') is null`), 't', '확인 전에는 회원 행이 없다');
  bad(as(U.a, `select public.post_create(1, '제목', '본문', false, null, null, null, 0)`), /not_verified/, '확인 전에는 글을 못 쓴다');
  good(svc(`select public.member_verify_mail('${U.a}', 'hash-a', 'hankuk.ac.kr', '한국대학교')`), '서버가 학교 메일 인증을 확정한다');
  bad(svc(`select public.member_verify_mail('${U.b}', 'hash-a', 'hankuk.ac.kr', '한국대학교')`), /email_taken/, '같은 학교 메일로 다른 계정은 인증 못 한다');
  val(as(U.a, `select free from public.wallets`), 30, '확인 완료 적립(verify.done)이 들어온다');
  good(svc(`select public.member_verify_mail('${U.a}', 'hash-a', 'hankuk.ac.kr', '한국대학교')`), '다시 확정해도');
  val(as(U.a, `select free from public.wallets`), 30, '… 적립은 한 번뿐이다');
  bad(as(U.a, `select public.post_create(1, '제목', '본문', false, null, null, null, 0)`), /need_nickname/, '닉네임 전에는 글을 못 쓴다');
  bad(as(U.a, `select public.member_set_profile('운영자', '국문과')`), /bad_nickname/, "닉네임에 '운영자'는 못 쓴다");
  good(as(U.a, `select public.member_set_profile('가람', '국어국문학과')`), '첫 닉네임은 그냥 정한다');
  val(as(U.a, `select free from public.wallets`), 30, '… 토큰이 안 나갔다');
  good(as(U.a, `select public.member_set_profile('가람이', '국어국문학과')`), '닉네임을 바꾸면');
  val(as(U.a, `select free from public.wallets`), 20, '… nick.change 값(10)이 나간다');
  ok(verify('b', '한국대학교', '나래', '경영학과') === null, 'B(한국대) 확인', null);
  ok(verify('c', '서울대학교', '다온', '컴퓨터공학과') === null, 'C(서울대) 확인', null);
  bad(as(U.b, `select public.member_set_profile('가람이', '경영학과')`), /nickname_taken/, '남이 쓰는 닉네임은 못 쓴다');
  val(as(U.b, `select count(*) from public.members`), 1, 'members 는 자기 행만 보인다');
  val(as(U.b, `select school from public.members`), '한국대학교', '… 내 학교');
  /* 서류 */
  bad(as(U.d, `select public.verify_doc_submit('student_id', '부산대학교', '사학과', 'verify/${U.a}/x.jpg')`), /bad_path/, '서류 — 남의 폴더 주소는 못 낸다');
  good(as(U.d, `select public.verify_doc_submit('student_id', '부산대학교', '사학과', 'verify/${U.d}/x.jpg')`), '서류를 낸다');
  bad(as(U.d, `select public.verify_doc_submit('enrollment', '부산대학교', '사학과', 'verify/${U.d}/y.jpg')`), /doc_pending/, '기다리는 서류는 하나만');
  bad(as(U.d, `select public.verify_doc_review(1, true, null, null)`), /permission denied/, '학생이 서류 심사를 못 한다');
  val(svc(`select public.verify_doc_review((select id from public.verify_docs where user_id = '${U.d}'), true, null, null)`),
    `verify/${U.d}/x.jpg`, '운영자가 승인하면 지울 사진 주소가 돌아온다');
  val(su(`select verified_via || '/' || school from public.members where user_id = '${U.d}'`), 'doc/부산대학교', '… 회원 행이 서류 확인으로 생긴다');
  val(su(`select file_path is null from public.verify_docs where user_id = '${U.d}'`), 't', '… 사진 주소는 지워진다');
  good(as(U.d, `select public.member_set_profile('라온', '사학과')`), 'D 닉네임');
  /* 성인 확인 */
  bad(as(U.a, `select public.member_set_adult('${U.a}', 'ci-a', true)`), /permission denied/, '학생이 성인 확인을 스스로 못 켠다');
  val(svc(`select public.member_set_adult('${U.a}', 'ci-a', true)`), 'adult', '서버가 성인 확인을 적는다');
  bad(svc(`select public.member_set_adult('${U.b}', 'ci-a', true)`), /idv_taken/, '같은 사람(본인확인 값)으로 계정 둘은 안 된다');
  val(svc(`select public.member_set_adult('${U.b}', 'ci-b', false)`), 'minor', '성인이 아니면 적지 않는다');
  val(su(`select adult_at is null from public.members where user_id = '${U.b}'`), 't', '… adult_at 이 비어 있다');
  val(su(`select public.social_verify_until(date '2026-11-28') || ' ' || public.social_verify_until(date '2027-02-01') || ' ' || public.social_verify_until(date '2027-04-01')`),
    '2027-03-31 2028-03-31 2028-03-31', '재확인 날 — 다가오는 3월 31일(석 달 안이면 그다음 해)');
  su(`update public.members set verify_until = current_date - 1 where user_id = '${U.d}'`);
  bad(as(U.d, `select public.post_create(1, '제목', '본문', false, null, null, null, 0)`), /reverify/, '재확인 날이 지나면 글을 못 쓴다');
  su(`update public.members set verify_until = current_date + 200 where user_id = '${U.d}'`);
}

/* ============================================================ */
console.log('\n[3] 지갑 — 장부 · 값 맡기기(올리는 사람이 정한 값) · 결제 · 적립 심사');
{
  bad(as(U.a, `update public.wallets set free = 9999`), /permission denied/, '🔴 학생이 자기 잔액을 못 고친다');
  bad(as(U.a, `insert into public.token_ledger (user_id, d_free, reason) values ('${U.a}', 100, 'earn:x')`), /permission denied/, '🔴 학생이 장부에 못 적는다');
  bad(as(U.a, `select public.wallet_add('${U.a}', 0, 100, 'x', null, null)`), /permission denied/, '🔴 학생이 더하기 함수를 못 부른다');
  bad(as(U.a, `select public.earn_grant('${U.a}', 'win.proof', 'x')`), /permission denied/, '🔴 학생이 적립 함수를 못 부른다');
  val(as(U.a, `select count(*) from public.token_ledger`), 2, '장부 — 내 줄만(확인 적립 · 닉네임)');
  val(as(U.b, `select count(*) from public.token_ledger`), 1, '… 남의 줄은 안 보인다');
  val(as(U.a, `select (public.wallet_me() ->> 'free')::int`), 20, 'wallet_me 잔액');
  val(as(U.a, `select public.wallet_me() -> 'prices' ->> 'price.max'`), 20, 'wallet_me 값표 — 올리는 사람이 정할 수 있는 가장 큰 값');
  val(as(U.a, `select json_array_length(public.wallet_me() -> 'packs')`), 0, '묶음은 꺼 둔 채라 안 보인다');
  /* 값 맡기기 — 값은 글을 올린 사람이 정한다(2026-12-04). 맡기기·정산 함수는 서버 안에서만 돈다 */
  bad(as(U.a, `select public.ticket_hold('${U.a}', 'team_apply', 1, 'x', 1)`), /permission denied/, '🔴 학생이 맡기기 함수를 못 부른다');
  bad(as(U.a, `select public.ticket_settle(1, 'returned')`), /permission denied/, '🔴 … 정산 함수도');
  bad(as(U.a, `insert into public.ticket_free_uses (user_id, week, kind, used) values ('${U.a}', 'x', 'team_apply', 0)`), /permission denied/, '🔴 학생이 무료 횟수 표를 못 건드린다');
  bad(as(U.a, `select count(*) from public.ticket_free_uses`), /permission denied/, '… 읽지도 못한다(남은 횟수는 wallet_me 가 준다)');
  val(as(U.a, `select k ->> 'free_left' from json_array_elements(public.wallet_me() -> 'kinds') k where k ->> 'kind' = 'team_apply'`), 2, '이번 주 무료 횟수가 종류마다 보인다(팀 지원 2번)');
  val(su(`select coalesce(public.ticket_hold('${U.a}', 'team_apply', 0, 't', 1)::text, 'null')`), 'null', '값이 0 인 글 — 맡기는 것이 없다');
  const h1 = su(`select public.ticket_hold('${U.a}', 'team_apply', 3, 't', 1)`).out;
  val(su(`select (free_week is not null)::text || '/' || (d_paid + d_free)::text || '/' || price::text from public.ticket_holds where id = ${h1}`), 'true/0/3', '무료 횟수가 남았으면 값이 얼마든 그것부터 쓴다');
  eq([tok(U.a), freeLeft(U.a, 'team_apply')], [20, 1], '… 토큰은 그대로이고 무료 횟수가 하나 준다');
  su(`select public.ticket_settle(${h1}, 'returned')`);
  eq(freeLeft(U.a, 'team_apply'), 2, '🔴 돌아오면 무료 횟수가 되살아난다');
  su(`select public.ticket_settle(${h1}, 'returned')`);
  eq(freeLeft(U.a, 'team_apply'), 2, '… 두 번 정산해도 한 번만');
  for (let i = 0; i < 2; i++) su(`select public.ticket_settle(public.ticket_hold('${U.a}', 'team_apply', 3, 't', 1), 'consumed')`);
  eq(freeLeft(U.a, 'team_apply'), 0, '무료 두 번을 다 썼다(쓰인 것은 되살아나지 않는다)');
  const h4 = su(`select public.ticket_hold('${U.a}', 'team_apply', 4, 't', 1)`).out;
  val(su(`select (free_week is null)::text || '/' || d_free::text || '/' || d_paid::text from public.ticket_holds where id = ${h4}`), 'true/4/0', '무료 횟수가 없으면 토큰을 맡긴다 — 받은 것부터');
  val(as(U.a, `select free::text || '/' || (public.wallet_me() ->> 'held_tokens') from public.wallets`), '16/4', '… 맡긴 만큼 잔액에서 빠지고 지갑에 「맡겨 둔 토큰」으로 보인다');
  bad(su(`select public.ticket_hold('${U.a}', 'team_apply', 99, 't', 2)`), /no_tokens/, '모자라면 no_tokens');
  val(as(U.a, `select free from public.wallets`), 16, '… 실패하면 아무것도 안 나간다');
  bad(su(`select public.ticket_hold('${U.a}', '없는것', 1, 't', 2)`), /bad_kind/, '없는 종류');
  su(`select public.ticket_settle(${h4}, 'returned')`);
  val(as(U.a, `select free from public.wallets`), 20, '🔴 돌아오면 맡길 때 나간 그대로 돌아온다');
  val(as(U.a, `select string_agg(reason || ':' || (d_paid + d_free)::text, ',' order by id) from public.token_ledger where reason like 'hold:%' or reason like 'release:%'`),
    'hold:team_apply:-4,release:team_apply:4', '… 장부에 맡김·돌아옴이 한 줄씩 남는다');
  su(`select public.ticket_settle(${h4}, 'returned')`);
  val(as(U.a, `select free from public.wallets`), 20, '… 두 번 돌려주지 않는다');
  su(`select public.ticket_settle(public.ticket_hold('${U.a}', 'team_apply', 4, 't', 1), 'consumed')`);
  val(as(U.a, `select free from public.wallets`), 16, '쓰인 값은 돌아오지 않는다(사라진다)');
  /* 로그인만 한 계정(E) — 첫 로그인 적립으로 신청 준비를 몇 번 쓴다 */
  val(as(U.e, `select public.token_unlock('apply.prep', 'sch-9')`), 't', '🔴 학교 확인 전 계정도 첫 로그인 적립으로 공고 신청 준비 값을 낸다');
  val(as(U.e, `select free from public.wallets`), 4, '… 5 를 받고 1 을 썼다');
  bad(as(U.e, `select public.token_unlock('essay.draft', 'sch-9')`), /no_tokens/, '🔴 … 그 적립으로는 AI 초안(돈 드는 기능)을 못 쓴다');
  val(su(`select (select tokens from public.earn_rules where key = 'welcome') < (select tokens from public.token_prices where key = 'essay.draft')`), 't', '🔴 첫 로그인 적립 < AI 초안 값');
  su(`insert into public.token_ledger (user_id, d_free, reason, idem) values ('${U.a}', 0, 'earn:welcome', 'earn:welcome:${U.a}:once')`);   // A 는 이미 받은 것으로 둔다(아래 숫자를 단순하게)
  good(as(U.a, `select public.token_unlock('apply.prep', 'sch-1')`), '공고 신청 준비 값을 낸다');
  val(as(U.a, `select public.token_unlock('apply.prep', 'sch-1')`), 'f', '… 같은 공고에 두 번 받지 않는다');
  val(as(U.a, `select free from public.wallets`), 15, '… 한 번만 나갔다');
  bad(as(U.a, `select public.token_unlock('review.read', '1')`), /bad_key/, '후기 열람은 이 함수로 못 연다(대상 확인이 없다)');
  /* 결제 */
  su(`update public.token_packs set active = true where key = 'pack_s'`);
  bad(as(U.b, `select public.order_create('pack_s')`), /need_adult/, '결제 주문 — 성인 확인 전에는 못 만든다');
  const oid = as(U.a, `select public.order_create('pack_s') ->> 'order_id'`).out;
  ok(/^ord_[0-9a-f]{32}$/.test(oid), '주문 번호가 나온다', oid);
  bad(as(U.a, `select public.order_paid('${oid}', 'pay-1', 3000)`), /permission denied/, '🔴 학생이 결제 확정을 못 부른다');
  bad(as(U.a, `update public.token_orders set status = 'paid'`), /permission denied/, '🔴 학생이 주문 상태를 못 고친다');
  const oid2 = as(U.a, `select public.order_create('pack_s') ->> 'order_id'`).out;
  val(svc(`select public.order_paid('${oid2}', 'pay-x', 100)`), 'amount_mismatch', '금액이 다르면 적립하지 않는다');
  val(as(U.a, `select paid from public.wallets`), 0, '… 산 것 0');
  val(svc(`select public.order_paid('${oid}', 'pay-1', 3000)`), 'paid', '서버가 결제를 확정한다');
  val(svc(`select public.order_paid('${oid}', 'pay-1', 3000)`), 'already', '… 두 번 와도');
  val(as(U.a, `select paid || '/' || free from public.wallets`), '30/15', '… 한 번만 적립된다(산 것 30)');
  const h6 = su(`select public.ticket_hold('${U.a}', 'team_apply', 20, 't', 3)`).out;
  val(su(`select d_free::text || '/' || d_paid::text from public.ticket_holds where id = ${h6}`), '15/5', '값 20 을 맡긴다 — 받은 것 15 를 먼저 쓰고 산 것 5');
  val(svc(`select public.order_refund('${oid}')`), 'used', '🔴 산 토큰이 맡겨져 있는 동안에는 환불되지 않는다(맡긴 채 환불받고 돌려받는 길이 없다)');
  su(`select public.ticket_settle(${h6}, 'consumed')`);
  val(as(U.a, `select paid || '/' || free from public.wallets`), '25/0', '… 받은 것부터 나간다');
  val(svc(`select public.order_refund('${oid}')`), 'used', '쓴 뒤에는 환불되지 않는다');
  const oid3 = as(U.a, `select public.order_create('pack_s') ->> 'order_id'`).out;
  svc(`select public.order_paid('${oid3}', 'pay-3', 3000)`);
  val(svc(`select public.order_refund('${oid3}')`), 'refunded', '그대로 남아 있으면 환불된다');
  val(as(U.a, `select paid from public.wallets`), 25, '… 산 것이 그만큼 줄었다');
  resetFree(U.a);   // 아래 절들이 A 의 이번 주 무료 횟수를 처음부터 쓴다
  /* 적립 심사 */
  bad(as(U.b, `select public.claim_submit('win_proof', 'act-1', '공모전 대상', null, null)`), /need_file/, '합격 증빙은 사진이 있어야 한다');
  good(as(U.b, `select public.claim_submit('win_proof', 'act-1', '공모전 대상', '수상했어요', 'claims/${U.b}/w.jpg')`), '합격 증빙을 낸다');
  bad(as(U.b, `select public.claim_submit('win_proof', 'act-1', '공모전 대상', null, 'claims/${U.b}/w2.jpg')`), /claim_exists/, '같은 공고로 두 번 못 낸다');
  val(svc(`select public.claim_review((select id from public.earn_claims where user_id = '${U.b}'), true, null)`), `claims/${U.b}/w.jpg`, '운영자 승인 → 지울 사진 주소');
  val(as(U.b, `select free from public.wallets`), 50, '… 합격 인증 적립(20)');
  val(as(U.b, `select kind || ':' || ref from public.member_badges`), 'win:act-1', '… 배지가 생긴다');
  good(as(U.c, `select public.claim_submit('link_tip', 'https://example.ac.kr/board', '새 장학 게시판', null, null)`), '링크 제보');
  svc(`select public.claim_review((select id from public.earn_claims where user_id = '${U.c}'), false, '이미 있는 게시판')`);
  val(as(U.c, `select status || '/' || tokens || '/' || reason from public.earn_claims`), 'rejected/0/이미 있는 게시판', '거절하면 토큰 없이 사유만');
  /* 하루 상한 */
  for (let i = 0; i < 4; i++) svc(`select public.earn_grant_server('${U.c}', 'map.review_visit', 'place-${i}')`);
  val(as(U.c, `select free from public.wallets`), 45, '하루 상한 — 방문 리뷰는 하루 3번까지만 적립(30 + 5×3)');
  /* 값이 있는 규칙으로 잰다(R8 — 'map.review' 는 0014 가 0 으로 꺼서 규칙 때문에도 0 이 된다 · 회원 문턱을 재는 검사가 무력해지지 않게) */
  val(svc(`select public.earn_grant_server('${U.e}', 'map.review_visit', 'p')`), 0, '회원이 아닌 계정에는 서버 적립을 하지 않는다');
  /* 초대 */
  good(as(U.c, `select public.invite_use('나래')`), '초대한 사람 닉네임을 적는다');
  bad(as(U.c, `select public.invite_use('가람이')`), /invite_used/, '… 한 번뿐');
  val(as(U.b, `select free from public.wallets`), 60, '… 초대한 사람에게 적립');
}

/* ============================================================ */
console.log('\n[3-1] 지갑 — 하루는 한국 날짜 · 받는 법의 오늘 수(used)·받았음(done) · 길 없는 규칙 · 확인 중 수 · 남의 지갑을 읽는 길이 없다 (0014 · 재설계 R8 · W01·W02·W03·W05 · D12)');
{
  /* 하루의 시작 — 한국 0시(= UTC 15:00). 순수 도우미라 시각을 넣어 경계 두 시각을 잰다(지금 몇 시에 돌려도 같은 답) */
  const kst0 = (at) => su(`select to_char(public.social_day_start('${at}') at time zone 'UTC', 'YYYY-MM-DD HH24:MI:SS')`);
  val(kst0('2026-12-23 14:59:59+00'), '2026-12-22 15:00:00', '🔴 (W05 · D12 · 0014) 하루의 시작은 한국 0시 — UTC 14:59:59(한국 23:59:59)는 아직 그 전날(그날의 시작 = 전날 UTC 15:00)');
  val(kst0('2026-12-23 15:00:00+00'), '2026-12-23 15:00:00', '… UTC 15:00:00(한국 0시 정각)부터 새 날');
  bad(as(U.a, `select public.social_day_start(now())`), /permission denied/, '… 하루 도우미는 서버만 부른다(학생 실행 권한 없음)');
  /* 새 회원 W(부산대) — 다른 절의 숫자(잔액·장부 줄 수)와 섞이지 않게 이 절에서만 쓴다 */
  U.w = su(`insert into auth.users (email) values ('w@t.test') returning id`).out;
  ok(verify('w', '부산대학교', '새벽', '사학과') === null, 'W(부산대) 확인', null);
  const day0 = 'public.social_day_start(now())';
  /* 하루 상한(방문 인증 리뷰 3번) — 한국 0시 바로 전 1초에 세 번 받은 것처럼 장부를 꾸민다(운영자 눈 · 학생은 장부에 못 쓴다 — [3]) */
  const seed = (n, at, tag) => { for (let i = 0; i < n; i++) su(`insert into public.token_ledger (user_id, d_free, reason, ref, idem, created_at) values ('${U.w}', 5, 'earn:map.review_visit', 'seed-${tag}-${i}', 'earn:map.review_visit:${U.w}:seed-${tag}-${i}', ${at})`); };
  seed(3, `${day0} - interval '1 second'`, 'eve');
  val(svc(`select public.earn_grant_server('${U.w}', 'map.review_visit', 'today-1')`), 5,
    '🔴 (W05 · D12 · 0014) 한국 0시 바로 전(UTC 15:00 직전)에 받은 세 번은 오늘 상한에 안 든다 — 24시간 굴러가는 창이면 여기서 막혔다(「자정에 다시」가 거짓이 된다)');
  seed(2, day0, 'mid');
  val(svc(`select public.earn_grant_server('${U.w}', 'map.review_visit', 'today-2')`), 0, '… 한국 0시 정각(UTC 15:00)에 받은 것은 오늘 것이다 — 오늘 셋을 받았으니 넷째는 막힌다');
  /* 🔴 하루 상한은 셈-후-넣기 — 같은 사람에게 같은 규칙의 적립이 동시에 둘 오면(워커 재시도 · 두 운영자 승인) 둘 다 상한 전의 수를 세고 넣어 상한을 넘었다.
     0014 earn_grant 가 셈 앞에서 그 사람의 지갑 행을 잠근다(R6 검토 약속 · 차단 상한과 같은 꼴) — 진짜 두 연결로: 합격 후기 작성(하루 2번)을 오늘 한 번 받은 W 에게
     첫 적립이 판을 닫지 않은 채 머무는 사이 둘째 적립을 부르면, 둘째는 앞 판을 기다렸다가 2번을 보고 0. 잠그지 않으면 둘 다 들어가 오늘 3번이 된다 */
  {
    su(`insert into public.token_ledger (user_id, d_free, reason, ref, idem, created_at) values ('${U.w}', 15, 'earn:review.write', 'post:race0', 'earn:review.write:${U.w}:post:race0', ${day0})`);
    const slow = new Promise((resolve) => {
      const ch = spawn('psql', ['-h', HOST, '-p', PORT, '-U', USER, '-d', DB, '-At', '-q', '-v', 'ON_ERROR_STOP=1', '-f', '-'], { stdio: ['pipe', 'pipe', 'pipe'] });
      let out = '', err = '';
      ch.stdout.on('data', (b) => { out += b; });
      ch.stderr.on('data', (b) => { err += b; });
      ch.on('close', (code) => resolve({ ok: code === 0, out: out.trim(), err: err.trim() }));
      ch.stdin.end(wrap('service_role', { role: 'service_role' }, `select public.earn_grant_server('${U.w}', 'review.write', 'post:race1');\nselect pg_sleep(1.7)`));
    });
    let held = false;
    for (let i = 0; i < 100 && !held; i++) {
      held = su(`select count(*) from pg_stat_activity where datname = current_database() and pid <> pg_backend_pid() and state = 'active' and query like '%pg_sleep(1.7)%'`).out === '1';
      if (!held) spawnSync('sleep', ['0.05']);
    }
    ok(held, '(엇갈림 준비) W 의 첫 적립(합격 후기 작성)이 판을 닫지 않은 채 머문다');
    const second = svc(`select public.earn_grant_server('${U.w}', 'review.write', 'post:race2')`);
    const first = await slow;
    eq([first.out.split('\n')[0], second.out, su(`select count(*) from public.token_ledger where user_id = '${U.w}' and reason = 'earn:review.write' and created_at >= ${day0}`).out],
      ['15', '0', '2'], '🔴 (R8 · 0014) 하루 상한은 동시에 와도 넘지 않는다 — 둘째 적립은 앞 판을 기다렸다가 오늘 2번을 보고 0(끝에 2번 · 3번이 아니다)', [first, second]);
  }
  /* wallet_me — 규칙마다 오늘(한국 날짜) 받은 수 used · 한 번짜리 규칙(학교 확인 · 첫 로그인 — 서버가 'once' 로 한 번만 주는 것)을 받았나 done */
  const earn = (uid, key, f) => as(uid, `select coalesce(e ->> '${f}', '-') from json_array_elements(public.wallet_me() -> 'earn') e where e ->> 'key' = '${key}'`).out;
  eq([earn(U.w, 'map.review_visit', 'used'), earn(U.w, 'map.review_visit', 'per_day'), earn(U.w, 'verify.done', 'used')], ['3', '3', '1'],
    '🔴 (W05 · 0014) wallet_me 받는 법 줄마다 오늘 받은 수(used) — 한국 날짜 오늘 것만 센다(어제 23:59:59 의 셋은 빠진다)');
  const claimW = as(U.w, `select public.claim_submit('win_proof', 'act-w', '표본 장학 합격', null, 'claims/${U.w}/w.jpg')`).out;
  val(as(U.w, `select (public.wallet_me() ->> 'claims_pending')::int`), 1, '🔴 (W01 · 0014) wallet_me 에 확인 중(심사 기다림) 수 — 지갑 카드의 「확인 중 1 ›」');
  svc(`select public.claim_review(${Number(claimW) || 0}, true, null)`);
  eq([as(U.w, `select (public.wallet_me() ->> 'claims_pending')::int`).out, earn(U.w, 'win.proof', 'used')], ['0', '1'], '… 확인이 끝나면 0 · 합격 인증 적립이 오늘 한 번');
  eq([earn(U.w, 'verify.done', 'done'), earn(U.w, 'welcome', 'done'), earn(U.w, 'win.proof', 'done'), earn(U.w, 'map.review_visit', 'done')], ['true', 'false', 'false', 'false'],
    '🔴 (W05 · 0014) done = 한 번짜리 규칙을 받았나 — 학교 확인은 받았다 · 첫 로그인은 아직 · 합격 인증은 받았어도 한 번짜리가 아니다(인증마다 준다 · 서버 claim:<번호>) · 방문 리뷰는 하루 상한');
  /* 길 없는 규칙 셋(가게 리뷰 · 장소 제안 · 팀 활동 완료) — 앱에 할 길이 없다 → 값 0(wallet_me 가 안 보낸다 · 서버도 안 준다) */
  val(as(U.w, `select coalesce(string_agg(e ->> 'key', ','), '') from json_array_elements(public.wallet_me() -> 'earn') e where e ->> 'key' in ('map.review', 'map.suggest', 'team.done')`), '',
    '🔴 (W05 · 0014) 앱에 길이 없는 적립 셋(가게 리뷰 · 장소 제안 · 팀 활동 완료)은 지갑 받는 법에 없다');
  eq([svc(`select public.earn_grant_server('${U.w}', 'map.review', 'shop-1')`).out, su(`select count(*) from public.token_ledger where user_id = '${U.w}' and reason = 'earn:map.review'`).out], ['0', '0'],
    '… 서버도 그 규칙으로는 주지 않는다(값 0 — 장부 줄도 없다)');
  /* 🔴 남의 지갑·장부·맡긴 값·심사·주문을 읽는 길이 없다 — 앱이 이제 맡긴 값(ticket_holds)·심사(earn_claims)를 자기 행으로 직접 읽는다(W02 · W03 · W06) */
  val(as(U.w, `select (select count(*) from public.ticket_holds where user_id <> auth.uid()) + (select count(*) from public.earn_claims where user_id <> auth.uid())
    + (select count(*) from public.token_ledger where user_id <> auth.uid()) + (select count(*) from public.wallets where user_id <> auth.uid()) + (select count(*) from public.token_orders where user_id <> auth.uid())`), 0,
    '🔴 (W02 · W03 · W06) 학생에게 남의 맡긴 값·심사·장부·지갑·주문이 한 줄도 안 보인다(자기 행 읽기만)');
  ok(Number(su(`select (select count(*) from public.ticket_holds where user_id <> '${U.w}') + (select count(*) from public.earn_claims where user_id <> '${U.w}')`).out) > 0, '… (대조군) 남의 줄은 실제로 있다(헛도는 검사가 아니다)');
  bad(as(U.a, `update public.ticket_holds set status = 'returned'`), /permission denied/, '🔴 학생이 맡긴 값의 상태를 못 고친다(돌려받기는 서버 함수만)');
  bad(as(U.b, `update public.earn_claims set status = 'approved', tokens = 99`), /permission denied/, '🔴 학생이 자기 심사를 승인으로 못 고친다');
  /* 돈 쪽 함수(지갑 · 장부 · 맡김 · 적립 · 심사 · 주문 · 값 내기 · 초대 · 환불) 중 학생이 부를 수 있는 것 — 계정 번호를 받는 꼴이 없다(창용 도우미 gating_can_open 같은 '나와 그 사람'은 [1] 의 둘 받기 금지가 잰다) */
  const moneyFns = (cond) => su(`select coalesce(string_agg(p.oid::regprocedure::text, ',' order by p.proname), '') from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname ~ '(wallet|ledger|hold|earn|claim|order|token|unlock|invite|refund|settle)' and ${cond}`).out;
  val({ ok: true, out: moneyFns(`has_function_privilege('authenticated', p.oid, 'EXECUTE') and 'uuid'::regtype = any (p.proargtypes::oid[])`) }, '',
    '🔴 학생이 부를 수 있는 돈 쪽 함수는 계정 번호를 받지 않는다(남의 지갑·장부를 묻는 길이 없다 — wallet_me 도 인자 없이 「나」만)');
  ok(/wallet_add\(uuid/.test(moneyFns(`'uuid'::regtype = any (p.proargtypes::oid[])`)), '… (대조군) 계정 번호를 받는 돈 함수는 실제로 있다 — 서버만 부르는 것(wallet_add · earn_grant …)');
  /* 앱이 고르는 칸이 실제로 있다(이름이 틀리면 화면이 조용히 「문제가 생겼어요」가 된다) */
  good(as(U.a, `select id, kind, ref_type, ref_id, price, d_paid, d_free, free_week, status, created_at from public.ticket_holds limit 1`), '앱이 읽는 맡긴 값 칸(W02 · W03)');
  good(as(U.b, `select id, kind, title, status, reason, tokens, created_at, reviewed_at from public.earn_claims limit 1`), '앱이 읽는 심사 칸(W06)');
  good(as(U.a, `select id, d_paid, d_free, reason, ref, idem, created_at from public.token_ledger limit 1`), '앱이 읽는 장부 칸 — 어느 글(ref) · 맡김 번호(idem)(W03)');
}

/* ============================================================ */
console.log('\n[4] 커뮤니티 — 게시판 · 글 · 댓글');
{
  const board = (slug) => su(`select id from public.cm_boards where slug = '${slug}'`).out;
  const FREE = board('free'), QNA = board('qna'), ALL = board('all'), TALK = board('notice-talk'), REV = board('review');
  val(as(U.a, `select count(*) from public.cm_boards_v`), 6, '공용 게시판 여섯이 보인다');
  val(as(U.e, `select string_agg(slug, ',' order by sort) from public.cm_boards_v`), 'all,notice-talk,review', '학교 확인 전(로그인만)에는 모든 학교가 같이 보는 게시판만');
  bad(anon(`select count(*) from public.cm_posts_v`), /permission denied/, 'anon 은 글을 못 읽는다');
  bad(as(U.a, `select count(*) from public.cm_posts`), /permission denied/, '🔴 학생이 글 표를 직접 못 읽는다(익명 글쓴이가 드러난다)');
  const p1 = as(U.a, `select public.post_create(${FREE}, '시험 기간 열람실', '중도 몇 시까지 여나요', true, null, null, null, 0)`).out;
  ok(/^\d+$/.test(p1), '익명 글을 쓴다', p1);
  val(as(U.b, `select nickname || '|' || coalesce(school, '-') || '|' || mine from public.cm_posts_v where id = ${p1}`), '익명|-|false', '같은 학교 B 에게 보인다 — 이름·학교 없이');
  val(as(U.a, `select mine from public.cm_posts_v where id = ${p1}`), 't', '글쓴이에게는 mine');
  val(as(U.c, `select count(*) from public.cm_posts_v where id = ${p1}`), 0, '🔴 다른 학교 C 에게는 안 보인다(학교별로 갈라 보임)');
  val(as(U.e, `select count(*) from public.cm_posts_v where id = ${p1}`), 0, '학교 확인 전 계정에게도 안 보인다');
  const p2 = as(U.c, `select public.post_create(${ALL}, '전국 공모전 정보', '링크 https://example.org/contest', false, null, null, null, 0)`).out;
  val(as(U.a, `select nickname || '|' || school from public.cm_posts_v where id = ${p2}`), '다온|서울대학교', '전체 게시판 글은 다른 학교에도 보인다(링크도 된다)');
  val(as(U.e, `select count(*) from public.cm_posts_v where id = ${p2}`), 1, '… 학교 확인 전 계정도 읽는다');
  bad(as(U.e, `select public.comment_create(${p2}, '댓글', false, null)`), /not_verified/, '… 쓰지는 못한다');
  bad(as(U.a, `select public.post_create(${ALL}, '연락처', '010-1234-5678 로 연락', false, null, null, null, 0)`), /contact/, '전화번호는 못 적는다');
  bad(as(U.a, `select public.post_create(${ALL}, '오픈채팅', 'open.kakao.com/o/abc', false, null, null, null, 0)`), /contact/, '오픈채팅 주소는 못 적는다');
  bad(as(U.c, `select public.post_create(${FREE}, 'x', 'y', false, null, null, null, 5)`), /bounty_off/, '질문 게시판이 아니면 현상금을 못 건다');
  bad(as(U.a, `select public.post_create(${TALK}, '이야기', '본문', false, null, null, null, 0)`), /need_ref/, '공고 이야기는 공고가 붙어야 한다');
  const p3 = as(U.b, `select public.post_create(${TALK}, '이 장학금 성적 기준', '직전 학기만 보나요', false, 'scholarship', 'sch-77', '○○장학금', 0)`).out;
  val(as(U.c, `select posts from public.cm_ref_counts_v where ref_id = 'sch-77'`), 1, '공고마다 이야기 수가 나온다');
  /* 댓글 · 익명 번호 */
  const c1 = as(U.b, `select public.comment_create(${p1}, '밤 11시요', true, null)`).out;
  as(U.a, `select public.comment_create(${p1}, '감사합니다', true, ${c1})`);
  as(U.b, `select public.comment_create(${p1}, '주말은 10시', true, null)`);
  val(as(U.a, `select string_agg(name, ',' order by id) from public.cm_comments_v where post_id = ${p1}`), '익명1,글쓴이,익명1', '익명 번호 — 같은 사람은 같은 번호 · 글쓴이는 글쓴이');
  val(as(U.a, `select comment_count from public.cm_posts_v where id = ${p1}`), 3, '댓글 수');
  val(as(U.c, `select count(*) from public.cm_comments_v where post_id = ${p1}`), 0, '🔴 글을 못 보는 사람은 댓글도 못 본다');
  bad(as(U.c, `select public.comment_create(${p1}, '끼어들기', false, null)`), /not_found/, '… 달지도 못한다');
  /* 추천 */
  bad(as(U.a, `select public.post_vote(${p1})`), /own_target/, '내 글은 추천 못 한다');
  val(as(U.b, `select public.post_vote(${p1})`), 't', '추천');
  val(as(U.b, `select public.post_vote(${p1})`), 'f', '다시 누르면 거둔다');
  as(U.b, `select public.post_vote(${p1})`);
  val(as(U.a, `select like_count from public.cm_posts_v where id = ${p1}`), 1, '추천 수');
  /* 현상금 · 채택 */
  bad(as(U.d, `select public.post_create(${QNA}, '질문', '본문', false, null, null, null, 50)`), /no_tokens/, '현상금 — 토큰이 모자라면 못 건다');
  const q1 = as(U.b, `select public.post_create(${QNA}, '수강신청 팁', '정정 기간에 어떻게 하나요', false, null, null, null, 5)`).out;
  val(as(U.b, `select free from public.wallets`), 55, '현상금 5 가 먼저 나간다');
  const qc = as(U.a, `select public.comment_create(${q1}, '정정 첫날 9시에 들어가세요', false, null)`).out;
  bad(as(U.a, `select public.comment_accept(${qc})`), /not_author/, '채택은 질문 글쓴이만');
  good(as(U.b, `select public.comment_accept(${qc})`), '채택한다');
  val(as(U.a, `select free from public.wallets`), 8, '답한 사람에게 현상금 5 + 채택 적립 3 (받은 것으로)');
  bad(as(U.b, `select public.comment_accept(${qc})`), /already_answered/, '… 한 번뿐');
  const q2 = as(U.b, `select public.post_create(${QNA}, '또 질문', '본문', false, null, null, null, 4)`).out;
  good(as(U.b, `select public.post_delete(${q2})`), '댓글 없는 현상금 글을 지우면');
  val(as(U.b, `select free from public.wallets`), 55, '… 현상금이 돌아온다');
  /* 끌어올리기 */
  good(as(U.b, `select public.post_bump(${q1})`), '끌어올리기(3토큰)');
  bad(as(U.b, `select public.post_bump(${q1})`), /rate:bump/, '… 하루 한 번');
  /* 신고 · 내림 · 되살림 · 회수 */
  good(as(U.a, `select public.report_create('post', ${p2}, '광고·도배', null)`), '신고 1');
  good(as(U.a, `select public.report_create('post', ${p2}, '광고·도배', null)`), '같은 사람이 다시 눌러도 한 건');
  as(U.b, `select public.report_create('post', ${p2}, '광고·도배', null)`);
  val(as(U.d, `select count(*) from public.cm_posts_v where id = ${p2}`), 1, '둘까지는 보인다');
  as(U.d, `select public.report_create('post', ${p2}, '기타', '도배')`);
  val(as(U.a, `select count(*) from public.cm_posts_v where id = ${p2}`), 0, '🔴 서로 다른 세 사람이 신고하면 스스로 내려간다');
  val(as(U.c, `select status from public.cm_posts_v where id = ${p2}`), 'hidden', '… 글쓴이는 내려간 것을 본다');
  bad(as(U.c, `select public.report_create('post', ${p2}, '기타', null)`), /own_target/, '내 글은 신고 못 한다');
  bad(as(U.a, `select count(*) from public.member_reports`), /permission denied/, '신고 표는 학생이 못 읽는다');
  good(svc(`select public.mod_resolve((select min(id) from public.member_reports where target_id = ${p2}), 'none')`), '운영자 — 문제없음');
  val(as(U.a, `select count(*) from public.cm_posts_v where id = ${p2}`), 1, '… 되살아난다');
  val(su(`select count(*) from public.member_reports where target_id = ${p2} and status = 'open'`), 0, '… 같은 글의 신고가 함께 닫힌다');
  /* 차단 */
  good(as(U.b, `select public.block_by_target('post', ${p1})`), '익명 글의 글쓴이를 막는다');
  val(as(U.b, `select label from public.my_blocks_v`), '익명', '🔴 차단 목록에 익명 글쓴이의 이름이 안 남는다');
  val(as(U.b, `select count(*) from public.cm_posts_v where id = ${p1}`), 0, '막으면 그 사람 글이 안 보인다');
  /* 🔴 리뷰 1번 — 익명 글 하나를 막았을 때 그 사람의 이름 있는 글까지 사라지면 글쓴이가 드러난다 */
  const named = as(U.a, `select public.post_create(${FREE}, '이름 걸고 쓴 글', '본문', false, null, null, null, 0)`).out;
  val(as(U.b, `select nickname from public.cm_posts_v where id = ${named}`), '가람이', '🔴 익명 글로 막은 것은 익명 글에만 듣는다 — 같은 사람의 이름 있는 글은 그대로 보인다(사라지면 글쓴이가 드러난다)');
  val(as(U.b, `select count(*) from public.cm_comments_v where post_id = ${q1} and name = '가람이'`), 1, '… 이름으로 단 댓글도 그대로 보인다');
  val(as(U.a, `select count(*) from public.cm_posts_v where id = ${q1}`), 1, '… 상대도 내 이름 있는 글을 그대로 본다');
  good(as(U.b, `select public.block_by_target('post', ${named})`), '이름 있는 글을 가리켜 막으면');
  val(as(U.b, `select string_agg(label, ',' order by id) from public.my_blocks_v`), '익명,가람이', '… 차단 목록에 익명 것과 이름 것이 따로 남는다');
  val(as(U.b, `select count(*) from public.cm_posts_v where id = ${named}`), 0, '… 이름 있는 글이 안 보인다');
  val(as(U.a, `select count(*) from public.cm_posts_v where id = ${q1}`), 0, '… 상대에게도 내 글이 안 보인다(양방향)');
  good(as(U.b, `select public.block_remove((select max(id) from public.my_blocks_v))`), '이름으로 막은 것을 푼다');
  bad(as(U.b, `select public.is_blocked_item('${U.a}', '${U.b}', true)`), /permission denied/, '🔴 학생은 차단 관계를 묻는 함수를 못 부른다(번호 하나로 묻는 도우미도 없다)');
  val(su(`select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'blocked_with'`), 0, '… blocked_with 는 없다(과팅 사진 주소의 계정 번호로 캐묻는 길 — 리뷰 1번)');
  good(as(U.b, `select public.block_remove((select id from public.my_blocks_v))`), '차단을 푼다');
  val(as(U.b, `select count(*) from public.cm_posts_v where id = ${p1}`), 1, '… 다시 보인다');
  /* 학생이 만든 게시판 */
  bad(as(U.e, `select public.board_request('동아리 홍보', null, 'school')`), /not_verified/, '게시판 신청 — 학교 확인이 먼저');
  const bd = as(U.a, `select public.board_request('동아리 홍보', '한국대 동아리 소식', 'school')`).out;
  val(as(U.a, `select status || '/' || mine from public.cm_boards_v where id = ${bd}`), 'pending/true', '신청한 사람에게는 기다림으로 보인다');
  val(as(U.b, `select count(*) from public.cm_boards_v where id = ${bd}`), 0, '🔴 승인 전에는 남에게 안 보인다');
  bad(as(U.a, `select public.post_create(${bd}, '첫 글', '본문', false, null, null, null, 0)`), /board_closed/, '… 글도 못 쓴다');
  bad(as(U.a, `select public.board_request('또 하나', null, 'all')`), /board_pending/, '기다리는 신청은 하나만');
  bad(as(U.a, `select public.board_review(${bd}, true, null)`), /permission denied/, '🔴 학생이 스스로 승인 못 한다');
  good(svc(`select public.board_review(${bd}, true, null)`), '운영자가 승인한다');
  val(as(U.b, `select name from public.cm_boards_v where id = ${bd}`), '동아리 홍보', '같은 학교에 열린다');
  val(as(U.c, `select count(*) from public.cm_boards_v where id = ${bd}`), 0, "'우리 학교만' 게시판은 다른 학교에 안 보인다");
  good(as(U.b, `select public.post_create(${bd}, '밴드부 모집', '신입 부원을 찾아요', false, null, null, null, 0)`), '승인된 게시판에 글을 쓴다');
  bad(as(U.c, `select public.post_create(${bd}, '끼어들기', '본문', false, null, null, null, 0)`), /board_closed/, '다른 학교는 못 쓴다');
  const bd2 = as(U.c, `select public.board_request('운영자 사칭', null, 'all')`);
  bad(bd2, /bad_name/, "게시판 이름에 '운영자'는 못 쓴다");
  const bd3 = as(U.c, `select public.board_request('맛집 탐방', '전국 대학가', 'all')`).out;
  good(svc(`select public.board_review(${bd3}, false, '이미 지도 리뷰가 있어요')`), '거절');
  val(as(U.c, `select status || '/' || reject_reason from public.cm_boards_v where id = ${bd3}`), 'rejected/이미 지도 리뷰가 있어요', '… 신청한 사람이 사유를 본다');
  /* 합격 후기 */
  bad(as(U.a, `select public.post_create(${REV}, '후기', '합격했어요', false, 'activity', 'act-1', '공모전', 0)`), /need_badge/, '🔴 합격 후기는 그 공고의 합격 인증(배지)이 있어야 쓴다');
  bad(as(U.b, `select public.post_create(${REV}, '후기', '합격', true, 'activity', 'act-1', '공모전', 0)`), /anon_off/, '합격 후기는 익명이 안 된다');
  const rv = as(U.b, `select public.post_create(${REV}, '대상 후기', '${'가'.repeat(60)} 여기부터가 진짜 내용', false, 'activity', 'act-1', '공모전', 0)`).out;
  val(as(U.b, `select free from public.wallets`), 67, '후기 작성 적립(15) — 끌어올리기 3 을 뺀 뒤');
  val(as(U.c, `select locked || '/' || char_length(body) from public.cm_posts_v where id = ${rv}`), 'true/40', '🔴 값을 내기 전에는 본문 앞 40자만 나간다');
  val(as(U.c, `select public.review_unlock(${rv})`), 't', '값을 낸다(3토큰)');
  val(as(U.c, `select locked || '/' || (body like '%진짜 내용') from public.cm_posts_v where id = ${rv}`), 'false/true', '… 본문 전체가 나온다');
  val(as(U.c, `select public.review_unlock(${rv})`), 'f', '… 두 번 받지 않는다');
  val(as(U.b, `select free from public.wallets`), 68, '글쓴이에게 열람 몫(1)');
  bad(as(U.b, `select public.post_delete(${rv})`), /has_readers/, '🔴 값을 내고 읽은 사람이 있는 후기는 지우지 못한다');
  bad(as(U.b, `select public.post_create(${REV}, '또 후기', '합격', false, 'activity', 'act-1', '공모전', 0)`), /review_exists/, '한 공고에 후기는 한 번');
  {
    /* 리뷰 6번 — 후기를 쓰고 지우고 다시 쓰면 적립이 또 나왔다 */
    svc(`insert into public.member_badges (user_id, kind, ref, title) values ('${U.b}', 'win', 'act-2', '둘째 공모전')`);
    const rv2 = as(U.b, `select public.post_create(${REV}, '둘째 후기', '합격', false, 'activity', 'act-2', '둘째 공모전', 0)`).out;
    val(as(U.b, `select free from public.wallets`), 83, '둘째 후기 적립(15)');
    good(as(U.b, `select public.post_delete(${rv2})`), '읽은 사람이 없는 후기를 지우면');
    val(as(U.b, `select free from public.wallets`), 68, '🔴 … 그 후기로 받은 적립을 거둔다');
    bad(as(U.b, `select public.post_create(${REV}, '다시 쓴 후기', '합격', false, 'activity', 'act-2', '둘째 공모전', 0)`), /review_exists/, '🔴 … 지운 뒤 다시 써서 또 받을 수 없다(리뷰 6번)');
  }
  {
    /* 리뷰 7번 — 내려간 답은 답이다 · 지운 글의 답은 채택하지 못한다 */
    const q3 = as(U.b, `select public.post_create(${QNA}, '현상금 질문', '본문', false, null, null, null, 5)`).out;
    const a3 = as(U.a, `select public.comment_create(${q3}, '답입니다', false, null)`).out;
    su(`update public.cm_comments set status = 'hidden' where id = ${a3}`);                                   // 신고로 내려간 답
    su(`update public.cm_posts set comment_count = 0 where id = ${q3}`);                                      // 댓글 수 칸이 0 으로 보이는 상태
    bad(as(U.b, `select public.post_delete(${q3})`), /has_comments/, '🔴 답이 내려가 있어도(댓글 수 0) 현상금 글은 지우지 못한다 — 수를 믿지 않고 지금 센다(리뷰 7번)');
    su(`update public.cm_comments set status = 'open' where id = ${a3}`);
    su(`update public.cm_posts set status = 'deleted' where id = ${q3}`);
    bad(as(U.b, `select public.comment_accept(${a3})`), /not_found/, '🔴 지운 글의 답은 채택하지 못한다(현상금을 돌려받고 또 주는 길)');
    su(`update public.cm_posts set status = 'open' where id = ${q3}`);
    good(as(U.b, `select public.comment_accept(${a3})`), '(뒷정리) 열린 글에서는 채택된다');
  }
  val(su(`select count(*) from public.token_ledger where ref ~ '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}'`), 0, '🔴 장부의 ref 에 계정 번호가 없다(글쓴이가 읽은 사람을, 초대한 사람이 초대받은 사람을 알 수 없다 — 리뷰 14번)');
  /* 베스트 글 */
  su(`update public.cm_posts set like_count = 12 where id = ${p1}`);
  bad(as(U.a, `select public.run_best_posts(10)`), /permission denied/, '베스트 선정은 서버만');
  val(svc(`select public.run_best_posts(10)`), 1, '추천이 기준을 넘은 글이 베스트가 된다');
  val(as(U.a, `select free from public.wallets`), 26, '… 글쓴이 적립(10)');
  val(svc(`select public.run_best_posts(10)`), 0, '… 한 번만');
  /* 내린 글의 적립 회수 */
  bad(as(U.c, `select public.report_create('post', ${p1}, '기타', null)`), /not_found/, '🔴 내게 안 보이는 글(다른 학교 게시판)은 신고하지 못한다(리뷰 5번)');
  bad(as(U.c, `select public.block_by_target('post', ${p1})`), /not_found/, '🔴 … 차단도 못 한다(막은 목록으로 글쓴이 닉네임을 알아내는 길)');
  bad(as(U.e, `select public.report_create('post', ${p2}, '기타', null)`), /not_verified/, '🔴 학교 확인 전 계정은 신고하지 못한다(계정 셋이면 무엇이든 내릴 수 있었다)');
  as(U.b, `select public.report_create('post', ${p1}, '기타', null)`);
  good(svc(`select public.mod_resolve((select max(id) from public.member_reports where target_id = ${p1}), 'suspend7')`), '운영자 — 내리고 7일 정지');
  val(as(U.a, `select free from public.wallets`), 16, '🔴 내려간 글로 받은 토큰은 거둔다');
  bad(as(U.a, `select public.post_create(${ALL}, '정지 중', '본문', false, null, null, null, 0)`), /suspended/, '정지된 회원은 글을 못 쓴다');
  su(`update public.members set status = 'ok', suspended_until = null where user_id = '${U.a}'`);

  /* ── 0014 게시판 몫 (2026-12 · 커뮤니티 재설계 R4 · synthesis 5절 · BD-02·03·11·15) ──
     🔴 빨강 먼저 — 0014 가 없으면 칸이 없어 아래가 전부 넘어진다(조용히 지나가지 않는다). 남의 지갑을 움직이지 않는 일만 한다(뒤 절이 잔액을 잰다).
     글 쓰기 하루 상한(10)이 있어 A·D 가 쓴다(B 는 이 절에서 이미 일곱 편) */
  {
    const QNA2 = QNA;
    /* (BD-03) 미리보기 — 목록이 본문을 통째로 받지 않게 창이 앞부분만 준다 · 줄바꿈·여러 칸은 빈칸 하나로 · 80자까지 · 🔴 잠긴 후기는 잘린 본문에서만(새지 않는다) */
    const pv = as(U.a, `select public.post_create(${FREE}, '미리보기 글', E'첫 줄\\n\\n  둘째   줄', false, null, null, null, 0)`).out;
    val(as(U.b, `select preview from public.cm_posts_v where id = ${pv}`), '첫 줄 둘째 줄', '🔴 (BD-03 · 0014) 목록 미리보기 — 줄바꿈·여러 칸을 빈칸 하나로(cm_posts_v.preview)');
    const lg = as(U.d, `select public.post_create(${ALL}, '긴 글', '${'ㄱ'.repeat(120)}', false, null, null, null, 0)`).out;
    val(as(U.a, `select char_length(preview) from public.cm_posts_v where id = ${lg}`), 80, '… 미리보기는 80자까지(본문 4,000자를 목록에서 받지 않는다)');
    val(as(U.a, `select (char_length(preview) <= 40)::text || '/' || (position(E'\\n' in preview) = 0)::text || '/' || (preview like '%진짜%')::text || '/' || locked::text from public.cm_posts_v where id = ${rv}`),
      'true/true/false/true', '🔴 잠긴 합격 후기의 미리보기는 40자 안 · 줄바꿈 없음 · 잠긴 뒤쪽 글자가 새지 않는다(창이 자른 본문에서 만든다)');
    /* (BD-15) 「고침」 — 쓴 지 1분 넘어 제목·본문을 바꾼 글만(edited) */
    const ed = as(U.a, `select public.post_create(${FREE}, '고칠 글', '처음 본문', false, null, null, null, 0)`).out;
    good(as(U.a, `select public.post_edit(${ed}, '고칠 글', '곧바로 고친 본문')`), '쓰자마자 고친다');
    val(as(U.b, `select edited from public.cm_posts_v where id = ${ed}`), 'f', '🔴 (BD-15 · 0014) 쓰고 1분 안에 고친 글은 「고침」이 아니다(cm_posts_v.edited)');
    su(`update public.cm_posts set created_at = now() - interval '2 hours', updated_at = now() - interval '2 hours' where id = ${ed}`);
    val(as(U.b, `select edited from public.cm_posts_v where id = ${ed}`), 'f', '… 고치지 않은 오래된 글도 아니다');
    good(as(U.a, `select public.post_edit(${ed}, '고칠 글', '두 시간 뒤에 고친 본문')`), '두 시간 뒤에 고치면');
    val(as(U.b, `select edited from public.cm_posts_v where id = ${ed}`), 't', '… 「고침」이다');
    /* (BD-15) 질문 게시판 글은 남의 답(열림·내려감 — 지운 것 빼고)이 달리면 고치지 못한다 · 자유게시판은 그대로 */
    const qe = as(U.a, `select public.post_create(${QNA2}, '고치기 잠금 질문', '처음 질문', false, null, null, null, 0)`).out;
    as(U.a, `select public.comment_create(${qe}, '내가 덧붙인 말', false, null)`);
    good(as(U.a, `select public.post_edit(${qe}, '고치기 잠금 질문', '내 댓글만 있을 때 고친다')`), '질문 글 — 내 댓글만 있으면 고쳐진다');
    const qa = as(U.b, `select public.comment_create(${qe}, '답입니다', false, null)`).out;
    bad(as(U.a, `select public.post_edit(${qe}, '고치기 잠금 질문', '답이 달린 뒤 바꾼 질문')`), /has_comments/, '🔴 (BD-15 · 0014) 질문 글에 남의 답이 달리면 고치지 못한다(답을 엉뚱하게 만드는 길 · post_edit)');
    val(su(`select body from public.cm_posts where id = ${qe}`), '내 댓글만 있을 때 고친다', '… 본문은 그대로다');
    good(as(U.b, `select public.comment_delete(${qa})`), '답한 사람이 답을 지우면');
    good(as(U.a, `select public.post_edit(${qe}, '고치기 잠금 질문', '답이 지워진 뒤 고친 질문')`), '… 지운 답만 남은 질문은 고쳐진다');
    const qh = as(U.b, `select public.comment_create(${qe}, '다시 단 답', false, null)`).out;
    su(`update public.cm_comments set status = 'hidden' where id = ${qh}`);
    bad(as(U.a, `select public.post_edit(${qe}, '고치기 잠금 질문', '내려간 답 뒤에 바꾼 질문')`), /has_comments/, '🔴 … 신고로 내려간 답도 답이다(고치지 못한다)');
    const fe = as(U.a, `select public.post_create(${FREE}, '자유 글', '처음', false, null, null, null, 0)`).out;
    as(U.b, `select public.comment_create(${fe}, '댓글', false, null)`);
    good(as(U.a, `select public.post_edit(${fe}, '자유 글', '댓글이 달려도 고친다')`), '자유게시판 글은 남의 댓글이 달려도 고쳐진다');
    /* (BD-02) 게시판의 마지막 새 글 시각 — 새 글 점(이 기기에서 마지막으로 연 뒤) · 🔴 학교별 게시판은 내 학교 글만 센다 · 🔴 (R4 검토) 남이 쓴 글만 센다 */
    val(as(U.c, `select (last_post_at is null)::text from public.cm_boards_v where id = ${FREE}`), 'true', '🔴 (BD-02 · 0014) 다른 학교 글만 있는 학교별 게시판의 마지막 새 글 시각은 비어 있다(cm_boards_v.last_post_at — 남의 학교 글로 점이 켜지지 않는다)');
    val(as(U.a, `select (last_post_at is null)::text from public.cm_boards_v where id = ${FREE}`), 'true', '🔴 (R4 검토) 내 글만 있는 게시판도 비어 있다 — 새 글 점은 남이 쓴 새 글을 알린다(보고 있지 않은 게시판에 쓰면 내 글로 점이 켜졌다)');
    const bfr = as(U.b, `select public.post_create(${FREE}, '같은 학교 남의 글', '본문', false, null, null, null, 0)`).out;   // 같은 학교 B 의 글
    const lastKo = su(`select max(created_at)::text from public.cm_posts where board_id = ${FREE} and status = 'open' and school = '한국대학교' and author <> '${U.a}'`).out;   // 운영자 눈(학생은 표를 못 읽는다)
    eq([/^\d+$/.test(bfr), lastKo !== '', as(U.a, `select last_post_at::text from public.cm_boards_v where id = ${FREE}`).out], [true, true, lastKo], '… 내 학교의 남의 글이 있으면 그중 가장 늦은 글의 시각');
    val(as(U.c, `select (last_post_at is not null)::text from public.cm_boards_v where id = ${ALL}`), 'true', '… 모든 학교가 같이 보는 게시판은 어느 학교 글이든');
    /* (BD-11) 차단 자리 — 🔴 synthesis 9절 3: '나를 차단한 사람'이 드러나지 않게 방향을 가른다.
       내가 막은 사람의 댓글은 열린 답글이 있을 때만 자리 하나(status blocked · 글자·이름 없음) · 나를 막은 사람의 댓글은 지운 댓글과 같은 얼굴(deleted) ·
       답글이 없으면 두 경우 다 줄이 없다 · 익명으로 막은 것은 이름으로 단 댓글에 번지지 않는다 · 다른 사람에게는 그대로 */
    const bp = as(U.d, `select public.post_create(${ALL}, '차단 자리 글', '본문', false, null, null, null, 0)`).out;
    const cb1 = as(U.b, `select public.comment_create(${bp}, '막힐 사람의 첫 댓글', true, null)`).out;
    const rc1 = as(U.c, `select public.comment_create(${bp}, '그 댓글에 남이 단 답글', true, ${cb1})`).out;
    const cb2 = as(U.b, `select public.comment_create(${bp}, '답글 없는 둘째 댓글', true, null)`).out;
    const cbn = as(U.b, `select public.comment_create(${bp}, '이름으로 단 댓글', false, null)`).out;
    const cb3 = as(U.b, `select public.comment_create(${bp}, '스스로 답글을 단 댓글', true, null)`).out;
    as(U.b, `select public.comment_create(${bp}, '제 댓글에 단 제 답글', true, ${cb3})`);
    const ca1 = as(U.a, `select public.comment_create(${bp}, '나중에 막히는 사람의 댓글', true, null)`).out;
    const cd1 = as(U.d, `select public.comment_create(${bp}, '나를 막을 글쓴이의 댓글', true, null)`).out;
    const rc2 = as(U.c, `select public.comment_create(${bp}, '글쓴이 댓글에 단 답글', true, ${cd1})`).out;
    const cd2 = as(U.d, `select public.comment_create(${bp}, '답글 없는 글쓴이 댓글', true, null)`).out;
    good(as(U.a, `select public.block_by_target('comment', ${cb1})`), 'A 가 익명 댓글로 B 를 막는다');
    good(as(U.d, `select public.block_by_target('comment', ${ca1})`), 'D(글쓴이)가 익명 댓글로 A 를 막는다');
    /* 줄 하나를 A 의 눈으로 — 상태|글자|이름|글쓴이 표시|채택 · 없으면 (없음). 익명 번호: 이 글에서 B 가 1 · C 가 2(먼저 단 차례) · D 는 글쓴이 */
    const row = (id) => as(U.a, `select coalesce((select status || '|' || body || '|' || name || '|' || by_author::text || '|' || coalesce(accepted, false)::text from public.cm_comments_v where id = ${id}), '(없음)')`).out;
    eq([row(cb1), row(rc1)], ['blocked|||false|false', 'open|그 댓글에 남이 단 답글|익명2|false|false'],
      '🔴 (BD-11 · 0014) 내가 막은 사람의 댓글 — 남의 답글이 있으면 자리 하나(blocked · 글자·이름 없음) · 그 밑 남의 답글은 그대로(전에는 답글까지 사라졌다)');
    eq([row(cd1), row(rc2)], ['deleted|||false|false', 'open|글쓴이 댓글에 단 답글|익명2|false|false'],
      '🔴 … 나를 막은 사람의 댓글은 지운 댓글과 같은 얼굴(deleted · 글쓴이 표시도 없다) — 차단당한 사실이 드러나지 않는다 · 답글은 그대로');
    val(as(U.a, `select count(*) from public.cm_comments_v where post_id = ${bp} and status = 'blocked'`), 1, '… 「차단한 사람」 자리는 내가 막은 사람에게만(나를 막은 사람 쪽은 blocked 0줄)');
    eq([row(cb2), row(cd2), row(cb3)], ['(없음)', '(없음)', '(없음)'], '🔴 … 남의 답글이 없으면 두 경우 다 줄이 없다(제 댓글에 제가 단 답글은 남의 답글이 아니다)');
    eq(row(cbn), 'open|이름으로 단 댓글|나래|false|false', '🔴 … 익명 댓글로 막은 것은 그 사람이 이름으로 단 댓글에 번지지 않는다');
    val(as(U.c, `select string_agg(status || ':' || name, ',' order by id) from public.cm_comments_v where id in (${cb1}, ${cd1})`), 'open:익명1,open:글쓴이', '… 막지 않은 사람(C)에게는 그대로 보인다');
    /* ── (R4 검토) 차단 자리 옆에서 '나를 막았다'가 새던 길 — 진짜 Postgres 로 재현한 것을 잠근다 ── */
    /* ① 댓글 수 — 표의 칸(열린 댓글 전부)을 그대로 내면 목록 「댓글 10」 · 글 화면 「댓글 4」(그려진 열린 수)가 되어, 아무도 막은 적 없는 학생도 '누군가 나를 막았다'를 안다 */
    const ccOf = (u) => as(u, `select comment_count from public.cm_posts_v where id = ${bp}`).out;
    const openOf = (u) => as(u, `select count(*) from public.cm_comments_v where post_id = ${bp} and status = 'open'`).out;
    eq([ccOf(U.a), openOf(U.a), ccOf(U.c), openOf(U.c), su(`select count(*) from public.cm_comments where post_id = ${bp} and status = 'open'`).out], ['4', '4', '10', '10', '10'],
      '🔴 (BD-11 · R4 검토) 글의 댓글 수(cm_posts_v.comment_count)는 보는 사람 기준 — 서로 막은 사이의 댓글은 세지 않는다(= 그 사람의 창에 보이는 열린 줄 수 · 목록 「댓글 n」과 글 화면이 같다) · 막지 않은 사람에게는 전부');
    /* ② 열리지 않은 줄의 글쓴이 표시 — 진짜 지운 글쓴이 댓글에 by_author 가 남으면 '글쓴이가 지웠다'가 새고 나를 막은 사람의 얼굴(by_author 없음)과도 달라진다 */
    const dn = as(U.d, `select public.comment_create(${bp}, '글쓴이가 지울 이름 댓글', false, null)`).out;
    as(U.c, `select public.comment_create(${bp}, '그 댓글에 단 답글', true, ${dn})`);
    good(as(U.d, `select public.comment_delete(${dn})`), '글쓴이(D)가 답글 달린 제 이름 댓글을 지운다');
    eq(row(dn), 'deleted|||false|false', '🔴 (R4 검토) 지운 댓글의 자리에는 글쓴이 표시도 없다(누가 지웠는지 남기지 않는다 · 나를 막은 사람의 얼굴과 같은 꼴)');
    /* ③ 나를 막은 사람의 채택된 답 — 채택된 답은 지울 수 없어서(comment_delete 'accepted') 지운 얼굴이면 글의 accepted_id 가 가리키는 「채택된 지운 댓글」로 꾸민 자리가 드러난다 →
       내려간 댓글 얼굴 + 채택 그대로(신고로 내려간 채택 답과 같은 꼴). 채택은 운영자 눈(su)으로 — comment_accept 는 지갑을 움직인다(뒤 절이 잔액을 잰다) */
    const tq = as(U.c, `select public.post_create(${TALK}, '채택 자리 질문', '본문', false, 'scholarship', 'sch-r4a', '어느 장학금', 0)`).out;
    const da = as(U.d, `select public.comment_create(${tq}, '나를 막은 사람의 답', true, null)`).out;    // D 는 A 를 익명으로 막았다
    as(U.c, `select public.comment_create(${tq}, '고마워요', true, ${da})`);
    su(`update public.cm_posts set accepted_id = ${da} where id = ${tq}`);
    const tq2 = as(U.c, `select public.post_create(${TALK}, '견줄 질문', '본문', false, 'scholarship', 'sch-r4b', '다른 장학금', 0)`).out;
    const ra = as(U.b, `select public.comment_create(${tq2}, '내려갈 답', false, null)`).out;          // B 의 이름 답(A 가 익명으로 막은 것은 번지지 않는다)
    as(U.c, `select public.comment_create(${tq2}, '고마워요', true, ${ra})`);
    su(`update public.cm_posts set accepted_id = ${ra} where id = ${tq2}`);
    su(`update public.cm_comments set status = 'hidden' where id = ${ra}`);                            // 신고로 내려간 채택 답
    eq([row(da), row(ra), as(U.a, `select (accepted_id = ${da})::text from public.cm_posts_v where id = ${tq}`).out], ['hidden|||false|true', 'hidden|||false|true', 'true'],
      '🔴 (BD-11 · R4 검토) 나를 막은 사람의 채택된 답은 내려간 댓글 얼굴 + 채택 그대로 — 신고로 내려간 채택 답과 같은 꼴(지운 얼굴이면 「채택된 지운 댓글」이라는 있을 수 없는 꼴로 드러났다)');
    /* ④ 자리 줄을 가리키는 신고·차단은 진짜 지운 줄과 똑같이 not_found — 전에는 나를 막은 사람의 얼굴을 막으면 「차단한 사람」 자리로 바뀌었고,
       진짜 지운 이름 댓글을 막으면 차단 목록에 지운 사람 닉네임이 남았다(창이 비운 이름이 그 길로 샜다) */
    const cxn = as(U.c, `select public.comment_create(${bp}, '지울 이름 댓글', false, null)`).out;
    as(U.d, `select public.comment_create(${bp}, '지울 이름 댓글에 단 답글', false, ${cxn})`);
    good(as(U.c, `select public.comment_delete(${cxn})`), 'C 가 답글 달린 제 이름 댓글을 지운다');
    const blocks0 = as(U.a, `select count(*) || '/' || coalesce(string_agg(label, ',' order by id), '') from public.my_blocks_v`).out;
    bad(as(U.a, `select public.block_by_target('comment', ${cd1})`), /not_found/, '🔴 (R4 검토) 나를 막은 사람의 얼굴 줄은 차단 대상이 아니다(막아 보면 「차단한 사람」 자리로 바뀌어 드러났다)');
    bad(as(U.a, `select public.report_create('comment', ${cd1}, '기타', null)`), /not_found/, '… 신고 대상도 아니다(막힌 사람이 나를 막은 사람의 살아 있는 댓글을 신고하던 길)');
    bad(as(U.a, `select public.block_by_target('comment', ${cxn})`), /not_found/, '🔴 … 진짜 지운 이름 댓글도 차단 대상이 아니다(막으면 차단 목록에 지운 사람 닉네임이 남았다)');
    bad(as(U.a, `select public.block_by_target('comment', ${cb1})`), /not_found/, '… 내가 막은 사람의 자리 줄도(이미 막았다)');
    eq([as(U.a, `select count(*) || '/' || coalesce(string_agg(label, ',' order by id), '') from public.my_blocks_v`).out, row(cd1)], [blocks0, 'deleted|||false|false'],
      '… 차단 목록은 그대로 · 나를 막은 사람의 줄은 지운 얼굴 그대로');
    /* ⑤ 막은 사이의 답은 채택 대상이 아니다 — 지운 얼굴 줄을 채택하면 되던 길(현상금이 나가고 '나를 막았다'가 드러났다) · 진짜 지운 답과 같은 not_found */
    const ta = as(U.a, `select public.post_create(${TALK}, '에이의 질문', '본문', false, 'scholarship', 'sch-r4c', '셋째 장학금', 0)`).out;
    const dAns = as(U.d, `select public.comment_create(${ta}, '나를 막은 사람의 답', true, null)`).out;
    const bAns = as(U.b, `select public.comment_create(${ta}, '내가 막은 사람의 답', true, null)`).out;
    bad(as(U.a, `select public.comment_accept(${dAns})`), /not_found/, '🔴 (R4 검토) 나를 막은 사람의 답은 채택하지 못한다 — 지운 답과 같은 not_found(채택되면 꾸민 자리임이 드러나고 현상금이 나갔다)');
    bad(as(U.a, `select public.comment_accept(${bAns})`), /not_found/, '… 내가 막은 사람의 답도(차단을 풀어야 채택한다)');
    val(su(`select coalesce(accepted_id::text, '-') from public.cm_posts where id = ${ta}`), '-', '… 채택이 남지 않았다');
    /* (BD-02) 마지막 새 글 시각도 막은 사이의 글은 세지 않는다 — 목록에 안 보이는 글로 새 글 점이 켜지면 헛걸음(나를 막은 D 의 익명 글 · A 의 눈 / 막지 않은 C 의 눈) */
    const lp = as(U.d, `select public.post_create(${ALL}, '나를 막은 사람의 새 익명 글', '본문', true, null, null, null, 0)`).out;
    const lpAt = su(`select created_at::text from public.cm_posts where id = ${lp}`).out;
    eq([as(U.a, `select (last_post_at is not distinct from '${lpAt}'::timestamptz)::text from public.cm_boards_v where id = ${ALL}`).out,
      as(U.c, `select (last_post_at is not distinct from '${lpAt}'::timestamptz)::text from public.cm_boards_v where id = ${ALL}`).out], ['false', 'true'],
      '🔴 (BD-02 · 0014) 서로 막은 사이의 글은 게시판의 마지막 새 글 시각에 넣지 않는다(목록에 없는 글로 새 글 점이 켜지지 않게) · 막지 않은 사람에게는 넣는다');
    val(as(U.d, `select (last_post_at is not distinct from '${lpAt}'::timestamptz)::text from public.cm_boards_v where id = ${ALL}`), 'false', '🔴 (R4 검토) … 쓴 사람 자신에게도 넣지 않는다(내 글로 내 새 글 점이 켜지지 않는다)');
    good(as(U.d, `select public.post_delete(${lp})`), '(뒷정리) 그 글을 지운다');
    /* 지운·내려간 댓글은 답글이 있을 때만 자리 — 이름도 없이(열리지 않은 줄은 전부 이름이 빈 글자) */
    const cdl = as(U.c, `select public.comment_create(${bp}, '지울 댓글', true, null)`).out;
    as(U.d, `select public.comment_create(${bp}, '지울 댓글에 단 답글', false, ${cdl})`);
    good(as(U.c, `select public.comment_delete(${cdl})`), 'C 가 답글 달린 댓글을 지운다');
    val(as(U.a, `select status || '|' || body || '|' || name from public.cm_comments_v where id = ${cdl}`), 'deleted||', '… 지운 댓글의 자리는 글자·이름 없이');
    good(as(U.a, `select public.block_remove((select max(id) from public.my_blocks_v))`), '(뒷정리) A 의 차단을 푼다');
    good(as(U.d, `select public.block_remove((select max(id) from public.my_blocks_v))`), '(뒷정리) D 의 차단을 푼다');
    val(su(`select count(*) from public.member_blocks where blocker in ('${U.a}', '${U.d}')`), 0, '(뒷정리) 뒤 절이 쓰는 사이에 차단이 남지 않는다');
  }
}

/* ============================================================ */
console.log('\n[5] 팀 빌딩 — 모집 · 지원 · 영입 · 팀 방');
{
  bad(as(U.b, `select public.team_post_create('act-9', '○○ 공모전', '팀원', '카톡 open.kakao.com/x', '{기획}', 2, false, 30, 2)`), /contact/, '모집 글에 오픈채팅 주소는 못 적는다');
  bad(as(U.b, `select public.team_post_create('act-9', '○○ 공모전', '팀원', '자료 https://x.y', '{기획}', 2, false, 30, 2)`), /contact/, '… 링크도 못 적는다');
  bad(as(U.b, `select public.team_post_create('act-9', '○○ 공모전', '팀원', '기획 둘', '{기획}', 2, false, 30, 21)`), /bad_price/, '🔴 지원 값은 정해진 위(price.max)를 넘지 못한다');
  bad(as(U.b, `select public.team_post_create('act-9', '○○ 공모전', '팀원', '기획 둘', '{기획}', 2, false, 30, -1)`), /bad_price/, '… 0 아래도 안 된다');
  bad(as(U.b, `select public.team_post_create('act-9', '○○ 공모전', '팀원', '기획 둘', '{기획}', 2, false, 30, null)`), /bad_price/, '… 값을 안 정하고는 못 올린다');
  const tp = as(U.b, `select public.team_post_create('act-9', '○○ 공모전', '디자이너 구해요', '기획 둘이 있어요', '{디자인,개발}', 2, false, 30, 3)`).out;
  ok(/^\d+$/.test(tp), '모집 글을 쓴다(지원 값 3 — 팀장이 정했다)', tp);
  val(as(U.c, `select price from public.team_posts_v where id = ${tp}`), 3, '🔴 그 글의 값이 올린 사람이 정한 그대로 보인다');
  val(as(U.c, `select posts from public.team_post_counts_v where activity_id = 'act-9'`), 1, '🔴 공고마다 모집 글 수가 나온다(공고 카드에 쓴다)');
  val(as(U.e, `select title from public.team_posts_v where id = ${tp}`), '디자이너 구해요', '로그인만 한 계정도 모집 글은 읽는다');
  bad(as(U.e, `select public.team_apply(${tp}, '저요')`), /not_verified/, '… 지원은 학교 확인 뒤');
  bad(as(U.b, `select public.team_apply(${tp}, '내 글')`), /own_target/, '내 글에는 지원 못 한다');
  resetFree(U.c, 'team_apply');
  const c0 = tok(U.c);
  /* (0014 · 재설계 R5 · RC-03) 맡을 역할 — 그 글이 찾는 역할 중 하나(역할 없는 글은 비운다 · 늘어난 셋째 인자) */
  bad(as(U.c, `select public.team_apply(${tp}, '편집 해요', '영상')`), /bad_role/, '🔴 (RC-03 · 0014) 그 글이 찾지 않는 역할로는 지원하지 못한다');
  const of1 = as(U.c, `select public.team_apply(${tp}, '디자인 가능해요', '디자인')`).out;
  eq([freeLeft(U.c, 'team_apply'), tok(U.c), su(`select count(*) from public.ticket_holds where user_id = '${U.c}' and status = 'held'`).out], [1, c0, '1'],
    '지원하면 이번 주 무료 한 번이 맡겨진다(토큰은 그대로)');
  val(as(U.c, `select held_tokens::text || '/' || held_free::text from public.team_offers_v where id = ${of1}`), '0/true', '보낸 사람에게 무엇을 맡겼는지 보인다');
  val(as(U.b, `select coalesce(held_tokens::text, '-') || '/' || coalesce(held_free::text, '-') from public.team_offers_v where id = ${of1}`), '-/-', '🔴 받은 쪽에는 상대가 무엇을 맡겼는지 나가지 않는다');
  bad(as(U.c, `select public.team_apply(${tp}, '또')`), /offer_exists/, '같은 글에 두 번 못 낸다');
  val(as(U.b, `select incoming || '/' || other_nickname || '/' || other_school || '/' || role from public.team_offers_v where id = ${of1}`), 'true/다온/서울대학교/디자인', '팀장에게 지원자와 🔴 (RC-03 · 0014) 고른 역할이 보인다');
  val(as(U.a, `select count(*) from public.team_offers_v`), 0, '🔴 남의 지원은 안 보인다');
  bad(as(U.c, `select public.team_offer_answer(${of1}, true)`), /not_found/, '보낸 사람이 스스로 수락 못 한다');
  /* (0014 · RC-12 · D23) 거절 — 까닭 하나(정해진 낱말) · 답한 때 · 거절된 사람은 같은 글에 다시 못 낸다. D 가 지원하고 팀장이 거절한다(C 는 아래에서 받아들여진다) */
  resetFree(U.d, 'team_apply');
  const ofD = as(U.d, `select public.team_apply(${tp}, '개발 해요', '개발')`).out;
  ok(/^\d+$/.test(ofD), 'D 가 개발로 지원한다', ofD);
  bad(as(U.b, `select public.team_offer_answer(${ofD}, false, 'busy')`), /bad_reason/, '🔴 (RC-12 · 0014) 정해진 까닭 밖의 낱말로는 거절하지 못한다');
  bad(as(U.a, `select public.team_offer_answer(${ofD}, false, 'schedule')`), /not_found/, '🔴 받은 사람이 아니면 남의 지원에 답하지 못한다');
  good(as(U.b, `select public.team_offer_answer(${ofD}, false, 'schedule')`), '팀장이 까닭(일정)을 골라 거절한다');
  eq([freeLeft(U.d, 'team_apply'), su(`select count(*) from public.ticket_holds where user_id = '${U.d}' and status = 'returned'`).out], [2, '1'], '🔴 거절되면 맡긴 것이 돌아온다');
  val(as(U.d, `select status || '/' || reason || '/' || (answered_at is not null)::text || '/' || coalesce(ended_by, '-') from public.team_offers_v where id = ${ofD}`), 'declined/schedule/true/-',
    '🔴 (RC-12 · 0014) 거절된 사람에게 까닭과 답한 때가 보인다(끝난 까닭 ended_by 는 거두기·마감·탈퇴에만)');
  val(as(U.b, `select reason from public.team_offers_v where id = ${ofD}`), 'schedule', '… 팀장에게도 고른 까닭이 보인다');
  val(as(U.a, `select count(*) from public.team_offers_v where id = ${ofD}`), 0, '🔴 남의 거절 까닭은 안 보인다(지원한 사람 · 받은 사람만)');
  bad(as(U.d, `select public.team_apply(${tp}, '다시 해 볼게요', '개발')`), /declined_before/, '🔴 (RC-12 · D23) 거절된 사람은 같은 글에 다시 지원하지 못한다(전에는 화면만 막고 서버는 받았다)');
  eq([freeLeft(U.d, 'team_apply'), su(`select count(*) from public.team_offers where post_id = ${tp} and from_user = '${U.d}'`).out], [2, '1'], '… 막히면 맡기지도 · 신청을 남기지도 않는다');
  const room = as(U.b, `select public.team_offer_answer(${of1}, true, 'none')`).out;
  ok(/^\d+$/.test(room), '수락하면 팀 방 번호가 나온다', room);
  eq([freeLeft(U.c, 'team_apply'), su(`select count(*) from public.ticket_holds where user_id = '${U.c}' and status = 'consumed'`).out], [1, '1'], '🔴 수락되면 맡긴 것이 쓰인다');
  val(su(`select (answered_at is not null)::text || '/' || coalesce(reason, '-') from public.team_offers where id = ${of1}`), 'true/-', '🔴 (0014) 받으면 답한 때가 적히고 · 까닭은 받기에 붙지 않는다(넘겨도 버린다)');
  val(as(U.c, `select room_id || '/' || my_offer || '/' || joined from public.team_posts_v where id = ${tp}`), `${room}/accepted/1`, '지원자에게 방이 열린다');
  /* 팀 방 */
  good(as(U.c, `select public.room_send(${room}, '안녕하세요')`), '방에서 말한다');
  good(as(U.b, `select public.room_send(${room}, '반가워요')`), '팀장도');
  val(as(U.b, `select string_agg(body, '|' order by id) from public.room_messages_v where room_id = ${room}`), '안녕하세요|반가워요', '구성원은 읽는다');
  val(as(U.b, `select unread || '/' || people from public.rooms_v where id = ${room}`), '0/2', '방 목록 — 내가 마지막에 말했으면 안 읽은 것 0');
  val(as(U.c, `select unread from public.rooms_v where id = ${room}`), 1, '… 상대에게는 1');
  val(as(U.a, `select count(*) from public.room_messages_v where room_id = ${room}`), 0, '🔴 방 밖 사람은 한 줄도 못 읽는다');
  val(as(U.a, `select count(*) from public.room_members_v where room_id = ${room}`), 0, '… 구성원도 못 본다');
  bad(as(U.a, `select public.room_send(${room}, '끼어들기')`), /not_member/, '… 말하지도 못한다');
  bad(as(U.a, `select count(*) from public.room_messages`), /permission denied/, '대화 표는 학생이 직접 못 읽는다');
  val(as(U.c, `select string_agg(nickname || ':' || me, ',' order by no) from public.room_members_v where room_id = ${room}`), '나래:false,다온:true', '구성원은 자리 번호·닉네임으로만 보인다');
  /* 영입 */
  good(as(U.a, `select public.team_card_save('{개발}', 'React · Figma', '프론트 개발 2년', true, 3)`), '「팀 구해요」 카드를 연다(나에게 영입 제안을 보내는 값 3 — 카드 주인이 정한다)');
  bad(as(U.a, `select public.team_card_save('{개발}', 'React', null, true, 21)`), /bad_price/, '카드의 값도 정해진 위를 넘지 못한다');
  bad(as(U.a, `select public.team_card_save('{개발}', '카톡 kakao.com/x', null, true, 3)`), /contact/, '카드에 연락처는 못 적는다');
  val(as(U.b, `select nickname || '/' || wins || '/' || price from public.team_cards_v where not mine`), '가람이/0/3', '팀장이 카드와 그 값을 본다');
  val(as(U.e, `select count(*) from public.team_cards_v`), 0, '학교 확인 전 계정은 카드를 못 본다');
  const cardA = as(U.b, `select id from public.team_cards_v where nickname = '가람이'`).out;
  bad(as(U.c, `select public.team_scout(${tp}, ${cardA}, '같이 해요')`), /post_closed/, '남의 모집 글로는 영입 못 한다');
  /* 무료 횟수도 토큰도 없으면 못 보낸다 → 토큰이 있으면 카드 주인이 정한 값만큼 맡긴다 */
  useUpFree(U.b, 'team_scout');
  const bKeep = su(`select paid::text || ',' || free::text from public.wallets where user_id = '${U.b}'`).out.split(',').map(Number);
  su(`update public.wallets set paid = 0, free = 2 where user_id = '${U.b}'`);
  bad(as(U.b, `select public.team_scout(${tp}, ${cardA}, '개발 맡아 주세요')`), /no_tokens/, '🔴 값(3)만큼 토큰이 없으면 영입 제안을 못 보낸다');
  val(su(`select count(*) from public.team_offers where kind = 'scout'`), 0, '… 실패하면 제안도 안 남는다');
  su(`update public.wallets set paid = ${bKeep[0]}, free = ${bKeep[1]} where user_id = '${U.b}'`);
  const b0 = tok(U.b), a0 = tok(U.a);
  const of3 = as(U.b, `select public.team_scout(${tp}, ${cardA}, '개발 맡아 주세요')`).out;
  eq([tok(U.b), as(U.b, `select held_tokens::text || '/' || held_free::text from public.team_offers_v where id = ${of3}`).out], [b0 - 3, '3/false'], '🔴 카드 주인이 정한 값(3)만큼 토큰이 맡겨진다');
  /* (재설계 R8 · W02) 앱의 「맡긴 토큰」 시트는 맡긴 값(ticket_holds · 자기 행)과 보낸 신청(team_offers_v)을 종류 + 글 번호 + **생긴 때**로 잇는다 — 한 글에서 보낸 영입 제안이 여럿이면
     글 번호만으로는 어느 맡김이 어느 제안인지 모른다. 둘은 한 함수(한 거래) 안에서 생겨 now() 가 같다 — 그 약속을 잰다(따로 생기게 바꾸면 시트의 값·「거두기」가 엇갈린다) */
  val(su(`select string_agg((h.created_at = o.created_at)::text || ':' || h.kind || ':' || (h.ref_type || ':' || h.ref_id = 'team_post:' || o.post_id)::text, ',' order by o.id)
    from public.team_offers o join public.ticket_holds h on h.id = o.hold_id where o.id in (${Number(of1) || 0}, ${Number(of3) || 0})`), 'true:team_apply:true,true:team_scout:true',
    '🔴 (W02) 지원·영입 제안의 맡긴 값은 신청과 같은 때에 생기고 그 글(team_post:<번호>)을 가리킨다 — 앱이 맡긴 값 ↔ 신청을 잇는 열쇠');
  val(as(U.a, `select kind || '/' || incoming || '/' || other_nickname from public.team_offers_v where id = ${of3}`), 'scout/true/나래', '받은 사람에게 제안이 보인다');
  good(as(U.a, `select public.team_offer_answer(${of3}, true)`), '받은 사람이 수락한다');
  eq([tok(U.b), tok(U.a)], [b0 - 3, a0], '🔴 쓰인 값은 사라진다 — 값을 정한 사람(카드 주인)에게 가지 않는다');
  val(as(U.a, `select count(*) from public.room_messages_v where room_id = ${room}`), 2, '… 이제 팀 방을 읽는다');
  val(as(U.b, `select status || '/' || joined from public.team_posts_v where id = ${tp}`), 'closed/2', '🔴 정원이 차면 글이 마감된다');
  /* 무응답 → 반환 */
  const tp2 = as(U.b, `select public.team_post_create(null, null, '스터디 팀', '같이 준비해요', '{}', 3, true, 30, 2)`).out;
  val(as(U.c, `select count(*) from public.team_posts_v where id = ${tp2}`), 0, "'우리 학교만' 모집 글은 다른 학교에 안 보인다");
  bad(as(U.c, `select public.team_apply(${tp2}, '저요')`), /other_school/, '… 지원도 안 된다');
  good(as(U.a, `select public.team_apply(${tp2}, '저요')`), 'A 가 지원한다');
  su(`update public.team_offers set expires_at = now() - interval '1 hour' where post_id = ${tp2}`);
  bad(as(U.a, `select public.team_run_expiry()`), /permission denied/, '만료 정리는 서버만');
  val(svc(`select public.team_run_expiry()`), 1, '72시간 무응답이면 만료된다');
  eq(freeLeft(U.a, 'team_apply'), 2, '🔴 … 맡긴 것이 돌아온다');
  good(as(U.a, `select public.team_apply(${tp2}, '다시')`), '다시 지원');
  su(`update public.team_offers set expires_at = now() - interval '1 hour' where post_id = ${tp2} and status = 'waiting'`);
  const lateOffer = su(`select id from public.team_offers where post_id = ${tp2} and status = 'waiting'`).out;
  val(as(U.b, `select public.team_offer_answer(${lateOffer}, true)`), -1, '기한이 지난 신청에 답하면 오류 대신 -1 이 온다');
  eq([su(`select status from public.team_offers where post_id = ${tp2} order by id desc limit 1`).out, freeLeft(U.a, 'team_apply')],
    ['expired', 2], '🔴 … 그 자리에서 만료로 적히고 맡긴 것이 돌아온다(오류를 내면 그 처리가 함께 되돌려졌다 — 리뷰 15번)');
  good(as(U.a, `select public.team_apply(${tp2}, '세 번째')`), '또 지원');
  /* 토큰으로 낸 지원도 글이 닫히면 돌아온다 · 값이 0 인 글은 맡기는 것 없이 지원한다 */
  useUpFree(U.a, 'team_apply');
  const ofCancel = as(U.a, `select id from public.team_offers_v where post_id = ${tp2} and status = 'waiting'`).out;
  good(as(U.a, `select public.team_offer_cancel(${ofCancel})`), '(무료로 낸 지원을 거두고)');
  /* (0014 · RC-04) 끝난 까닭 — 보낸 사람이 거뒀나(sender) · 글이 닫혔나(post) · 탈퇴(forget) — 전에는 셋 다 cancelled 하나라 마감으로 끝난 지원자가 「거둔 신청」을 읽었다 */
  val(as(U.a, `select status || '/' || coalesce(ended_by, '-') from public.team_offers_v where id = ${ofCancel}`), 'cancelled/sender', '🔴 (RC-04 · 0014) 거둔 신청은 ended_by=sender');
  useUpFree(U.a, 'team_apply');
  const a1 = tok(U.a);
  good(as(U.a, `select public.team_apply(${tp2}, '토큰으로')`), '무료 횟수가 없을 때 지원한다');
  eq(tok(U.a), a1 - 2, '… 그 글의 값(2)만큼 토큰이 맡겨진다');
  good(as(U.b, `select public.team_post_close(${tp2})`), '팀장이 글을 닫으면');
  eq(tok(U.a), a1, '🔴 … 기다리던 지원의 토큰이 돌아온다');
  eq([as(U.a, `select status || '/' || coalesce(ended_by, '-') from public.team_offers_v where post_id = ${tp2} order by id desc limit 1`).out,
    as(U.b, `select coalesce(ended_by, '-') from public.team_offers_v where post_id = ${tp2} order by id desc limit 1`).out], ['cancelled/post', 'post'],
    '🔴 (RC-04 · 0014) 글을 닫아 끝난 지원은 ended_by=post — 보낸 사람(「글이 마감됨」) · 팀장(「마감으로 끝남」) 둘 다 본다');
  const tp0 = as(U.b, `select public.team_post_create(null, null, '값 없는 팀', '누구나', '{}', 2, false, 30, 0)`).out;
  good(as(U.c, `select public.team_apply(${tp0}, '저요', '  ')`), '값이 0 인 글에 지원한다(빈 글자 역할은 역할 없음)');
  val(su(`select coalesce(hold_id::text, 'null') || '/' || coalesce(role, '-') from public.team_offers where post_id = ${tp0}`), 'null/-', '… 맡기는 것이 없다(무료 횟수도 줄지 않는다) · 역할 칸은 비어 있다');
  /* (0014 · R5) 정원이 차서 저절로 닫힌 글 — 기다리던 다른 신청도 마감으로 끝나고 맡긴 값이 곧바로 돌아온다(전에는 72시간 기한까지 묶였다 · 「정원이 차면 자동 마감 · 마감하면 대기 지원 모두 반환」) */
  {
    const tp3 = as(U.b, `select public.team_post_create(null, null, '한 명만 구해요', '기획 하나', '{기획}', 1, false, 30, 2)`).out;
    resetFree(U.c, 'team_apply'); resetFree(U.d, 'team_apply');
    const oC = as(U.c, `select public.team_apply(${tp3}, '기획 해요', '기획')`).out;
    const oD = as(U.d, `select public.team_apply(${tp3}, '저도요', '기획')`).out;
    ok(/^\d+$/.test(oC) && /^\d+$/.test(oD), 'C · D 가 한 자리 글에 지원한다(무료 한 번씩 맡긴다)', [oC, oD]);
    const r3 = as(U.b, `select public.team_offer_answer(${oD}, true)`).out;
    ok(/^\d+$/.test(r3), '팀장이 D 를 받는다 — 자리가 차서 글이 닫힌다', r3);
    eq([as(U.c, `select status || '/' || coalesce(ended_by, '-') from public.team_offers_v where id = ${oC}`).out, freeLeft(U.c, 'team_apply'),
      as(U.b, `select status from public.team_posts_v where id = ${tp3}`).out],
      ['cancelled/post', 2, 'closed'], '🔴 (R5 · 0014) 정원이 차 저절로 닫히면 기다리던 C 의 신청은 ended_by=post 로 끝나고 맡긴 무료 한 번이 곧바로 돌아온다');
    good(as(U.d, `select public.room_leave(${r3})`), '(뒷정리) D 가 그 팀 방에서 나간다');
  }
  /* (R5 검토) 마감과 거두기가 엇갈려도 먼저 끝난 거두기는 거두기(ended_by=sender)로 남는다 — 진짜 두 연결로 엇갈리게 한다.
     C 의 거두기가 그 신청 줄을 쥔 채 1.5초 머무는 사이 팀장이 글을 닫는다 → 닫기의 고리가 그 줄을 기다렸다가 다시 재서 건너뛰어야 한다.
     🔴 고리에 for update 가 없으면 닫기가 낡은 상태(waiting)를 읽고 잠금이 풀리자 sender 를 post 로 덮어썼다(지원자 화면 「거둠」 → 「글이 마감됨」) */
  {
    const tp4 = as(U.b, `select public.team_post_create(null, null, '엇갈리는 팀', '여럿', '{기획}', 3, false, 30, 0)`).out;
    const oX = as(U.c, `select public.team_apply(${tp4}, '해요', '기획')`).out;
    ok(/^\d+$/.test(oX), 'C 가 값 0 글에 지원한다(엇갈림 준비)', oX);
    const slow = new Promise((resolve) => {
      const ch = spawn('psql', ['-h', HOST, '-p', PORT, '-U', USER, '-d', DB, '-At', '-q', '-v', 'ON_ERROR_STOP=1', '-f', '-'], { stdio: ['pipe', 'pipe', 'pipe'] });
      let out = '', err = '';
      ch.stdout.on('data', (b) => { out += b; });
      ch.stderr.on('data', (b) => { err += b; });
      ch.on('close', (code) => resolve({ ok: code === 0, out: out.trim(), err: err.trim() }));
      ch.stdin.end(wrap('authenticated', { sub: U.c, role: 'authenticated' }, `select public.team_offer_cancel(${oX});\nselect pg_sleep(1.5)`));
    });
    /* 거두기가 줄을 쥐고 쉬는 중인지 본다(그 연결의 지금 물음이 pg_sleep) — 시각에 기대지 않는다 */
    let held = false;
    for (let i = 0; i < 100 && !held; i++) {
      held = su(`select count(*) from pg_stat_activity where datname = current_database() and pid <> pg_backend_pid() and state = 'active' and query like '%pg_sleep(1.5)%'`).out === '1';
      if (!held) spawnSync('sleep', ['0.05']);
    }
    ok(held, '(엇갈림 준비) C 의 거두기가 신청 줄을 쥔 채 머문다');
    const close = as(U.b, `select public.team_post_close(${tp4})`);   // 거두기가 끝날 때까지 기다린다
    const cancel = await slow;
    eq([cancel.ok, close.ok, su(`select status || '/' || coalesce(ended_by, '-') from public.team_offers where id = ${oX}`).out],
      [true, true, 'cancelled/sender'], '🔴 (R5 검토 · 0014) 마감과 거두기가 엇갈려도 먼저 끝난 거두기는 ended_by=sender 로 남는다(닫기 고리가 그 줄을 다시 재서 건너뛴다)');
  }
  resetFree(U.a);
  good(as(U.c, `select public.room_leave(${room})`), '방에서 나간다');
  val(as(U.c, `select count(*) from public.rooms_v`), 0, '… 목록에서 사라진다');
  good(as(U.a, `select public.report_create('message', (select min(id) from public.room_messages_v where room_id = ${room} and not mine), '욕설·비방', null)`), '대화도 신고할 수 있다');
}

/* ============================================================ */
console.log('\n[6] 과팅 · 학팅');
{
  ok(verify('e', '서울대학교', '마루', '경제학부') === null, 'E(서울대) 확인', null);
  ok(verify('f', '서울대학교', '바다', '경제학부') === null, 'F(서울대) 확인', null);
  ok(verify('g', '한국대학교', '사랑', '경영학과') === null, 'G(한국대) 확인', null);
  ok(verify('h', '한국대학교', '아름', '국어국문학과') === null, 'H(한국대) 확인', null);
  bad(as(U.b, `select public.gating_profile_save('여', 24, '안녕하세요', '{영화}', null)`), /need_adult/, '🔴 성인 확인 전에는 과팅 프로필을 못 만든다');
  for (const k of ['b', 'c', 'e', 'f', 'g', 'h']) svc(`select public.member_set_adult('${U[k]}', 'ci2-${k}', true)`);
  val(as(U.b, `select count(*) from public.gating_posts_v`), 0, '과팅 프로필 전에는 글이 안 보인다');
  /* 한국대 남: A·G · 여: B(다른 편) / 서울대 여: C·E·F */
  good(as(U.a, `select public.gating_profile_save('남', 22, '영화 좋아해요', '{영화,러닝}', 'gating/${U.a}/p.jpg')`), 'A 과팅 프로필(사진 포함)');
  bad(as(U.a, `select public.gating_profile_save('여', 22, null, '{}', null)`), /gender_fixed/, '🔴 성별은 한 번 정하면 못 바꾼다');
  bad(as(U.g, `select public.gating_profile_save('남', 23, '인스타 instagram.com/x', '{}', null)`), /contact/, '소개에 연락처는 못 적는다');
  bad(as(U.g, `select public.gating_profile_save('남', 23, null, '{}', 'gating/${U.a}/p.jpg')`), /bad_path/, '남의 사진 주소는 못 쓴다');
  good(as(U.g, `select public.gating_profile_save('남', 23, '운동 좋아해요', '{헬스}', null)`), 'G 프로필');
  good(as(U.h, `select public.gating_profile_save('남', 24, null, '{}', null)`), 'H 프로필');
  good(as(U.b, `select public.gating_profile_save('여', 24, null, '{}', null)`), 'B 프로필');
  good(as(U.c, `select public.gating_profile_save('여', 23, '맛집 탐방', '{맛집}', null)`), 'C 프로필');
  good(as(U.e, `select public.gating_profile_save('여', 24, null, '{}', null)`), 'E 프로필');
  good(as(U.f, `select public.gating_profile_save('여', 25, null, '{}', null)`), 'F 프로필');
  val(as(U.a, `select public.gating_me() ->> 'photo_status'`), 'pending', '사진은 운영자 확인을 기다린다');
  /* 글 열기 — 여는 값은 서버가 정한다(5) · 참가 값은 주선자가 정한다 */
  useUpFree(U.g, 'gating_open');
  su(`update public.wallets set paid = 0, free = 4 where user_id = '${U.g}'`);
  bad(as(U.g, `select public.gating_post_create('hakting', 2, false, 'any', null, '2:2 학팅 해요', 3)`), /no_tokens/, '🔴 무료 횟수도 여는 값(5)만큼의 토큰도 없으면 글을 못 연다');
  val(su(`select count(*) from public.gating_posts`), 0, '… 실패하면 글도 안 남는다');
  bad(as(U.a, `select public.gating_post_create('hakting', 2, true, 'weekend_eve', '홍대', '2:2 학팅 구해요', 21)`), /bad_price/, '🔴 참가 값은 정해진 위를 넘지 못한다');
  bad(as(U.a, `select public.gating_post_create('hakting', 2, true, 'weekend_eve', '홍대', '카톡 open.kakao.com/x', 4)`), /contact/, '글에 오픈채팅 주소는 못 적는다');
  const gp = as(U.a, `select public.gating_post_create('hakting', 2, true, 'weekend_eve', '홍대', '2:2 학팅 구해요', 4)`).out;
  ok(/^\d+$/.test(gp), 'A 가 2:2 학팅 글을 연다(참가 값 4 — 주선자가 정했다)', gp);
  eq(freeLeft(U.a, 'gating_open'), 0, '… 여는 값이 맡겨진다(이번 주 무료 한 번)');
  val(as(U.c, `select price from public.gating_posts_v where id = ${gp}`), 4, '🔴 참가 값이 주선자가 정한 그대로 보인다');
  bad(as(U.a, `select public.gating_post_create('gwating', 3, false, 'any', null, '또', 0)`), /rate:gating_posts/, '열린 글은 하나만');
  val(as(U.c, `select host_joined || ':' || guest_joined || '/' || size from public.gating_posts_v where id = ${gp}`), '1:0/2', '상대에게 자리 현황이 보인다');
  val(as(U.d, `select count(*) from public.gating_posts_v`), 0, '🔴 성인 확인·과팅 프로필이 없는 회원에게는 안 보인다');
  /* 초대 — 같은 팀 친구 */
  bad(as(U.a, `select public.gating_invite(${gp}, '나래')`), /cannot_invite/, '같은 팀 자리에 다른 성별은 못 부른다');
  bad(as(U.a, `select public.gating_invite(${gp}, '다온')`), /cannot_invite/, '… 다른 학교도 못 부른다');
  {
    const errs = ['나래', '다온', '라온', '없는닉네임'].map((n) => as(U.a, `select public.gating_invite(${gp}, '${n}')`).err.replace(/\s*\|.*$/, ''));
    ok(new Set(errs).size === 1 && /cannot_invite/.test(errs[0]), '🔴 부를 수 없는 까닭을 가려 말하지 않는다 — 성별이 다른 사람 · 다른 학교 · 과팅을 안 쓰는 사람 · 없는 닉네임이 전부 같은 답(닉네임으로 과팅 가입·성별을 캐묻는 길 — 리뷰 11번)', errs);
  }
  const inv = as(U.a, `select public.gating_invite(${gp}, '사랑')`).out;
  val(as(U.g, `select status || '/' || side from public.gating_seats_v where id = ${inv}`), 'invited/host', '초대받은 사람에게 보인다');
  val(as(U.c, `select count(*) from public.gating_seats_v where id = ${inv}`), 0, '… 남에게는 초대가 안 보인다');
  /* 신청 — 참가권 */
  bad(as(U.b, `select public.gating_apply(${gp}, 'guest')`), /same_school/, '학팅 — 같은 학교는 상대 팀에 못 앉는다');
  bad(as(U.h, `select public.gating_apply(${gp}, 'guest')`), /side_gender/, '같은 성별은 상대 팀에 못 앉는다');
  useUpFree(U.c, 'gating_join');
  const cKeep = su(`select paid::text || ',' || free::text from public.wallets where user_id = '${U.c}'`).out.split(',').map(Number);
  su(`update public.wallets set paid = 0, free = 3 where user_id = '${U.c}'`);
  bad(as(U.c, `select public.gating_apply(${gp}, 'guest')`), /no_tokens/, '🔴 무료 횟수도 참가 값(4)만큼의 토큰도 없으면 신청 못 한다');
  su(`update public.wallets set paid = ${cKeep[0]}, free = ${cKeep[1]} where user_id = '${U.c}'`);
  for (const k of ['c', 'f', 'h']) resetFree(U[k], 'gating_join');
  /* E 는 무료 횟수가 없어 토큰(4)으로 낸다 — 못 앉으면 그대로 돌아와야 한다 */
  useUpFree(U.e, 'gating_join');
  su(`insert into public.wallets (user_id, free) values ('${U.e}', 10) on conflict (user_id) do update set free = greatest(public.wallets.free, 10)`);
  const e0 = tok(U.e), aTok = tok(U.a);
  const sC = as(U.c, `select public.gating_apply(${gp}, 'guest')`).out;
  const sE = as(U.e, `select public.gating_apply(${gp}, 'guest')`).out;
  const sF = as(U.f, `select public.gating_apply(${gp}, 'guest')`).out;
  const sH = as(U.h, `select public.gating_apply(${gp}, 'host')`).out;
  ok([sC, sE, sF, sH].every((x) => /^\d+$/.test(x)), '상대 팀 셋 · 같은 팀 하나가 신청한다(참가 값을 맡긴다)', [sC, sE, sF, sH]);
  eq([tok(U.e), freeLeft(U.c, 'gating_join')], [e0 - 4, 0], '… E 는 토큰 4 를, C 는 이번 주 무료 한 번을 맡겼다');
  val(as(U.a, `select waiting from public.gating_posts_v where id = ${gp}`), 4, '주선자에게 기다리는 신청 수가 보인다');
  val(as(U.e, `select count(*) from public.gating_seats_v where post_id = ${gp} and status = 'applied'`), 1, '🔴 신청은 주선자와 본인에게만 보인다');
  bad(as(U.c, `select public.gating_seat_answer(${sC}, true)`), /not_author/, '신청한 사람이 스스로 못 앉는다');
  /* 프로필 더 보기 */
  val(as(U.c, `select opened || '/' || coalesce(intro, '-') || '/' || coalesce(photo_path, '-') from public.gating_seats_v where post_id = ${gp} and nickname = '가람이'`),
    'false/-/-', '🔴 값을 내기 전에는 소개·사진이 안 나간다');
  val(as(U.c, `select public.gating_photo_visible('gating/${U.a}/p.jpg')`), 'f', '… Storage 정책도 막는다');
  val(as(U.c, `select public.gating_peek((select id from public.gating_seats_v where post_id = ${gp} and nickname = '가람이'))`), 't', '값을 낸다(profile.peek)');
  val(as(U.c, `select opened || '/' || intro || '/' || coalesce(photo_path, '-') from public.gating_seats_v where post_id = ${gp} and nickname = '가람이'`),
    'true/영화 좋아해요/-', '… 소개가 나온다 · 사진은 운영자 확인 전이라 아직');
  bad(as(U.a, `select public.gating_photo_review(1, true)`), /permission denied/, '사진 확인은 서버만');
  good(svc(`select public.gating_photo_review((select photo_id from public.gating_profiles where user_id = '${U.a}'), true)`), '운영자가 사진을 확인한다');
  val(as(U.c, `select photo_path from public.gating_seats_v where post_id = ${gp} and nickname = '가람이'`), `gating/${U.a}/p.jpg`, '… 값을 낸 사람에게 사진 주소가 나온다');
  val(as(U.c, `select public.gating_photo_visible('gating/${U.a}/p.jpg')`), 't', '… Storage 정책도 연다');
  val(as(U.e, `select public.gating_photo_visible('gating/${U.a}/p.jpg')`), 'f', '🔴 값을 안 낸 사람에게는 여전히 닫혀 있다');
  /* 수락 → 성사 */
  val(as(U.a, `select coalesce(public.gating_seat_answer(${sC}, true)::text, '-')`), '-', 'C 를 받는다 — 아직 성사 전');
  val(as(U.a, `select opened || '/' || coalesce(intro, '-') from public.gating_seats_v where post_id = ${gp} and nickname = '다온'`), 'false/-',
    '🔴 성사 전에는 받아 준 사람의 소개도 값을 내야 본다 — 받아서 보고 글을 닫으면 티켓이 전부 돌아와 공짜로 볼 수 있었다(리뷰 9번)');
  good(as(U.c, `select public.report_create('photo', (select photo_id from public.gating_seats_v where post_id = ${gp} and nickname = '가람이'), '사칭·허위', null)`), '자리에 앉은 사람을 가리켜 신고한다');
  val(su(`select target_user = '${U.a}' from public.member_reports where target_type = 'photo' order by id desc limit 1`), 't', '… 신고가 글 주인이 아니라 그 자리의 사람에게 간다(리뷰 13번)');
  val(as(U.a, `select coalesce(public.gating_seat_answer(${sF}, true)::text, '-')`), '-', 'F 도 받는다(같은 서울대) — 손님 팀이 찼다 · 주선자 팀이 아직');
  bad(as(U.a, `select public.gating_seat_answer(${sE}, true)`), /side_full/, '찬 팀에는 더 못 앉힌다');
  val(as(U.g, `select count(*) from public.rooms_v`), 0, '성사 전에는 방이 없다');
  const groom = as(U.g, `select public.gating_invite_answer(${inv}, true)`).out;
  ok(/^\d+$/.test(groom), '🔴 초대받은 친구가 수락해 양쪽이 다 차면 성사 — 방 번호가 나온다', groom);
  val(as(U.c, `select status || '/' || room_id from public.gating_posts_v where id = ${gp}`), `matched/${groom}`, '앉은 사람에게 성사된 방이 보인다');
  val(as(U.c, `select people from public.rooms_v where id = ${groom}`), 4, '단체 대화방에 넷이 들어 있다');
  val(as(U.c, `select string_agg(nickname || ':' || side, ',' order by no) from public.room_members_v where room_id = ${groom}`),
    '가람이:host,사랑:host,다온:guest,바다:guest', '… 어느 팀인지 함께 보인다');
  val(su(`select string_agg(status, ',' order by id) from public.ticket_holds where ref_type = 'gating_post' and ref_id = ${gp}`),
    'consumed,consumed,returned,consumed,returned', '🔴 앉은 사람이 맡긴 값은 쓰이고(열기 1 · 참가 2) 못 앉은 신청은 돌아온다');
  eq([tok(U.e), tok(U.a)], [e0, aTok], '🔴 … 못 앉은 E 의 토큰이 그대로 돌아왔고 · 쓰인 값은 주선자(A)에게 가지 않았다');
  val(as(U.e, `select count(*) from public.gating_posts_v where id = ${gp}`), 0, '성사된 글은 앉지 않은 사람에게 더 안 보인다');
  val(as(U.f, `select opened || '/' || intro from public.gating_seats_v where post_id = ${gp} and nickname = '사랑'`), 'true/운동 좋아해요', '함께 앉은 사람끼리는 소개가 그냥 보인다');
  good(as(U.f, `select public.room_send(${groom}, '안녕하세요')`), '방에서 말한다');
  bad(as(U.e, `select public.room_send(${groom}, '끼어들기')`), /not_member/, '못 앉은 사람은 방에 못 들어온다');
  bad(as(U.c, `select public.gating_seat_leave(${sC})`), /post_closed/, '성사된 뒤에는 자리를 못 물린다');
  /* 과팅(학과 단위) — 같은 학교 다른 학과는 된다 · 닫으면 전부 돌아온다 */
  resetFree(U.h, 'gating_open');
  const gp2 = as(U.h, `select public.gating_post_create('gwating', 3, false, 'any', null, '3:3 과팅', 5)`).out;
  bad(as(U.b, `select public.gating_apply(${gp2}, 'host')`), /mates_closed/, '같은 팀 자리를 안 연 글에는 팀원으로 신청 못 한다');
  resetFree(U.b, 'gating_join');
  const rB = as(U.b, `select public.gating_apply(${gp2}, 'guest')`);
  const sB = rB.out;
  ok(/^\d+$/.test(sB), '과팅 — 같은 학교라도 학과가 다르면 상대 팀에 신청된다', rB.err || sB);
  good(as(U.b, `select public.gating_seat_leave(${sB})`), '성사 전에는 자리를 물릴 수 있다');
  eq(freeLeft(U.b, 'gating_join'), 1, '… 맡긴 것이 돌아온다');
  good(as(U.b, `select public.gating_apply(${gp2}, 'guest')`), '다시 신청');
  bad(as(U.b, `select public.gating_post_close(${gp2})`), /not_found/, '남의 글은 못 닫는다');
  good(as(U.h, `select public.gating_post_close(${gp2})`), '주선자가 글을 닫으면');
  eq(freeLeft(U.h, 'gating_open'), 1, '🔴 … 여는 값이 돌아온다');
  eq(freeLeft(U.b, 'gating_join'), 1, '🔴 … 기다리던 참가 값도 돌아온다');
  /* 기한 만료 */
  const gp3 = as(U.h, `select public.gating_post_create('gwating', 2, false, 'any', null, '2:2 과팅', 5)`).out;
  su(`update public.gating_posts set expires_at = now() - interval '1 hour' where id = ${gp3}`);
  good(svc(`select public.gating_run_expiry()`), '만료 정리(서버)');
  eq(freeLeft(U.h, 'gating_open'), 1, '… 기한이 지난 글의 여는 값이 돌아온다');
  /* 리뷰 3번 — 신고로 내려간 글에 맡긴 티켓이 묶이지 않는다 */
  {
    const hide = (post) => ['e', 'f', 'g'].map((k) => as(U[k], `select public.report_create('gating_post', ${post}, '기타', null)`).ok);
    const g4 = as(U.h, `select public.gating_post_create('gwating', 2, false, 'any', null, '2:2 과팅 다시', 5)`).out;
    const s4 = as(U.b, `select public.gating_apply(${g4}, 'guest')`).out;
    { const did = hide(g4); ok(did.every(Boolean), '세 사람이 과팅 글을 신고한다', did); }
    val(su(`select status from public.gating_posts where id = ${g4}`), 'hidden', '… 글이 내려간다');
    good(as(U.b, `select public.gating_seat_leave(${s4})`), '🔴 내려간 글에서도 자리를 물릴 수 있다');
    eq(freeLeft(U.b, 'gating_join'), 1, '… 참가 값이 돌아온다');
    good(as(U.h, `select public.gating_post_close(${g4})`), '🔴 주선자는 내려간 글을 닫을 수 있다');
    eq(freeLeft(U.h, 'gating_open'), 1, '… 여는 값이 돌아온다');
    const g5 = as(U.h, `select public.gating_post_create('gwating', 2, false, 'any', null, '2:2 과팅 또', 5)`).out;
    as(U.b, `select public.gating_apply(${g5}, 'guest')`);
    hide(g5);
    good(svc(`select public.mod_resolve((select min(id) from public.member_reports where target_type = 'gating_post' and target_id = ${g5}), 'hide')`), '운영자가 그 글을 내린 채로 처리하면');
    eq([freeLeft(U.h, 'gating_open'), freeLeft(U.b, 'gating_join'),
      su(`select count(*) from public.ticket_holds where ref_type = 'gating_post' and ref_id = ${g5} and status = 'held'`).out,
      su(`select count(*) from public.gating_seats where post_id = ${g5} and status in ('joined', 'applied', 'invited')`).out], [1, 1, '0', '0'],
      '🔴 … 맡긴 티켓이 전부 돌아오고 자리도 비워진다(전에는 영영 묶였다 — 리뷰 3번)');
  }
  /* 자동 매칭 */
  const rq = as(U.e, `select public.gating_request_create(3, 'any', 'weekend_eve')`).out;
  bad(as(U.e, `select public.gating_request_create(3, 'any', 'any')`), /rate:requests/, '기다리는 매칭 요청은 하나만');
  good(as(U.e, `select public.gating_request_cancel(${rq})`), '요청을 거둔다');
  const eFree = Number(as(U.e, `select free from public.wallets`).out);
  const rq2 = as(U.e, `select public.gating_request_create(3, 'any', 'weekend_eve')`).out;
  val(as(U.e, `select free from public.wallets`), eFree - 5, '이레 안에 또 내면 토큰을 쓴다(match.extra)');
  const rq3 = as(U.h, `select public.gating_request_create(3, 'any', 'weekend_eve')`).out;
  bad(as(U.e, `select public.gating_commit_match(${rq2}, ${rq3})`), /permission denied/, '짝 확정은 서버만');
  const mroom = svc(`select public.gating_commit_match(${rq2}, ${rq3})`).out;
  ok(/^\d+$/.test(mroom), '서버가 짝을 확정하면 방이 열린다', mroom);
  val(as(U.e, `select status || '/' || room_id from public.gating_requests_v where id = ${rq2}`), `matched/${mroom}`, '요청한 사람에게 방이 보인다');
  bad(svc(`select public.gating_commit_match(${rq2}, ${rq3})`), /already_matched/, '… 두 번 맺히지 않는다');
  val(as(U.h, `select count(*) from public.gating_requests_v`), 1, '요청은 자기 것만 보인다');
}

/* ============================================================ */
console.log('\n[6-2] 과팅 — 거절된 신청은 다시 못 낸다 · 보는 사람 기준 자리 셈 · 내 확인 상태의 과팅 칸 (0014 · 재설계 R7 · D23 · GT-03·05)');
{
  /* 내 확인 상태 — 과팅 프로필이 있나(GT-05 · 앱이 프로필 없는 학생에게 과팅 표를 묻지 않는다 · 문턱 카드를 바로 그린다) */
  eq([as(U.b, `select public.member_me() -> 'member' ->> 'gating'`).out, as(U.d, `select public.member_me() -> 'member' ->> 'gating'`).out],
    ['true', 'false'], '(0014) 내 확인 상태에 과팅 프로필이 있나(gating)가 실린다 — B 있음 · D 없음');
  val(su(`select string_agg(attname, ',' order by attnum) from pg_attribute where attrelid = 'public.gating_posts_v'::regclass and attnum > 0 and not attisdropped`),
    'id,nickname,school,dept,gender,mode,size,open_mates,when_pref,area,body,price,status,created_at,expires_at,mine,host_joined,guest_joined,my_status,my_side,my_seat,room_id,waiting,my_invited,my_expires_at,my_ended',
    '🔴 (0014) 과팅 글 창 끝에 my_invited(R7) · my_expires_at · my_ended(R10) — 앞 칸은 0013 그대로(창 칸은 끝에 붙인다 · 0013 을 다시 넣어도 되게 그 파일이 창을 지우고 만든다 — [0] 두 바퀴)');
  /* E(서울대 여) 가 3:3 과팅을 연다 — 같은 팀 자리도 연다 · 참가 값 0(값은 [6] 이 잰다) */
  resetFree(U.e, 'gating_open');
  const ep = as(U.e, `select public.gating_post_create('gwating', 3, true, 'weekend_eve', '신촌', '3:3 과팅 해요', 0)`).out;
  ok(/^\d+$/.test(ep), '(준비) E 가 3:3 과팅 글을 연다', ep);
  /* 🔴 (R7 검토 ⑧) 문턱은 서버가 지킨다 — 과팅 탭의 문턱 카드는 '몇 단계 남았나'를 보일 뿐이다. 화면을 건너뛰고 과팅 함수를 바로 불러도
     학교 확인 전(회원 행 없음) · 성인 확인 전 · 과팅 프로필 전이면 함수 여섯이 모두 그 까닭으로 거절한다(gating_need — 한 함수라도 문턱 줄을 빼면 여기서 빨개진다) */
  {
    const P = {};
    for (const k of ['p0', 'p1', 'p2']) P[k] = su(`insert into auth.users (email) values ('${k}@t.test') returning id`).out;
    for (const [k, nick] of [['p1', '문턱일'], ['p2', '문턱이']]) {
      svc(`select public.member_verify_mail('${P[k]}', 'hash-${k}', '서울대학교.ac.kr', '서울대학교')`);
      as(P[k], `select public.member_set_profile('${nick}', '경제학부')`);
    }
    svc(`select public.member_set_adult('${P.p2}', 'ci2-p2', true)`);
    const calls = [`gating_apply(${ep}, 'guest')`, `gating_post_create('gwating', 2, false, 'any', null, '글', 0)`, `gating_invite(${ep}, '바다')`,
      `gating_invite_answer(1, true)`, `gating_peek(1)`, `gating_request_create(2, 'any', 'any')`];
    const why = (k) => calls.map((c) => { const r = as(P[k], `select public.${c}`); return r.ok ? 'OK' : r.err.split(' | ')[0].trim(); });
    eq([why('p0'), why('p1'), why('p2')], [Array(6).fill('not_verified'), Array(6).fill('need_adult'), Array(6).fill('need_gating_profile')],
      '🔴 (R7 검토 ⑧) 문턱은 서버가 지킨다 — 신청 · 글 열기 · 친구 부르기 · 초대 받기 · 프로필 보기 · 자동 매칭을 바로 불러도 학교 확인 전 not_verified · 성인 확인 전 need_adult · 과팅 프로필 전 need_gating_profile');
    eq([as(P.p2, `select count(*) from public.gating_posts_v`).out, as(P.p2, `select count(*) from public.gating_seats_v`).out], ['0', '0'], '… 그 사람의 창에는 글·자리가 한 줄도 없다(성인 확인을 마쳤어도 프로필 전)');
  }
  /* D23 — 주선자가 거절한 신청 */
  const gs = as(U.g, `select public.gating_apply(${ep}, 'guest')`).out;
  ok(/^\d+$/.test(gs), '(준비) G 가 상대 팀으로 신청한다', gs);
  good(as(U.e, `select public.gating_seat_answer(${gs}, false)`), '주선자가 G 의 신청을 거절한다');
  val(as(U.g, `select my_status || '/' || my_invited from public.gating_posts_v where id = ${ep}`), 'declined/false', '… G 의 창에 「거절됨」 — 초대로 생긴 줄이 아니다(my_invited 거짓)');
  bad(as(U.g, `select public.gating_apply(${ep}, 'guest')`), /declined_before/, '🔴 (D23) 주선자가 거절한 신청은 같은 글에 다시 못 낸다(전에는 화면만 막고 서버는 다시 받았다 — 값을 맡기고 또 신청했다)');
  bad(as(U.g, `select public.gating_apply(${ep}, 'host')`), /declined_before/, '… 다른 팀 자리로 돌아 들어와도 못 낸다(자리 셈보다 먼저 본다)');
  /* 내가 거절한 초대는 막지 않는다 · 그 뒤 주선자가 거절하면 막힌다 */
  const inv = as(U.e, `select public.gating_invite(${ep}, '바다')`).out;
  ok(/^\d+$/.test(inv), '(준비) E 가 같은 팀 친구 F 를 부른다', inv);
  good(as(U.f, `select public.gating_invite_answer(${inv}, false)`), 'F 가 초대를 거절한다');
  val(as(U.f, `select my_status || '/' || my_invited from public.gating_posts_v where id = ${ep}`), 'declined/true', '… F 의 창에 「내가 거절한 초대」(my_invited 참 — 앱은 다시 신청할 수 있는 사람으로 그린다)');
  const fs2 = as(U.f, `select public.gating_apply(${ep}, 'host')`);
  ok(fs2.ok && /^\d+$/.test(fs2.out), '🔴 내가 거절한 초대는 막지 않는다 — F 가 같은 팀으로 신청할 수 있다(내 결정이다)', fs2.err || fs2.out);
  val(as(U.f, `select my_status || '/' || my_invited from public.gating_posts_v where id = ${ep}`), 'applied/false', '… 신청하면 초대 표시가 지워진다(신청은 invited_by 를 비운다)');
  good(as(U.e, `select public.gating_seat_answer(${fs2.out}, false)`), '주선자가 F 의 신청을 거절하면');
  bad(as(U.f, `select public.gating_apply(${ep}, 'host')`), /declined_before/, '… 그 뒤로는 F 도 같은 글에 다시 못 낸다');
  /* 물린 사람은 다시 신청한다(그대로) */
  const a1 = as(U.a, `select public.gating_apply(${ep}, 'guest')`).out;
  good(as(U.a, `select public.gating_seat_leave(${a1})`), 'A 가 신청했다가 물린다');
  const a2 = as(U.a, `select public.gating_apply(${ep}, 'guest')`);
  ok(a2.ok && /^\d+$/.test(a2.out), '… 물린 사람은 다시 신청할 수 있다(declined_before 는 주선자의 거절만 — 물림은 내 결정)', a2.err || a2.out);
  /* 🔴 (R7 검토) 받기는 주선자도 문턱을 지난 사람이어야 한다 — 이용이 정지됐거나 학교 확인 기한이 지난 주선자는 창에 글이 안 보여도 자리 번호로 바로 부르면
     신청을 받아 성사까지 만들었다(받기는 gating_need). 거절은 신청자의 값을 돌려주는 일이라 그대로 된다(물리기 · 글 닫기와 같다) */
  {
    const p3 = su(`insert into auth.users (email) values ('p3@t.test') returning id`).out;
    svc(`select public.member_verify_mail('${p3}', 'hash-p3', '한국대학교.ac.kr', '한국대학교')`);
    as(p3, `select public.member_set_profile('문턱삼', '경영학과')`);
    svc(`select public.member_set_adult('${p3}', 'ci2-p3', true)`);
    good(as(p3, `select public.gating_profile_save('남', 23, null, '{}', null)`), '(준비) 한국대 남 P3 의 과팅 프로필');
    const s3 = as(p3, `select public.gating_apply(${ep}, 'guest')`).out;
    ok(/^\d+$/.test(s3), '(준비) P3 가 상대 팀으로 신청한다', s3);
    su(`update public.members set status = 'suspended', suspended_until = now() + interval '7 days' where user_id = '${U.e}'`);
    bad(as(U.e, `select public.gating_seat_answer(${a2.out}, true)`), /suspended/, '🔴 (R7 검토) 이용이 정지된 주선자는 받지 못한다(전에는 social_uid 만 봐서 앉히고 성사까지 만들었다)');
    good(as(U.e, `select public.gating_seat_answer(${s3}, false)`), '… 정지된 주선자도 거절(신청자의 값을 돌려주는 일)은 된다');
    su(`update public.members set status = 'ok', suspended_until = null, verify_until = current_date - 1 where user_id = '${U.e}'`);
    bad(as(U.e, `select public.gating_seat_answer(${a2.out}, true)`), /reverify/, '🔴 … 학교 확인 기한이 지난 주선자도 받지 못한다(다시 확인한 뒤에)');
    su(`update public.members set verify_until = current_date + 300 where user_id = '${U.e}'`);
    eq([as(U.a, `select my_status from public.gating_posts_v where id = ${ep}`).out, as(p3, `select my_status || '/' || my_invited from public.gating_posts_v where id = ${ep}`).out],
      ['applied', 'declined/false'], '… 그 사이 A 의 신청은 그대로 기다리고 · 거절된 P3 는 「거절됨」');
  }
  /* 🔴 보는 사람 기준 자리 셈 — 서로 막은 사이의 자리는 세지 않는다(자리 창이 빼는 칸과 같은 수) */
  val(as(U.e, `select coalesce(public.gating_seat_answer(${a2.out}, true)::text, '-')`), '-', '(준비) E 가 A 를 받는다');
  const hs = as(U.h, `select public.gating_apply(${ep}, 'guest')`).out;
  val(as(U.e, `select coalesce(public.gating_seat_answer(${hs}, true)::text, '-')`), '-', '(준비) E 가 H 도 받는다 — 상대 팀 2/3');
  const cnt = (k) => as(U[k], `select host_joined || ':' || guest_joined from public.gating_posts_v where id = ${ep}`).out;
  const cells = (k) => as(U[k], `select count(*) from public.gating_seats_v where post_id = ${ep} and status = 'joined'`).out;
  eq([cnt('a'), cells('a'), cnt('c'), cells('c')], ['1:2', '3', '1:2', '3'], '(대조) 막기 전 — 앉은 A 의 창과 남(C)의 창에 「1:2」 · 자리 창의 앉은 칸도 셋');
  good(as(U.h, `select public.block_by_target('photo', (select photo_id from public.gating_seats_v where post_id = ${ep} and nickname = '가람이'))`), 'H 가 같은 글에 앉은 A 를 막는다');
  eq([cnt('a'), cells('a'), cnt('h'), cells('h'), cnt('c'), cells('c'), cnt('e'), cells('e')], ['1:1', '2', '1:1', '2', '1:2', '3', '1:2', '3'],
    '🔴 (R7 · R6 원칙) 막은 사이의 자리는 셈에서도 빠진다 — A·H 의 창은 「1:1」(자리 창의 앉은 칸 둘과 같은 수 — 표의 수 그대로면 칸은 둘인데 「1:2」라 \'이 글의 누군가가 나를 막았다\'가 드러났다) · 남(C)·주선자(E)의 창은 그대로');
  val(su(`select public.gating_joined(${ep}, 'guest')`), 2, '… 서버의 빈 자리 셈(gating_joined — 성사 판단)은 표를 그대로 센다(깎은 수는 보이는 데만)');
  /* 기다리는 신청 수도 — C 가 같은 팀으로 신청한 뒤 주선자 E 를 막는다 */
  const cs = as(U.c, `select public.gating_apply(${ep}, 'host')`).out;
  ok(/^\d+$/.test(cs), '(준비) C 가 같은 팀으로 신청한다', cs);
  val(as(U.e, `select waiting from public.gating_posts_v where id = ${ep}`), 1, '(대조) 주선자 창에 기다리는 신청 하나(C)');
  good(as(U.c, `select public.block_by_target('gating_post', ${ep})`), 'C 가 신청해 둔 채 주선자 E 를 막는다');
  eq([as(U.e, `select waiting from public.gating_posts_v where id = ${ep}`).out, as(U.e, `select count(*) from public.gating_seats_v where post_id = ${ep} and status = 'applied'`).out], ['0', '0'],
    '🔴 … 주선자 창의 기다리는 신청 수도 깎인다(자리 창의 신청 칸 수와 같다 — 막은 사이)');
  /* 뒷정리 — 뒤 절([6-1] · [7])이 이 차단·글에 걸리지 않게 */
  su(`delete from public.member_blocks where (blocker = '${U.h}' and blocked = '${U.a}') or (blocker = '${U.c}' and blocked = '${U.e}')`);
  /* 🔴 (R7 검토 ⑥) 앉은 사람 셈의 문 = 자리 창의 문 — 신고로 내려간 글(hidden)에서 앉지 않은 신청자(C)는 앉은 칸을 하나도 못 보니 셈도 0:0
     (전에는 칸은 0 인데 셈만 「1:2」) · 앉은 A 는 그대로 */
  su(`update public.gating_posts set status = 'hidden' where id = ${ep}`);
  eq([cnt('c'), cells('c'), cnt('a'), cells('a')], ['0:0', '0', '1:2', '3'],
    '🔴 (R7 검토) 내려간 글 — 앉지 않은 신청자의 셈은 자리 창의 칸 수와 같이 0:0 · 앉은 사람의 셈·칸은 그대로(셈과 칸이 어긋나지 않는다)');
  su(`update public.gating_posts set status = 'open' where id = ${ep}`);
  good(as(U.e, `select public.gating_post_close(${ep})`), '(뒷정리) E 가 글을 닫는다');
}

/* ============================================================ */
console.log('\n[6-1] 대화방 — 방 메뉴의 사람 차단 · 참여자 칸 (0014 · 재설계 R6 · CH-04 · CH-07·08)');
{
  /* 방은 서버만 만든다(room_open · room_add) — E·F·G 셋이 있는 방(자동 매칭 꼴 · 원래 글 없음) · H 는 방 밖.
     F 가 마지막에 말해 E 의 목록 줄 마지막 말이 F 의 것이다(막으면 G 의 말로 바뀌는지 본다) */
  const rid = svc(`select public.room_open('gating_match', null, '3:3 매칭')`).out;
  ok(/^\d+$/.test(rid), '(준비) 서버가 방을 연다', rid);
  for (const k of ['e', 'f', 'g']) svc(`select public.room_add(${rid}, '${U[k]}', null)`);
  const no = (k) => Number(su(`select no from public.room_members where room_id = ${rid} and user_id = '${U[k]}'`).out);
  good(as(U.g, `select public.room_send(${rid}, '사랑의 말')`), '(준비) G 가 말한다');
  good(as(U.f, `select public.room_send(${rid}, '바다의 말')`), '(준비) F 가 말한다');
  val(as(U.e, `select unread || '/' || last_body from public.rooms_v where id = ${rid}`), '2/바다의 말', '(준비) E 의 목록 줄 — 안 읽은 말 2 · 마지막 말은 F 의 것');
  /* 참여자 칸 — 0009 의 일곱 칸 뒤에 넷(창 칸은 끝에 붙인다 · 0009 를 다시 넣어도 되게 그 파일이 창을 지우고 만든다 — [0] 두 바퀴) */
  val(su(`select string_agg(attname, ',' order by attnum) from pg_attribute where attrelid = 'public.room_members_v'::regclass and attnum > 0 and not attisdropped`),
    'room_id,no,nickname,school,side,me,gone,last_read_id,joined_at,left_at,blocked_by_me', '🔴 (0014) 참여자 창 끝에 읽은 자리 · 들어온 때 · 나간 때 · 내가 막았나 — 앞 일곱 칸은 그대로');
  /* 방 밖 · 자기 · 없는 자리 */
  bad(as(U.h, `select public.room_block(${rid}, ${no('f')})`), /not_member/, '🔴 (CH-04) 방 밖 사람은 자리 번호를 찍어 막지 못한다(not_member — 그 자리가 있는지도 알려 주지 않는다)');
  bad(as(U.h, `select public.room_block(${rid}, 99)`), /not_member/, '… 없는 자리를 찍어도 같은 답(방 밖에서 자리 수를 캐물을 수 없다)');
  bad(as(U.e, `select public.room_block(${rid}, ${no('e')})`), /own_target/, '자기 자리는 막지 못한다');
  bad(as(U.e, `select public.room_block(${rid}, 99)`), /not_found/, '없는 자리는 not_found');
  val(as(U.e, `select count(*) from public.my_blocks_v`), 0, '(대조) 막히지 않은 부름은 차단 목록에 아무것도 남기지 않는다');
  /* 같은 방 사람 — 막으면 그 사람의 말이 내 창에서 빠진다(목록 줄의 안 읽은 수 · 마지막 말도) · 내 말도 그 사람에게 안 보인다(양쪽) */
  good(as(U.e, `select public.room_block(${rid}, ${no('f')})`), 'E 가 방 메뉴 참여자 줄에서 F 를 막는다');
  eq([as(U.e, `select count(*) filter (where sender_no = ${no('f')}) || '/' || count(*) from public.room_messages_v where room_id = ${rid}`).out,
    as(U.e, `select unread || '/' || last_body from public.rooms_v where id = ${rid}`).out, as(U.e, `select label from public.my_blocks_v`).out],
    ['0/1', '1/사랑의 말', '바다'], '🔴 (CH-04) 막은 사람의 말이 방에서 빠지고 · 목록 줄의 안 읽은 수와 마지막 말에서도 빠진다 · 차단 목록에는 그 방에서 보이던 닉네임');
  good(as(U.e, `select public.room_send(${rid}, '마루의 말')`), 'E 가 말한다');
  eq([as(U.f, `select count(*) from public.room_messages_v where room_id = ${rid} and sender_no = ${no('e')}`).out,
    as(U.g, `select count(*) from public.room_messages_v where room_id = ${rid} and sender_no = ${no('e')}`).out], ['0', '1'],
    '🔴 막힌 F 에게는 E 의 말이 안 보이고 · 다른 사람(G)에게는 그대로 보인다(차단은 두 사람 사이에서만)');
  /* 🔴 (R6 검토) 읽은 자리로 '나를 막은 사람'이 새지 않는다 — E 가 말하면(room_send 가 E 의 읽은 자리를 그 말 번호로 올린다) 그 번호는 막힌 F 의 말 창에 없다.
     창이 표의 값을 그대로 주면 F 는 'E 의 읽은 자리가 내가 못 보는 말'임을 보고, 참여자 줄의 blocked_by_me 가 거짓(내가 막지 않았다)이니 E 가 자기를 막았다는 것을 안다
     (탐침으로 재현 — 둘만 있는 방이면 바로 안다). 창은 그 자리를 '보는 사람이 볼 수 있는 말 중 그 자리 이하의 가장 큰 번호'로 깎는다 — 내 말(늘 보인다)을
     읽었나 셈(읽음 「1」 · CH-07)은 깎기 전과 같다 */
  {
    const fSees = as(U.f, `select coalesce(string_agg(id::text, ','), '') from public.room_messages_v where room_id = ${rid}`).out.split(',').filter(Boolean);
    const eRaw = su(`select last_read_id from public.room_members where room_id = ${rid} and user_id = '${U.e}'`).out;
    ok(eRaw !== '0' && !fSees.includes(eRaw), '(준비) E 의 진짜 읽은 자리는 막힌 F 가 못 보는 E 의 말이다', [eRaw, fSees]);
    const eByF = as(U.f, `select last_read_id from public.room_members_v where room_id = ${rid} and no = ${no('e')}`).out;
    ok(eByF === '0' || fSees.includes(eByF), '🔴 (R6 검토) 막힌 F 가 보는 E 의 읽은 자리는 F 의 말 창에 있는 번호다(못 보는 말 번호가 나오면 E 가 나를 막았다는 것이 드러난다)', [eByF, fSees]);
    val(as(U.g, `select last_read_id from public.room_members_v where room_id = ${rid} and no = ${no('e')}`), eRaw, '… 막지 않은 G 에게는 E 의 읽은 자리가 그대로(그 말이 G 에게 보인다 — 읽음 셈이 같다)');
  }
  good(as(U.e, `select public.room_block(${rid}, ${no('f')})`), '이미 막은 사람을 또 막아도 넘어지지 않는다');
  val(as(U.e, `select count(*) from public.my_blocks_v`), 1, '… 차단 목록은 한 줄 그대로');
  /* 내가 막았나(blocked) — 나만 아는 사실 · 🔴 나를 막은 사람은 드러나지 않는다 */
  eq([as(U.e, `select string_agg(nickname || ':' || blocked_by_me, ',' order by no) from public.room_members_v where room_id = ${rid}`).out,
    as(U.f, `select string_agg(nickname || ':' || blocked_by_me, ',' order by no) from public.room_members_v where room_id = ${rid}`).out],
    ['마루:false,바다:true,사랑:false', '마루:false,바다:false,사랑:false'],
    '🔴 (CH-04) 참여자 줄의 blocked_by_me 는 **내가** 막은 사람만 참 — 막힌 F 의 창에서 E 는 거짓(나를 막았다는 것이 드러나지 않는다)');
  /* 읽은 자리 · 들어온 때 · 나간 때(CH-07·08) — 같은 방 사람에게만 */
  const lastG = su(`select max(id) from public.room_messages where room_id = ${rid}`).out;
  good(as(U.g, `select public.room_read(${rid}, ${lastG})`), 'G 가 끝까지 읽는다');
  val(as(U.e, `select last_read_id from public.room_members_v where room_id = ${rid} and no = ${no('g')}`), lastG, '(CH-07) 같은 방 사람에게 G 가 읽은 자리가 보인다(읽음 「1」을 셀 칸)');
  val(as(U.h, `select count(*) from public.room_members_v where room_id = ${rid}`), 0, '🔴 다른 방 사람은 이 방 사람의 읽은 자리·들어온 때를 한 줄도 못 본다');
  val(as(U.e, `select bool_and(joined_at is not null and left_at is null)::text from public.room_members_v where room_id = ${rid}`), 'true', '(CH-08) 들어온 때가 있고 · 나간 사람이 없으면 나간 때는 비어 있다');
  /* 보내기와 차단이 엇갈려도 막은 사람의 말은 안 보인다 — 진짜 두 연결로(R5 검토 ⑦ 의 틀).
     G 의 말 보내기가 판을 닫지 않은 채 1.5초 머무는 사이 E 가 G 를 막는다 → 뒤늦게 들어온 그 말도 E 의 창·안 읽은 수에 없어야 한다
     (차단은 창이 읽을 때 거른다 — 보낼 때 한 번 보고 마는 꼴로 바꾸면 이 엇갈림에서 말이 샌다) */
  {
    const slow = new Promise((resolve) => {
      const ch = spawn('psql', ['-h', HOST, '-p', PORT, '-U', USER, '-d', DB, '-At', '-q', '-v', 'ON_ERROR_STOP=1', '-f', '-'], { stdio: ['pipe', 'pipe', 'pipe'] });
      let out = '', err = '';
      ch.stdout.on('data', (b) => { out += b; });
      ch.stderr.on('data', (b) => { err += b; });
      ch.on('close', (code) => resolve({ ok: code === 0, out: out.trim(), err: err.trim() }));
      ch.stdin.end(wrap('authenticated', { sub: U.g, role: 'authenticated' }, `select public.room_send(${rid}, '엇갈린 말');\nselect pg_sleep(1.5)`));
    });
    let held = false;
    for (let i = 0; i < 100 && !held; i++) {
      held = su(`select count(*) from pg_stat_activity where datname = current_database() and pid <> pg_backend_pid() and state = 'active' and query like '%pg_sleep(1.5)%'`).out === '1';
      if (!held) spawnSync('sleep', ['0.05']);
    }
    ok(held, '(엇갈림 준비) G 의 말 보내기가 판을 닫지 않은 채 머문다');
    const blk = as(U.e, `select public.room_block(${rid}, ${no('g')})`);
    const send = await slow;
    eq([blk.ok, send.ok, as(U.e, `select count(*) from public.room_messages_v where room_id = ${rid} and sender_no = ${no('g')}`).out,
      as(U.e, `select unread from public.rooms_v where id = ${rid}`).out, as(U.f, `select count(*) from public.room_messages_v where room_id = ${rid} and body = '엇갈린 말'`).out],
      [true, true, '0', '0', '1'], '🔴 보내기와 차단이 엇갈려도 막은 사람(G)의 말은 — 뒤늦게 들어온 것까지 — E 의 방·안 읽은 수에 없다 · 막지 않은 F 에게는 보인다');
  }
  /* 200명 상한 — block_by_target 과 같다(이미 막은 사람은 상한과 상관없이 그대로) */
  svc(`select public.room_add(${rid}, '${U.h}', null)`);
  su(`insert into auth.users (email) select 'blk' || g || '@t.test' from generate_series(1, 198) g`);
  su(`insert into public.member_blocks (blocker, blocked, label, via_anon) select '${U.e}', id, '채움', false from auth.users where email like 'blk%@t.test'`);
  val(su(`select count(*) from public.member_blocks where blocker = '${U.e}'`), 200, '(준비) E 의 차단이 200명');
  bad(as(U.e, `select public.room_block(${rid}, ${no('h')})`), /rate:blocks/, '차단은 200명까지(rate:blocks)');
  good(as(U.e, `select public.room_block(${rid}, ${no('f')})`), '… 이미 막은 사람을 다시 눌러도 상한 오류 없이 그대로');
  /* 🔴 (R6 검토) 상한은 셈-후-넣기 — 같은 사람이 동시에 두 번 부르면(두 기기 · 두 번 누름) 둘 다 199 를 세고 넣어 201 이 됐다(block_by_target 도 같은 상한).
     두 함수가 셈 앞에서 내 회원 행을 잠근다(0009 member_set_profile 과 같은 for update) — 진짜 두 연결로: 199명에서 room_block(H) 이 판을 닫지 않은 채 머무는 사이
     block_by_target(B 의 말)을 부르면 앞 판이 끝날 때까지 기다렸다가 200명을 보고 rate:blocks. 어느 한 함수라도 잠그지 않으면 둘 다 들어가 201 이다 */
  {
    su(`delete from public.member_blocks where id = (select max(id) from public.member_blocks where blocker = '${U.e}' and label = '채움')`);
    svc(`select public.room_add(${rid}, '${U.b}', null)`);
    const bMsg = as(U.b, `select public.room_send(${rid}, '나래의 말')`).out;
    eq([/^\d+$/.test(bMsg), su(`select count(*) from public.member_blocks where blocker = '${U.e}'`).out], [true, '199'], '(엇갈림 준비) E 의 차단이 199명 · 방에 B 가 들어와 말한다', bMsg);
    const slow = new Promise((resolve) => {
      const ch = spawn('psql', ['-h', HOST, '-p', PORT, '-U', USER, '-d', DB, '-At', '-q', '-v', 'ON_ERROR_STOP=1', '-f', '-'], { stdio: ['pipe', 'pipe', 'pipe'] });
      let out = '', err = '';
      ch.stdout.on('data', (b) => { out += b; });
      ch.stderr.on('data', (b) => { err += b; });
      ch.on('close', (code) => resolve({ ok: code === 0, out: out.trim(), err: err.trim() }));
      ch.stdin.end(wrap('authenticated', { sub: U.e, role: 'authenticated' }, `select public.room_block(${rid}, ${no('h')});\nselect pg_sleep(1.6)`));
    });
    let held = false;
    for (let i = 0; i < 100 && !held; i++) {
      held = su(`select count(*) from pg_stat_activity where datname = current_database() and pid <> pg_backend_pid() and state = 'active' and query like '%pg_sleep(1.6)%'`).out === '1';
      if (!held) spawnSync('sleep', ['0.05']);
    }
    ok(held, '(엇갈림 준비) E 의 room_block 이 판을 닫지 않은 채 머문다');
    const second = as(U.e, `select public.block_by_target('message', ${Number(bMsg)})`);
    const first = await slow;
    eq([first.ok, second.ok, /rate:blocks/.test(second.err), su(`select count(*) from public.member_blocks where blocker = '${U.e}'`).out],
      [true, false, true, '200'], '🔴 (R6 검토) 차단 상한은 동시에 불러도 넘지 않는다 — 199명에서 room_block 과 block_by_target 이 엇갈리면 뒤의 것은 앞 판을 기다렸다가 rate:blocks(끝에 200명 · 201 이 아니다)',
      [first, second.ok, second.err]);
  }
  su(`delete from public.member_blocks where blocker = '${U.e}' and label = '채움'`);
  su(`delete from auth.users where email like 'blk%@t.test'`);
  /* 나간 사람 — 나간 때가 보이고(같은 방 사람에게 · CH-08) · 나간 방에서는 막지 못한다 */
  good(as(U.g, `select public.room_leave(${rid})`), 'G 가 방에서 나간다');
  val(as(U.h, `select gone::text || '/' || (left_at is not null)::text from public.room_members_v where room_id = ${rid} and no = ${no('g')}`), 'true/true', '(CH-08) 남은 사람에게 G 가 나간 것과 나간 때가 보인다');
  bad(as(U.g, `select public.room_block(${rid}, ${no('h')})`), /not_member/, '나간 방에서는 막지 못한다');
  val(su(`select count(*) from public.member_blocks where blocker = '${U.g}'`), 0, '… 남긴 것도 없다');
  /* 뒷정리 — 뒤 절([7] 탈퇴 셈)이 이 방에 기대지 않게 E 의 차단을 푼다 */
  su(`delete from public.member_blocks where blocker = '${U.e}'`);
}

/* ============================================================ */
console.log('\n[7] 사진 저장소 · 탈퇴');
{
  good(as(U.b, `insert into storage.objects (bucket_id, name, owner) values ('social-private', 'verify/${U.b}/id.jpg', '${U.b}')`), '자기 폴더에는 올린다');
  bad(as(U.b, `insert into storage.objects (bucket_id, name, owner) values ('social-private', 'verify/${U.a}/id.jpg', '${U.b}')`), /row-level security/, '🔴 남의 폴더에는 못 올린다');
  bad(as(U.b, `insert into storage.objects (bucket_id, name, owner) values ('social-private', 'etc/${U.b}/id.jpg', '${U.b}')`), /row-level security/, '정해진 갈래 밖에는 못 올린다');
  val(as(U.a, `select count(*) from storage.objects where name like 'verify/%'`), 0, '🔴 남의 학생증 사진은 못 읽는다');
  val(as(U.b, `select count(*) from storage.objects`), 1, '자기 파일은 읽는다');
  su(`insert into storage.objects (bucket_id, name, owner) values ('social-private', 'gating/${U.a}/p.jpg', '${U.a}')`);
  val(as(U.c, `select count(*) from storage.objects where name like 'gating/%'`), 1, '값을 낸 사람은 확인된 과팅 사진을 읽는다');
  val(as(U.e, `select count(*) from storage.objects where name like 'gating/%'`), 0, '🔴 값을 안 낸 사람은 못 읽는다');
  /* 리뷰 4번 — 확인된 사진을 지우고 같은 이름으로 다른 사진을 올리는 길 */
  as(U.a, `delete from storage.objects where name = 'gating/${U.a}/p.jpg'`);
  val(su(`select count(*) from storage.objects where name = 'gating/${U.a}/p.jpg'`), 1, '🔴 프로필에 걸린 과팅 사진은 본인도 지우지 못한다(지우고 같은 이름으로 올리면 확인 없이 바뀐다 — 리뷰 4번)');
  as(U.b, `delete from storage.objects where name = 'verify/${U.b}/id.jpg'`);
  val(su(`select count(*) from storage.objects where name = 'verify/${U.b}/id.jpg'`), 0, '쓰이지 않는 자기 파일은 지울 수 있다');
  bad(as(U.a, `select public.is_blocked_pair('${U.a}', '${U.b}')`), /permission denied/, '(대조) 관계를 캐묻는 함수는 여전히 못 부른다');
  /* 리뷰 2번 — 이용 정지 중에는 커뮤니티 기록을 지우지 못한다 */
  su(`update public.members set status = 'suspended', suspended_until = null where user_id = '${U.d}'`);
  bad(as(U.d, `select public.social_forget_me()`), /suspended/, '🔴 이용 정지 중인 회원은 커뮤니티 기록을 지우지 못한다(지우면 같은 메일로 곧바로 다시 들어온다 — 리뷰 2번)');
  val(su(`select status from public.members where user_id = '${U.d}'`), 'suspended', '… 정지가 그대로 남는다');
  /* 탈퇴 */
  const before = su(`select (select count(*) from public.cm_posts where author = '${U.c}') + (select count(*) from public.gating_seats where user_id = '${U.c}')`).out;
  ok(Number(before) > 0, '탈퇴 전 — C 가 남긴 것이 있다', before);
  good(as(U.c, `select public.social_forget_me()`), 'C 가 탈퇴한다');
  val(su(`select (select count(*) from public.members where user_id = '${U.c}')
    + (select count(*) from public.cm_posts where author = '${U.c}') + (select count(*) from public.cm_comments where author = '${U.c}')
    + (select count(*) from public.team_offers where '${U.c}' in (from_user, to_user)) + (select count(*) from public.room_members where user_id = '${U.c}')
    + (select count(*) from public.room_messages where sender = '${U.c}') + (select count(*) from public.gating_profiles where user_id = '${U.c}')
    + (select count(*) from public.gating_seats where user_id = '${U.c}') + (select count(*) from public.member_blocks where '${U.c}' in (blocker, blocked))`),
    0, '🔴 회원 행 · 글 · 댓글 · 지원 · 대화 · 과팅 프로필이 지워진다');
  ok(Number(su(`select count(*) from public.token_ledger where user_id = '${U.c}'`).out) > 0, '토큰 장부는 남는다(환불·분쟁 기록)', null);
  val(as(U.c, `select (public.member_me() ->> 'member') is null`), 't', '… 다시 확인 전 상태가 된다');
  /* 리뷰 2번 — 탈퇴하고 다시 들어와도 과팅 성별은 그 사람에게 묶여 있다 */
  ok(verify('c', '서울대학교', '다온', '컴퓨터공학과') === null, 'C 가 다시 학교 확인을 한다', null);
  svc(`select public.member_set_adult('${U.c}', 'ci2-c', true)`);
  bad(as(U.c, `select public.gating_profile_save('남', 23, null, '{}', null)`), /gender_fixed/, '🔴 탈퇴하고 다시 들어와도 다른 성별로 과팅 프로필을 못 만든다(성별은 본인확인 값에 묶인다 — 리뷰 2번)');
  good(as(U.c, `select public.gating_profile_save('여', 23, null, '{}', null)`), '… 전에 정한 성별로는 만든다');
}

/* ============================================================
   (0014 · 재설계 R10 — P1 서버) 새 절은 **이 절에서만 쓰는 새 회원**으로 잰다 — 앞 절의 숫자(잔액 · 장부 줄 수 · 하루 상한)와 섞이지 않게.
   ============================================================ */
const mk = (k, school, nick, dept) => {
  U[k] = su(`insert into auth.users (email) values ('${k}@t.test') returning id`).out;
  return verify(k, school, nick, dept);
};
/* 돈 합계(운영자 눈) — 지갑 + 맡겨 둔 토큰. 정산은 이 합을 바꾸지 않는다(만들어지거나 사라지지 않는다 · 쓰인 값만 줄어든다) */
const purse = (keys) => Number(su(`select coalesce((select sum(paid + free) from public.wallets where user_id in (${keys.map((k) => `'${U[k]}'`).join(',')})), 0)
  + coalesce((select sum(d_paid + d_free) from public.ticket_holds where status = 'held' and user_id in (${keys.map((k) => `'${U[k]}'`).join(',')})), 0)`).out);
/* 두 연결 엇갈림(R5 검토 ⑦ 의 틀) — 앞 연결이 판을 닫지 않은 채 pg_sleep 으로 머무는 것을 pg_stat_activity 로 본 뒤 뒤의 부름을 낸다 */
const slowCall = (role, claims, sql, secs) => new Promise((resolve) => {
  const ch = spawn('psql', ['-h', HOST, '-p', PORT, '-U', USER, '-d', DB, '-At', '-q', '-v', 'ON_ERROR_STOP=1', '-f', '-'], { stdio: ['pipe', 'pipe', 'pipe'] });
  let out = '', err = '';
  ch.stdout.on('data', (b) => { out += b; });
  ch.stderr.on('data', (b) => { err += b; });
  ch.on('close', (code) => resolve({ ok: code === 0, out: out.trim(), err: err.trim() }));
  ch.stdin.end(wrap(role, claims, `${sql};\nselect pg_sleep(${secs})`));
});
const waitHeld = (secs) => {
  for (let i = 0; i < 100; i++) {
    if (su(`select count(*) from pg_stat_activity where datname = current_database() and pid <> pg_backend_pid() and state = 'active' and query like '%pg_sleep(${secs})%'`).out === '1') return true;
    spawnSync('sleep', ['0.05']);
  }
  return false;
};
const cols = (v) => su(`select string_agg(attname, ',' order by attnum) from pg_attribute where attrelid = 'public.${v}'::regclass and attnum > 0 and not attisdropped`).out;

/* ============================================================ */
console.log('\n[8] 팀 모집 P1 — 역할별 자리 · 진행·지역 · 고치기·다시 열기·팀에서 나가기 · 믿을 만한가 · 찾는 공고 (0014 · 재설계 R10 · RC-09·10·13·14·15)');
{
  ok(mk('tl', '한국대학교', 'tlead', '경영학과') === null && mk('t1', '한국대학교', 'tdev1', '컴퓨터공학과') === null
    && mk('t2', '서울대학교', 'tdev2', '전자공학과') === null && mk('t3', '서울대학교', 'tdes1', '디자인학과') === null
    && mk('t4', '부산대학교', 'tdes2', '시각디자인과') === null && mk('t5', '부산대학교', 'tout', '사학과') === null, '(준비) 팀장 TL · 지원자 T1~T5 확인', null);
  /* 창 칸 — 앞 칸은 0012(+0014 R5) 그대로 · 끝에 붙인다(0012 를 다시 넣어도 되게 그 파일이 창을 지우고 만든다 — [0] 두 바퀴) */
  val(su(`select '${cols('team_posts_v')}'`),
    'id,nickname,school,activity_id,activity_title,title,body,roles,need,joined,same_school,price,status,created_at,expires_at,mine,my_offer,room_id,waiting,mode,area,seats,author_wins,reply_hours,apply_n,seen_n',
    '🔴 (0014 · RC-09·10·14) 모집 글 창 끝에 진행 · 지역 · 역할별 자리 · 합격 인증 · 평균 응답 · 지원 수 · 확인 수 — 앞 칸은 그대로');
  val(su(`select '${cols('team_offers_v')}'`),
    'id,kind,post_id,post_title,activity_title,message,status,created_at,expires_at,incoming,held_tokens,held_free,other_nickname,other_school,other_dept,other_roles,other_skills,other_intro,other_wins,role,ended_by,reason,answered_at,seen,left_at,hold_id',
    '🔴 (0014 · RC-13·14 · R8 검토) 신청 창 끝에 팀장이 봤나 · 팀에서 나간 때 · 맡긴 값 번호');
  val(su(`select '${cols('team_cards_v')}'`),
    'id,nickname,school,dept,roles,skills,intro,open,price,updated_at,mine,wins,win_titles,activity_ids,reply_hours',
    '🔴 (0014 · RC-15·14) 카드 창 끝에 찾는 공고 · 평균 응답');
  val(su(`select coalesce(string_agg(p.proname || '/' || p.pronargs, ',' order by p.proname), '') from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname in ('team_post_create', 'team_card_save', 'gating_profile_save')`),
    'gating_profile_save/6,team_card_save/6,team_post_create/12', '🔴 (0014) 서명이 바뀐 함수의 옛 꼴(team_post_create 9인자 · team_card_save 5인자 · gating_profile_save 5인자)이 남지 않는다');

  /* RC-09 · RC-10 — 역할마다 인원(p_needs) · 진행 방식 · 지역 */
  const mkPost = (k, args) => as(U[k], `select public.team_post_create(${args})`);
  bad(mkPost('tl', `null, null, '자리 팀', '본문', '{디자인,개발}', 3, false, 7, 0, '{1}', null, null`), /bad_needs/, '(RC-09) 역할 수와 인원 수가 다르면 bad_needs');
  bad(mkPost('tl', `null, null, '자리 팀', '본문', '{디자인,개발}', 3, false, 7, 0, '{0,2}', null, null`), /bad_needs/, '… 한 역할 인원 0 도 bad_needs');
  bad(mkPost('tl', `null, null, '자리 팀', '본문', '{디자인,개발}', 3, false, 7, 0, '{6,6}', null, null`), /bad_needs/, '… 합이 10 을 넘으면 bad_needs');
  bad(mkPost('tl', `null, null, '자리 팀', '본문', '{디자인}', 1, false, 7, 0, '{1}', 'space', null`), /bad_mode/, '(RC-10) 진행은 온라인 · 오프라인 · 둘 다 셋뿐');
  bad(mkPost('tl', `null, null, '자리 팀', '본문', '{디자인}', 1, false, 7, 0, '{1}', 'offline', '신촌 010-1234-5678'`), /contact/, '🔴 지역 칸에도 연락처를 못 적는다');
  bad(mkPost('tl', `null, null, '자리 팀', '본문', '{디자인}', 1, false, 7, 0, '{1}', 'offline', '${'가'.repeat(21)}'`), /bad_area/, '… 지역은 20자까지');
  const tp = mkPost('tl', `null, null, '역할 자리 팀', '디자인 한 명 개발 두 명', '{디자인,개발}', 9, false, 7, 0, '{1,2}', 'offline', '신촌'`).out;
  ok(/^\d+$/.test(tp), 'TL 이 「디자인 1 · 개발 2」 · 오프라인 · 신촌 글을 쓴다', tp);
  const seats = (k, id) => as(U[k], `select coalesce(string_agg((e->>'role') || ' ' || (e->>'joined') || '/' || (e->>'need'), ' · ' order by t.ord), '') from public.team_posts_v p,
    json_array_elements(p.seats) with ordinality as t(e, ord) where p.id = ${id}`).out;
  eq([as(U.t5, `select need || '/' || mode || '/' || area from public.team_posts_v where id = ${tp}`).out, seats('t5', tp)],
    ['3/offline/신촌', '디자인 0/1 · 개발 0/2'], '🔴 (RC-09·10) 총원은 역할 인원의 합(넘긴 p_need 9 가 아니라 3) · 진행 · 지역 · 역할별 자리가 창에 보인다');
  const tpOn = mkPost('tl', `null, null, '온라인 팀', '본문', '{기획}', 1, false, 7, 0, null, 'online', '신촌'`).out;
  val(as(U.t5, `select mode || '/' || coalesce(area, '-') || '/' || json_array_length(seats) from public.team_posts_v where id = ${tpOn}`), 'online/-/0',
    '… 온라인 글에는 지역을 남기지 않는다 · 인원을 역할마다 주지 않은 글은 역할별 자리가 없다(옛 꼴 그대로 총원)');

  /* 지원 · 받기 — 역할 자리 */
  const o1 = as(U.t1, `select public.team_apply(${tp}, '개발해요', '개발')`).out;
  const o2 = as(U.t2, `select public.team_apply(${tp}, '개발 2', '개발')`).out;
  const o3 = as(U.t3, `select public.team_apply(${tp}, '디자인해요', '디자인')`).out;
  ok([o1, o2, o3].every((x) => /^\d+$/.test(x)), 'T1·T2 는 개발로 · T3 는 디자인으로 지원한다', [o1, o2, o3]);
  /* RC-14 — 지원 수 · 확인 수(D24 — 남에게는 3건부터) · 팀장이 봤나 */
  eq([as(U.t5, `select apply_n || '/' || seen_n from public.team_posts_v where id = ${tp}`).out, as(U.tl, `select apply_n || '/' || seen_n from public.team_posts_v where id = ${tp}`).out],
    ['3/0', '3/0'], '(RC-14 · D24) 지원 3건 — 남에게도 「지원 3 · 0명 확인」');
  val(as(U.t5, `select coalesce(apply_n::text, '-') || '/' || coalesce(seen_n::text, '-') from public.team_posts_v where id = ${tpOn}`), '-/-',
    '🔴 (D24) 지원이 3건 아래인 글은 남에게 수를 내지 않는다(작은 수는 사람을 가리킨다) — 서버가 지킨다');
  val(as(U.t1, `select public.team_offer_seen(array[${o1}]::bigint[])`), 0, '🔴 (RC-14) 보낸 사람이 team_offer_seen 을 불러도 바뀌는 줄은 0');
  val(as(U.tl, `select public.team_offer_seen(array[${o1}, ${o2}]::bigint[])`), 2, '팀장이 지원자 묶음을 열면 받은 신청 둘이 「봤어요」');
  const seenAt = su(`select seen_at from public.team_offers where id = ${o1}`).out;
  val(as(U.tl, `select public.team_offer_seen(array[${o1}]::bigint[])`), 0, '… 처음 한 번만 적는다(다시 불러도 0)');
  eq([su(`select seen_at from public.team_offers where id = ${o1}`).out === seenAt, as(U.t1, `select seen from public.team_offers_v where id = ${o1}`).out,
    as(U.t3, `select seen from public.team_offers_v where id = ${o3}`).out, as(U.tl, `select coalesce(seen::text, '-') from public.team_offers_v where id = ${o1}`).out],
    [true, 't', 'f', '-'], '🔴 (RC-14) 「팀장이 봤어요」는 보낸 사람 창에만(받은 팀장 창에는 칸이 비어 있다) · 본 때는 처음 것 그대로');
  val(as(U.t5, `select seen_n from public.team_posts_v where id = ${tp}`), 2, '… 글에는 「지원 3 · 2명 확인」');
  /* 받기 — 그 역할 자리가 하나 찬다 */
  ok(/^\d+$/.test(as(U.tl, `select public.team_offer_answer(${o1}, true)`).out), 'TL 이 T1(개발)을 받는다', null);
  eq([seats('t5', tp), as(U.t5, `select coalesce(reply_hours::text, '-') from public.team_posts_v where id = ${tp}`).out], ['디자인 0/1 · 개발 1/2', '-'],
    '🔴 (RC-09) 받은 역할 자리만 찬다 · (RC-14) 답한 지원이 3건 아래면 평균 응답은 비어 있다');
  ok(/^\d+$/.test(as(U.tl, `select public.team_offer_answer(${o2}, true)`).out), 'TL 이 T2(개발)를 받는다', null);
  eq([seats('t5', tp), as(U.t5, `select status || '/' || joined || '/' || need from public.team_posts_v where id = ${tp}`).out], ['디자인 0/1 · 개발 2/2', 'open/2/3'],
    '🔴 (RC-09) 개발 2/2 — 다른 역할(디자인)이 남아 글은 열려 있다');
  bad(as(U.t4, `select public.team_apply(${tp}, '개발도 해요', '개발')`), /role_full/, '🔴 (RC-09) 다 찬 역할로는 지원하지 못한다(role_full)');
  ok(/^\d+$/.test(as(U.tl, `select public.team_offer_answer(${o3}, true)`).out), 'TL 이 T3(디자인)를 받는다', null);
  eq([seats('tl', tp), su(`select status from public.team_posts where id = ${tp}`).out, as(U.t2, `select reply_hours from public.team_posts_v where id = ${tp}`).out],
    ['디자인 1/1 · 개발 2/2', 'closed', '1'], '🔴 (RC-09) 모든 역할이 차면 저절로 마감 · (RC-14) 답한 지원 3건 — 평균 응답 1시간(올림 칸 1·3·6·12·24·72)');
  su(`update public.team_offers set created_at = answered_at - interval '5 hours' where id in (${o1}, ${o2}, ${o3})`);
  val(as(U.t2, `select reply_hours from public.team_posts_v where id = ${tp}`), 6, '… 가운데 값이 5시간이면 「평균 응답 6시간」(올림) — 마감된 글은 팀원·글쓴이에게만 보인다');
  su(`insert into public.member_badges (user_id, kind, ref, title) values ('${U.tl}', 'win', 'claim:r10', '공모전 대상')`);
  val(as(U.t2, `select author_wins from public.team_posts_v where id = ${tp}`), 1, '(RC-14) 글쓴이의 합격 인증 수(창 안 하위 질의 — 계정 번호를 받는 도우미 없이)');
  /* 받기 엇갈림 — 마지막 역할 자리에 대기 둘 */
  const tpR = mkPost('tl', `null, null, '디자인 한 자리', '본문', '{디자인,개발}', 3, false, 7, 2, '{1,2}', null, null`).out;
  bad(as(U.t5, `select public.team_apply(${tpR}, '역할 없이', null)`), /bad_role/,
    '🔴 (R10 검토) 역할마다 자리를 둔 글에는 역할 없이 지원하지 못한다(bad_role — 받으면 총원만 차고 역할 자리는 비어 보였다 · 앱은 늘 역할을 고른다)');
  const rA = as(U.t3, `select public.team_apply(${tpR}, '저요', '디자인')`).out;
  const rB = as(U.t4, `select public.team_apply(${tpR}, '저도요', '디자인')`).out;
  ok(/^\d+$/.test(as(U.tl, `select public.team_offer_answer(${rA}, true)`).out), 'TL 이 디자인 자리에 T3 를 받는다', [rA, rB]);
  bad(as(U.tl, `select public.team_offer_answer(${rB}, true)`), /role_full/, '🔴 (RC-09) 같은 역할의 둘째 대기를 받으려 하면 role_full(역할 자리 줄을 잠그고 센다 — 글 → 신청 → 역할)');
  val(su(`select status || '/' || (select status from public.ticket_holds where id = o.hold_id) from public.team_offers o where id = ${rB}`), 'waiting/held',
    '… 그 신청은 기다리는 채 남고 맡긴 값도 그대로다(팀장이 거절하면 돌아간다)');
  /* R8 검토 — 맡긴 값 번호는 보낸 사람에게만 */
  eq([as(U.t4, `select hold_id from public.team_offers_v where id = ${rB}`).out === su(`select hold_id from public.team_offers where id = ${rB}`).out,
    as(U.tl, `select coalesce(hold_id::text, '-') from public.team_offers_v where id = ${rB}`).out], [true, '-'],
    '🔴 (R8 검토) 신청 창의 맡긴 값 번호(hold_id)는 보낸 사람에게만 — 지갑의 맡긴 토큰 줄이 신청과 정확히 짝지어진다');

  /* RC-13 — 다시 열기 · 팀에서 나가기 · 고치기 */
  bad(as(U.tl, `select public.team_post_reopen(${tp}, 7)`), /post_full/, '(RC-13) 자리가 다 찬 글은 다시 열지 못한다(post_full)');
  bad(as(U.t5, `select public.team_member_leave(${tp})`), /not_found/, '팀원이 아닌 사람은 「팀에서 나가기」를 못 한다');
  bad(as(U.tl, `select public.team_member_leave(${tp})`), /not_found/, '… 팀장은 나가지 못한다(글을 닫는다)');
  const room = as(U.tl, `select room_id from public.team_posts_v where id = ${tp}`).out;
  const ppl0 = Number(as(U.tl, `select people from public.rooms_v where id = ${room}`).out);
  const money0 = purse(['tl', 't1', 't2', 't3']);
  good(as(U.t1, `select public.team_member_leave(${tp})`), 'T1 이 팀에서 나간다');
  eq([seats('tl', tp), as(U.tl, `select status || '/' || joined from public.team_posts_v where id = ${tp}`).out,
    Number(as(U.tl, `select people from public.rooms_v where id = ${room}`).out), as(U.t1, `select count(*) from public.rooms_v where id = ${room}`).out,
    as(U.t1, `select left_at is not null from public.team_offers_v where id = ${o1}`).out, as(U.tl, `select left_at is not null from public.team_offers_v where id = ${o1}`).out],
    ['디자인 1/1 · 개발 1/2', 'closed/2', ppl0 - 1, '0', 't', 't'],
    '🔴 (RC-13) 나가면 그 역할 자리가 하나 비고(개발 1/2) · 총원 2 · 팀 방 인원도 하나 줄고 · 나간 사람 목록에서 방이 빠지고 · 신청 줄에 나간 때(두 사람 모두에게)');
  eq(purse(['tl', 't1', 't2', 't3']), money0, '🔴 나가도 토큰은 오가지 않는다(받을 때 이미 쓰였다 · 「맡긴 토큰은 돌아오지 않아요」) — 합계 그대로');
  bad(as(U.t1, `select public.team_member_leave(${tp})`), /not_found/, '… 두 번 나가지 못한다');
  bad(as(U.t5, `select public.team_post_reopen(${tp}, 7)`), /not_found/, '남의 글은 다시 열지 못한다');
  good(as(U.tl, `select public.team_post_reopen(${tp}, 7)`), 'TL 이 한 자리 빈 글을 다시 연다');
  val(as(U.t5, `select status || '/' || (expires_at > now() + interval '6 days')::text from public.team_posts_v where id = ${tp}`), 'open/true', '(RC-13) 다시 열면 모집 중 · 마감은 고른 날만큼 새로');
  bad(as(U.tl, `select public.team_post_reopen(${tp}, 7)`), /not_found/, '… 열린 글은 다시 열 것이 없다');
  bad(as(U.t5, `select public.team_post_update(${tp}, '남의 글', '본문', '{디자인,개발}', '{1,2}', null, null, false, 0, null, null)`), /not_found/, '(RC-13) 남의 글은 고치지 못한다');
  bad(as(U.tl, `select public.team_post_update(${tp}, '고친 제목', '본문', '{디자인}', '{1}', null, null, false, 0, null, null)`), /need_below/,
    '🔴 (RC-13) 들어온 사람(2)보다 총원을 줄이지 못한다(need_below)');
  bad(as(U.tl, `select public.team_post_update(${tp}, '고친 제목', '본문', '{디자인,기획}', '{1,2}', null, null, false, 0, null, null)`), /need_below/,
    '🔴 (RC-13) 총원이 넉넉해도 이미 사람이 들어온 역할(개발 1명)은 빼지 못한다(need_below — 역할 자리가 엇갈리지 않게)');
  bad(as(U.tl, `select public.team_post_update(${tp}, '고친 제목', '본문', '{디자인,개발}', '{1,2}', 'offline', '010-1234-5678', false, 0, null, null)`), /contact/, '… 고칠 때도 지역 칸 연락처는 막힌다');
  good(as(U.tl, `select public.team_post_update(${tp}, '고친 제목', '고친 본문', '{디자인,개발}', '{1,2}', 'both', '홍대', false, 3, null, null)`), 'TL 이 제목 · 진행 · 지역 · 값을 고친다');
  eq([as(U.t5, `select title || '/' || mode || '/' || area || '/' || price || '/' || status from public.team_posts_v where id = ${tp}`).out, seats('t5', tp)],
    ['고친 제목/both/홍대/3/open', '디자인 1/1 · 개발 1/2'], '(RC-13) 고친 칸이 창에 · 역할별 자리의 들어온 수는 그대로');
  good(as(U.tl, `select public.team_post_update(${tp}, '고친 제목', '고친 본문', '{디자인,개발}', '{1,1}', 'both', '홍대', false, 3, null, null)`), '개발 인원을 들어온 수(1)로 줄인다');
  val(as(U.tl, `select status || '/' || joined || '/' || need from public.team_posts_v where id = ${tp}`), 'closed/2/2', '🔴 (RC-13) 고쳐서 자리가 다 차면 저절로 마감');
  su(`update public.team_posts set status = 'hidden' where id = ${tpOn}`);
  bad(as(U.tl, `select public.team_post_reopen(${tpOn}, 7)`), /not_found/, '🔴 신고로 내려간 글은 다시 열지 못한다');
  bad(as(U.tl, `select public.team_post_update(${tpOn}, '숨은 글', '본문', '{기획}', null, null, null, false, 0, null, null)`), /not_found/, '… 고치지도 못한다');

  /* RC-15 — 카드의 찾는 공고 · 공고마다 팀 찾는 사람 수 */
  bad(as(U.t5, `select public.team_card_save('{개발}', 'js', '소개', true, 0, '{a1,a2,a3,a4,a5,a6}')`), /bad_activities/, '(RC-15) 찾는 공고는 5개까지');
  bad(as(U.t5, `select public.team_card_save('{개발}', 'js', '소개', true, 0, array['${'x'.repeat(121)}'])`), /bad_activities/, '… 공고 번호는 120자까지');
  good(as(U.t5, `select public.team_card_save('{개발}', 'js', '소개', true, 0, '{act-a,act-b}')`), 'T5 가 카드에 공고 둘을 건다');
  good(as(U.t5, `select public.team_card_save('{개발}', 'js', '고친 소개', true, 0)`), '… 옛 앱(공고 인자 없이)이 저장해도');
  val(as(U.t5, `select array_to_string(activity_ids, ',') || '/' || intro from public.team_cards_v where mine`), 'act-a,act-b/고친 소개', '🔴 … 걸어 둔 공고는 지워지지 않는다(인자를 안 주면 그대로)');
  const cnt = (k, a) => as(U[k], `select coalesce((select cards from public.team_card_counts_v where activity_id = '${a}'), 0)`).out;
  eq([cnt('t4', 'act-a'), cnt('t4', 'act-b'), cnt('t5', 'act-a')], ['1', '1', '0'], '(RC-15) 공고마다 「팀 찾는 사람 n」 — 내 카드는 내게 세지 않는다');
  su(`insert into public.member_blocks (blocker, blocked, label, via_anon) values ('${U.t4}', '${U.t5}', 'tout', false)`);
  eq(cnt('t4', 'act-a'), '0', '🔴 막은 사이의 카드는 세지 않는다(카드 목록에 없는 사람이 수에 들면 헛걸음)');
  su(`delete from public.member_blocks where blocker = '${U.t4}' and blocked = '${U.t5}'`);
  good(as(U.t5, `select public.team_card_save('{개발}', 'js', '고친 소개', false, 0)`), 'T5 가 「영입 제안 받기」를 끈다');
  eq(cnt('t4', 'act-a'), '0', '… 제안을 안 받는 카드는 세지 않는다');
  good(as(U.t5, `select public.team_card_save('{개발}', 'js', '고친 소개', true, 0)`), '… 다시 켠다');
  val(as(U.t4, `select coalesce(reply_hours::text, '-') from public.team_cards_v where nickname = 'tout'`), '-', '(RC-14) 카드 평균 응답 — 답한 제안이 3건 아래면 없음');
  for (let i = 0; i < 3; i++) su(`insert into public.team_offers (kind, post_id, from_user, to_user, status, created_at, answered_at) values ('scout', ${tp}, '${U.tl}', '${U.t5}', 'declined', now() - interval '2 hours', now())`);
  val(as(U.t4, `select reply_hours from public.team_cards_v where nickname = 'tout'`), 3, '… 받은 영입 제안 3건에 2시간 안팎으로 답했으면 「평균 응답 3시간」');
}

/* ============================================================ */
console.log('\n[9] 대화 P1 — 방 알림 끄기 · 내 말 지우기 · 약속 (0014 · 재설계 R10 · CH-09·10·13)');
{
  ok(mk('r1', '한국대학교', 'rone', '경영학과') === null && mk('r2', '한국대학교', 'rtwo', '사학과') === null
    && mk('r3', '서울대학교', 'rthree', '경제학부') === null && mk('r4', '서울대학교', 'rout', '경제학부') === null, '(준비) 방 사람 R1~R3 · 방 밖 R4 확인', null);
  const rid = svc(`select public.room_open('team', null, '약속 방')`).out;
  for (const k of ['r1', 'r2', 'r3']) svc(`select public.room_add(${rid}, '${U[k]}', null)`);
  const no = (k) => Number(su(`select no from public.room_members where room_id = ${rid} and user_id = '${U[k]}'`).out);
  val(su(`select '${cols('rooms_v')}'`), 'id,kind,ref_id,title,created_at,closed_at,my_no,my_side,people,last_body,last_at,last_id,last_mine,unread,muted,last_deleted',
    '🔴 (0014 · CH-10·13) 방 목록 창 끝에 알림 끔 · 마지막 말을 지웠나 — 앞 칸은 0009 그대로');
  val(su(`select '${cols('room_messages_v')}'`), 'id,room_id,sender_no,body,created_at,mine,deleted', '🔴 (CH-13) 말 창 끝에 지웠나');
  val(su(`select '${cols('room_plans_v')}'`), 'id,room_id,at,place,set_no,created_at,cancelled_at,mine', '(CH-09) 약속 창 — 계정 번호 대신 방 자리 번호');
  /* CH-10 알림 끄기 */
  bad(as(U.r4, `select public.room_mute(${rid}, true)`), /not_member/, '🔴 (CH-10) 남의 방은 끄지 못한다(바뀌는 줄 0 — not_member)');
  good(as(U.r1, `select public.room_mute(${rid}, true)`), 'R1 이 방 알림을 끈다');
  eq([as(U.r1, `select muted from public.rooms_v where id = ${rid}`).out, as(U.r2, `select muted from public.rooms_v where id = ${rid}`).out], ['t', 'f'], '… 내 줄에만 「알림 끔」');
  good(as(U.r1, `select public.room_mute(${rid}, false)`), '… 다시 켠다');
  val(as(U.r1, `select muted from public.rooms_v where id = ${rid}`), 'f', '… 켜졌다');
  /* CH-13 내 말 지우기 — 10분 안 · 내 말만 · 지운 자리는 본문 없이 */
  const m1 = as(U.r1, `select public.room_send(${rid}, '잘못 보낸 말')`).out;
  as(U.r2, `select public.room_send(${rid}, '둘째 말')`);
  bad(as(U.r2, `select public.room_message_delete(${m1})`), /not_found/, '🔴 (CH-13) 남의 말은 지우지 못한다');
  good(as(U.r1, `select public.room_message_delete(${m1})`), 'R1 이 보낸 지 10분 안의 제 말을 지운다');
  eq([as(U.r2, `select coalesce(body, '-') || '/' || deleted from public.room_messages_v where id = ${m1}`).out, as(U.r1, `select coalesce(body, '-') || '/' || deleted from public.room_messages_v where id = ${m1}`).out,
    su(`select body from public.room_messages where id = ${m1}`).out], ['-/true', '-/true', '잘못 보낸 말'],
    '🔴 (CH-13) 지운 말은 창에 본문 없이 「지움」(보낸 사람에게도) · 본문은 서버에 남는다(신고·분쟁 — 운영자만)');
  good(as(U.r2, `select public.report_create('message', ${m1}, '욕설·비방', null)`), '… 지운 말도 신고할 수 있다(자리가 남는다)');
  const m3 = as(U.r1, `select public.room_send(${rid}, '오래된 말')`).out;
  su(`update public.room_messages set created_at = now() - interval '11 minutes' where id = ${m3}`);
  bad(as(U.r1, `select public.room_message_delete(${m3})`), /too_late/, '🔴 (CH-13) 보낸 지 10분이 지난 말은 지우지 못한다');
  const m4 = as(U.r1, `select public.room_send(${rid}, '마지막 말')`).out;
  good(as(U.r1, `select public.room_message_delete(${m4})`), 'R1 이 마지막 말을 지운다');
  eq([as(U.r2, `select coalesce(last_body, '-') || '/' || last_deleted from public.rooms_v where id = ${rid}`).out, as(U.r3, `select unread from public.rooms_v where id = ${rid}`).out],
    ['-/true', '2'], '🔴 (CH-13) 목록 줄 마지막 말도 본문 없이 「지움」 · 안 읽은 수에서 지운 말은 뺀다(둘째 말 · 오래된 말 둘만)');
  /* CH-09 약속 */
  const at = (iv) => `now() + interval '${iv}'`;
  bad(as(U.r4, `select public.room_plan_set(${rid}, ${at('1 day')}, '회기역')`), /not_member/, '🔴 (CH-09) 방 밖 사람은 약속을 못 정한다');
  bad(as(U.r1, `select public.room_plan_set(${rid}, now() - interval '1 hour', '회기역')`), /bad_time/, '… 지난 때는 안 된다');
  bad(as(U.r1, `select public.room_plan_set(${rid}, ${at('61 days')}, '회기역')`), /bad_time/, '… 60일 넘는 날도 안 된다');
  bad(as(U.r1, `select public.room_plan_set(${rid}, ${at('1 day')}, '010-1234-5678')`), /contact/, '🔴 장소에 연락처는 못 적는다');
  bad(as(U.r1, `select public.room_plan_set(${rid}, ${at('1 day')}, '${'가'.repeat(21)}')`), /bad_place/, '… 장소는 20자까지');
  const p1 = as(U.r1, `select public.room_plan_set(${rid}, ${at('2 days')}, '회기역')`).out;
  ok(/^\d+$/.test(p1), 'R1 이 약속을 정한다(이틀 뒤 · 회기역)', p1);
  val(as(U.r2, `select place || '/' || set_no || '/' || (cancelled_at is null) || '/' || mine from public.room_plans_v where id = ${p1}`), `회기역/${no('r1')}/true/false`,
    '(CH-09) 방 사람에게 약속이 보인다 — 정한 사람은 자리 번호로');
  const p2 = as(U.r2, `select public.room_plan_set(${rid}, ${at('3 days')}, null)`).out;
  eq([as(U.r3, `select (cancelled_at is not null)::text from public.room_plans_v where id = ${p1}`).out, as(U.r3, `select count(*) from public.room_plans_v where room_id = ${rid} and cancelled_at is null`).out,
    as(U.r3, `select coalesce(place, '-') from public.room_plans_v where id = ${p2}`).out], ['true', '1', '-'],
    '🔴 (CH-09) 다른 사람이 바꾸면 앞 약속은 닫히고 지금 약속은 하나 · 장소는 비워도 된다');
  good(as(U.r3, `select public.room_plan_cancel(${rid})`), '방 사람 누구나 약속을 지운다');
  bad(as(U.r3, `select public.room_plan_cancel(${rid})`), /not_found/, '… 지울 약속이 없으면 not_found');
  for (let i = 0; i < 20; i++) su(`insert into public.room_plans (room_id, at, set_by, set_no) values (${rid}, now() + interval '1 day', '${U.r2}', ${no('r2')})`);
  su(`update public.room_plans set cancelled_at = now() where room_id = ${rid} and cancelled_at is null`);
  bad(as(U.r2, `select public.room_plan_set(${rid}, ${at('1 day')}, '신촌')`), /rate:plans/, '하루 스무 번까지(rate:plans)');
  const p3 = as(U.r1, `select public.room_plan_set(${rid}, ${at('4 days')}, '신촌')`).out;
  good(as(U.r2, `select public.room_block(${rid}, ${no('r1')})`), 'R2 가 방 메뉴에서 R1 을 막는다');
  eq([as(U.r2, `select count(*) from public.room_plans_v where set_no = ${no('r1')}`).out, as(U.r1, `select count(*) from public.room_plans_v where set_no = ${no('r2')}`).out,
    as(U.r3, `select count(*) from public.room_plans_v where id = ${p3}`).out], ['0', '0', '1'],
    '🔴 (CH-09) 막은 사이에는 서로가 정한 약속이 안 보인다(말과 같은 원칙 — 양쪽 다) · 막지 않은 R3 에게는 보인다');
  /* 나간 사람 · 닫힌 방 · 탈퇴 */
  const m5 = as(U.r3, `select public.room_send(${rid}, '나갈 사람의 말')`).out;
  good(as(U.r3, `select public.room_plan_set(${rid}, ${at('5 days')}, '종로')`), 'R3 가 약속을 정한다');
  good(as(U.r3, `select public.room_leave(${rid})`), 'R3 가 방에서 나간다');
  bad(as(U.r3, `select public.room_message_delete(${m5})`), /not_member/, '… 나간 방의 말은 지우지 못한다');
  bad(as(U.r3, `select public.room_mute(${rid}, true)`), /not_member/, '… 나간 방은 끄지 못한다');
  good(as(U.r3, `select public.social_forget_me()`), 'R3 가 탈퇴한다');
  val(su(`select count(*) from public.room_plans where set_by = '${U.r3}'`), 0, '🔴 (CH-09) 탈퇴하면 그 사람이 정한 약속 줄이 지워진다');
  svc(`update public.rooms set closed_at = now() where id = ${rid}`);
  const m6 = su(`select max(id) from public.room_messages where room_id = ${rid} and sender = '${U.r1}' and deleted_at is null`).out;
  bad(as(U.r1, `select public.room_message_delete(${m6})`), /room_closed/, '닫힌 방의 말은 지우지 못한다');
  bad(as(U.r1, `select public.room_plan_set(${rid}, ${at('1 day')}, '신촌')`), /room_closed/, '… 닫힌 방에는 약속도 못 정한다');
}

/* ============================================================ */
console.log('\n[10] 과팅 P1 — 신청·초대 72시간 기한과 반환 · 친구 부르기 링크 · 같은 학교·학과 피하기 · 맺어진 때 (0014 · 재설계 R10 · GT-10·11·13·16 · D21·D22·D23)');
{
  const people = [['ga', '서울대학교', 'gaho', '경제학부', '남'], ['gb', '서울대학교', 'gbho', '경제학부', '남'], ['gc', '서울대학교', 'gcho', '경영학과', '남'],
    ['gd', '한국대학교', 'gdgu', '국어국문학과', '여'], ['ge', '한국대학교', 'gegu', '사학과', '여'], ['gf', '한국대학교', 'gfgu', '경영학과', '여'], ['gg', '한국대학교', 'gggu', '수학과', '여'],
    ['gs', '서울대학교', 'gsav', '경영학과', '여'], ['gt', '서울대학교', 'gtav', '경제학부', '여'], ['gp', '부산대학교', 'gppu', '사학과', '여']];
  let prep = true;
  for (const [k, school, nick, dept, sex] of people) {
    prep = prep && mk(k, school, nick, dept) === null;
    prep = prep && svc(`select public.member_set_adult('${U[k]}', 'ci10-${k}', true)`).ok;
    prep = prep && as(U[k], `select public.gating_profile_save('${sex}', 23, null, '{}', null)`).ok;
  }
  ok(prep, '(준비) 서울대 남 셋 · 한국대 여 넷 · 서울대 여 둘(피하기) · 부산대 여 하나 — 확인 · 성인 · 과팅 프로필', null);
  val(su(`select '${cols('gating_posts_v')}'`),
    'id,nickname,school,dept,gender,mode,size,open_mates,when_pref,area,body,price,status,created_at,expires_at,mine,host_joined,guest_joined,my_status,my_side,my_seat,room_id,waiting,my_invited,my_expires_at,my_ended',
    '🔴 (0014 · GT-10) 과팅 글 창 끝에 내 신청·초대의 기한 · 끝난 까닭 — 앞 칸은 그대로');
  val(su(`select '${cols('gating_seats_v')}'`), 'id,post_id,side,status,nickname,school,dept,class_year,mine,opened,intro,tags,photo_path,has_photo,photo_id,expires_at',
    '🔴 (GT-10) 자리 창 끝에 기한(신청·초대 줄만 — 앉은 자리는 비어 있다 · 모두에게 보이는 칸은 늘지 않는다 GT-19)');
  val(su(`select '${cols('gating_requests_v')}'`), 'id,headcount,want_school,when_pref,status,created_at,expires_at,room_id,matched_at', '(GT-16) 자동 매칭 창 끝에 맺어진 때');
  for (const k of ['gc', 'gd', 'ge', 'gf', 'gg']) useUpFree(U[k], 'gating_join');
  const P1 = as(U.ga, `select public.gating_post_create('gwating', 2, true, 'weekend_eve', '홍대', '2:2 과팅해요', 2)`).out;
  ok(/^\d+$/.test(P1), 'GA(서울대 남)가 2:2 과팅 글을 연다(같은 팀 자리 엶 · 참가 값 2)', P1);
  /* GT-10 기한 */
  const sd = as(U.gd, `select public.gating_apply(${P1}, 'guest')`).out;
  eq([as(U.gd, `select (my_expires_at between now() + interval '71 hours' and now() + interval '73 hours')::text from public.gating_posts_v where id = ${P1}`).out,
    as(U.ga, `select (expires_at between now() + interval '71 hours' and now() + interval '73 hours')::text from public.gating_seats_v where id = ${sd}`).out,
    as(U.ga, `select coalesce(expires_at::text, '-') from public.gating_seats_v where post_id = ${P1} and status = 'joined'`).out],
    ['true', 'true', '-'], '🔴 (GT-10) 신청은 72시간 기한 — 신청한 사람 창(my_expires_at)과 주선자의 신청 칸에 · 앉은 자리에는 기한이 없다');
  const holdD = su(`select hold_id from public.gating_seats where id = ${sd}`).out;
  su(`update public.gating_seats set expires_at = now() - interval '1 minute' where id = ${sd}`);
  const money0 = purse(['ga', 'gd']);
  good(svc(`select public.gating_run_expiry()`), '서버가 만료 정리를 돈다');
  eq([su(`select status || '/' || ended from public.gating_seats where id = ${sd}`).out, su(`select count(*) from public.token_ledger where idem = 'release:${holdD}'`).out,
    as(U.gd, `select my_status || '/' || my_ended from public.gating_posts_v where id = ${P1}`).out, purse(['ga', 'gd'])],
    ['declined/expired', '1', 'declined/expired', money0],
    '🔴 (GT-10) 72시간 지난 신청은 끝나고(끝난 까닭 expired) 맡긴 값이 한 번 돌아온다 — 신청한 사람 창에 「답이 없어 돌아왔어요」 · 토큰 합계 그대로');
  const sd2 = as(U.gd, `select public.gating_apply(${P1}, 'guest')`).out;
  ok(/^\d+$/.test(sd2), '🔴 (D23 경계) 기한이 지나 끝난 신청은 「거절됨」이 아니다 — 같은 글에 다시 신청할 수 있다', sd2);
  good(as(U.ga, `select public.gating_seat_answer(${sd2}, false)`), 'GA 가 그 신청을 거절한다');
  bad(as(U.gd, `select public.gating_apply(${P1}, 'guest')`), /declined_before/, '… 주선자가 거절한 신청은 다시 못 낸다(D23)');
  /* D23 초대 우회 — (0015 · 2026-12-27 개발자) 주선자가 거절한 사람은 앉은 팀원이 초대해도 못 들어온다. 주선자 본인의 초대만 된다 */
  const se = as(U.ge, `select public.gating_apply(${P1}, 'guest')`).out;
  as(U.ga, `select public.gating_seat_answer(${se}, true)`);
  bad(as(U.ge, `select public.gating_invite(${P1}, 'gdgu')`), /cannot_invite/, '🔴 (0015 · D23) GE(앉은 손님)는 주선자가 거절한 GD 를 초대하지 못한다 — 까닭은 가린다(cannot_invite)');
  const cd = as(U.ge, `select public.gating_join_code_make(${P1})`).out;
  eq([/^[0-9a-f]{32}$/.test(cd), as(U.gd, `select coalesce(public.gating_join_code_peek('${cd}')::text, '-')`).out, su(`select coalesce(peeked_by::text, '-') from public.gating_join_codes where code = '${cd}'`).out],
    [true, '-', '-'], '🔴 (0015) GE 가 만든 부르기 링크를 거절된 GD 가 열어도 빈 답 — 코드를 잡지도 않는다');
  bad(as(U.gd, `select public.gating_join_code_use('${cd}')`), /cannot_join/, '🔴 (0015) … 바로 앉으려 해도 cannot_join');
  val(as(U.gg, `select public.gating_join_code_peek('${cd}') ->> 'side'`), 'guest', '(대조) 거절된 적 없는 GG 에게는 그 링크가 열린다');
  su(`delete from public.gating_join_codes where code = '${cd}'`);
  /* 같은 팀 쪽 — 주선자 본인은 마음을 바꿔 부를 수 있다 · 그 초대를 거절해도 거절된 표식은 남는다(R7 검토) */
  const sb0 = as(U.gb, `select public.gating_apply(${P1}, 'host')`).out;
  good(as(U.ga, `select public.gating_seat_answer(${sb0}, false)`), 'GA 가 같은 팀에 앉겠다는 GB 를 거절한다');
  const inv = as(U.ga, `select public.gating_invite(${P1}, 'gbho')`).out;
  ok(/^\d+$/.test(inv), '(0015) 거절했던 주선자 본인은 닉네임으로 다시 부를 수 있다', inv);
  good(as(U.gb, `select public.gating_invite_answer(${inv}, false)`), 'GB 가 초대를 거절한다');
  bad(as(U.gb, `select public.gating_apply(${P1}, 'host')`), /declined_before/, '🔴 (D23 · R7 검토) 초대를 거절해도 주선자에게 거절된 사실은 남는다');
  su(`delete from public.gating_seats where post_id = ${P1} and user_id = '${U.gb}'`);   // 아래 링크 검사는 거절된 적 없는 친구로
  /* 초대 기한 */
  const invF = as(U.ge, `select public.gating_invite(${P1}, 'gfgu')`).out;
  su(`update public.gating_seats set expires_at = now() - interval '1 minute' where id = ${invF}`);
  svc(`select public.gating_run_expiry()`);
  val(su(`select status || '/' || ended from public.gating_seats where id = ${invF}`), 'declined/expired', '🔴 (GT-10) 72시간 지난 초대도 끝난다 — 묵은 초대가 팀 자리를 막지 않는다');
  const invF2 = as(U.ge, `select public.gating_invite(${P1}, 'gfgu')`).out;
  ok(invF2 === invF, '… 그 사람을 다시 초대할 수 있다(같은 자리 줄)', [invF, invF2]);
  su(`update public.gating_seats set expires_at = now() - interval '1 minute' where id = ${invF}`);
  val(as(U.gf, `select public.gating_invite_answer(${invF}, true)`), -1, '🔴 (GT-10) 만료 정리 전이라도 기한 지난 초대를 받으려 하면 -1(앱이 「기한이 지났어요」)');
  val(su(`select status || '/' || ended from public.gating_seats where id = ${invF}`), 'declined/expired', '… 그 줄은 만료로 끝난다(오류로 되돌려지지 않게 -1 로 답한다 — 팀 team_offer_answer 와 같다)');
  const sc = as(U.gc, `select public.gating_apply(${P1}, 'host')`).out;
  const holdC = su(`select hold_id from public.gating_seats where id = ${sc}`).out;
  su(`update public.gating_seats set expires_at = now() - interval '1 minute' where id = ${sc}`);
  val(as(U.ga, `select public.gating_seat_answer(${sc}, true)`), -1, '🔴 (GT-10) 기한 지난 신청을 받으려 해도 -1 — 앉히지 않는다');
  eq([su(`select status || '/' || ended from public.gating_seats where id = ${sc}`).out, su(`select count(*) from public.token_ledger where idem = 'release:${holdC}'`).out],
    ['declined/expired', '1'], '… 만료로 끝나고 맡긴 값이 한 번 돌아온다');

  /* GT-11 친구 부르기 링크 — 한 코드 한 자리 · 48시간 · 까닭을 가리지 않는 한 답 */
  bad(as(U.gp, `select public.gating_join_code_make(${P1})`), /not_member/, '🔴 (GT-11) 그 글에 앉지 않은 사람은 부르기 링크를 못 만든다');
  const c1 = as(U.ga, `select public.gating_join_code_make(${P1})`).out;
  ok(/^[0-9a-f]{32}$/.test(c1), 'GA 가 부르기 링크 코드를 만든다(맞히기 어려운 32자)', c1);
  eq([as(U.gb, `select (public.gating_join_code_peek('${c1}') ->> 'post') || '/' || (public.gating_join_code_peek('${c1}') ->> 'side')`).out,
    as(U.gd, `select coalesce(public.gating_join_code_peek('${c1}')::text, '-')`).out, as(U.gb, `select coalesce(public.gating_join_code_peek('nope')::text, '-')`).out],
    [`${P1}/host`, '-', '-'], '(GT-11) 링크를 연 친구에게 그 글 · 팀을 알려 준다 — 앉을 수 없는 사람(다른 성별)과 틀린 코드에는 같은 빈 답');
  bad(as(U.gd, `select public.gating_join_code_use('${c1}')`), /cannot_join/, '🔴 (GT-11 · D21) 앉을 수 없는 사람은 cannot_join 하나(까닭을 가려 말하지 않는다)');
  bad(as(U.gb, `select public.gating_join_code_use('nope')`), /cannot_join/, '… 틀린 코드도 같은 답');
  const c2 = as(U.ga, `select public.gating_join_code_make(${P1})`).out;
  su(`update public.gating_join_codes set expires_at = now() - interval '1 minute' where code = '${c2}'`);
  bad(as(U.gb, `select public.gating_join_code_use('${c2}')`), /cannot_join/, '… 48시간 지난 코드도 같은 답');
  /* 엇갈림 준비 — 손님 GE 앉음 · GF 신청(곧 만료) · GG 앉음 → 주선 팀 한 자리만 남는다 */
  const sf = as(U.gf, `select public.gating_apply(${P1}, 'guest')`).out;
  const sg = as(U.gg, `select public.gating_apply(${P1}, 'guest')`).out;
  as(U.ga, `select public.gating_seat_answer(${sg}, true)`);
  const holdF = su(`select hold_id from public.gating_seats where id = ${sf}`).out;
  su(`update public.gating_seats set expires_at = now() - interval '1 minute' where id = ${sf}`);
  val(as(U.gt, `select host_joined || ':' || guest_joined from public.gating_posts_v where id = ${P1}`), '1:2', '(엇갈림 준비) 손님 2/2 · 주선 1/2 · GF 의 신청은 기한이 지났는데 아직 정리 전');
  /* 🔴 성사와 만료가 엇갈려도 반환은 한 번 · 끝난 까닭은 성사 쪽(먼저 끝난 일) 그대로 — 두 연결로 */
  const slow = slowCall('authenticated', { sub: U.gb, role: 'authenticated' }, `select public.gating_join_code_use('${c1}')`, 1.6);
  ok(waitHeld(1.6), '(엇갈림 준비) GB 가 링크로 마지막 주선 자리에 앉아 성사시키는 판이 닫히지 않은 채 머문다');
  const exp = svc(`select public.gating_run_expiry()`);   // 글 줄을 기다린다(글 → 자리)
  const use = await slow;
  eq([use.ok && /^\d+$/.test(use.out.split('\n')[0]), exp.ok, su(`select status || '/' || ended from public.gating_seats where id = ${sf}`).out,
    su(`select count(*) from public.token_ledger where idem = 'release:${holdF}'`).out, su(`select status from public.gating_posts where id = ${P1}`).out],
    [true, true, 'declined/match', '1', 'matched'],
    '🔴 (GT-10 · GT-11) 링크로 마지막 자리에 앉으면 성사 방 번호를 돌려준다 · 성사와 만료가 엇갈려도 기다리던 신청은 한 번만 돌아오고 끝난 까닭은 성사(match) 그대로');
  bad(as(U.gc, `select public.gating_join_code_use('${c1}')`), /cannot_join/, '🔴 (D21) 한 코드는 한 자리 — 쓴 코드는 다시 못 쓴다');
  /* 한 코드 한 자리 — 자리가 남은 글에서도 둘째 사람은 같은 코드로 못 앉는다 */
  const P7 = as(U.ga, `select public.gating_post_create('gwating', 3, false, 'any', null, '또 과팅', 0)`).out;
  const c7 = as(U.ga, `select public.gating_join_code_make(${P7})`).out;
  ok(/^\d*$/.test(as(U.gc, `select public.gating_join_code_use('${c7}')`).out), 'GC 가 링크로 3:3 글의 주선 팀에 앉는다(2/3)', c7);
  bad(as(U.gb, `select public.gating_join_code_use('${c7}')`), /cannot_join/, '🔴 (D21) 자리가 남아도 쓴 코드로는 둘째 사람이 못 앉는다(한 코드 한 자리 — 밖으로 퍼진 링크로 남이 팀을 채우지 못하게)');
  for (let i = 0; i < 20; i++) su(`insert into public.gating_join_codes (code, post_id, side, made_by) values ('seed${i}x${Date.now()}', ${P1}, 'host', '${U.ga}')`);
  bad(as(U.ga, `select public.gating_join_code_make(${P7})`), /rate:join_codes/, '부르기 링크는 하루 스무 개까지(rate:join_codes)');

  /* GT-13 피하기 */
  bad(as(U.gs, `select public.gating_profile_save(null, 23, null, '{}', null, 'all')`), /bad_avoid/, '(GT-13) 피하기는 없음 · 같은 학과 · 같은 학교 셋뿐');
  good(as(U.gs, `select public.gating_profile_save(null, 23, null, '{}', null, 'school')`), 'GS(서울대 여)가 「같은 학교 피하기」를 켠다');
  eq([as(U.gs, `select public.gating_me() ->> 'avoid'`).out, as(U.gs, `select (public.gating_me() ->> 'avoid_since') is not null`).out], ['school', 't'], '… 내 프로필에 피하기 · 켠 날');
  good(as(U.gs, `select public.gating_profile_save(null, 24, '소개', '{}', null)`), '… 옛 앱(피하기 인자 없이)이 저장해도');
  val(as(U.gs, `select public.gating_me() ->> 'avoid'`), 'school', '🔴 … 피하기는 그대로(인자를 안 주면 바꾸지 않는다)');
  const P3 = as(U.gc, `select public.gating_post_create('gwating', 2, false, 'any', null, '경영 과팅', 0)`).out;
  const P4 = as(U.gb, `select public.gating_post_create('gwating', 2, false, 'any', null, '경제 과팅', 0)`).out;
  const sees = (k, id) => as(U[k], `select count(*) from public.gating_posts_v where id = ${id}`).out;
  eq([sees('gs', P3), sees('gs', P4), sees('gp', P3), sees('gt', P3)], ['0', '0', '1', '1'],
    '🔴 (GT-13 · D22) 같은 학교를 피하면 같은 학교 사람의 글이 안 보인다(창 안에 풀어 쓴 조건) · 다른 학교 · 피하기를 안 켠 사람에게는 그대로');
  bad(as(U.gs, `select public.gating_apply(${P3}, 'guest')`), /not_ready/, '🔴 … 글 번호로 바로 신청해도 서버가 막는다');
  good(as(U.gt, `select public.gating_profile_save(null, 23, null, '{}', null, 'dept')`), 'GT(서울대 여 경제학부)가 「같은 학과 피하기」를 켠다');
  eq([sees('gt', P3), sees('gt', P4)], ['1', '0'], '🔴 (GT-13) 같은 학과 피하기 — 같은 학교 다른 학과(경영) 글은 보이고 같은 학과(경제) 글은 안 보인다');
  const P5 = as(U.gs, `select public.gating_post_create('gwating', 2, false, 'any', null, '피하는 사람의 글', 0)`).out;
  eq([sees('gc', P5), sees('gp', P5)], ['0', '1'], '🔴 … 피하는 사람의 글도 그 사람들에게 안 보인다(양쪽)');
  /* 앉은 자리 — 피하는 사람이 다른 학교 글에 앉으면 같은 학교 사람에게는 그 칸과 셈이 빠진다 */
  good(as(U.gc, `select public.gating_profile_save(null, 23, null, '{}', null, 'school')`), 'GC(서울대 남)도 「같은 학교 피하기」를 켠다');
  const P6id = as(U.gp, `select public.gating_post_create('gwating', 2, false, 'any', null, '부산 과팅', 0)`).out;
  ok(/^\d+$/.test(P6id), '(준비) GP(부산대 여)가 글을 연다', P6id);
  const scP6 = as(U.gc, `select public.gating_apply(${P6id}, 'guest')`).out;
  as(U.gp, `select public.gating_seat_answer(${scP6}, true)`);
  eq([as(U.gb, `select count(*) from public.gating_seats_v where post_id = ${P6id} and nickname = 'gcho'`).out, as(U.gb, `select guest_joined from public.gating_posts_v where id = ${P6id}`).out,
    as(U.gp, `select guest_joined from public.gating_posts_v where id = ${P6id}`).out],
    ['0', '0', '1'], '🔴 (GT-13) 피하는 사람이 앉은 칸은 같은 학교 사람에게 안 보이고 · 그 사람의 셈(자리 수)에서도 빠진다(칸 수 = 셈 · R7 원칙) · 상관없는 사람에게는 그대로');
  const sbP6 = as(U.gb, `select public.gating_apply(${P6id}, 'guest')`).out;
  as(U.gp, `select public.gating_seat_answer(${sbP6}, true)`);
  val(as(U.gb, `select count(*) from public.gating_seats_v where post_id = ${P6id} and nickname = 'gcho'`), 1, '… 같은 글에 함께 앉은 사람에게는 보인다(같은 팀 — 원래 아는 사이)');
  bad(as(U.gs, `select public.gating_avoid_pair('${U.gs}', '${U.gc}')`), /permission denied/, '🔴 (GT-13 · synthesis 9절 4) 피하기 도우미(계정 번호 둘)는 학생이 못 부른다');
  /* 🔴 (R10 검토) 부르기 링크 + 피하기 — 호스트 팀 자리는 늘 글쓴이와 같은 학교다. 글쓴이가 「같은 학교 피하기」면 창이 그 글을 같은 학교 친구에게서 숨겨
     링크를 열어도 「볼 수 없는 글」이었다(peek 는 글을 알려 주는데) → 처음 연 사람이 코드를 잡고, 잡은 사람에게는 그 글과 그 팀 자리가 보인다 */
  let prepJ = true;
  for (const [k, nick, avoid] of [['gh', 'ghav', 'school'], ['gi', 'gifr', 'none'], ['gj', 'gjfr', 'none']]) {
    prepJ = prepJ && mk(k, '서울대학교', nick, '경영학과') === null;
    prepJ = prepJ && svc(`select public.member_set_adult('${U[k]}', 'ci10-${k}', true)`).ok;
    prepJ = prepJ && as(U[k], `select public.gating_profile_save('남', 23, null, '{}', null, '${avoid}')`).ok;
  }
  ok(prepJ, '(준비) GH(서울대 남 · 같은 학교 피하기) · 친구 GI · GJ(서울대 남)', null);
  const PJ = as(U.gh, `select public.gating_post_create('gwating', 3, true, 'any', null, '피하는 사람이 친구를 부른다', 0)`).out;
  const cj = as(U.gh, `select public.gating_join_code_make(${PJ})`).out;
  ok(/^\d+$/.test(PJ) && /^[0-9a-f]{32}$/.test(cj), 'GH 가 3:3 글을 열고 부르기 링크를 만든다', [PJ, cj]);
  eq([sees('gi', PJ), as(U.gh, `select coalesce(public.gating_join_code_peek('${cj}')::text, '-')`).out, su(`select coalesce(peeked_by::text, '-') from public.gating_join_codes where code = '${cj}'`).out],
    ['0', '-', '-'], '(대조) 피하기라 같은 학교 친구 GI 에게 글이 안 보인다 · 만든 사람(이미 앉음)이 제 링크를 눌러 봐도 빈 답이고 코드를 잡지 않는다');
  val(as(U.gi, `select (public.gating_join_code_peek('${cj}') ->> 'post') || '/' || (public.gating_join_code_peek('${cj}') ->> 'side')`), `${PJ}/host`, 'GI 가 링크를 연다(peek — 두 번 열어도 같은 사람)');
  eq([sees('gi', PJ), as(U.gi, `select count(*) from public.gating_seats_v where post_id = ${PJ} and nickname = 'ghav'`).out, as(U.gi, `select host_joined from public.gating_posts_v where id = ${PJ}`).out, sees('gj', PJ)],
    ['1', '1', '1', '0'],
    '🔴 (R10 검토) 링크를 연(잡은) 친구에게는 피하기를 넘어 그 글과 그 팀의 앉은 자리(글쓴이 칸 · 셈 1)가 보인다 · 링크를 안 연 같은 학교 사람(GJ)에게는 그대로 안 보인다');
  eq([as(U.gj, `select coalesce(public.gating_join_code_peek('${cj}')::text, '-')`).out, sees('gj', PJ)], ['-', '0'], '🔴 (D21) 남이 먼저 연 코드는 다른 사람에게 빈 답 — 글도 보이지 않는다(한 코드 한 사람)');
  bad(as(U.gj, `select public.gating_join_code_use('${cj}')`), /cannot_join/, '🔴 (D21) 남이 잡은 코드로는 못 앉는다(cannot_join 하나)');
  ok(/^\d*$/.test(as(U.gi, `select public.gating_join_code_use('${cj}')`).out), '… 잡은 GI 는 그 코드로 같은 팀에 앉는다', null);
  val(as(U.gi, `select my_status || '/' || my_side from public.gating_posts_v where id = ${PJ}`), 'joined/host', '… GI 가 주선 팀에 앉았다');
  const cj2 = as(U.gh, `select public.gating_join_code_make(${PJ})`).out;
  as(U.gj, `select public.gating_join_code_peek('${cj2}')`);
  good(as(U.gj, `select public.social_forget_me()`), 'GJ(남이 만든 코드를 잡아 둔 사람)가 탈퇴한다');
  val(su(`select coalesce(peeked_by::text, '-') from public.gating_join_codes where code = '${cj2}'`), '-', '🔴 (R10 검토) 탈퇴하면 남의 코드를 잡아 둔 표시가 지워진다(코드는 만든 사람 몫이라 남는다)');
  /* 자동 매칭도 피하는 짝을 맺지 않는다 · 맺어진 때 */
  const qS = as(U.gs, `select public.gating_request_create(2, 'any', 'any')`).out;
  const qC = as(U.gc, `select public.gating_request_create(2, 'any', 'any')`).out;
  bad(svc(`select public.gating_commit_match(${qS}, ${qC})`), /avoided/, '🔴 (GT-13) 자동 매칭 확정도 피하는 짝을 거절한다(워커가 골라도)');
  const qP = as(U.gp, `select public.gating_request_create(2, 'any', 'any')`).out;
  const qA = as(U.ga, `select public.gating_request_create(2, 'any', 'any')`).out;
  ok(/^\d+$/.test(svc(`select public.gating_commit_match(${qP}, ${qA})`).out), '(대조) 피하지 않는 짝은 맺어진다', [qP, qA]);
  eq([as(U.gp, `select (matched_at is not null)::text from public.gating_requests_v where id = ${qP}`).out, as(U.ga, `select (matched_at is not null)::text from public.gating_requests_v where id = ${qA}`).out,
    as(U.gs, `select coalesce(matched_at::text, '-') from public.gating_requests_v where id = ${qS}`).out], ['true', 'true', '-'],
    '(GT-16) 맺어진 요청에 맺어진 때 — 기다리는 요청은 비어 있다');
  /* 탈퇴하면 만든 코드가 지워진다 — 남의 글(P6 · 지워지지 않는다)에 걸린 코드로 잰다(글째 지워지는 줄은 표의 연쇄가 지운다) */
  su(`insert into public.gating_join_codes (code, post_id, side, made_by) values ('forget${Date.now()}', ${P6id}, 'guest', '${U.gb}')`);
  good(as(U.gb, `select public.social_forget_me()`), 'GB 가 탈퇴한다');
  eq([su(`select count(*) from public.gating_join_codes where made_by = '${U.gb}'`).out, su(`select count(*) from public.gating_posts where id = ${P6id}`).out], ['0', '1'],
    '🔴 (GT-11) 탈퇴하면 그 사람이 만든 부르기 코드가 지워진다(코드가 걸린 남의 글은 그대로)');
}

/* ============================================================ */
console.log('\n[11] 지갑 P1 — 이번 주는 한국 주 · 다시 생기는 때 · 친구 초대 코드 · 환불 요청 (0014 · 재설계 R10 · W12·09·13 · D12·D13·D14)');
{
  /* W12 — 주 열쇠는 한국 시간(월요일 0시 = 일요일 UTC 15:00) */
  const wk = (at) => su(`select public.social_week_key('${at}')`).out;
  eq([wk('2026-12-27 14:59:59+00'), wk('2026-12-27 15:00:01+00')], ['2026-52', '2026-53'],
    '🔴 (W12 · D12) 주는 한국 월요일 0시에 바뀐다 — 일요일 23:59:59(KST)는 지난주 · 월요일 00:00:01(KST)은 새 주');
  bad(as(U.a, `select public.social_week_key(now())`), /permission denied/, '… 주 도우미는 서버만 부른다');
  val(su(`select coalesce(string_agg(p.proname, ',' order by p.proname), '') from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname in ('ticket_hold', 'ticket_settle', 'wallet_me') and p.prosrc not like '%social_week_key%'`), '',
    '🔴 (W12) 이번 주 무료를 세는 세 함수(맡기기 · 정산 · 지갑)가 모두 한국 주 열쇠를 쓴다(하나라도 DB 시간대면 「월요일 0시에 다시」가 틀린다)');
  ok(mk('w1', '부산대학교', 'wone', '사학과') === null && mk('w2', '부산대학교', 'wtwo', '사학과') === null
    && mk('w3', '부산대학교', 'wthree', '사학과') === null && mk('w4', '부산대학교', 'wfour', '사학과') === null, '(준비) W1~W4 확인', null);
  eq([as(U.w1, `select to_char((public.wallet_me() ->> 'week_resets_at')::timestamptz at time zone 'Asia/Seoul', 'ID HH24:MI:SS')`).out,
    as(U.w1, `select ((public.wallet_me() ->> 'week_resets_at')::timestamptz - now() between interval '0' and interval '7 days')::text`).out], ['1 00:00:00', 'true'],
    '🔴 (W12) 지갑에 「다시 생기는 때」 = 다음 한국 월요일 0시');
  const tpW = as(U.w4, `select public.team_post_create(null, null, '값 있는 팀', '본문', '{기획}', 2, false, 7, 2, null, null, null)`).out;
  as(U.w1, `select public.team_apply(${tpW}, null, null)`);
  val(su(`select free_week = to_char(now() at time zone 'Asia/Seoul', 'IYYY-IW') from public.ticket_holds where user_id = '${U.w1}' and kind = 'team_apply'`), 't',
    '… 무료로 맡긴 값의 주 열쇠가 한국 주다');
  /* W09 — 초대 코드 */
  const code1 = as(U.w1, `select public.invite_code_me()`).out;
  eq([/^[A-HJ-NP-Z2-9]{6}$/.test(code1), as(U.w1, `select public.invite_code_me()`).out === code1, as(U.w2, `select public.invite_code_me()`).out !== code1], [true, true, true],
    '🔴 (W09) 내 초대 코드 — 6자(0·O·1·I 없음) · 부를 때마다 같은 코드 · 사람마다 다르다');
  const w1Before = tok(U.w1);
  val(as(U.w2, `select public.invite_use_code('ZZZZZZ')`), 'not_found', '없는 코드는 not_found — 오류가 아니라 값(0015 — 오류면 시도 줄까지 되돌려진다)');
  bad(as(U.w1, `select public.invite_use_code('${code1}')`), /own_target/, '자기 코드는 못 쓴다');
  good(as(U.w2, `select public.invite_use_code(' ${code1.toLowerCase()} ')`), 'W2 가 W1 의 코드를 넣는다(소문자 · 빈칸도 된다)');
  eq(tok(U.w1) - w1Before, 10, '🔴 (W09 · D13) 초대한 사람(W1)에게 토큰 10');
  bad(as(U.w2, `select public.invite_use_code('${code1}')`), /invite_used/, '… 한 사람 한 번');
  su(`update public.members set verified_at = now() - interval '15 days' where user_id = '${U.w3}'`);
  bad(as(U.w3, `select public.invite_use_code('${code1}')`), /invite_late/, '학교 확인 14일이 지나면 못 쓴다');
  su(`update public.members set verified_at = now() where user_id = '${U.w3}'`);
  for (let i = 0; i < 9; i++) {   // W2 + 아홉 = 열 번 — W3 이 열한 번째(경계)
    const x = su(`insert into auth.users (email) values ('inv${i}@t.test') returning id`).out;
    su(`insert into public.member_invites (invitee, inviter) values ('${x}', '${U.w1}')`);
  }
  const w1Mid = tok(U.w1);
  good(as(U.w3, `select public.invite_use_code('${code1}')`), 'W3 도 코드를 넣는다');
  eq(tok(U.w1), w1Mid, '🔴 (W09) 한 사람이 30일에 받는 초대 적립은 열 번까지 — 열한 번째는 줄만 남고 토큰은 안 들어온다');
  bad(as(U.w2, `update public.members set invite_code = 'AAAAAA'`), /permission denied/, '학생이 초대 코드를 스스로 못 고친다');
  /* W13 — 환불 요청(🔴 결제는 꺼진 채 — 주문은 운영자 눈으로 만들고 결제 함수·결제사는 부르지 않는다) */
  const order = (id, k, st, tokens) => {
    su(`insert into public.token_orders (id, user_id, pack, tokens, amount_krw, status, paid_at) values ('${id}', '${U[k]}', 'pack_s', ${tokens}, 3000, '${st}', now())`);
    if (st === 'paid') svc(`select public.wallet_add('${U[k]}', ${tokens}, 0, 'buy', '${id}', 'buy:${id}')`);
  };
  order('ord_r10a', 'w3', 'paid', 30);
  order('ord_r10b', 'w3', 'ready', 30);
  bad(as(U.w4, `select public.order_refund_request('ord_r10a')`), /not_found/, '🔴 (W13) 남의 주문은 환불 요청을 못 한다');
  bad(as(U.w3, `select public.order_refund_request('ord_r10b')`), /not_paid/, '… 결제되지 않은 주문은 not_paid');
  const money0 = purse(['w3']), led0 = su(`select count(*) from public.token_ledger where user_id = '${U.w3}'`).out;
  val(as(U.w3, `select public.order_refund_request('ord_r10a')`), 'requested', 'W3 가 산 토큰 그대로인 주문의 환불을 요청한다');
  eq([as(U.w3, `select (refund_requested_at is not null)::text || '/' || status from public.token_orders where id = 'ord_r10a'`).out, purse(['w3']),
    su(`select count(*) from public.token_ledger where user_id = '${U.w3}'`).out], ['true/paid', money0, led0],
    '🔴 (W13) 요청은 때만 적는다 — 토큰·장부는 그대로(돌려주기는 운영자가 확인한 뒤 서버 order_refund)');
  val(as(U.w3, `select public.order_refund_request('ord_r10a')`), 'already', '… 두 번 요청하면 already');
  bad(as(U.w3, `update public.token_orders set refund_requested_at = now() where id = 'ord_r10a'`), /permission denied/, '🔴 학생이 요청 때를 직접 못 쓴다');
  order('ord_r10c', 'w3', 'paid', 30);
  su(`update public.wallets set paid = paid - 40 where user_id = '${U.w3}'`);
  bad(as(U.w3, `select public.order_refund_request('ord_r10c')`), /used/, '🔴 (W13) 산 토큰이 줄어든 주문은 거절(used — 산 토큰 그대로일 때만)');
  su(`update public.wallets set paid = paid + 40 where user_id = '${U.w3}'`);
  order('ord_r10d', 'w3', 'paid', 30);
  order('ord_r10e', 'w3', 'paid', 30);
  val(as(U.w3, `select public.order_refund_request('ord_r10c')`), 'requested', '둘째 요청');
  val(as(U.w3, `select public.order_refund_request('ord_r10d')`), 'requested', '셋째 요청');
  bad(as(U.w3, `select public.order_refund_request('ord_r10e')`), /rate:refunds/, '🔴 (W13) 환불 요청은 한 시간에 세 번까지');
  /* 🔴 (R10 검토) 이미 요청한(아직 안 돌려준) 다른 주문의 토큰은 빼고 잰다 — 산 토큰 80개로 55개짜리 둘을 모두 요청할 수 있었다(합 110) */
  ok(mk('w5', '부산대학교', 'wfive', '사학과') === null, '(준비) W5 확인', null);
  order('ord_r10f', 'w5', 'paid', 55);
  order('ord_r10g', 'w5', 'paid', 55);
  su(`update public.wallets set paid = paid - 30 where user_id = '${U.w5}'`);
  val(as(U.w5, `select public.order_refund_request('ord_r10f')`), 'requested', 'W5(산 토큰 80 · 55개짜리 주문 둘)가 하나를 환불 요청한다');
  bad(as(U.w5, `select public.order_refund_request('ord_r10g')`), /used/, '🔴 (R10 검토) 둘째 주문은 80 − 55 = 25 < 55 라 used(요청한 몫을 빼고 잰다 — 요청 합이 남은 산 토큰을 넘지 않는다)');
}

/* ============================================================ */
console.log('\n[12] 남은 서버 몫 — 영입 제안의 역할 · 틀린 코드 상한 · 환불 요청 정리 · 이번 달 셈 (0015 · 2026-12-27)');
{
  let prep = true;
  for (const [k, nick] of [['za', 'zlead'], ['zb', 'zdev'], ['zc', 'ztwo'], ['zd', 'zbuy']]) prep = prep && mk(k, '부산대학교', nick, '사학과') === null;
  ok(prep, '(준비) ZA~ZD 확인', null);
  for (const k of ['zb', 'zc']) as(U[k], `select public.team_card_save('{개발}', null, null, true, 0, null)`);
  const card = (k) => su(`select id from public.team_cards where user_id = '${U[k]}'`).out;
  const tz = as(U.za, `select public.team_post_create(null, null, '역할 자리 팀', '본문', '{디자인,개발}', 2, false, 7, 0, '{1,1}', null, null)`).out;
  ok(/^\d+$/.test(tz), 'ZA 가 디자인 1 · 개발 1 자리 글을 올린다', tz);
  val(su(`select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'team_scout'`), 1, '🔴 옛 3인자 영입 함수가 남지 않는다(남으면 역할 없이 보내는 길)');
  bad(as(U.za, `select public.team_scout(${tz}, ${card('zb')}, null)`), /bad_role/, '🔴 역할 자리를 둔 글은 역할 없이 영입 제안을 못 보낸다');
  bad(as(U.za, `select public.team_scout(${tz}, ${card('zb')}, null, '영상')`), /bad_role/, '… 그 글이 찾지 않는 역할도');
  const o1 = as(U.za, `select public.team_scout(${tz}, ${card('zb')}, null, '개발')`).out;
  const o2 = as(U.za, `select public.team_scout(${tz}, ${card('zc')}, null, '개발')`).out;
  val(as(U.zb, `select role from public.team_offers_v where id = ${Number(o1) || 0}`), '개발', '받은 사람 창에 맡을 역할이 보인다');
  ok(/^\d+$/.test(as(U.zb, `select public.team_offer_answer(${Number(o1) || 0}, true)`).out), 'ZB 가 받는다', null);
  val(su(`select string_agg(role || joined, ',' order by role) from public.team_post_roles where post_id = ${tz}`), '개발1,디자인0', '🔴 받으면 그 역할 자리가 찬다(전에는 총원만 찼다)');
  bad(as(U.zc, `select public.team_offer_answer(${Number(o2) || 0}, true)`), /role_full/, '… 같은 역할의 둘째 제안은 role_full');
  as(U.zc, `select public.team_offer_answer(${Number(o2) || 0}, false)`);
  bad(as(U.za, `select public.team_scout(${tz}, ${card('zc')}, null, '개발')`), /role_full/, '… 다 찬 역할로는 제안도 못 보낸다');

  /* 틀린 코드 상한 */
  const codeB = as(U.zb, `select public.invite_code_me()`).out;
  const tries = [];
  for (let i = 0; i < 10; i++) tries.push(as(U.za, `select public.invite_use_code('ZZZZZZ')`).out);
  eq([...new Set(tries)], ['not_found'], '없는 초대 코드를 열 번 넣는다');
  bad(as(U.za, `select public.invite_use_code('${codeB}')`), /rate:codes/, '🔴 열 번 틀리면 맞는 코드도 막힌다(코드가 있는지 보기 전에 멈춘다)');
  val(as(U.zc, `select public.invite_use_code('${codeB}')`), 'ok', '(대조) 다른 사람은 그대로 넣는다');
  su(`update public.social_code_tries set created_at = now() - interval '25 hours' where user_id = '${U.za}'`);
  val(as(U.za, `select public.invite_use_code('ZZZZZZ')`), 'not_found', '하루가 지나면 풀린다');
  val(su(`select count(*) from public.social_code_tries where user_id = '${U.za}'`), 1, '… 하루 지난 줄은 지워진다');
  bad(as(U.za, `select count(*) from public.social_code_tries`), /permission denied/, '🔴 시도 장부는 학생이 못 읽는다');
  bad(as(U.za, `select public.social_code_miss('${U.zb}', 'invite')`), /permission denied/, '🔴 남의 시도를 늘려 막는 길이 없다');
  const seen = [];
  for (let i = 0; i < 30; i++) seen.push(as(U.gp, `select coalesce(public.gating_join_code_peek('nope')::text, '-')`).out);
  eq([...new Set(seen)], ['-'], '틀린 부르기 링크 서른 번은 빈 답');
  bad(as(U.gp, `select public.gating_join_code_peek('nope')`), /rate:codes/, '🔴 서른한 번째는 rate:codes');
  bad(as(U.gp, `select public.gating_join_code_use('nope')`), /rate:codes/, '… 바로 앉는 길도 같이 막힌다');

  /* 환불 요청 뒤 써 버린 주문 */
  su(`insert into public.token_orders (id, user_id, pack, tokens, amount_krw, status, paid_at) values ('ord_z1', '${U.zd}', 'pack_s', 30, 3000, 'paid', now())`);
  svc(`select public.wallet_add('${U.zd}', 30, 0, 'buy', 'ord_z1', 'buy:ord_z1')`);
  val(as(U.zd, `select public.order_refund_request('ord_z1')`), 'requested', 'ZD 가 환불을 요청한다');
  su(`update public.wallets set paid = paid - 5 where user_id = '${U.zd}'`);
  val(svc(`select public.order_refund('ord_z1')`), 'used', '그 뒤 토큰을 썼으면 운영자가 눌러도 used');
  val(su(`select status || '/' || coalesce(refund_requested_at::text, '-') from public.token_orders where id = 'ord_z1'`), 'paid/-', '🔴 요청 표시가 지워진다(운영자 목록에 영영 남지 않게)');
  su(`update public.wallets set paid = paid + 5 where user_id = '${U.zd}'`);
  val(as(U.zd, `select public.order_refund_request('ord_z1')`), 'requested', '… 토큰이 다시 모이면 또 요청할 수 있다');
  val(svc(`select public.order_refund('ord_z1')`), 'refunded', '… 그대로 있으면 환불된다');

  /* 이번 달 셈 */
  const mon = (k) => as(U[k], `select (public.wallet_me() -> 'month' ->> 'got') || '/' || (public.wallet_me() -> 'month' ->> 'spent')`).out;
  const x = mk('ze', '부산대학교', 'zmonth', '사학과');
  ok(x === null, '(준비) ZE 확인', x);
  su(`delete from public.token_ledger where user_id = '${U.ze}'`);
  const led = (n, idem, at) => su(`insert into public.token_ledger (user_id, d_free, reason, idem, created_at) values ('${U.ze}', ${n}, 'test', '${idem}', ${at})`);
  const m0 = `(date_trunc('month', now() at time zone 'Asia/Seoul') at time zone 'Asia/Seoul')`;
  led(7, 'zt:1', 'now()'); led(-4, 'hold:990001', 'now()'); led(4, 'release:990001', 'now()'); led(-3, 'hold:990002', 'now()');
  led(-2, 'hold:990003', `${m0} - interval '1 second'`); led(2, 'release:990003', 'now()'); led(50, 'zt:2', `${m0} - interval '1 second'`); led(1, 'zt:3', m0);
  eq(mon('ze'), '10/3', '🔴 이번 달(한국 달) 받음 7+1+2 · 씀 3 — 이번 달 안의 맡김·돌려받음 짝은 빼고 · 지난달 줄은 안 센다 · 1일 0시 줄은 센다');
  eq(as(U.ze, `select (public.wallet_me() -> 'month' ->> 'm')::int = extract(month from now() at time zone 'Asia/Seoul')`).out, 't', '… 달 숫자도 한국 달');
  good(as(U.za, `select public.social_forget_me()`), 'ZA 가 탈퇴한다');
  val(su(`select count(*) from public.social_code_tries where user_id = '${U.za}'`), 0, '🔴 탈퇴하면 시도 장부도 지워진다');
}

console.log(fail ? `\n❌ 실패 ${fail}건 (전체 ${count}항목)\n` : `\n✅ 커뮤니티 서버 표 검증 전부 통과 (${count}항목)\n`);
done(fail ? 1 : 0);
