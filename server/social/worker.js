/* ============================================================
   한대장 — 커뮤니티 서버 (Cloudflare Worker · 배포 대기 · 2026-11-28 개발자 지시)
   ------------------------------------------------------------
   커뮤니티(게시판 · 팀 빌딩 · 과팅 · 토큰)에서 **앱이 혼자 못 하는 일**만 맡는다.
   전부 "만능 열쇠(service_role)가 있어야 하는 일"이고, 그 열쇠는 브라우저에 둘 수 없다.
     ① 학교 메일 인증 — 6자리 번호를 보내고 맞으면 회원 행을 만든다(DB 함수 member_verify_mail).
     ② 휴대폰 본인확인 결과 받기 — 포트원에 **서버가 직접** 물어 성인인지 본다(member_set_adult).
     ③ 토큰 결제 확인 — 포트원에 **서버가 직접** 물어 결제가 끝났는지·얼마인지 본다(order_paid).
     ④ 운영자 심사 줄 — 서류·적립 증빙·게시판 신청·신고·과팅 사진(관리자 화면이 부른다).
     ⑤ 예약 실행 — 만료 정리 · 화·금 밤 9시 자동 매칭 · 하루 한 번 인기 글.

   왜 이렇게 만들었나 (되돌리지 말 것)
   - 🔴 열쇠는 저장소에 없다. 전부 `wrangler secret put` 으로만 넣는다(README 3단계).
   - 🔴 만능 열쇠는 **Supabase 로만** 나간다 — 아래 sb() 한 곳만 그 헤더를 만든다.
     포트원 열쇠는 포트원으로만, 메일 열쇠는 Resend 로만(관문 verify/verify-social-server.mjs 가 센다).
   - 🔴 인증 번호 · 학교 메일 주소 · 본인확인 식별값(CI)은 **해시만** 남긴다(HASH_PEPPER 를 섞는다).
     메일 주소 원문은 메일을 보내는 그 순간에만 쓰고 어디에도 적지 않는다(표에도 · 로그에도).
   - 🔴 이름 · 생년월일 · 전화번호는 **받자마자 버린다** — 포트원 응답에서 성인 여부 계산에 필요한
     생년월일과 CI 만 꺼내고(makePortone.getIdentity), 응답으로도 로그로도 내보내지 않는다.
   - 🔴 금액은 **요청이 준 값을 쓰지 않는다.** 포트원이 말한 결제 금액을 DB 함수에 넘기고,
     우리 주문 행과의 대조는 그 함수(order_paid)가 한다.
   - 🔴 심사가 끝난 사진(학생증 · 영수증 · 거절된 과팅 사진)은 **그 자리에서 지운다** — 개인정보 약속이다.
   - 학교 **이름**은 data/school-domains.json 에 그 도메인이 있을 때만 적는다. 없으면 도메인을 그대로
     적는다 — 지어내지 않는다(원칙 8-1). 표는 이 서버에 묶여 올라간다(고치면 다시 배포).
   - 짝 고르기는 **순수 함수**(pairRequests)다 — 검사가 그대로 불러 표로 잰다.

   받는 것 (전부 JSON · 틀리면 { error: "<코드>" })
     학생 (Authorization: Bearer <Supabase 로그인 토큰>)
       POST /verify/send  { email }                    → { ok }
       POST /verify/check { code }                     → { ok, school }
       POST /idv/confirm  { identityVerificationId }   → { ok, adult }
       POST /pay/confirm  { paymentId, orderId }       → { ok, status }
     포트원 → 우리
       POST /pay/webhook                               (서명 확인 · 못 맞추면 401 이고 아무것도 안 바꾼다)
     운영자 (x-admin-key: <ADMIN_KEY>)
       GET  /admin/queue · GET /admin/file?path=…
       POST /admin/doc · /admin/claim · /admin/board · /admin/report · /admin/photo · /admin/refund
     GET /health → { ok, configured: { supabase, mail, portone, admin } }   (참/거짓만 — 열쇠 값은 없다)
   예약 (wrangler.toml 의 crons 와 아래 상수 셋이 **글자까지** 같아야 한다)

   시크릿: SUPABASE_URL · SUPABASE_SERVICE_KEY · HASH_PEPPER · ADMIN_KEY · RESEND_API_KEY · MAIL_FROM ·
           PORTONE_API_SECRET · PORTONE_WEBHOOK_SECRET          (넣는 법은 같은 폴더 README.md)
   ============================================================ */
import { APP_ORIGIN } from '../shared/app-address.mjs';   // 앱 주소 한 곳 (CORS 대조)
import { resolveUser } from '../shared/guard.mjs';         // 로그인 토큰 확인 — 서버마다 베끼지 않는다
import DOMAINS from '../../data/school-domains.json' with { type: 'json' };   // 도메인 → 학교 이름

export const CODE_TTL_MS = 10 * 60 * 1000;   // 번호는 10분
export const CODE_MAX_ATTEMPTS = 5;            // 다섯 번 틀리면 새로 받아야 한다
export const SEND_PER_HOUR = 3;                // 한 시간에 세 번까지 (계정마다 · 받는 주소마다)
export const SEND_GAP_MS = 60 * 1000;          // 연달아 보내기는 1분 간격
export const MATCH_PER_TICK = 20;              // 한 번에 확정하는 짝 수 (무료 등급은 한 실행에 바깥 요청 50건)
export const REMATCH_DAYS = 30;                // 같은 둘은 30일 안에 다시 짝짓지 않는다
export const REQUEST_READ_LIMIT = 300;         // 한 번에 읽는 대기 요청 수 (먼저 온 순서 · 계산 시간 10ms 안)
export const IDV_MAX_AGE_MS = 30 * 60 * 1000;  // 본인확인은 방금 한 것만 받는다 (남의 옛 확인 번호를 주워 쓰는 것 막기)
export const ADULT_AGE = 19;                   // 만 19세 이상
export const QUEUE_LIMIT = 50;                 // 심사 줄은 종류마다 50건까지 (오래된 것부터)
const BEST_MIN_LIKES_DEFAULT = 10;

/* 예약 셋 — 🔴 wrangler.toml 의 crons 와 글자까지 같아야 한다 (scheduled 가 이 글자로 가른다 · 관문이 대조).
   🔴 요일은 **이름**으로 적는다. Cloudflare 의 요일 숫자는 1 이 일요일이라(문서 확인 2026-11-28)
      옛 과팅 서버의 `2,5` 는 화·금이 아니라 **월·목**이었다. 숫자로 되돌리지 말 것. */
export const EXPIRY_CRON = '3,13,23,33,43,53 * * * *';   // 10분마다 — 만료 정리만
export const DROP_CRON = '0 12 * * TUE,FRI';             // 화·금 12:00 UTC = 21:00 KST — 자동 매칭
export const BEST_CRON = '17 19 * * *';                  // 하루 한 번 19:17 UTC = 04:17 KST — 인기 글

/* 브라우저에서 부르는 곳은 둘뿐이다 — 학생 앱과 관리자 화면 */
const ADMIN_ORIGIN = 'https://hanggonggan-admin.pages.dev';
const ALLOWED_ORIGINS = [APP_ORIGIN, ADMIN_ORIGIN];
const BUCKET = 'social-private';
const FILE_ROOTS = ['verify', 'claims', 'gating'];
const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];   // 통(bucket)이 받는 종류와 같다 (0009 6절)

/* ---------------- 유틸 ---------------- */
const json = (obj, status = 200, extra = {}) =>
  new Response(JSON.stringify(obj), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', ...extra },
  });

export function corsHeaders(request) {
  const origin = request.headers.get('Origin') || '';
  const h = {
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    /* 🔴 여기 없는 헤더는 브라우저가 **아예 안 보낸다**(사전 확인에서 걸린다) — 토큰·운영자 열쇠 둘 다 적는다 */
    'Access-Control-Allow-Headers': 'content-type, authorization, x-admin-key',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  };
  if (ALLOWED_ORIGINS.includes(origin)) h['Access-Control-Allow-Origin'] = origin;
  return h;
}

export async function sha256(text) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('');
}

