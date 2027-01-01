/* ============================================================
   한대장 — 장학공고 자동 수집 로봇 v2
   1) 학교 장학 게시판에서 새 공고 발견
   2) 각 공고 상세 페이지에 들어가 첨부파일(양식 hwp/pdf 등)과
      마감일 단서를 수집
   3) data/notices.json 으로 발행 → 앱의 '실시간 공고'에 표시
      (같은 게시판의 공모전·서포터즈 글은 data/activities.json → 앱 '대외활동' 탭 · 2026-09-25)
   4) 컨펌용 리포트 이슈 생성 (양식 스키마화·정식 등록은 개발자 컨펌 후)
   ============================================================ */
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { deadlineHintFrom } from './deadline-hint.mjs';
import { makeBodyReader, corporaFrom } from './notice-deadline.mjs';
import { FETCH_HEADERS } from './http-headers.mjs';
import { urlKey, dedupeNotices, capNotices, rekeyLedger } from './url-key.mjs';
import { loadCandidates, mergeCandidates, saveCandidates } from './candidates.mjs';
import { publishBySchool, dropUnserved, healFromLedger, readSchoolFiles, readHuntMoves, zeroFeedSchools, zeroFeedWhy } from './publish-notices.mjs';
import { pageCandidates, samePage, shouldRetry } from './paginate.mjs';
import { cleanTitle, isMenuEntry, retitleItems } from './clean-title.mjs';
import { isAttachmentEntry, detailAttachments, stripSiteChrome, pastNotices, trimActivityTails, usedAttachNamesFrom } from './attachment-link.mjs';
import { activityKind, activityField, notActivity, unreadableSource, ACTIVITY_FIELDS } from './activity-kind.mjs';
import { activityExcerpts, activityDetails, putActivityDetails, activityDocuments, putActivityDocuments, actRereadNeed, actRereadLeft, mergeActAttachments, rereadIsThisPost, ACT_ATTACH_V, thinText, ACT_DETAILS_V, sanitizeBenefit, sanitizeElig, sanitizeSteps, sanitizeDocs, deadlineFromNotice, sanitizeForeign } from './activity-excerpts.mjs';
import { htmlToLines } from './html-text.mjs';
import { detailByRule } from './activity-detail-rules.mjs';   // 본문이 스크립트로 그려지는 게시판(온통청년)의 숨은 글 주소 — 첨부 로봇과 같은 함수(2026-10-28)
import { robotsAllows } from './robots.mjs';
import { extractLinks, stripSessionId, hrefText } from './board-links.mjs';
import { tidyExternal, dropReason as externalDropReason, fillDeadlineFromHint } from './external-clean.mjs';
import { actGateOn, stampNewActivity, dropStampWithoutId, dedupeActivities, applyAdminOpen } from './act-card.mjs';   // 대외활동 유료 관문의 숨김 표시(2026-11-25) — 스위치 판정은 유료 로봇과 같은 함수
import { actKeepDate, capActivities } from './open-api-map.mjs';   // 활동 피드 60일·상한이 같은 날짜를 쓴다 (순수 모듈 — 불러도 아무것도 실행하지 않는다)
import { canonUrl, activityId } from './canon-url.mjs';
import { fetchBoard, netReason } from './fetch-board.mjs';
import { relayFetch } from './relay.mjs';
import { pastYearTitle } from './register-timing.mjs';   // 지난 해 글 (순수 모듈)
import { NEWS_BOARD_RULES } from './news-board-rules.mjs';
import { updateSourceHealth, staleSourcesLine, lightFetchFor, STALE_AT } from './source-health.mjs';
import { makeBudget, rotateOrder, nextCursor, withDeadline, TIMED_OUT } from './harvest-budget.mjs';

const HERE = new URL('.', import.meta.url);
const cfg = JSON.parse(fs.readFileSync(new URL('schools.json', HERE), 'utf8'));
/* 브라우저 로봇도 읽는 학교 — 리포트에 적기 위해서만 읽는다(수집 대상은 안 바꾼다): 🟡 이 반복되면 담당을 옮기라고 · 화면 0건 학교의 까닭을
   '게시판 주소 없음'이라 잘못 적지 않게(schools.json 주소가 비어도 브라우저 로봇이 읽는 학교 · publish-notices.mjs zeroFeedWhy) */
const browserSchools = new Set((() => { try { return JSON.parse(fs.readFileSync(new URL('browser-targets.json', HERE), 'utf8')).targets.map((t) => t.school); } catch { return []; } })());

/* ── 시간 예산 · 학교별 절대 시한 · 순서 회전 (2026-09-29 신설 — 수집망을 2 → 44개교로 되살리면서) ──
   브라우저 수집기(browser-collect.mjs)는 2026-08-03 사고 뒤 이 셋을 갖췄는데 이 로봇은 없었다 —
   학교가 둘이라 0.9~7.7분에 끝나 문제가 안 보였을 뿐이다. 44곳이면 느린 학교 몇 곳이 작업 상한을
   넘길 수 있고, 상한에 걸리면 저장 단계까지 죽어 **그날 수집분이 통째로 버려진다**(8/2~3 브라우저
   수집이 4회 연속 그렇게 됐다). 규칙은 harvest-budget.mjs 한 곳(베끼지 않고 불러 쓴다).
   · HARVEST_BUDGET_MS — 게시판을 새로 집기 전에 묻는다. 다 쓰면 남은 학교는 다음 실행으로.
   · BOARD_HARD_MS — 게시판 하나의 절대 시한. 넘기면 기다리기를 그만두고 다음 학교로 간다.
     그때까지 모은 공고는 freshAll·seen 에 한 건씩 바로 담겨 있어 그대로 저장된다.
   · 회전 커서(collect-cursor.json) — 예산에 걸려 잘리는 학교가 매번 같지 않게 시작점을 옮긴다.
   ⚠️ 워크플로의 단계 상한(collect-scholarships.yml 「게시판 수집」)은 이 예산보다 커야 한다 —
      관문 test-collector 「일반 수집 예산」이 대소관계를 잰다. */
const BUDGET_MS = Number(process.env.HARVEST_BUDGET_MS || 8 * 60000);        // 기본 8분 (8/4 배분: 수집 ≤8)
const BOARD_HARD_MS = Number(process.env.BOARD_HARD_MS || 90000);            // 게시판 하나 1분 30초 (2026-09-30 실측: 서울대가 150초 시한을 꽉 채웠다 → 상세 상한 40→20 과 함께 줄임)
/* 다음 게시판을 집으려면 최소 이만큼은 남아 있어야 한다 (2026-09-30). 처음엔 '시한(BOARD_HARD_MS)만큼'을 요구했는데
   첫 실행에서 예산 8분 중 마지막 116초를 아무 게시판도 못 집고 흘려보냈다(21/75곳). 최악의 경우 마지막 게시판은
   예산 끝 - MIN_ROOM_MS 에 시작해 시한까지 돌므로 단계 상한은 예산 + (시한 - 최소 여유) 보다 커야 한다 — 관문 「일반 수집 예산」이 잰다. */
const MIN_ROOM_MS = Number(process.env.MIN_ROOM_MS || 30000);
const budget = makeBudget(BUDGET_MS);
const cursorPath = new URL('collect-cursor.json', HERE);
let cursor = { next: 0 };
try { cursor = JSON.parse(fs.readFileSync(cursorPath, 'utf8')); } catch { /* 첫 실행 */ }

const seenPath = new URL('seen.json', HERE);
let seen = {};
try { seen = JSON.parse(fs.readFileSync(seenPath, 'utf8')); } catch { /* 첫 실행 */ }
rekeyLedger(seen);   // 열쇠 규칙(urlKey)이 바뀌었으면 옛 열쇠를 새 열쇠로 잇는다 — 안 하면 그 게시판 글이 통째로 다시 '새 글' (2026-10-05 점검 B6)

const noticesPath = new URL('../data/notices.json', HERE);
let notices = { updatedAt: null, items: [] };
try { notices = JSON.parse(fs.readFileSync(noticesPath, 'utf8')); } catch { /* 첫 실행 */ }

const KEYWORDS = /장학|학자금|등록금 감면|학업장려|근로장학/;

/* ── 대외활동·공모전 (2026-09-25 · 노션 UI-34) ─────────────────────────────
   같은 게시판을 한 번만 두드린다 — 장학 게시판에서 주운 행 가운데 공모전·서포터즈 글은
   장학 피드가 버리던 것이라(KEYWORDS 에 안 걸린다) **같은 rawLinks 에서** 갈라 담는다.
   전용 게시판(activity-sources.json)은 아래 루프에 role:'activity' 로 붙어 같은 길을 간다.
   🔴 발행 파일은 data/activities.json 하나로 **notices.json 과 섞지 않는다** — 섞으면
      알림(notify-rules)·푸시(server/push)가 '새 장학 공고 N건'으로 세고, dropUnserved 가
      학교 없는 전국 글을 버린다. 판정은 activity-kind.mjs 한 곳. 장부도 따로 둔다
      (seen-activities.json) — 장학 장부에 이미 '봤다'로 적힌 글도 활동으로는 처음이다. */
const actCfgPath = new URL('activity-sources.json', HERE);
let actCfg = { sources: [] };
try { actCfg = JSON.parse(fs.readFileSync(actCfgPath, 'utf8')); } catch { /* 설정 없음 = 전용 게시판 없음 */ }
const seenActPath = new URL('seen-activities.json', HERE);
let seenAct = {};
try { seenAct = JSON.parse(fs.readFileSync(seenActPath, 'utf8')); } catch { /* 첫 실행 */ }
rekeyLedger(seenAct);   // 같은 열쇠 규칙(urlKey)으로 적는 장부 — 위 seen 과 같은 이유
const actsPath = new URL('../data/activities.json', HERE);
let acts = { updatedAt: null, items: [] };
try { acts = JSON.parse(fs.readFileSync(actsPath, 'utf8')); } catch { /* 첫 실행 */ }
const FRESH_PER_BOARD = Number(process.env.FRESH_PER_BOARD || 20);   // 장학 게시판 하나에서 한 실행에 상세까지 읽는 새 글 상한 (2026-09-30 40 → 20)
const ACT_FRESH_MAX = 20;    // 게시판 하나에서 한 실행에 상세까지 읽는 새 글 상한 (장학도 20 · FRESH_PER_BOARD)
/* 대외활동 유료 관문 (2026-11-25 · 설계 docs/designs/paid-gate-activities.md 5-1) — 활동 스위치(card-read-config.json 의 enabled 와 activities.enabled 둘 다)가 켜져 있으면
   처음 본 게시판 활동 글에 숨김 표시(paidGate · 한국 날짜)를 단다. 그 글은 AI 카드가 실려야 학생 화면에 보인다(앱 match-engine publishedActivities).
   「보이는가」는 앱과 같은 함수(paidGateOpen)와 결과 파일(data/act-read.json — 🔴 읽기만 한다 · 쓰는 것은 유료 로봇)로 가린다 — 피드 상한이 보이는 글만 세려고 */
