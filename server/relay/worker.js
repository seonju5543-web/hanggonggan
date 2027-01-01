/* ============================================================
   막힌 게시판 중계 (2027-01-01 개발자 결정 — "Cloudflare 중계 먼저 시험, 안 되면 이 컴퓨터 예약 실행")

   왜 — 수집 로봇은 GitHub 서버에서 도는데, 몇몇 학교·재단 사이트는 **GitHub 서버에서만** 연결이 안 된다
   (fetch 도 진짜 브라우저도 시간 초과 · 같은 날 한국에서는 바로 열린다 · 왜 안 닿는지는 확인하지 못했다).
   로봇이 그 게시판만 이 서버에 "대신 받아 달라"고 부탁한다. 저장·감사·리포트는 로봇 그대로다.

   🔴 아무 주소나 받아 주는 서버(열린 프록시)가 되지 않게 세 겹:
     ① 열쇠(RELAY_KEY · 시크릿)가 맞는 요청만  ② hosts.json 에 적힌 사이트의 https 주소만  ③ 넘겨 보내기(3xx)도 그 목록 안에서만.
   읽기(GET)만 한다 · 쿠키를 넘기지 않는다 · 학교에 보내는 머리말은 로봇이 보낸 것 가운데 넷뿐(collector/http-headers.mjs — 연락처 From 포함 ·
   Cloudflare 가 제 머리말을 덧붙일 수 있다).
   🔴 봇 확인 화면(한양대 Cloudflare 확인 등)을 넘는 데 쓰지 않는다 — 그런 곳은 목록에 넣지 않는다.
   ============================================================ */
import cfg from './hosts.json' with { type: 'json' };

const ALLOW = new Set(cfg.hosts.map((h) => h.host));
const PASS = ['user-agent', 'from', 'accept', 'accept-language'];   // 학교로 넘기는 머리말 — 이 밖은 안 넘긴다(열쇠·쿠키가 새지 않게)
const UPSTREAM_MS = 8000;   // 넘겨 보내기까지 **통틀어** 8초 — 로봇의 가장 짧은 시한(가볍게 한 번 10초 · source-health LIGHT_FETCH)보다 짧게. 로봇이 먼저 끊으면 리포트가 중계 탓인지 학교 탓인지 못 가른다(리뷰 M-2)
const MAX_HOPS = 4;

/* 받아 줄 주소인가 — 목록의 사이트 · https · 포트·아이디 없음. 아니면 null */
export function allowed(raw) {
  try {
    const u = new URL(raw);
    return u.protocol === 'https:' && !u.port && !u.username && !u.password && ALLOW.has(u.hostname) ? u : null;
  } catch { return null; }
}

/* 열쇠 비교 — 걸린 시간으로 글자를 맞혀 가지 못하게 해시끼리 끝까지 견준다 */
async function sameKey(a, b) {
  const enc = new TextEncoder();
  const [x, y] = (await Promise.all([a, b].map((s) => crypto.subtle.digest('SHA-256', enc.encode(String(s)))))).map((d) => new Uint8Array(d));
  let diff = 0;
  for (let i = 0; i < x.length; i += 1) diff |= x[i] ^ y[i];
  return diff === 0;
}

const own = (msg, status) => new Response(msg, { status, headers: { 'x-relay': 'error', 'cache-control': 'no-store' } });   // 중계가 스스로 한 답(학교의 답이 아니다)

export default {
  async fetch(req, env) {
    const here = new URL(req.url);
    if (req.method !== 'GET') return own('GET only', 405);
    if (!env.RELAY_KEY || !(await sameKey(req.headers.get('x-relay-key') || '', env.RELAY_KEY))) return own('key', 401);
    let u = allowed(here.searchParams.get('u'));
    if (!u) return own('not on the list', 403);
    const headers = {};
    for (const h of PASS) { const v = req.headers.get(h); if (v) headers[h] = v; }
    try {
      const signal = AbortSignal.timeout(UPSTREAM_MS);
      for (let hop = 0; hop < MAX_HOPS; hop += 1) {
        const r = await fetch(u.href, { headers, redirect: 'manual', signal });
        const loc = r.status >= 300 && r.status < 400 ? r.headers.get('location') : null;
        if (loc) {
          u = allowed(new URL(loc, u).href);
          if (!u) return own('redirect off the list', 403);
          continue;
        }
        /* 520~530 은 학교가 아니라 Cloudflare 가 '거기 못 닿았다'며 만든 답일 수 있다 — 학교의 답으로 적지 않는다(리뷰 M-4) */
        if (r.status >= 520 && r.status <= 530) return own(`upstream: HTTP ${r.status}`, 502);
        const out = new Headers({ 'x-relay': 'upstream', 'x-relay-final-url': u.href, 'cache-control': 'no-store' });
        const ct = r.headers.get('content-type');
        if (ct) out.set('content-type', ct);
        return new Response(r.body, { status: r.status, headers: out });
      }
      return own('too many redirects', 508);
    } catch (e) {
      return own(`upstream: ${e && e.name ? e.name : 'error'}`, 504);   // 여기서도 못 닿았다 — 로봇 리포트에 그대로 적힌다
    }
  },
};