/* 글자 둘이 같은가 — 걸리는 시간으로 내용을 흘리지 않게(길이도 감춘다: 둘 다 해시한 뒤 끝까지 견준다) */
export async function safeEqual(a, b) {
  const [x, y] = await Promise.all([sha256('eq:' + String(a)), sha256('eq:' + String(b))]);
  let diff = 0;
  for (let i = 0; i < x.length; i += 1) diff |= x.charCodeAt(i) ^ y.charCodeAt(i);
  return diff === 0;
}

/* 여섯 자리 번호 — Math.random 이 아니라 암호학적 난수 */
export function makeCode() {
  const a = new Uint32Array(1);
  crypto.getRandomValues(a);
  return String(a[0] % 1000000).padStart(6, '0');
}

const isUuid = (s) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(s || ''));
const enc = encodeURIComponent;

/* 요청 본문 — 너무 크면 읽지 않는다. JSON 이 아니면 null */
async function readJson(request, max = 20000) {
  let text = '';
  try { text = await request.text(); } catch { return null; }
  if (text.length > max) return null;
  try { const v = JSON.parse(text); return v && typeof v === 'object' ? v : null; } catch { return null; }
}

/* 로그 — 🔴 여기에는 **상태 번호와 우리가 정한 낱말만** 적는다. 메일 주소·번호·이름·생년월일·CI 를 넘기지 말 것 */
const warn = (what, detail) => console.error('[social] ' + what + (detail === undefined ? '' : ' ' + String(detail)));

/* ---------------- 학교 이메일 판정 ----------------
   돌려주는 것: { ok, email, domain, school } — school 은 표에 있을 때만, 없으면 null.
   ⚠️ 표에 없는 도메인을 학교 이름으로 **짐작하지 않는다.**
   domain 은 표에 있으면 그 표의 뿌리 도메인, 없으면 ac.kr 앞 한 마디까지(`mail.abc.ac.kr` → `abc.ac.kr`)
   — 같은 학교 학생이 메일 하위 도메인 때문에 다른 학교로 갈리지 않게. */
export function parseSchoolEmail(email, domains) {
  const clean = String(email || '').trim().toLowerCase();
  const m = clean.length <= 254 && clean.match(/^[a-z0-9._%+-]+@([a-z0-9.-]+\.[a-z]{2,})$/);
  if (!m) return { ok: false, reason: 'bad_email' };
  const domain = m[1];
  const map = (domains && domains.domains) || domains || {};
  /* 표는 뿌리 도메인으로 적혀 있다 — 하위 도메인(g.skku.edu)도 그 학교다 */
  const hit = Object.keys(map).filter((d) => domain === d || domain.endsWith('.' + d)).sort((a, b) => b.length - a.length)[0];
  const isAcKr = domain === 'ac.kr' ? false : domain.endsWith('.ac.kr');
  if (!isAcKr && !hit) return { ok: false, reason: 'not_school', domain };
  return { ok: true, email: clean, domain: hit || domain.split('.').slice(-3).join('.'), school: hit ? map[hit] : null };
}

/* 같은 편지함인가 — `a+1@…` 과 `a+2@…` 는 같은 사람에게 간다(구글 계열 학교 메일). 해시에는 꼬리표를 뗀 주소를 쓴다
   (메일은 학생이 적은 주소 그대로 보낸다). 한 편지함으로 계정을 여럿 만드는 길을 막는다. */
export const mailboxOf = (email) => String(email || '').trim().toLowerCase().replace(/\+[^@]*(?=@)/, '');
export const emailHash = (env, email) => sha256(String(env.HASH_PEPPER) + ':' + mailboxOf(email));
export const codeHash = (env, uid, code) => sha256(String(env.HASH_PEPPER) + ':code:' + uid + ':' + code);
export const ciHash = (env, ci) => sha256(String(env.HASH_PEPPER) + ':ci:' + ci);

/* 만 나이로 성인인가 — **한국 날짜** 기준(서버 시계는 UTC 다). birth 는 'YYYY-MM-DD'. 꼴이 아니면 null */
export function isAdultKST(birth, nowMs) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(birth || ''));
  if (!m) return null;
  const [by, bm, bd] = [Number(m[1]), Number(m[2]), Number(m[3])];
  if (bm < 1 || bm > 12 || bd < 1 || bd > 31) return null;
  const k = new Date(nowMs + 9 * 3600 * 1000);
  const [y, mo, d] = [k.getUTCFullYear(), k.getUTCMonth() + 1, k.getUTCDate()];
  if (by > y || by < 1900) return null;
  const age = y - by - (mo < bm || (mo === bm && d < bd) ? 1 : 0);
  return age >= ADULT_AGE;
}

/* ---------------- Supabase 와 말하기 ---------------- */
const sbUrl = (env, path) => String(env.SUPABASE_URL || '').replace(/\/+$/, '') + path;

/* 만능 열쇠로 표를 읽고 쓴다 — 🔴 **이 열쇠를 헤더에 싣는 곳은 여기와 sbRaw 둘뿐**이고 둘 다 SUPABASE_URL 로만 간다 */
const serviceHeaders = (env) => ({ apikey: env.SUPABASE_SERVICE_KEY, Authorization: 'Bearer ' + env.SUPABASE_SERVICE_KEY });
const sbRaw = (env, path, init) => fetch(sbUrl(env, path), { ...(init || {}), headers: { ...serviceHeaders(env), ...((init && init.headers) || {}) } });

async function sb(env, path, opts) {
  const o = opts || {};
  const res = await sbRaw(env, path, {
    method: o.method || 'GET',
    headers: { 'Content-Type': 'application/json', ...(o.headers || {}) },
    body: o.body === undefined ? undefined : JSON.stringify(o.body),
  });
  const text = await res.text();
  let body = null;
  try { body = text ? JSON.parse(text) : null; } catch { /* 본문이 JSON 이 아닐 수 있다 */ }
  return { ok: res.ok, status: res.status, body, text };
}
const rpc = (env, fn, args) => sb(env, '/rest/v1/rpc/' + fn, { method: 'POST', body: args || {} });
/* DB 함수가 `raise exception '낱말'` 로 멈추면 그 낱말이 message 로 온다 */
const rpcWhy = (r) => (r && r.body && typeof r.body.message === 'string' ? r.body.message : '');
const rows = (r) => (r && r.ok && Array.isArray(r.body) ? r.body : []);

/* 학생 토큰 → 계정 번호. 공개 열쇠(SUPABASE_ANON_KEY)를 따로 넣어 두었으면 그것으로, 없으면 만능 열쇠로 묻는다
   (어느 쪽이든 SUPABASE_URL 로만 간다). */
async function userOf(env, request) {
  const id = await resolveUser(
    { SUPABASE_URL: env.SUPABASE_URL, SUPABASE_ANON_KEY: env.SUPABASE_ANON_KEY || env.SUPABASE_SERVICE_KEY },
    request.headers.get('Authorization'),
  );
  return isUuid(id) ? id : null;
}

const supabaseReady = (env) => !!(env.SUPABASE_URL && env.SUPABASE_SERVICE_KEY && env.HASH_PEPPER);
const mailReady = (env) => !!(env.RESEND_API_KEY && env.MAIL_FROM);
const portoneReady = (env) => !!(env.PORTONE_API_SECRET && env.PORTONE_WEBHOOK_SECRET);

