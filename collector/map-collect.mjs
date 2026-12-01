#!/usr/bin/env node
/* 학생지도 — 대학가 가게 모으기 로봇 (2026-11-29 개발자 지시 · 계획서 docs/designs/student-map-plan.md)

   학교마다: 정문 좌표 → 가까운 역(대학가 구역의 기준점) → 갈래(카페·맛집·술집 — 11-29 「과팅 장소」를 빼고 「맛집」)별 가게 후보 →
   가게마다 블로그·카페 글 발췌 → 특징 꼬리표·요약·처음 점수(map-places.js 한 곳) → data/map/<학교키>.json

   🔴 쓰는 곳은 **정식 검색 API 뿐**이다(NAVER API HUB — 지역·블로그·카페글 검색 · 열쇠 NAVER_CLIENT_ID/SECRET).
      네이버 지도·카카오맵의 장소 화면(별점·방문자 리뷰)은 긁지 않는다 — 두 곳 모두 robots.txt 가 AI 수집을 금지한다(11-25 확인).
   🔴 글 전문을 받아 쌓지 않는다 — API 가 주는 짧은 발췌에서 꼬리표 근거 한 마디(80자 이하)와 원글 링크만 남긴다.
   🔴 지어내지 않는다 — 꼬리표는 서로 다른 글 2건 이상에서 확인된 것만 · 근거가 없으면 요약도 없다(map-places.js).
   🔴 학교 하나가 0곳이면 옛 파일을 덮지 않는다(검색이 막힌 날 지도가 비지 않게).
   🔴 전체 예산(MAP_COLLECT_MS) 안에 스스로 끝낸다 · 학교는 refreshDays 가 지난 것부터 · 검색 상한 searchMax.
   돈: 네이버 검색 API 는 무료(하루 25,000회) — 유료 호출 없음.

   실행: node collector/map-collect.mjs [--school=학교] [--all] [--dry]
   워크플로: .github/workflows/map-collect.yml (push-to-run collector/run-map.txt) */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';
import { makeBudget } from './harvest-budget.mjs';

const require = createRequire(import.meta.url);
const MP = require('../map-places.js');
const { mapFileFor, noticeFileKey } = require('../match-engine.js');
const SERVED_SCHOOLS = require('../match-engine.js').SERVED_SCHOOLS;   // 수집 학교 목록 한 곳(앱·알림·발행 공용)

export const PROBE_KINDS = ['local', 'blog', 'cafearticle', 'webkr'];
export const SEARCH_BASE = process.env.MAP_SEARCH_BASE || 'https://naverapihub.apigw.ntruss.com/search/v1/';
const NOTE = '학생지도 가게 파일 — 로봇(collector/map-collect.mjs)이 정식 검색 API(지역·블로그·카페글)로 모아 map-places.js 규칙으로 매긴다. 꼬리표는 서로 다른 글 2건 이상에서 확인된 특징만 · 학생 평가가 아니라 공개 리뷰로 매긴 처음 점수. 손으로 고치지 말 것 — 다음 실행이 다시 쓴다.';
const GATE_NEAR_M = 400;      // 이 안이면 「정문 앞」
const ZONE_NEAR_M = 900;      // 역에서 이 안이면 그 역 구역
const PER_CAT_CANDIDATES = 50;   // KEEP(50)만큼 — 하위 칩으로 좁혀도 남게(11-30)
const STATIONS_MAX = 6;
const ANCHORS_MAX = 3;        // 지역 검색에 붙이는 역 이름 수(학교 이름 + 역 셋)

