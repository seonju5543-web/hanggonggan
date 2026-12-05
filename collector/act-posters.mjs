#!/usr/bin/env node
/* ============================================================
   활동 포스터 사본 로봇 (2026-12-02 개발자 지시 — 홈 「나에게 맞는 대외활동·공모전」을 포스터 띠로)

   대외활동·공모전 글의 원문 화면에 붙은 **포스터 그림**을 작게 줄여 data/act-posters/<해시>.webp 에 두고,
   어느 글에 어느 그림인지를 data/act-posters.json 에 적는다. 앱은 그 색인으로 홈의 포스터 띠를 그린다(app.js homeActivitiesHtml).
   🔴 data/activities.json 은 **읽기만** 한다 — 그 파일은 수집·공공 API·원문 받기·관리자 등 여러 로봇이 쓰므로, 포스터는 제 파일 둘(색인·장부)에만 적는다.
   하는 일:
     ① 마감 전 글 가운데 아직 포스터를 안 찾아본 글을 연다(같은 사이트는 하나씩 틈을 두고 · 사이트끼리는 LANES 줄) — 장부 collector/act-posters.json
     ② 후보는 자격을 읽는 로봇과 같은 눈(activity-docs.mjs candidateFiles — 제목 뒤 본문 그림·그림 첨부 · 꾸밈 그림 제외)으로 고르고,
        받아서 포스터 꼴(posterPlan — 세로이거나 정사각에 가까운 것만 · 가로 그림은 사이트 바탕 그림·보도 사진이라 안 받는다)·크기·QR·글자뿐인 문서 그림을 본다.
        글 화면에 그 글 제목이 없거나(오류 화면) 다른 화면으로 넘어갔으면(목록·로그인) 받지 않는다.
     ③ 세로 포스터는 372×522(5:7 · 위쪽부터)로, 정사각·가로 그림은 통째로 372px 폭 WebP 로 줄인다(sharp — 워크플로가 이 단계에서만 설치).
     ※ robots.txt (collector/robots.mjs) — **어느 글이든 그 글의 주소**(그 글 화면·같은 주소의 그림)는 묻지 않는다(스위치 기본 own-host).
        2026-12-02 학교 사이트("로봇 접근을 막은 학교들 다 해결" · "그냥 해" · 한국외대·가톨릭대·강원대 25건) → 12-03 공공·재단 사이트까지("얘네도 똑같은 워크플로를 가지길 원해"
        · 청년 포털·K-Startup·네이버 폼 7건) — 둘 다 개발자 결정. 다른 주소(바깥 사이트 그림·넘어간 다른 사이트)는 묻는다 — 넘어가기(리다이렉트)는 한 칸씩 직접 따라가며
        **넘어가기 전에** 묻는다(followRedirects · 받은 뒤에 버리는 것이 아니다).
        스위치 collector/activity-config.json 의 "posterRobots": "school-own"(학교 게시판 글만 · 그 사이트가 수집 설정에 그 학교 게시판으로 적혀 있을 때만 — schoolSitesFrom) ·
        "all"(모두 묻기 · 잘못 적은 값도). 지금 규칙으로는 물어야 하는 주소에서 묻지 않고 받았던 포스터(noRobots)는 그 실행에서 내리고 다시 보고,
        스위치가 바뀌면 robots.txt 로 막혔던 글도 한 번 다시 본다(retryRobotsBlocked).
     ④ 같은 사이트의 두 글에서 본 같은 그림은 공통 그림이라 막는다(news-thumb 의 srcSeen·commonFiles 규칙 그대로 — 틀린 포스터는 없는 것보다 나쁘다).
        그림 주소는 세션 꼬리(;jsessionid)를 떼고 세고(srcKey), 마감된 글이 본 그림도 장부에 남은 동안(60일) 같이 센다(prunePosterLedger).
        ⚠️ 그래서 같은 사이트의 「모집 연장」 재공지가 같은 포스터를 쓰면 두 글 모두 포스터가 빠진다(안전한 쪽).
     ⑤ 색인을 다시 쓰고(마감 전·안 숨긴 글만) 아무 글도 안 쓰는 그림 파일은 지운다.
   🔴 포스터의 저작권은 주최 측에 있다 — 작게 줄인 사본만 두고, 띠의 칸은 그 글의 시트(원문 링크)로 이어지며, 글이 마감되면 파일도 지운다(⑤).
      빼 달라는 요청이 오면 collector/activity-config.json 의 noPoster 에 글 id 를 적는다(전체 끄기는 posters: "off").
   관문 test-collector 「활동 포스터 사본」(verify/act-posters-gate.mjs) · 설계 docs/designs/activities-tab.md
   ============================================================ */
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { fetchBoard, netReason } from './fetch-board.mjs';
import { FETCH_HEADERS } from './http-headers.mjs';
import { withDeadline, TIMED_OUT } from './harvest-budget.mjs';
import * as T from './news-thumb.mjs';
import { robotsAllows } from './robots.mjs';