/* ---------------- 포트원 (본인확인 · 결제) ----------------
   🔴 무엇을 문서에서 확인했고 무엇을 못 했나 (2026-11-28 · developers.portone.io 의 V2 OpenAPI·안내 문서 · 포트원 서버 SDK 소스)
   확인한 것
     · 주소 https://api.portone.io · 인증 헤더 `Authorization: PortOne <V2 API 시크릿>`
     · GET /identity-verifications/{id} → status 'READY'|'VERIFIED'|'FAILED' · VERIFIED 면 verifiedCustomer 에
       name(필수) · birthDate('yyyy-MM-dd' — "포트원 V2 본인인증 건의 경우 항상 존재") · ci(본인확인 회사·계약에 따라 없을 수 있다) · verifiedAt(필수)
     · GET /payments/{paymentId} → status 'PAID' 등 일곱 가지 · amount.total(총 결제금액) · currency · customData(글자) · id
     · POST /payments/{paymentId}/cancel 본문 { reason } (reason 만 필수 · amount 를 안 주면 전액 취소)
     · 웹훅 = Standard Webhooks — 헤더 webhook-id · webhook-timestamp · webhook-signature,
       서명 = base64(HMAC-SHA256(열쇠, `${id}.${timestamp}.${본문}`)) 을 `v1,` 뒤에 · 열쇠는 `whsec_` 뒤의 base64 · 허용 시차 5분(포트원 SDK 값)
     · 웹훅 본문(2024-04-25 판) { type: 'Transaction.Paid', data: { paymentId, transactionId, storeId } }
   확인 못 한 것 (실제 포트원 계정으로 한 번도 불러 보지 않았다)
     · 브라우저 SDK 에 객체로 넘긴 customData 가 조회 응답에 **어떤 글자로** 돌아오는지(JSON 글자일 것으로 보고 읽는다 — 아니면
       '주문이 다르다'로 닫힌다 · 그때는 paymentId 를 주문 번호와 같게 주는 둘째 길이 있다)
     · 본인확인 회사마다 ci 가 실제로 오는지(안 오면 idv_failed 로 닫는다 — 1인 1계정을 못 지키므로)
     · 오류 응답의 꼴(상태 번호만 본다)
   이 묶음 밖에서는 포트원 응답을 직접 만지지 않는다 — 꼴이 바뀌면 여기만 고친다. */
const PORTONE_API = 'https://api.portone.io';
const WEBHOOK_TOLERANCE_S = 5 * 60;

export function makePortone(env) {
  const call = (path, init) => fetch(PORTONE_API + path, {
    ...(init || {}),
    headers: { Authorization: 'PortOne ' + env.PORTONE_API_SECRET, 'Content-Type': 'application/json' },
    signal: AbortSignal.timeout(10000),
  });
  const bodyOf = async (res) => { try { return await res.json(); } catch { return null; } };

  return {
    /* 본인확인 한 건 — 🔴 이름·전화번호·성별은 **여기서 버린다**(돌려주지 않는다) */
    async getIdentity(id) {
      const res = await call('/identity-verifications/' + enc(id));
      const b = res.ok ? await bodyOf(res) : null;
      if (!b || typeof b !== 'object') return { found: false, httpStatus: res.status };
      const c = (b.verifiedCustomer && typeof b.verifiedCustomer === 'object') ? b.verifiedCustomer : {};
      return {
        found: true,
        status: String(b.status || ''),
        birthDate: typeof c.birthDate === 'string' ? c.birthDate : '',
        ci: typeof c.ci === 'string' ? c.ci : '',
        verifiedAt: typeof b.verifiedAt === 'string' ? b.verifiedAt : '',
      };
    },

    /* 결제 한 건 — 주문 번호는 customData 의 orderId 에서 읽는다(앱이 결제창을 열 때 넣는다 · README 「앱이 지킬 것」) */
    async getPayment(id) {
      const res = await call('/payments/' + enc(id));
      const b = res.ok ? await bodyOf(res) : null;
      if (!b || typeof b !== 'object') return { found: false, httpStatus: res.status };
      let custom = b.customData;
      if (typeof custom === 'string') { try { custom = JSON.parse(custom); } catch { custom = null; } }
      const orderId = custom && typeof custom === 'object' && typeof custom.orderId === 'string' ? custom.orderId : '';
      return {
        found: true,
        id: String(b.id || ''),
        status: String(b.status || ''),
        total: b.amount && Number.isSafeInteger(b.amount.total) ? b.amount.total : null,
        currency: String(b.currency || ''),
        orderId,
      };
    },

    /* 결제 전액 취소 */
    async cancel(id, reason) {
      try {
        const res = await call('/payments/' + enc(id) + '/cancel', { method: 'POST', body: JSON.stringify({ reason: String(reason || '취소') }) });
        return { ok: res.ok, httpStatus: res.status };
      } catch { return { ok: false, httpStatus: 0 }; }
    },

    /* 웹훅 서명 확인 — 맞으면 본문(객체), 아니면 null. 🔴 본문은 **글자 그대로** 서명과 견준다(다시 만든 JSON 이면 안 맞는다) */
    async verifyWebhook(request) {
      const id = request.headers.get('webhook-id');
      const ts = request.headers.get('webhook-timestamp');
      const sigHeader = request.headers.get('webhook-signature');
      let raw = '';
      try { raw = await request.text(); } catch { return null; }
      if (!env.PORTONE_WEBHOOK_SECRET || !id || !ts || !sigHeader || raw.length > 65536) return null;
      /* 오래된 요청을 되받아치는 것(replay)을 막는다 */
      const age = Math.abs(Date.now() / 1000 - Number(ts));
      if (!/^\d+$/.test(ts) || !Number.isFinite(age) || age > WEBHOOK_TOLERANCE_S) return null;
      const given = String(sigHeader).split(/\s+/).map((p) => p.split(',')).filter((p) => p[0] === 'v1' && p[1]).map((p) => p[1]);
      /* 열쇠는 둘까지 동시에 살아 있을 수 있다(무중단 교체) — 쉼표로 이어 적으면 둘 다 본다. 하나라도 맞으면 통과 */
      for (const secret of String(env.PORTONE_WEBHOOK_SECRET).split(/[\s,]+/).filter(Boolean)) {
        let mine;
        try {
          /* ⚠️ 열쇠가 base64 가 아니면 atob 이 던진다 — 못 맞춘 것과 같이 닫는다(500 이면 포트원이 계속 되보낸다) */
          const keyBytes = Uint8Array.from(atob(secret.replace(/^whsec_/, '')), (c) => c.charCodeAt(0));
          const key = await crypto.subtle.importKey('raw', keyBytes, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
          const mac = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(`${id}.${ts}.${raw}`));
          mine = btoa(String.fromCharCode(...new Uint8Array(mac)));
        } catch { continue; }
        for (const sig of given) {
          if (await safeEqual(sig, mine)) {
            try { const ev = JSON.parse(raw); return ev && typeof ev === 'object' ? ev : null; } catch { return null; }
          }
        }
      }
      return null;
    },
  };
}

/* ---------------- 메일 (Resend) ----------------
   🔴 발신 주소를 코드에 박지 않는다 — SPF·DKIM 을 세운 도메인의 주소를 시크릿 MAIL_FROM 으로만 받는다(없으면 안 보낸다) */
async function sendMail(env, to, code) {
  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + env.RESEND_API_KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: env.MAIL_FROM,
        to: [to],
        subject: '[한대장] 학교 인증 번호',
        text: `한대장 학교 인증 번호는 ${code} 입니다.\n\n10분 안에 앱에 입력해 주세요. 본인이 요청하지 않았다면 이 메일은 무시해도 됩니다.`,
      }),
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) warn('mail', res.status);
    return res.ok;
  } catch { warn('mail', 'network'); return false; }
}