/* ── 순수 함수 ──────────────────────────────────────────────────────── */
/** 지역 검색 좌표 — 지금 API 는 WGS84 × 1e7 정수 글자("1270621767"). 옛 카텍 좌표나 국내 밖이면 null(지어 붙이지 않는다) */
export function toLatLng(mapx, mapy) {
  const x = Number(mapx), y = Number(mapy);
  if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
  if (!(x > 1e8 && y > 1e7)) return null;
  const lng = x / 1e7, lat = y / 1e7;
  if (lat < 33 || lat > 39 || lng < 124 || lng > 132) return null;
  return { lat: Math.round(lat * 1e6) / 1e6, lng: Math.round(lng * 1e6) / 1e6 };
}
/** 「공릉역 7호선」 → 「공릉역」 · 역이 아니면 '' */
export function stationName(title) {
  const t = MP.clean(title).replace(/\(.*?\)/g, ' ').trim();
  const m = /^(\S+?역)(?:\s|$)/.exec(t) || /(\S+역)/.exec(t);
  return m ? m[1] : '';
}
/** 주소에서 동·가·읍·면 이름 — 블로그 검색어를 그 동네로 좁힌다 */
export function dongOf(address) {
  /* 「○○가」는 숫자가 붙은 것만(종로3가) — 아무 「…가」나 집으면 「기차가 쪽」 같은 구역이 생긴다(11-30 첫 수집 과기대) */
  const m = /\s(\S+?(?:동|\d+가|읍|면))(?:\s|\d|$)/.exec(' ' + String(address || ''));
  return m ? m[1] : '';
}
/** 검색 이름 — 「서울과학기술대학교」 → 「서울과학기술대」 · 「연세대학교 미래캠퍼스」 → 「연세대 미래캠퍼스」 (+ 설정의 별칭) */
export function searchNames(school, alias = {}) {
  const short = String(school).replace(/대학교/, '대').trim();
  const a = alias[school];
  return [...new Set([a, short].filter(Boolean))];
}
/** 정문 고르기 — 지역 검색 「학교 이름」 결과 중 대학 분류 · 이름이 학교와 똑같은 곳이 먼저 ·
    「○○캠퍼스」는 학교 이름에 캠퍼스가 들어 있을 때만(11-30 상명대학교 → 천안캠퍼스를 집었다 · 본교는 서울) */
