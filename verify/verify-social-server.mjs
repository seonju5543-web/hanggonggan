/* 커뮤니티 서버(server/social) 검증 — Cloudflare 에 올리기 전에 로컬에서 확인한다 (2026-11-28).
   ① 짝 고르기(pairRequests) — 남↔여 · 다른 과 · 인원 차 1 · 범위 양방향 · 차단·재매칭 제외 · 결정적 (옛 과팅 서버 검사를 옮겼다)
   ② 학교 이메일 판정 — ac.kr 은 전부 · 표에 있는 도메인만 학교 이름 · 없으면 지어내지 않는다 · 도메인 표 자체
   ③ 문지기 — Origin · 로그인 토큰 · /health 는 참/거짓만
   ④ 학교 메일 인증 — 번호·메일 주소는 해시로만 남는다(표에도 로그에도 원문이 없다) · 속도 제한 · 틀린 횟수 · 잠김 · 만료 · email_taken
   ⑤ 본인확인 — 미성년이면 아무것도 안 적는다 · 성인이면 CI 가 아니라 해시만 DB 로 · 응답·로그에 개인정보 없음
   ⑥ 결제 — PAID 만 · 주문이 다르면 거절 · 요청이 준 금액은 안 쓴다 · DB 함수 답을 그대로 · 서명 틀린 웹훅은 아무것도 안 바꾼다
   ⑦ 운영자 — 열쇠 없으면 401 · 심사 줄 꼴 · 경로 빠져나가기 거절 · 🔴 심사가 끝난 사진은 지운다 · 환불은 'refunded' 일 때만 취소
   ⑧ 예약 — 만료 정리 · 매칭은 DROP_CRON 에만 · wrangler.toml 의 cron 글자와 같다
   ⑨ 열쇠가 제 주인에게만 간다 — 만능 열쇠는 Supabase 로만 · 포트원 열쇠는 포트원으로만 · 메일 열쇠는 Resend 로만
   전부 가짜(fetch 를 바꿔 끼운다)로 돈다 — 인터넷 불필요.
   실행: node verify/verify-social-server.mjs   (실패 시 exit 1) */
import fs from 'node:fs';
import path from 'node:path';
import { createHash, createHmac, randomBytes } from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { workerImportProblems } from './health-gates/servers.mjs';   // 푸시·접수 서버와 같은 잣대(Workers 에서 못 싣는 모듈)

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
/* 🔴 동적 import 에는 file:// 주소를 넘긴다 (verify-push-server.mjs 의 교훈 — 윈도우에서 죽는다) */
const W = await import(pathToFileURL(path.join(ROOT, 'server/social/worker.js')).href);
const AA = await import(pathToFileURL(path.join(ROOT, 'server/shared/app-address.mjs')).href);
const worker = W.default;
const readRepo = (f) => { try { return fs.readFileSync(path.join(ROOT, f), 'utf8'); } catch { return null; } };

/* 워커가 찍는 로그는 화면에 내지 않고 모아 둔다 — 끝에서 '번호·메일·개인정보가 로그에 없다'를 잰다 */
const say = console.log.bind(console);
const logs = [];
for (const k of ['log', 'error', 'warn', 'info']) console[k] = (...a) => { logs.push(a.map(String).join(' ')); };

let fail = 0;
const ok = (cond, label, extra) => {
  say((cond ? '  ✓ ' : '  ✗ ') + label + (cond || extra === undefined ? '' : ' → ' + JSON.stringify(extra)));
  if (!cond) fail++;
};
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const sha = (s) => createHash('sha256').update(s).digest('hex');

/* ───────── ① 짝 고르기 ───────── */
say('■ 짝 고르기 (pairRequests)');
{
  const r = (id, o) => Object.assign({ id, user_id: 'u' + id, school: '경희대학교', dept: '국문', gender: '남',
    headcount: 3, want_school: 'any', created_at: `2026-09-21T00:00:${String(id).padStart(2, '0')}Z`, status: 'waiting' }, o);
  const pair = (rs, blocks, recent, max) => W.pairRequests(rs, blocks || [], recent || [], max);

  ok(same(pair([r(1), r(2, { gender: '여', dept: '영문' })]), [[1, 2]]), '남·여 · 다른 과 → 짝');
  ok(pair([r(1), r(2, { dept: '영문' })]).length === 0, '같은 성별은 짝이 아니다');
  ok(pair([r(1), r(2, { gender: '여' })]).length === 0, '같은 학교 같은 과는 짝이 아니다');
  ok(pair([r(1), r(2, { gender: '여', school: '한국외국어대학교' })]).length === 1, '학교가 다르면 같은 과 이름이어도 짝');
  ok(pair([r(1), r(2, { gender: '여', dept: '영문', headcount: 5 })]).length === 0, '인원 차 2 는 짝이 아니다');
  ok(pair([r(1), r(2, { gender: '여', dept: '영문', headcount: 4 })]).length === 1, '인원 차 1 은 된다');
  ok(pair([r(1, { want_school: 'same' }), r(2, { gender: '여', school: '한국외국어대학교' })]).length === 0,
    "'같은 학교만' 이면 다른 학교와는 안 맺는다 (내 쪽)");
  ok(pair([r(1), r(2, { gender: '여', school: '한국외국어대학교', want_school: 'same' })]).length === 0,
    "'같은 학교만' 은 상대 쪽 조건도 본다");
  ok(pair([r(1), r(2, { gender: '여', dept: '영문' })], [{ blocker: 'u2', blocked: 'u1' }]).length === 0, '차단한 사이는 안 맺는다');
  ok(pair([r(1), r(2, { gender: '여', dept: '영문' })], [], [{ user_a: 'u2', user_b: 'u1' }]).length === 0, '최근 짝이었던 둘은 다시 안 맺는다');
  ok(pair([r(1, { status: 'cancelled' }), r(2, { gender: '여', dept: '영문' })]).length === 0, '취소된 요청은 뺀다');
  ok(pair([r(1), r(2, { gender: '여', dept: '영문', user_id: 'u1' })]).length === 0, '같은 사람의 요청 둘은 안 맺는다');
  ok(pair([r(1, { gender: null }), r(2, { gender: '여', dept: '영문' })]).length === 0, '성별을 안 적은 요청은 안 맺는다');
  /* 🔴 피하기(0014 · 재설계 R10 · GT-13 · D22) — 같은 학교이고 둘 중 하나가 「같은 학교 피하기」면 맺지 않는다 */
  const av = (rs, avoids) => W.pairRequests(rs, [], [], undefined, avoids);
  ok(av([r(1), r(2, { gender: '여', dept: '영문' })], [{ user_id: 'u1', avoid: 'school' }]).length === 0, '🔴 같은 학교 피하기를 켠 사람은 같은 학교 사람과 안 맺는다');
  ok(av([r(1), r(2, { gender: '여', dept: '영문' })], [{ user_id: 'u2', avoid: 'school' }]).length === 0, '… 상대가 켰어도 안 맺는다(양쪽)');
  ok(av([r(1), r(2, { gender: '여', dept: '영문', school: '한국외국어대학교' })], [{ user_id: 'u1', avoid: 'school' }]).length === 1, '… 다른 학교와는 맺는다');
  ok(av([r(1), r(2, { gender: '여', dept: '영문' })], [{ user_id: 'u1', avoid: 'dept' }]).length === 1, '같은 학과 피하기 — 같은 학교 다른 과와는 맺는다');

  /* 점수 — 인원 같음 +2 · 같은 학교 +1 · 같은 시간대 +1. 먼저 온 요청이 가장 좋은 짝을 고른다 */
  const three = pair([r(1), r(2, { gender: '여', dept: '영문', headcount: 4 }), r(3, { gender: '여', dept: '영문', headcount: 3 })]);
  ok(same(three, [[1, 3]]), '인원이 같은 쪽을 고른다', three);
  const sch = pair([r(1), r(2, { gender: '여', dept: '영문', school: '한국외국어대학교' }), r(3, { gender: '여', dept: '영문' })]);
  ok(same(sch, [[1, 3]]), '점수가 같으면 같은 학교를 고른다', sch);
  const when = pair([r(1, { when_pref: 'weekend_eve' }), r(2, { gender: '여', dept: '영문', when_pref: 'weekday_eve' }), r(3, { gender: '여', dept: '사학', when_pref: 'weekend_eve' })]);
  ok(same(when, [[1, 3]]), '희망 시간대가 같은 쪽을 고른다 (2026-09-21)', when);
  const anyWhen = pair([r(1, { when_pref: 'any' }), r(2, { gender: '여', dept: '영문', when_pref: 'any' }), r(3, { gender: '여', dept: '사학', school: '한국외국어대학교' })]);
  ok(same(anyWhen, [[1, 2]]), "'협의' 끼리는 시간대 점수가 없다 (같은 학교 +1 이 이긴다)", anyWhen);

  /* 결정적 — 순서를 섞어 넣어도 같은 답 */
  const a = pair([r(1), r(2, { gender: '여', dept: '영문' }), r(3, { gender: '여', dept: '사학' }), r(4, { dept: '철학' })]);
  const b = pair([r(4, { dept: '철학' }), r(3, { gender: '여', dept: '사학' }), r(2, { gender: '여', dept: '영문' }), r(1)]);
  ok(same(a, b), '입력 순서와 무관하게 같은 짝 (created_at 순)', [a, b]);
  ok(a.length === 2, '넷이면 두 쌍', a);
  ok(new Set(a.flat()).size === 4, '한 요청이 두 쌍에 들어가지 않는다');
  /* 상한 — 앞에서부터 고른 것과 같아야 한다(상한 때문에 다른 짝이 되면 안 된다) */
  ok(same(pair([r(1), r(2, { gender: '여', dept: '영문' }), r(3, { gender: '여', dept: '사학' }), r(4, { dept: '철학' })], [], [], 1), [a[0]]),
    '상한(max)을 주면 그만큼만 — 끝까지 고른 것의 앞부분과 같다');
}