const CARD_CFG = (() => { try { return JSON.parse(fs.readFileSync(new URL('card-read-config.json', HERE), 'utf8')); } catch { return {}; } })();
const ACT_READ = (() => { try { return JSON.parse(fs.readFileSync(new URL('../data/act-read.json', HERE), 'utf8')); } catch { return null; } })();
const { paidGateOpen } = createRequire(import.meta.url)('../match-engine.js');
const kstDay = () => new Date(Date.now() + 9 * 3600 * 1000).toISOString().slice(0, 10);
const ACT_CAP = 200;         // 폰이 통째로 받는 파일 — 상한을 두어 작게 유지한다
/* 관리자가 숨긴 글 (activity-config.json hideUrls · 2026-09-29) — 지우지 않고 hidden 표식을 붙인다(되살리기가 된다) */
let actHide = new Set();
/* 관리자의 「올리기」·「올리기 취소」(activity-config.json paidOpenUrls · 2026-11-26 리뷰 3차 M3) — 실행마다 그대로 다시 건다(act-card applyAdminOpen). 칸이 없거나 못 읽으면 null(건드리지 않는다) */
let actOpen = null;
try {
  const actCfg = JSON.parse(fs.readFileSync(new URL('activity-config.json', HERE), 'utf8'));
  actHide = new Set((actCfg.hideUrls || []).map(canonUrl));
  const po = actCfg.paidOpenUrls;
  if (po && typeof po === 'object' && !Array.isArray(po)) actOpen = new Map(Object.entries(po).map(([u, by]) => [canonUrl(u), String(by || '')]));
} catch { /* 설정 없음 */ }

/* ── 재단·지자체 장학 게시판 → 교외 공고 확대 (2026-09-26 · 노션 F-13) ─────────────
   external-sources.json 의 boardUrl 이 있는 곳(find-boards.mjs 가 찾았거나 사람이 적은 곳)을 같은 루프에서
   role:'external' 로 읽는다. 학교가 없는 전국 글이라 notices.json 에 넣을 수 없다(dropUnserved 가 버리고,
   알림이 '우리 학교 새 공고'로 센다) — data/external.json 에 따로 싣고 홈의 '재단·지자체 새 공고'에 보인다.
   주최(host)는 설정에서 받는다 — 제목으로 짐작하지 않는다(원칙 8-1). 장부는 seen-external.json. */
const extCfgPath = new URL('external-sources.json', HERE);
let extCfg = { sources: [] };
try { extCfg = JSON.parse(fs.readFileSync(extCfgPath, 'utf8')); } catch { /* 설정 없음 */ }
const seenExtPath = new URL('seen-external.json', HERE);
let seenExt = {};
try { seenExt = JSON.parse(fs.readFileSync(seenExtPath, 'utf8')); } catch { /* 첫 실행 */ }
rekeyLedger(seenExt);   // 같은 열쇠 규칙(urlKey)으로 적는 장부 — 위 seen 과 같은 이유
const extPath = new URL('../data/external.json', HERE);
let ext = { updatedAt: null, items: [] };
try { ext = JSON.parse(fs.readFileSync(extPath, 'utf8')); } catch { /* 첫 실행 */ }
const EXT_FRESH_MAX = 20;
const EXT_CAP = 200;
/* 메뉴/공고 판정은 clean-title.mjs의 isMenuEntry 한 곳에만 둔다 — 브라우저 수집기와 갈라지면
   같은 게시판을 두 로봇이 다르게 읽는다(2026-08-02 '…안내' 공고 대량 유실 사고) */
/* 접수 기간 한 줄을 뽑는 규칙은 collector/deadline-hint.mjs 한 곳 — 브라우저 수집기와 공용이다.
   여기 정규식을 되살리지 말 것(두 벌이 갈라져 학생 화면에 게시판 껍데기가 떴다 · 2026-09-12). */

const UA = FETCH_HEADERS;   // 규칙은 http-headers.mjs 한 곳 (2026-08-20)

/* extractLinks 는 board-links.mjs 로 옮겼다 (2026-09-26) — 재단 게시판 찾기 로봇과 같은 눈으로 읽는다 */

/* 공고 상세 페이지에서 첨부파일과 마감 단서 추출 */
async function fetchDetail(item) {
  try {
    /* 규칙이 있는 게시판은 JSON 으로(activity-detail-rules.mjs) — 온통청년은 평문 HTML 이 메뉴뿐이라 글자 0줄이었다(2026-10-28). 규칙이 없으면 예전처럼 */
    const ruled = await detailByRule(item.url);
    if (ruled) return { attachments: ruled.attachments, deadlineHint: deadlineHintFrom(ruled.text.replace(/\s+/g, ' ')), text: ruled.text };
    const res = await relayFetch(item.url, { redirect: 'follow', headers: UA, signal: AbortSignal.timeout(15000) });   // 막힌 사이트의 상세 글도 목록과 같은 길로(collector/relay.mjs)
    if (!res.ok) return { attachments: [], deadlineHint: null };
    const html = await res.text();
    const links = extractLinks(html, item.url);
    /* 첨부는 attachment-link.mjs detailAttachments 한 곳 (2026-10-05) — 따옴표 짝 · 주석 걷기 · 내려받기 스크립트 → 진짜 주소.
       `&#038;`·`&amp;` 는 주소로 풀기 전에 되돌린다(board-links.mjs hrefText · 2026-10-03) */
    const attachments = detailAttachments(html, item.url, { decode: hrefText });
    const text = html.replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<style[\s\S]*?<\/style>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

    /* 본문 글자도 돌려준다 (2026-09-29) — 활동 글은 여기서 모집기간·자격·혜택을 원문 그대로 발췌한다(activity-excerpts.mjs).
       🔴 **줄을 살린 글자**(htmlToLines)여야 한다 — 위의 text 는 한 줄로 뭉갠 것이라 발췌기가 200자 넘는 줄로 보고 통째로 건너뛴다
       (2026-09-30 첫 실행 · 26건 전부 마감 0건). 마감 단서 한 줄(deadlineHint)은 예전대로 뭉갠 글자에서 읽는다. */
    return { attachments, deadlineHint: deadlineHintFrom(text), text: htmlToLines(html) };
  } catch {
    return { attachments: [], deadlineHint: null, text: '' };
  }
}

/* netReason·fetchBoard 는 fetch-board.mjs 로 옮겼다 (2026-09-30) — 교내 소식 로봇(collect-news.mjs)과 같은 것을 쓴다 */

/* 목록 행이 진짜 링크가 아닌 게시판 — 주소를 유추하지 말고 **게시판이 실제로 쓰는 것**만 쓴다
   (경희대에서 세 번 틀린 뒤 세운 규칙). 두 형태 다 실제로 열어서 확인해 둔 것이다.
   · json : 화면은 SPA라 껍데기만 오지만 목록을 주는 내부 API가 따로 있다.
   · dataId: 행이 <a href="javascript:" data-id="…">라 평범한 fetch로도 번호는 뽑힌다. */