export function pickGate(items, school, { allowCampus = false } = {}) {
  const ok = (items || []).filter((it) => /대학교|대학/.test(MP.clean(it.category)) && toLatLng(it.mapx, it.mapy));
  const title = (it) => MP.clean(it.title).replace(/\s+/g, '');
  const want = String(school).replace(/\s+/g, '');
  const otherCampus = (it) => /캠퍼스/.test(title(it)) && !/캠퍼스/.test(want);
  /* 학교 안 건물·딸린 기관은 정문이 아니다(11-30 영남대 → 대구 시내 「영남대학교경영대학원」 · 계명대 → 대학원 건물) */
  const building = (it) => /대학원|병원|연구소|연구원|센터|기숙사|생활관|도서관|평생교육/.test(title(it));
  return ok.find((it) => title(it) === want)
    || ok.find((it) => !otherCampus(it) && !building(it) && title(it).startsWith(want))
    || ok.find((it) => !otherCampus(it) && !building(it))
    /* 캠퍼스 이름뿐인 학교는 기본으로는 짐작해 고르지 않는다(상명대 → 천안) — 지난 정문도 없을 때만 allowCampus 로 첫 캠퍼스(검색 차례 = 네이버가 앞에 둔 것)
       (12-01 홍대·경희대·외대·서울대·고려대가 「○○대학교 서울캠퍼스」 이름뿐이라 엄격 규칙에 막혔다 — 그래서 지난 정문을 먼저 쓴다) */
    || (allowCampus ? ok.find((it) => !building(it) && title(it).startsWith(want.replace(/캠퍼스$/, ''))) : null)
    || null;
}
/** 구역 정하기 — 정문 400m 안은 「정문 앞」 · 역 900m 안은 가장 가까운 역 · 그 밖은 동 이름 */
export function assignZone(place, gate, zones) {
  const dGate = MP.distM(place, gate);
  if (dGate != null && dGate <= GATE_NEAR_M) return 'gate';
  let best = null;
  for (const z of zones || []) {
    if (z.id === 'gate') continue;
    const d = MP.distM(place, z);
    if (d != null && d <= ZONE_NEAR_M && (!best || d < best.d)) best = { id: z.id, d };
  }
  if (best) return best.id;
  const dong = dongOf(place.address);
  return dong ? 'dong:' + dong : 'etc';
}
function fnv(s) {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i += 1) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return h.toString(36);
}
export function placeKey(item) { return MP.clean(item.title).replace(/\s+/g, '') + '|' + MP.clean(item.roadAddress || item.address); }
/** 지역 검색 한 줄 → 후보 (좌표·거리·갈래 분류가 맞을 때만) */
export function localToCandidate(item, gate, cat, radius = MP.RADIUS_M, diag = null) {
  const ll = toLatLng(item.mapx, item.mapy);
  if (!ll) { if (diag) diag.noPos += 1; return null; }
  const dist = MP.distM(ll, gate);
  if (dist == null || dist > radius) { if (diag) diag.far += 1; return null; }
  const category = MP.clean(item.category);
  if (!MP.CAT_BY_KEY[cat].naverCat.test(category)) { if (diag) diag.cat += 1; return null; }
  const name = MP.clean(item.title);
  if (!name) return null;
  const link = /^https?:\/\//.test(String(item.link || '')) ? String(item.link) : '';
  return { key: placeKey(item), id: 'p' + fnv(placeKey(item)), name, category, address: MP.clean(item.roadAddress || item.address),
    tel: MP.clean(item.telephone), link, lat: ll.lat, lng: ll.lng, dist,
    desc: MP.clean(item.description).slice(0, 120) };   // 가게 설명란(네이버가 준 값 그대로 · 하위 칩 근거 — map-places.js placeSubs)
}
/** 블로그·카페 검색 결과 → 글 목록 */
export function toPosts(json, src) {
  return ((json && json.items) || []).map((it) => ({
    title: it.title, text: it.description, url: it.link, src,
    date: /^\d{8}$/.test(String(it.postdate || '')) ? `${it.postdate.slice(0, 4)}-${it.postdate.slice(4, 6)}-${it.postdate.slice(6, 8)}` : '',
  })).filter((p) => p.url);
}
/** 가게 하나 마무리 — 꼬리표·요약·학생 언급 (점수는 갈래 안 순위가 필요해 buildCategory 에서) */
export function finishPlace(cand, rev, { names = [] } = {}) {
  const posts = [...(rev.blogPosts || []), ...(rev.cafePosts || [])];
  const nameRe = names.length ? new RegExp(names.map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')) : null;
  const studentPosts = new Set(posts.filter((p) => { const t = MP.clean(p.title) + ' ' + MP.clean(p.text); return MP.STUDENT_WORD.test(t) || (nameRe && nameRe.test(t)); }).map((p) => p.url)).size;
  const latest = posts.map((p) => p.date).filter(Boolean).sort().pop() || '';
  return { ...cand, reviews: { blog: rev.blogTotal || 0, cafe: rev.cafeTotal || 0, latest }, studentPosts, posts };
}
/** 한 갈래 — 꼬리표 · 순위 점수 · 차례 · 앞 KEEP 곳 */
export function buildCategory(cat, places, { asOf } = {}) {
  let rows = places.map((p) => ({ ...p, tags: MP.extractTags(p.posts, cat) }));
  const ranks = MP.popRanks(rows.map((p) => MP.reviewCount(p)));
  rows = rows.map((p, i) => {
    const score = MP.scorePlace(p, { cat, asOf, popRank: ranks[i] });
    const { posts, key, ...keep } = p;
    return { ...keep, summary: MP.summarize(p.tags), score };
  });
  return MP.rankCategory(rows).slice(0, MP.KEEP);
}
export function buildSchoolFile({ school, today, gate, zones, cats }) {
  const counts = {};
  for (const c of MP.CATS) counts[c.key] = (cats[c.key] || []).length;
  return { v: 1, note: NOTE, school, key: noticeFileKey(school), updatedAt: today, gate, zones, counts, cats };
}

/* ── 검색 ──────────────────────────────────────────────────────────── */
function makeSearch({ keys, fetchImpl, stats, max, log, gapMs = 110 }) {
  let last = 0;
  return async function search(kind, query, params = {}) {
    if (stats.calls >= max) throw new Error('검색 상한');
    const gap = gapMs - (Date.now() - last);
    if (gap > 0) await new Promise((r) => setTimeout(r, gap));
    last = Date.now();
    stats.calls += 1;
    stats.byKind[kind] = stats.byKind[kind] || { ok: 0, fail: 0, last: '' };
    const qs = new URLSearchParams({ query, ...params }).toString();
    try {
      const res = await fetchImpl(`${SEARCH_BASE}${kind}?${qs}`, {
        headers: { 'X-NCP-APIGW-API-KEY-ID': keys.id, 'X-NCP-APIGW-API-KEY': keys.secret }, signal: AbortSignal.timeout(12000) });
      if (!res.ok) throw new Error(`응답 ${res.status}`);
      const json = await res.json();
      stats.byKind[kind].ok += 1;
      return json;
    } catch (e) {
      stats.byKind[kind].fail += 1;
      stats.byKind[kind].last = String((e && e.message) || e).slice(0, 80);
      if (stats.byKind[kind].fail <= 2) log(`  검색 실패(${kind}): ${query} — ${stats.byKind[kind].last}`);
      return null;
    }
  };
}

async function collectSchool(school, { search, cfg, today, log, can = { blog: true, cafe: true, web: false }, prevGate = null }) {
  const names = searchNames(school, cfg.alias || {});
  const head = names[0];
  /* 1) 정문 — 설정에 손으로 적은 값이 먼저 · 없으면 지역 검색에서 「대학교」 분류의 첫 줄 */
  let gate = (cfg.gates || {})[school] || null;
  if (!gate) {
    /* 본교 이름(map-config.json gateQuery) — 캠퍼스가 여럿인 학교는 본교 이름으로 찾는다(11-30 계명대 → 대학원 건물 · 상명대·가톨릭대 → 다른 캠퍼스) */
    const gq = (cfg.gateQuery || {})[school] || school;
    const j = await search('local', gq, { display: 5 });
    const hit = pickGate((j && j.items) || [], gq);
    /* 동네 이름은 지번 주소에서(도로명엔 동이 없을 때가 있다 · 11-30 동국대 경주) */
    if (hit) gate = { name: MP.clean(hit.title), address: MP.clean(hit.address || hit.roadAddress), ...toLatLng(hit.mapx, hit.mapy) };
    /* 못 찾으면 ① 지난번에 찾아 쓰던 정문 ② 그것도 없으면 건물 아닌 첫 캠퍼스 */
    if (!gate && prevGate && prevGate.lat) gate = prevGate;
    if (!gate) {
      const hit2 = pickGate((j && j.items) || [], gq, { allowCampus: true });
      if (hit2) gate = { name: MP.clean(hit2.title), address: MP.clean(hit2.address || hit2.roadAddress), ...toLatLng(hit2.mapx, hit2.mapy) };
    }
  }
  if (!gate) return { why: '정문 좌표를 못 찾음' };
  /* 범위 — 시내에서 먼 캠퍼스는 설정으로 넓힌다(map-config.json radius · 11-30 연세대 원주·동국대 경주 0곳) */
  const radius = Number((cfg.radius || {})[school]) || MP.RADIUS_M;
  const diag = { raw: 0, noPos: 0, far: 0, cat: 0 };
  /* 2) 역 — 대학가 구역의 기준점 */
  const stations = new Map();
  for (const q of [`${head} 근처 지하철역`, `${names[names.length - 1]} 지하철역`]) {
    const j = await search('local', q, { display: 5 });
    for (const it of (j && j.items) || []) {
      if (!/지하철|전철|기차역|철도|역사/.test(MP.clean(it.category))) continue;
      const ll = toLatLng(it.mapx, it.mapy), name = stationName(it.title);
      if (!ll || !name || stations.has(name)) continue;
      const dist = MP.distM(ll, gate);
      if (dist != null && dist <= radius) stations.set(name, { id: 'st:' + name, name, ...ll, dist });
    }
  }
  const zones = [{ id: 'gate', name: '정문 앞', lat: gate.lat, lng: gate.lng, dist: 0 },
    ...[...stations.values()].sort((a, b) => a.dist - b.dist).slice(0, STATIONS_MAX)];
  /* 정문 동네 이름(동·읍·면)도 검색어로 — 학교 이름만으로 찾으면 다른 지역 가게가 섞인다(11-30 연세대 원주: 73곳 전부 5km 밖) */
  const gateDong = dongOf(gate.address);
  const anchors = [...new Set([head, gateDong, ...zones.filter((z) => z.id !== 'gate').slice(0, ANCHORS_MAX).map((z) => z.name)].filter(Boolean))];
  /* 3) 갈래별 후보 — 리뷰 많은 순(sort=comment) · 여러 검색에 나온 곳이 앞 */
  const candByCat = {};
  for (const c of MP.CATS) {
    const seen = new Map();
    for (const a of anchors) for (const q of c.queries) {
      const j = await search('local', `${a} ${q}`, { display: 5, sort: 'comment' });
      for (const it of (j && j.items) || []) {
        diag.raw += 1;
        const cand = localToCandidate(it, gate, c.key, radius, diag);
        if (!cand) continue;
        const had = seen.get(cand.key);
        if (had) had.hits += 1; else seen.set(cand.key, { ...cand, hits: 1 });
      }
    }
    candByCat[c.key] = [...seen.values()].sort((x, y) => y.hits - x.hits || x.dist - y.dist).slice(0, PER_CAT_CANDIDATES);
  }
  if (MP.CATS.every((c) => !candByCat[c.key].length)) {
    /* 0곳의 까닭을 리포트에 — 짐작하지 않게(정문이 엉뚱한 곳인지 · 가게가 범위 밖인지 · 업종이 안 맞는지) */
    return { why: `후보 없음 — 정문 「${gate.name || '?'}」(${gate.lat},${gate.lng}) · 네이버가 준 가게 ${diag.raw}곳 중 범위(${radius}m) 밖 ${diag.far} · 업종 안 맞음 ${diag.cat} · 좌표 없음 ${diag.noPos}` };
  }
  /* 4) 가게마다 글 — 같은 가게는 한 번만 묻는다(갈래가 겹쳐도) */
  const revCache = new Map();
  const reviewsOf = async (cand) => {
    if (revCache.has(cand.key)) return revCache.get(cand.key);
    const q = `${cand.name} ${dongOf(cand.address)}`.trim();
    /* 리뷰 글 — 블로그 검색이 막힌 열쇠면(NAVER API HUB 검색 목록에 블로그가 없다는 안내 · 11-30) 웹문서 검색으로 대신 받는다(블로그 글도 섞여 나온다) */
    const b = can.blog ? await search('blog', q, { display: 30, sort: 'sim' }) : null;
    const w = !can.blog && can.web ? await search('webkr', q, { display: 30 }) : null;
    const cf = can.cafe ? await search('cafearticle', q, { display: 20, sort: 'sim' }) : null;
    const rev = { blogTotal: (b && b.total) || (w && w.total) || 0, cafeTotal: (cf && cf.total) || 0,
      blogPosts: b ? toPosts(b, '블로그') : toPosts(w, '웹문서'), cafePosts: toPosts(cf, '카페') };
    revCache.set(cand.key, rev);
    return rev;
  };
  const cats = {};
  for (const c of MP.CATS) {
    const rows = [];
    for (const cand of candByCat[c.key]) {
      const rev = await reviewsOf(cand);
      const placed = finishPlace(cand, rev, { names });
      placed.zone = assignZone(placed, gate, zones);
      delete placed.hits;
      rows.push(placed);
    }
    cats[c.key] = buildCategory(c.key, rows, { asOf: today });
  }
  /* 구역 목록에 「동 이름 쪽」을 실제로 쓰인 것만 더한다 */
  const used = new Set(Object.values(cats).flat().map((p) => p.zone));
  for (const z of used) if (/^dong:/.test(z)) zones.push({ id: z, name: z.slice(5) + ' 쪽' });
  return { file: buildSchoolFile({ school, today, gate, zones: zones.filter((z) => z.id === 'gate' || used.has(z.id) || /^st:/.test(z.id)), cats }) };
}

/* ── 본편 ──────────────────────────────────────────────────────────── */
export async function runMap({ root, today, only = '', all = false, dry = false, fetchImpl = fetch, env = process.env, log = console.log } = {}) {
  const P = (rel) => path.join(root, rel);
  const readJ = (rel, fb) => { try { return JSON.parse(fs.readFileSync(P(rel), 'utf8')); } catch { return fb; } };
  const cfg = readJ('collector/map-config.json', { enabled: false });
  const state = readJ('collector/map-state.json', { v: 1, schools: {} });
  const lines = [`# 학생지도 가게 수집 — ${today}`, ''];
  const done = (extra) => { if (!dry) fs.writeFileSync(P('collector/map-report.md'), [...lines, ...(extra || [])].join('\n') + '\n'); return lines; };
  if (!cfg.enabled) { lines.push('꺼짐 — collector/map-config.json enabled:false'); return { report: done(), wrote: [] }; }
  const keys = { id: env.NAVER_CLIENT_ID || '', secret: env.NAVER_CLIENT_SECRET || '' };
  if (!keys.id || !keys.secret) { lines.push('꺼짐(열쇠 없음) — GitHub Secrets 의 NAVER_CLIENT_ID · NAVER_CLIENT_SECRET'); return { report: done(), wrote: [] }; }

  const base = (cfg.allSchools || !(cfg.schools || []).length) ? SERVED_SCHOOLS : cfg.schools.filter((s) => SERVED_SCHOOLS.includes(s));
  const first = (cfg.first || []).filter((s) => base.includes(s));
  const pool = [...first, ...base.filter((s) => !first.includes(s))];   // 먼저 볼 학교(시범교)부터 — 같은 날짜면 이 차례(정렬은 안정적)
  const daysAgo = (d) => (d ? Math.floor((Date.parse(today) - Date.parse(d)) / 86400000) : Infinity);
  const targets = only ? pool.filter((s) => s === only || s.includes(only))
    : pool.filter((s) => all || daysAgo((state.schools[s] || {}).checkedAt) >= (cfg.refreshDays || 7))
      .sort((a, b) => daysAgo((state.schools[b] || {}).checkedAt) - daysAgo((state.schools[a] || {}).checkedAt));
  const stats = { calls: 0, byKind: {} };
  const search = makeSearch({ keys, fetchImpl, stats, max: cfg.searchMax || 6000, log, gapMs: env.MAP_SEARCH_GAP_MS != null ? Number(env.MAP_SEARCH_GAP_MS) : 110 });
  const budget = makeBudget(Number(env.MAP_COLLECT_MS || 25 * 60000));
  const wrote = [], rows = [], took = [];
  /* 열쇠 점검 — 검색 종류마다 한 번씩 물어 응답을 리포트에 적는다(2026-11-29 첫 실행: 지역 검색 401 · 원인은 이 줄로 가린다).
     웹문서(webkr)는 층2 사냥꾼이 같은 열쇠로 쓰는 길이라 비교 기준이다. 지역 검색이 막히면 학교를 돌지 않는다(헛검색 방지) */
  const probe = {};
  for (const kind of PROBE_KINDS) {
    const j = await search(kind, '카페', { display: 1 });
    probe[kind] = j ? '✅' : `❌ ${(stats.byKind[kind] || {}).last || '실패'}`;
  }
  lines.push(`열쇠 점검: ${PROBE_KINDS.map((k) => `${k} ${probe[k]}`).join(' · ')}`, '');
  const localOk = probe.local === '✅';
  const can = { blog: probe.blog === '✅', cafe: probe.cafearticle === '✅', web: probe.webkr === '✅' };
  if (localOk && !can.blog) lines.push(can.web ? '블로그 검색이 막혀 리뷰 글은 웹문서 검색으로 대신 받았습니다.' : '🙋 블로그·웹문서 검색이 모두 막혀 리뷰 글을 받지 못했습니다(꼬리표가 비어요).', '');
  if (!localOk) lines.push('🙋 지역 검색(local)이 막혀 학교를 돌지 않았습니다 — NAVER API HUB 콘솔에서 이 열쇠(NAVER_CLIENT_ID)에 「지역 검색」 사용 신청이 되어 있는지 확인해 주세요(웹문서가 ✅ 면 열쇠 자체는 살아 있습니다).', '');
  for (const school of localOk ? targets : []) {
    /* 다음 학교를 시작해도 되나 — 앞 학교들에 실제로 걸린 시간의 1.3배가 남아 있어야(11-30 첫 실행: 학교당 약 3분 반 · 1분 반 여유로는 예산을 넘겼다) */
    const need = Math.max(90000, took.length ? 1.3 * took.reduce((a, b) => a + b, 0) / took.length : 0);
    if (budget.expired() || !budget.hasRoom(need) || stats.calls >= (cfg.searchMax || 6000) - 300) { rows.push(`| ${school} | ⏭ 예산·상한 — 다음 실행 |  |`); continue; }
    log(`■ ${school}`);
    const t0 = Date.now();
    let res;
    const prevGate = (readJ(mapFileFor(school), {}) || {}).gate || null;   // 지난 파일의 정문(이미 확인해 쓰던 것)
    try { res = await collectSchool(school, { search, cfg, today, log, can, prevGate }); } catch (e) { res = { why: String((e && e.message) || e).slice(0, 80) }; }
    took.push(Date.now() - t0);
    const f = res.file;
    const total = f ? MP.CATS.reduce((s, c) => s + f.counts[c.key], 0) : 0;
    if (!f || !total) {
      rows.push(`| ${school} | ⚠️ 0곳 — ${res.why || '후보 없음'} (옛 파일 그대로) |  |`);
      state.schools[school] = { ...(state.schools[school] || {}), triedAt: today, why: res.why || '후보 없음' };
      continue;
    }
    const rel = mapFileFor(school);
    if (!dry) { fs.mkdirSync(path.dirname(P(rel)), { recursive: true }); fs.writeFileSync(P(rel), JSON.stringify(f, null, 1) + '\n'); }
    wrote.push(rel);
    state.schools[school] = { checkedAt: today, counts: f.counts, zones: f.zones.length };
    const top = MP.CATS.map((c) => `${c.label} ${f.counts[c.key]}곳(꼬리표 있는 곳 ${(f.cats[c.key] || []).filter((p) => p.tags.some((t) => !t.note)).length})`).join(' · ');
    rows.push(`| ${school} | ✅ ${top} | 구역 ${f.zones.length} |`);
  }
  lines.push(`검색 ${stats.calls}번 · ${Object.entries(stats.byKind).map(([k, v]) => `${k} 성공 ${v.ok}/실패 ${v.fail}${v.fail ? ` (마지막: ${v.last})` : ''}`).join(' · ') || '없음'}`, '');
  lines.push(`대상 ${targets.length}개교 (${only ? '한 학교' : all ? '전부 다시' : `${cfg.refreshDays || 7}일 지난 것`}) · 쓴 파일 ${wrote.length}개`, '');
  if (rows.length) lines.push('| 학교 | 결과 | 구역 |', '|---|---|---|', ...rows, '');
  if (Object.values(stats.byKind).some((v) => v.ok === 0 && v.fail > 0)) lines.push('🙋 한 종류의 검색이 전부 실패했습니다 — NAVER API HUB 에서 그 검색(지역·블로그·카페글) 사용 신청이 되어 있는지 확인해 주세요.');
  /* 색인 — 사람·check-live 용(앱은 mapFileFor 로 자기 학교 파일을 바로 받는다) */
  if (!dry) {
    const dir = P('data/map');
    const index = { v: 1, note: '학생지도 학교별 파일 색인 — 앱은 match-engine.js mapFileFor 로 자기 학교 파일을 바로 받는다. check-live.yml 이 이 색인의 파일을 확인한다.', updatedAt: today, schools: [] };
    if (fs.existsSync(dir)) {
      for (const s of SERVED_SCHOOLS) {
        const rel = mapFileFor(s);
        if (fs.existsSync(P(rel))) { const d = readJ(rel, {}); index.schools.push({ school: s, file: rel, updatedAt: d.updatedAt || '', counts: d.counts || {} }); }
      }
      if (index.schools.length) fs.writeFileSync(path.join(dir, 'index.json'), JSON.stringify(index, null, 1) + '\n');
    }
    fs.writeFileSync(P('collector/map-state.json'), JSON.stringify(state, null, 1) + '\n');
  }
  return { report: done(), wrote, stats };
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;
if (isMain) {
  const arg = (k) => { const a = process.argv.find((x) => x.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : ''; };
  const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
  const today = new Date(Date.now() + 9 * 3600000).toISOString().slice(0, 10);
  const runTxt = (() => { try { return fs.readFileSync(path.join(root, 'collector/run-map.txt'), 'utf8'); } catch { return ''; } })();
  const fromTxt = (/^school:\s*(.+)$/m.exec(runTxt) || [])[1] || '';
  const only = arg('school') || (process.env.MAP_FROM_PUSH ? fromTxt.trim() : '');
  runMap({ root, today, only, all: process.argv.includes('--all'), dry: process.argv.includes('--dry') })
    .then((r) => { console.log(r.report.join('\n')); })
    .catch((e) => { console.error(e); process.exit(1); });
}
