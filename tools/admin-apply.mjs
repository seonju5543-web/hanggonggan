/* 관리자 화면이 요청한 조정 1건을 데이터 파일에 적용한다.
   ------------------------------------------------------------------
   왜 이렇게 만들었나 (중요):
   관리자 화면(브라우저)이 저장소를 **직접** 고치지 않는다. 화면은 이 스크립트를 담은
   워크플로를 깨우기만 하고, 실제 수정은 여기서 일어난 뒤 **기존 감사(verify/audit-data.js)를
   통과해야만** 저장된다. 그래서 관리자 열쇠에는 파일 쓰기 권한을 주지 않아도 되고,
   잘못된 데이터가 학생 앱으로 나가는 경로가 원천 차단된다.

   또 하나: 요청 내용은 브라우저에서 오므로 **믿지 않는다.** 고칠 수 있는 항목을
   아래 ALLOWED로 못 박아서, 예상 못 한 키가 데이터에 섞이지 않게 한다.

   실행: ACTION=<이름> PAYLOAD='<json>' node tools/admin-apply.mjs            */

import fs from 'node:fs';
import { mergeInto } from '../collector/registered-merge.mjs';
import { programNameForTable } from '../collector/kind-evidence.mjs';
import { loadSchoolNames, schoolTokens } from '../collector/school-names.mjs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import * as canon from '../collector/canon-url.mjs';
import { indexTexts, sourceFor, hasText, evidenceExcerpts } from '../collector/notice-source.mjs';
import { attachmentText, readable } from '../collector/attachment-text.mjs';
import { periodAfterDeadline, amountAfterValue, needsBulkExpect, cleanExcerpts, ELIG_KEYS, cleanLines, validateValue } from './edit-diff.mjs';   // 자격 칸 목록은 edit-diff 한 곳(화면 미리보기와 저장이 갈라지지 않게 · 2026-11-18)
import { newsPostKey } from '../collector/news-board-rules.mjs';   // 소식 숨김 열쇠 한 곳 (수집 로봇의 newsHidden 과 같다)
import { thumbKey, isThumbPath } from '../collector/news-thumb.mjs';   // 소식 썸네일 열쇠·꼴 한 곳 (썸네일 로봇과 같다)
import { urlKey } from '../collector/url-key.mjs';
import { AGGREGATOR_RE, checkFixUrl, isKosafOwnOrg, fixKeyFor, linkItemOf, FIX_DATASETS, FIX_TEXT_MAX } from '../collector/link-fix.mjs';   // 원문 바로잡기 받아도 되는가 — 관리자 화면과 같은 파일

/* 저장소 뿌리. 데이터 파일은 지금까지처럼 **작업 폴더 기준**으로 읽고 쓰지만(워크플로가
   저장소 안에서 돈다), 아래 '저장된 공고 원문'은 이 파일 기준으로 읽는다 — 검사도 같은 원문을
   봐야 "화면에선 통과, 검사에선 실패" 가 안 생긴다.
   🔴 디스크 경로를 URL 로 다루지 않는다(이름 속 `%`·`#` 에서 깨진다 — CLAUDE.md 층2 사고). */
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');

const canonUrl = canon.canonUrl;
/* 🔴 '주소 → id' 파생식의 원본은 `collector/canon-url.mjs` **한 곳**이다 — 베끼지 않는다.
   로봇(auto-register)과 이 파일이 각자 계산하면 차단 목록이 어긋나 뺀 공고가 되살아난다
   (2026-08-14 부경대: 규칙이 바뀌자 막아 둔 23건이 새 id 를 달고 돌아왔다).
   공용 파일이 옛 판이면 **조용히 다른 식으로 계산하지 않고 멈춘다.** */
const idFromUrl = (prefix, raw) => {
  if (typeof canon.idFromUrl !== 'function') {
    fail('collector/canon-url.mjs 에 idFromUrl 이 없습니다 — 공용 규칙 파일이 옛 판입니다 (같이 배포돼야 합니다)');
  }
  return canon.idFromUrl(prefix, raw);
};

/* 등록 규칙은 로봇이 쓰는 그 파일 하나뿐이다 — 화면이 따로 판단하게 만들지 않는다 */
const { checkEntry, RULES: ENTRY_RULES } = createRequire(import.meta.url)('../verify/entry-rules.cjs');
/* 출처 목록 규칙도 감사(audit-data)가 쓰는 그 파일 하나 — 저장 전에 같은 규칙으로 먼저 거절해 화면이 사유를 말하게 한다 (2026-10-04) */
const { activitySourceProblems, newsSourceProblems } = createRequire(import.meta.url)('../verify/source-rules.cjs');

const REG = 'data/registered.json';
const CFG = 'collector/auto-register-config.json';
const SCHOOLS = 'collector/schools.json';
const PENDING = 'collector/pending-forms.json';
const FORMS = 'data/forms.json';
const LOG = 'data/admin-log.json';
/* 대외활동·공모전 (2026-09-29 · 관리자 「활동」 탭) — 피드 파일 · 출처 목록 · 사람 조정(숨김) */
const ACTS = 'data/activities.json';
const ACT_SRC = 'collector/activity-sources.json';
const ACT_CFG = 'collector/activity-config.json';
const ACT_DONE = 'collector/act-read-done.json';   // 대외활동 유료 확인 — 둘째 AI 가 넘긴 문제를 사람이 「확인했어요」로 내린 기록(앱은 받지 않는다 · 관리자 화면만 읽는다 · 2026-11-25)
const OWN_PROGRAMS_FILE = 'collector/own-programs.json';   // 학교 제도 학습 표(kind-classify 가 쓴다) — 관리자가 되돌린 이름은 blocked 로
let _schoolNames = null;
const schoolTokensFor = (school) => {
  try { _schoolNames ||= loadSchoolNames(new URL('../data.js', import.meta.url)); return schoolTokens(school, _schoolNames); } catch { return [school]; }
};
const ACT_KINDS = ['공모전', '대외활동'];   // collector/activity-kind.mjs 의 ACTIVITY_KINDS 와 같다 (관문이 대조한다 — ESM 이라 여기서 못 부른다)
/* 교내 소식 (2026-09-30 · 관리자 「소식」 탭) — 학교별 파일 폴더 · 출처 목록 · 사람 조정(숨김). 갈래는 collector/news-kind.mjs 의 NEWS_KINDS 와 같다(관문이 대조한다) */
const NEWS_DIR = 'data/news';
const NEWS_SRC = 'collector/news-sources.json';
const NEWS_CFG = 'collector/news-config.json';
const NEWS_KINDS = ['학사', '행사', '채용', '생활'];
/* 학교별 소식 파일 전부 — 통짜 파일이 없어 글 하나를 찾으려면 폴더를 훑는다(색인 제외) */
function newsFiles() {
  let names = [];
  try { names = fs.readdirSync(NEWS_DIR).filter((f) => /\.json$/.test(f) && f !== 'index.json'); } catch { return []; }
  return names.map((f) => ({ path: `${NEWS_DIR}/${f}`, doc: readJson(`${NEWS_DIR}/${f}`, null) })).filter((x) => x.doc && Array.isArray(x.doc.items));
}
/* 학교 게시판 출처는 서비스 학교만 — 목록은 match-engine.js 한 곳(2026-09-29 44개교 복원 · 여기 베끼지 않는다) */
const SERVED_SCHOOLS = createRequire(import.meta.url)('../match-engine.js').SERVED_SCHOOLS || [];


const action = process.env.ACTION || '';
const actor = process.env.ACTOR || 'unknown';

let payload;
try {
  payload = JSON.parse(process.env.PAYLOAD || '{}');
} catch (e) {
  fail('요청 내용을 읽지 못했습니다 (JSON 형식 오류)');
}

function fail(msg) {
  console.error(`::error::관리자 조정 실패 — ${msg}`);
  process.exit(1);
}
const readJson = (p, dflt) => {
  try { return JSON.parse(fs.readFileSync(p, 'utf8')); } catch (e) { return dflt; }
};
const writeJson = (p, obj) => fs.writeFileSync(p, `${JSON.stringify(obj, null, 1)}\n`);
const kstNow = () => new Date(Date.now() + 9 * 3600e3).toISOString().replace('T', ' ').slice(0, 16);
const TODAY = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);   // KST 기준 날짜
/* 출처 근거(evidence) — 사람이 적은 메모가 짧아도 **언제 누가**는 남긴다. 감사가 10자 넘게를 요구해서, 짧은 메모만 적으면
   저장 뒤 다음 로봇 실행의 데이터 관문이 깨졌다(2026-10-01 소식 · 2026-10-04 활동에도 같은 구멍). 소식·활동 출처가 같이 쓴다. */
const stampEvidence = (typed) => `${typed ? typed + ' · ' : ''}관리자 화면에서 등록 (${kstNow()} KST)`;

/* 고칠 수 있는 항목만 — 이 목록에 없는 키는 무시한다 */
const ALLOWED = new Set([
  'name', 'provider', 'type', 'amount', 'amountValue', 'deadline', 'period',
  'summary', 'note', 'sourceUrl', 'formId', 'noForm', 'applyEmail',
  'noApply',   // 신청 절차가 없는 공고 — 값은 그 원문 문장(app.js applyLock 이 버튼을 잠근다 · 2026-11-02)
  /* 자격 요건 (2026-08-09 추가) — 학생 앱이 이미 읽는 칸들이라 앱 코드 변경은 필요 없다
     (`app.js`의 qBlock·reasonRows, `match-engine.js`의 tidyRequirement). */
  'eligibilityLines', 'eligibilityVerified', 'eligibility', 'documents',
  /* 신청 방법 원문 발췌 (2026-11-17) — 원문 문장 그대로를 줄마다. 고치면 `excerptsFrom = '관리자 <날짜>'` 가 붙어
     발췌 로봇이 덮지·지우지 않고, 🔴 **원문 근거로는 쓰이지 않는다**(아래 corpus · notice-source evidenceExcerpts) */
  'excerpts',
  /* 앱이 이미 읽는데 화면에만 칸이 없던 넷 (2026-09-13 · C4) — 달력 발표 점(app.js 의
     announceDate) · '이런 학생은 못 받아요'(eligibilityExcludes) · '먼저 뽑는 기준'
     (eligibilityPriority) · 이중수혜(exclusivity).
     🔴 `amountSpec`(금액 구조)은 **일부러 안 넣는다** — 손으로 적으면 홈 합계가 틀어지고,
        그건 학생에게 받을 수 없는 숫자를 보여 주는 일이다(기망). */
  'announceDate', 'eligibilityExcludes', 'eligibilityPriority', 'exclusivity',
  /* 유료 확인 대기 표식(2026-11-20 · auto-register 가 단다) — **지우기만**: 지우면 유료 확인 없이 무료 길 값으로 학생 화면에 나온다(관리자 「할 일」 「올리기」) */
  'paidGate',
  /* 자유 형식 제출 스위치 — 아래에서 **근거 문장과 짝으로만** 다룬다 */
  'prepDoc', 'prepDocBasis',
]);

/* 🔴 **빈칸으로 지울 수 없는 칸.** 지금까지는 빈 값이 오면 칸을 지웠는데,
   `verify/entry-rules.cjs` 의 REQUIRED 가 사라지면 감사가 오류를 내고 **그 묶음 전체**가
   되돌려진다(같이 보낸 남의 수정까지). 게다가 documents 가 없으면 학생 앱이
   `for (const doc of sch.documents)` 에서 그대로 죽는다.
   감사가 잡기 전에, 읽을 수 있는 말로 여기서 멈춘다. */
const NEVER_EMPTY = new Set(['name', 'type', 'provider', 'amount', 'summary', 'sourceUrl', 'documents']);

/* 🔴 `eligibility`(기계 판정용)와 `eligibilityLines`(사람이 읽는 문장)를 **섞지 말 것.**
   매칭·알림·홈 합계는 전부 `eligibility`를 보고 판정한다. 여기에 자유 문장이 들어가면
   판정이 조용히 망가진다. 그래서 중첩 키도 화이트리스트로 못 박고, 값의 형태까지 검사한다. */
function cleanEligibility(v) {
  if (!v || typeof v !== 'object' || Array.isArray(v)) fail('자격(기계 판정용) 형식이 올바르지 않습니다');
  const out = {};
  Object.keys(v).forEach((k) => {
    const kind = ELIG_KEYS[k];
    if (!kind) return;                                  // 모르는 키는 조용히 버린다
    const raw = v[k];
    if (raw === null || raw === '' || raw === undefined) return;
    if (kind === 'bool') { if (raw === true) out[k] = true; return; }
    if (kind === 'str') { const t = String(raw).trim(); if (t) out[k] = t; return; }
    if (kind === 'num') { const n = Number(raw); if (Number.isFinite(n)) out[k] = n; return; }
    if (kind === 'numArr') {
      const a = (Array.isArray(raw) ? raw : String(raw).split(',')).map((x) => Number(String(x).trim()))
        .filter((n) => Number.isInteger(n) && n >= 1 && n <= 6);
      if (a.length) out[k] = [...new Set(a)].sort();
      return;
    }
    if (kind === 'strArr') {
      const a = (Array.isArray(raw) ? raw : String(raw).split(',')).map((x) => String(x).trim()).filter(Boolean);
      if (a.length) out[k] = [...new Set(a)];
    }
  });
  return out;
}

/* 달력에 **실제로 있는 날**인가 (2026-09-13).
   모양만 보면 `2026-13-01`·`2026-02-30` 이 통과하는데, 브라우저는 그런 날을 조용히 다음 달로
   굴려 버린다 — 학생 달력에 엉뚱한 날짜로 점이 찍힌다. 되읽어서 같은 글자가 나오는지 본다. */