/* ---------------- ① 학교 메일 인증: 보내기 ---------------- */
async function verifySend(env, uid, body) {
  const parsed = parseSchoolEmail(body && body.email, DOMAINS);
  if (!parsed.ok) return json({ error: parsed.reason === 'not_school' ? 'not_school' : 'bad_email' }, 400);
  if (!mailReady(env)) return json({ error: 'mail' }, 502);          // '보내는 척'을 하지 않는다

  /* 속도 제한 — 최근 한 시간의 발송을 **이 계정 것 · 이 주소 것** 둘 다 본다
     (계정을 여럿 만들어 남의 편지함에 번호 메일을 쏟아붓는 것도 막는다) */
  const mailHash = await emailHash(env, parsed.email);
  const since = new Date(Date.now() - 3600 * 1000).toISOString();
  const recent = await sb(env,
    `/rest/v1/school_verifications?or=(user_id.eq.${uid},email_hash.eq.${mailHash})&sent_at=gte.${enc(since)}&select=user_id,email_hash,sent_at&order=sent_at.desc&limit=50`);
  if (!recent.ok) return json({ error: 'server' }, 502);
  const sent = rows(recent);
  const mine = sent.filter((r) => r.user_id === uid);
  const theirs = sent.filter((r) => r.email_hash === mailHash);
  if (mine.length >= SEND_PER_HOUR || theirs.length >= SEND_PER_HOUR) return json({ error: 'rate' }, 429);
  if (sent[0] && Date.now() - new Date(sent[0].sent_at).getTime() < SEND_GAP_MS) return json({ error: 'rate' }, 429);

  /* 번호 — 표에는 해시만. 계정 번호를 섞어 같은 번호라도 사람마다 해시가 다르다 */
  const code = makeCode();
  const ins = await sb(env, '/rest/v1/school_verifications', {
    method: 'POST',
    headers: { Prefer: 'return=minimal' },
    body: {
      user_id: uid,
      email_hash: mailHash,
      domain: parsed.domain,
      code_hash: await codeHash(env, uid, code),
      expires_at: new Date(Date.now() + CODE_TTL_MS).toISOString(),
    },
  });
  if (!ins.ok) { warn('verify insert', ins.status); return json({ error: 'server' }, 502); }
  if (!await sendMail(env, parsed.email, code)) return json({ error: 'mail' }, 502);
  return json({ ok: true });
}

/* ---------------- ① 학교 메일 인증: 확인 ---------------- */
async function verifyCheck(env, uid, body) {
  const latest = await sb(env,
    `/rest/v1/school_verifications?user_id=eq.${uid}&consumed_at=is.null&select=id,email_hash,domain,code_hash,expires_at,attempts&order=sent_at.desc&limit=1`);
  if (!latest.ok) return json({ error: 'server' }, 502);
  const row = rows(latest)[0];
  if (!row) return json({ error: 'no_code' }, 400);
  if (new Date(row.expires_at).getTime() < Date.now()) return json({ error: 'expired' }, 410);
  const tried = Number(row.attempts) || 0;
  if (tried >= CODE_MAX_ATTEMPTS) return json({ error: 'too_many' }, 429);

  /* 🔴 **먼저 한 번 썼다고 적고** 그 다음에 견준다 — 견준 뒤에 적으면 한꺼번에 여러 번 보내 다섯 번을 넘겨 찍을 수 있다.
     `attempts=eq.<읽은 값>` 조건이라 같은 순간의 다른 요청은 0행이 되어 물러난다. */
  const claim = await sb(env, `/rest/v1/school_verifications?id=eq.${Number(row.id)}&attempts=eq.${tried}`, {
    method: 'PATCH', headers: { Prefer: 'return=representation' }, body: { attempts: tried + 1 },
  });
  if (!claim.ok) return json({ error: 'server' }, 502);
  if (rows(claim).length === 0) return json({ error: 'rate' }, 429);

  const code = String((body && body.code) || '').replace(/\D/g, '');
  const good = code.length === 6 && await safeEqual(await codeHash(env, uid, code), row.code_hash);
  if (!good) return json({ error: 'wrong_code', left: CODE_MAX_ATTEMPTS - tried - 1 }, 400);

  /* 회원 행은 DB 함수가 만든다(같은 편지함으로 다른 계정이 이미 인증했으면 email_taken).
     학교 이름은 표에 있을 때만, 없으면 도메인 그대로 — 지어내지 않는다 */
  const school = (DOMAINS.domains && DOMAINS.domains[row.domain]) || row.domain;
  const done = await rpc(env, 'member_verify_mail', { p_uid: uid, p_email_hash: row.email_hash, p_domain: row.domain, p_school: school });
  if (!done.ok) {
    if (rpcWhy(done) === 'email_taken') return json({ error: 'email_taken' }, 409);
    warn('member_verify_mail', done.status);
    return json({ error: 'server' }, 502);
  }
  /* 쓴 번호는 닫는다(못 닫아도 인증은 끝났다 — 하루 뒤 만료 정리가 지운다) */
  const closed = await sb(env, `/rest/v1/school_verifications?id=eq.${Number(row.id)}`, {
    method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: { consumed_at: new Date().toISOString() },
  });
  if (!closed.ok) warn('verify consume', closed.status);
  return json({ ok: true, school });
}

/* ---------------- ② 휴대폰 본인확인 결과 ---------------- */
async function idvConfirm(env, uid, body) {
  const id = String((body && body.identityVerificationId) || '').trim();
  if (!/^[\x21-\x7e]{1,200}$/.test(id)) return json({ error: 'idv_failed' }, 400);
  if (!env.PORTONE_API_SECRET) return json({ error: 'not_configured' }, 503);

  const idv = await makePortone(env).getIdentity(id);
  if (!idv.found || idv.status !== 'VERIFIED') return json({ error: 'idv_failed' }, 400);
  const at = Date.parse(idv.verifiedAt);
  if (!Number.isFinite(at) || Math.abs(Date.now() - at) > IDV_MAX_AGE_MS) return json({ error: 'idv_failed' }, 400);
  const adult = isAdultKST(idv.birthDate, Date.now());
  if (adult === null) return json({ error: 'idv_failed' }, 400);

  /* 미성년이면 **아무것도 적지 않는다** — 식별값 해시도 DB 로 보내지 않는다(함수는 회원인지만 보고 'minor' 를 돌려준다) */
  let hash = null;
  if (adult) {
    if (!idv.ci) return json({ error: 'idv_failed', detail: 'no_ci' }, 400);   // 사람을 못 가리면 1인 1계정을 못 지킨다
    hash = await ciHash(env, idv.ci);
  }
  const r = await rpc(env, 'member_set_adult', { p_uid: uid, p_idv_hash: hash, p_adult: adult });
  if (!r.ok) {
    const why = rpcWhy(r);
    if (why === 'idv_taken') return json({ error: 'idv_taken' }, 409);
    if (why === 'not_verified') return json({ error: 'not_verified' }, 403);
    warn('member_set_adult', r.status);
    return json({ error: 'server' }, 502);
  }
  /* 🔴 응답은 성인 여부 하나뿐이다 — 이름·생년월일·전화번호·CI 를 싣지 않는다 */
  return json({ ok: true, adult: r.body === 'adult' });
}

/* ---------------- ③ 토큰 결제 확인 ----------------
   /pay/confirm 과 웹훅이 **같은 길**을 탄다. wantOrder 는 학생이 말한 주문 번호(웹훅에는 없다 — 결제가 스스로 말한 주문으로 본다).
   돌려주는 것: { http, body }
   규칙
     · 포트원이 PAID 라고 한 결제만 · 그 결제가 **이 주문의 것**일 때만(customData.orderId · 그것이 없으면 paymentId 가 주문 번호와 같다)
     · 금액은 포트원이 말한 총 결제금액 — 우리 주문 금액과의 대조는 DB 함수가 한다(다르면 주문을 실패로 닫는다)
     · 🔴 돈은 받았는데 토큰을 못 주는 결제(금액 다름 · 이미 다른 결제로 끝난 주문 · 닫힌 주문)는 **바로 취소한다**
       — 받은 채로 두면 학생 돈만 나간다. 우리 주문이 아닌 결제(not_found)는 건드리지 않는다. */