const BOARD_RULES = {
  /* 한양대 「서울 장학안내 › 장학공지」(sc.hanyang.ac.kr/-12 · 2026-10-14 개발자 결정 13 "수단과 방법을 가리지 않고"):
     행이 <a href="#none" onclick="_kr_ac_hanyang_bbs_web_portlet_BbsPortlet_viewMessage(219501, true, false)"> 이고 날짜는 <span class="date">2026. 6. 23</span>.
     상세는 같은 주소에 view_message + messageId — 홈 화면의 '최근 글' 링크가 그 꼴이었고(정찰 2026-10-14 · 샌드박스 Playwright) 그 주소로 열면 그 글 제목이 h 태그에 있다.
     전체공지의 장학 필터(www.hanyang.ac.kr notice_all)는 그대로 두고 이 게시판을 둘째 줄로 더한다(줄의 rule 열쇠로만 이 규칙을 쓴다 — 전체공지 줄은 보통 링크다). */
  '한양대학교 장학안내': {
    kind: 'onclick',
    fn: /BbsPortlet_viewMessage\(\s*(\d+)/,
    detail: (id, boardUrl) => `${String(boardUrl).split(/[?#]/)[0]}?p_p_id=kr_ac_hanyang_bbs_web_portlet_BbsPortlet&p_p_lifecycle=0&_kr_ac_hanyang_bbs_web_portlet_BbsPortlet_action=view_message&_kr_ac_hanyang_bbs_web_portlet_BbsPortlet_messageId=${id}`,
    evidence: '정찰 2026-10-14(샌드박스 Playwright): 목록 행 onclick viewMessage(219501) · 홈의 최근 글 링크 …/-12?…action=view_message&…messageId=219501 · 그 주소를 새 탭으로 열면 「[교내] 2026-2학기 … 가계곤란장학 2차 신청 안내」가 제목 자리에',
  },
  '서강대학교': {
    kind: 'json',
    api: 'https://www.sogang.ac.kr/api/api/v1/mainKo/BbsData/boardList?pageNum=1&pageSize=30&bbsConfigFk=141',
    // 상세 주소는 목록 행을 실제로 눌러서 받아 적었다 (2026-08-02): /ko/detail/<pkId>?bbsConfigFk=141
    detail: (id) => `https://www.sogang.ac.kr/ko/detail/${id}?bbsConfigFk=141&namepage=ScholarshipNotice`,
  },
  '서울교육대학교': {
    kind: 'dataId',
    detail: (id) => `https://www.snue.ac.kr/snue/na/ntt/selectNttInfo.do?mi=3004&bbsId=1083&nttSn=${id}`,
  },
  /* 전북대: 행이 <a href="javascript:;" onclick="pf_DetailMove('215647')">.
     상세 주소는 유추하지 않고 페이지의 함수를 그대로 읽었다 —
     pf_DetailMove는 action을 '/web/Board/<번호>/detailView.do'로 놓고 폼을 보낸다.
     실제로 열어 제목이 맞는지 확인했다(200·일치). */
  '전북대학교': {
    kind: 'onclick',
    fn: /pf_DetailMove\(\s*['"](\d+)['"]/,
    detail: (id) => `https://www.jbnu.ac.kr/web/Board/${id}/detailView.do?category=6`,
  },
  /* 청년재단(전국 · 대외활동 출처 · 학교가 없어 주최 이름으로 찾는다): 행이 <a onclick="fn_detail('10053','BBSMSTR_000000000367')">.
     옛 주소(boardList.do?bbsId=…367)는 2026-10-04 에 404 — 지금 목록은 사이트 메뉴 「공지사항」의 board.do?boardType=notice.
     상세 주소는 짐작이 아니라 **재단 첫 화면이 실제로 거는 링크 꼴**(boardDetail.do?boardType=notice&bbsId=…&nttNo=…)이고,
     열어서 그 글 제목이 뜨고 옆 글 제목은 안 뜨는 것을 확인했다(nttNo 10053 · 2026-10-04). */
  '청년재단': {
    kind: 'onclick',
    fn: /fn_detail\(\s*['"](\d+)['"]\s*,\s*['"](BBSMSTR_\d+)['"]/,
    titleIn: /<strong[^>]*>([\s\S]*?)<\/strong>/,   // <a> 가 줄 전체 — <span>807</span><strong>제목</strong><span>날짜</span><span>조회</span>
    detail: (id, _board, hit) => `https://kyf.or.kr/user/boardDetail.do?boardType=notice&bbsId=${hit[2]}&nttNo=${id}`,
  },
  /* 동국 WISE: 「장학/봉사」 게시판(/article/servicenotice/list · 2026-10-04 사이트 메뉴에서) 행이 goDetail(번호).
     교내 소식 로봇이 이미 확인해 쓰는 규칙을 **그대로 불러 쓴다**(베끼지 않는다) — /article/<게시판>/detail/<번호> ·
     페이지의 goDetail 이 그 주소로 폼을 보내고, GET 으로 열어 그 글 제목을 확인했다(520676). */
  '동국대학교 WISE캠퍼스': { ...NEWS_BOARD_RULES['동국대학교 WISE캠퍼스'], titleIn: /<p class="tit">([\s\S]*?)<\/p>/ },   // <a> 가 줄 전체(번호·분류·제목·날짜·작성자·조회)
};

/* stripSessionId 도 board-links.mjs 로 옮겼다 (2026-09-26) */

async function rowsByRule(rule, boardUrl, fetchOpts = {}) {
  if (rule.kind === 'json') {
    const r = await fetchBoard(rule.api, fetchOpts);
    if (!r.ok) throw new Error(`API HTTP ${r.status}`);
    const j = await r.json();
    // 목록이 어디 있는지는 학교마다 다르다 — 서강은 data.list 처럼 한 겹 더 들어가 있다.
    // 배열이 나올 때까지 흔한 이름을 두 겹까지 따라간다.
    const dig = (o, d = 0) => {
      if (Array.isArray(o)) return o;
      if (!o || typeof o !== 'object' || d > 2) return null;
      for (const k of ['list', 'data', 'content', 'result', 'items', 'rows']) {
        const hit = dig(o[k], d + 1);
        if (hit) return hit;
      }
      return null;
    };
    const rows = dig(j) || [];
    return rows.map((x) => ({
      title: String(x.title || x.subject || '').replace(/\s+/g, ' ').trim(),
      url: rule.detail(x.pkId ?? x.id ?? x.seq),
    })).filter((x) => x.title && !/undefined|null/.test(x.url));
  }
  const r = await fetchBoard(boardUrl, fetchOpts);
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  const html = await r.text();
  if (rule.kind === 'onclick') {
    // 행 전체를 잡아 클릭 스크립트의 글 번호와 제목을 짝짓는다
    // 따옴표 종류를 역참조로 맞춘다 — onclick="pf_DetailMove('215647')"처럼
    // 큰따옴표 안에 작은따옴표가 들어 있어 [^"']로는 거기서 끊긴다(전북대에서 실제로 겪음)
    return [...html.matchAll(/<a\b[^>]*onclick\s*=\s*(["'])((?:(?!\1)[\s\S])*)\1[^>]*>([\s\S]*?)<\/a>/gi)].map((m) => {
      const hit = m[2].match(rule.fn) || [];
      const id = hit[1];
      const inner = rule.titleIn ? ((m[3].match(rule.titleIn) || [])[1] ?? m[3]) : m[3];   // 링크가 줄 전체(번호·날짜·조회수)를 감싸면 제목 칸만
      return id ? { title: inner.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim(), url: rule.detail(id, boardUrl, hit) } : null;   // hit: 번호가 둘인 게시판(청년재단 nttNo·bbsId) · 둘째 인자는 소식 규칙과 같은 꼴(게시판 주소)
    }).filter((x) => x && x.title);
  }
  // dataId — 목록 HTML에서 번호와 제목을 짝지어 뽑는다
  return [...html.matchAll(/data-id=["'](\d+)["'][^>]*>([\s\S]{0,300}?)<\/a>/g)].map((m) => ({
    title: m[2].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim(),
    url: rule.detail(m[1]),
  })).filter((x) => x.title);
}

/* ── 목록 페이지 넘기기 (2026-08-17) ────────────────────────────────────────
   알아낸 방식은 collector/pagination.json에 적어 두어 매일 다시 헤매지 않는다.
   '안 되는 게시판'도 적어 두지만 영구 포기는 아니다 — 14일 뒤 한 번 더 본다(게시판 개편). */
const PAGES = Number(process.env.BOARD_PAGES || 3);          // 1페이지 + 뒤 2페이지
const pagePath = new URL('pagination.json', HERE);
let pageMemo = {};
try { pageMemo = JSON.parse(fs.readFileSync(pagePath, 'utf8')); } catch { /* 첫 실행 */ }
const pageNotes = [];
const todayStr = new Date().toISOString().slice(0, 10);

async function readMorePages(boardUrl, firstRows, readPage, ctx = { dead: false }) {
  if (PAGES <= 1) return { rows: [], note: '' };
  const learned = pageMemo[boardUrl];
  if (!shouldRetry(learned)) return { rows: [], note: '' };
  const firstKeys = firstRows.map((r) => urlKey(r.url));
  const rows = [];
  let way = learned && learned.ok !== false ? learned.way : null;
  for (let pageNo = 2; pageNo <= PAGES; pageNo += 1) {
    const cands = pageCandidates(boardUrl, pageNo, way ? { way } : null);
    let got = null;
    for (const c of cands) {
      let page;
      try { page = await readPage(c.url); } catch { continue; }
      if (!page || !page.length) continue;
      /* 받아 온 목록이 1페이지와 사실상 같으면 게시판이 그 파라미터를 무시한 것이다.
         여기서 걸러 내지 않으면 같은 공고를 몇 번씩 담는다. */
      if (samePage(firstKeys, page.map((r) => urlKey(r.url)))) continue;
      got = { rows: page, way: c.way };
      break;
    }
    if (!got) {
      if (pageNo === 2) {   // 2페이지부터 못 넘겼다 = 이 게시판은 페이지 넘기기가 안 된다
        if (ctx.dead) return { rows: [], note: '' };
    pageMemo[boardUrl] = { ok: false, checkedAt: todayStr };
        return { rows, note: '' };
      }
      break;                // 3페이지가 없는 것은 정상 (공고가 그만큼 없는 게시판)
    }
    way = got.way;
    if (ctx.dead) return { rows: [], note: '' };
    pageMemo[boardUrl] = { ok: true, way, checkedAt: todayStr };
    rows.push(...got.rows);
    firstKeys.push(...got.rows.map((r) => urlKey(r.url)));   // 다음 페이지 비교 기준에 누적
  }
  return { rows, note: rows.length ? `${PAGES - 1}페이지 더 읽어 ${rows.length}행 추가` : '' };
}

const results = [];
const freshAll = [];
/* 이번 실행에 받은 상세 화면 줄 글자 — 글 객체 → 글자 (저장하지 않는다 · 아래 '껍데기를 걷은 본문' 단락이 쓴다 · 2026-10-05 점검 collect-04·07) */
const runBodies = new Map();
/* 공고 하나의 상세를 읽어 본문(이번 실행 장부)·첨부·기간 힌트를 붙인다 — 장학·대외활동·재단 공고가 같은 4줄을 세 번 두던 것(2026-11-19) */
async function readDetailInto(it) {
  const detail = await fetchDetail(it);
  if (detail.text) runBodies.set(it, detail.text);   // 껍데기를 걷은 기간 힌트·본문 마감은 발행 단계에서(이번 실행의 같은 호스트 글까지 배운 뒤)
  it.attachments = detail.attachments;
  it.deadlineHint = detail.deadlineHint;
  return detail;
}
/* 대외활동·공모전 — 전용 게시판의 상태와 이번에 새로 주운 글. 장학 results 와 분리해 두는 이유:
   health.json(연속 실패 장부)은 prune-health.mjs 가 schools.json 이름으로 고아를 지우므로
   전용 게시판을 거기 섞으면 매 실행 지워진다. 전용 게시판 상태는 리포트에만 적는다. */
const actResults = [];
const freshActs = [];
/* 재단·지자체 게시판 — 상태와 새 글. health.json 에는 넣지 않는다(prune-health 가 schools.json 이름으로 고아를 지운다). */
const extResults = [];
const freshExt = [];

/* 게시판 하나를 두 역할이 나눠 읽는다 — role:'scholarship' 은 장학 피드 + 활동, role:'activity' 는 활동만 */
const boards = (cfg.schools || []).map((s) => ({ ...s, role: 'scholarship' }))
  .concat((actCfg.sources || []).map((s) => ({ ...s, role: 'activity' })))
  .concat((extCfg.sources || []).filter((s) => s.boardUrl).map((s) => ({ ...s, role: 'external' })));

/* 리포트에 적는 이름과 그 이름이 들어갈 표 — 수집 본문과 시한 초과 처리가 같은 것을 써야 한다 */
const boardLabel = (s) => (s.campus && s.campus !== '공통' ? `${s.school} ${s.campus}` : s.school || (s.host || '전국'))
  + (s.role === 'activity' ? ' 대외활동·공모전' + (s.school && /「[^」]+」/.test(s.note || '') ? ` ${(s.note.match(/「[^」]+」/) || [''])[0]}` : '') : '');   // 한 학교 게시판 여럿이 리포트에서 같은 이름이 되지 않게 (2026-09-30 실측 · 경희대 3줄)
const bucketOf = (s) => (s.role === 'activity' ? actResults : (s.role === 'external' ? extResults : results));

/* 오래 죽은 게시판은 가볍게 한 번만 두드린다 (2026-12-18 · 규칙은 source-health.mjs lightFetchFor 한 곳) — 장부는 지난 실행까지의 것(읽기만 한다 · 저장은 아래 장부 단락) */
const readLedger = (name) => { try { return JSON.parse(fs.readFileSync(new URL(name, HERE), 'utf8')); } catch { return {}; } };
const prevSchoolHealth = readLedger('health.json');
const prevSourceHealth = readLedger('source-health.json');
const lightBoards = [];
function fetchOptsFor(s) {
  const o = s.role === 'scholarship' ? lightFetchFor(prevSchoolHealth[boardLabel(s)], { school: true }) : lightFetchFor(prevSourceHealth[s.boardUrl]);
  if (o) lightBoards.push(boardLabel(s));
  return o || {};
}

/* 한 게시판에서 같은 글은 한 번만 (2026-12-18 실측) — 목록 2·3쪽에도 위에 고정된 같은 글이 다시 나와(가천대 128290 이 세 번)
   상세를 세 번 받고(가천대 한 곳에 28~40초) 리포트에 세 줄 · '새 공고' 수에 세 번 셌다. 데이터는 뒤에서 dedupeNotices 가 합쳐 티가 안 났다.
   같음은 urlKey 한 곳 · 처음 나온 줄(1쪽)을 남긴다. */
function onceEach(rows) {
  const had = new Set();
  return rows.filter((r) => { const k = urlKey(r.url); if (had.has(k)) return false; had.add(k); return true; });
}

/* 게시판 하나를 읽는다. `return` 은 옛 `continue` — 이 게시판을 마치고 다음으로 간다는 뜻. */
async function harvestBoard(s, ctx = { dead: false }) {
  const isAct = s.role === 'activity';
  const isExt = s.role === 'external';
  const name = boardLabel(s);
  const bucket = bucketOf(s);
  if (!s.boardUrl) {
    bucket.push({ name, status: '⚙️ 게시판 주소 미설정' + (s.note ? ` (${s.note})` : ''), items: [] });
    return;
  }
  /* 브라우저 담당 게시판(schools.json collector:'browser' · 2026-09-30) — 같은 게시판을 하루 두 번 두드리지 않는다.
     실측: 일반 로봇은 이 다섯 곳에서 🟡 0건, 브라우저는 정상. health 는 이 상태를 세지 않는다(⚙️ 처럼). */
  if (s.role === 'scholarship' && s.collector === 'browser') {
    bucket.push({ name, status: '🖥 브라우저 담당 게시판 — 일반 로봇은 건너뜀', items: [] });
    return;
  }
  /* 공공·재단 게시판은 robots.txt 가 막은 길이면 읽지 않는다 (2026-09-29 · 4차 리서치 — 접근 제한을 깨고 긁는 것은 불법행위가 될 수 있다).
     학교 게시판(role scholarship)은 지금까지처럼 읽는다. 파일이 없거나 못 받으면 읽어도 된다고 본다(robots.mjs). */
  if ((isAct || isExt) && !(await robotsAllows(s.boardUrl))) {
    bucket.push({ name, key: s.boardUrl, status: '⛔ robots.txt 가 막아 둔 주소 — 읽지 않았습니다 (출처를 바꾸거나 보관하세요)', items: [] });
    return;
  }
  try {
    /* 규칙 열쇠 — 줄에 rule 이 적혀 있으면 그 규칙(한 학교가 게시판 둘을 쓰고 한쪽만 클릭형일 때 · 2026-10-14 한양대), 없으면 학교 이름 · 학교 없는 전국 출처는 주최 이름 */
    const rule = BOARD_RULES[s.rule || s.school || s.host];
    const fetchOpts = fetchOptsFor(s);   // 오래 죽은 게시판이면 가볍게 한 번(2026-12-18) — 첫 목록만 · 열렸으면 뒤 페이지는 평소대로
    let rawLinks;
    if (rule) {
      rawLinks = await rowsByRule(rule, s.boardUrl, fetchOpts);   // 링크가 아닌 행을 쓰는 게시판
    } else {
      const res = await fetchBoard(s.boardUrl, fetchOpts);
      if (ctx.dead) return;   // 시한을 넘겨 버려진 게시판 — 리포트·장부를 더 건드리지 않는다
      if (!res.ok) {
        bucket.push({ name, key: s.boardUrl, status: `⚠️ 접속 실패 (HTTP ${res.status}) — 주소 수정 필요`, items: [] });   // 활동·재단 게시판도 제 표에 (리뷰 2026-09-29)
        return;
      }
      rawLinks = extractLinks(await res.text(), s.boardUrl);
      /* 목록 2페이지부터도 훑는다 (2026-08-17) — 상단 고정 공지가 많은 게시판은 실공고가
         1페이지 밖으로 밀리면 영영 안 잡혔다. 장부를 비워도 안 잡힌다(게시판에 그 순간
         떠 있는 것만 읽으므로). 규칙·경위는 collector/paginate.mjs 첫머리. */
      const extra = await readMorePages(s.boardUrl, rawLinks, (u) => fetchBoard(u).then(async (r) => (r.ok ? extractLinks(await r.text(), u) : [])), ctx);
      if (ctx.dead) return;   // 페이지를 넘기는 사이 시한이 지났다 — 리포트 메모도 남기지 않는다
      rawLinks = rawLinks.concat(extra.rows);
      if (extra.note) pageNotes.push(`${name}: ${extra.note}`);
    }
    /* 대외활동·공모전 — 같은 rawLinks 에서 갈라 담는다 (판정은 activity-kind.mjs 한 곳).
       장학 낱말 규칙(KEYWORDS)을 넘겨 '봉사장학·인턴장학' 같은 장학 제도는 장학 쪽에 남긴다. */
    {
      const actItems = rawLinks
        .map((i) => ({ ...i, kind: activityKind(i.title, { scholarship: KEYWORDS }) }))
        .filter((i) => i.kind)
        .filter((i) => !isMenuEntry(i.title))
        .filter((i) => !isAttachmentEntry(i))
        .filter((i) => !unreadableSource(i.url));   // 인스타그램·페이스북 게시물은 들이지 않는다(2026-10-16 · activity-kind.mjs)
      const freshA = onceEach(actItems.filter((i) => !seenAct[urlKey(i.url)])).slice(0, ACT_FRESH_MAX);
      for (const it of freshA) {
        if (ctx.dead) return;
        const detail = await readDetailInto(it);
        /* 원문 발췌 (2026-09-29) — 모집기간→마감일(장학과 같은 규칙) · 활동기간·대상·혜택·주최·인원은 원문 문장 그대로. 없으면 비운다 */
        const ex = activityExcerpts(detail.text);
        if (ex.deadline) it.deadline = ex.deadline;
        if (ex.excerpts.length) it.excerpts = ex.excerpts;
        /* 자격·제외·우선 선발·원문 안내 (2026-10-01) — 장학 발췌기 규칙 그대로(activityDetails). 앱이 장학과 같은 엔진으로 적합도를 낸다 */
        if (detail.text) putActivityDetails(it, activityDetails(detail.text, it.title));
        if (detail.text) putActivityDocuments(it, activityDocuments(detail.text));   // 제출 서류 목록(2026-10-30 · 원문 글자 그대로 · 없으면 칸이 없다)
        const field = activityField(it.title, it.kind);
        if (field) it.field = field;
        it.excerptsAt = new Date().toISOString().slice(0, 10);   // 원문을 읽은 날 — 아래 소급 보강이 다시 읽지 않게
        if (detail.text) it.attachV = ACT_ATTACH_V;   // 첨부도 이 판으로 읽었다(readDetailInto) — 못 받은 날은 적지 않는다(다음 실행이 다시 읽는다)
        it.school = s.school || '';
        it.campus = s.campus === '공통' ? '' : (s.campus || '');
        if (!it.school && s.host) it.host = s.host;   // 전국 글은 주최를 설정에서 받는다(제목으로 짐작하지 않는다)
        it.foundAt = new Date().toISOString().slice(0, 10);
        stampNewActivity(it, CARD_CFG, kstDay());   // 유료 관문 — 스위치가 켜져 있으면 숨김 표시를 단다(처음 본 글을 만드는 이 자리 하나에서만 · act-card.mjs)
        seenAct[urlKey(it.url)] = it.foundAt;
        freshActs.push(it);
      }
      if (ctx.dead) return;
      if (isAct) {
        actResults.push({
          name,
          key: s.boardUrl,   // 연속 실패 장부(source-health.json)의 열쇠 — 이름은 리포트용이라 바뀔 수 있다
          status: actItems.length ? `✅ 정상 (활동·공모전 ${actItems.length}건 감지)` : '🟡 접속은 되지만 활동·공모전 글을 찾지 못함 — 게시판 종류 확인 필요',
          items: freshA,
        });
        return;   // 전용 게시판은 장학 피드에 담지 않는다
      }
      if (freshA.length) actResults.push({ name: `${name} (장학 게시판에서 발견)`, status: '✅', items: freshA });
    }
    if (isExt) {
      /* 재단·지자체 게시판 — 장학 낱말 규칙은 학교 게시판과 같다. 학교 대신 host(주최)를 단다. */
      const extItems = rawLinks
        .filter((i) => KEYWORDS.test(i.title))
        .filter((i) => !isMenuEntry(i.title))
        .filter((i) => !isAttachmentEntry(i));
      const freshE = onceEach(extItems.filter((i) => !seenExt[urlKey(i.url)])).slice(0, EXT_FRESH_MAX);
      for (const it of freshE) {
        if (ctx.dead) return;
        const detail = await readDetailInto(it);
        const exd = activityExcerpts(detail.text);   // 재단 공고도 마감일은 같은 규칙으로 읽는다 (발췌 줄은 장학 카드가 아니라 안 싣는다)
        if (exd.deadline) it.deadline = exd.deadline;
        it.school = '';
        it.campus = '';
        it.host = s.host || '';
        it.foundAt = new Date().toISOString().slice(0, 10);
        seenExt[urlKey(it.url)] = it.foundAt;
        freshExt.push(it);
      }
      if (ctx.dead) return;
      extResults.push({
        name,
        key: s.boardUrl,
        status: extItems.length ? `✅ 정상 (장학 공고 ${extItems.length}건 감지)` : '🟡 접속은 되지만 장학 공고를 찾지 못함 — 게시판이 맞는지 확인 필요',
        items: freshE,
      });
      return;   // 재단 글은 학교 피드(notices.json)에 담지 않는다
    }
    const items = rawLinks
      .filter((i) => KEYWORDS.test(i.title))
      .filter((i) => !isMenuEntry(i.title))     // 옆 메뉴 제외 (실공고 신호가 있으면 남긴다)
      // 첨부파일 내려받기 링크 제외 — 안 막으면 '…포스터.png' 같은 파일 이름이 공고로 뜬다
      .filter((i) => !isAttachmentEntry(i))
      .filter((i) => !pastYearTitle(i.title, todayStr));   // 지난 해 글은 상세도 읽지 않는다 (2026-11-19)
    // 이미 본 글인지는 정규화한 주소로 판정 — 정렬 순번만 바뀐 같은 글을 '신규'로 담지 않기 위해
    /* 한 실행에 상세까지 읽는 새 글 상한 (2026-09-30 · 44개교 첫 실행 실측: 75개 게시판 중 21곳만 보고 예산 8분이 끝났다 —
       되살린 학교마다 한 달치 새 글이 쌓여 게시판 하나가 상세 40건을 읽느라 2~3분씩 걸렸다). 못 읽은 글은 seen 에 안 적히므로
       다음 실행이 이어서 읽는다. 40 → 20: 한 게시판이 오래 붙들지 않게 해 회전이 빨라진다(활동·재단 게시판과 같은 값). */
    const fresh = onceEach(items.filter((i) => !seen[i.url] && !seen[urlKey(i.url)])).slice(0, FRESH_PER_BOARD);

    // 상세 페이지 방문: 첨부양식·마감 단서 수집
    for (const it of fresh) {
      if (ctx.dead) return;
      const detail = await readDetailInto(it);
      it.school = s.school;
      it.campus = s.campus === '공통' ? '' : s.campus;
      it.foundAt = new Date().toISOString().slice(0, 10);
      seen[urlKey(it.url)] = it.foundAt;
      freshAll.push(it);
    }
    if (ctx.dead) return;
    results.push({
      name,
      status: items.length ? `✅ 정상 (실공고 ${items.length}건 감지)`
        : ('🟡 접속은 되지만 실공고를 찾지 못함 — 공지 목록 페이지인지 확인 필요'
          + (browserSchools.has(s.school) ? ' · 브라우저 로봇도 읽는 학교라 collector:"browser" 로 옮길 후보' : '')),
      items: fresh,
    });
  } catch (e) {
    if (ctx.dead) return;
    // 이유를 그대로 적는다 — ENOTFOUND면 주소가 없는 것이고, TIMEOUT이면 학교가 느린 것이라
    // 해야 할 일이 정반대다. 'TypeError'만 적으면 둘을 구분할 수 없다.
    bucket.push({ name, key: s.boardUrl, status: `⚠️ 오류 (${netReason(e)}) — 주소 확인 필요`, items: [] });
  }
}

const humanMs = (ms) => { const sec = Math.round(ms / 1000); return sec < 60 ? `${sec}초` : `${Math.floor(sec / 60)}분${sec % 60 ? ` ${sec % 60}초` : ''}`; };
/* 이번 실행은 커서 자리부터 — 예산에 걸려 잘리는 학교가 매번 같지 않도록 (browser-collect 와 같은 규칙) */
const order = rotateOrder(boards.length, cursor.next || 0);
let doneCount = 0;
const skippedByBudget = [];
for (const idx of order) {
  const s = boards[idx];
  const name = boardLabel(s);
  /* 시작해도 되나 — '남은 시간 > 0' 이 아니라 '최소 여유(MIN_ROOM_MS)가 남았나'를 묻는다.
     예산 끝에 집은 게시판은 시한(BOARD_HARD_MS)까지 더 돌 수 있으므로 그만큼은 단계 상한이 품는다(리뷰 2026-09-29 · 2026-09-30 조정). */
  if (!budget.hasRoom(MIN_ROOM_MS)) {
    skippedByBudget.push(name);
    bucketOf(s).push({ name, key: s.boardUrl, status: `⏰ 시간 예산(${humanMs(BUDGET_MS)}) 소진 — 이번 실행은 건너뜀, 다음 실행이 여기부터 이어서 봅니다`, items: [] });
    continue;
  }
  const t0 = Date.now();
  console.log(`[${Math.round(budget.elapsed() / 1000)}s] ▶ ${name}`);
  const ctx = { dead: false };
  const r = await withDeadline(harvestBoard(s, ctx), BOARD_HARD_MS);
  if (r === TIMED_OUT) {
    ctx.dead = true;   // 아직 도는 작업은 결과를 버린다 — 저장이 끝난 뒤 장부·리포트에 끼어들지 못하게
    bucketOf(s).push({ name, key: s.boardUrl, status: `⛔ 응답이 멈춰 ${humanMs(BOARD_HARD_MS)}에서 강제 중단 — 여기까지 주운 공고만 저장합니다`, items: [] });
  }
  console.log(`[${Math.round(budget.elapsed() / 1000)}s] ◀ ${name} (${Math.round((Date.now() - t0) / 1000)}초)`);
  doneCount++;
}
cursor.next = nextCursor(boards.length, cursor.next || 0, doneCount);
cursor.updatedAt = new Date(Date.now() + 9 * 3600000).toISOString().slice(0, 16).replace('T', ' ');
fs.writeFileSync(cursorPath, JSON.stringify(cursor, null, 1));

fs.writeFileSync(seenPath, JSON.stringify(seen, null, 1));
fs.writeFileSync(seenActPath, JSON.stringify(seenAct, null, 1));
fs.writeFileSync(seenExtPath, JSON.stringify(seenExt, null, 1));
fs.writeFileSync(pagePath, JSON.stringify(pageMemo, null, 1));

/* ── 학교 홈페이지 껍데기를 걷은 본문 (2026-10-05 점검 collect-04·07 · 규칙은 notice-deadline.mjs makeBodyReader 한 곳) ──
   ① 기간 힌트: 항공대 글 19건의 힌트가 전부 머리 배너(교수 채용 `접수기간 : 2026.10.15.(목) 13:30까지`)였다 — 같은 호스트 여러 쪽에
      똑같이 나오는 줄을 걷고 다시 읽는다. 이번 실행 글은 늘 · 실린 글은 힌트가 껍데기에서 시작했을 때만(원칙 7 소급 · 원문이 없으면 비운다).
   ② 본문 마감(bodyDeadline): 자동 등록이 '이미 끝난 공고'를 등록하지 않게 — 본문에만 기간이 적힌 글이 마감 없이 등록됐다가 몇 분 뒤
      발췌기에서 지난 마감을 받았다(10-04 항공대 2건 · 등록 뒤 마감 경과 20건). 판독기는 장학·활동과 같은 것(activityExcerpts → extractDeadline).
   🔴 껍데기를 모르는 호스트(저장된 쪽 3쪽 미만)는 손대지 않는다 — 배너 날짜가 모든 글의 마감이 되는 것이 '마감 모름'보다 나쁘다. */
const readJsonOr = (u, d) => { try { return JSON.parse(fs.readFileSync(u, 'utf8')); } catch { return d; } };
const bodyReader = makeBodyReader({
  ...corporaFrom(readJsonOr(new URL('extracted/notices-text.json', HERE), {}), readJsonOr(new URL('extracted/browser-bodies.json', HERE), {})),
  run: runBodies,
  extract: (t) => activityExcerpts(t).deadline,
  lastDateIn: createRequire(import.meta.url)('../verify/entry-rules.cjs').lastDateIn,
});
for (const it of freshAll) { bodyReader.heal(it, true); bodyReader.fill(it); }
for (const it of freshActs.concat(freshExt)) bodyReader.heal(it, true);

/* 앱 발행: 최신 공고를 학교별로 병합, 학교당 최대 15건·전체 200건 유지 */
notices.items = freshAll.concat(notices.items || []);
/* 수집일로부터 60일 지난 공고는 자동 삭제 (마감 공고 정리) */
const cutoff = new Date(Date.now() - 60 * 86400000).toISOString().slice(0, 10);
notices.items = notices.items.filter((n) => (n.foundAt || '9999') >= cutoff);
/* 예전에 담긴 첨부파일 링크도 매 실행 걷어낸다 (소급 적용 — 운영 원칙 7) */
notices.items = notices.items.filter((n) => !isAttachmentEntry(n));
/* 지난 해 글은 피드에 두지 않는다 (2026-11-19 · register-timing.mjs pastYearTitle — 제목의 해가 이미 끝난 해 · 소급) */
notices.items = notices.items.filter((n) => !pastYearTitle(n.title, todayStr));
notices.items = dedupeNotices(notices.items);
/* 학교당 40건 · 전체는 학교 수에 비례 (학교 수 × 15건, 최소 200건).
   상한이 200건 고정이던 시절엔 학교를 더 붙이면 오래된 공고가 조용히 잘려 나갔다. */
/* 검수 후보 장부에도 남긴다 (2026-08-17) — 아래 capNotices가 잘라내도 여기에는 남는다.
   상한은 **폰이 받는 파일**을 작게 유지하려는 것이지 '이 공고는 볼 필요 없다'는 뜻이 아닌데,
   예전엔 잘린 공고가 seen.json에만 '봤다'로 남아 다시 수집되지도, 검수되지도 않았다
   (2026-08-17 실측 747건 유실). 경위는 collector/candidates.mjs 첫머리. */
saveCandidates(mergeCandidates(loadCandidates().items, freshAll));

/* 🔴 피드에서 빠진 글을 다시 싣는다 (2026-10-04 점검 collect-05 · 리뷰 R1) — 이미 본 글은 seen 때문에 위에서 다시 수집되지 않아
   한 번 빠지면(9-30 병합기가 200건으로 자른 15개교 215건처럼) 영영 안 돌아왔다. 원천은 **학생이 지금 보는 학교별 파일 먼저**(같은 글이면
   그 판의 주소를 쓴다 — 장부는 링크 로봇이 고친 주소를 모른다), 그다음 후보 장부. 지금 글(notices.json)은 바꾸지 않는다 ·
   규칙·까닭은 publish-notices.mjs healFromLedger 한 곳. 🔴 두 수집기 모두에 둔다 — 한쪽만 두면 둘이 번갈아 학교별 파일을 다시 써서
   되살린 글이 들쭉날쭉한다(관문 「로봇·도구 점검 관문」 feed). 🔴 학교별 파일은 아래 publishBySchool 이 다시 쓰기 **전에** 읽는다.
   moved — 링크 사냥꾼이 이미 푼 표식(link-hunt.json 찾은 줄)은 장부 판의 주소를 찾은 주소로 바꿔 끼운다(같은 글이 두 장 되지 않게 · 2026-10-11 리뷰 R2). */
const healCounts = {};
notices.items = healFromLedger(notices.items, loadCandidates().items, { current: readSchoolFiles(), moved: readHuntMoves(), counts: healCounts });
const healedCount = healCounts.restored;   // 학교별 파일에도 없던 글 = 진짜 유실 (상한에 잘렸다 다시 실린 글 healCounts.kept 는 세지 않는다 · 리뷰 R3)
if (healCounts.restored || healCounts.kept) console.log(`피드 메우기: 학교별 파일에도 없던 글 ${healCounts.restored}건(후보 장부에서) · notices.json 에만 없던 글 ${healCounts.kept}건(학교별 파일 그대로)`);

/* 🔴 서비스하지 않는 학교의 공고는 여기서 떨군다 (2026-09-05 개발자 지시).
   수집 대상은 이미 경희대·한국외대 둘뿐인데 **예전에 담긴 다른 학교 공고가 그대로 남아**
   (200건 중 173건) 로봇들이 그걸 붙들고 일하고 있었다. ⚠️ '상한을 차지해 새 공고를
   밀어낸다'는 설명은 **틀렸다** — 재 보니 한 건도 안 잘리고 있었다(2026-09-05 리뷰).
   이유·되돌리는 법은 publish-notices.mjs 의 dropUnserved 첫머리. */
{
  const before = notices.items.length;
  notices.items = dropUnserved(notices.items);
  if (notices.items.length !== before) {
    console.log(`서비스하지 않는 학교의 공고 ${before - notices.items.length}건을 피드에서 뺐습니다 (남은 ${notices.items.length}건)`);
  }
}

/* 실린 글 전부에 — 지금 제목 청소 소급(clean-title.mjs retitleItems · 주소는 그대로) · 껍데기 힌트 소급 · 본문 마감 채우기
   (위 '껍데기를 걷은 본문' 단락 · 학교별 파일 발행 전에 — 피드 메우기로 되살린 글까지) */
retitleItems(notices.items);
for (const n of notices.items) { bodyReader.heal(n); bodyReader.fill(n); }
console.log(`껍데기를 걷은 본문: 기간 힌트 ${bodyReader.counts.hints}건을 다시 읽음 · 본문 마감 ${bodyReader.counts.bodyDeadlines}건을 새로 읽음 · 사이트 띠로 읽혔던 본문 마감 ${bodyReader.counts.bodyRechecked}건을 다시 읽음 (껍데기를 아는 호스트 ${bodyReader.chrome.size}곳)`);

const beforeCap = notices.items;
/* 학교별 파일도 함께 발행한다 (2026-08-17) — 앱은 이쪽을 읽는다.
   위 capNotices는 **폰이 통째로 받는 옛 파일**을 작게 유지하려는 것이고, 학교별 파일에는
   그 상한이 필요 없다(학생은 자기 학교 것만 받는다). 그래서 자르기 **전** 목록으로 발행한다 —
   순서가 바뀌면 학교별 파일도 16건으로 잘려 나눈 뜻이 사라진다. 경위는 collector/publish-notices.mjs

   🔴 넘기는 것은 **전체 목록이어야 한다** — `freshAll`(이번에 새로 주운 것)로 바꾸지 말 것 (2026-09-06).
      링크 사냥꾼(매일 06:37)과 원문 링크 복구(월 05:13)는 data/notices.json 의 **주소만 고치고**
      학교별 파일은 만들지 않는다(publishBySchool 호출 0회, 워크플로 git add 목록에도 없다).
      그 수리를 학생 화면으로 옮기는 것이 **여기 한 곳뿐**이다 — 07:41 수집이 전체를 다시 발행하면서
      어젯밤 고쳐 둔 주소도 함께 실린다(실측: 두 파일의 주소 508건 전부 일치).
      새로 주운 것만 넘기면 그 수리가 영영 앱에 안 닿는데, **오류는 하나도 안 난다** —
      사냥꾼도 성공, 수집도 성공, 감사도 통과, 학생만 옛 주소를 누른다.
      2026-08-17 '학교별 파일이 19일 동안 저장되지 않았다' 사고와 같은 모양이다.
      관문: verify/test-collector.mjs '학교별 파일은 전체 목록으로 발행한다'. */
/* 게시판 공통 링크(모든 글에 붙는 머리·옆 메뉴 링크)를 첨부에서 걷는다 — 정식 등록분과 함께 세야 지난 글도 걷힌다(attachment-link.mjs · 2026-10-05) */
const chromeRegItems = (() => { try { return JSON.parse(fs.readFileSync(new URL('../data/registered.json', HERE), 'utf8')).items || []; } catch { return []; } })();
stripSiteChrome([beforeCap, chromeRegItems], undefined, pastNotices());
publishBySchool(beforeCap);
/* 서비스 학교인데 학생 화면 실시간 공고가 0건인 학교 — 리포트 머리에 한 줄로 (2026-10-04 점검 app2-F2 · publish-notices.mjs zeroFeedSchools).
   학교별 상태 줄은 '✅ 정상'인데 화면은 0건인 학교(한양 — 감지한 글이 전부 전에 본 글)·주소 없는 분교가 조용히 남아 있었다. */
const zeroFeed = zeroFeedSchools(beforeCap);

notices.items = capNotices(notices.items);
notices.updatedAt = new Date(Date.now() + 9 * 3600 * 1000).toISOString().slice(0, 10);
fs.mkdirSync(new URL('../data/', HERE), { recursive: true });
fs.writeFileSync(noticesPath, JSON.stringify(notices, null, 1));

/* ── 대외활동·공모전 발행 — data/activities.json (notices.json 과 섞지 않는다) ──
   장학 피드와 같은 규칙: 60일 지나면 지운다 · 첨부 링크 걷어낸다 · 같은 글은 하나 · 상한.
   학교 글은 서비스 학교(dropUnserved)만, 학교가 빈 전국 글은 그대로 둔다(모든 학생에게 보인다). */
acts.items = retitleItems(freshActs.concat(acts.items || []));   // 실린 글에도 지금 제목 청소(원칙 7 소급 · 주소는 그대로 · 2026-10-05)
/* 공공 API 글(n.api)은 처음 본 날이 아니라 **API 가 마지막으로 준 날(seenAt)**로 잰다 — 몇 달 열린 정책이 61일째 지워졌다가
   다음 날 '새 글'로 맨 위에 돌아오지 않게. 닫힌 글은 API 로봇이 뺀다(collector/open-api-map.mjs mergeApi). */
acts.items = acts.items.filter((n) => (actKeepDate(n) || '9999') >= cutoff);
acts.items = acts.items.filter((n) => !isAttachmentEntry(n));
acts.items = acts.items.filter((n) => !notActivity(n.title) && !unreadableSource(n.url));   // 결과·보도·지난 해 글은 모집 글이 아니다 · 인스타그램 게시물은 뺀다 — 이미 실린 글에도 소급(2026-10-04 · 10-16 · activity-kind.mjs)
/* 🔴 활동 글에도 id — 공식은 canon-url.mjs activityId **한 곳**(주소 전체 지문 · 2026-10-30 · 리뷰: 끝 24자 공식은 두 학교의 같은 게시판 글이 겹쳤다).
   신청서 원본 PDF 색인(data/forms-pdf)과 앱 시트가 이 id 로 만난다. API 글은 API 로봇이 준 id 그대로. 이미 실린 글에도 소급(원칙 7).
   같은 id 가 둘이면(지문 충돌) 뒤 글은 id 를 비워 둔다 — 틀린 양식을 붙이는 것보다 양식 칸이 없는 쪽이 낫다. */
{
  const usedIds = new Map();
  for (const n of acts.items) {
    if (!n.id && n.url) n.id = activityId(n.url);
    if (!n.id) continue;
    const other = usedIds.get(n.id);
    if (other && other !== n.url) { console.log(`활동 글 id 겹침 — 뒤 글의 id 를 비운다: ${n.id} · ${other} · ${n.url}`); delete n.id; continue; }
    usedIds.set(n.id, n.url);
  }
}
dropStampWithoutId(acts.items);   // id 를 받지 못한 글은 숨김 표시를 뗀다 — AI 카드와 id 로 만난다(그 글은 지금처럼 바로 보인다)
applyAdminOpen(acts.items, actOpen, canonUrl);   // 관리자의 올리기·취소를 설정대로 — 병합 때 로봇 판이 이겨 사라진 결정을 되돌린다 · 아래 중복 정리·상한이 「보이는 글」을 세기 전에
const todayIsoAct = new Date(Date.now() + 9 * 3600 * 1000).toISOString().slice(0, 10);   // 한국 날짜 — 결과 발표가 지났는지 잰다(deadlineFromNotice ④)
acts.items.forEach(sanitizeBenefit);   // 「혜택」에 섞인 조건은 자격 줄로 — 출처(본문·API)와 상관없이 매번 모든 글에(2026-10-04 · activity-excerpts.mjs splitBenefit)
acts.items.forEach(sanitizeSteps);   // 「1. 2. 3.」 단계 번호 떼기 — 연락처 단계가 빠지면 「3.」부터 남던 1365 글(2026-11-02 · activity-excerpts.mjs stripStepNumber) · 소급
acts.items.forEach(sanitizeElig);   // 자격 줄 거름(여러 갈래 나이·개인정보 안내문)을 실린 글 전부에 매번 — 소급(2026-10-05 점검 api-06 · activity-excerpts.mjs eligLineOk)
acts.items.forEach(sanitizeDocs);   // 서류 칸의 사이트 맨 아래 줄·안내문·유의사항 걷기(doc-list.mjs DOC_JUNK · 2026-11-17) · 소급
acts.items.forEach(sanitizeForeign);   // 칸 안에 딸려 온 다른 글 제목 걷기(activity-excerpts.mjs otherPostTitle · 2026-11-17) · 소급
acts.items.forEach((n) => deadlineFromNotice(n, todayIsoAct));   // 마감이 빈 글은 원문 기간 줄·제목 「(~11/23)」에서 마감을 읽는다 · 결과 발표가 지난 글은 닫힌다 — 끝난 모집이 '진행 중'으로 뜨지 않게(2026-11-17) · 소급
acts.items.forEach((n) => bodyReader.heal(n));   // 껍데기에서 시작한 기간 힌트 소급(위 '껍데기를 걷은 본문' 단락)
acts.items = dedupeActivities(acts.items, dedupeNotices, (n) => !!n && (!!n.paidOpen || paidGateOpen(n, ACT_READ, todayIsoAct)), todayIsoAct);   // 같은 글은 하나로 — 학생에게 보이던 글(앱과 같은 판정)과 합쳐진 새 글은 숨김 표시를 뗀다(한 번 보인 글을 숨기지 않는다 · act-card.mjs)
acts.items = acts.items.filter((n) => !n.school).concat(dropUnserved(acts.items.filter((n) => n.school)));
acts.items.sort((a, b) => String(b.foundAt || '').localeCompare(String(a.foundAt || '')));
acts.items = capActivities(acts.items, ACT_CAP, (n) => !!n.paidOpen || paidGateOpen(n, ACT_READ, todayIsoAct));   // 🔴 상한은 학생에게 보이는 글만 센다 — 숨김 글이 보이던 글을 밀어내지 않게 ·   // 상한은 살아 있는 날(actKeepDate)로 고르고 순서는 foundAt 그대로 — 오래 열린 API 글이 잘렸다 '새 글'로 돌아오지 않게(점검 api-11)
/* 관리자가 숨긴 표식(hiddenBy)이 있는 글은 주소가 바뀌어도 숨김을 지킨다 — 공공 API 글은 주소 칸 고르기가 바뀌면 주소가 달라진다(리뷰 2026-10-04 ·
   번호로 이어받은 숨김을 여기서 풀면 숨긴 글이 다시 뜬다). 되살리기는 관리자 버튼이 hidden·hiddenBy 를 함께 지운다 */
acts.items.forEach((n) => { if (actHide.has(canonUrl(n.url))) n.hidden = true; else if (n.hidden && !n.hiddenBy && !actHide.has(canonUrl(n.url))) delete n.hidden; });
/* 소급(운영 원칙 7) — 발췌 없이 실린 글은 원문을 다시 읽어 마감·발췌·분야를 채운다 (2026-09-30 첫 실행의 26건이 그렇다 —
   글자를 한 줄로 뭉개 넘긴 사고 · html-text.mjs). 한 실행 최대 ACT_BACKFILL 건 · 예산 안에서만 · 읽은 글은 excerptsAt 을 적어 다시 안 읽는다
   (못 읽었어도 적는다 — 없는 이름표를 매일 다시 찾지 않는다). */
const todayIso = new Date().toISOString().slice(0, 10);
const ACT_BACKFILL = 40;   // 2026-10-01 20→40 — 자격 판(detailsV) 소급으로 다시 읽을 글이 130건이다. 예산(budget.hasRoom) 안에서만 돈다
let actBackfilled = 0, actDocsBackfilled = 0, actAttachBackfilled = 0, actAttachAdded = 0;
const actDocsShrunk = [];   // 서류 칸만 다시 읽어 서류 줄이 준 글(리뷰 10차 — 활동 본문은 저장소에 없어 미리 잴 수 없다 · 리포트로 본다)
for (const it of acts.items) {
  /* 🔴 자격 판(detailsV)이 옛것인 글도 다시 읽는다 (2026-10-01 · 소급 — 원칙 7). API 글은 API 로봇이 채우므로 건너뛴다 */
  /* API 글은 API 본문으로 읽었으니 건너뛴다 — 단 거기서 자격이 안 나온 글은 원문 페이지를 읽어 본다(제주 청년정책 「체인지메이커」: API 칸은 한 줄, 페이지엔 자격 표 · 2026-10-16) */
  const need = actRereadNeed(it);   // 'details' 자격까지 · 'docs' 서류 칸만(2026-11-15 · activity-excerpts.mjs 한 곳) · null 안 읽음
  if (actBackfilled >= ACT_BACKFILL || !need) continue;
  /* 못 받아 온 글은 **이레에 한 번만** 다시 두드린다 (2026-10-01 코드 리뷰) — 안 그러면 죽은 주소가 매 실행 40칸을 먹어
     앞쪽에 그런 글이 쌓이면 나머지가 영영 소급되지 않고, 같은 학교 게시판을 하루 세 번 두드린다 */
  if (it.detailsTriedAt && (Date.parse(todayIso) - Date.parse(it.detailsTriedAt)) < 7 * 86400000) continue;
  if (!budget.hasRoom(20000)) break;
  const detail = await fetchDetail(it);
  if (detail.text && !rereadIsThisPost(detail.text, it.title)) { it.detailsTriedAt = todayIso; it.rereadMiss = it.rereadMissV === ACT_DETAILS_V ? (it.rereadMiss || 0) + 1 : 1; it.rereadMissV = ACT_DETAILS_V; actBackfilled += 1; continue; }   // 다시 읽은 페이지가 그 글이 아니다(주소가 다른 글·목록으로 바뀜) — 남의 첨부·서류를 안 붙이고 이레 뒤에 다시 · 같은 자격 규칙 판에서 두 번이면 그만(actRereadNeed REREAD_MISS_MAX · 판이 바뀌면 처음부터 센다)
  if (detail.text && it.rereadMiss) { delete it.rereadMiss; delete it.rereadMissV; }   // 그 글이 맞았다 — 센 것을 지운다
  if (need === 'docs') {
    /* 서류 칸만 — 자격·발췌·마감은 그대로 둔다(같은 판으로 이미 읽었다). 못 받으면 이레 뒤에 다시 · 받은 김에 새 첨부도 합친다(안 합치면 다음 실행에 첨부 갈래로 한 번 더 받는다 · 2026-11-26) */
    if (detail.text) { const docsBefore = (it.documents || []).length; putActivityDocuments(it, activityDocuments(detail.text), null, { thin: thinText(detail.text) }); actAttachAdded += mergeActAttachments(it, detail.attachments); delete it.detailsTriedAt; if ((it.documents || []).length < docsBefore) actDocsShrunk.push(`${String(it.title || '').slice(0, 40)} ${docsBefore}→${(it.documents || []).length}줄`); } else it.detailsTriedAt = todayIso;
    actBackfilled += 1; actDocsBackfilled += 1;
    continue;
  }
  if (need === 'attach') {
    /* 첨부만 — 자격·발췌·마감은 그대로 둔다(2026-11-25 · 열려 있는 글의 첨부를 한 번 소급해 다시 읽는다). 못 받으면 이레 뒤에 다시 */
    if (detail.text) { actAttachAdded += mergeActAttachments(it, detail.attachments); delete it.detailsTriedAt; } else it.detailsTriedAt = todayIso;
    actBackfilled += 1; actAttachBackfilled += 1;
    continue;
  }
  const ex = activityExcerpts(detail.text);
  if (ex.deadline) it.deadline = ex.deadline;
  if (ex.excerpts.length) it.excerpts = ex.excerpts;
  if (!it.field) { const f = activityField(it.title, it.kind); if (f) it.field = f; }
  if (detail.text) putActivityDetails(it, activityDetails(detail.text, it.title));
  if (detail.text) putActivityDocuments(it, activityDocuments(detail.text), null, { thin: thinText(detail.text) });
  if (detail.text) mergeActAttachments(it, detail.attachments);   // 다시 읽은 김에 새로 보이는 첨부를 더한다(있던 줄은 그대로 · 2026-11-25)
  if (detail.text) it.excerptsAt = new Date().toISOString().slice(0, 10);   // 못 받아 온 날은 적지 않는다 — 잠깐 끊긴 것을 영영 '읽었다'로 굳히지 않게
  if (detail.text) delete it.detailsTriedAt; else it.detailsTriedAt = todayIso;   // 못 받았으면 이레 뒤에 다시
  actBackfilled += 1;
}
acts.updatedAt = notices.updatedAt;
/* 분야 목록 원본을 함께 싣는다 (2026-10-04 · 프로필 「관심 분야」 칸) — 앱은 빌드가 없어 activity-kind.mjs 를 못 들여온다.
   앱에 목록을 따로 적으면 두 벌이 되어 수집기가 갈래를 늘려도 화면은 모른다(분야 칩과 같은 이유) */
acts.fields = ACTIVITY_FIELDS;
/* 그 이름으로 이미 받은 원본·만든 사본이 있는 첨부 이름 — 글 id → 이름들(읽기만). 꼬리를 다듬어 이름이 바뀌면 그 사본이 주인을 잃으므로 그런 줄은 그대로 둔다 */
function usedAttachNames() {   // 파일을 읽어 넘기기만 — 고르는 규칙은 attachment-link.mjs usedAttachNamesFrom 한 곳(관문이 표본으로 잰다 · 2026-11-26)
  const read = (u) => { try { return fs.readFileSync(u, 'utf8'); } catch { return ''; } };
  const json = (u) => { try { return JSON.parse(read(u)); } catch { return null; } };
  return usedAttachNamesFrom({ formsIndex: read(new URL('extracted/forms-index.txt', HERE)), pdfIndexes: ['forms-pdf', 'docs-pdf'].map((dir) => json(new URL(`../data/${dir}/index.json`, HERE))) });
}
trimActivityTails(acts.items, usedAttachNames());   // 첨부 이름의 사이트 꼬리(용량·내려받은 횟수) 떼기 — 꼬리 때문에 문서로 안 읽히던 줄(2026-11-25 · attachment-link.mjs trimSiteTail) · 소급
stripSiteChrome([acts.items]);   // 게시판 공통 링크 걷기(attachment-link.mjs) — 활동 글은 활동끼리 센다
fs.writeFileSync(actsPath, JSON.stringify(acts, null, 1));

/* ── 재단·지자체 공고 발행 — data/external.json (학교 피드와 섞지 않는다 · 규칙은 위와 같다) ── */
ext.items = retitleItems(freshExt.concat(ext.items || []));   // 실린 글에도 지금 제목 청소(원칙 7 소급 · 주소는 그대로 · 2026-10-05)
ext.items = ext.items.filter((n) => (n.foundAt || '9999') >= cutoff);
ext.items = ext.items.filter((n) => !isAttachmentEntry(n));
ext.items = dedupeNotices(ext.items);
ext.items = ext.items.filter((n) => !n.school && n.host);   // 학교 글은 여기 오지 않는다 · 주최 없는 글도 싣지 않는다
ext.items.forEach((n) => bodyReader.heal(n));   // 껍데기에서 시작한 기간 힌트 소급(위 '껍데기를 걷은 본문' 단락)
/* 제목 부스러기(번호·게시일·미리보기·주석)를 떼고, 옛 글·결과 발표·재단 메뉴를 거른다 (2026-10-01 개발자 지시).
   🔴 **매 실행 전체에** 건다 — 이 파일은 합집합 병합이라 병합이 되살린 글도 여기서 다시 걸러진다. 규칙은 external-clean.mjs 한 곳. */
const extDropped = {};
/* 마감 칸이 없는 옛 글은 원문 기간 줄에서 같은 판독기로 마감을 채운다 — 그래야 아래 '마감 지남' 거름이 그 글도 본다 (2026-10-05 점검 api-01 · external-clean.mjs) */
ext.items.forEach((n) => fillDeadlineFromHint(n, (t) => activityExcerpts(t).deadline));
ext.items = ext.items.map(tidyExternal).filter((n) => {
  const why = externalDropReason(n, notices.updatedAt);
  if (why) { const k = /\d{4}/.test(why) ? '옛 글' : why; extDropped[k] = (extDropped[k] || 0) + 1; }
  return !why;
});
ext.items.sort((a, b) => String(b.foundAt || '').localeCompare(String(a.foundAt || '')));
ext.items = ext.items.slice(0, EXT_CAP);
ext.updatedAt = notices.updatedAt;
fs.writeFileSync(extPath, JSON.stringify(ext, null, 1));

/* 대외활동·재단 출처의 연속 실패 장부 (2026-10-05 점검 collect-08 · 규칙은 source-health.mjs 한 곳) — 이 출처들은 health.json 에 넣을 수 없어
   (prune-health 가 학교 이름이 아닌 열쇠를 지운다) 그동안 '몇 번째 못 읽나'를 아무도 안 셌다. 열쇠는 게시판 주소. 이틀(6회) 넘게 글이 안 들어오면 리포트 머리 🙋 */
const sourceHealthPath = new URL('source-health.json', HERE);
let sourceHealth = {};
try { sourceHealth = JSON.parse(fs.readFileSync(sourceHealthPath, 'utf8')); } catch { /* 첫 실행 */ }
const { stale: staleSources } = updateSourceHealth(sourceHealth, actResults.concat(extResults).filter((r) => r.key), notices.updatedAt,
  { live: boards.filter((s) => s.role !== 'scholarship' && s.boardUrl).map((s) => s.boardUrl) });
fs.writeFileSync(new URL('source-health.json', HERE), JSON.stringify(sourceHealth, null, 1));

/* 컨펌 리포트 */
const newCount = freshAll.length;
const today = notices.updatedAt;
const lines = [
  `## 🤖 장학공고 수집 리포트 (${today})`,
  '',
  `새로 발견한 공고: **${newCount}건** — 앱의 '실시간 공고'에는 즉시 표시되며(링크 연결만), 맞춤 매칭·양식 작성 지원 등록은 아래에서 컨펌해 주세요.`,
  '',
  /* 🔴 등록은 이제 화면에서 된다 — 채팅은 '화면이 못 하는 것'만 맡는다 (2026-09-13).
     주소는 마크다운 링크로 쓰지 않는다: 이 리포트는 GitHub 이슈와 관리자 화면 두 곳에 나가는데
     화면 쪽은 글자 그대로 그려서(esc) `[이름](주소)` 라고 쓰면 대괄호가 그대로 보인다.
     맨 주소로 두면 GitHub 이 알아서 링크로 만들고 화면에서도 읽힌다. */
  '> 등록하는 곳 — 관리자 화면 → 컨펌 작업대: https://hanggonggan-admin.pages.dev/#review',
  '> 「수집됐지만 아직 등록 안 한 공고」에서 원문 ↗ 으로 확인한 뒤 **등록하기**를 누르면 그 자리에서 등록됩니다(제목·구분·마감일·금액·주관·요약). 대출·대학원 전용처럼 규칙에 걸리는 것은 눌러도 막히니 안심하고 눌러도 됩니다.',
  '> 다만 **첨부된 신청서 양식**과 **자격 요건 줄들**은 원문과 같은 구조로 옮겨야 해서 화면에서 못 합니다 — 그것까지 필요하면 채팅에 "이슈 #N 의 ○○ 양식·자격까지 등록해줘"라고 말씀해 주세요.',
  '',
];

/* 시간 예산 (2026-09-29 · 44개교) — 어디까지 돌았고 다음은 어디부터인지 리포트 머리에 적는다.
   브라우저 수집 리포트와 같은 자리·같은 말. 안 적으면 '학교 몇 곳이 조용히 빠졌다'를 아무도 모른다. */
if (skippedByBudget.length) {
  lines.push(`⏰ **시간 예산(${humanMs(BUDGET_MS)})에 걸려 게시판 ${skippedByBudget.length}곳을 이번 실행에서 못 봤습니다** — ${skippedByBudget.slice(0, 8).join(' · ')}${skippedByBudget.length > 8 ? ' …' : ''}`);
  lines.push(`  → 이번에 본 게시판 ${doneCount}/${boards.length}곳 · 다음 실행은 **${boards[cursor.next] ? boardLabel(boards[cursor.next]) : '처음'}**부터 시작합니다.`, '');
} else {
  lines.push(`⏱ 게시판 ${doneCount}곳을 ${humanMs(budget.elapsed())}에 다 돌았습니다(예산 ${humanMs(BUDGET_MS)}).`, '');
}
if (lightBoards.length) lines.push(`🪶 연속 ${STALE_AT}회 넘게 받지 못한 게시판 ${new Set(lightBoards).size}곳은 이번에 가볍게 한 번(10초)만 두드렸습니다 — 예산을 멀쩡한 게시판에 쓰려고(살아나면 바로 평소대로): ${[...new Set(lightBoards)].join(' · ')}`, '');
/* 피드 메우기·화면 0건 학교 (2026-10-04 점검 collect-05 · app2-F2) — 까닭은 그 학교 게시판의 이번 상태 줄에서만 고른다(짐작해 적지 않는다) */
if (healedCount > 0) lines.push(`🔁 학생 화면(학교별 파일)에서도 빠졌던 글 ${healedCount}건을 후보 장부(collector/candidates.json)에서 다시 실었습니다 — 이미 본 글이라 수집으로는 안 돌아오는 글입니다(notices.json 전체 상한에만 잘린 글은 세지 않습니다)`, '');
if (zeroFeed.length) {
  const schoolOfBoard = new Map(boards.filter((s) => s.role === 'scholarship').map((s) => [boardLabel(s), s.school]));
  const zeroWhy = (school) => zeroFeedWhy(results.filter((r) => schoolOfBoard.get(r.name) === school), { browser: browserSchools.has(school) });
  lines.push(`🙋 서비스 학교인데 앱 실시간 공고 0건 ${zeroFeed.length}곳: ${zeroFeed.map((s) => `${s}(${zeroWhy(s)})`).join(' · ')}`, '');
}
/* 이틀 넘게 글이 안 들어오는 대외활동·재단 출처 — 머리에 한 줄(🙋 로 시작해 0건 날 코멘트에도 실린다 · 꼬리의 상태 줄은 이슈 한도에서 잘린다) */
if (staleSources.length) lines.push(staleSourcesLine(staleSources), '');

/* 🔴 **학교가 늘면 '정식 등록도 학교별로 나눌 때'라고 여기서 말한다** (2026-09-26 개발자 지시:
   *"학교 늘리면 그때 다시 학교별로 나누라고 얘기해줘"*).
   감사(`verify/audit-data.js`)도 같은 함수를 쓰지만 그쪽 출력은 **CI 로그에만 남는다** —
   개발자가 실제로 읽는 것은 이 리포트(→ GitHub 이슈)다.

   🔴 **머리쪽에 넣는다.** 꼬리에 두면 잘린다 — 워크플로가 이슈 본문을 60,000바이트에서
      자르는데(`head -c`), **경고를 띄우게 만드는 그 성장이 바로 리포트를 넘치게 하는 것**이라
      처음 뜨는 순간에 잘려 나간다(코드 리뷰에서 잡았다).
   ⚠️ 재는 규칙은 `verify/data-weight.cjs` 한 곳 — 여기서 다시 계산하지 말 것.
   ⚠️ 한 회차 시차가 있다: 이 리포트는 `auto-register` **전에** 쓰이므로 이번 회차에 새로
      자동 등록된 공고는 다음 회차 숫자에 들어간다(감사는 뒤에 돌아 먼저 안다). 선을 천천히
      넘는 값이라 한 회차(12시간) 늦는 것은 문제가 아니다 — 놓치지만 않으면 된다. */
try {
  const { registeredSplitAdvice } = await import('../verify/data-weight.cjs');
  const regDoc = JSON.parse(fs.readFileSync(new URL('../data/registered.json', HERE), 'utf8'));
  const advice = registeredSplitAdvice(regDoc);
  if (advice.line) lines.push(`⚠️ ${advice.line}`, '');
} catch (e) {
  /* 🔴 **삼키지 않는다** — 삼키면 이 장치가 영영 죽어도 아무도 모른다(코드 리뷰에서 잡았다).
     관문은 코드 글자만 보므로 '부르다가 터지는' 것은 이 줄만이 알려 준다. */
  lines.push(`⚠️ 폰이 받는 양을 재지 못했습니다(장치가 죽었을 수 있습니다): ${String(e && e.message).slice(0, 80)}`, '');
}
for (const r of results) {
  lines.push(`### ${r.name}`);
  lines.push(`상태: ${r.status}`);
  for (const i of r.items) {
    lines.push(`- [${i.title}](${i.url})`);
    if (i.deadlineHint) lines.push(`  - ⏰ ${i.deadlineHint}`);
    for (const a of (i.attachments || []).slice(0, 5)) {
      lines.push(`  - 📎 [${a.name}](${a.url})`);
    }
  }
  lines.push('');
}
/* 연속 실패 감시 — 브라우저 수집기에만 있고 여기엔 없었다 (2026-08-02).
   그래서 일반 수집기 담당 학교(홍익대)가 며칠째 '⚠️ 오류' 한 줄로 조용히 빠져 있어도
   아무도 몰랐다. 한 번 실패는 학교가 잠깐 느린 것이라 저절로 복구되지만,
   **연속 실패는 주소가 바뀐 것**이라 사람이 손을 대야 한다 — 그 구분을 여기서도 한다.
   장부는 브라우저 수집기와 같은 health.json을 쓴다. ⚠️ 두 로봇이 같이 보는 학교는 **같은 줄의 fails 를 같이 쓴다**(학교 이름이 열쇠라
   섞인다 — 예전 주석의 '섞이지 않는다'는 틀렸다: 서울대는 브라우저가 멈춰 +1, 이 로봇이 ✅ 로 0 → 브라우저 쪽 연속 실패가 3에 영영 안 닿았다).
   그래서 브라우저 쪽 연속 횟수는 제 칸(browserFails · browserWhy — collector/browser-health.mjs)에 센다. 이 로봇은 fails·lastOk 만 고친다
   (아래 h 객체의 다른 칸은 건드리지 않는다 · 2026-10-05 점검 B4). */
const healthPath = new URL('health.json', HERE);
let health = {};
try { health = JSON.parse(fs.readFileSync(healthPath, 'utf8')); } catch { /* 첫 실행 */ }
const chronic = [];
for (const r of results) {
  if (/게시판 주소 미설정|브라우저 담당/.test(r.status)) continue;   // 아직 주소가 없는 곳·브라우저 담당은 실패가 아니다
  if (/^⏰/.test(r.status)) continue;                 // 예산에 걸려 안 본 곳 — 성공도 실패도 아니다 (lastOk 를 오늘로 찍지 않는다)
  const h = health[r.name] || { fails: 0, lastOk: null };
  if (/⚠️|⛔/.test(r.status)) {                       // ⛔ 응답 멈춤도 연속되면 '멈춘 학교'다
    h.fails += 1;
    if (h.fails >= 3) chronic.push(`${r.name} (${h.fails}회 연속) — ${r.status.replace(/^(?:⚠️|⛔)\s*/u, '')}`);
  } else {
    h.fails = 0; h.lastOk = today;
  }
  health[r.name] = h;
}
fs.writeFileSync(healthPath, JSON.stringify(health, null, 1));
if (chronic.length) {
  lines.push('### 🚨 연속 실패 — 게시판 주소 확인 필요');
  lines.push('한 번은 일시 장애지만 3회 연속이면 주소가 바뀐 것입니다. 해당 학교 학생 화면에 새 공고가 안 들어옵니다.');
  chronic.forEach((c) => lines.push(`- ${c}`));
  lines.push('');
}

/* 대외활동·공모전 — 컨펌 대상이 아니다(제목+링크만 앱 '대외활동' 탭에 실린다). 상태와 새 글만 적는다. */
lines.push(`### 🎯 대외활동·공모전 새 글 ${freshActs.length}건 → 앱 '대외활동' 탭 (data/activities.json · ${acts.items.length}건 게재 중)`);
{ /* 유료 관문 — 숨겨 둔 새 글은 아직 앱에 보이지 않는다(위 줄의 「앱 탭」이 사실과 다르지 않게 따로 적는다) */
  const gatedNew = freshActs.filter((n) => n.paidGate).length, gatedAll = acts.items.filter((n) => n.paidGate && !n.paidOpen && !n.hidden && !paidGateOpen(n, ACT_READ, todayIsoAct)).length;   // 관리자가 숨긴 글은 유료 확인을 기다리는 글이 아니다
  if (gatedNew || gatedAll) lines.push(`- 🔒 유료 확인 전이라 숨겨 둔 글 ${gatedAll}건 (오늘 새 글 가운데 ${gatedNew}건 · AI 카드가 실리면 보입니다 · 사흘이 지나도 카드가 없으면 무료 값으로 보입니다)${actGateOn(CARD_CFG) ? '' : ' · 지금은 활동 스위치가 꺼져 있어 새 글에는 표시를 달지 않습니다'}`);
}
/* 첨부만 다시 살핀 글은 따로 적는다 — 「마감·발췌를 채웠다」에 섞으면 숫자가 사실과 다르다(리뷰 2026-11-25) */
const left = actRereadLeft(acts.items);
if (actBackfilled - actAttachBackfilled) lines.push(`- 🔁 전에 실린 글 ${actBackfilled - actAttachBackfilled}건의 원문을 다시 읽어 마감·발췌를 채웠습니다 (그중 서류 칸만 ${actDocsBackfilled}건 · 남은 ${left.fill}건은 다음 실행에)`);
if (actDocsShrunk.length) lines.push(`- ⚠️ 서류 칸만 다시 읽어 서류 줄이 준 글 ${actDocsShrunk.length}건 — 원문을 열어 목록이 맞는지 보세요: ${actDocsShrunk.slice(0, 8).join(' · ')}${actDocsShrunk.length > 8 ? ' …' : ''}`);   // 리뷰 10차
if (actAttachBackfilled) lines.push(`- 📎 열려 있는 글 ${actAttachBackfilled}건의 첨부를 다시 살폈습니다 (새로 찾은 파일 ${actAttachAdded}개 · 남은 ${left.attach}건은 다음 실행에)`);
if (left.gaveUp) lines.push(`- ⏹ 다시 읽은 페이지가 두 번 그 글이 아니라 그만 연 글 ${left.gaveUp}건 — 자격 규칙 판(ACT_DETAILS_V)이 바뀌면 다시 연다(스크립트로 그리는 글·다른 글로 바뀐 주소)`);
for (const r of actResults) {
  lines.push(`- **${r.name}** — ${r.status}`);
  for (const i of r.items) lines.push(`  - [${i.kind}] [${i.title}](${i.url})${i.deadlineHint ? ` — ⏰ ${i.deadlineHint}` : ''}`);
}
if (!actCfg.sources || !actCfg.sources.some((x) => x.boardUrl)) {
  lines.push('> 전용 게시판 주소가 아직 없습니다 — `collector/activity-sources.json` 의 `boardUrl` 에 학교의 대외활동·공모전 게시판 주소를 적어 주세요(장학 게시판에서 발견되는 글만 담고 있습니다).');
}
lines.push('');

/* 재단·지자체 게시판 — 교외 확대. 컨펌 대상이 아니다(제목+링크만 홈 '재단·지자체 새 공고'에 실린다). */
{
  const known = (extCfg.sources || []).filter((x) => x.boardUrl).length;
  lines.push(`### 🏛 재단·지자체 새 공고 ${freshExt.length}건 → 홈 '재단·지자체 새 공고' (data/external.json · ${ext.items.length}건 게재 중 · 게시판 아는 곳 ${known}/${(extCfg.sources || []).length})`);
  if (Object.keys(extDropped).length) lines.push(`> 걸러 낸 글: ${Object.entries(extDropped).map(([k, v]) => `${k} ${v}건`).join(' · ')} (collector/external-clean.mjs)`);
  for (const r of extResults) {
    lines.push(`- **${r.name}** — ${r.status}`);
    for (const i of r.items) lines.push(`  - [${i.title}](${i.url})${i.deadlineHint ? ` — ⏰ ${i.deadlineHint}` : ''}`);
  }
  if (!known) lines.push('> 아직 게시판을 아는 재단이 없습니다 — `collector/find-boards.mjs` 가 매 실행 홈페이지에서 찾습니다(`collector/find-boards-report.md`). 사람이 `collector/external-sources.json` 의 `boardUrl` 에 적어도 됩니다.');
  lines.push('');
}

if (pageNotes.length) {
  lines.push('### 📄 목록 2페이지 이후에서 더 읽은 게시판');
  lines.push('1페이지만 읽던 시절에는 상단 고정 공지에 밀린 실공고가 영영 안 잡혔습니다.');
  pageNotes.forEach((n) => lines.push(`- ${n}`));
  lines.push('');
}
const noPage = Object.values(pageMemo).filter((v) => v && v.ok === false).length;
if (noPage) lines.push(`📄 페이지 넘기기가 안 되는 게시판 ${noPage}곳 (14일 뒤 다시 시도합니다)`, '');

lines.push('---');
lines.push('⚙️ 설정: `collector/schools.json` · `collector/activity-sources.json` · `collector/external-sources.json` · 발행: `data/notices.json` · `data/activities.json` · `data/external.json` · 로봇: `collector/collect.mjs`');
fs.writeFileSync(new URL('report.md', HERE), lines.join('\n'));

console.log(`collected: ${newCount} new items; notices.json now has ${notices.items.length} items; activities: ${freshActs.length} new, ${acts.items.length} total; external: ${freshExt.length} new, ${ext.items.length} total`);
if (process.env.GITHUB_OUTPUT) {
  fs.appendFileSync(process.env.GITHUB_OUTPUT, `new_count=${newCount}\n`);
}
/* 저장을 마쳤으면 스스로 끝낸다 — 시한에 걸려 버려진 게시판의 소켓이 프로세스를 붙잡아
   '저장은 다 했는데 단계 상한에 걸려 실패'로 끝나는 것을 막는다(browser-collect 와 같은 이유). */
process.exit(0);
