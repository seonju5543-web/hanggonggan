/* ============================================================
   robots.txt 존중 — 공공·재단 게시판을 읽기 전에 그 사이트가 막아 둔 길인지 본다 (2026-09-29 · 4차 리서치)
   왜 — 국내 판례는 접근 제한 조치(robots.txt 등)를 깨고 긁은 것을 불법행위로 본다. 학교 게시판은 계약 관계가 있어
   지금까지처럼 읽고, 새로 넓힌 공공·재단 출처는 여기서 한 번 묻는다.
   규칙 — User-agent: * 묶음의 Disallow 만 본다(우리 UA 이름은 http-headers.mjs 의 것) · 사이트마다 한 번만 받는다 ·
   robots.txt 를 못 받으면(없음·오류) **읽어도 된다**고 본다(대부분의 사이트가 파일이 없다 — 막힌 것과 없는 것은 다르다).
   🔴 누가 묻나 (2026-10-05 점검 api-13 · 지금 정책 유지로 정함 — 바꾸는 것은 법적 위험 판단이라 개발자 결정):
      · **대외활동·재단 출처는 학교 사이트에 있어도** robots.txt 를 지킨다(collect.mjs 의 `isAct || isExt` 조건 — 출처 줄의 역할로 가른다)
      · 학교 **장학 게시판**(collect.mjs role scholarship)과 **교내 소식 게시판**(collect-news.mjs)은 묻지 않는다 — 같은 학교라도 역할이 다르다.
      · **활동 포스터 사본**(collector/act-posters.mjs)은 글 하나의 **그 주소**(그 글 화면·같은 주소의 그림)를 묻지 않는다 — 학교 사이트 주소(2026-12-02)에 이어
        공공·재단 사이트도(2026-12-03 개발자 결정 "얘네도 똑같은 워크플로"). 다른 주소(바깥 사이트 그림·넘어간 곳)는 묻는다 — 넘어가기는 넘어가기 전에 묻는다. 목록을 읽는 수집기의 갈림은 그대로다(포스터 로봇은 글 하나와 그 그림만 연다).
        스위치 activity-config posterRobots: "school-own"(학교만) · "all"(모두 묻기) — 지금 규칙으로 물어야 하는 곳에서 묻지 않고 받았던 포스터는 내리고 다시 본다.
      관문 health-gates/qfeeds.mjs ⑫ 가 이 갈림을 잰다. 한쪽으로 맞추려면 이 줄과 그 관문을 같이 고친다.
   ============================================================ */
import { FETCH_HEADERS } from './http-headers.mjs';

/** robots.txt 본문을 `*` 묶음의 Disallow 접두 목록으로. Allow 는 더 긴 것이 이긴다(구글 해석과 같다). */
export function parseRobots(txt) {
  const groups = [];
  let cur = null;
  for (const raw of String(txt || '').split(/\r?\n/)) {
    const line = raw.replace(/#.*$/, '').trim();
    if (!line) continue;
    const m = line.match(/^([A-Za-z-]+)\s*:\s*(.*)$/);
    if (!m) continue;
    const key = m[1].toLowerCase(); const val = m[2].trim();
    if (key === 'user-agent') {
      if (!cur || cur.closed) { cur = { agents: [], disallow: [], allow: [], closed: false }; groups.push(cur); }
      cur.agents.push(val.toLowerCase());
    } else if (cur && (key === 'disallow' || key === 'allow')) {
      cur.closed = true;
      if (val) cur[key].push(val);
    }
  }
  const star = groups.filter((g) => g.agents.includes('*'));
  return { disallow: star.flatMap((g) => g.disallow), allow: star.flatMap((g) => g.allow) };
}

/* 규칙 하나 → 정규식. `*` 는 아무 글자(0개 이상) · 끝의 `$` 는 '여기서 끝' · 나머지는 앞부분 일치 (구글 해석과 같다).
   🔴 첫 별표에서 잘라 앞부분만 보던 옛 방식은 `Disallow: /*down*` 을 `Disallow: /` 로 읽어 사이트 전체를 막았다(2026-10-04 · 출처 넷이 ⛔). */
const ruleRe = (r) => new RegExp('^' + r.replace(/\$$/, '').replace(/[.+?^{}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*') + (r.endsWith('$') ? '$' : ''));
/** pathname 은 경로 + 물음표 뒤(`/a/subview.do?enc=…`) — robots.txt 규칙은 물음표 뒤까지 본다 */
export function allowedByRules(rules, pathname) {
  const p = pathname || '/';
  const hit = (list) => list.filter((r) => ruleRe(r).test(p)).sort((a, b) => b.length - a.length)[0] || '';
  const d = hit(rules.disallow); const a = hit(rules.allow);
  if (!d) return true;
  return a.length >= d.length;
}

const cache = new Map();   // origin → rules | null(못 받음)
export async function robotsAllows(url, fetchImpl = fetch) {
  let u; try { u = new URL(url); } catch { return true; }
  if (!cache.has(u.origin)) {
    let rules = null;
    try {
      const r = await fetchImpl(`${u.origin}/robots.txt`, { headers: FETCH_HEADERS, signal: AbortSignal.timeout(8000), redirect: 'follow' });
      if (r.ok && /text/i.test(r.headers.get('content-type') || 'text/plain')) rules = parseRobots(await r.text());
    } catch { rules = null; }
    cache.set(u.origin, rules);
  }
  const rules = cache.get(u.origin);
  return rules ? allowedByRules(rules, u.pathname + u.search) : true;
}