/* ───────── ② 학교 이메일 판정 · 도메인 표 ───────── */
say('\n■ 학교 이메일 판정 (parseSchoolEmail)');
{
  const map = { domains: { 'khu.ac.kr': '경희대학교', 'skku.edu': '성균관대학교' } };
  const p = (e) => W.parseSchoolEmail(e, map);
  ok(p('a@khu.ac.kr').ok && p('a@khu.ac.kr').school === '경희대학교', '표에 있는 도메인 → 학교 이름');
  ok(p('a@mail.khu.ac.kr').school === '경희대학교' && p('a@mail.khu.ac.kr').domain === 'khu.ac.kr', '하위 도메인도 그 학교');
  const unknown = p('a@abc.ac.kr');
  ok(unknown.ok === true && unknown.school === null && unknown.domain === 'abc.ac.kr',
    '🔴 표에 없는 ac.kr → 인증은 되고 학교 이름은 null (지어내지 않는다)', unknown);
  ok(p('a@stu.abc.ac.kr').domain === 'abc.ac.kr', '  표에 없는 학교의 메일 하위 도메인은 뿌리 도메인으로 모은다(같은 학교가 둘로 갈리지 않게)', p('a@stu.abc.ac.kr'));
  ok(p('a@skku.edu').ok && p('a@skku.edu').school === '성균관대학교', '표에 적힌 .edu 는 받는다');
  ok(p('a@g.skku.edu').school === '성균관대학교', '  g.skku.edu 도 skku.edu 의 학교다');
  ok(p('a@mit.edu').ok === false && p('a@mit.edu').reason === 'not_school', '표에 없는 .edu 는 학교로 보지 않는다');
  ok(p('a@gmail.com').ok === false, 'gmail 은 학교가 아니다');
  ok(p('a@ac.kr').ok === false, "'ac.kr' 자체는 학교가 아니다");
  ok(p('a@fake-ac.kr').ok === false, "'-ac.kr' 로 끝나는 가짜 도메인은 안 된다");
  ok(p('a@notkhu.ac.kr').school === null, '  이름이 khu.ac.kr 로 끝나기만 하는 다른 도메인은 그 학교가 아니다');
  ok(p('notanemail').ok === false && p('notanemail').reason === 'bad_email', '이메일 꼴이 아니면 안 된다');
  ok(p('A@KHU.AC.KR').school === '경희대학교' && p(' A@KHU.AC.KR ').email === 'a@khu.ac.kr', '대문자·앞뒤 빈칸도 같은 학교 · 주소는 소문자로');
  ok(W.mailboxOf('Stu+event@khu.ac.kr') === 'stu@khu.ac.kr' && W.mailboxOf('stu@khu.ac.kr') === 'stu@khu.ac.kr',
    '같은 편지함(+꼬리표)은 같은 주소로 본다 — 한 편지함으로 계정 여럿 인증 막기');

  /* 실제 표 — 지어낸 이름이 섞이지 않았는가 */
  const table = JSON.parse(readRepo('data/school-domains.json'));
  const univ = (readRepo('data.js').match(/const UNIVERSITIES = \[([\s\S]*?)\n\];/) || [])[1] || '';
  const names = new Set([...univ.matchAll(/'([^']+)'/g)].map((m) => m[1]));
  const strangers = Object.entries(table.domains).filter(([, n]) => !names.has(n));
  ok(names.size > 100 && strangers.length === 0, '🔴 도메인 표의 학교 이름은 전부 앱의 학교 목록(data.js UNIVERSITIES) 표기 그대로다', strangers);
  const badKeys = Object.keys(table.domains).filter((d) => !/^[a-z0-9-]+\.(ac\.kr|edu)$/.test(d));
  ok(badKeys.length === 0, '  도메인은 뿌리 도메인(○○.ac.kr · ○○.edu) 꼴 · 소문자', badKeys);
  ok(table.domains['khu.ac.kr'] === '경희대학교' && table.domains['skku.edu'] === '성균관대학교' && Object.keys(table.domains).length >= 27,
    '  옛 과팅 서버의 표(27개)를 옮겨 왔다', Object.keys(table.domains).length);
  ok(/지어내지 않고/.test(table.note || ''), '  표의 머리말(지어내지 않는다)을 지키고 있다');
  ok(W.parseSchoolEmail('a@g.skku.edu', table).school === '성균관대학교', '  실제 표로도 g.skku.edu → 성균관대학교');
}

/* ───────── 가짜 세상 — Supabase · Resend · 포트원 ───────── */
const SB = 'https://sb.test';
const U1 = '11111111-1111-4111-8111-111111111111';
const U2 = '22222222-2222-4222-8222-222222222222';
const U3 = '33333333-3333-4333-8333-333333333333';
const TOKENS = { 'tok-1': U1, 'tok-2': U2, 'tok-3': U3 };
const HOOK_KEY = randomBytes(24);
const env = {
  SUPABASE_URL: SB, SUPABASE_SERVICE_KEY: 'SERVICE-SECRET-KEY', HASH_PEPPER: 'PEPPER-SECRET-VALUE', ADMIN_KEY: 'ADMIN-SECRET-KEY-0123456789',
  RESEND_API_KEY: 'RESEND-SECRET-KEY', MAIL_FROM: '한대장 <noreply@mail.test>',
  PORTONE_API_SECRET: 'PORTONE-SECRET-KEY', PORTONE_WEBHOOK_SECRET: 'whsec_' + HOOK_KEY.toString('base64'), BEST_MIN_LIKES: '10',
};

const calls = [];                       // 워커가 밖으로 보낸 요청 전부
const db = {};                          // 가짜 표
const TABLES = ['school_verifications', 'members', 'token_orders', 'member_blocks', 'gating_requests', 'gating_matches', 'verify_docs',
  'earn_claims', 'cm_boards', 'member_reports', 'gating_profiles', 'cm_posts', 'cm_comments', 'team_posts', 'gating_posts', 'room_messages'];
for (const t of TABLES) db[t] = [];
const files = new Map();                // 가짜 Storage — 경로 → { type, body }
const rpcCalls = [];                    // { fn, args }
const world = { mailFails: false, storageDeleteFails: false, portoneDown: false, rpcDown: null, beforePatch: null, usedOrders: new Set() };
const idvs = new Map();                 // 포트원 본인확인
const pays = new Map();                 // 포트원 결제
const cancels = [];
let nextId = 1000;

const J = (obj, status = 200) => new Response(JSON.stringify(obj), { status, headers: { 'content-type': 'application/json' } });
const raise = (message) => { const e = new Error(message); e.pg = true; throw e; };

/* 아주 작은 PostgREST — 워커가 쓰는 걸러내기만. 🔴 모르는 연산자는 **던진다**(조용히 전부 돌려주면 검사가 무력해진다) */
function pgTest(row, col, expr) {
  let e = expr; let neg = false;
  if (e.startsWith('not.')) { neg = true; e = e.slice(4); }
  const i = e.indexOf('.'); const op = e.slice(0, i); const val = e.slice(i + 1);
  const v = row[col];
  let r;
  if (op === 'eq') r = String(v) === val;
  else if (op === 'gte') r = v != null && String(v) >= val;
  else if (op === 'is' && val === 'null') r = v == null;
  else if (op === 'in') r = val.slice(1, -1).split(',').includes(String(v));
  else throw new Error('가짜 PostgREST 가 모르는 연산자: ' + col + '=' + expr);
  return neg ? !r : r;
}
function pgPick(table, params) {
  let out = db[table].slice();
  for (const [k, val] of params) {
    if (['select', 'order', 'limit', 'offset'].includes(k)) continue;
    if (k === 'or') {
      const conds = val.slice(1, -1).split(',');
      out = out.filter((row) => conds.some((c) => { const i = c.indexOf('.'); return pgTest(row, c.slice(0, i), c.slice(i + 1)); }));
    } else out = out.filter((row) => pgTest(row, k, val));
  }
  return out;
}
function pgRead(table, params) {
  let out = pgPick(table, params);
  const order = params.get('order');
  if (order) {
    const [col, dir] = order.split('.');
    out.sort((a, b) => (a[col] < b[col] ? -1 : a[col] > b[col] ? 1 : 0) * (dir === 'desc' ? -1 : 1));
  }
  const offset = Number(params.get('offset') || 0);
  const limit = Math.min(Number(params.get('limit') || 1000), 1000);     // Supabase 는 1,000행에서 조용히 자른다
  out = out.slice(offset, offset + limit);
  const cols = (params.get('select') || '*').split(',');
  return cols[0] === '*' ? out : out.map((row) => Object.fromEntries(cols.map((c) => [c, row[c] === undefined ? null : row[c]])));
}

/* DB 함수 흉내 — supabase/migrations/0009~0013 의 그 함수들과 같은 답을 낸다(필요한 만큼만) */
const RPC = {
  member_verify_mail(a) {
    if (db.members.some((m) => m.school_email_hash === a.p_email_hash && m.user_id !== a.p_uid)) raise('email_taken');
    let m = db.members.find((x) => x.user_id === a.p_uid);
    if (!m) { m = { user_id: a.p_uid, nickname: null }; db.members.push(m); }
    Object.assign(m, { school: a.p_school || a.p_domain, verified_via: 'mail', verified_domain: a.p_domain, school_email_hash: a.p_email_hash });
  },
  member_set_adult(a) {
    const m = db.members.find((x) => x.user_id === a.p_uid);
    if (!m) raise('not_verified');
    if (!a.p_adult) return 'minor';
    if (db.members.some((x) => x.idv_hash === a.p_idv_hash && x.user_id !== a.p_uid)) raise('idv_taken');
    Object.assign(m, { adult_at: 'now', idv_hash: a.p_idv_hash });
    return 'adult';
  },
  order_paid(a) {
    const o = db.token_orders.find((x) => x.id === a.p_order);
    if (!o) raise('not_found');
    if (o.status === 'paid') return 'already';
    if (o.status !== 'ready') raise('bad_status');
    if (a.p_amount !== o.amount_krw) { o.status = 'failed'; return 'amount_mismatch'; }
    Object.assign(o, { status: 'paid', payment_id: a.p_payment });
    return 'paid';
  },
  order_refund(a) {
    const o = db.token_orders.find((x) => x.id === a.p_order);
    if (!o) raise('not_found');
    if (o.status !== 'paid') return 'not_paid';
    if (world.usedOrders.has(o.id)) return 'used';
    o.status = 'refunded';
    return 'refunded';
  },
  verify_doc_review(a) { return reviewFile('verify_docs', a); },
  claim_review(a) { return reviewFile('earn_claims', a); },
  board_review(a) {
    const b = db.cm_boards.find((x) => x.id === a.p_id && x.status === 'pending');
    if (!b) raise('not_found');
    b.status = a.p_ok ? 'open' : 'rejected';
  },
  mod_resolve(a) {
    if (!['none', 'hide', 'suspend7', 'suspend30', 'ban'].includes(a.p_action)) raise('bad_action');
    const r = db.member_reports.find((x) => x.id === a.p_report);
    if (!r) raise('not_found');
    for (const x of db.member_reports) if (x.target_type === r.target_type && x.target_id === r.target_id) x.status = 'done';
  },
  gating_photo_review(a) {
    const g = db.gating_profiles.find((x) => x.photo_id === a.p_photo);
    if (!g || !g.photo_path) raise('not_found');
    if (a.p_ok) { g.photo_status = 'approved'; return null; }
    const p = g.photo_path; Object.assign(g, { photo_status: 'rejected', photo_path: null });
    return p;
  },
  gating_commit_match(a) {
    const ra = db.gating_requests.find((x) => x.id === a.a); const rb = db.gating_requests.find((x) => x.id === a.b);
    if (db.commitWhy) raise(db.commitWhy);   // 확정이 거절되는 까닭을 흉내(avoided · boom)
    if (!ra || !rb || ra.status !== 'waiting' || rb.status !== 'waiting') raise('already_matched');
    ra.status = 'matched'; rb.status = 'matched';
    return 1;
  },
  gating_run_expiry() {},
  team_run_expiry() { return 0; },
  run_best_posts() { return 2; },
};
function reviewFile(table, a) {
  const d = db[table].find((x) => x.id === a.p_id);
  if (!d) raise('not_found');
  if (d.status !== 'pending') raise('already_answered');
  const p = d.file_path;
  Object.assign(d, { status: a.p_ok ? 'approved' : 'rejected', file_path: null });
  return p;
}

globalThis.fetch = async (input, init) => {
  const u = String(input);
  const method = (init && init.method) || 'GET';
  const headers = Object.fromEntries(Object.entries((init && init.headers) || {}).map(([k, v]) => [k.toLowerCase(), String(v)]));
  const bodyText = init && init.body != null ? String(init.body) : '';
  calls.push({ url: u, method, headers, body: bodyText });
  const body = bodyText ? JSON.parse(bodyText) : null;
  const url = new URL(u);

  if (u.startsWith(SB + '/auth/v1/user')) {
    const uid = TOKENS[(headers.authorization || '').replace(/^Bearer /, '')];
    return uid ? J({ id: uid, email: 'login-address@gmail.com' }) : J({ msg: 'bad' }, 401);
  }
  if (u.startsWith(SB + '/rest/v1/rpc/')) {
    const fn = url.pathname.split('/').pop();
    rpcCalls.push({ fn, args: body });
    if (world.rpcDown === fn || world.rpcDown === '*') return J({ message: 'upstream down' }, 503);
    if (!RPC[fn]) return J({ message: 'no such function ' + fn }, 404);
    try {
      const v = RPC[fn](body || {});
      return v === undefined ? new Response(null, { status: 204 }) : J(v);
    } catch (e) { if (e.pg) return J({ code: 'P0001', message: e.message }, 400); throw e; }
  }
  if (u.startsWith(SB + '/rest/v1/')) {
    const table = url.pathname.split('/').pop();
    if (!db[table]) return J({ message: 'no table ' + table }, 404);
    const params = url.searchParams;
    if (method === 'GET') return J(pgRead(table, params));
    if (method === 'POST') {
      const row = Object.assign(table === 'school_verifications'
        ? { id: nextId++, attempts: 0, sent_at: new Date().toISOString(), consumed_at: null } : { id: nextId++ }, body);
      db[table].push(row);
      return new Response(null, { status: 201 });
    }
    if (method === 'PATCH') {
      if (world.beforePatch) world.beforePatch(table);
      const hit = pgPick(table, params);
      for (const row of hit) Object.assign(row, body);
      return (headers.prefer || '').includes('return=representation') ? J(hit) : new Response(null, { status: 204 });
    }
    if (method === 'DELETE') { const hit = new Set(pgPick(table, params)); db[table] = db[table].filter((r) => !hit.has(r)); return new Response(null, { status: 204 }); }
  }
  if (u.startsWith(SB + '/storage/v1/object/social-private/')) {
    const key = decodeURIComponent(url.pathname.slice('/storage/v1/object/social-private/'.length));
    if (method === 'DELETE') {
      if (world.storageDeleteFails) return J({ message: 'storage down' }, 500);
      files.delete(key);
      return J({ message: 'deleted' });
    }
    const f = files.get(key);
    return f ? new Response(f.body, { status: 200, headers: { 'content-type': f.type } }) : J({ statusCode: '404', error: 'not_found' }, 400);
  }
  if (u.startsWith('https://api.resend.com/emails')) return world.mailFails ? J({ message: 'nope' }, 500) : J({ id: 'mail-1' });
  if (u.startsWith('https://api.portone.io/')) {
    if (world.portoneDown) return J({ type: 'INTERNAL' }, 500);
    const parts = url.pathname.split('/').filter(Boolean).map(decodeURIComponent);
    if (parts[0] === 'identity-verifications') return idvs.has(parts[1]) ? J(idvs.get(parts[1])) : J({ type: 'IDENTITY_VERIFICATION_NOT_FOUND' }, 404);
    if (parts[0] === 'payments' && parts[2] === 'cancel' && method === 'POST') {
      cancels.push({ id: parts[1], body });
      if (world.cancelFails) return J({ type: 'PG_PROVIDER' }, 502);
      if (pays.has(parts[1])) pays.get(parts[1]).status = 'CANCELLED';
      return J({ cancellation: { status: 'SUCCEEDED' } });
    }
    if (parts[0] === 'payments') return pays.has(parts[1]) ? J(pays.get(parts[1])) : J({ type: 'PAYMENT_NOT_FOUND' }, 404);
  }
  return J({ msg: 'fake: not found ' + u }, 404);
};

const call = async (pathname, o = {}) => {
  const headers = { 'content-type': 'application/json' };
  if (o.origin !== null) headers.Origin = o.origin || AA.APP_ORIGIN;
  if (o.token) headers.Authorization = 'Bearer ' + o.token;
  if (o.admin !== undefined) headers['x-admin-key'] = o.admin;
  Object.assign(headers, o.headers || {});
  const method = o.method || (o.body === undefined ? 'GET' : 'POST');
  const res = await worker.fetch(new Request('https://social.test' + pathname, {
    method, headers, body: o.body === undefined ? undefined : (typeof o.body === 'string' ? o.body : JSON.stringify(o.body)),
  }), o.env || env);
  const text = await res.text();
  let json = null; try { json = JSON.parse(text); } catch { /* 파일 응답 등 */ }
  return { status: res.status, json, text, headers: res.headers };
};
const rpcSince = (n, fn) => rpcCalls.slice(n).filter((c) => !fn || c.fn === fn);
const sbWrites = (n) => calls.slice(n).filter((c) => c.url.startsWith(SB + '/rest/v1/') && c.method !== 'GET');

/* ───────── ③ 문지기 ───────── */
say('\n■ 문지기 — Origin · 로그인 · /health');
{
  let r = await call('/verify/send', { body: { email: 'a@khu.ac.kr' }, token: 'tok-1', origin: 'https://evil.test' });
  ok(r.status === 403 && r.json.error === 'origin', '다른 Origin 은 거부한다', r.status);
  r = await call('/verify/send', { body: { email: 'a@khu.ac.kr' } });
  ok(r.status === 401 && r.json.error === 'login', "토큰 없으면 401 { error: 'login' }", [r.status, r.json]);
  r = await call('/verify/send', { body: { email: 'a@khu.ac.kr' }, token: 'wrong' });
  ok(r.status === 401 && r.json.error === 'login', '가짜 토큰도 401', r.status);
  for (const p of ['/verify/check', '/idv/confirm', '/pay/confirm']) {
    r = await call(p, { body: {} });
    ok(r.status === 401, `  ${p} 도 로그인 없이는 401`, r.status);
  }
  const asked = calls.filter((c) => c.url === SB + '/auth/v1/user');
  ok(asked.length > 0 && asked.every((c) => /^Bearer /.test(c.headers.authorization)), '토큰은 Supabase(/auth/v1/user)에 물어 확인한다 — 요청이 말한 계정 번호를 믿지 않는다');

  r = await call('/health');
  ok(r.status === 200 && r.json.ok === true && same(r.json.configured, { supabase: true, mail: true, portone: true, admin: true }), '/health — 설정이 다 됐으면 전부 true', r.json);
  ok(Object.values(r.json.configured).every((v) => typeof v === 'boolean') && !Object.values(env).some((v) => r.text.includes(v)), '🔴 /health 는 참/거짓만 — 열쇠 값이 실리지 않는다');
  r = await call('/health', { env: {} });
  ok(same(r.json.configured, { supabase: false, mail: false, portone: false, admin: false }), '  열쇠가 하나도 없으면 전부 false (올리기만 하고 열쇠를 안 넣은 상태를 알아본다)', r.json);
  r = await call('/verify/send', { body: { email: 'a@khu.ac.kr' }, token: 'tok-1', env: { ...env, HASH_PEPPER: '' } });
  ok(r.status === 503 && r.json.error === 'not_configured', '  해시에 섞을 값(HASH_PEPPER)이 없으면 일하지 않는다 — 풀리는 해시를 남기지 않는다', [r.status, r.json]);

  const pre = await call('/pay/confirm', { method: 'OPTIONS' });
  ok(pre.status === 204 && pre.headers.get('Access-Control-Allow-Origin') === AA.APP_ORIGIN
    && /authorization/i.test(pre.headers.get('Access-Control-Allow-Headers')) && /x-admin-key/i.test(pre.headers.get('Access-Control-Allow-Headers')),
  'OPTIONS — 앱 주소를 허용하고 Authorization · x-admin-key 헤더를 연다(안 열면 브라우저가 그 헤더를 안 보낸다)');
  const preAdmin = await call('/admin/queue', { method: 'OPTIONS', origin: 'https://hanggonggan-admin.pages.dev' });
  ok(preAdmin.headers.get('Access-Control-Allow-Origin') === 'https://hanggonggan-admin.pages.dev', '  관리자 화면 주소도 허용한다');
  const preEvil = await call('/admin/queue', { method: 'OPTIONS', origin: 'https://evil.test' });
  ok(preEvil.headers.get('Access-Control-Allow-Origin') === null, '  다른 주소에는 허용 헤더를 주지 않는다');
  r = await call('/nope', { body: {}, token: 'tok-1' });
  ok(r.status === 404, '없는 경로는 404', r.status);
  r = await call('/verify/send', { token: 'tok-1' });
  ok(r.status === 405, '학생 경로는 POST 만', r.status);
}

/* ───────── ④ 학교 메일 인증 ───────── */
say('\n■ 학교 메일 인증 — 번호 보내기 · 확인');
let codeSeen = '';
{
  const T = { token: 'tok-1' };
  let r = await call('/verify/send', { ...T, body: { email: 'a@gmail.com' } });
  ok(r.status === 400 && r.json.error === 'not_school', '학교 이메일이 아니면 400 not_school');
  r = await call('/verify/send', { ...T, body: { email: 'not-an-email' } });
  ok(r.status === 400 && r.json.error === 'bad_email', '이메일 꼴이 아니면 400 bad_email');
  ok(db.school_verifications.length === 0 && !calls.some((c) => c.url.includes('resend')), '  거절한 요청은 표에도 메일에도 흔적이 없다');

  const n0 = calls.length;
  r = await call('/verify/send', { ...T, body: { email: 'Stu+Event@KHU.ac.kr' } });
  ok(r.status === 200 && same(r.json, { ok: true }), '학교 이메일이면 번호를 보낸다 — 응답은 { ok: true } 뿐', r.json);
  const mail = calls.slice(n0).find((c) => c.url.startsWith('https://api.resend.com'));
  const mailBody = mail ? JSON.parse(mail.body) : {};
  ok(!!mail && same(mailBody.to, ['stu+event@khu.ac.kr']), '메일은 학생이 적은 주소(소문자)로 간다', mailBody.to);
  ok(mailBody.from === env.MAIL_FROM, '  보내는 주소는 시크릿 MAIL_FROM 그대로(코드에 박은 주소가 아니다)', mailBody.from);
  const code = ((mailBody.text || '').match(/\b(\d{6})\b/) || [])[1];
  codeSeen = code;
  ok(!!code, '메일 본문에 여섯 자리 번호가 있다');
  const row = db.school_verifications[0];
  ok(row && row.code_hash && row.code_hash !== code && !JSON.stringify(row).includes(code), '🔴 표에는 번호가 아니라 해시만 남는다');
  ok(row && !('email' in row) && !JSON.stringify(row).includes('khu.ac.kr@') && !/stu(\+event)?@/.test(JSON.stringify(row)), '🔴 표에 메일 주소 원문이 없다(칸도 없다)', row && Object.keys(row));
  ok(row && row.domain === 'khu.ac.kr' && row.user_id === U1, '  도메인과 계정만 남는다', row && [row.domain, row.user_id]);
  ok(row && row.email_hash === sha(env.HASH_PEPPER + ':stu@khu.ac.kr'), '  메일 해시 = sha256(HASH_PEPPER + ":" + 소문자 주소) — +꼬리표는 떼고 센다', row && row.email_hash.slice(0, 12));
  ok(row && row.code_hash === sha(env.HASH_PEPPER + ':code:' + U1 + ':' + code), '  번호 해시에는 계정 번호를 섞는다(같은 번호라도 사람마다 다르다)');
  const toSb = calls.slice(n0).filter((c) => c.url.startsWith(SB));
  ok(toSb.length > 0 && !toSb.some((c) => (c.url + c.body).includes(code) || /stu(%2B|\+)?event|stu@khu/i.test(c.url + c.body)), '🔴 Supabase 로 가는 요청 어디에도 번호·메일 주소 원문이 없다');
  ok(!r.text.includes(code), '응답에 번호가 안 실린다');
  ok(Math.abs(new Date(row.expires_at).getTime() - Date.now() - W.CODE_TTL_MS) < 5000, '  번호는 10분 뒤 만료', row.expires_at);

  /* 속도 제한 */
  r = await call('/verify/send', { ...T, body: { email: 'stu@khu.ac.kr' } });
  ok(r.status === 429 && r.json.error === 'rate', '1분 안에 다시 보내면 429 rate');
  db.school_verifications[0].sent_at = new Date(Date.now() - 5 * 60000).toISOString();
  r = await call('/verify/send', { token: 'tok-2', body: { email: 'stu@khu.ac.kr' } });
  ok(r.status === 200, '  5분 뒤면 다시 보낼 수 있다(다른 계정이 같은 주소로)', r.json);
  r = await call('/verify/send', { token: 'tok-3', body: { email: 'STU@khu.ac.kr' } });
  ok(r.status === 429, '  같은 주소로는 계정이 달라도 1분 간격', r.status);
  for (const v of db.school_verifications) v.sent_at = new Date(Date.now() - 10 * 60000).toISOString();
  r = await call('/verify/send', { token: 'tok-3', body: { email: 'stu@khu.ac.kr' } });
  for (const v of db.school_verifications) v.sent_at = new Date(Date.now() - 10 * 60000).toISOString();
  ok(r.status === 200 && db.school_verifications.length === 3, '  한 시간에 세 번째까지는 간다');
  r = await call('/verify/send', { token: 'tok-3', body: { email: 'stu@khu.ac.kr' } });
  ok(r.status === 429, '🔴 같은 주소로 한 시간에 네 번째는 429 — 계정을 여럿 만들어 남의 편지함에 쏟아붓지 못한다', r.status);
  db.school_verifications = db.school_verifications.filter((v) => v.user_id === U1);
  for (let i = 0; i < 2; i += 1) db.school_verifications.push({ id: nextId++, user_id: U1, email_hash: 'x' + i, domain: 'khu.ac.kr', code_hash: 'x', attempts: 0, expires_at: new Date().toISOString(), sent_at: new Date(Date.now() - 20 * 60000).toISOString(), consumed_at: null });
  r = await call('/verify/send', { ...T, body: { email: 'other@khu.ac.kr' } });
  ok(r.status === 429, '한 계정은 한 시간에 세 번까지 — 주소를 바꿔도 네 번째는 429', r.status);
  db.school_verifications = db.school_verifications.filter((v) => !String(v.email_hash).startsWith('x'));

  /* 메일을 못 보냈을 때 */
  world.mailFails = true;
  r = await call('/verify/send', { token: 'tok-2', body: { email: 'm@hufs.ac.kr' } });
  ok(r.status === 502 && r.json.error === 'mail', '메일 서비스가 거절하면 502 mail');
  world.mailFails = false;
  const before = db.school_verifications.length;
  r = await call('/verify/send', { token: 'tok-3', body: { email: 'k@korea.ac.kr' }, env: { ...env, MAIL_FROM: '' } });
  ok(r.status === 502 && r.json.error === 'mail' && db.school_verifications.length === before, '  보내는 주소(MAIL_FROM)가 없으면 보내는 척하지 않는다 — 표에도 안 남는다');
  db.school_verifications = db.school_verifications.filter((v) => v.user_id === U1);

  /* 확인 — 틀림 → 남은 횟수 */
  const n1 = rpcCalls.length;
  r = await call('/verify/check', { ...T, body: { code: code === '000000' ? '111111' : '000000' } });
  ok(r.status === 400 && r.json.error === 'wrong_code' && r.json.left === W.CODE_MAX_ATTEMPTS - 1, '틀리면 400 wrong_code · 남은 횟수를 알린다', r.json);
  ok(db.school_verifications[0].attempts === 1, '  틀린 횟수가 표에 쌓인다');
  r = await call('/verify/check', { ...T, body: { code: '12' } });
  ok(r.status === 400 && r.json.left === W.CODE_MAX_ATTEMPTS - 2, '  여섯 자리가 아닌 것도 한 번으로 센다', r.json);
  ok(rpcSince(n1).length === 0, '  틀린 동안은 회원 행을 만들지 않는다');

  /* 같은 순간의 다른 요청이 먼저 썼으면 물러난다 (한꺼번에 여러 번 보내 다섯 번을 넘기는 길) */
  world.beforePatch = (t) => { if (t === 'school_verifications') { db.school_verifications[0].attempts += 1; world.beforePatch = null; } };
  r = await call('/verify/check', { ...T, body: { code } });
  ok(r.status === 429 && r.json.error === 'rate' && rpcSince(n1).length === 0, '🔴 같은 순간에 다른 요청이 횟수를 먼저 썼으면 이번 요청은 물러난다(맞는 번호여도)', [r.status, r.json]);
  db.school_verifications[0].attempts = 2;

  /* 맞음 */
  const n2 = calls.length;
  r = await call('/verify/check', { ...T, body: { code } });
  ok(r.status === 200 && same(r.json, { ok: true, school: '경희대학교' }), '맞으면 인증 완료 — { ok, school }', r.json);
  const made = rpcSince(n1, 'member_verify_mail')[0];
  ok(made && same(made.args, { p_uid: U1, p_email_hash: row.email_hash, p_domain: 'khu.ac.kr', p_school: '경희대학교' }), '회원 행은 DB 함수 member_verify_mail 이 만든다(해시·도메인·학교)', made && made.args);
  ok(sbWrites(n2).every((c) => c.url.includes('/rpc/') || c.url.includes('/school_verifications')), '  회원 표를 직접 고치지 않는다(쓰기는 함수와 인증 번호 표뿐)', sbWrites(n2).map((c) => c.url));
  ok(db.school_verifications[0].consumed_at, '  쓴 번호는 닫는다');
  r = await call('/verify/check', { ...T, body: { code } });
  ok(r.status === 400 && r.json.error === 'no_code', '  닫힌 번호는 다시 못 쓴다 → no_code', r.json);

  /* 표에 없는 학교 — 도메인을 그대로 */
  db.school_verifications.length = 0;
  let m0 = calls.length;
  await call('/verify/send', { token: 'tok-2', body: { email: 'kim@stu.abc.ac.kr' } });
  let c2 = (JSON.parse(calls.slice(m0).find((c) => c.url.includes('resend')).body).text.match(/\b(\d{6})\b/) || [])[1];
  r = await call('/verify/check', { token: 'tok-2', body: { code: c2 } });
  ok(r.status === 200 && r.json.school === 'abc.ac.kr', '🔴 표에 없는 학교는 이름을 지어내지 않고 도메인을 그대로 적는다', r.json);

  /* 같은 편지함으로 다른 계정 → email_taken */
  db.school_verifications.length = 0;
  m0 = calls.length;
  await call('/verify/send', { token: 'tok-3', body: { email: 'stu+second@khu.ac.kr' } });
  c2 = (JSON.parse(calls.slice(m0).find((c) => c.url.includes('resend')).body).text.match(/\b(\d{6})\b/) || [])[1];
  r = await call('/verify/check', { token: 'tok-3', body: { code: c2 } });
  ok(r.status === 409 && r.json.error === 'email_taken', '같은 편지함(+꼬리표만 다른 주소)으로 다른 계정이 인증하면 409 email_taken', [r.status, r.json]);
  ok(!db.members.some((m) => m.user_id === U3), '  그 계정은 회원이 되지 않는다');

  /* 다섯 번 틀리면 잠긴다 */
  db.school_verifications.length = 0;
  m0 = calls.length;
  await call('/verify/send', { token: 'tok-3', body: { email: 'lock@hufs.ac.kr' } });
  c2 = (JSON.parse(calls.slice(m0).find((c) => c.url.includes('resend')).body).text.match(/\b(\d{6})\b/) || [])[1];
  const wrong = c2 === '999999' ? '888888' : '999999';
  const lefts = [];
  for (let i = 0; i < W.CODE_MAX_ATTEMPTS; i++) lefts.push((await call('/verify/check', { token: 'tok-3', body: { code: wrong } })).json.left);
  ok(same(lefts, [4, 3, 2, 1, 0]), '틀릴 때마다 남은 횟수가 준다 (4 → 0)', lefts);
  r = await call('/verify/check', { token: 'tok-3', body: { code: c2 } });
  ok(r.status === 429 && r.json.error === 'too_many', `🔴 ${W.CODE_MAX_ATTEMPTS}번 틀리면 잠긴다 — 그 뒤에는 맞는 번호여도 안 된다`, [r.status, r.json]);
  ok(!db.members.some((m) => m.user_id === U3), '  잠긴 뒤 맞는 번호로도 회원이 되지 않는다');

  /* 만료 · 번호 없음 */
  db.school_verifications.length = 0;
  db.school_verifications.push({ id: 99, user_id: U3, email_hash: 'h', domain: 'hufs.ac.kr', code_hash: 'x', attempts: 0,
    expires_at: new Date(Date.now() - 1000).toISOString(), sent_at: new Date(Date.now() - 3600 * 1000).toISOString(), consumed_at: null });
  r = await call('/verify/check', { token: 'tok-3', body: { code: '123456' } });
  ok(r.status === 410 && r.json.error === 'expired', '만료된 번호는 410 expired');
  db.school_verifications.length = 0;
  r = await call('/verify/check', { token: 'tok-3', body: { code: '123456' } });
  ok(r.status === 400 && r.json.error === 'no_code', '받은 번호가 없으면 no_code');
}

/* ───────── ⑤ 본인확인 ───────── */
say('\n■ 휴대폰 본인확인 — 성인 여부만 남긴다');
{
  const KST = (s) => Date.parse(s + '+09:00');
  ok(W.isAdultKST('2007-11-28', KST('2026-11-28T00:00:01')) === true, '만 19세 생일 당일(한국 날짜)부터 성인');
  ok(W.isAdultKST('2007-11-29', KST('2026-11-28T23:59:59')) === false, '  생일 하루 전은 아직 미성년');
  ok(W.isAdultKST('2007-01-02', Date.parse('2026-01-01T15:30:00Z')) === true, '  🔴 서버 시계(UTC)가 아니라 한국 날짜로 센다 — UTC 로는 전날이어도 한국이 생일이면 성인');
  ok(W.isAdultKST('2007-01-02', Date.parse('2026-01-01T14:30:00Z')) === false, '  한국이 아직 전날이면 미성년');
  ok(W.isAdultKST('19991231', Date.now()) === null && W.isAdultKST('', Date.now()) === null, '  생년월일 꼴이 아니면 판단하지 않는다(null)');

  const now = new Date().toISOString();
  const person = (o) => ({ status: 'VERIFIED', id: 'x', verifiedAt: now, requestedAt: now, pgTxId: 'pg', pgRawResponse: '{"NAME":"홍길동"}',
    verifiedCustomer: Object.assign({ name: '홍길동', phoneNumber: '01012345678', birthDate: '2000-03-04', gender: 'MALE', ci: 'CI-VALUE-OF-HONG-abcdefghijklmnop==', di: 'DI-VALUE-OF-HONG' }, o) });
  idvs.set('idv-adult', person());
  idvs.set('idv-minor', person({ name: '김미성', birthDate: `${new Date().getUTCFullYear() - 17}-06-15`, ci: 'CI-VALUE-OF-MINOR-zzzz==', phoneNumber: '01099998888' }));
  idvs.set('idv-ready', { status: 'READY', id: 'x' });
  idvs.set('idv-old', Object.assign(person(), { verifiedAt: new Date(Date.now() - 2 * 3600 * 1000).toISOString() }));
  idvs.set('idv-noci', person({ ci: undefined }));
  idvs.set('idv-same-person', person());
  const PII = ['홍길동', '김미성', '01012345678', '01099998888', '2000-03-04', 'CI-VALUE-OF-HONG', 'CI-VALUE-OF-MINOR', 'DI-VALUE-OF-HONG'];

  let n = rpcCalls.length;
  let r = await call('/idv/confirm', { token: 'tok-1', body: { identityVerificationId: 'idv-ready' } });
  ok(r.status === 400 && r.json.error === 'idv_failed' && rpcSince(n).length === 0, '확인이 끝나지 않은 건(READY)은 idv_failed — DB 를 안 부른다', r.json);
  r = await call('/idv/confirm', { token: 'tok-1', body: { identityVerificationId: 'nope' } });
  ok(r.status === 400 && r.json.error === 'idv_failed', '  포트원에 없는 번호도 idv_failed');
  r = await call('/idv/confirm', { token: 'tok-1', body: {} });
  ok(r.status === 400 && r.json.error === 'idv_failed', '  번호를 안 주면 idv_failed');
  r = await call('/idv/confirm', { token: 'tok-1', body: { identityVerificationId: 'idv-old' } });
  ok(r.status === 400 && r.json.error === 'idv_failed' && rpcSince(n).length === 0, '  오래전에 끝난 확인(2시간 전)은 받지 않는다 — 남의 옛 확인 번호를 주워 쓰는 것 막기');
  const asked = calls.filter((c) => c.url.startsWith('https://api.portone.io/identity-verifications/'));
  ok(asked.length > 0 && asked.every((c) => c.headers.authorization === 'PortOne ' + env.PORTONE_API_SECRET), '포트원에는 서버가 직접 묻는다 (Authorization: PortOne <시크릿>)');

  /* 미성년 */
  n = rpcCalls.length;
  const c0 = calls.length;
  r = await call('/idv/confirm', { token: 'tok-1', body: { identityVerificationId: 'idv-minor' } });
  ok(r.status === 200 && same(r.json, { ok: true, adult: false }), '미성년 → { ok: true, adult: false }', r.json);
  const minorCall = rpcSince(n, 'member_set_adult')[0];
  ok(minorCall && minorCall.args.p_adult === false && minorCall.args.p_idv_hash === null, '🔴 미성년이면 식별값 해시도 DB 로 보내지 않는다(p_idv_hash null)', minorCall && minorCall.args);
  const me = db.members.find((m) => m.user_id === U1);
  ok(me && !me.adult_at && !me.idv_hash, '🔴 미성년 → 회원 행에 아무것도 적히지 않는다');
  ok(sbWrites(c0).every((c) => c.url.endsWith('/rpc/member_set_adult')), '  표를 직접 고치지 않는다');

  /* 성인 */
  n = rpcCalls.length;
  const c1 = calls.length;
  r = await call('/idv/confirm', { token: 'tok-1', body: { identityVerificationId: 'idv-adult' } });
  ok(r.status === 200 && same(r.json, { ok: true, adult: true }), '성인 → { ok: true, adult: true } — 그 밖의 칸이 없다', r.json);
  const adultCall = rpcSince(n, 'member_set_adult')[0];
  ok(adultCall && adultCall.args.p_adult === true && adultCall.args.p_idv_hash === sha(env.HASH_PEPPER + ':ci:CI-VALUE-OF-HONG-abcdefghijklmnop=='),
    '🔴 DB 함수에는 CI 가 아니라 해시(sha256(HASH_PEPPER + ":ci:" + CI))만 간다', adultCall && adultCall.args);
  const leak = calls.slice(c0).filter((c) => !c.url.startsWith('https://api.portone.io/')).filter((c) => PII.some((p) => (c.url + c.body + JSON.stringify(c.headers)).includes(p)));
  ok(leak.length === 0, '🔴 이름·생년월일·전화번호·CI 원문이 포트원 밖 어디로도 나가지 않는다', leak.map((c) => c.url));
  ok(!PII.some((p) => r.text.includes(p)), '🔴 응답에 개인정보가 없다');
  ok(db.members.find((m) => m.user_id === U1).adult_at, '  회원 행에 성인 확인이 적힌다');

  /* 한 사람이 계정 둘 */
  r = await call('/idv/confirm', { token: 'tok-2', body: { identityVerificationId: 'idv-same-person' } });
  ok(r.status === 409 && r.json.error === 'idv_taken', '같은 사람(같은 CI)이 다른 계정으로 확인하면 409 idv_taken', [r.status, r.json]);
  r = await call('/idv/confirm', { token: 'tok-3', body: { identityVerificationId: 'idv-adult' } });
  ok(r.status === 403 && r.json.error === 'not_verified', '학교 확인을 안 한 계정은 not_verified', [r.status, r.json]);
  n = rpcCalls.length;
  r = await call('/idv/confirm', { token: 'tok-2', body: { identityVerificationId: 'idv-noci' } });
  ok(r.status === 400 && r.json.error === 'idv_failed' && rpcSince(n).length === 0, '성인인데 CI 가 오지 않으면 닫는다 — 사람을 못 가리면 1인 1계정을 못 지킨다', r.json);
}

/* ───────── ⑥ 결제 ───────── */
say('\n■ 토큰 결제 확인 — 포트원이 말한 것만 믿는다');
{
  const order = (id, user, amount, o) => { const x = Object.assign({ id, user_id: user, pack: 'p', tokens: 30, amount_krw: amount, status: 'ready', payment_id: null }, o); db.token_orders.push(x); return x; };
  const payment = (id, total, orderId, o) => pays.set(id, Object.assign({ status: 'PAID', id, transactionId: 'tx-' + id, storeId: 'store-1', orderName: '토큰 30개',
    amount: { total, taxFree: 0, discount: 0, paid: total, cancelled: 0, cancelledTaxFree: 0 }, currency: 'KRW',
    customData: orderId === undefined ? undefined : JSON.stringify({ orderId }) }, o));
  const T = { token: 'tok-1' };
  order('ord_A', U1, 3000); order('ord_B', U1, 3000); order('ord_C', U1, 3000); order('ord_other', U2, 3000);

  /* 결제가 안 끝난 것 */
  payment('pay-ready', 3000, 'ord_A', { status: 'READY' });
  let n = rpcCalls.length;
  let r = await call('/pay/confirm', { ...T, body: { paymentId: 'pay-ready', orderId: 'ord_A' } });
  ok(r.status === 400 && r.json.error === 'not_paid' && rpcSince(n).length === 0, '결제가 끝나지 않은 건(READY)은 not_paid — DB 를 안 부른다', r.json);
  for (const st of ['FAILED', 'CANCELLED', 'PARTIAL_CANCELLED', 'VIRTUAL_ACCOUNT_ISSUED', 'PAY_PENDING']) pays.get('pay-ready').status = st, r = await call('/pay/confirm', { ...T, body: { paymentId: 'pay-ready', orderId: 'ord_A' } }), ok(r.json.error === 'not_paid' && rpcSince(n).length === 0, `  ${st} 도 not_paid`);
  r = await call('/pay/confirm', { ...T, body: { paymentId: 'pay-nope', orderId: 'ord_A' } });
  ok(r.status === 400 && r.json.error === 'not_paid', '  포트원에 없는 결제도 not_paid');

  /* 주문이 다르다 */
  payment('pay-B', 3000, 'ord_B');
  n = rpcCalls.length;
  r = await call('/pay/confirm', { ...T, body: { paymentId: 'pay-B', orderId: 'ord_A' } });
  ok(r.status === 400 && r.json.error === 'order_mismatch' && rpcSince(n).length === 0, '🔴 다른 주문의 결제를 가져오면 order_mismatch — DB 를 안 부른다(주문이 실패로 닫히지도 않는다)', r.json);
  ok(db.token_orders.find((o) => o.id === 'ord_A').status === 'ready', '  그 주문은 그대로 대기');
  payment('pay-none', 3000, undefined);
  r = await call('/pay/confirm', { ...T, body: { paymentId: 'pay-none', orderId: 'ord_A' } });
  ok(r.json.error === 'order_mismatch' && rpcSince(n).length === 0, '  주문을 말하지 않는 결제(customData 없음)도 거절');
  let c0 = calls.length;
  r = await call('/pay/confirm', { ...T, body: { paymentId: 'pay-B', orderId: 'ord_other' } });
  ok(r.status === 403 && r.json.error === 'order_mismatch' && !calls.slice(c0).some((c) => c.url.includes('portone')), '남의 주문 번호로는 못 부른다(403) — 포트원에 묻지도 않는다', [r.status, r.json]);
  r = await call('/pay/confirm', { ...T, body: { paymentId: 'pay-B', orderId: 'ord_missing' } });
  ok(r.status === 404 && r.json.error === 'not_found', '없는 주문은 404');
  r = await call('/pay/confirm', { ...T, body: { paymentId: 'pay-B' } });
  ok(r.status === 400 && rpcSince(n).length === 0, '주문 번호를 안 주면 400');

  /* 정상 — 요청이 준 금액은 무시 */
  payment('pay-A', 3000, 'ord_A');
  n = rpcCalls.length;
  r = await call('/pay/confirm', { ...T, body: { paymentId: 'pay-A', orderId: 'ord_A', amount: 1, total: 1, amount_krw: 1 } });
  const paidCall = rpcSince(n, 'order_paid')[0];
  ok(r.status === 200 && same(r.json, { ok: true, status: 'paid' }), "결제 완료 → { ok: true, status: 'paid' } (DB 함수의 답 그대로)", r.json);
  ok(paidCall && same(paidCall.args, { p_order: 'ord_A', p_payment: 'pay-A', p_amount: 3000 }), '🔴 금액은 포트원이 말한 총 결제금액 — 요청 본문의 금액은 쓰지 않는다', paidCall && paidCall.args);
  const asked = calls.filter((c) => c.url.startsWith('https://api.portone.io/payments/'));
  ok(asked.every((c) => c.headers.authorization === 'PortOne ' + env.PORTONE_API_SECRET), '  포트원에는 서버가 직접 묻는다');
  n = cancels.length;
  r = await call('/pay/confirm', { ...T, body: { paymentId: 'pay-A', orderId: 'ord_A' } });
  ok(same(r.json, { ok: true, status: 'already' }) && cancels.length === n, "같은 결제로 다시 부르면 'already' — 두 번 주지도, 취소하지도 않는다", r.json);

  /* 금액이 다르다 → 주문 실패 + 받은 돈은 돌려준다 */
  payment('pay-cheap', 100, 'ord_B');
  n = cancels.length;
  r = await call('/pay/confirm', { ...T, body: { paymentId: 'pay-cheap', orderId: 'ord_B' } });
  ok(r.status === 200 && r.json.status === 'amount_mismatch', "금액이 주문과 다르면 'amount_mismatch' (대조는 DB 함수가 한다)", r.json);
  ok(cancels.length === n + 1 && cancels[n].id === 'pay-cheap' && r.json.cancelled === true && typeof cancels[n].body.reason === 'string' && cancels[n].body.reason.length > 0,
    '  🔴 토큰을 못 준 결제는 바로 취소한다(받은 돈만 남기지 않는다)', cancels.slice(n));

  /* 이미 끝난 주문에 다른 결제가 또 → 두 번 낸 것 */
  payment('pay-A2', 3000, 'ord_A');
  n = cancels.length;
  r = await call('/pay/confirm', { ...T, body: { paymentId: 'pay-A2', orderId: 'ord_A' } });
  ok(r.json.status === 'duplicate' && cancels.length === n + 1 && cancels[n].id === 'pay-A2', "이미 끝난 주문에 다른 결제가 또 오면 그 결제는 돌려준다('duplicate')", r.json);
  ok(db.token_orders.find((o) => o.id === 'ord_A').payment_id === 'pay-A', '  주문에 적힌 결제는 처음 것 그대로');

  /* 둘째 길 — 결제 번호가 곧 주문 번호 */
  pays.set('ord_C', { status: 'PAID', id: 'ord_C', amount: { total: 3000 }, currency: 'KRW' });
  r = await call('/pay/confirm', { ...T, body: { paymentId: 'ord_C', orderId: 'ord_C' } });
  ok(same(r.json, { ok: true, status: 'paid' }), 'customData 가 없어도 결제 번호가 주문 번호와 같으면 그 주문의 결제다', r.json);
  order('ord_D', U1, 3000);
  pays.set('ord_D', { status: 'PAID', id: 'ord_D', amount: { total: 3000 }, currency: 'KRW', customData: JSON.stringify({ orderId: 'ord_B' }) });
  n = rpcCalls.length;
  r = await call('/pay/confirm', { ...T, body: { paymentId: 'ord_D', orderId: 'ord_D' } });
  ok(r.json.error === 'order_mismatch' && rpcSince(n).length === 0, '  customData 가 다른 주문을 말하면 그것을 믿는다(결제 하나가 주문 둘에 걸치지 않게)', r.json);

  /* 포트원이 탈났을 때 */
  world.portoneDown = true;
  n = rpcCalls.length;
  r = await call('/pay/confirm', { ...T, body: { paymentId: 'pay-A', orderId: 'ord_A' } });
  ok(r.status === 502 && r.json.error === 'portone' && rpcSince(n).length === 0, '포트원에 못 물어봤으면 502 — 확인 없이 주지 않는다', [r.status, r.json]);
  world.portoneDown = false;

  /* ── 웹훅 ── */
  const hook = async (payload, o = {}) => {
    const raw = typeof payload === 'string' ? payload : JSON.stringify(payload);
    const id = o.id || 'msg_' + randomBytes(6).toString('hex');
    const ts = String(o.ts || Math.floor(Date.now() / 1000));
    const key = o.key || HOOK_KEY;
    const sig = 'v1,' + createHmac('sha256', key).update(`${id}.${ts}.${raw}`).digest('base64');
    const headers = { 'webhook-id': id, 'webhook-timestamp': ts, 'webhook-signature': o.sig || sig };
    for (const h of o.drop || []) delete headers[h];
    return call('/pay/webhook', { origin: null, headers, body: o.sendRaw || raw, env: o.env });
  };
  order('ord_W', U2, 5000);
  payment('pay-W', 5000, 'ord_W');
  const paidEvent = { type: 'Transaction.Paid', timestamp: new Date().toISOString(), data: { paymentId: 'pay-W', transactionId: 'tx', storeId: 'store-1' } };

  n = rpcCalls.length; c0 = calls.length;
  r = await hook(paidEvent, { sig: 'v1,' + Buffer.from('not-the-signature').toString('base64') });
  ok(r.status === 401, '🔴 서명이 틀린 웹훅은 401', r.status);
  ok(calls.length === c0 && rpcSince(n).length === 0 && db.token_orders.find((o) => o.id === 'ord_W').status === 'ready',
    '🔴 그리고 아무것도 하지 않는다 — 포트원에도 Supabase 에도 한 건도 안 나간다', calls.slice(c0).map((c) => c.url));
  r = await hook(paidEvent, { key: randomBytes(24) });
  ok(r.status === 401 && calls.length === c0, '  다른 열쇠로 만든 서명도 401');
  r = await hook(paidEvent, { ts: Math.floor(Date.now() / 1000) - 3600 });
  ok(r.status === 401 && calls.length === c0, '  한 시간 전 것을 되받아친 요청(서명은 맞음)도 401');
  r = await hook(paidEvent, { drop: ['webhook-signature'] });
  ok(r.status === 401 && calls.length === c0, '  서명 헤더가 없으면 401');
  r = await hook(paidEvent, { sendRaw: JSON.stringify({ ...paidEvent, data: { ...paidEvent.data, paymentId: 'pay-A' } }) });
  ok(r.status === 401 && calls.length === c0, '  서명한 뒤 본문을 바꿔치면 401');
  r = await hook(paidEvent, { env: { ...env, PORTONE_WEBHOOK_SECRET: '' } });
  ok(r.status === 401 && calls.length === c0, '  웹훅 열쇠를 안 넣은 서버는 아무 웹훅도 받지 않는다');

  r = await hook({ type: 'Transaction.Ready', timestamp: 't', data: { paymentId: 'pay-W' } });
  ok(r.status === 200 && rpcSince(n).length === 0, '결제 완료가 아닌 사건은 받았다고만 답한다(200 · 아무것도 안 바꾼다)', [r.status, r.json]);
  r = await hook({ type: 'Something.New', data: {} });
  ok(r.status === 200 && rpcSince(n).length === 0, '  모르는 사건도 오류 없이 넘긴다(포트원 문서의 당부)');

  r = await hook(paidEvent);
  const hookPaid = rpcSince(n, 'order_paid')[0];
  ok(r.status === 200 && r.json.status === 'paid' && hookPaid && same(hookPaid.args, { p_order: 'ord_W', p_payment: 'pay-W', p_amount: 5000 }),
    '서명이 맞는 결제 완료 웹훅 → /pay/confirm 과 같은 길로 확인한다(포트원에 다시 묻고 DB 함수를 부른다)', [r.json, hookPaid && hookPaid.args]);
  r = await hook(paidEvent);
  ok(r.status === 200 && r.json.status === 'already', '  같은 웹훅이 또 와도 한 번만 준다');
  r = await hook(paidEvent, { env: { ...env, PORTONE_WEBHOOK_SECRET: 'whsec_' + randomBytes(24).toString('base64') + ',' + env.PORTONE_WEBHOOK_SECRET } });
  ok(r.status === 200, '  열쇠를 바꾸는 동안(둘을 쉼표로 이어 적음)에는 어느 쪽 서명이든 받는다');

  payment('pay-stranger', 7000, undefined);
  n = cancels.length;
  r = await hook({ type: 'Transaction.Paid', data: { paymentId: 'pay-stranger' } });
  ok(r.status === 200 && cancels.length === n, '우리 주문이 아닌 결제의 웹훅은 건드리지 않는다(취소도 안 한다)', [r.status, r.json]);

  payment('pay-usd-stranger', 70, undefined, { currency: 'USD' });
  r = await hook({ type: 'Transaction.Paid', data: { paymentId: 'pay-usd-stranger' } });
  ok(r.status === 200 && cancels.length === n, '🔴 우리 주문이 아닌 결제는 원화가 아니어도 취소하지 않는다(같은 상점의 남의 결제를 건드리지 않는다)', [r.status, r.json, cancels.slice(n)]);
  order('ord_U', U2, 5000); payment('pay-usd-ours', 5, 'ord_U', { currency: 'USD' });
  r = await hook({ type: 'Transaction.Paid', data: { paymentId: 'pay-usd-ours' } });
  ok(r.json.status === 'amount_mismatch' && cancels.length === n + 1 && cancels[n].id === 'pay-usd-ours' && db.token_orders.find((o) => o.id === 'ord_U').status === 'ready',
    '  우리 주문에 원화가 아닌 결제가 붙었으면 토큰을 주지 않고 그 결제를 돌려준다', [r.json, cancels.slice(n)]);

  order('ord_X', U2, 5000); payment('pay-X', 5000, 'ord_X');
  world.rpcDown = 'order_paid';
  r = await hook({ type: 'Transaction.Paid', data: { paymentId: 'pay-X' } });
  ok(r.status >= 500, '우리 DB 가 잠깐 탈났으면 5xx 로 답한다 — 포트원이 다시 보낸다', r.status);
  world.rpcDown = null;
  r = await hook({ type: 'Transaction.Paid', data: { paymentId: 'pay-X' } });
  ok(r.status === 200 && db.token_orders.find((o) => o.id === 'ord_X').status === 'paid', '  다시 온 웹훅으로 마저 끝난다');
}

/* ───────── ⑦ 운영자 ───────── */
say('\n■ 운영자 — 심사 줄 · 파일 · 심사 · 환불');
{
  const A = { admin: env.ADMIN_KEY, origin: 'https://hanggonggan-admin.pages.dev' };
  let c0 = calls.length;
  let r = await call('/admin/queue', { origin: A.origin });
  ok(r.status === 401, '열쇠 없이는 401', r.status);
  r = await call('/admin/queue', { ...A, admin: 'ADMIN-SECRET-KEY-0123456780' });
  ok(r.status === 401, '  한 글자 틀린 열쇠도 401');
  r = await call('/admin/queue', { ...A, admin: env.ADMIN_KEY.slice(0, 10) });
  ok(r.status === 401, '  앞부분만 맞는 열쇠도 401');
  r = await call('/admin/doc', { ...A, admin: 'nope', body: { id: 1, ok: true } });
  ok(r.status === 401 && calls.length === c0, '  열쇠가 틀리면 심사도 못 한다 — 밖으로 한 건도 안 나간다');
  r = await call('/admin/queue', { ...A, admin: '', env: { ...env, ADMIN_KEY: '' } });
  ok(r.status === 401, '🔴 서버에 열쇠를 안 넣었으면 빈 열쇠로도 못 들어온다', r.status);
  r = await call('/admin/queue', { token: 'tok-1' });
  ok(r.status === 401, '  학생 로그인으로는 못 들어온다');

  /* 심사 줄 */
  const at = (min) => new Date(Date.parse('2026-11-01T00:00:00Z') + min * 60000).toISOString();
  db.members.push({ user_id: U3, nickname: '셋째', school: '고려대학교' });
  db.members.find((m) => m.user_id === U1).nickname = '첫째';
  db.verify_docs.push(
    { id: 2, user_id: U2, kind: 'student_id', school: '서강대학교', dept: '경제', file_path: `verify/${U2}/b.png`, status: 'pending', created_at: at(20) },
    { id: 1, user_id: U1, kind: 'enrollment', school: '경희대학교', dept: null, file_path: `verify/${U1}/a.png`, status: 'pending', created_at: at(10) },
    { id: 3, user_id: U3, kind: 'student_id', school: '고려대학교', dept: null, file_path: null, status: 'approved', created_at: at(5) },
  );
  db.earn_claims.push(
    { id: 11, user_id: U1, kind: 'win_proof', ref: 'reg-1', title: '합격', note: '붙었어요', file_path: `claims/${U1}/w.jpg`, status: 'pending', created_at: at(30) },
    { id: 12, user_id: U3, kind: 'receipt', ref: '가게', title: null, note: null, file_path: `claims/${U3}/r.jpg`, status: 'rejected', created_at: at(1) },
  );
  db.cm_boards.push(
    { id: 21, name: '맛집', description: '학교 앞', school: '경희대학교', status: 'pending', created_by: U1, created_at: at(40) },
    { id: 22, name: '열린 판', description: null, school: null, status: 'open', created_by: U3, created_at: at(2) },
  );
  db.cm_posts.push({ id: 501, title: '신고된 글 제목', body: '가'.repeat(400) });
  db.cm_comments.push({ id: 601, body: '신고된 댓글' });
  db.gating_profiles.push(
    { user_id: U1, photo_id: 71, photo_path: `gating/${U1}/me.webp`, photo_status: 'pending', updated_at: at(50) },
    { user_id: U3, photo_id: 72, photo_path: `gating/${U3}/ok.webp`, photo_status: 'approved', updated_at: at(3) },
  );
  db.member_reports.push(
    { id: 31, reporter: U2, target_type: 'post', target_id: 501, target_user: U1, reason: '욕설·비방', detail: null, status: 'open', created_at: at(60) },
    { id: 32, reporter: U3, target_type: 'post', target_id: 501, target_user: U1, reason: '광고·도배', detail: '도배', status: 'open', created_at: at(61) },
    { id: 33, reporter: U2, target_type: 'comment', target_id: 601, target_user: U3, reason: '기타', detail: null, status: 'open', created_at: at(62) },
    { id: 34, reporter: U2, target_type: 'photo', target_id: 72, target_user: U3, reason: '음란·불쾌', detail: null, status: 'open', created_at: at(63) },
    { id: 35, reporter: U2, target_type: 'post', target_id: 502, target_user: U1, reason: '기타', detail: null, status: 'done', created_at: at(0) },
  );
  const ordersWas = db.token_orders;
  const ord = (id, status, asked) => ({ id, user_id: U1, pack: 'pack_s', tokens: 30, amount_krw: 3000, status, payment_id: 'pay-' + id, paid_at: at(1), refund_requested_at: asked });
  db.token_orders = [ord('ord_q2', 'paid', at(80)), ord('ord_q1', 'paid', at(70)), ord('ord_q3', 'paid', null), ord('ord_q4', 'refunded', at(60)), { ...ord('ord_q5', 'refunded', at(50)), refund_done_at: at(55) }];
  r = await call('/admin/queue', A);
  db.token_orders = ordersWas;
  const q = r.json || {};
  ok(same((q.refunds || []).map((x) => [x.order_id, x.stuck]), [['ord_q4', true], ['ord_q1', false], ['ord_q2', false]]) && same(q.refunds[1], { order_id: 'ord_q1', tokens: 30, amount_krw: 3000, paid_at: at(1), created_at: at(70), stuck: false, nickname: '첫째', school: '경희대학교' }),
    '  🔴 환불 요청: 요청했고 아직 결제된 것만 · 먼저 요청한 것부터 · 닉네임·학교(요청 안 한 주문 · 다 끝난 환불은 없다) · 토큰만 거두고 결제 취소가 남은 것은 맨 위(stuck)', q.refunds);
  ok(r.status === 200 && same(Object.keys(q).sort(), ['boards', 'claims', 'docs', 'photos', 'refunds', 'reports']), '심사 줄 — docs · claims · boards · reports · photos · refunds 여섯 묶음', Object.keys(q));
  ok(same(q.docs.map((d) => d.id), [1, 2]) && same(Object.keys(q.docs[0]), ['id', 'kind', 'school', 'dept', 'file_path', 'created_at']), '  서류: 대기 중인 것만 · 오래된 것부터 · 약속한 칸', q.docs);
  ok(q.claims.length === 1 && same(Object.keys(q.claims[0]), ['id', 'kind', 'ref', 'title', 'note', 'file_path', 'created_at', 'nickname', 'school'])
    && q.claims[0].nickname === '첫째' && q.claims[0].school === '경희대학교', '  적립 증빙: 대기 중인 것만 · 닉네임·학교가 붙는다', q.claims);
  ok(q.boards.length === 1 && same(Object.keys(q.boards[0]), ['id', 'name', 'description', 'school', 'created_at', 'nickname']) && q.boards[0].nickname === '첫째', '  게시판 신청: 대기 중인 것만', q.boards);
  ok(same(q.photos, [{ photo_id: 71, file_path: `gating/${U1}/me.webp`, nickname: '첫째', school: '경희대학교' }]), '  과팅 사진: 확인을 기다리는 것만', q.photos);
  ok(same(q.reports.map((x) => [x.id, x.count]), [[31, 2], [33, 1], [34, 1]]), '  신고: 같은 글을 가리킨 신고는 한 줄(가장 오래된 것 + 건수) · 닫힌 신고는 없다', q.reports.map((x) => [x.id, x.count]));
  ok(same(Object.keys(q.reports[0]), ['id', 'target_type', 'target_id', 'reason', 'detail', 'created_at', 'count', 'excerpt']), '  신고 한 줄의 칸', Object.keys(q.reports[0]));
  ok(q.reports[0].excerpt.startsWith('신고된 글 제목') && q.reports[0].excerpt.length === 200 && q.reports[1].excerpt === '신고된 댓글', '  신고된 글의 앞 200자를 붙인다(글은 제목+본문)', q.reports.map((x) => x.excerpt.length));
  ok(q.reports[2].excerpt === `gating/${U3}/ok.webp` && q.reports[2].file_path === `gating/${U3}/ok.webp`, '  사진 신고는 글 대신 파일 경로', q.reports[2]);
  ok(!/"(user_id|reporter|target_user|created_by)"/.test(r.text), '🔴 계정 번호 칸(user_id·reporter…)은 내보내지 않는다');
  for (let i = 0; i < 60; i += 1) db.verify_docs.push({ id: 100 + i, user_id: U2, kind: 'student_id', school: '서강대학교', dept: null, file_path: `verify/${U2}/${i}.png`, status: 'pending', created_at: at(100 + i) });
  r = await call('/admin/queue', A);
  ok(r.json.docs.length === 50 && r.json.docs[0].id === 1, '  한 묶음은 50건까지 · 오래된 것부터', r.json.docs.length);
  db.verify_docs = db.verify_docs.filter((d) => d.id < 100);

  /* 파일 보기 */
  files.set(`verify/${U1}/a.png`, { type: 'image/png', body: 'PNG-BYTES' });
  files.set(`verify/${U2}/b.png`, { type: 'image/png', body: 'PNG-B' });
  files.set(`claims/${U1}/w.jpg`, { type: 'image/jpeg', body: 'JPG' });
  files.set(`claims/${U1}/x.html`, { type: 'text/html', body: '<script>1</script>' });
  files.set(`gating/${U1}/me.webp`, { type: 'image/webp', body: 'WEBP' });
  files.set(`gating/${U3}/ok.webp`, { type: 'image/webp', body: 'WEBP-OK' });
  r = await call('/admin/file?path=' + encodeURIComponent(`verify/${U1}/a.png`), A);
  ok(r.status === 200 && r.text === 'PNG-BYTES' && r.headers.get('content-type') === 'image/png' && r.headers.get('Cache-Control') === 'no-store', '파일 보기 — 그림 종류 그대로 · Cache-Control: no-store', [r.status, r.headers.get('content-type')]);
  r = await call('/admin/file?path=' + encodeURIComponent(`claims/${U1}/x.html`), A);
  ok(r.headers.get('content-type') === 'application/octet-stream' && r.headers.get('Content-Disposition') === 'attachment', '  그림이 아닌 것은 브라우저가 실행하지 못하게 내려받기로');
  r = await call('/admin/file?path=' + encodeURIComponent(`verify/${U1}/none.png`), A);
  ok(r.status === 404, '  없는 파일은 404', r.status);
  c0 = calls.length;
  const bad = ['verify/../../secret/x', `../verify/${U1}/a.png`, `verify/${U1}/../../x`, `other/${U1}/a.png`, `/verify/${U1}/a.png`, 'verify/a.png', `verify//a.png`,
    `verify/${U1}/`, `verify\\${U1}\\a.png`, `verify/${U1}/%2e%2e/x`, `verify/./${U1}/a.png`, '', `public/verify/${U1}/a.png`, `verify/${U1}/a.png?x=1`];
  const got = [];
  for (const p of bad) got.push((await call('/admin/file?path=' + encodeURIComponent(p), A)).status);
  ok(got.every((s) => s === 400) && calls.length === c0, '🔴 통 밖으로 빠져나가는 경로(.. · 다른 갈래 · 빈 마디 · 역슬래시 · %)는 전부 400 — 저장소에 묻지도 않는다', got);
  ok(W.safeStoragePath(`gating/${U1}/사진 1.webp`) === `gating/${U1}/${encodeURIComponent('사진 1.webp')}`, '  한글·빈칸이 든 파일 이름은 인코딩해서 넘긴다');

  /* 심사 → 사진 지우기 */
  let n = rpcCalls.length;
  r = await call('/admin/doc', { ...A, body: { id: 1, ok: true, reason: '' } });
  ok(r.status === 200 && same(r.json, { ok: true }) && same(rpcSince(n)[0], { fn: 'verify_doc_review', args: { p_id: 1, p_ok: true, p_reason: '', p_school: null } }), '서류 승인 — DB 함수 verify_doc_review 를 부른다(학교 이름을 안 고치면 null)', [r.json, rpcSince(n)]);
  {
    const n2 = rpcCalls.length;
    await call('/admin/doc', { ...A, body: { id: 999, ok: true, reason: '', school: '  한국외국어대학교 ' } });
    ok(same((rpcSince(n2)[0] || {}).args, { p_id: 999, p_ok: true, p_reason: '', p_school: '한국외국어대학교' }), '  운영자가 바로잡은 학교 이름은 앞뒤 빈칸을 떼어 함께 넘긴다(리뷰 16번)', rpcSince(n2));
    const n3 = rpcCalls.length;
    await call('/admin/claim', { ...A, body: { id: 999, ok: false, reason: 'x', school: '끼워넣기' } });
    ok(!('p_school' in ((rpcSince(n3)[0] || {}).args || {})), '  다른 심사에는 학교 칸을 넘기지 않는다(인자 이름이 다르면 DB 함수가 안 불린다)', rpcSince(n3));
  }
  ok(!files.has(`verify/${U1}/a.png`), '🔴 심사가 끝난 학생증 사진은 저장소에서 지운다(승인이어도)');
  const del = calls.filter((c) => c.method === 'DELETE' && c.url.includes('/storage/v1/object/'))[0];
  ok(del && del.url === `${SB}/storage/v1/object/social-private/verify/${U1}/a.png`, '  지우는 곳은 DB 함수가 돌려준 그 경로 하나', del && del.url);
  r = await call('/admin/doc', { ...A, body: { id: 2, ok: false, reason: '흐려서 안 보임' } });
  ok(r.status === 200 && !files.has(`verify/${U2}/b.png`) && rpcCalls.at(-1).args.p_reason === '흐려서 안 보임', '🔴 거절한 서류의 사진도 지운다 · 사유를 넘긴다');
  r = await call('/admin/doc', { ...A, body: { id: 2, ok: true } });
  ok(r.status === 409 && r.json.error === 'already_answered', '  이미 답한 서류는 409', [r.status, r.json]);
  r = await call('/admin/doc', { ...A, body: { id: 999, ok: true } });
  ok(r.status === 404, '  없는 번호는 404', r.status);
  n = rpcCalls.length;
  r = await call('/admin/doc', { ...A, body: { id: 'abc', ok: true } });
  const r2 = await call('/admin/doc', { ...A, body: { id: 1 } });
  ok(r.status === 400 && r2.status === 400 && rpcSince(n).length === 0, '  번호·승인 여부가 없는 요청은 400 — DB 를 안 부른다');

  r = await call('/admin/claim', { ...A, body: { id: 11, ok: true, reason: '' } });
  ok(r.status === 200 && rpcCalls.at(-1).fn === 'claim_review' && !files.has(`claims/${U1}/w.jpg`), '🔴 적립 증빙(합격 통지 · 영수증) 사진도 심사 뒤 지운다');

  r = await call('/admin/photo', { ...A, body: { photo_id: 72, ok: true } });
  ok(r.status === 200 && files.has(`gating/${U3}/ok.webp`), '과팅 사진 승인 — 사진은 남는다(남에게 보일 사진이다)');
  r = await call('/admin/photo', { ...A, body: { photo_id: 71, ok: false } });
  ok(r.status === 200 && same(rpcCalls.at(-1), { fn: 'gating_photo_review', args: { p_photo: 71, p_ok: false } }) && !files.has(`gating/${U1}/me.webp`), '🔴 거절한 과팅 사진은 지운다');

  /* 사진을 못 지웠을 때 — 숨기지 않는다 */
  db.verify_docs.push({ id: 4, user_id: U3, kind: 'student_id', school: '고려대학교', dept: null, file_path: `verify/${U3}/c.png`, status: 'pending', created_at: at(70) });
  files.set(`verify/${U3}/c.png`, { type: 'image/png', body: 'C' });
  world.storageDeleteFails = true;
  c0 = calls.length;
  r = await call('/admin/doc', { ...A, body: { id: 4, ok: true } });
  ok(r.status === 502 && r.json.error === 'file_not_deleted' && r.json.path === `verify/${U3}/c.png`, '🔴 사진을 못 지웠으면 성공이라고 답하지 않는다 — 어느 파일인지 알려 운영자가 지우게 한다', [r.status, r.json]);
  ok(calls.slice(c0).filter((c) => c.method === 'DELETE').length === 2, '  한 번 더 해 보고 포기한다');
  world.storageDeleteFails = false;

  r = await call('/admin/board', { ...A, body: { id: 21, ok: true, reason: '' } });
  ok(r.status === 200 && db.cm_boards.find((b) => b.id === 21).status === 'open' && same(rpcCalls.at(-1), { fn: 'board_review', args: { p_id: 21, p_ok: true, p_reason: '' } }), '게시판 신청 — board_review');
  r = await call('/admin/report', { ...A, body: { id: 31, action: 'hide' } });
  ok(r.status === 200 && same(rpcCalls.at(-1), { fn: 'mod_resolve', args: { p_report: 31, p_action: 'hide' } }) && db.member_reports.filter((x) => x.target_id === 501).every((x) => x.status === 'done'), '신고 처리 — mod_resolve (같은 글 신고는 함께 닫힌다)');
  n = rpcCalls.length;
  r = await call('/admin/report', { ...A, body: { id: 33, action: 'delete-account' } });
  ok(r.status === 400 && r.json.error === 'bad_action' && rpcSince(n).length === 0, '  정해진 조치(none·hide·suspend7·suspend30·ban)가 아니면 400');

  /* 환불 */
  const n1 = cancels.length;
  r = await call('/admin/refund', { ...A, body: { order_id: 'ord_W' } });
  ok(r.status === 200 && same(r.json, { ok: true, status: 'refunded' }) && cancels.length === n1 + 1 && cancels[n1].id === 'pay-W', "환불 — DB 가 'refunded' 라고 한 뒤에 그 주문의 결제를 취소한다", [r.json, cancels.slice(n1)]);
  world.usedOrders.add('ord_X');
  r = await call('/admin/refund', { ...A, body: { order_id: 'ord_X' } });
  ok(same(r.json, { ok: true, status: 'used' }) && cancels.length === n1 + 1, "🔴 토큰을 이미 썼으면('used') 결제를 취소하지 않는다", r.json);
  r = await call('/admin/refund', { ...A, body: { order_id: 'ord_B' } });
  ok(same(r.json, { ok: true, status: 'not_paid' }) && cancels.length === n1 + 1, "🔴 결제된 주문이 아니면('not_paid') 취소하지 않는다", r.json);
  r = await call('/admin/refund', { ...A, body: { order_id: 'ord_W' } });
  ok(r.json.status === 'refunded' && !!db.token_orders.find((o) => o.id === 'ord_W').refund_done_at && cancels.length === n1 + 1, '  이미 환불한 주문을 또 눌러도 두 번 취소하지 않는다', r.json);
  r = await call('/admin/refund', { ...A, body: { order_id: 'ord_nope' } });
  ok(r.status === 404 && cancels.length === n1 + 1, '  없는 주문은 404');
  world.cancelFails = true;
  r = await call('/admin/refund', { ...A, body: { order_id: 'ord_C' } });
  ok(r.status === 502 && r.json.error === 'cancel_failed' && r.json.status === 'refunded', '🔴 토큰은 거뒀는데 결제 취소가 안 됐으면 성공이라고 답하지 않는다(운영자가 포트원에서 취소)', [r.status, r.json]);
  ok(!db.token_orders.find((o) => o.id === 'ord_C').refund_done_at, '  … 끝난 때를 적지 않는다(관리자 목록에 남는다)');
  world.cancelFails = false;
  {
    const n2 = cancels.length;
    r = await call('/admin/refund', { ...A, body: { order_id: 'ord_C' } });
    ok(same(r.json, { ok: true, status: 'refunded' }) && cancels.length === n2 + 1 && !!db.token_orders.find((o) => o.id === 'ord_C').refund_done_at, '🔴 다시 누르면 남은 결제 취소를 이어서 끝낸다(전에는 「환불할 것이 없습니다」로 학생 돈이 묶였다)', [r.json, cancels.slice(n2)]);
    db.token_orders.find((o) => o.id === 'ord_C').refund_done_at = null;
    r = await call('/admin/refund', { ...A, body: { order_id: 'ord_C' } });
    ok(r.json.status === 'refunded' && cancels.length === n2 + 1 && !!db.token_orders.find((o) => o.id === 'ord_C').refund_done_at, '  결제사에서는 이미 취소된 결제면 두 번 취소하지 않고 끝난 것으로 적는다', [r.json, cancels.slice(n2)]);
  }
  r = await call('/admin/nope', { ...A, body: {} });
  ok(r.status === 404, '없는 운영자 경로는 404');
}

/* ───────── ⑧ 예약 실행 ───────── */
say('\n■ 예약 실행 — 만료 정리 · 매칭 · 인기 글');
{
  const toml = readRepo('server/social/wrangler.toml') || '';
  const crons = JSON.parse(((toml.replace(/^\s*#.*$/gm, '').match(/^crons\s*=\s*(\[[^\]]*\])/m) || [])[1]) || '[]');
  ok(crons.includes(W.DROP_CRON), '🔴 DROP_CRON 이 wrangler.toml 의 cron 한 줄과 글자까지 같다', [W.DROP_CRON, crons]);
  ok(same([...crons].sort(), [W.EXPIRY_CRON, W.DROP_CRON, W.BEST_CRON].sort()), '  예약 셋(만료 정리 · 매칭 · 인기 글)이 설정 파일과 코드에서 같다', crons);
  ok(/^0 12 \* \* TUE,FRI$/.test(W.DROP_CRON), '🔴 매칭은 화·금 12:00 UTC(= 21:00 KST) — 요일을 이름으로 적는다(Cloudflare 는 숫자 1 이 일요일이라 2,5 는 월·목)', W.DROP_CRON);
  ok(crons.filter((c) => c !== W.DROP_CRON).every((c) => c.split(' ')[0].split(',').every((m) => Number(m) % 2 === 1)), '  나머지 예약은 정각을 피한 홀수 분', crons);

  ok(W.cronKind({ cron: W.DROP_CRON }) === 'drop' && W.cronKind({ cron: W.EXPIRY_CRON }) === 'expiry' && W.cronKind({ cron: W.BEST_CRON }) === 'best', '예약 글자로 할 일을 가른다');
  ok(W.cronKind({ cron: '*/5 * * * *' }) === 'expiry' && W.cronKind({}) === 'expiry', '  모르는 예약은 만료 정리만(짝을 맺지 않는다)');
  ok(W.cronKind({ cron: '0 12 * * 3,6', scheduledTime: Date.parse('2026-12-01T12:00:00Z') }) === 'drop'
    && W.cronKind({ cron: '0 12 * * 3,6', scheduledTime: Date.parse('2026-12-04T12:00:00Z') }) === 'drop',
  '  예약 글자가 다르게 넘어와도 화·금 12:00 UTC 면 매칭이다(글자만 믿다 조용히 영영 안 도는 것 막기)');
  ok(W.cronKind({ cron: 'x', scheduledTime: Date.parse('2026-12-02T12:00:00Z') }) === 'expiry'
    && W.cronKind({ cron: 'x', scheduledTime: Date.parse('2026-12-01T12:03:00Z') }) === 'expiry', '  수요일 12:00 · 화요일 12:03 은 매칭이 아니다');

  const G = (id, user, o) => Object.assign({ id, user_id: user, school: '경희대학교', dept: '국문', gender: '남', headcount: 3, want_school: 'any', when_pref: 'any',
    created_at: `2026-11-27T00:00:${String(id).padStart(2, '0')}Z`, status: 'waiting' }, o);
  const UA = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'; const UB = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
  const UC = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc'; const UD = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';
  const seed = () => { db.gating_requests = [G(1, UA), G(2, UB, { gender: '여', dept: '영문' }), G(3, UC, { gender: '여', dept: '국문' })]; db.member_blocks = []; db.gating_matches = []; };
  const run = async (event) => { let p = null; await worker.scheduled(event, env, { waitUntil: (x) => { p = x; } }); return p; };
  const commits = (n) => rpcSince(n, 'gating_commit_match');

  seed();
  let n = rpcCalls.length;
  let res = await run({ cron: W.EXPIRY_CRON });
  ok(rpcSince(n, 'team_run_expiry').length === 1 && rpcSince(n, 'gating_run_expiry').length === 1 && res.team && res.gating, '10분 예약 — 만료 정리 둘(team_run_expiry · gating_run_expiry)을 부른다');
  ok(commits(n).length === 0 && rpcSince(n, 'run_best_posts').length === 0, '  짝을 맺지도, 인기 글을 고르지도 않는다');
  n = rpcCalls.length;
  await run({ cron: '*/5 * * * *' });
  ok(commits(n).length === 0, '  모르는 예약으로도 짝을 안 맺는다');

  n = rpcCalls.length;
  let c0 = calls.length;
  res = await run({ cron: W.DROP_CRON });
  ok(commits(n).length === 1 && same(commits(n)[0].args, { a: 1, b: 2 }), '🔴 매칭은 DROP_CRON 에만 — 셋 중 남·여 한 쌍을 DB 함수(gating_commit_match)로 확정한다', commits(n).map((c) => c.args));
  ok(res.proposed === 1 && res.committed === 1 && res.errors.length === 0, '  결과: 고른 짝 1 · 확정 1', res);
  ok(rpcSince(n, 'gating_run_expiry').length === 1 && rpcCalls.slice(n).findIndex((c) => c.fn === 'gating_run_expiry') < rpcCalls.slice(n).findIndex((c) => c.fn === 'gating_commit_match'), '  만료 정리를 먼저 하고 짝을 맺는다');
  ok(calls.slice(c0).every((c) => c.url.startsWith(SB + '/') && c.headers.apikey === env.SUPABASE_SERVICE_KEY), '  예약 실행은 만능 열쇠로 Supabase 만 부른다');
  ok(calls.slice(c0).length <= 50, '  바깥 요청 50건 이내(무료 등급 한도)', calls.slice(c0).length);

  /* (2026-12-27) 확정이 거절된 까닭 — 읽은 뒤 「피하기」를 켠 짝(avoided)은 고장이 아니다 · 모르는 까닭은 그대로 오류로 센다 */
  seed(); db.commitWhy = 'avoided';
  res = await run({ cron: W.DROP_CRON });
  const quietErr = res.errors.length;
  seed(); db.commitWhy = 'boom';
  res = await run({ cron: W.DROP_CRON });
  db.commitWhy = null;
  ok(quietErr === 0 && res.errors.length === 1, '🔴 피하는 짝이라 거절된 것(avoided)은 오류로 세지 않는다 · 다른 까닭은 센다', [quietErr, res.errors]);

  seed(); db.member_blocks.push({ id: 1, blocker: UB, blocked: UA });
  n = rpcCalls.length;
  await run({ cron: W.DROP_CRON });
  ok(commits(n).length === 0, '🔴 차단한 사이(member_blocks)는 맺지 않는다', commits(n).map((c) => c.args));
  seed(); db.gating_matches.push({ id: 1, user_a: UB, user_b: UA, created_at: new Date(Date.now() - 5 * 86400000).toISOString() });
  n = rpcCalls.length;
  await run({ cron: W.DROP_CRON });
  ok(commits(n).length === 0, '🔴 30일 안에 짝이었던 둘은 다시 맺지 않는다');
  seed(); db.gating_matches.push({ id: 1, user_a: UB, user_b: UA, created_at: new Date(Date.now() - 40 * 86400000).toISOString() });
  n = rpcCalls.length;
  await run({ cron: W.DROP_CRON });
  ok(commits(n).length === 1, '  30일이 지났으면 다시 맺을 수 있다');
  seed(); db.gating_requests.push(G(4, UD, { gender: '여', dept: '철학', status: 'cancelled' }));
  db.gating_requests[1].status = 'matched';
  n = rpcCalls.length;
  await run({ cron: W.DROP_CRON });
  ok(commits(n).length === 0, '  대기 중이 아닌 요청(확정·취소)은 읽지 않는다');

  /* 차단을 다 못 읽었으면 맺지 않는다 */
  seed();
  for (let i = 0; i < 4000; i += 1) db.member_blocks.push({ id: i + 1, blocker: UC, blocked: 'x' + i });
  n = rpcCalls.length;
  res = await run({ cron: W.DROP_CRON });
  ok(commits(n).length === 0 && res.errors.includes('blocks:truncated'), '🔴 차단 목록을 끝까지 못 읽었으면 그 회차는 맺지 않는다(차단한 사람과 방이 열리는 것보다 한 번 쉰다)', res.errors);
  db.member_blocks = [];
  seed();
  for (let i = 0; i < 1500; i += 1) db.member_blocks.push({ id: i + 1, blocker: UC, blocked: 'x' + i });
  db.member_blocks.push({ id: 5000, blocker: UA, blocked: UB });
  n = rpcCalls.length;
  await run({ cron: W.DROP_CRON });
  ok(commits(n).length === 0, '  1,000행 넘는 차단 목록도 끝까지 읽는다(1,001번째 뒤의 차단을 놓치지 않는다)', commits(n).map((c) => c.args));

  /* 한 번에 20쌍까지 */
  db.member_blocks = []; db.gating_requests = [];
  const uuid = (i) => `${String(i).padStart(8, '0')}-0000-4000-8000-000000000000`;
  for (let i = 0; i < 30; i += 1) { db.gating_requests.push(G(100 + i * 2, uuid(i * 2), { dept: '과' + i })); db.gating_requests.push(G(101 + i * 2, uuid(i * 2 + 1), { gender: '여', dept: '다른과' + i })); }
  n = rpcCalls.length; c0 = calls.length;
  res = await run({ cron: W.DROP_CRON });
  ok(commits(n).length === W.MATCH_PER_TICK && calls.slice(c0).length <= 50, `  한 회차에 ${W.MATCH_PER_TICK}쌍까지 — 바깥 요청 50건 안`, [commits(n).length, calls.slice(c0).length]);

  /* 인기 글 */
  n = rpcCalls.length;
  res = await run({ cron: W.BEST_CRON });
  ok(same(rpcSince(n).map((c) => [c.fn, c.args]), [['run_best_posts', { p_min_likes: 10 }]]) && res.best === 2, '하루 한 번 — run_best_posts(10) 만 부른다', rpcSince(n));
  n = rpcCalls.length;
  await W.runScheduled({ ...env, BEST_MIN_LIKES: '25' }, 'best');
  ok(rpcSince(n)[0].args.p_min_likes === 25, '  기준은 BEST_MIN_LIKES 로 바꿀 수 있다');
  n = rpcCalls.length;
  await W.runScheduled({ ...env, BEST_MIN_LIKES: undefined }, 'best');
  ok(rpcSince(n)[0].args.p_min_likes === 10, '  안 적으면 10');

  world.rpcDown = '*';
  res = await run({ cron: W.EXPIRY_CRON });
  ok(res.errors.length === 2 && res.team === false, '  DB 가 탈났으면 결과에 남긴다(조용히 넘기지 않는다)', res.errors);
  world.rpcDown = null;
  res = await W.runScheduled({}, 'drop');
  ok(same(res.errors, ['not_configured']), '  열쇠가 없는 서버의 예약은 아무것도 부르지 않는다', res.errors);
}

/* ───────── ⑨ 열쇠 · 로그 · 꼴 ───────── */
say('\n■ 열쇠는 제 주인에게만 · 로그에 원문 없음 · 워커 꼴');
{
  const has = (c, s) => (c.url + ' ' + JSON.stringify(c.headers) + ' ' + c.body).includes(s);
  const outside = (secret, home) => calls.filter((c) => has(c, secret) && !c.url.startsWith(home)).map((c) => c.url);
  ok(calls.some((c) => has(c, env.SUPABASE_SERVICE_KEY)) && outside(env.SUPABASE_SERVICE_KEY, SB + '/').length === 0,
    '🔴 만능 열쇠(service_role)는 SUPABASE_URL 밖으로 한 번도 안 나간다', outside(env.SUPABASE_SERVICE_KEY, SB + '/'));
  ok(calls.filter((c) => c.url.startsWith(SB + '/rest/') || c.url.startsWith(SB + '/storage/')).every((c) => c.headers.apikey === env.SUPABASE_SERVICE_KEY && c.headers.authorization === 'Bearer ' + env.SUPABASE_SERVICE_KEY),
    '  표·함수·저장소는 만능 열쇠로 부른다(학생 토큰으로 부르지 않는다)');
  ok(calls.some((c) => has(c, env.PORTONE_API_SECRET)) && outside(env.PORTONE_API_SECRET, 'https://api.portone.io/').length === 0, '🔴 포트원 열쇠는 api.portone.io 로만 간다');
  ok(calls.some((c) => has(c, env.RESEND_API_KEY)) && outside(env.RESEND_API_KEY, 'https://api.resend.com/').length === 0, '🔴 메일 열쇠는 api.resend.com 으로만 간다');
  ok(!calls.some((c) => has(c, env.ADMIN_KEY) || has(c, env.HASH_PEPPER) || has(c, HOOK_KEY.toString('base64'))), '🔴 운영자 열쇠 · 해시에 섞는 값 · 웹훅 열쇠는 어디로도 나가지 않는다');
  ok(calls.filter((c) => /tok-[123]/.test(JSON.stringify(c.headers))).every((c) => c.url === SB + '/auth/v1/user'), '  학생 토큰은 Supabase 로그인 확인에만 쓴다');
  const hosts = [...new Set(calls.map((c) => new URL(c.url).host))].sort();
  ok(same(hosts, ['api.portone.io', 'api.resend.com', 'sb.test']), '  서버가 부르는 곳은 셋뿐 — Supabase · Resend · 포트원', hosts);

  const allLogs = logs.join('\n');
  const secrets = [codeSeen, 'stu@khu.ac.kr', 'stu+event@khu.ac.kr', '홍길동', '김미성', '01012345678', '2000-03-04', 'CI-VALUE-OF-HONG', ...Object.values(env).filter((v) => v.length > 8)];
  const leaked = secrets.filter((s) => s && allLogs.includes(s));
  ok(logs.length > 0 && leaked.length === 0, '🔴 로그에 인증 번호·메일 주소·이름·생년월일·전화번호·CI·열쇠가 한 번도 안 찍힌다', leaked);
  ok(logs.every((l) => l.startsWith('[social] ')), '  로그는 전부 [social] 로 시작하는 짧은 줄', logs.filter((l) => !l.startsWith('[social] ')).slice(0, 3));

  /* 🔴 (2026-12-24) worker.js 는 ES 모듈 — 폴더 package.json 의 type module 이 없으면 저장소 맨 위에 package.json 이 있는 곳(GitHub 화면 검사의 npm init -y)에서
     Node 22 가 MODULE_TYPELESS_PACKAGE_JSON 경고를 찍어 위 '로그는 전부 [social]' 가 빨개진다(기본 브랜치·main 첫 실행에서 실제로). 로컬엔 맨 위 package.json 이 없어 안 보이므로 표시를 직접 잰다 */
  ok((() => { try { return JSON.parse(readRepo('server/social/package.json') || '{}').type === 'module'; } catch { return false; } })(),
    '  server/social/package.json 이 type module(푸시 서버와 같다) — 없으면 맨 위에 package.json 이 있는 곳에서 Node 경고가 로그에 섞인다');
  const src = readRepo('server/social/worker.js') || '';
  ok(same(workerImportProblems(readRepo, 'server/social/worker.js'), []), 'Workers 에서 못 싣는 모듈(node:… · createRequire · 없는 경로)을 부르지 않는다', workerImportProblems(readRepo, 'server/social/worker.js'));
  ok(/import \{ APP_ORIGIN \} from '\.\.\/shared\/app-address\.mjs'/.test(src) && !src.includes(new URL(AA.APP_ORIGIN).host), '앱 주소는 한 곳(server/shared/app-address.mjs)을 불러 쓴다 — 글자로 박지 않았다');
  ok(/import \{ resolveUser \} from '\.\.\/shared\/guard\.mjs'/.test(src), '  로그인 확인은 서버 공용 문지기(server/shared/guard.mjs)를 쓴다 — 베끼지 않았다');
  const toml = (readRepo('server/social/wrangler.toml') || '').replace(/^\s*#.*$/gm, '');
  ok(/^main\s*=\s*"worker\.js"/m.test(toml) && !/(SERVICE_KEY|API_SECRET|WEBHOOK_SECRET|ADMIN_KEY|HASH_PEPPER|RESEND_API_KEY)\s*=/.test(toml) && !toml.includes(new URL(AA.APP_ORIGIN).host),
    '🔴 wrangler.toml 에 열쇠를 적지 않았다(전부 wrangler secret put) · 앱 주소도 없다');
  const readme = readRepo('server/social/README.md') || '';
  const need = ['SUPABASE_URL', 'SUPABASE_SERVICE_KEY', 'HASH_PEPPER', 'ADMIN_KEY', 'RESEND_API_KEY', 'MAIL_FROM', 'PORTONE_API_SECRET', 'PORTONE_WEBHOOK_SECRET'];
  ok(need.every((k) => readme.includes('wrangler secret put ' + k)), '안내(README)에 열쇠 여덟 개를 넣는 명령이 다 있다', need.filter((k) => !readme.includes('wrangler secret put ' + k)));
  ok(/SPF/.test(readme) && /DKIM/.test(readme) && /customData/.test(readme) && /\/health/.test(readme), '  발신 도메인(SPF·DKIM) · 앱이 넣을 칸(customData) · /health 확인을 적었다');
  ok((readRepo('server/README.md') || '').includes('`social/`'), '서버 폴더 안내(server/README.md)에 social/ 줄이 있다');
}

say(fail ? `\n❌ 실패 ${fail}건` : '\n✅ 커뮤니티 서버 검증 통과');
process.exit(fail ? 1 : 0);