/* activity-docs 는 불러오는 순간 도는 로봇이다 — 함수만 빌린다. 표식은 되돌린다(남기면 같은 프로세스가 띄우는 로봇 자식이 헛돈다 · 관문 「로봇·도구 점검 관문」 ② ⓓ) */
const prevLib = process.env.ACTIVITY_DOCS_AS_LIB;
process.env.ACTIVITY_DOCS_AS_LIB = '1';
const { candidateFiles, posterShaped } = await import('./activity-docs.mjs');
if (prevLib === undefined) delete process.env.ACTIVITY_DOCS_AS_LIB; else process.env.ACTIVITY_DOCS_AS_LIB = prevLib;

export const POSTER_DIR = 'data/act-posters';
export const POSTER_INDEX = 'data/act-posters.json';
export const POSTER_RE = /^data\/act-posters\/[0-9a-f]{16}\.webp$/;
export const posterName = (buf) => `${POSTER_DIR}/${createHash('sha1').update(buf).digest('hex').slice(0, 16)}.webp`;
export const POSTER_W = 372;            // 띠의 칸 124×174 의 3배(고밀도 화면)
export const POSTER_H = 522;
export const POSTER_MAX_BYTES = 90 * 1024;
export const MIN_IMG_BYTES = 40 * 1024; // 이보다 작은 그림은 아이콘·버튼이다(activity-docs 와 같은 선)
export const TALL_RATIO = 1.2;          // 세로 ÷ 가로가 이 이상이면 세로 포스터(위쪽부터 5:7 로) · 아니면 통째로(whole)
export const RULES_V = 2;               // 고르는 규칙이 바뀌면 올린다 — 옛 판 결과는 지우지 않고 다시 볼 차례에 넣는다(다시 볼 때까지 받아 둔 포스터는 그대로 나간다 · 리뷰 12-02) · v2(12-02): 학교 사이트 주소는 robots.txt 를 묻지 않는다
export const MAX_CANDS = 3;             // 글 하나에서 줄여 볼 그림 수(크기가 되는 것만 센다)
export const MAX_FETCH = 8;             // 글 하나에서 받아 볼 그림 수(작은 아이콘 포함)
const IMG_EXT = /\.(png|jpe?g|webp)(?:[?#]|$)/i;

export const hostOf = (url) => { try { return new URL(url).host; } catch { return ''; } };
export const isOpen = (n, today) => !!n && !n.hidden && /^https?:/i.test(String(n.url || '')) && (!n.deadline || n.deadline >= today);
const dayDiff = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 86400000);

/** 포스터 후보 — 자격 로봇과 같은 고르기에서 그림만(주소가 http 인 것 · javascript: 첨부·data: 그림은 건너뛴다) */
export function posterCandidates(n, html, pageUrl) {
  return candidateFiles(n, html, pageUrl).filter((f) => /^https?:/i.test(f.url) && (f.from === 'img' || IMG_EXT.test(f.name || '') || IMG_EXT.test(f.url)));
}

/** 줄일 꼴 — 진짜 가로·세로(sharp 가 잰 값)로 정한다. null = 포스터가 아니다(작은 배너·치우친 띠) */
export function posterPlan(w, h) {
  /* 🔴 가로 그림은 받지 않는다(세로 ≥ 가로의 0.9) — 자격 로봇의 posterShaped 는 큰 가로 그림(카드뉴스 슬라이드)도 **읽으려고** 받지만,
     포스터로 쓰면 글이 하나뿐인 사이트의 바탕 그림·보도 사진이 붙는다(첫 수확: smartcity-ai.kr 의 머리 바탕 3840px · 정책브리핑 보도 사진 — 리뷰 12-02) */
  if (!(w > 0 && h > 0) || h < w * 0.9 || !posterShaped({ w, h }) || w < 300 || h < 200) return null;
  return h / w >= TALL_RATIO ? { whole: false } : { whole: true };
}

/** 그림 주소를 세는 열쇠 — 세션 꼬리(;jsessionid)를 뗀다(news-thumb absImg). 1365 처럼 요청마다 꼬리가 바뀌는 사이트에서 같은 그림이 다른 주소로 세어졌다(리뷰 12-02) */
export const srcKey = (url, base) => T.absImg(url, base) || String(url || '');

/** 받은 그림 파일을 이 글의 포스터로 써도 되는가 — 같은 사이트의 다른 글이 **같은 파일**을 쓰고 있으면 공통 그림으로 적고 막는다('ok' | 'common') */
export function fileVerdict(ledger, host, id, rel) {
  if (T.isCommonFile(ledger, host, rel)) return 'common';
  if (T.fileTwins(ledger, host, rel, id).length) { T.markCommonFile(ledger, host, rel); return 'common'; }
  return 'ok';
}

/** 글 하나의 결과를 장부에 적는다 — 이 글로 공통 그림이 드러났으면 그 그림을 포스터로 받은 다른 글의 장부를 지운다(되돌린 글 id 목록 · 다음 실행이 다시 찾는다) */
export function recordResult(ledger, n, out, today) {
  const host = hostOf(n.url); const prev = (ledger.posts || {})[n.id];
  /* 🔴 받아 둔 포스터의 다시 보기(규칙 판이 올랐거나 파일이 사라졌을 때)가 잠깐 실패하면 포스터를 지우지 않는다 — 하루 쉬고 세 번까지 다시(planQueue) ·
     다시 본 결과가 「없음」이면 그때 내린다(리뷰 12-02 — 판을 올린 날 그림 받기가 한 번 시간 초과해 성균관대 포스터가 빠졌다) */
  if (out.err && prev && prev.file) { ledger.posts[n.id] = { ...prev, recheckAt: today, recheckTries: (prev.recheckTries || 0) + 1, recheckErr: String(out.err).slice(0, 160) }; return T.revokeRepeated(ledger, host); }
  ledger.posts[n.id] = out.file ? { at: today, school: host, file: out.file, src: out.src, v: RULES_V, ...(out.whole ? { whole: true } : {}), ...(out.noRobots ? { noRobots: true } : {}) }
    : out.none ? { at: today, school: host, none: out.none, v: RULES_V, ...(out.robots ? { robots: true } : {}) }
    : { at: today, school: host, err: out.err, tries: ((prev && prev.err && prev.tries) || 0) + 1, v: RULES_V, ...(out.robots ? { robots: true } : {}) };
  return T.revokeRepeated(ledger, host);
}

/** 장부 다듬기 — 마감된 글의 장부는 60일 뒤 지우고, 그림 주소 셈(srcSeen)은 **장부에 남은 글 전부**(마감된 글 포함)를 기준으로 남긴다.
    🔴 마감 전 글만 기준으로 다듬으면, 글이 한 번에 하나씩만 열리는 사이트는 사이트 공통 그림을 두 번 볼 기회가 없다(리뷰 12-02) */
export function prunePosterLedger(ledger, openIds, today) {
  for (const [k, e] of Object.entries(ledger.posts || {})) if (!openIds.has(k) && dayDiff(e.at, today) > T.LEDGER_KEEP_DAYS) delete ledger.posts[k];
  T.pruneLedger(ledger, new Set(Object.keys(ledger.posts || {})), today);
}

/** 사이트(등록 도메인) — dep.hufs.ac.kr → hufs.ac.kr · www.skku.edu → skku.edu (ac.kr·go.kr 같은 두 단계 꼬리는 셋째 칸까지) */
const KR2 = /\.(?:ac|co|go|or|ne|re|pe|es|ms|hs|sc|kg|mil)\.kr$/;
export function siteOf(host) {
  const h = String(host || '').toLowerCase().replace(/:\d+$/, '').replace(/\.$/, '');
  return h ? h.split('.').slice(KR2.test(h) ? -3 : -2).join('.') : '';
}

/** 학교마다 그 학교 게시판이 있는 사이트 — 수집 설정 셋(장학 게시판 schools.json · 활동 출처 activity-sources.json · 브라우저 게시판 browser-targets.json · 쉬는 게시판 parked 포함) */
export function schoolSitesFrom({ schools = {}, sources = {}, targets = {} } = {}) {
  const map = new Map();
  const add = (school, url) => { const s = siteOf(hostOf(url)); if (!school || !s) return; if (!map.has(school)) map.set(school, new Set()); map.get(school).add(s); };
  for (const r of [...(schools.schools || []), ...(schools.parked || [])]) if (r) add(r.school, r.boardUrl);
  for (const r of [...(sources.sources || []), ...(sources.parked || [])]) if (r) add(r.school, r.boardUrl);
  for (const r of [...(targets.targets || []), ...(targets.parked || [])]) if (r) for (const u of r.candidates || []) add(r.school, u);
  return map;
}

/** 스위치 — activity-config 의 posterRobots: 없거나 'own-host' 면 어느 글이든 그 글의 주소는 묻지 않음(기본 · 12-03) · 'school-own' 이면 학교 게시판 글만 ·
    그 밖의 값('all' · 잘못 적은 값)은 전부 묻는다(안전한 쪽) */
export const robotsMode = (cfg) => {
  const v = cfg ? cfg.posterRobots : undefined;
  return v === undefined || v === 'own-host' ? 'own-host' : v === 'school-own' ? 'school-own' : 'all';
};

/** 스위치가 바뀌면 robots.txt 로 막혔던 글(없음·실패)을 한 번 다시 본다 — 장부 맨 위 robotsMode 로 한 번만(같은 스위치로는 다시 안 본다 · 처음 도는 장부도 한 번).
    🔴 지우지 않고 옛 판(v 0)으로 적는다 — planQueue 가 마감 전 글만 다시 볼 차례에 넣고, 마감된 글의 결과는 남아 60일 동안 공통 그림 셈에 든다(리뷰 12-03).
    막힌 까닭은 robots 표시(잘린 글자에 안 기댄다)와 예전 장부의 글자 둘 다로 찾는다 · 포스터를 받은 글은 건드리지 않는다 */
export function retryRobotsBlocked(ledger, mode) {
  if (!ledger || ledger.robotsMode === mode) return 0;
  let n = 0;
  for (const e of Object.values(ledger.posts || {})) if (e && !e.file && (e.robots || /robots\.txt/.test(String(e.none || e.err || '')))) { e.v = 0; n += 1; }
  ledger.robotsMode = mode;
  return n;
}

/** 넘어가기(리다이렉트)를 **한 칸씩 직접** 따라간다 — 넘어가기 전에 mayGo(다음 주소)에 묻고, 안 된다고 하면 그 주소는 받지 않는다(받은 뒤에 버리는 것이 아니다 · 리뷰 12-03).
    fetchOnce(주소) = 넘어가지 않고 한 번 받는 함수(redirect: 'manual') · 돌려주는 것: { res, url: 마지막 주소 } · { blocked: 막힌 주소 } · { tooMany: true } */
export async function followRedirects(url, fetchOnce, mayGo, maxHops = 4) {
  let cur = url;
  for (let hop = 0; hop <= maxHops; hop += 1) {
    const res = await fetchOnce(cur);
    const loc = res && res.status >= 300 && res.status < 400 && res.headers && res.headers.get('location');
    if (!loc) return { res, url: cur };
    let next;
    try { next = new URL(loc, cur).href; } catch { return { res, url: cur }; }
    if (!(await mayGo(next))) return { blocked: next };
    cur = next;
  }
  return { tooMany: true };
}

/** 이 주소를 열기 전에 robots.txt 를 묻는가 — **그 글과 같은 주소(host)** 만 묻지 않을 수 있다. 다른 주소(바깥 사이트 그림·넘어간 곳·같은 학교의 다른 하위 주소)·이상한 주소는 늘 묻는다.
    own-host(기본): 어느 글이든 그 글의 주소는 묻지 않는다 · school-own: 학교 게시판 글이고 그 사이트가 수집 설정에 그 학교 게시판으로 적혀 있을 때만(schoolSites) ·
    all 이나 모르는 값·모드를 안 준 호출은 묻는다 */
export function askRobots(n, url, mode = 'all', schoolSites = null) {
  if (mode === 'all' || !n) return true;
  const h = hostOf(url);
  if (!h || h !== hostOf(n.url)) return true;
  if (mode === 'own-host') return false;
  if (mode !== 'school-own' || !n.school) return true;
  const sites = schoolSites && schoolSites.get(n.school);
  return !(sites && sites.has(siteOf(h)));
}

/** 글 화면이 다른 곳으로 넘어갔는가 — 길(pathname)이 달라졌으면 목록·로그인·오류 화면일 수 있다(http→https·주소 꼬리만 바뀐 것은 같은 화면) */
export function wentElsewhere(asked, landed) {
  try { return new URL(asked).pathname.replace(/\/+$/, '') !== new URL(landed).pathname.replace(/\/+$/, ''); } catch { return false; }
}

/** 이번 실행에 열어 볼 글 — 마감 전·안 숨김·뺀 글 아님 · 받은 것(파일이 있다)·없음은 건너뛰고 · 실패는 하루 뒤 다시(세 번까지) · 새 글부터 */
export function planQueue(items, ledger, { today, max = 60, noPoster = new Set(), fileExists = () => true } = {}) {
  const out = [];
  for (const n of items || []) {
    if (!isOpen(n, today) || !n.id || noPoster.has(n.id)) continue;
    const e = (ledger.posts || {})[n.id];
    if (e) {
      const current = (e.v ?? 1) >= RULES_V;   // 옛 판 결과(받은 것·없음·실패)는 다시 볼 차례에 넣는다 — 받아 둔 포스터는 다시 볼 때까지 그대로 나간다(buildIndex)
      if (current && e.file && fileExists(e.file)) continue;
      if (current && e.none) continue;
      if (current && e.err && ((e.tries || 1) >= T.MAX_TRIES || dayDiff(e.at, today) < T.RETRY_DAYS)) continue;
      /* 받아 둔 포스터의 다시 보기가 잠깐 실패했으면 — 하루 쉬고 세 번까지(그동안 받아 둔 포스터는 그대로 나간다) */
      if (e.file && e.recheckAt && ((e.recheckTries || 0) >= T.MAX_TRIES || dayDiff(e.recheckAt, today) < T.RETRY_DAYS)) continue;
    }
    out.push(n);
  }
  return out.sort((a, b) => String(b.foundAt || '').localeCompare(String(a.foundAt || ''))).slice(0, max);
}

/** 앱이 받는 색인 — { 글 id: { f, whole? } } · 마감 전·안 숨긴 글 가운데 장부에 파일이 있고(실제로 있고) 공통 그림이 아닌 것만 */
export function buildIndex(items, ledger, { today, noPoster = new Set(), fileExists = () => true } = {}) {
  const posters = {};
  for (const n of [...(items || [])].sort((a, b) => String(a.id).localeCompare(String(b.id)))) {
    if (!isOpen(n, today) || !n.id || noPoster.has(n.id)) continue;
    const e = (ledger.posts || {})[n.id];
    if (!e || !e.file || !POSTER_RE.test(e.file) || !fileExists(e.file) || T.isCommonFile(ledger, e.school, e.file)) continue;
    posters[n.id] = e.whole ? { f: e.file, whole: true } : { f: e.file };
  }
  return posters;
}

/* ── 여기부터는 직접 실행할 때만 (관문은 위 함수만 불러 쓴다) ── */
const isMain = (() => { try { return !!process.argv[1] && import.meta.url === pathToFileURL(fs.realpathSync(process.argv[1])).href; } catch { return false; } })();
if (isMain) await main();

async function main() {
  const ROOT = process.env.ACT_POSTER_ROOT || fileURLToPath(new URL('..', import.meta.url));
  const IMG_DIR = path.join(ROOT, POSTER_DIR);
  const LEDGER_PATH = path.join(ROOT, 'collector/act-posters.json');
  const REPORT_PATH = path.join(ROOT, 'collector/act-posters-report.md');
  const BUDGET_MS = Number(process.env.ACT_POSTER_BUDGET_MS || 150000);
  const PER_RUN = Number(process.env.ACT_POSTER_MAX || 60);
  const ITEM_HARD_MS = 30000;
  const GAP_MS = 400;        // 같은 사이트에 잇달아 두드리지 않게
  const LANES = 4;
  const today = new Date(Date.now() + 9 * 3600000).toISOString().slice(0, 10);
  const t0 = Date.now();
  const readJson = (p, fb) => { try { return JSON.parse(fs.readFileSync(p, 'utf8')); } catch { return fb; } };
  const fileExists = (rel) => fs.existsSync(path.join(ROOT, rel));

  /* 🔴 활동 파일을 못 읽었거나 글이 하나도 없으면 **아무것도 건드리지 않고** 끝낸다 — 빈 목록으로 이어 가면 색인이 비고 그림이 전부 지워진다(리뷰 12-02) */
  const actDoc = readJson(path.join(ROOT, 'data/activities.json'), null);
  if (!actDoc || !Array.isArray(actDoc.items) || !actDoc.items.length) { console.log('[act-posters] data/activities.json 을 못 읽었거나 글이 없습니다 — 색인·그림·장부를 그대로 둡니다'); process.exitCode = 1; return; }
  const items = actDoc.items;
  /* 🔴 설정 파일이 **있는데 못 읽으면** 아무것도 건드리지 않고 끝낸다 — 빈 설정으로 이어 가면 스위치(posterRobots)·빼 달라는 목록(noPoster)·전체 끄기(posters)를 모르고 넓은 쪽으로 돈다(리뷰 12-03). 없으면 기본값 */
  const CFG_PATH = path.join(ROOT, 'collector/activity-config.json');
  let cfg = {};
  if (fs.existsSync(CFG_PATH)) { try { cfg = JSON.parse(fs.readFileSync(CFG_PATH, 'utf8')) || {}; } catch { console.log('[act-posters] collector/activity-config.json 을 못 읽었습니다 — 스위치·빼 달라는 목록을 몰라 색인·그림·장부를 그대로 둡니다'); process.exitCode = 1; return; } }
  const noPoster = new Set(Array.isArray(cfg.noPoster) ? cfg.noPoster : []);
  const OFF = cfg.posters === 'off';
  const ROBOTS_MODE = robotsMode(cfg);
  const SCHOOL_SITES = schoolSitesFrom({ schools: readJson(path.join(ROOT, 'collector/schools.json'), {}), sources: readJson(path.join(ROOT, 'collector/activity-sources.json'), {}), targets: readJson(path.join(ROOT, 'collector/browser-targets.json'), {}) });
  const ledger = Object.assign(T.emptyLedger(), readJson(LEDGER_PATH, {}));
  ledger.posts ||= {}; ledger.srcSeen ||= {}; ledger.commonFiles ||= {};
  /* 🔴 옛 판(RULES_V) 결과를 여기서 지우지 않는다 — 지우면 한 실행 상한(60건)에 못 든 글의 포스터가 그날 색인에서 빠지고 그림도 지워진다(리뷰 12-02 · 65장 중 45장).
     planQueue 가 다시 볼 차례에 넣고, 다시 볼 때까지 받아 둔 포스터는 그대로 나간다. 마감된 글의 결과도 남아 60일 동안 공통 그림 셈에 든다 */
  /* 스위치가 바뀌어 지금은 물어야 하는 주소에서 robots.txt 를 묻지 않고 받았던 포스터(noRobots)는 그 실행에서 내리고 다시 본다.
     묻지 않는 것은 늘 그 글의 주소(host)뿐이라 그 글의 주소 하나로 가른다(바깥 그림 주소로 가르면 실행마다 내렸다 받기를 되풀이한다) */
  const byId = new Map(items.filter(Boolean).map((n) => [n.id, n]));
  let unexempted = 0;
  for (const [k, e] of Object.entries(ledger.posts)) { const n = byId.get(k); if (e && e.noRobots && n && askRobots(n, n.url, ROBOTS_MODE, SCHOOL_SITES)) { delete ledger.posts[k]; unexempted += 1; } }
  const reblocked = retryRobotsBlocked(ledger, ROBOTS_MODE);   // 스위치가 바뀌면 robots.txt 로 막혔던 글을 한 번 다시 본다
  T.retryTitleMisses(ledger);   // 제목 대조 판이 오르면 「제목이 없음」으로 멈춘 글을 한 번 다시(news-thumb TITLE_CHECK_V)

  let sharp = null; let sharpErr = '';
  if (process.env.ACT_POSTER_OFFLINE) sharpErr = '관문 실행 (ACT_POSTER_OFFLINE) — 받지 않음';
  else try { sharp = (await import('sharp')).default; } catch (e) { sharpErr = String((e && e.message) || e).slice(0, 120); }

  const runLog = [];
  async function pageText(url, mayGo) {
    const hop = await followRedirects(url, (u) => fetchBoard(u, { tries: 1, firstMs: 12000, redirect: 'manual' }), mayGo);
    if (hop.blocked) return { none: 'robots.txt 가 막은 주소(넘어간 곳)', robots: true };
    if (hop.tooMany) return { err: '글 주소가 너무 여러 번 넘어감 — 다음에 다시' };
    const res = hop.res;
    if (!res.ok) return { err: `글 HTTP ${res.status}` };
    if (wentElsewhere(url, hop.url)) return { err: '글 주소가 다른 화면으로 넘어감 — 다음에 다시' };
    const ct = res.headers.get('content-type') || '';
    if (/pdf|image\/|octet-stream|zip|hwp/i.test(ct)) return { none: '글 화면이 아니라 파일' };
    const buf = Buffer.from(await res.arrayBuffer());
    let html = buf.toString('utf8');
    if (/euc-kr|ks_c_5601|cp949/i.test(ct) || /charset=["']?(?:euc-kr|ks_c_5601|cp949)/i.test(html.slice(0, 3000))) html = new TextDecoder('euc-kr').decode(buf);
    return { html, url: hop.url };
  }
  async function getImage(src, referer, mayGo) {
    const hop = await followRedirects(src, (u) => fetch(u, { redirect: 'manual', headers: { ...FETCH_HEADERS, Referer: referer, Accept: 'image/avif,image/webp,image/apng,image/*,*/*;q=0.8' }, signal: AbortSignal.timeout(15000) }), mayGo);
    if (hop.blocked) return { problem: 'robots.txt 가 막은 그림(넘어간 곳)', robots: true };
    if (hop.tooMany) return { problem: '그림 주소가 너무 여러 번 넘어감' };
    const res = hop.res;
    if (!res.ok) return { problem: `그림 HTTP ${res.status}`, transient: res.status >= 500 || res.status === 429 || res.status === 408 };
    const ct = res.headers.get('content-type') || '';
    if (/text\/html|json|xml/i.test(ct)) return { problem: `그림이 아니라 ${ct.split(';')[0]}` };
    if (Number(res.headers.get('content-length') || 0) > T.IMG_MAX_BYTES) return { problem: '그림이 너무 큼' };
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length > T.IMG_MAX_BYTES) return { problem: '그림이 너무 큼' };
    if (buf.length < MIN_IMG_BYTES) return { problem: '그림이 너무 작음(아이콘·버튼)' };
    return { buf, landed: hop.url };
  }
  async function shrink(buf) {
    const base = () => sharp(buf, { animated: false, limitInputPixels: 80e6 }).rotate();
    const meta = await base().metadata();
    const turned = (meta.orientation || 1) >= 5;
    const w = turned ? meta.height : meta.width; const h = turned ? meta.width : meta.height;
    const plan = posterPlan(w, h);
    if (!plan) return { problem: `포스터 꼴이 아님 (${w}×${h})` };
    const make = (q) => (plan.whole ? base().resize({ width: POSTER_W, withoutEnlargement: true }) : base().resize(POSTER_W, POSTER_H, { fit: 'cover', position: 'top' })).webp({ quality: q }).toBuffer();
    let out = await make(72);
    if (out.length > POSTER_MAX_BYTES) out = await make(50);
    if (out.length > POSTER_MAX_BYTES) out = await make(32);
    if (out.length > POSTER_MAX_BYTES) return { problem: '줄여도 너무 큼' };
    const rgb = await base().resize(160, 160, { fit: 'inside', kernel: 'nearest' }).removeAlpha().toColourspace('srgb').raw().toBuffer();
    const mono = T.monoParts(rgb);
    if (T.looksLikeQr(mono)) return { problem: 'QR 코드로 보임' };
    if (T.looksLikeTextPage(mono)) return { problem: '글자뿐인 문서 그림' };   // 공문·표를 그림으로 붙인 것 — 포스터가 아니다(소식 사진과 같은 선)
    return { buf: out, whole: plan.whole, size: `${w}×${h}` };
  }
  async function posterFor(n, ctx) {
    let robotsHit = false;   // 이 글에서 robots.txt 에 막힌 것이 있었나 — 장부에 표시해 스위치가 바뀌면 다시 본다(잘린 글자에 안 기댄다)
    let hopExempt = false;   // 넘어간 주소를 묻지 않고 따라갔나(그 글의 주소로 넘어간 경우뿐)
    /* 넘어가기 전에 묻는다 — 다음 주소가 지금 규칙으로 묻지 않는 곳(그 글의 주소)이 아니면 robots.txt 에 먼저 묻고, 막히면 넘어가지 않는다 */
    const mayGo = async (next) => {
      if (!askRobots(n, next, ROBOTS_MODE, SCHOOL_SITES)) { hopExempt = true; return true; }
      const ok = await robotsAllows(next);
      if (!ok) robotsHit = true;
      return ok;
    };
    const pageExempt = !askRobots(n, n.url, ROBOTS_MODE, SCHOOL_SITES);
    if (!pageExempt && !(await robotsAllows(n.url))) return { none: 'robots.txt 가 막은 주소', robots: true };
    let page;
    try { page = await pageText(n.url, mayGo); } catch (e) { return { err: `글 열기 실패 (${netReason(e)})`, robots: robotsHit }; }
    if (page.err || page.none) return { ...page, robots: robotsHit || !!page.robots };
    const pageNoRobots = pageExempt || hopExempt;
    if (!T.pageHasTitle(page.html, n.title)) return { err: '글 화면에 그 글의 제목이 없음 — 다음에 다시' };
    const host = hostOf(n.url);
    const cands = posterCandidates(n, page.html, page.url).map((c) => ({ ...c, key: srcKey(c.url, page.url) }));
    T.recordPage(ledger, host, n.id, cands.map((c) => c.key));
    const blocked = T.blockedFor(ledger, host);
    const notes = []; let tried = 0; let fetched = 0; let transient = false;
    /* 🔴 앞 그림을 잠깐 못 받았으면(시간 초과·5xx) 뒤 그림으로 대신하지 않는다 — 다음 실행에 다시 본다. 첫 그림이 대개 메인 포스터라,
       대신하면 둘째 장(일정 안내)이 포스터가 됐다(2026-12-03 한국외대 위피스쿨 실측). 마지막 기회(세 번째)에서만 뒤 그림을 쓴다 */
    const prevE = ledger.posts[n.id];
    const lastTry = !!(prevE && prevE.err && (prevE.tries || 0) >= T.MAX_TRIES - 1);
    const holdBack = (why) => (lastTry ? null : { err: `앞 그림을 잠깐 못 받음 — 뒤 그림으로 대신하지 않고 다음에 다시 (${why})`, robots: robotsHit });
    for (const c of cands) {
      if (blocked.has(c.key)) { notes.push('여러 글에 같은 그림(공통 그림)'); continue; }
      if (tried >= MAX_CANDS || fetched >= MAX_FETCH || ctx.dead) break;
      const imgExempt = !askRobots(n, c.url, ROBOTS_MODE, SCHOOL_SITES);
      if (!imgExempt && !(await robotsAllows(c.url))) { robotsHit = true; notes.push('robots.txt 가 막은 그림'); continue; }
      fetched += 1;
      hopExempt = false;   // 이 그림의 넘어가기에서만 센다
      let got;
      try { got = await getImage(c.url, page.url, mayGo); } catch (e) { transient = true; notes.push(`받기 실패 (${netReason(e)})`); const h = holdBack(notes[notes.length - 1]); if (h) return h; continue; }
      if (got.problem) { if (got.transient) { transient = true; const h = holdBack(got.problem); if (h) return h; } notes.push(got.problem); continue; }
      tried += 1;   // 크기가 되는 그림만 센다 — 앞에 작은 아이콘 셋이 있다고 포스터를 못 보면 안 된다
      let out;
      try { out = await shrink(got.buf); } catch (e) { notes.push(`줄이기 실패 (${String(e.message).slice(0, 60)})`); continue; }
      if (out.problem) { notes.push(out.problem); continue; }
      const rel = posterName(out.buf);
      if (fileVerdict(ledger, host, n.id, rel) !== 'ok') { notes.push('여러 글에 같은 그림(같은 파일)'); continue; }
      if (ctx.dead) return { err: '시한 넘김' };
      fs.mkdirSync(IMG_DIR, { recursive: true });
      if (!fileExists(rel)) fs.writeFileSync(path.join(ROOT, rel), out.buf);
      return { file: rel, src: c.key, whole: out.whole, noRobots: pageNoRobots || imgExempt || hopExempt, note: `${out.size} → ${Math.round(out.buf.length / 1024)}KB` };
    }
    const why = [...new Set(notes)].slice(0, 3).join(' · ');
    if (transient) return { err: `잠깐의 실패로 못 받음 (${why})`, robots: robotsHit };
    return { none: cands.length ? `포스터로 쓸 그림 없음 (${why})` : '글에 그림이 없음', robots: robotsHit };
  }

  let done = 0;
  if (sharp && !OFF) {
    const byHost = new Map();
    for (const n of planQueue(items, ledger, { today, max: PER_RUN, noPoster, fileExists })) { const h = hostOf(n.url); if (!byHost.has(h)) byHost.set(h, []); byHost.get(h).push(n); }
    const ready = [...byHost.keys()];
    let budgetNoted = false;
    const one = async (n) => {
      const ctx = { dead: false };
      const work = posterFor(n, ctx).catch((e) => ({ err: `오류 (${String((e && e.message) || e).slice(0, 80)})` }));
      const r = await withDeadline(work, ITEM_HARD_MS);
      /* 시한을 넘긴 글은 하던 받기가 끝날 때까지 기다린다(받기마다 제 시한 15초 · 그 뒤 ctx.dead 로 멈춘다) — 안 기다리면 같은 사이트에 두 요청이 겹친다 */
      if (r === TIMED_OUT) { ctx.dead = true; await work; }
      const out = r === TIMED_OUT ? { err: `${ITEM_HARD_MS / 1000}초 안에 못 끝냄` } : r;
      const revoked = recordResult(ledger, n, out, today);
      runLog.push(`- ${n.school || n.host || hostOf(n.url)} · ${String(n.title).slice(0, 40)} — ${out.file ? `✅ ${out.note} · ${out.file}` : out.none ? `— ${out.none}` : `⚠️ ${out.err}`}`);
      done += 1;
      for (const k of revoked) runLog.push(`- ↩️ ${k} — 포스터가 여러 글의 공통 그림이었음`);
    };
    const worker = async () => {
      for (;;) {
        if (Date.now() - t0 > BUDGET_MS) { if (!budgetNoted) { budgetNoted = true; runLog.push(`- ⏰ 예산(${Math.round(BUDGET_MS / 1000)}초) 소진 — 남은 글은 다음 실행에`); } return; }
        const host = ready.shift();
        if (!host) return;
        const list = byHost.get(host);
        const n = list.shift();
        if (n) { await one(n); await new Promise((res) => setTimeout(res, GAP_MS)); }
        if (list.length) ready.push(host);
      }
    };
    await Promise.all(Array.from({ length: LANES }, worker));
  }

  /* ⑤ 색인 · 고아 파일 · 장부 */
  const posters = OFF ? {} : buildIndex(items, ledger, { today, noPoster, fileExists });
  const next = JSON.stringify({ note: '활동 포스터 사본 색인 — collector/act-posters.mjs 가 쓴다 · { 글 id: { f: 그림, whole: 통째로 보일 그림(정사각·가로) } } · 앱 홈의 포스터 띠가 읽는다', posters }, null, 1) + '\n';
  const indexPath = path.join(ROOT, POSTER_INDEX);
  const indexChanged = !fs.existsSync(indexPath) || fs.readFileSync(indexPath, 'utf8') !== next;
  if (indexChanged) fs.writeFileSync(indexPath, next);
  const used = new Set(Object.values(posters).map((p) => p.f));
  let removed = 0;
  for (const f of (fs.existsSync(IMG_DIR) ? fs.readdirSync(IMG_DIR) : [])) if (!used.has(`${POSTER_DIR}/${f}`)) { fs.unlinkSync(path.join(IMG_DIR, f)); removed += 1; }
  prunePosterLedger(ledger, new Set(items.filter((n) => isOpen(n, today)).map((n) => n.id)), today);
  fs.writeFileSync(LEDGER_PATH, JSON.stringify({ note: '활동 포스터 사본 장부 — collector/act-posters.mjs 가 쓴다. posts: 글 id 별 결과(file·none·err · school 칸은 그 글의 사이트) · srcSeen: 사이트별 그림 주소를 본 글(두 글 이상 = 공통 그림) · commonFiles: 사이트별 공통 그림 파일', ...ledger }, null, 1) + '\n');

  const open = items.filter((n) => isOpen(n, today));
  const st = { poster: 0, none: 0, err: 0, wait: 0 };
  for (const n of open) { const e = ledger.posts[n.id]; if (posters[n.id]) st.poster += 1; else if (e && e.none) st.none += 1; else if (e && e.err) st.err += 1; else st.wait += 1; }
  const lines = [
    `## 🖼 활동 포스터 사본 리포트 (${today})`, '',
    `robots.txt: ${ROBOTS_MODE === 'own-host' ? '글 하나의 그 주소(글 화면·같은 주소 그림)는 묻지 않음 · 다른 주소는 묻는다' : ROBOTS_MODE === 'school-own' ? '학교 게시판 글의 그 학교 사이트만 묻지 않음 · 그 밖은 묻는다(posterRobots 스위치)' : '모든 주소에서 묻는다(posterRobots 스위치)'}${unexempted ? ` · 묻지 않고 받았던 포스터 ${unexempted}건을 내리고 다시 봄` : ''}${reblocked ? ` · robots.txt 로 막혔던 글 ${reblocked}건을 다시 봄` : ''}`,
    OFF ? '🔧 스위치 posters: off (collector/activity-config.json) — 받지 않고 색인을 비웠습니다.' : sharp ? `이번 실행: 글 ${done}건을 열어 봤습니다 (${Math.round((Date.now() - t0) / 1000)}초 · 예산 ${Math.round(BUDGET_MS / 1000)}초)` : `⚠️ 그림 도구(sharp)를 못 불러 이번엔 받지 않았습니다 — ${sharpErr}`,
    '',
    `**마감 전 글 ${open.length}건 중 포스터 ${st.poster}건** · 포스터 없음 ${st.none}건 · 실패(다시 시도) ${st.err}건 · 아직 안 봄 ${st.wait}건 · 지운 그림 ${removed}개`,
    '', '### 이번 실행에 연 글', '', ...runLog.slice(0, 200),
  ];
  /* 리포트는 **무언가 한 실행**만 남긴다(글을 열었거나 · 색인이 바뀌었거나 · 그림을 지웠거나) — 날짜·걸린 시간이 든 글이라, 날마다 쓰면 바뀐 것이 없어도 하루 두 번 빈 커밋이 생긴다 */
  if (done || removed || indexChanged || !fs.existsSync(REPORT_PATH)) fs.writeFileSync(REPORT_PATH, lines.join('\n') + '\n');
  console.log(lines.slice(0, 5).join('\n'));
  if (!sharp && !OFF && !process.env.ACT_POSTER_OFFLINE) process.exitCode = 1;   // 도구가 없어 못 받았으면 단계가 빨갛게 남아 경보가 간다
}