async function settlePayment(env, portone, paymentId, wantOrder) {
  const pay = await portone.getPayment(paymentId);
  if (!pay.found) return pay.httpStatus === 404 ? { http: 400, body: { error: 'not_paid' } } : { http: 502, body: { error: 'portone' } };
  if (pay.status !== 'PAID' || pay.id !== paymentId) return { http: 400, body: { error: 'not_paid' } };
  /* 이 결제가 스스로 말하는 주문 — customData.orderId 가 있으면 그것 하나만 믿고, 없을 때만 결제 번호를 주문 번호로 본다
     (둘을 다 받으면 결제 하나가 주문 둘에 걸칠 수 있다) */
  const bound = pay.orderId || pay.id;
  const orderId = wantOrder || bound;
  if (bound !== orderId) return { http: 400, body: { error: 'order_mismatch' } };

  const refuse = async (status, http, asError) => {
    const c = await portone.cancel(pay.id, '한대장 — 주문과 맞지 않는 결제 (' + status + ')');
    if (!c.ok) warn('cancel failed', c.httpStatus);          // 🔴 이 줄이 찍히면 포트원 콘솔에서 손으로 취소한다(README)
    return { http, body: asError ? { error: status, cancelled: c.ok } : { ok: true, status, cancelled: c.ok } };
  };
  if (pay.currency !== 'KRW' || pay.total === null || pay.total <= 0) {
    /* 원화가 아니거나 금액을 못 읽었다 — DB 함수에 넘길 금액이 없다. 🔴 웹훅 길에서는 **우리 주문인지부터** 본다
       (같은 포트원 상점의 다른 결제를 우리가 취소하면 안 된다). /pay/confirm 은 부르기 전에 이미 주문을 확인했다 */
    if (!wantOrder) {
      const o = await sb(env, `/rest/v1/token_orders?id=eq.${enc(orderId)}&select=id&limit=1`);
      if (!o.ok) return { http: 502, body: { error: 'server' } };
      if (!rows(o)[0]) return { http: 404, body: { error: 'not_found' } };
    }
    return refuse('amount_mismatch', 200, false);
  }

  const r = await rpc(env, 'order_paid', { p_order: orderId, p_payment: pay.id, p_amount: pay.total });
  if (!r.ok) {
    const why = rpcWhy(r);
    if (why === 'not_found') return { http: 404, body: { error: 'not_found' } };
    if (why === 'bad_status') return refuse('bad_status', 409, true);
    warn('order_paid', r.status);
    return { http: 502, body: { error: 'server' } };
  }
  const status = String(r.body || '');
  if (status === 'amount_mismatch') return refuse('amount_mismatch', 200, false);
  if (status === 'already') {
    /* 이미 끝난 주문 — 그때의 결제가 이 결제인가? 다른 결제면 두 번 낸 것이라 이번 것을 돌려준다 */
    const o = await sb(env, `/rest/v1/token_orders?id=eq.${enc(orderId)}&select=payment_id&limit=1`);
    const held = rows(o)[0];
    if (held && held.payment_id && held.payment_id !== pay.id) return refuse('duplicate', 200, false);
  }
  return { http: 200, body: { ok: true, status } };
}

async function payConfirm(env, uid, body) {
  const paymentId = String((body && body.paymentId) || '').trim();
  const orderId = String((body && body.orderId) || '').trim();
  if (!/^[\x21-\x7e]{1,200}$/.test(paymentId) || !/^[A-Za-z0-9_-]{1,80}$/.test(orderId)) return json({ error: 'bad_request' }, 400);
  if (!env.PORTONE_API_SECRET) return json({ error: 'not_configured' }, 503);

  /* 내 주문인가 — 남의 주문 번호로 부르지 못하게 */
  const o = await sb(env, `/rest/v1/token_orders?id=eq.${enc(orderId)}&select=user_id&limit=1`);
  if (!o.ok) return json({ error: 'server' }, 502);
  const order = rows(o)[0];
  if (!order) return json({ error: 'not_found' }, 404);
  if (order.user_id !== uid) return json({ error: 'order_mismatch' }, 403);

  const r = await settlePayment(env, makePortone(env), paymentId, orderId);
  return json(r.body, r.http);
}

async function payWebhook(request, env) {
  const portone = makePortone(env);
  const ev = await portone.verifyWebhook(request);
  if (!ev) return json({ error: 'signature' }, 401);          // 🔴 여기서 끝 — 아무것도 읽지도 고치지도 않는다
  /* 2024-04-25 판은 { type, data.paymentId }, 옛 판(2024-01-01)은 { status, payment_id } — 결제 완료만 본다.
     모르는 사건은 오류를 내지 않고 '받았다'로 닫는다(포트원 문서의 당부). */
  const paid = ev.type === 'Transaction.Paid' || (ev.type === undefined && ev.status === 'Paid');
  const paymentId = (ev.data && typeof ev.data.paymentId === 'string' && ev.data.paymentId) || (typeof ev.payment_id === 'string' ? ev.payment_id : '');
  if (!paid || !/^[\x21-\x7e]{1,200}$/.test(paymentId) || !env.PORTONE_API_SECRET) return json({ ok: true, ignored: true });
  const r = await settlePayment(env, portone, paymentId, null);
  /* 우리 쪽이 잠깐 탈난 것(5xx)만 실패로 답한다 — 포트원이 다시 보낸다. 나머지는 '받았다'(다시 받아도 달라질 게 없다) */
  if (r.http >= 500) return json(r.body, r.http);
  return json({ ok: true, status: r.body.status || r.body.error });
}

/* ---------------- ④ 운영자 ---------------- */
/* 저장소 경로가 우리 통의 세 갈래 안인가 — 맞으면 주소에 넣을 글자(마디마다 인코딩), 아니면 null.
   🔴 `..` · 빈 마디 · 역슬래시 · % 를 받지 않는다(다른 통·다른 폴더로 빠져나가는 길) */