const isDay = (v) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
  const d = new Date(`${v}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v;
};

/* 사람이 읽는 자격 문장 — 줄 수·길이에 상한을 둔다(브라우저에서 오는 값을 믿지 않는다) */

/* ── 저장된 공고 원문 — '이 문장이 정말 원문에 있나'를 확인할 때만 읽는다 ───────────
   🔴 근거를 안 보고 켜는 칸을 만들면 운영 원칙 8-1(추론 금지)이 그 자리에서 깨진다.
      그래서 화면이 적어 온 문장을 **저장된 원문에서 그대로 찾아** 확인한다.
   ⚠️ 두 파일이 840KB라 근거 확인이 필요할 때만 읽고, 한 번 읽은 것은 그 실행 안에서 다시 안 읽는다. */
let SRC = null;
function corpus(it) {
  if (!SRC) {
    const rd = (rel) => JSON.parse(fs.readFileSync(path.join(ROOT, rel), 'utf8'));
    let texts = [];
    let bodies = {};
    let docs = {};
    try { texts = rd('collector/extracted/notices-text.json'); } catch { /* 아직 없음 */ }
    try { bodies = rd('collector/extracted/browser-bodies.json'); } catch { /* 아직 없음 */ }
    try { docs = rd('collector/extracted/elig-docs.json'); } catch { /* 아직 없음 */ }
    /* 원문 잇는 규칙은 `collector/notice-source.mjs` 한 곳이다 — 베끼면
       "발췌기는 찾았는데 여기선 못 찾는" 어긋남이 생긴다. */
    SRC = { idx: indexTexts(texts, bodies), docs };
  }
  const parts = [];
  let hasSource = false;                 // 저장된 '공고 원문'을 실제로 찾았는가
  const src = sourceFor(it, SRC.idx);
  if (hasText(src)) { parts.push(src.text); hasSource = true; }
  /* 자유 형식 제출이 **첨부에만** 적힌 공고가 있다 — 공고문 첨부까지 본다(elig-docs 가 그 연결).
     글자가 안 나오는 스캔 PDF 등은 조용히 건너뛴다(읽은 척하지 않는다). */
  for (const f of ((SRC.docs[it.id] || {}).files || [])) {
    const t = attachmentText(path.join(ROOT, 'collector/extracted', f));
    if (readable(t)) { parts.push(t); hasSource = true; }
  }
  /* 발췌는 로봇이 **원문에서 그대로 뽑아 둔 것**이라 근거로 쓸 수 있다.
     🔴 2026-11-17 부터 발췌도 이 화면이 고칠 수 있다(ALLOWED 'excerpts') — 그래서 아래 자격 줄과 **같은 규칙**으로
        사람이 쓴 발췌(`excerptsFrom` '관리자 …')는 뺀다(규칙은 notice-source.mjs evidenceExcerpts 한 곳 · 로봇들도 같은 함수).
     다만 이것만 있는 상태는 '원문을 갖고 있다'가 아니다 — 아래에서 사유를 가를 때 쓴다.
     🔴 **자격 줄은 사람이 방금 쓴 것일 수 있다** (2026-09-14 수리). `eligibilityLines` 는
        같은 관리자 화면이 고칠 수 있는 칸이라, 근거로 인정하면 **자기가 쓴 글을 근거로**
        prepDoc·exclusivity 를 켤 수 있었다 — 한 묶음 안에서 ①자격 줄에 문장을 적고
        ②그 문장을 근거로 스위치를 켜면 통과했다(실측). 원칙 8-2 를 정면으로 깬다.
        그래서 **로봇이 넣은 자격 줄만** 근거로 쓴다(관리자 표식이 붙은 것은 뺀다). */
  parts.push(...evidenceExcerpts(it));
  if (!/^관리자/.test(it.eligibilityFrom || '')) parts.push(...(it.eligibilityLines || []));
  return { text: parts.join('\n'), hasSource };
}

/* 🔴 대조는 **공백을 지우고** 한다 — 수집 원문은 `취 · 창업` 처럼 띄어쓰기가 상해 있다 */
const squash = (s) => String(s || '').replace(/\s+/g, '').toLowerCase();

/** 원문에 그 문장이 실제로 있는가 — 빈 문자열이면 확인된 것, 아니면 사람이 읽을 사유를 돌려준다 */
function basisProblem(it, quote) {
  const q = squash(quote);
  if (q.length < 12) return '근거 문장이 너무 짧습니다 (원문에서 12자 이상 그대로 복사해 주세요)';
  const c = corpus(it);
  if (squash(c.text).includes(q)) return '';
  /* 🔴 **못 찾은 사유를 짐작해 적지 않는다**(원칙 5). 저장된 원문이 아예 없으면 사유는
     '문장이 틀렸다'가 아니라 '대조할 원문이 없다'이고, 사람이 할 수 있는 일도 다르다. */
  if (!c.hasSource) return '이 공고의 원문이 저장돼 있지 않아 확인할 수 없습니다 — 먼저 워크플로 "공고 본문 재수집"을 돌려 주세요';
  return '적어 주신 문장을 저장된 공고 원문에서 찾지 못했습니다 (원문 대조 칸에서 그대로 복사해 주세요)';
}

/* 이중수혜 — 학생이 받을 수 있는 돈의 합계를 정하는 값이라 형태를 못 박는다.
   🔴 원문의 **한정어**로만 정한다: 한정어 없는 '타 대외/타 장학금' → external
      (= 교외 민간 장학금 전부. 학교·국가장학금은 안 들어간다) · '타 인재양성사업' 같이
      좁은 것 → narrow(합계에서 빼지 않는다).
   🔴 값 이름을 'all' 로 바꾸지 말 것 — 그 이름을 읽고 국가장학금까지 막으면 거의 모든 학생이 떨어진다.
   🔴 화면에서 'allowed'(중복 가능)를 만들지 않는다 — 확인 못 한 허용에 학생이 기댄다.
      조항이 없거나 못 읽으면 **칸을 비운다.**
   · 'unspecified'(무엇과 겹치는지 원문에 없음 · 자격을 막지 않음)도 고를 수 있다 (2026-12-22 · 로봇 값과 같은 이름).
   🔴 종류·범위 검사는 화면 미리보기와 **같은 함수**(edit-diff validateValue · 범위 표 EXCLUSIVITY_SCOPE)다 — 여기 따로 목록을 두면
      화면은 받는데 저장소는 거절하는(또는 그 반대) 값이 생긴다. 여기만 하는 일은 원문 대조(basisProblem)다 */
function cleanExclusivity(it, v) {
  if (v === null || v === '' || v === undefined) return null;
  if (!v || typeof v !== 'object' || Array.isArray(v)) fail('이중수혜 값의 형식이 올바르지 않습니다');
  const bad = validateValue('exclusivity', v, it);
  if (bad) fail(`${it.id} — ${bad}`);
  const raw = String(v.raw || '').replace(/\s+/g, ' ').trim().slice(0, 200);
  /* 이 문장은 학생 화면의 '원문 보기'에 **그대로** 뜬다(app.js) — 요약·의역이 아니라 원문이어야 한다 */
  const why = basisProblem(it, raw);
  if (why) fail(`${it.id} — 이중수혜 근거를 확인하지 못했습니다: ${why}`);
  return { kind: 'forbidden', scope: v.scope, raw };
}

const reg = readJson(REG, null);
if (!reg || !Array.isArray(reg.items)) fail(`${REG} 를 읽지 못했습니다`);

const byId = (id) => reg.items.find((x) => x.id === id);
const ids = Array.isArray(payload.ids) ? payload.ids : (payload.id ? [payload.id] : []);

/* ── 많이 지울 때는 지울 건수를 손으로 한 번 더 받는다 (2026-09-13) ───────────────
   🔴 감사(verify/audit-data.js)는 **'남은 것'만 본다** — 없어진 것은 못 본다.
      실측: 사본 저장소에서 items 를 48 → 0 으로 비우고 감사를 돌리니 **종료코드 0** 이었다.
      그래서 '실수로 목록을 통째로 지우는 일'은 여기서만 막을 수 있다.
   🔴 이 관문을 감사로 옮기지 말 것 — 같은 감사를 **수집 워크플로가 관문으로** 쓰므로,
      감사가 실패하면 그날 수집분 저장이 통째로 멈춘다(로봇이 차단 목록을 반영해 지우는
      정상 삭제까지 걸린다). */
/* 문턱(5건 초과 또는 목록의 10% 초과)은 edit-diff.mjs needsBulkExpect 한 곳 — 화면의 숫자 칸도 같은 함수로 뜬다
   (2026-10-04 점검 admin-F1: 문턱이 여기에만 있어 화면이 숫자를 안 실어 보내 6건 이상은 늘 거절됐다). */
function guardBulkRemove(targetIds) {
  const before = reg.items.length;
  /* 🔴 요청한 id 개수가 아니라 **실제로 지워질 건수**와 대조한다 — 없는 id 가 섞였으면 둘이
     다르고, 그때는 멈추는 것이 맞다(사람이 생각한 것과 다른 일이 벌어지고 있다는 뜻이다). */
  const willRemove = reg.items.filter((x) => targetIds.includes(x.id)).length;
  if (!needsBulkExpect(willRemove, before)) return { before, willRemove };
  const expect = Number(payload.expect);
  if (!Number.isInteger(expect) || expect !== willRemove) {
    fail(`한 번에 ${willRemove}건을 지우는 요청입니다(지금 ${before}건). 실수로 목록을 통째로 지우는 것을 막으려고 `
      + `지울 건수를 숫자로 한 번 더 받습니다 — 받은 값: ${payload.expect === undefined ? '없음' : payload.expect}`);
  }
  return { before, willRemove };
}

/* ── 원문 바로잡기 (2026-10-04 · 개발자 지시 *"정확하게 표시되지 않는 부분에 대해서는 관리자 페이지에 원문 공고를 추가할 수 있는 칸"*) ──
   🔴 **장부에만 적는다** — data/link-fixes.json 의 fix. 데이터 파일의 sourceUrl·url 은 고치지 않는다:
      실시간 공고·소식·대외활동 API·층2 재단은 로봇이 날마다 통째로 다시 만들어 고쳐 써도 다음 실행에 사라진다.
      앱은 source-link.js ⑥(setLinkFixes)이 이 장부를 읽어 학생이 여는 주소와 링크 이름을 정한다.
   🔴 이 장부를 쓰는 곳은 여기 하나다(로봇 몫은 data/link-check.json fix — 둘을 섞지 않는다). */
const LINK_FIXES = 'data/link-fixes.json';
/* 유료 확인에서 잡힌 줄을 사람이 정한 것 (2026-11-20 · 관리자 「할 일」) — 앱이 유료 결과에 얹는다(match-engine mergeCardFixes).
   로봇(card-read)은 이 파일을 안 고친다 — 사람 것이 늘 이긴다(원문 바로잡기 link-fixes 와 같은 짜임) */
const CARD_FIXES = 'data/card-read-fixes.json';
const CARD_FIX_FIELDS = ['eligibility', 'excludes', 'priority', 'amount', 'apply', 'documents', 'notes'];
const LINK_FIX_MAX = 50;   // 한 번에 받는 건수 — 화면은 '적어 두기'로 모아 한 번에 보낸다
const SL = createRequire(import.meta.url)('../source-link.js');
const cleanText = (v) => String(v == null ? '' : v).replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, FIX_TEXT_MAX);
/* 묶음 하나의 지금 데이터 — 못 읽으면 null(없는 것으로 치고 넘어가지 않는다) */
function linkFixItems(ds) {
  const items = (p) => { const d = readJson(p, null); return d && Array.isArray(d.items) ? d.items : null; };
  if (ds === 'registered') return reg.items;
  if (ds === 'kosaf') return items('data/kosaf-open.json');
  if (ds === 'external') return items('data/external.json');
  if (ds === 'activities') return items(ACTS);
  if (ds === 'news') return newsFiles().flatMap((f) => f.doc.items);
  if (ds === 'notices') {
    /* 폰은 학교별 파일만 받는다(옛 통짜 notices.json 은 로봇 장부) — 학생이 보는 글은 여기 있다 */
    let names = [];
    try { names = fs.readdirSync('data/notices').filter((f) => /\.json$/.test(f) && f !== 'index.json'); } catch { return null; }
    return names.flatMap((f) => items(`data/notices/${f}`) || []);
  }
  return null;
}
/* 데이터에 실린 주소 그대로(학생이 지금 여는 것 — 바로잡기 전) */
const linkRawOf = (ds, it) => (ds === 'kosaf' ? (it.home || '') : (it.sourceUrl != null && it.sourceUrl !== '' ? it.sourceUrl : (it.url || '')));

let detail = '';
let touched = false;

switch (action) {
  /* ── 검수 완료 — 자동 등록 배지를 뗀다 ───────────────────────── */
  case 'confirm': {
    if (!ids.length) fail('대상이 지정되지 않았습니다');
    const done = [];
    ids.forEach((id) => {
      const it = byId(id);
      if (!it) return;
      if (it.auto) { delete it.auto; done.push(id); }
      if (it.sourceKind === 'auto') it.sourceKind = 'official';
    });
    if (!done.length) fail('컨펌할 대상이 없습니다 (이미 검수 완료이거나 없는 id)');
    detail = `${done.length}건: ${done.slice(0, 6).join(', ')}${done.length > 6 ? ' 외' : ''}`;
    touched = true;
    break;
  }

  /* ── 되돌리기 — 등록에서 빼고, 로봇이 다시 넣지 않게 차단 목록에 올린다 ── */
  case 'revert': {
    if (!ids.length) fail('대상이 지정되지 않았습니다');
    const { before } = guardBulkRemove(ids);
    /* 🔴 지우기 **전에** 주소를 챙긴다 — 지운 뒤에는 registered.json 에 아무 흔적도 없다 */
    const dropped = reg.items.filter((x) => ids.includes(x.id));
    const removed = dropped.map((x) => x.id);
    reg.items = reg.items.filter((x) => !ids.includes(x.id));
    if (reg.items.length === before) fail('되돌릴 대상을 찾지 못했습니다');

    const cfg = readJson(CFG, { enabled: true, blockIds: [], blockUrls: [] });
    cfg.blockIds = Array.from(new Set([...(cfg.blockIds || []), ...removed]));
    /* 🔴 **주소로도 막는다.** id 는 canonUrl 에서 파생되므로 정규화 규칙이 바뀌면 통째로
       무효가 된다 — 2026-08-14 에 실제로 그래서 막아 둔 23건이 새 id 를 달고 되살아났다.
       로봇이 읽을 때 canonUrl 로 맞추므로 **원본 주소 문자열 그대로** 넣는다(사람이 눈으로
       알아볼 수 있어야 하고, 규칙이 또 바뀌어도 살아남는다).
       ⚠️ 정렬하지 말고 뒤에 붙인다 — 이 파일은 자동 병합 대상이 아니라, 정렬하면 diff 가
          파일 전체가 되어 로봇 커밋과 부딪힌다. */
    const have = new Set((cfg.blockUrls || []).map((u) => canonUrl(u)));
    const addUrls = [];
    dropped.forEach((x) => {
      const u = String(x.sourceUrl || '').trim();
      if (!u) return;
      const cu = canonUrl(u);
      if (have.has(cu)) return;
      have.add(cu);                       // 같은 묶음 안에서 겹치는 것도 한 번만
      addUrls.push(u);
    });
    cfg.blockUrls = [...(cfg.blockUrls || []), ...addUrls];
    /* 🔴 **id 와 주소의 짝을 적어 둔다** (2026-09-14 신설).
       차단을 푸는 쪽이 id 만 받으면 주소를 되찾을 방법이 없다 — id 가 주소에서
       파생되는 것은 `auto-`·`adm-` 뿐이고, 손으로 큐레이션한 `reg-` 는 주소와 아무
       관계가 없다(지금 등록 48건 중 18건). 그래서 파생으로 맞추려던 옛 코드는
       그 18건에서 **영원히 안 맞았고**, 화면은 '✅ 차단 해제'라고 말하면서 주소는
       남겨 두어 그 공고가 다시는 등록되지 않았다.
       ⚠️ 로봇(auto-register)은 이 칸을 안 읽는다 — blockIds·blockUrls 만 본다. */
    cfg.blockPairs = { ...(cfg.blockPairs || {}) };
    dropped.forEach((x) => {
      const u = String(x.sourceUrl || '').trim();
      if (u) cfg.blockPairs[x.id] = u;
    });
    /* 주소가 없는 항목은 id 로만 막힌다 — 조용히 넘기지 않고 사람에게 말한다 */
    const noUrl = dropped.filter((x) => !x.sourceUrl).map((x) => x.id);
    writeJson(CFG, cfg);

    detail = `${removed.length}건 제거(${before} → ${reg.items.length}건) · 재등록 차단 id ${removed.length}·주소 ${addUrls.length}`
      + (noUrl.length ? ` · ⚠️ 주소가 없어 id 로만 막은 것 ${noUrl.length}건: ${noUrl.join(', ')}` : '');
    touched = true;
    break;
  }

  /* ── 차단 풀기 — 되돌리기의 짝 (2026-09-13 신설) ──────────────
     이게 없으면 잘못 막은 공고를 **영영 되살릴 수 없다**(사람이 파일을 못 고치는 구조라
     차단 목록에 한 번 들어가면 끝이었다).
     ⚠️ 차단을 풀어도 공고가 되살아나지는 않는다 — 다음 수집 때 로봇이 다시 판단한다. */
  case 'unblock': {
    const urls = Array.isArray(payload.urls) ? payload.urls : [];
    if (!ids.length && !urls.length) fail('풀 대상이 지정되지 않았습니다');
    const cfg = readJson(CFG, { enabled: true, blockIds: [], blockUrls: [] });
    const wantUrl = new Set(urls.map((u) => canonUrl(u)));
    const bI = (cfg.blockIds || []).length;
    const bU = (cfg.blockUrls || []).length;
    cfg.blockIds = (cfg.blockIds || []).filter((x) => !ids.includes(x));
    /* 🔴 id 로 풀면 **그 id 가 파생된 주소도 같이** 푼다 — 한쪽만 풀면 계속 막힌 채 남는다.
       푸는 순서: ①막을 때 적어 둔 짝(blockPairs) ②주소에서 파생되는 id 를 쓰는 공고는 파생으로.
       🔴 **접두사를 하나로 박지 말 것** — 옛 판은 `idFromUrl('auto-', u)` 로만 봐서
          `reg-`(손 큐레이션 18건)·`adm-`(화면이 만든 것)은 절대 안 맞았다. */
    const paired = new Set(ids.map((x) => (cfg.blockPairs || {})[x]).filter(Boolean).map(canonUrl));
    const prefixOf = (x) => (String(x).match(/^[a-z]+-/) || ['auto-'])[0];
    /* 겹쳐서 꼬리표를 단 id(`<옛 id>-<주소 꼬리표>` · canon-url.mjs registerId)도 그 주소에서 나온 것이다 */
    const tagOf = (u) => (typeof canon.idHash === 'function' ? canon.idHash(canonUrl(u)) : '');
    const derived = (u) => ids.some((x) => x === idFromUrl(prefixOf(x), u) || x === `${idFromUrl(prefixOf(x), u)}-${tagOf(u)}`);
    /* 🔴 **다른 차단 id 가 아직 막는 글의 주소는 남긴다** (리뷰 R1 · 2026-10-05).
       옛 id(끝 24자)는 같은 게시판의 여러 글이 함께 받는다 — 옛 id 하나를 풀며 그 옛 id 로 계산되는 주소를 전부 지우면,
       같은 게시판에서 **꼬리표 id 로 따로 막은 글**의 주소까지 지워진다. 꼬리표 id 는 고정되지 않아(그 옛 id 를 쥔 등록분이 없으면 옛 id)
       그 글이 다음 실행에 다시 등록됐다. 남은 차단 id 가 그 주소의 꼬리표 꼴이거나, 남은 차단 id 의 짝(blockPairs)이면 지우지 않는다.
       사람이 주소를 직접 풀라고 한 것(urls)은 그대로 푼다. */
    const remaining = new Set(cfg.blockIds);
    const keptPairs = new Set(Object.entries(cfg.blockPairs || {}).filter(([k, u]) => u && remaining.has(k)).map(([, u]) => canonUrl(u)));
    const stillBlocked = (u) => keptPairs.has(canonUrl(u))
      || (tagOf(u) !== '' && [...remaining].some((r) => r === `${idFromUrl(prefixOf(r), u)}-${tagOf(u)}`));
    let kept = 0;
    cfg.blockUrls = (cfg.blockUrls || []).filter((u) => {
      const cu = canonUrl(u);
      if (wantUrl.has(cu)) return false;
      if (!paired.has(cu) && !derived(u)) return true;
      if (stillBlocked(u)) { kept += 1; return true; }
      return false;
    });
    if (cfg.blockPairs) ids.forEach((x) => { delete cfg.blockPairs[x]; });
    const gone = (bI - cfg.blockIds.length) + (bU - cfg.blockUrls.length);
    if (!gone) fail('차단 목록에서 그 대상을 찾지 못했습니다');
    writeJson(CFG, cfg);
    detail = `차단 해제 ${gone}줄 (id ${bI - cfg.blockIds.length}·주소 ${bU - cfg.blockUrls.length})`
      + (kept ? ` · 다른 차단 id 가 아직 막고 있는 글의 주소 ${kept}건은 남김` : '');
    touched = true;
    break;
  }

  /* ── 등록 삭제 (차단 목록에는 넣지 않는다) ───────────────────── */
  case 'remove': {
    if (!ids.length) fail('대상이 지정되지 않았습니다');
    const { before } = guardBulkRemove(ids);
    reg.items = reg.items.filter((x) => !ids.includes(x.id));
    if (reg.items.length === before) fail('삭제할 대상을 찾지 못했습니다');
    /* ⚠️ 여기서는 **일부러 차단하지 않는다** — 로봇이 내일 다시 등록할 수 있다.
       영영 빼려는 것이면 `revert` 다. 화면 문구에서 이 차이를 지우지 말 것. */
    detail = `${before - reg.items.length}건 삭제(${before} → ${reg.items.length}건): ${ids.join(', ')}`;
    touched = true;
    break;
  }

  /* ── 새 등록 — 수집된 공고를 사람이 골라 정식 등록한다 (2026-08-09 신설) ──
     로봇의 자동 등록과 다른 점: `auto` 배지를 붙이지 않는다(사람이 보고 넣은 것이므로
     이미 검수 완료다). 대신 **로봇과 똑같은 관문 두 개**를 통과해야 한다.
       ① 중복 판정 — auto-register와 **같은 canonUrl**로 본다. 규칙이 갈라지면
          로봇이 이 공고를 하루 뒤에 다시 등록한다(classify의 첫 줄이 이 집합을 본다).
       ② 등록 규칙 — `verify/entry-rules.cjs`의 checkEntry. 대출·대학원 전용·행사·
          목록 주소 등이 **사람 손으로도** 들어가지 않는다. */
  case 'register': {
    const n = payload.notice || {};
    const patch = payload.patch || {};
    const url = String(n.url || patch.sourceUrl || '').trim();
    const title = String(patch.name || n.title || '').trim();
    if (!url) fail('공고 원문 주소가 없습니다');
    if (title.length < 8) fail('제목이 너무 짧습니다 (8자 이상)');

    const cu = canonUrl(url);
    const dup = reg.items.find((x) => x.sourceUrl && canonUrl(x.sourceUrl) === cu);
    if (dup) fail(`이미 등록된 공고입니다 (${dup.id})`);

    /* 🔴 파생식은 공용 원본(`collector/canon-url.mjs`)만 쓴다 — 로봇과 갈라지면
       차단 목록과 중복 판정이 동시에 어긋난다.
       옛 id(끝 24자)가 게시판 공통값이라 같은 게시판의 다른 글이 같은 id 를 받으면 꼬리표 id 를 준다(registerId · 2026-10-05 점검 links-new-1 —
       예전엔 '같은 id가 이미 있습니다'로 그 게시판의 둘째 글부터 등록할 수 없었다). 같은 주소 중복은 위에서 이미 막는다. */
    if (typeof canon.registerId !== 'function') fail('collector/canon-url.mjs 에 registerId 가 없습니다 — 공용 규칙 파일이 옛 판입니다 (같이 배포돼야 합니다)');
    const { id } = canon.registerId('adm-', url, { holderCanon: (l) => { const it = byId(l); return it ? canonUrl(it.sourceUrl || '') : null; } });
    if (byId(id)) fail(`같은 id가 이미 있습니다 (${id})`);

    const school = String(n.school || '').trim();
    const campus = String(n.campus || '').trim();
    const entry = {
      id,
      name: title.slice(0, 70),
      /* 🔴 **기본값은 로봇과 같아야 한다** (2026-09-18 코드 리뷰).
         로봇이 '교내는 표식이 있을 때만 · 주관 기관은 모르면 모른다고' 로 바뀌었는데 여기만
         옛 기본값(교내 · `○○ 게시 공고`)으로 남으면, 관리자가 공고 하나를 등록하는 순간
         새 관문이 빨간불이 되고 **그 실행의 자동 등록분이 통째로 되돌려진다**(revert-auto). */
      type: patch.type === '교내' ? '교내' : '교외',
      provider: patch.provider || '주관 기관 원문 확인',
      /* 🔴 등록 갈래도 **문구와 숫자가 같은 말을 해야 한다** (2026-09-18 코드 리뷰).
         등록 시트는 '금액 문구' 와 '금액 숫자' 를 따로 두고 문구를 같이 적으라는 말이 없어,
         숫자만 넣으면 `금액 원문 확인` + 3,000,000 으로 들어가 감사가 그 자리에서 막는다
         (그러면 그 등록이 통째로 되돌려진다). 수정 갈래와 같은 함수를 쓴다. */
      amount: amountAfterValue(patch.amount || '금액 원문 확인',
        Number(patch.amountValue) > 0 ? Number(patch.amountValue) : 0),
      // 금액을 확인하지 못했으면 0 — 지어낸 숫자를 홈 합계에 섞지 않는다 (운영 원칙 8-1)
      amountValue: Number(patch.amountValue) > 0 ? Number(patch.amountValue) : 0,
      deadline: patch.deadline || null,
      ...(patch.deadline ? {} : { listedAt: TODAY }),
      period: patch.period || (patch.deadline ? `접수 ~${patch.deadline}` : '접수 기간 원문 확인'),
      summary: patch.summary || '관리자 화면에서 사람이 확인해 등록한 공고예요. 세부 내용은 원문 공고에서 확인하세요.',
      eligibility: { selective: true, ...(school ? { schoolOnly: school } : {}), ...(campus ? { campusOnly: campus } : {}) },
      documents: ['지원 자격·제출 서류는 원문 공고에서 확인'],
      duplicable: true,
      sourceUrl: url,
      sourceKind: 'admin',
      /* 유료 카드 읽기 대상(2026-11-20) — 사람이 등록한 공고는 숨기지 않고(paidGate 아님) 유료로 읽기만 한다. 안 달면 유료 읽기가 숨김분만 읽어 영영 안 읽힌다(리뷰) */
      paidRead: TODAY,
      ...(patch.note ? { note: patch.note } : {}),
      ...(patch.formId ? { formId: patch.formId }
        : { noForm: patch.noForm || `관리자 등록 ${TODAY} — 양식은 확인 후 연결` }),
      ...(Array.isArray(n.attachments) && n.attachments.length ? { attachments: n.attachments.slice(0, 6) } : {}),
    };

    /* 로봇이 쓰는 규칙으로 먼저 걸러 본다 — 오류가 있으면 아예 넣지 않는다.
       (경고는 통과시킨다. 금액·마감 미확인은 정직한 상태이지 잘못이 아니다) */
    const problems = (checkEntry(entry, { formIds: new Set(Object.keys(readJson('data/forms.json', { templates: {} }).templates || {})) }) || [])
      .filter((p) => p.level === 'error');
    if (problems.length) fail(`등록 규칙에 걸립니다 — ${problems.map((p) => p.msg).join(' · ')}`);

    reg.items.push(entry);
    detail = `${id} · ${entry.name.slice(0, 40)}`;
    touched = true;
    break;
  }

  /* ── 양식 큐 조작 (D2, 2026-08-09) ──────────────────────────
     화면이 '스키마화 대기'를 보여만 주고 못 고쳤다. 두 가지만 연다:
       retire  — 자동 재시도를 멈춘다(원본을 6회 받아도 못 받는 것 등)
       retry   — 다시 받아 보게 한다(retired 해제 + fetched 되돌림)
     스키마 자체를 화면에서 만드는 것은 넣지 않는다 — 운영 원칙 4(원본과 동일 구조)와
     부딪힌다. 원본을 눈으로 보고 옮기는 일이라 사람이 세션에서 해야 한다. */
  case 'formQueue': {
    const q = readJson(PENDING, null);
    if (!q || !Array.isArray(q.items)) fail(`${PENDING} 를 읽지 못했습니다`);
    const op = payload.op;
    if (!['retire', 'retry'].includes(op)) fail(`모르는 작업입니다: ${op}`);
    if (!ids.length) fail('대상이 지정되지 않았습니다');

    const done = [];
    ids.forEach((id) => {
      const item = q.items.find((x) => x.id === id);
      if (!item) return;
      if (op === 'retire') { item.retired = true; done.push(id); }
      else { delete item.retired; item.fetched = false; done.push(id); }
    });
    if (!done.length) fail('큐에서 대상을 찾지 못했습니다');
    writeJson(PENDING, q);
    detail = `${op === 'retire' ? '자동 재시도 중단' : '다시 받기'} ${done.length}건: ${done.slice(0, 5).join(', ')}`;
    touched = true;
    break;
  }

  /* ── 없는 양식을 가리키는 연결 끊기 (D2) ────────────────────
     `formId`가 실제로는 없는 양식을 가리키면 학생이 '앱에서 작성'을 눌렀을 때 아무것도 안 뜬다.
     화면이 빨간 배너로 알려만 주고 고칠 수는 없었다. */
  case 'unlinkForm': {
    if (!ids.length) fail('대상이 지정되지 않았습니다');
    const templates = (readJson(FORMS, { templates: {} }) || {}).templates || {};
    const done = [];
    ids.forEach((id) => {
      const it = byId(id);
      if (!it || !it.formId) return;
      if (templates[it.formId]) fail(`${id} 의 양식(${it.formId})은 실제로 있습니다 — 끊지 않았습니다`);
      delete it.formId;
      it.noForm = `양식 연결 끊음 ${TODAY} — 가리키던 양식이 없어 정리했습니다`;
      done.push(id);
    });
    if (!done.length) fail('끊을 연결을 찾지 못했습니다');
    detail = `${done.length}건 연결 끊음: ${done.join(', ')}`;
    touched = true;
    break;
  }

  /* ── 항목 수정 ──────────────────────────────────────────────
     🔴 **여러 건을 한 번에 받는다** (2026-09-13). 예전에는 `payload.id` 한 건만 받아서,
     검수하며 마감·금액을 채우는 일이 **공고 수만큼 GitHub 작업을 깨웠다.** 화면 쪽은
     `applyAction` 의 `jobBusy` 가 한 번에 하나만 돌리고 그 작업이 끝날 때까지 화면 전체를
     잠그므로(그리고 `waitForRun` 은 최대 6분 기다린다), 13건을 고치면 13번을 **차례로**
     기다려야 했다. 실측으로 '관리자 조정' 한 번이 21초이고 큐·폴링까지 더하면 건당
     30~60초라, 하루치가 순수 대기만 7~13분이었다.
     이제 `payload.edits = [{ id, patch }, …]` 로 받아 한 번에 끝낸다.
     ⚠️ 옛 모양(`payload.id` + `payload.patch`)도 그대로 받는다 — 화면을 단계적으로 옮기므로
        둘 다 살아 있어야 중간에 배포해도 안 깨진다.
     🔴 한 건이라도 규칙을 어기면 **전부 멈춘다**(fail). 감사가 저장 직전에 다시 보고
        실패하면 통째로 되돌리므로, 반만 반영되는 상태가 생기지 않는다. */
  case 'edit': {
    /* 교내→교외로 되돌린 제도 이름을 학습 표의 blocked 에 — 이름 규칙은 로봇과 같은 함수(kind-evidence programNameForTable) */
    const blockLearnedProgram = (it) => {
      const school = (it.eligibility || {}).schoolOnly || '';
      if (!school) return;
      const own = readJson(OWN_PROGRAMS_FILE, { programs: {}, blocked: {} });
      own.programs ||= {}; own.blocked ||= {};
      const pname = programNameForTable(it.name, schoolTokensFor(school));
      if (!pname) return;
      own.programs[school] = (own.programs[school] || []).filter((p) => (p.name || p) !== pname);
      if (!own.programs[school].length) delete own.programs[school];
      if (!(own.blocked[school] || []).some((p) => (p.name || p) === pname)) {
        (own.blocked[school] ||= []).push({ name: pname, from: it.id, at: TODAY, by: actor });
      }
      writeJson(OWN_PROGRAMS_FILE, own);
    };
    const edits = Array.isArray(payload.edits) && payload.edits.length
      ? payload.edits
      : [{ id: payload.id, patch: payload.patch }];

    /* 🔴 **짝으로만 다루는 칸** — 아래 일반 루프가 건드리면 안 된다.
       스위치(prepDoc)와 근거 문장(prepDocBasis)은 따로 저장되면 뜻이 없다. 키 순서에
       기대지 않으려고 루프보다 **먼저** 처리한다. */
    const PAIRED = new Set(['prepDoc', 'prepDocBasis']);

    /* 자유 형식 제출 스위치 — 운영 원칙 8-2. '자유 형식으로 낼 수 있다'가 **원문으로 확인된**
       공고에만 켠다. 그래서 근거 문장을 함께 받아 저장된 원문에서 실제로 찾아본다.
       🔴 근거 검사를 경고로 낮추지 말 것 — 경고는 아무도 안 읽는다. */
    const applyPrepDoc = (it, patch, changed) => {
      if (!('prepDoc' in patch)) {
        if (!('prepDocBasis' in patch)) return;
        /* 근거만 왔다 = 이미 켜 둔 공고의 **근거 문장을 고친다**는 뜻이다.
           꺼져 있는데 근거만 오면 조용히 버리지 않고 말한다 — 화면엔 아무 말이 없는데
           아무 일도 안 일어나는 것이 이 저장소가 여러 번 데인 자리다. */
        if (!it.prepDoc) fail(`${it.id} — 자유 형식 제출 근거만 왔습니다. 스위치(prepDoc)를 함께 보내 주세요`);
      }
      const on = ('prepDoc' in patch) ? (patch.prepDoc === true || patch.prepDoc === 'true') : true;
      if (!on) {
        if (it.prepDoc !== undefined || it.prepDocBasis !== undefined) {
          delete it.prepDoc; delete it.prepDocBasis; changed.push('prepDoc');
        }
        return;
      }
      /* 🔴 앱은 `!s.prepDoc || s.formId || s.program` 이면 아무것도 안 한다 —
         조용한 무효 대신 멈춰서 왜인지 말한다. */
      if (it.formId) fail(`${it.id} — 이 공고에는 양식(${it.formId})이 연결돼 있어 준비용 문서가 뜨지 않습니다 (양식 연결을 먼저 끊으세요)`);
      if (it.program) fail(`${it.id} — 상시 제도에는 준비용 문서가 뜨지 않습니다`);
      const basis = String(patch.prepDocBasis || it.prepDocBasis || '').replace(/\s+/g, ' ').trim();
      const why = basisProblem(it, basis);
      if (why) fail(`${it.id} — 자유 형식 제출 근거를 확인하지 못했습니다: ${why}`);
      /* 🔴 근거는 학생 화면에 안 나가지만 **남긴다** — 나중에 '왜 켰나'를 되물을 수 있는 유일한 자리다 */
      const next = basis.slice(0, 300);
      if (it.prepDoc !== true || it.prepDocBasis !== next) {
        it.prepDoc = true; it.prepDocBasis = next; changed.push('prepDoc');
      }
    };

    /** 한 건에 patch 를 입힌다. 바뀐 칸 이름들을 돌려준다. */
    const applyPatch = (it, patch) => {
      const changed = [];
      const OWNER = `관리자 ${TODAY}`;   // 주인 표식 — 아래 '주인 표식' 절 · 자격 줄·발췌는 칸을 돌 때 바로 붙인다
      const oldDeadline = it.deadline;   // 마감을 비울 때 period 에 남은 그 날짜를 같이 걷어내려고
      const oldType = it.type;
      const scopeOf = (e) => JSON.stringify([(e || {}).schoolOnly || '', (e || {}).campusOnly || '', (e || {}).schoolsAny || []]);
      const oldScope = scopeOf(it.eligibility);
      applyPrepDoc(it, patch || {}, changed);
      Object.keys(patch || {}).forEach((k) => {
        if (PAIRED.has(k)) return;                         // 위에서 짝으로 처리했다
        if (!ALLOWED.has(k)) return;                       // 모르는 키는 버린다
        let v = patch[k];
        if (typeof v === 'string') v = v.trim();

        if (k === 'eligibility') {
          v = cleanEligibility(v);
        } else if (k === 'eligibilityLines') {
          v = cleanLines(v);
          if (!v.length) v = null;
        } else if (k === 'eligibilityVerified') {
          v = v === true || v === 'true';
          if (!v) v = null;                                // 거짓이면 칸 자체를 지운다
        } else if (k === 'documents' || k === 'eligibilityExcludes' || k === 'eligibilityPriority') {
          v = cleanLines(v);
          if (!v.length) v = null;
        } else if (k === 'excerpts') {
          /* 규칙은 화면 미리보기와 같은 함수(edit-diff cleanExcerpts) — 글자 아닌 줄이 섞이면 그 자리에서 멈춘다 */
          try { v = cleanExcerpts(v); } catch (e) { fail(`${it.id} — ${e.message}`); }
        } else if (k === 'exclusivity') {
          v = cleanExclusivity(it, v);
        } else if (k === 'announceDate' && v) {
          if (!isDay(v)) fail(`발표일 형식이 올바르지 않습니다: ${v} (YYYY-MM-DD · 달력에 있는 날)`);
          /* 🔴 로봇과 같은 순서 검사(extract-excerpts) — 발표일이 마감일보다 앞이면 결과
             발표일일 리가 없다. 해를 고쳐 주지 않고 멈춘다(지어내지 않는다). */
          if (it.deadline && v < it.deadline) fail(`${it.id} — 발표일(${v})이 마감일(${it.deadline})보다 앞섭니다`);
        } else if (k === 'amountValue') {
          v = Number(v) || 0;
          /* 🔴 음수는 합계를 **깎는다** — 자유 입력 칸이라 오타 하나로 들어온다.
             비우려면 0 이다(그때는 '· 비움' 표식이 붙는다). */
          if (v < 0) fail(`${it.id} — 금액은 0 이상이어야 합니다 (받은 값: ${v})`);
        } else if (k === 'deadline' && v) {
          if (!isDay(v)) fail(`마감일 형식이 올바르지 않습니다: ${v} (YYYY-MM-DD · 달력에 있는 날)`);
        } else if (k === 'paidGate' && v) {
          fail(`${it.id} — 유료 확인 대기 표식은 지우기만 할 수 있습니다 (빈 값으로 보내세요)`);
        } else if (k === 'type' && v && !['교내', '교외'].includes(v)) {
          fail(`구분은 '교내' 또는 '교외'만 가능합니다: ${v}`);
        } else if ((k === 'sourceUrl' || k === 'applyEmail') && v) {
          if (k === 'sourceUrl' && !/^https?:\/\//i.test(v)) fail(`원문 주소는 http(s)로 시작해야 합니다: ${v}`);
          if (k === 'applyEmail' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) fail(`이메일 형식이 올바르지 않습니다: ${v}`);
        }

        /* 필수 칸을 빈칸으로 지우려는 요청은 여기서 멈춘다 (위 NEVER_EMPTY 주석 참조).
           🔴 문구에 `it.id` 를 반드시 넣는다 — 한 건이라도 걸리면 묶음 전체가 멈추므로,
              어느 공고인지 말해 주지 않으면 사람이 찾을 방법이 없다. */
        if ((v === null || v === '') && NEVER_EMPTY.has(k)) {
          fail(k === 'documents'
            ? `${it.id} — 요구 서류는 비울 수 없습니다. 모르면 "제출 서류는 공고 원문에서 확인" 처럼 한 줄이라도 남겨 주세요`
            : `${it.id} — '${k}' 는 비울 수 없는 칸입니다 (비우면 학생 화면이 깨집니다)`);
        }

        const old = it[k];
        const same = (a, b) => (typeof a === 'object' || typeof b === 'object')
          ? JSON.stringify(a) === JSON.stringify(b) : a === b;
        if (v === null || v === '') {
          if (old !== undefined) { delete it[k]; changed.push(k); }
        } else if (!same(old, v)) {
          it[k] = v; changed.push(k);
        }
        /* 🔴 **사람이 쓴 줄의 표식은 그 자리에서 붙인다** (2026-11-17) — 아래 주인 표식은 칸을 다 돈 **뒤에** 붙는데, 같은 patch 의
           뒤 칸(이중수혜 근거 대조)은 그 사이에 corpus 를 읽는다. 그래서 `{ eligibilityLines:[문장], exclusivity:{raw:문장} }` 한 건이
           방금 쓴 자격 줄을 원문 근거로 받아 통과했다(실측 — 2026-09-14 수리는 '두 건으로 나눈 묶음'만 막았다). 발췌도 같은 자리 */
        if (changed.includes(k) && k === 'eligibilityLines' && it[k] !== undefined) it.eligibilityFrom = OWNER;
        if (changed.includes(k) && k === 'excerpts') it.excerptsFrom = it.excerpts ? OWNER : `${OWNER} · 비움`;
      });

      /* ── 주인 표식 ────────────────────────────────────────────
         🔴 로봇이 **내일 아침에 덮지 않게** 누가 넣은 값인지 남긴다. 이 표식이 없으면
            `extract-excerpts` 가 매 실행 제외·우선 줄을 통째로 다시 쓰고 지운다 —
            화면에 칸만 생기고 값은 하루도 안 남는다.
         🔴 비우면 표식도 함께 지워 **로봇에게 돌려준다**(다음 수집 때 원문에서 다시 읽는다).
         ⚠️ `exclusivityFrom` 은 뜻이 거꾸로였다(표식이 **없는** 값이 사람 값) — 로봇 쪽
            판정 한 줄(`extract-amounts.mjs`)이 같이 고쳐져야 이 표식이 일한다. */
      const mark = (key, from) => {
        if (!changed.includes(key)) return;
        if (it[key] !== undefined) it[from] = OWNER; else delete it[from];
      };
      mark('exclusivity', 'exclusivityFrom');
      mark('eligibilityExcludes', 'eligibilityExcludesFrom');
      mark('eligibilityPriority', 'eligibilityPriorityFrom');
      mark('eligibilityLines', 'eligibilityFrom');   // 이미 열려 있던 칸 — 지금은 매일 지워진다
      /* 2026-10-13 ④ — 제출 서류 목록·자유 양식 스위치도 로봇(extract-excerpts fillDocuments)이 매 실행 다시 쓴다. 관리자가 고치거나 끈 것은 표식으로 지킨다
         (끈 것: prepDoc 이 사라져도 prepDocFrom 은 '관리자'로 남겨 로봇이 다시 켜지 않게 — 리뷰) */
      mark('documents', 'documentsFrom');
      if (changed.includes('prepDoc')) it.prepDocFrom = OWNER;
      /* 신청 방법 원문 발췌도 같은 규칙 (2026-11-17) — 발췌 로봇(extract-excerpts)은 excerptsFrom 이 '관리자'·'AI' 면 덮지도 지우지도 않는다.
         표식은 위 칸 돌기에서 이미 붙였다(같은 patch 의 근거 대조가 방금 쓴 발췌를 원문으로 받지 않게).
         🔴 로봇이 붙인 '(자동)' 출처 문구(excerptNote)는 사람 줄의 출처가 아니므로 뺀다 · 비울 때도 표식을 남긴다 — 없으면 다음 실행이
            같은 원문에서 같은 줄을 되채운다(마감일과 같다). 로봇에게 다시 맡기려면 이 표식을 지운다 */
      if (changed.includes('excerpts')) delete it.excerptNote;
      /* 메일 접수 주소도 같은 규칙 (2026-11-16 · 상명대 근로장학 — 로봇이 '선발 뒤 신청서 제출' 메일을 접수처로 읽었다).
         로봇(extract-excerpts fillApplyEmail · apply-email humanOwnedEmail)은 applyEmailFrom 이 '관리자'면 안 채운다.
         🔴 비울 때도 표식을 남긴다 — 없으면 다음 실행이 같은 줄을 다시 읽어 같은 주소를 되채운다(마감일과 같다).
         근거 문장(applyEmailSource)은 주소와 한 세트라 주소를 비우면 같이 뺀다 */
      if (changed.includes('applyEmail')) {
        it.applyEmailFrom = it.applyEmail ? OWNER : `${OWNER} · 비움`;
        if (!it.applyEmail) delete it.applyEmailSource;
      }
      /* 원문 주소를 고쳤는데 같은 공고에 예전 「원문 바로잡기」(data/link-fixes.json)가 있으면 그것이 늘 이겨 고친 주소가 앱에 안 나간다
         (리뷰 2026-10-04) — 같은 커밋에서 그 바로잡기를 지우고 기록에 남긴다. 사람이 방금 넣은 주소가 새 원문이다 */
      if (changed.includes('sourceUrl')) {
        const lf = readJson(LINK_FIXES, null);
        const fk = `id:${it.id}`;
        if (lf && lf.fix && lf.fix[fk]) {
          delete lf.fix[fk];
          lf.updatedAt = `${kstNow()} KST`;
          writeJson(LINK_FIXES, lf);
          changed.push('원문 바로잡기 지움');
        }
      }
      /* 🔴 마감일은 **비울 때도 표식을 남긴다** (2026-09-16 · G-3 ②). 다른 칸은 비우면 로봇에게
         돌려주는 게 맞지만, 마감은 로봇이 **같은 줄을 다시 읽어 같은 값을 되채우므로** 사람이
         틀린 마감을 지운 조치가 다음 날 조용히 무효가 됐다. `관리자 <날짜> · 비움` 이 남아 있으면
         extract-excerpts 가 채우지 않는다. 로봇에게 다시 맡기려면 이 표식을 지운다. */
      if (changed.includes('deadline')) {
        it.deadlineFrom = it.deadline ? OWNER : `${OWNER} · 비움`;
        /* 학생 화면 문구(period)가 마감을 따라간다 — 규칙은 화면과 같은 함수(edit-diff periodAfterDeadline).
           적으면 D-14 옆에 '원문 확인'이 남지 않게, 비우면 방금 지운 날짜가 남지 않게.
           사람이 문구를 직접 보냈으면(patch.period) 그쪽이 이긴다. */
        /* 🔴 **'키가 patch 에 있나' 로 가르면 안 된다** (2026-09-18 코드 리뷰 · 세 관점이 따로 잡았다).
           검수 시트는 `[data-ed]` 칸을 **전부** 보내므로 `period` 가 늘 patch 에 실려 있고,
           그래서 이 파생이 시트 경로에서는 **한 번도 안 돌았다**(2026-09-16 주석이 막겠다고
           적어 둔 상태가 그대로 남아 있었다 — 실증: 마감만 적으면 `D-105` 옆에 '접수 기간
           원문 확인' 이 그대로 붙는다). 가르는 기준은 **그 칸이 실제로 바뀌었나** 하나다. */
        if (!changed.includes('period')) {
          const after = periodAfterDeadline(it.period, it.deadline, oldDeadline);
          if (after !== (it.period || '')) { it.period = after; if (!changed.includes('period')) changed.push('period'); }
        }
      }
      /* 🔴 구분(교내/교외)·학교 범위도 같은 규칙 (2026-09-30 리뷰 3차) — 원문 판정 로봇(kind-classify)과 범위 승격 로봇(scope-promote)은
         `kindFrom`·`scopeFrom` 이 '관리자'로 시작하면 건드리지 않는다. 표식이 없으면 사람이 고친 구분이 다음 실행에 되돌아간다.
         교내→교외로 되돌리면 그 제도 이름은 학습 표(own-programs.json)의 blocked 로 옮겨 다시 배우지 않는다. */
      if (changed.includes('type') && it.type !== oldType) {
        it.kindFrom = OWNER;
        it.kindEvidence = [`관리자(${actor})가 ${oldType || '?'} → ${it.type} 로 정함`];
        delete it.kindConfidence;
        if (it.type === '교외') blockLearnedProgram(it);
      }
      if (changed.includes('eligibility') && scopeOf(it.eligibility) !== oldScope) it.scopeFrom = OWNER;
      /* 제출 서류도 같은 규칙 — 서류 채우기 로봇(docs-fill.mjs)이 이 표식을 보고 사람이 적은 서류를 덮지 않는다(2026-10-17) */
      if (changed.includes('documents')) it.documentsFrom = OWNER;
      /* 발표일도 같은 규칙 — 로봇(fillCalendarDates)이 이 표식을 본다 */
      if (changed.includes('announceDate')) it.announceDateFrom = it.announceDate ? OWNER : `${OWNER} · 비움`;
      /* 금액도 같은 규칙 (2026-09-17 · F-9 컨펌 2 · 개발자 결정 '나' — 관리자가 손으로 채운다).
         🔴 **문구를 같이 고치지 않으면 감사가 이 묶음을 통째로 되돌린다** — entry-rules 는
            `amountValue > 0` 인데 문구에 숫자가 없으면 오류로 잡는다(카드는 '금액 원문 확인',
            합계는 500만원이라고 서로 다른 말을 하기 때문이다). 규칙은 화면의 전후 대조와
            **같은 함수**(edit-diff amountAfterValue)를 쓴다 — 갈라지면 미리보기가 거짓말을 한다.
         🔴 표식이 없으면 로봇(extract-amounts)이 **다음 날 아침에 덮는다**. 비울 때도 남긴다 —
            사람이 지운 틀린 금액을 로봇이 같은 줄에서 다시 읽어 되채우기 때문이다(마감일과 같다). */
      if (changed.includes('amountValue')) {
        it.amountFrom = Number(it.amountValue) > 0 ? OWNER : `${OWNER} · 비움`;
        /* 🔴 **로봇이 읽어 둔 금액 구조(amountSpec)는 사람 값과 어긋나면 물러난다.**
           합계를 내는 `amountWon` 은 amountSpec 을 **먼저** 보고 amountValue 는 그것이
           없을 때만 본다. 그래서 구조를 두면 사람이 적은 숫자가 학생 화면에 한 글자도 안 닿는다 —
           카드는 '300만원', 합계는 등록금 비율로 계산한 딴 숫자가 된다(2026-09-18 코드 리뷰가
           실제 공고 둘로 재현했다: 비율형 `auto-ent2431260146…` · 절대액형 `reg-hi-jeongeup`).
           게다가 이때 붙는 `관리자` 표식 때문에 로봇이 그 공고를 다시 읽지 않으므로
           **틀린 로봇 값이 '사람이 보증한 값' 표식을 달고 굳는다.**
           ⚠️ 값이 같으면 그대로 둔다 — 그 구조에는 원문 근거(raw)가 들어 있고, 감사가
              '금액 근거 없음' 을 세는 자리다. 어긋날 때만 버린다.
           ⚠️ 카드 문구(amount)는 비울 때 건드리지 않는다 — 무엇으로 되돌릴지 우리가 모른다.
              같은 수정 시트의 '금액 문구' 칸에서 사람이 고친다. */
        const won = Number(it.amountValue) > 0 ? Number(it.amountValue) : 0;
        const spec = it.amountSpec;
        const specAgrees = !!spec && (spec.kind === 'fixed' || spec.kind === 'range') && Number(spec.value) === won;
        if (spec && !specAgrees) { delete it.amountSpec; changed.push('amountSpec'); }
        if (!changed.includes('amount')) {
          const after = amountAfterValue(it.amount, it.amountValue);
          if (after !== (it.amount || '')) { it.amount = after; if (!changed.includes('amount')) changed.push('amount'); }
        }
      }
      return changed;
    };

    const parts = [];
    /* 🔴 고친 뒤 **새로 생긴 등록 규칙 오류**는 여기서 멈춘다 (2026-10-04 · 로봇·도구 점검) — 규칙은 감사와 같은 checkEntry.
       예: 마감만 2026-12-30 으로 고치고 문구 「신청 … ~ 8.31」를 두면 화면이 두 날짜를 나란히 보인다. 예전엔 관리자 관문(감사)이
       이 규칙을 몰라 저장됐고 다음 로봇 실행의 데이터 관문이 빨개졌다. 문구(period)를 같이 보내면 통과한다.
       ⚠️ 원래 있던 오류는 막지 않는다 — 이 수정이 만든 것만(다른 사람 몫까지 이 버튼이 떠안지 않게). */
    const formIdSet = new Set(Object.keys(readJson(FORMS, { templates: {} }).templates || {}));
    const entryErrors = (it) => (checkEntry(it, { formIds: formIdSet }) || []).filter((p) => p.level === 'error').map((p) => p.msg);
    edits.forEach((e) => {
      const it = byId(e && e.id);
      if (!it) fail(`수정할 공고를 찾지 못했습니다: ${e && e.id}`);
      const before = new Set(entryErrors(it));
      const changed = applyPatch(it, e.patch);
      const fresh = entryErrors(it).filter((m) => !before.has(m));
      if (fresh.length) fail(`${it.id} — ${fresh[0]}`);
      /* 바뀐 게 없는 건은 **묶음을 죽이지 않고 건너뛴다** — 여러 건을 보낼 때는
         그중 하나가 이미 같은 값인 일이 흔하다. 전부 그대로면 아래에서 멈춘다. */
      if (changed.length) parts.push(`${e.id} — ${changed.join(', ')}`);
    });

    if (!parts.length) fail('바뀐 내용이 없습니다');
    detail = parts.length === 1 ? parts[0] : `${parts.length}건 — ${parts.join(' / ')}`;
    touched = true;
    break;
  }

  /* ── 중복 합치기 ────────────────────────────────────────────── */
  case 'merge': {
    const keep = byId(payload.keepId);
    const drop = byId(payload.dropId);
    if (!keep || !drop) fail('합칠 두 공고를 모두 찾지는 못했습니다');
    if (keep.id === drop.id) fail('같은 공고끼리는 합칠 수 없습니다');
    /* 합치는 규칙은 collector/registered-merge.mjs 한 곳 — 로봇(auto-register · scope-promote)과 같다 (2026-09-30) */
    const { promoted } = mergeInto(keep, drop, { reason: `관리자 합침(${actor})` });
    reg.items = reg.items.filter((x) => x.id !== drop.id);
    detail = `${drop.id} → ${keep.id} 로 합침${promoted ? ' (전국으로 승격)' : ''}`;
    touched = true;
    break;
  }

  /* ── 자동 등록 로봇 켜기/끄기 ───────────────────────────────── */
  case 'autoRegister': {
    const cfg = readJson(CFG, { enabled: true, blockIds: [] });
    cfg.enabled = !!payload.enabled;
    writeJson(CFG, cfg);
    detail = `자동 등록 ${cfg.enabled ? '켜짐' : '꺼짐'}`;
    touched = true;
    break;
  }

  /* ── 게시판 주소 추가 ───────────────────────────────────────── */
  case 'addBoard': {
    const url = String(payload.boardUrl || '').trim();
    if (!/^https?:\/\//i.test(url)) fail(`게시판 주소는 http(s)로 시작해야 합니다: ${url}`);
    const s = readJson(SCHOOLS, null);
    if (!s || !Array.isArray(s.schools)) fail(`${SCHOOLS} 를 읽지 못했습니다`);
    const row = s.schools.find((x) => x.school === payload.school
      && (x.campus || '') === (payload.campus || ''));
    if (!row) fail(`학교를 찾지 못했습니다: ${payload.school} ${payload.campus || ''}`);
    row.boardUrl = url;
    row.note = `관리자 화면에서 등록 (${kstNow()} KST)`;
    writeJson(SCHOOLS, s);
    detail = `${payload.school} ${payload.campus || ''} → ${url}`;
    touched = true;
    break;
  }

  /* ── 대외활동·공모전 — 종류 바꾸기 (2026-09-29) ─────────────────────────── */
  case 'activityKind': {
    const url = String(payload.url || '').trim();
    const kind = String(payload.kind || '').trim();
    if (!url) fail('대상 글의 주소가 없습니다');
    if (!ACT_KINDS.includes(kind)) fail(`종류는 ${ACT_KINDS.join('·')} 중 하나여야 합니다: ${kind}`);
    const acts = readJson(ACTS, null);
    if (!acts || !Array.isArray(acts.items)) fail(`${ACTS} 를 읽지 못했습니다`);
    const it = acts.items.find((x) => canonUrl(x.url) === canonUrl(url));
    if (!it) fail(`그 주소의 글이 목록에 없습니다: ${url}`);
    if (it.kind === kind) fail('이미 그 종류입니다');
    const before = it.kind;
    it.kind = kind;
    it.kindFrom = `관리자 ${kstNow().slice(0, 10)}`;
    writeJson(ACTS, acts);
    detail = `${it.title.slice(0, 40)} · ${before} → ${kind}`;
    touched = true;
    break;
  }

  /* ── 대외활동·공모전 — 숨기기 / 되살리기 ───────────────────────────────
     지우지 않는다. 글에 hidden 표식을 붙이고 주소를 activity-config.json 에 적어 두어
     로봇이 다시 발행해도 표식이 유지된다(collect.mjs). 되살리기는 그 반대. */
  case 'activityHide':
  case 'activityUnhide': {
    const urls = (Array.isArray(payload.urls) ? payload.urls : [payload.url]).map((u) => String(u || '').trim()).filter(Boolean);
    if (!urls.length) fail('대상 글의 주소가 없습니다');
    const hide = action === 'activityHide';
    const acts = readJson(ACTS, null);
    if (!acts || !Array.isArray(acts.items)) fail(`${ACTS} 를 읽지 못했습니다`);
    const cfg = readJson(ACT_CFG, { hideUrls: [] });
    cfg.hideUrls = Array.isArray(cfg.hideUrls) ? cfg.hideUrls : [];
    const keys = new Set(urls.map(canonUrl));
    let n = 0;
    for (const it of acts.items) {
      if (!keys.has(canonUrl(it.url))) continue;
      if (hide) { it.hidden = true; it.hiddenBy = `관리자 ${kstNow().slice(0, 10)}`; } else { delete it.hidden; delete it.hiddenBy; }
      n += 1;
    }
    if (hide) {
      for (const u of urls) if (!cfg.hideUrls.some((x) => canonUrl(x) === canonUrl(u))) cfg.hideUrls.push(u);
    } else {
      cfg.hideUrls = cfg.hideUrls.filter((x) => !keys.has(canonUrl(x)));
    }
    if (!n && hide) fail('그 주소의 글이 목록에 없습니다');
    writeJson(ACTS, acts);
    writeJson(ACT_CFG, cfg);
    detail = `${hide ? '숨김' : '되살림'} ${n}건 (숨긴 주소 ${cfg.hideUrls.length}개)`;
    touched = true;
    break;
  }

  /* ── 대외활동·공모전 유료 관문 — 사람에게 넘어온 숨김 글을 올린다 (2026-11-25 · 설계 docs/designs/paid-gate-activities.md 5-7) ──
     payload = { urls: [...], op: 'open' | 'undo' }. 그 글에 paidOpen('관리자 YYYY-MM-DD')을 적는다 — 무료 값으로 바로 학생 화면에 보인다(match-engine publishedActivities).
     같은 결정을 collector/activity-config.json 의 paidOpenUrls 에도 적는다 — 수집 로봇이 실행마다 다시 건다(아래 · 리뷰 3차 M3) · 이미 열린 글은 다시 올리지 않는다(M2).
     🔴 숨김 표시(paidGate)는 **지우지 않는다** — 병합 도구(tools/merge-json-union)는 같은 글의 칸을 두 쪽에서 합쳐, 지운 칸이 로봇 쪽에 남아 있다가 되살아난다.
        그래서 「보이는가」는 paidOpen 을 먼저 본다. 숨기려면 있던 activityHide 를 쓴다 */
  case 'activityGate': {
    const urls = (Array.isArray(payload.urls) ? payload.urls : [payload.url]).map((u) => String(u || '').trim()).filter(Boolean);
    if (!urls.length) fail('대상 글의 주소가 없습니다');
    if (!['open', 'undo'].includes(payload.op)) fail(`모르는 처리입니다: ${payload.op} (open · undo)`);
    const acts = readJson(ACTS, null);
    if (!acts || !Array.isArray(acts.items)) fail(`${ACTS} 를 읽지 못했습니다`);
    /* 🔴 하나라도 아니면 아무것도 안 한다(최종 리뷰 2026-11-26) — 일부만 맞으면 맞는 것만 올리고 나머지를 조용히 넘겼다 */
    const byKey = new Map(acts.items.filter((it) => it && it.url).map((it) => [canonUrl(it.url), it]));
    const missing = urls.filter((u) => !byKey.has(canonUrl(u)));
    if (missing.length) fail(`그 주소의 글이 목록에 없습니다: ${missing.join(' · ').slice(0, 300)}`);
    const hit = [...new Set(urls.map((u) => byKey.get(canonUrl(u))))];
    const names = (xs) => xs.map((it) => String(it.title || it.url).slice(0, 30)).join(' · ');
    /* 🔴 관리자의 결정은 설정 파일(activity-config.json paidOpenUrls)에도 적는다 — 수집 로봇이 실행마다 다시 건다(collect.mjs applyAdminOpen · 숨기기 hideUrls 와 같은 길).
       글의 칸만 고치면 취소 전에 시작한 수집이 취소 뒤에 저장할 때 로봇 판(나중 쪽)의 옛 값이 이겨 결정이 조용히 사라졌다(리뷰 3차 M3 · 병합 도구는 같은 칸이면 나중 쪽 값).
       목록에서 빠진 글의 줄은 이때 치운다(자라기만 하지 않게) */
    const cfg = readJson(ACT_CFG, { hideUrls: [] });
    const opens = cfg.paidOpenUrls && typeof cfg.paidOpenUrls === 'object' && !Array.isArray(cfg.paidOpenUrls) ? cfg.paidOpenUrls : {};
    const hitKeys = new Set(hit.map((it) => canonUrl(it.url)));
    for (const u of Object.keys(opens)) if (!byKey.has(canonUrl(u)) || hitKeys.has(canonUrl(u))) delete opens[u];
    if (payload.op === 'open') {
      const plain = hit.filter((it) => !it.paidGate);
      if (plain.length) fail(`유료 확인을 기다리는 글이 아닙니다(이미 학생 화면에 보이는 글): ${names(plain)}`);
      /* 리뷰 3차(M2) — 이미 열린 글은 다시 올리지 않는다: 로봇이 연 글도 올리기 → 올리기 취소를 거치면 숨겨졌다(「로봇이 연 글은 되돌리지 않는다」를 돌아가는 길) */
      const already = hit.filter((it) => it.paidOpen);
      if (already.length) fail(`이미 열린 글입니다(관리자가 올렸거나 로봇이 연 글 — 다시 올릴 것이 없습니다): ${names(already)}`);
      for (const it of hit) { it.paidOpen = `관리자 ${kstNow().slice(0, 10)}`; opens[it.url] = it.paidOpen; }
      detail = `유료 확인 없이 올림 ${hit.length}건(무료 값으로 학생 화면에) — ${hit.map((it) => String(it.title || '').slice(0, 24)).join(' / ')}`.slice(0, 400);
    } else {
      /* 올리기 취소 — 관리자가 올린 표식만 비운다(지우지 않고 빈 글자 — 병합 도구는 같은 칸이면 나중 쪽 값을 쓰고 한쪽에만 있는 칸은 살려, 지우면 되살아난다).
         로봇이 연 글(같은 글 · id 없는 글)은 되돌리지 않는다 — 되돌리면 보이던 글이 숨는다 */
      const robot = hit.filter((it) => it.paidOpen && !/^관리자/.test(String(it.paidOpen)));
      if (robot.length) fail(`로봇이 연 글은 되돌리지 않습니다(이미 보이던 글과 같은 글 · id 없는 글 — 되돌리면 보이던 글이 숨습니다): ${names(robot)}`);
      const notOpened = hit.filter((it) => !it.paidGate || !/^관리자/.test(String(it.paidOpen || '')));
      if (notOpened.length) fail(`관리자가 올린 글이 아닙니다: ${names(notOpened)}`);
      for (const it of hit) it.paidOpen = '';   // 설정 파일의 그 주소 줄은 위에서 뺐다
      detail = `올리기 취소 ${hit.length}건(다시 유료 확인을 기다린다) — ${hit.map((it) => String(it.title || '').slice(0, 24)).join(' / ')}`.slice(0, 400);
    }
    cfg.paidOpenUrls = opens;
    writeJson(ACTS, acts);
    writeJson(ACT_CFG, cfg);
    touched = true;
    break;
  }

  /* ── 대외활동·공모전 유료 관문 — 둘째 AI 가 넘긴 문제를 「확인했어요」로 내린다 (2026-11-25) ──
     payload = { items: [{ id, key }] } — key 는 관리자 화면이 본 줄(「final|갈래|문서」) 그대로.
     🔴 장학금의 기록(data/card-read-fixes.json — 앱이 받는 파일)에 섞지 않는다. 활동용 기록은 앱이 받지 않는 collector/ 아래에 따로 둔다(관리자 화면만 읽는다).
     목록에서 빠진 글의 기록은 이때 치운다(자라기만 하지 않게) */
  case 'activityReviewDone': {
    const items = Array.isArray(payload.items) ? payload.items : [];
    if (!items.length) fail('내릴 줄이 없습니다');
    if (items.length > LINK_FIX_MAX) fail(`한 번에 ${LINK_FIX_MAX}줄까지만 받습니다 (받은 것: ${items.length}줄)`);
    const acts = readJson(ACTS, null);
    if (!acts || !Array.isArray(acts.items)) fail(`${ACTS} 를 읽지 못했습니다`);
    const live = new Map(acts.items.filter((it) => it && it.id).map((it) => [it.id, it]));
    const doc = readJson(ACT_DONE, null) || { v: 1, items: {} };
    if (!doc.items || typeof doc.items !== 'object' || Array.isArray(doc.items)) doc.items = {};
    const said = [];
    for (const x of items) {
      /* key 는 화면이 본 그대로 — 빈칸을 줄이거나 자르면 화면의 줄과 안 맞아 「할 일」에서 영영 안 내려간다(cardLine 과 같은 규칙) */
      const id = String((x && x.id) || ''), key = String((x && x.key) || '').replace(/[\u0000-\u001f\u007f]/g, ' ');
      if (!live.has(id)) fail(`활동 목록에 그 글이 없습니다: ${id}`);
      if (!key.trim()) fail(`${id} — 어느 줄인지(key)가 없습니다`);
      if (key.length > 2000) fail(`${id} — 줄이 너무 깁니다(${key.length}자)`);
      const e = doc.items[id] || (doc.items[id] = { done: [] });
      e.done = Array.from(new Set([...(e.done || []), key]));
      e.by = actor; e.at = TODAY;
      said.push(`${String(live.get(id).title || '').slice(0, 24)} · ${key.slice(0, 40)}`);
    }
    for (const id of Object.keys(doc.items)) if (!live.has(id)) delete doc.items[id];
    doc.v = 1; doc.updatedAt = `${kstNow()} KST`;
    writeJson(ACT_DONE, doc);
    detail = `대외활동 유료 확인 — 확인함 ${said.length}줄 — ${said.join(' / ')}`.slice(0, 600);
    touched = true;
    break;
  }

  /* ── 대외활동·공모전 — 출처 추가 / 보관 / 되살리기 ─────────────────────── */
  case 'activitySource': {
    const op = String(payload.op || '');
    const src = readJson(ACT_SRC, null);
    if (!src || !Array.isArray(src.sources)) fail(`${ACT_SRC} 를 읽지 못했습니다`);
    src.parked = Array.isArray(src.parked) ? src.parked : [];
    /* 저장 전 확인 — 감사와 같은 규칙(verify/source-rules.cjs). 이 작업이 **새로 만든** 문제만 막는다(원래 있던 것은 감사가 따로 말한다) */
    const actRules = () => activitySourceProblems(src, { served: SERVED_SCHOOLS, aggregator: AGGREGATOR_RE }).map((x) => x.msg);
    const actBefore = new Set(actRules());
    if (op === 'add') {
      const s = payload.source || {};
      const url = String(s.boardUrl || '').trim();
      if (!/^https?:\/\//i.test(url)) fail(`게시판 주소는 http(s)로 시작해야 합니다: ${url}`);
      if (AGGREGATOR_RE.test(url)) fail('집계 사이트는 출처로 넣지 않습니다 — 주최의 제 게시판을 넣어 주세요');
      if ([...src.sources, ...src.parked].some((x) => canonUrl(x.boardUrl || '') === canonUrl(url))) fail('이미 있는 게시판 주소입니다');
      const school = String(s.school || '').trim();
      const host = String(s.host || '').trim();
      if (!school && !host) fail('학교 이름이나 주최(host) 가운데 하나는 있어야 합니다');
      if (school && !SERVED_SCHOOLS.includes(school)) fail(`서비스하지 않는 학교입니다(match-engine.js SERVED_SCHOOLS): ${school}`);
      const row = { school, campus: school ? (s.campus || '공통') : '', boardUrl: url,
        evidence: stampEvidence(String(s.evidence || '').trim()), note: String(s.note || '').trim() || '관리자 화면에서 등록' };
      if (!school) row.host = host;
      src.sources.push(row);
      detail = `출처 추가 · ${school || host} → ${url}`;
    } else if (op === 'park' || op === 'unpark') {
      const url = String(payload.boardUrl || '').trim();
      const from = op === 'park' ? src.sources : src.parked;
      const to = op === 'park' ? src.parked : src.sources;
      const i = from.findIndex((x) => canonUrl(x.boardUrl || '') === canonUrl(url));
      if (i < 0) fail(`그 주소의 출처가 없습니다: ${url}`);
      const [row] = from.splice(i, 1);
      row[op === 'park' ? 'parkedAt' : 'unparkedAt'] = `${kstNow()} KST`;
      to.push(row);
      detail = `출처 ${op === 'park' ? '보관' : '되살림'} · ${row.school || row.host} · ${url}`;
    } else {
      fail(`알 수 없는 출처 작업입니다: ${op}`);
    }
    const actNew = actRules().filter((m) => !actBefore.has(m));
    if (actNew.length) fail(`저장하면 데이터 관문에 걸립니다 — ${actNew[0]}`);
    writeJson(ACT_SRC, src);
    touched = true;
    break;
  }

  /* ── 교내 소식 — 갈래 바꾸기 (2026-09-30) ─────────────────────────────── */
  case 'newsKind': {
    const url = String(payload.url || '').trim();
    const kind = String(payload.kind || '').trim();   // '' 이면 갈래 없음
    if (!url) fail('대상 글의 주소가 없습니다');
    if (kind && !NEWS_KINDS.includes(kind)) fail(`갈래는 ${NEWS_KINDS.join('·')} 중 하나이거나 비워야 합니다: ${kind}`);
    let hit = null;
    for (const f of newsFiles()) {
      const it = f.doc.items.find((x) => canonUrl(x.url) === canonUrl(url));
      if (!it) continue;
      if ((it.kind || '') === kind) fail('이미 그 갈래입니다');
      const before = it.kind || '없음';
      if (kind) it.kind = kind; else delete it.kind;
      it.kindFrom = `관리자 ${kstNow().slice(0, 10)}`;
      writeJson(f.path, f.doc);
      hit = `${it.title.slice(0, 40)} · ${before} → ${kind || '없음'}`;
      break;
    }
    if (!hit) fail(`그 주소의 글이 소식 파일에 없습니다: ${url}`);
    detail = hit;
    touched = true;
    break;
  }

  /* ── 교내 소식 — 숨기기 / 되살리기 (지우지 않는다 · 로봇이 다시 발행해도 news-config.json 이 표식을 유지한다) ── */
  case 'newsHide':
  case 'newsUnhide': {
    const urls = (Array.isArray(payload.urls) ? payload.urls : [payload.url]).map((u) => String(u || '').trim()).filter(Boolean);
    if (!urls.length) fail('대상 글의 주소가 없습니다');
    /* 글 번호(postIds — urls 와 같은 순서)가 오면 그 글만 고른다 (리뷰 12차: 목록 표식 주소는 같은 제목의 다른 글과 같아, 주소로만 고르면 둘 다 숨었다) */
    const pids = Array.isArray(payload.postIds) ? payload.postIds.map((x) => String(x || '').trim()) : [];
    const hide = action === 'newsHide';
    const cfg = readJson(NEWS_CFG, { hideUrls: [] });
    cfg.hideUrls = Array.isArray(cfg.hideUrls) ? cfg.hideUrls : [];
    cfg.hidePosts = Array.isArray(cfg.hidePosts) ? cfg.hidePosts : [];
    const targets = urls.map((u, i) => ({ key: canonUrl(u), url: u, postId: pids[i] || '' }));
    const picks = (it) => targets.some((t) => t.key === canonUrl(it.url) && (!t.postId || String(it.postId || '') === t.postId));
    let n = 0;
    for (const f of newsFiles()) {
      let changed = 0;
      for (const it of f.doc.items) {
        if (!picks(it)) continue;
        if (hide) {
          it.hidden = true; it.hiddenBy = `관리자 ${kstNow().slice(0, 10)}`;
          if (it.postId) { if (!cfg.hidePosts.includes(newsPostKey(it))) cfg.hidePosts.push(newsPostKey(it)); }
          else if (!cfg.hideUrls.some((x) => canonUrl(x) === canonUrl(it.url))) cfg.hideUrls.push(it.url);
        } else {
          delete it.hidden; delete it.hiddenBy;
          if (it.postId) cfg.hidePosts = cfg.hidePosts.filter((k) => k !== newsPostKey(it));
        }
        changed += 1;
      }
      if (changed) { writeJson(f.path, f.doc); n += changed; }
    }
    /* 되살리기는 주소 표식도 걷는다 — 다만 그 주소로 아직 숨겨야 할 다른 글(같은 주소 · 번호 없음)이 남으면 둔다 */
    if (!hide) cfg.hideUrls = cfg.hideUrls.filter((x) => !targets.some((t) => t.key === canonUrl(x) && !t.postId));
    if (!n && hide) fail('그 주소의 글이 소식 파일에 없습니다');
    writeJson(NEWS_CFG, cfg);
    detail = `${hide ? '숨김' : '되살림'} ${n}건 (숨긴 주소 ${cfg.hideUrls.length}개 · 숨긴 글 번호 ${cfg.hidePosts.length}개)`;
    touched = true;
    break;
  }

  /* ── 교내 소식 — 사진 빼기 / 되살리기 (2026-10-03) ─────────────────────────────
     로봇이 고른 썸네일이 틀렸을 때(로고·엉뚱한 그림). news-config.json noThumb 에 글 열쇠(thumbKey)를 적으면 썸네일 로봇이 다시 붙이지 않고
     다음 실행에 안 쓰는 그림 파일을 지운다. 되살리기는 장부(collector/news-thumbs.json)의 그림을 바로 다시 붙인다. 글 번호로 고른다(같은 제목의 다른 글은 그대로). */
  case 'newsThumbOff':
  case 'newsThumbOn': {
    const url = String(payload.url || '').trim();
    if (!url) fail('대상 글의 주소가 없습니다');
    const pid = String(payload.postId || '').trim();
    const off = action === 'newsThumbOff';
    const cfg = readJson(NEWS_CFG, { hideUrls: [] });
    cfg.noThumb = Array.isArray(cfg.noThumb) ? cfg.noThumb : [];
    const ledger = readJson('collector/news-thumbs.json', { posts: {} });
    let n = 0;
    for (const f of newsFiles()) {
      let changed = 0;
      for (const it of f.doc.items) {
        if (canonUrl(it.url) !== canonUrl(url) || (pid && String(it.postId || '') !== pid)) continue;
        const k = thumbKey(it);
        if (off) {
          if (!cfg.noThumb.includes(k)) cfg.noThumb.push(k);
          delete it.thumb; it.thumbOffBy = `관리자 ${kstNow().slice(0, 10)}`;
        } else {
          const alias = it.postId && !/#n-/.test(String(it.url || '')) ? `url:${urlKey(it.url)}` : '';   // 글 번호가 붙기 전에 뺀 사진(주소 열쇠)도 같이 푼다 · optedOut 과 같은 규칙
          cfg.noThumb = cfg.noThumb.filter((x) => x !== k && x !== alias);
          delete it.thumbOffBy;
          const e = ledger.posts && ledger.posts[k];
          if (e && e.file && isThumbPath(e.file) && fs.existsSync(e.file)) it.thumb = e.file;
        }
        changed += 1;
      }
      if (changed) { writeJson(f.path, f.doc); n += changed; }
    }
    if (!n) fail('그 주소의 글이 소식 파일에 없습니다');
    writeJson(NEWS_CFG, cfg);
    detail = `사진 ${off ? '빼기' : '되살리기'} ${n}건 (사진 뺀 글 ${cfg.noThumb.length}개)`;
    touched = true;
    break;
  }

  /* ── 교내 소식 — 출처 추가 / 보관 / 되살리기 ─────────────────────────────
     학교 게시판만이다(전국 글 없음). 학교는 서비스 학교여야 하고, 주소마다 근거(evidence)를 적는다. */
  case 'newsSource': {
    const op = String(payload.op || '');
    const src = readJson(NEWS_SRC, null);
    if (!src || !Array.isArray(src.sources)) fail(`${NEWS_SRC} 를 읽지 못했습니다`);
    src.parked = Array.isArray(src.parked) ? src.parked : [];
    /* 저장 전 확인 — 감사와 같은 규칙(verify/source-rules.cjs) · 이 작업이 새로 만든 문제만 막는다 */
    const newsRules = () => newsSourceProblems(src, { schools: (readJson(SCHOOLS, { schools: [] }).schools || []).map((x) => x.school) }).map((x) => x.msg);
    const newsBefore = new Set(newsRules());
    if (op === 'add') {
      const s = payload.source || {};
      const url = String(s.boardUrl || '').trim();
      const school = String(s.school || '').trim();
      if (!/^https?:\/\//i.test(url)) fail(`게시판 주소는 http(s)로 시작해야 합니다: ${url}`);
      if (!school) fail('학교 이름이 있어야 합니다 (교내 소식은 학교 게시판만 읽습니다)');
      if (!SERVED_SCHOOLS.includes(school)) fail(`서비스하지 않는 학교입니다(match-engine.js SERVED_SCHOOLS): ${school}`);
      if ([...src.sources, ...src.parked].some((x) => canonUrl(x.boardUrl || '') === canonUrl(url))) fail('이미 있는 게시판 주소입니다');
      /* 근거는 짧아도 **언제 누가**는 남는다 — 관문이 10자 이상을 요구한다(짧은 메모만 적으면 저장 뒤 관문이 깨진다 · 리뷰 2026-10-01) */
      const evidence = stampEvidence(String(s.evidence || '').trim());
      /* 학교 하나에 줄 하나 — 이미 게시판이 있는 학교는 거절한다(둘이면 리포트·건강 장부에서 이름이 겹쳐 한쪽 실패가 묻힌다). 바꾸려면 먼저 보관. */
      if (src.sources.some((x) => x.school === school && x.boardUrl)) fail(`${school} 은 이미 게시판이 있습니다 — 바꾸려면 그 줄을 먼저 보관하세요`);
      const row = src.sources.find((x) => x.school === school && !x.boardUrl);
      if (row) { row.boardUrl = url; row.evidence = evidence; delete row.probe; row.note = `${row.note ? row.note + ' · ' : ''}관리자가 주소를 적음 (${kstNow().slice(0, 10)})`; }
      else src.sources.push({ school, campus: s.campus || '', home: '', boardUrl: url, candidates: [], evidence, note: '관리자 화면에서 등록' });
      detail = `출처 추가 · ${school} → ${url}`;
    } else if (op === 'park' || op === 'unpark') {
      const url = String(payload.boardUrl || '').trim();
      const from = op === 'park' ? src.sources : src.parked;
      const to = op === 'park' ? src.parked : src.sources;
      const i = from.findIndex((x) => canonUrl(x.boardUrl || '') === canonUrl(url));
      if (i < 0) fail(`그 주소의 출처가 없습니다: ${url}`);
      /* 되살릴 때도 '학교 하나에 게시판 하나' — add 와 같은 거절(2026-10-04 · park → add → unpark 로 한 학교에 둘이 되면
         감사는 몰랐고 다음 소식 로봇의 데이터 관문이 깨졌다) */
      if (op === 'unpark' && from[i].boardUrl && src.sources.some((x) => x.school === from[i].school && x.boardUrl)) {
        fail(`${from[i].school} 은 이미 게시판이 있습니다 — 되살리려면 지금 줄을 먼저 보관하세요`);
      }
      const [row] = from.splice(i, 1);
      row[op === 'park' ? 'parkedAt' : 'unparkedAt'] = `${kstNow()} KST`;
      to.push(row);
      detail = `출처 ${op === 'park' ? '보관' : '되살림'} · ${row.school} · ${url}`;
    } else {
      fail(`알 수 없는 출처 작업입니다: ${op}`);
    }
    const newsNew = newsRules().filter((m) => !newsBefore.has(m));
    if (newsNew.length) fail(`저장하면 데이터 관문에 걸립니다 — ${newsNew[0]}`);
    writeJson(NEWS_SRC, src);
    touched = true;
    break;
  }

  /* ── 원문 바로잡기 — 관리자가 원문 공고 주소를 넣는다 (2026-10-04) ─────────────────────
     payload = { fixes: [{ ds, id?(정식 등록·층2) | code?(층2), from(화면이 본 지금 주소), url, title?, note? }], force? }
     🔴 누가(by)는 요청 본문이 아니라 워크플로의 ACTOR 에서 · 회차(round)는 층2만, 요청이 아니라 **지금 데이터의 마감(due)**에서.
     🔴 화면이 본 주소(from)와 지금 데이터의 주소가 다르면 멈춘다 — 그 사이 로봇이 주소를 바꿨으면 사람이 본 판이 아니다
        (기기 사이 덮어쓰기와 같은 규칙 · docs/designs/sync-overwrite.md). force 는 정식 등록·층2 에만 뜻이 있다. */
  case 'linkFix': {
    const fixes = Array.isArray(payload.fixes) ? payload.fixes : [];
    if (!fixes.length) fail('넣을 원문 주소가 없습니다');
    if (fixes.length > LINK_FIX_MAX) fail(`한 번에 ${LINK_FIX_MAX}건까지만 받습니다 (받은 것: ${fixes.length}건)`);
    const doc = readJson(LINK_FIXES, null) || { v: 1, fix: {} };
    if (!doc.fix || typeof doc.fix !== 'object' || Array.isArray(doc.fix)) doc.fix = {};
    const cache = {};
    const done = [];
    for (const fx of fixes) {
      const ds = String((fx && fx.ds) || '');
      if (!FIX_DATASETS.includes(ds)) fail(`모르는 묶음입니다: ${ds} (받는 것: ${FIX_DATASETS.join('·')})`);
      const items = cache[ds] || (cache[ds] = linkFixItems(ds));
      if (!items) fail(`${ds} 데이터를 읽지 못했습니다`);
      const from = SL.decodeUrlEntities(fx.from || '');
      let it = null;
      if (ds === 'registered') {
        it = items.find((x) => x.id === fx.id);
        if (!it) fail(`정식 등록에 그 공고가 없습니다: ${fx.id}`);
      } else if (ds === 'kosaf') {
        const code = String(fx.code || String(fx.id || '').replace(/^kosaf-/, ''));
        it = items.find((x) => String(x.code) === code);
        if (!it) fail(`층2 재단 목록에 그 공고가 없습니다: ${code}`);
      } else {
        if (!from) fail('바로잡을 글의 지금 주소(from)가 없습니다');
        it = items.find((x) => SL.decodeUrlEntities(linkRawOf(ds, x)) === from);
        if (!it) fail(`지금 데이터에서 그 글을 찾지 못했습니다(${from}) — 그 사이 로봇이 주소를 바꿨거나 글이 내려갔습니다. 화면을 새로 고쳐 다시 넣어 주세요`);
      }
      const current = SL.decodeUrlEntities(linkRawOf(ds, it));
      if (current !== from && !payload.force) fail(`그 사이 로봇이 주소를 바꿨습니다: 현재 ${current || '(주소 없음)'} — 화면을 새로 고쳐 다시 확인해 주세요`);
      const name = it.name || it.title || it.id || it.code || '';
      /* 한국장학재단이 직접 주는 사업만 재단의 사업 안내 쪽을 받는다(collector/link-fix.mjs kosafOwn) — 주는 곳은 데이터의 org 로 본다(요청이 준 값을 믿지 않는다) */
      const kosafOwn = ds === 'kosaf' && isKosafOwnOrg(it.org);
      const chk = checkFixUrl(fx.url, { from: current, L: SL, downloadRe: ENTRY_RULES.DOWNLOAD_URL, kosafOwn });
      if (chk.errors.length) fail(`${String(name).slice(0, 40)} — ${chk.errors.join(' · ')}`);
      const key = fixKeyFor(ds, it, SL);
      if (!key) fail(`${String(name).slice(0, 40)} — 장부 열쇠를 만들지 못했습니다`);
      /* 주소 열쇠(u:)는 그 주소를 쓰는 **모든 글**에 걸린다 — 같은 주소(기관 첫 화면·같은 제목 표식)를 쓰는 다른 글이 있으면
         한 글의 원문으로 바꿀 수 없다(그 글들이 남의 공고를 「원문」으로 연다 · 리뷰 2026-10-04) */
      if (key.startsWith('u:')) {
        const same = [];
        for (const d2 of ['notices', 'news', 'external', 'activities']) {
          const xs = cache[d2] || (cache[d2] = linkFixItems(d2));
          for (const x of xs || []) if (x !== it && fixKeyFor(d2, x, SL) === key && String(x.title || '') !== String(it.title || '')) same.push(x.title || x.url);
        }
        if (same.length) fail(`${String(name).slice(0, 40)} — 같은 주소를 쓰는 다른 글이 ${same.length}건 있습니다(${String(same[0]).slice(0, 30)} …) — 한 글의 원문으로 바꿀 수 없습니다`);
      }
      const entry = { url: chk.url, by: actor, at: TODAY };
      if (ds === 'kosaf') {
        /* 층2 재단 코드는 해마다 그대로다 — 이번 회차(마감)에만 묶는다. 마감을 모르면 묶을 수 없어 받지 않는다(지난 회차 공고를 올해 것으로 보이면 가짜 공지 · 원칙 6) */
        if (!it.due) fail(`${String(name).slice(0, 40)} — 마감일이 없는 재단 공고는 회차를 묶을 수 없어 받지 않습니다(마감이 실린 뒤 넣어 주세요)`);
        entry.round = String(it.due);
      }
      const title = cleanText(fx.title);
      const note = cleanText(fx.note);
      if (title) entry.title = title;
      if (note) entry.note = note;
      const was = doc.fix[key];
      doc.fix[key] = entry;
      /* 넣은 것이 앱에서 실제로 쓰이는가 — 같은 규칙(source-link.js)으로 한 번 재 본다. 안 쓰이면 넣는 뜻이 없다 */
      SL.setLinkChecks(null); SL.setLinkFixes(doc);
      const got = SL.linkFixFor(linkItemOf(ds, it));
      SL.setLinkFixes(null);
      if (!got || got.src !== 'admin' || got.url !== chk.url) fail(`${String(name).slice(0, 40)} — 넣은 주소를 앱이 쓰지 않습니다(열쇠 ${key})`);
      done.push(`${was ? '고침' : '넣음'} ${String(name).slice(0, 30)} → ${chk.url}${chk.warns.length ? ` (확인: ${chk.warns.length})` : ''}`);
    }
    doc.v = doc.v || 1;
    doc.updatedAt = `${kstNow()} KST`;
    writeJson(LINK_FIXES, doc);
    detail = `원문 주소 ${done.length}건 — ${done.join(' · ')}`.slice(0, 600);
    touched = true;
    break;
  }

  /* ── 양식 빈칸 지정 (2026-11-18 · 인계 1 f) — 로봇이 못 찾은·잘못 찾은 칸을 사람이 더하고 뺀다.
     장부 data/<forms-pdf|form-pages>/<id>/fields-fix.json(로봇이 칸을 다시 만들 때마다 얹는다) + 지금 fields.json 에도 바로 얹는다(다음 로봇 실행을 기다리지 않게).
     payload { id, file, base?: 'forms-pdf'|'form-pages', add?: [{ page, x, y, w, h, label, key? }], remove?: ['p1-3'] } — 좌표는 PDF 포인트(fields.json 과 같다) ── */
  case 'fieldFix': {
    const base = payload.base === 'form-pages' ? 'form-pages' : 'forms-pdf';
    const id = String(payload.id || '');
    const rel = String(payload.file || '').split('/').pop();
    if (!/^[\w.-]+$/.test(id) || !rel) fail('공고 id 와 파일 이름이 필요합니다');
    const dirAbs = path.join(ROOT, 'data', base, id);
    const fjPath = path.join(dirAbs, 'fields.json');
    const fj = readJson(fjPath, null);
    if (!fj || !fj.files || !fj.files[rel]) fail(`그 양식의 빈칸 장부가 없습니다: data/${base}/${id}/fields.json · ${rel} (로봇이 쪽 그림을 먼저 만들어야 합니다)`);
    const add = Array.isArray(payload.add) ? payload.add : []; const remove = Array.isArray(payload.remove) ? payload.remove.map(String) : [];
    if (!add.length && !remove.length) fail('더하거나 뺄 칸이 없습니다');
    if (add.length > 60) fail('한 번에 60칸까지만 받습니다');
    process.env.FORM_FIELDS_AS_LIB = '1';
    const FF = await import('../collector/form-fields.mjs');
    const F = fj.files[rel];
    const fixPath = path.join(dirAbs, 'fields-fix.json');
    const fixDoc = readJson(fixPath, null) || { files: {} };
    const prev = fixDoc.files[rel] || { add: [], remove: [] };
    /* 뺄 칸은 지금 화면의 칸 번호로 받아 **자리(쪽+상자)** 로 바꿔 적는다 — 번호는 로봇이 다시 그리면 다른 칸을 가리킨다(리뷰 2026-11-18) */
    const box = (f) => ({ page: Number(f.page), x: Number(f.x), y: Number(f.y), w: Number(f.w), h: Number(f.h) });
    const removeBoxes = remove.map((rid) => { const f = (F.fields || []).find((x) => String(x.id) === rid); if (!f) fail(`그 칸이 없습니다: ${rid} (화면을 새로 고쳐 다시 골라 주세요)`); return box(f); });
    let prevAdd = (prev.add || []).filter((a) => !removeBoxes.some((g) => FF.sameBox(g, a)));   // 사람이 더했던 칸을 빼면 더하기 목록에서도 지운다
    const newAdd = add.map((a) => ({ ...box(a), label: cleanText(a.label).slice(0, 20), key: a.key || null })).filter((a) => !prevAdd.some((p) => FF.sameBox(p, a)));
    const robotGone = removeBoxes.filter((g) => !(prev.add || []).some((a) => FF.sameBox(g, a)));
    const next = { add: [...prevAdd, ...newAdd], remove: [...(prev.remove || []).filter((r) => r && typeof r === 'object' && !newAdd.some((a) => FF.sameBox(r, a))), ...robotGone], by: actor, at: TODAY };
    const robotFields = (F.fields || []).filter((f) => f.by !== 'admin');
    const applied = FF.applyFieldFix(robotFields, next, F.pages);
    const addedOk = applied.filter((f) => f.by === 'admin').length;
    if (add.length && addedOk < next.add.length) fail(`쪽 밖이거나 크기가 없는 칸이 있습니다(받은 ${next.add.length}칸 중 ${addedOk}칸만 쪽 안) — 좌표를 확인해 주세요`);
    fixDoc.files[rel] = next;
    F.fields = applied;
    writeJson(fixPath, fixDoc); writeJson(fjPath, fj);
    detail = `양식 빈칸 ${id} · ${rel} — 더함 ${add.length} · 뺌 ${remove.length} (지금 ${applied.length}칸)`;
    touched = true;
    break;
  }

  /* ── 원문 바로잡기 지우기 — 장부에서 열쇠를 뺀다(학생 링크는 데이터 주소로 돌아간다) ── */
  /* ── 유료 확인에서 잡힌 줄 — 살리기(keep) · 고쳐서 싣기(edit) · 버리기(drop) (2026-11-20) ─────────────
     payload = { lines: [{ id, field, key, op, text? }] } — key 는 관리자 화면이 본 줄(card-read-review.json 의 「칸|문장」).
     살리기·고쳐서 싣기는 그 칸에 줄을 더하고(유료 결과가 있는 공고만 — 학생 화면에 실린 카드에 얹는다), 셋 다 그 줄을 「할 일」에서 내린다 */
  case 'cardLine': {
    const lines = Array.isArray(payload.lines) ? payload.lines : [];
    if (!lines.length) fail('정할 줄이 없습니다');
    if (lines.length > LINK_FIX_MAX) fail(`한 번에 ${LINK_FIX_MAX}줄까지만 받습니다 (받은 것: ${lines.length}줄)`);
    const cr = readJson('data/card-read.json', null);
    const doc = readJson(CARD_FIXES, null) || { v: 1, items: {} };
    if (!doc.items || typeof doc.items !== 'object' || Array.isArray(doc.items)) doc.items = {};
    const done = [];
    for (const ln of lines) {
      /* 🔴 key 는 화면이 본 「칸|문장」 그대로 — cleanText 처럼 빈칸을 줄이거나 자르면 화면의 줄과 안 맞아 「할 일」에서 영영 안 내려간다(리뷰) */
      const id = String((ln && ln.id) || ''), field = String((ln && ln.field) || ''), key = String((ln && ln.key) || '').replace(/[\u0000-\u001f\u007f]/g, ' '), op = String((ln && ln.op) || '');
      if (key.length > 2000) fail(`${id} — 줄이 너무 깁니다(${key.length}자)`);
      const it = reg.items.find((x) => x.id === id);
      if (!it) fail(`정식 등록에 그 공고가 없습니다: ${id}`);
      if (!key) fail(`${id} — 어느 줄인지(key)가 없습니다`);
      if (!['keep', 'edit', 'drop'].includes(op)) fail(`${id} — 모르는 처리입니다: ${op} (keep·edit·drop)`);
      const e = doc.items[id] || (doc.items[id] = { add: {}, done: [] });
      if (op !== 'drop') {
        if (!CARD_FIX_FIELDS.includes(field)) fail(`${id} — 이 칸(${field})은 여기서 싣지 않습니다 — 마감·주는 곳은 공고 고치기(edit)로`);
        if (!(cr && cr.items && cr.items[id])) fail(`${id} — 유료 결과가 아직 없는 공고라 줄을 얹을 카드가 없습니다`);
        if (!Array.isArray(cr.items[id][field])) fail(`${id} — 이 칸은 지금 무료 길 값(원문 줄 전체)이 보이고 있어 한 줄만 얹을 수 없습니다 — 공고 고치기(edit)에서 칸을 고쳐 주세요`);
        const rawText = String(ln.text || '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim();
        if (!rawText) fail(`${id} — 실을 문장이 비었습니다`);
        if (rawText.length > 300) fail(`${id} — 실을 문장이 300자를 넘습니다(${rawText.length}자) — 줄여서 다시 보내 주세요(자르지 않습니다)`);
        e.add[field] = Array.from(new Set([...(e.add[field] || []), rawText]));
        e.hash = cr.items[id].hash;   // 이 유료 읽기에 얹은 줄 — 다시 읽으면(해시가 바뀌면) 앱이 얹지 않는다(match-engine mergeCardFixes)
      }
      e.done = Array.from(new Set([...(e.done || []), key]));
      e.by = actor; e.at = TODAY;
      done.push(`${{ keep: '살림', edit: '고쳐 실음', drop: '버림' }[op]} ${String(it.name).slice(0, 24)} · ${key.slice(0, 40)}`);
    }
    doc.v = 1; doc.updatedAt = `${kstNow()} KST`;
    writeJson(CARD_FIXES, doc);
    detail = `유료 확인 잡힌 줄 ${done.length}줄 — ${done.join(' / ')}`.slice(0, 600);
    touched = true;
    break;
  }

  case 'linkUnfix': {
    const keys = (Array.isArray(payload.keys) ? payload.keys : []).map((k) => String(k || '')).filter((k) => /^(id|u):\S/.test(k));
    if (!keys.length) fail('지울 열쇠가 없습니다 (id:… 또는 u:…)');
    const doc = readJson(LINK_FIXES, null);
    if (!doc || !doc.fix || typeof doc.fix !== 'object') fail(`${LINK_FIXES} 를 읽지 못했습니다`);
    const gone = keys.filter((k) => Object.prototype.hasOwnProperty.call(doc.fix, k));
    if (!gone.length) fail('장부에 그 열쇠가 없습니다 — 이미 지워졌을 수 있습니다');
    gone.forEach((k) => { delete doc.fix[k]; });
    doc.updatedAt = `${kstNow()} KST`;
    writeJson(LINK_FIXES, doc);
    detail = `원문 주소 지움 ${gone.length}건 — ${gone.join(' · ')}`.slice(0, 600);
    touched = true;
    break;
  }

  default:
    fail(`알 수 없는 작업입니다: ${action}`);
}

if (!touched) fail('아무것도 바뀌지 않았습니다');

/* 공고 목록을 건드린 작업만 저장 (설정·게시판은 위에서 이미 저장했다).
   ⚠️ **새 동작을 추가하면 이 목록에도 반드시 넣을 것.** 빠뜨리면 화면에는 "✅ 성공"이
   뜨는데 파일은 그대로다 — 2026-08-09에 `register`가 실제로 이 상태였고, 로컬 시험에서
   "등록했다고 하는데 목록에 없다"로 잡혔다. 이슈 #79('로봇이 고친 파일은 전부 git add')와 같은 유형이다.
   ⚠️ `unblock`(차단 풀기)은 **일부러 여기 없다** — 공고 목록을 건드리지 않고 설정 파일만 고치며,
      그 저장은 위 case 안에서 이미 끝났다. */
const WRITES_REG = ['confirm', 'revert', 'remove', 'edit', 'merge', 'register', 'unlinkForm'];
if (WRITES_REG.includes(action)) {
  reg.updatedAt = kstNow().slice(0, 10);
  writeJson(REG, reg);
}

/* 변경 이력 — 개발자가 둘이라 '누가 언제 무엇을'이 남아야 서로 덮어쓰지 않는다 */
const log = readJson(LOG, { items: [] });
log.items = log.items || [];
log.items.push({ at: `${kstNow()} KST`, by: actor, action, detail });
if (log.items.length > 500) log.items = log.items.slice(-500);
writeJson(LOG, log);

console.log(`✅ ${action} — ${detail}`);
console.log(`   요청자: ${actor}`);