export function safeStoragePath(p) {
  const s = String(p == null ? '' : p);
  if (!s || s.length > 400 || /[\\%?#\u0000-\u001f]/.test(s)) return null;
  const parts = s.split('/');
  if (parts.length < 3 || !FILE_ROOTS.includes(parts[0])) return null;
  if (parts.some((x) => !x || x === '.' || x === '..')) return null;
  return parts.map(enc).join('/');
}

/* 심사가 끝난 사진 지우기 — 한 번 더 해 보고, 그래도 안 되면 false(부른 쪽이 운영자에게 알린다) */
async function deleteFile(env, path) {
  const safe = safeStoragePath(path);
  if (!safe) { warn('delete skipped — bad path'); return false; }
  for (let i = 0; i < 2; i += 1) {
    try {
      const res = await sbRaw(env, `/storage/v1/object/${BUCKET}/${safe}`, { method: 'DELETE' });
      if (res.ok || res.status === 404) return true;       // 이미 없으면 지워진 것이다
      warn('file delete', res.status);
    } catch { warn('file delete', 'network'); }
  }
  return false;
}

async function adminFile(env, url) {
  const safe = safeStoragePath(url.searchParams.get('path'));
  if (!safe) return json({ error: 'bad_path' }, 400);
  const up = await sbRaw(env, `/storage/v1/object/${BUCKET}/${safe}`, { method: 'GET' });
  if (!up.ok) return json({ error: up.status === 404 || up.status === 400 ? 'not_found' : 'server' }, up.status === 404 || up.status === 400 ? 404 : 502);
  /* 그림만 그림으로 보여 준다 — 그 밖의 것은 브라우저가 실행하지 못하게 내려받기로 */
  const type = String(up.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
  const image = IMAGE_TYPES.includes(type);
  return new Response(up.body, {
    status: 200,
    headers: {
      'content-type': image ? type : 'application/octet-stream',
      'Content-Disposition': image ? 'inline' : 'attachment',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}

/* 신고가 가리키는 글 — 어느 표의 어느 칸인가 (0009 social_target 과 같은 갈래). 사진은 글 대신 파일 경로 */
const REPORT_TARGETS = {
  __proto__: null,
  post: { table: 'cm_posts', key: 'id', cols: ['title', 'body'] },
  comment: { table: 'cm_comments', key: 'id', cols: ['body'] },
  team_post: { table: 'team_posts', key: 'id', cols: ['title', 'body'] },
  gating_post: { table: 'gating_posts', key: 'id', cols: ['body'] },
  message: { table: 'room_messages', key: 'id', cols: ['body'] },
  board: { table: 'cm_boards', key: 'id', cols: ['name'] },
  photo: { table: 'gating_profiles', key: 'photo_id', cols: ['photo_path'] },
};

async function adminQueue(env) {
  const get = (path) => sb(env, '/rest/v1/' + path);
  const [docs, claims, boards, reports, photos, asked, stuck] = await Promise.all([
    get(`verify_docs?status=eq.pending&select=id,kind,school,dept,file_path,created_at&order=created_at.asc&limit=${QUEUE_LIMIT}`),
    get(`earn_claims?status=eq.pending&select=id,kind,ref,title,note,file_path,created_at,user_id&order=created_at.asc&limit=${QUEUE_LIMIT}`),
    get(`cm_boards?status=eq.pending&select=id,name,description,school,created_at,created_by&order=created_at.asc&limit=${QUEUE_LIMIT}`),
    get('member_reports?status=eq.open&select=id,target_type,target_id,reason,detail,created_at&order=created_at.asc&limit=1000'),
    get(`gating_profiles?photo_status=eq.pending&photo_path=not.is.null&select=photo_id,photo_path,user_id&order=updated_at.asc&limit=${QUEUE_LIMIT}`),
    get(`token_orders?status=eq.paid&refund_requested_at=not.is.null&select=id,tokens,amount_krw,paid_at,refund_requested_at,user_id&order=refund_requested_at.asc&limit=${QUEUE_LIMIT}`),
    get(`token_orders?status=eq.refunded&refund_done_at=is.null&select=id,tokens,amount_krw,paid_at,refunded_at,user_id&order=refunded_at.asc&limit=${QUEUE_LIMIT}`),
  ]);
  if (![docs, claims, boards, reports, photos, asked, stuck].every((r) => r.ok)) {
    warn('queue', [docs, claims, boards, reports, photos, asked, stuck].map((r) => r.status).join(','));
    return json({ error: 'server' }, 502);
  }

  /* 닉네임·학교 — 회원 표에서 한꺼번에(주소가 너무 길어지지 않게 60명씩) */
  const uids = [...new Set([...rows(claims).map((r) => r.user_id), ...rows(boards).map((r) => r.created_by), ...rows(photos).map((r) => r.user_id), ...rows(asked).map((r) => r.user_id), ...rows(stuck).map((r) => r.user_id)].filter(isUuid))];
  const who = new Map();
  for (let i = 0; i < uids.length; i += 60) {
    const m = await get(`members?user_id=in.(${uids.slice(i, i + 60).join(',')})&select=user_id,nickname,school`);
    for (const r of rows(m)) who.set(r.user_id, r);
  }
  const nick = (id) => (who.get(id) && who.get(id).nickname) || null;
  const school = (id) => (who.get(id) && who.get(id).school) || null;

  /* 신고 — 같은 것을 가리킨 신고는 한 줄로(가장 오래된 신고 + 건수). 처리하면 DB 함수가 함께 닫는다 */
  const groups = new Map();
  for (const r of rows(reports)) {
    const k = r.target_type + ':' + r.target_id;
    if (groups.has(k)) groups.get(k).count += 1;
    else groups.set(k, { ...r, count: 1 });
  }
  const shown = [...groups.values()].slice(0, QUEUE_LIMIT);
  const texts = new Map();
  for (const type of [...new Set(shown.map((r) => r.target_type))]) {
    const t = REPORT_TARGETS[type];
    const ids = shown.filter((r) => r.target_type === type).map((r) => Number(r.target_id)).filter(Number.isSafeInteger);
    if (!t || !ids.length) continue;
    const got = await get(`${t.table}?${t.key}=in.(${ids.join(',')})&select=${[t.key, ...t.cols].join(',')}`);
    for (const row of rows(got)) texts.set(type + ':' + row[t.key], t.cols.map((c) => row[c]).filter(Boolean).join('\n'));
  }

  /* 🔴 계정 번호(user_id)는 내보내지 않는다 — 운영자 화면에는 닉네임·학교만 */
  return json({
    docs: rows(docs).map((r) => ({ id: r.id, kind: r.kind, school: r.school, dept: r.dept, file_path: r.file_path, created_at: r.created_at })),
    claims: rows(claims).map((r) => ({ id: r.id, kind: r.kind, ref: r.ref, title: r.title, note: r.note, file_path: r.file_path, created_at: r.created_at, nickname: nick(r.user_id), school: school(r.user_id) })),
    boards: rows(boards).map((r) => ({ id: r.id, name: r.name, description: r.description, school: r.school, created_at: r.created_at, nickname: nick(r.created_by) })),
    reports: shown.map((r) => {
      const text = texts.get(r.target_type + ':' + r.target_id) || '';
      const out = { id: r.id, target_type: r.target_type, target_id: r.target_id, reason: r.reason, detail: r.detail, created_at: r.created_at, count: r.count, excerpt: text.slice(0, 200) };
      if (r.target_type === 'photo') out.file_path = text || null;       // 사진 신고는 글 대신 파일 — /admin/file 로 본다
      return out;
    }),
    photos: rows(photos).map((r) => ({ photo_id: r.photo_id, file_path: r.photo_path, nickname: nick(r.user_id), school: school(r.user_id) })),
    /* 🔴 토큰은 거뒀는데 결제 취소가 확인되지 않은 것(stuck)을 맨 위에 — 학생 돈이 묶여 있다. 그 다음 학생이 요청한 환불.
       돌려주는 것은 운영자가 /admin/refund 로(그때 토큰이 남았는지 DB 가 다시 본다) */
    refunds: [...rows(stuck).map((r) => ({ ...r, stuck: true, at: r.refunded_at })), ...rows(asked).map((r) => ({ ...r, stuck: false, at: r.refund_requested_at }))]
      .map((r) => ({ order_id: r.id, tokens: r.tokens, amount_krw: r.amount_krw, paid_at: r.paid_at, created_at: r.at, stuck: r.stuck, nickname: nick(r.user_id), school: school(r.user_id) })),
  });
}

/* DB 함수가 멈춘 까닭 → 응답 */
function adminRpcError(r, name) {
  const why = rpcWhy(r);
  if (why === 'not_found') return json({ error: 'not_found' }, 404);
  if (why === 'already_answered') return json({ error: 'already_answered' }, 409);
  if (why === 'bad_action') return json({ error: 'bad_action' }, 400);
  warn(name, r.status);
  return json({ error: 'server' }, 502);
}

/* 심사 한 건 — DB 함수를 부르고, 함수가 사진 경로를 돌려주면 **그 사진을 지운다** */
async function adminReview(env, fn, args) {
  const r = await rpc(env, fn, args);
  if (!r.ok) return adminRpcError(r, fn);
  if (typeof r.body === 'string' && r.body) {
    /* 🔴 심사는 이미 끝났다(되돌릴 수 없다) — 사진을 못 지웠으면 그 사실을 숨기지 않는다. 운영자가 Supabase 화면에서 지운다(README) */
    if (!await deleteFile(env, r.body)) return json({ error: 'file_not_deleted', path: r.body }, 502);
  }
  return json({ ok: true });
}

async function adminRefund(env, body) {
  const orderId = String((body && body.order_id) || '').trim();
  if (!/^[A-Za-z0-9_-]{1,80}$/.test(orderId)) return json({ error: 'bad_request' }, 400);
  const r = await rpc(env, 'order_refund', { p_order: orderId });
  if (!r.ok) return adminRpcError(r, 'order_refund');
  const status = String(r.body || '');
  /* 🔴 토큰을 거둔 것('refunded')일 때만 돈을 돌려준다 — 이미 쓴 토큰('used')·결제 전('not_paid')에는 취소하지 않는다.
     'not_paid' 는 '앞서 누른 환불이 토큰만 거두고 끊긴 주문'일 수도 있다(응답이 늦어 다시 눌렀다) — 주문을 다시 읽어 그 일을 이어서 끝낸다 */
  if (status !== 'refunded' && status !== 'not_paid') return json({ ok: true, status });
  const o = await sb(env, `/rest/v1/token_orders?id=eq.${enc(orderId)}&select=payment_id,status,refund_done_at&limit=1`);
  const order = rows(o)[0];
  if (!order) return json({ error: status === 'refunded' ? 'cancel_failed' : 'server', status }, 502);
  if (order.status !== 'refunded') return json({ ok: true, status });
  if (order.refund_done_at) return json({ ok: true, status: 'refunded' });
  if (!order.payment_id || !env.PORTONE_API_SECRET) return json({ error: 'cancel_failed', status: 'refunded' }, 502);
  /* 토큰은 이미 거뒀다 — 취소가 확인되지 않으면 성공이라 하지 않는다. 취소 호출이 실패해도 이미 취소된 결제일 수 있어(앞 번 · 동시에 누름) 결제사에 한 번 묻는다 */
  const po = makePortone(env);
  const gone = async () => { try { const p = await po.getPayment(order.payment_id); return p.found && p.status === 'CANCELLED'; } catch { return false; } };
  if (status !== 'not_paid' || !await gone()) {
    const c = await po.cancel(order.payment_id, '한대장 — 운영자 환불');
    if (!c.ok && !await gone()) { warn('refund cancel', c.httpStatus); return json({ error: 'cancel_failed', status: 'refunded' }, 502); }
  }
  const mark = await sb(env, `/rest/v1/token_orders?id=eq.${enc(orderId)}`, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: { refund_done_at: new Date().toISOString() } });
  if (!mark.ok) warn('refund mark', mark.status);   // 목록에 한 번 더 남을 뿐이다 — 다시 누르면 결제사에 물어 끝낸다
  return json({ ok: true, status: 'refunded' });
}

const idOf = (v) => (Number.isSafeInteger(v) && v > 0 ? v : (typeof v === 'string' && /^\d{1,15}$/.test(v) ? Number(v) : null));
const reasonOf = (v) => (v == null ? '' : String(v).slice(0, 200));
const REPORT_ACTIONS = ['none', 'hide', 'suspend7', 'suspend30', 'ban'];

async function admin(request, env, url, path) {
  /* 🔴 열쇠가 설정되지 않았으면 아무도 못 들어온다(빈 글자끼리 '같다'가 되지 않게) */
  const given = request.headers.get('x-admin-key') || '';
  if (!env.ADMIN_KEY || !given || !await safeEqual(given, env.ADMIN_KEY)) return json({ error: 'unauthorized' }, 401);
  if (!supabaseReady(env)) return json({ error: 'not_configured' }, 503);

  if (request.method === 'GET') {
    if (path === '/admin/queue') return adminQueue(env);
    if (path === '/admin/file') return adminFile(env, url);
    return json({ error: 'not_found' }, 404);
  }
  if (request.method !== 'POST') return json({ error: 'method' }, 405);
  const body = await readJson(request);
  if (!body) return json({ error: 'bad_request' }, 400);

  if (path === '/admin/refund') return adminRefund(env, body);
  if (path === '/admin/report') {
    const id = idOf(body.id);
    if (id === null || !REPORT_ACTIONS.includes(body.action)) return json({ error: id === null ? 'bad_request' : 'bad_action' }, 400);
    return adminReview(env, 'mod_resolve', { p_report: id, p_action: body.action });
  }
  if (path === '/admin/photo') {
    const id = idOf(body.photo_id);
    if (id === null || typeof body.ok !== 'boolean') return json({ error: 'bad_request' }, 400);
    return adminReview(env, 'gating_photo_review', { p_photo: id, p_ok: body.ok });
  }
  const fn = { '/admin/doc': 'verify_doc_review', '/admin/claim': 'claim_review', '/admin/board': 'board_review' }[path];
  if (!fn) return json({ error: 'not_found' }, 404);
  const id = idOf(body.id);
  if (id === null || typeof body.ok !== 'boolean') return json({ error: 'bad_request' }, 400);
  const args = { p_id: id, p_ok: body.ok, p_reason: reasonOf(body.reason) };
  /* 서류 확인 — 운영자가 사진을 보고 바로잡은 학교 이름(없으면 null = 학생이 적은 그대로). 학생이 적는 칸은 자유 글자라
     「한국외대」처럼 적히면 같은 학교인데 게시판이 갈라진다(2026-11-30 독립 리뷰 16번). DB 함수가 인자 넷을 이름으로 받는다. */
  if (path === '/admin/doc') {
    const school = body.school == null ? '' : String(body.school).trim().slice(0, 40);
    args.p_school = school.length >= 2 ? school : null;
  }
  return adminReview(env, fn, args);
}

/* ---------------- ⑤ 매칭: 짝 고르기 (순수 함수) ----------------
   requests : [{ id, user_id, school, dept, gender, headcount, want_school, when_pref, status, created_at }]
   blocks   : [{ blocker, blocked }]
   recent   : [{ user_a, user_b }]  — 최근 30일 안에 이미 짝이 됐던 둘
   max      : 이만큼 고르면 멈춘다(없으면 끝까지) — 먼저 온 순서로 고르므로 앞의 max 쌍은 끝까지 고른 것과 같다
   avoids   : [{ user_id, avoid }]   — 과팅 프로필의 「피하기」('none' · 'dept' · 'school' — 0014 · 재설계 R10 · GT-13)
   돌려주는 것: [[idA, idB], …]  (created_at 순 · 결정적)

   규칙 (2026-09-21 개발자 결정 — 0013 머리말 ③)
     · 성별이 다르다 (남↔여만)
     · 학과가 다르거나 학교가 다르다 (같은 학교 같은 과끼리는 과팅이 아니다)
     · 인원 차가 1 이하
     · 희망 범위 양방향: 'same' 이면 상대 학교가 내 학교와 같아야 한다
     · 서로 차단한 사이 · 최근 짝이었던 사이는 제외
     · 🔴 피하는 사이는 제외(GT-13 · D22) — 같은 학교이고 둘 중 하나가 「같은 학교 피하기」(같은 학과 피하기는 같은 학교 같은 과라 위 규칙이 이미 뺀다).
       DB 의 확정 함수(gating_commit_match)도 한 번 더 막는다(avoided)
     · 점수: 인원이 같으면 +2 · 학교가 같으면 +1 · 희망 시간대가 같으면 +1(둘 다 '협의' 는 0).
       먼저 온 요청부터 가장 점수 높은 짝을 고른다 */
export function pairRequests(requests, blocks, recent, max, avoids) {
  const list = (requests || []).filter((r) => r && r.status !== 'cancelled' && r.status !== 'matched' && r.status !== 'expired')
    .slice().sort((a, b) => String(a.created_at).localeCompare(String(b.created_at)) || (a.id - b.id));
  const pairKey = (a, b) => [a, b].sort().join('|');
  const blocked = new Set((blocks || []).map((b) => pairKey(b.blocker, b.blocked)));
  const seen = new Set((recent || []).map((m) => pairKey(m.user_a, m.user_b)));
  const avoidOf = new Map((avoids || []).filter((x) => x && x.user_id).map((x) => [x.user_id, x.avoid || 'none']));
  const used = new Set();
  const out = [];
  for (const a of list) {
    if (max && out.length >= max) break;
    if (used.has(a.id)) continue;
    let best = null, bestScore = -1;
    for (const b of list) {
      if (b.id === a.id || used.has(b.id)) continue;
      if (!a.user_id || !b.user_id || a.user_id === b.user_id) continue;
      if (!a.gender || !b.gender || a.gender === b.gender) continue;
      const sameSchool = !!a.school && a.school === b.school;
      if (sameSchool && (a.dept || '') === (b.dept || '')) continue;
      if (sameSchool && (avoidOf.get(a.user_id) === 'school' || avoidOf.get(b.user_id) === 'school')) continue;
      if (Math.abs((a.headcount || 0) - (b.headcount || 0)) > 1) continue;
      if (a.want_school === 'same' && !sameSchool) continue;
      if (b.want_school === 'same' && !sameSchool) continue;
      const k = pairKey(a.user_id, b.user_id);
      if (blocked.has(k) || seen.has(k)) continue;
      const sameWhen = !!a.when_pref && a.when_pref !== 'any' && a.when_pref === b.when_pref;
      const score = ((a.headcount === b.headcount) ? 2 : 0) + (sameSchool ? 1 : 0) + (sameWhen ? 1 : 0);
      if (score > bestScore) { best = b; bestScore = score; }
    }
    if (best) { used.add(a.id); used.add(best.id); out.push([a.id, best.id]); }
  }
  return out;
}

/* 표를 끝까지 읽는다 — Supabase 는 한 번에 1,000행까지만 준다(더 달라고 해도 조용히 자른다).
   돌려주는 것: { ok, rows, truncated } — truncated 면 **다 못 읽은 것**이다(부른 쪽이 멈춘다) */
async function readAll(env, path, maxPages) {
  const out = [];
  for (let page = 0; page < maxPages; page += 1) {
    const r = await sb(env, `/rest/v1/${path}&limit=1000&offset=${page * 1000}`);
    if (!r.ok) return { ok: false, rows: out, truncated: false, status: r.status };
    const got = rows(r);
    out.push(...got);
    if (got.length < 1000) return { ok: true, rows: out, truncated: false };
  }
  return { ok: true, rows: out, truncated: true };
}

async function runMatch(env, result) {
  const reqs = await sb(env, `/rest/v1/gating_requests?status=eq.waiting&select=id,user_id,school,dept,gender,headcount,want_school,when_pref,status,created_at&order=created_at.asc&limit=${REQUEST_READ_LIMIT}`);
  if (!reqs.ok) { result.errors.push('requests:' + reqs.status); return; }
  const waiting = rows(reqs);
  const uids = [...new Set(waiting.map((r) => r.user_id).filter(isUuid))];
  if (uids.length < 2) return;

  /* 차단 — 대기 중인 사람이 **건** 차단을 전부 읽는다(짝이 될 둘은 모두 대기 중이라 이것으로 양방향이 다 잡힌다).
     🔴 다 못 읽었으면 이번 회차는 맺지 않는다 — 차단한 사람과 1:1 방이 열리는 것보다 한 회차 쉬는 쪽이 낫다 */
  const blocks = [];
  for (let i = 0; i < uids.length; i += 100) {
    const b = await readAll(env, `member_blocks?blocker=in.(${uids.slice(i, i + 100).join(',')})&select=blocker,blocked&order=id.asc`, 4);
    if (!b.ok || b.truncated) { result.errors.push(b.ok ? 'blocks:truncated' : 'blocks:' + b.status); return; }
    blocks.push(...b.rows);
  }
  const since = new Date(Date.now() - REMATCH_DAYS * 86400 * 1000).toISOString();
  const recent = await readAll(env, `gating_matches?created_at=gte.${enc(since)}&select=user_a,user_b&order=id.asc`, 5);
  if (!recent.ok || recent.truncated) { result.errors.push(recent.ok ? 'matches:truncated' : 'matches:' + recent.status); return; }

  /* 피하기(GT-13) — 대기 중인 사람의 과팅 프로필 「피하기」를 읽는다. 🔴 다 못 읽었으면 이번 회차는 맺지 않는다(차단과 같은 원칙) */
  const avoids = [];
  for (let i = 0; i < uids.length; i += 100) {
    const g = await readAll(env, `gating_profiles?user_id=in.(${uids.slice(i, i + 100).join(',')})&select=user_id,avoid&order=user_id.asc`, 2);
    if (!g.ok || g.truncated) { result.errors.push(g.ok ? 'avoids:truncated' : 'avoids:' + g.status); return; }
    avoids.push(...g.rows);
  }

  const pairs = pairRequests(waiting, blocks, recent.rows, MATCH_PER_TICK, avoids);
  result.proposed = pairs.length;
  for (const [a, b] of pairs) {
    /* 확정은 DB 함수 하나에 맡긴다(원자적 · 방을 열고 두 요청을 닫는다) */
    const c = await rpc(env, 'gating_commit_match', { a, b });
    if (c.ok) result.committed += 1;
    /* 그새 다른 회차가 맺었거나(already_matched) 읽은 뒤에 「피하기」를 켠 짝(avoided)은 고장이 아니다 — 건너뛴다(남은 요청은 다음 회차에) */
    else if (!['already_matched', 'avoided'].includes(rpcWhy(c))) result.errors.push(`commit ${a}-${b}:${c.status}`);
  }
}

/* 이 예약이 무엇인가 — 먼저 글자로, 글자가 우리가 적은 것과 다르게 넘어오면 **시각**으로 한 번 더 본다
   (Cloudflare 가 요일 이름을 어떤 글자로 넘기는지는 실제로 돌려 보지 못했다 — 글자만 믿으면 매칭이 조용히 영영 안 돈다) */
export function cronKind(event) {
  const cron = event && event.cron;
  if (cron === DROP_CRON) return 'drop';
  if (cron === BEST_CRON) return 'best';
  if (cron === EXPIRY_CRON) return 'expiry';
  const t = event && Number.isFinite(event.scheduledTime) ? new Date(event.scheduledTime) : null;
  if (t && (t.getUTCDay() === 2 || t.getUTCDay() === 5) && t.getUTCHours() === 12 && t.getUTCMinutes() === 0) return 'drop';
  if (t && t.getUTCHours() === 19 && t.getUTCMinutes() === 17) return 'best';
  return 'expiry';
}

/* 예약 실행 — kind: 'expiry'(만료 정리) · 'drop'(만료 정리 → 매칭) · 'best'(인기 글) */
export async function runScheduled(env, kind) {
  const result = { kind, team: false, gating: false, proposed: 0, committed: 0, best: null, errors: [] };
  if (!supabaseReady(env)) { result.errors.push('not_configured'); return result; }
  try {
    if (kind === 'best') {
      const min = Number.parseInt(env.BEST_MIN_LIKES, 10);
      const b = await rpc(env, 'run_best_posts', { p_min_likes: Number.isFinite(min) && min > 0 ? min : BEST_MIN_LIKES_DEFAULT });
      if (b.ok) result.best = Number(b.body) || 0; else result.errors.push('best:' + b.status);
      return result;
    }
    const [team, gating] = await Promise.all([rpc(env, 'team_run_expiry', {}), rpc(env, 'gating_run_expiry', {})]);
    result.team = team.ok; result.gating = gating.ok;
    if (!team.ok) result.errors.push('team_expiry:' + team.status);
    if (!gating.ok) result.errors.push('gating_expiry:' + gating.status);
    if (kind === 'drop') await runMatch(env, result);
  } catch (e) { result.errors.push('crash:' + ((e && e.name) || 'error')); }
  return result;
}

/* ---------------- 요청 처리 ---------------- */
const STUDENT_ROUTES = {
  __proto__: null,
  '/verify/send': verifySend,
  '/verify/check': verifyCheck,
  '/idv/confirm': idvConfirm,
  '/pay/confirm': payConfirm,
};

async function route(request, env) {
  const url = new URL(request.url);
  const path = url.pathname.replace(/\/+$/, '') || '/';

  /* 포트원이 부르는 곳 — 브라우저가 아니라 Origin 이 없다. 출처 대신 **서명**으로 확인한다 */
  if (path === '/pay/webhook') {
    if (request.method !== 'POST') return json({ error: 'method' }, 405);
    return payWebhook(request, env);
  }
  /* 앱·관리자 화면이 아닌 곳에서 브라우저로 온 요청은 받지 않는다 */
  const origin = request.headers.get('Origin');
  if (origin && !ALLOWED_ORIGINS.includes(origin)) return json({ error: 'origin' }, 403);

  if (path === '/health' && request.method === 'GET') {
    return json({ ok: true, configured: { supabase: supabaseReady(env), mail: mailReady(env), portone: portoneReady(env), admin: !!env.ADMIN_KEY } });
  }
  if (path.startsWith('/admin/')) return admin(request, env, url, path);

  const handler = STUDENT_ROUTES[path];
  if (!handler) return json({ error: 'not_found' }, 404);
  if (request.method !== 'POST') return json({ error: 'method' }, 405);
  if (!supabaseReady(env)) return json({ error: 'not_configured' }, 503);
  const uid = await userOf(env, request);
  if (!uid) return json({ error: 'login' }, 401);
  return handler(env, uid, await readJson(request));
}

export default {
  async fetch(request, env) {
    const cors = corsHeaders(request);
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    let res;
    try { res = await route(request, env); } catch (e) {
      /* 🔴 오류의 **이름만** 적는다 — 메시지에는 요청 본문 조각이 섞일 수 있다 */
      warn('crash', (e && e.name) || 'error');
      res = json({ error: 'server' }, 500);
    }
    for (const [k, v] of Object.entries(cors)) res.headers.set(k, v);
    return res;
  },

  async scheduled(event, env, ctx) {
    ctx.waitUntil(runScheduled(env, cronKind(event)).then((r) => {
      if (r.errors.length) warn('cron ' + r.kind, r.errors.join(' | '));
      return r;
    }));
  },
};
