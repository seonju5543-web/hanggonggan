/* 데이터 소급 감사 — 엔진·정책이 업데이트될 때마다 실행해서
   '새 데이터'뿐 아니라 '기존 데이터'도 현재 기준을 충족하는지 전수 점검한다.
   (2026-07-05 도입: 페이스리프트가 신규 항목에만 적용되고 기존 항목이
    미흡하게 남는 문제의 재발 방지 장치)

   기준:
   ① 정식 등록 항목 필수 필드 (id·name·type·provider·amount·summary·eligibility·documents·sourceUrl)
   ② 신청서류(양식) 첨부가 있는 항목은 formId 연결 또는 noForm 사유 명시
   ③ formId는 data/forms.json에 실제 존재
   ④ forms.json 스키마 유효성 (섹션·필드·타입)
   ⑤ 마감일 형식(YYYY-MM-DD 또는 null)
   실행: node verify/audit-data.js  (오류 시 exit 1 — 경고는 목록만) */
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..');

const reg = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/registered.json'), 'utf8'));
const forms = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/forms.json'), 'utf8'));
const { checkEntry, isDuplicatePair } = require('./entry-rules.cjs');
const { noticeKind: reqNoticeKind } = require('../match-engine.js');
const { formBudgetReport, FORM_LIMITS } = require('../form-plan.js');
/* 🔴 새 필드 타입을 여기 안 넣으면 감사가 exit 1로 죽고, 그날 수집 로봇 결과가
   하나도 저장되지 않는다(워크플로가 감사 실패 시 되돌리기를 한다) */
const FIELD_TYPES = ['text', 'textarea', 'checks', 'checks+text', 'schedule', 'choice', 'group', 'static'];

const errors = [];
const warns = [];

/* ① ② ③ ⑤ — 정식 등록 항목 */
const seenIds = new Set();
for (const it of reg.items) {
  const where = `registered:${it.id || '(id 없음)'}`;
  if (seenIds.has(it.id)) errors.push(`${where} — id 중복`);
  seenIds.add(it.id);
  /* 항목별 규칙은 verify/entry-rules.cjs 한 곳에만 있다 — 수집 로봇도 같은 규칙으로
     등록 '전'에 거르므로, 새 규칙을 거기 추가하면 양쪽에 동시에 적용된다 */
  /* 🔴 `noticeKind` 를 같이 넘긴다 (2026-09-20) — 규칙은 entry-rules 한 곳에 있지만, 그 파일은
     관리자 화면이 브라우저로도 읽어서 스스로 match-engine 을 부를 수 없다. 안 넘기면
     '학교가 스스로 운영하는 장학 제도가 교외로 남아 있다' 검사가 조용히 꺼진다. */
  for (const p of checkEntry(it, { formIds: new Set(Object.keys(forms.templates)), noticeKind: reqNoticeKind })) {
    (p.level === 'error' ? errors : warns).push(`${where} — ${p.msg}`);
  }
  // 신청서 첨부가 있는데 양식도 사유도 없는 경우는 따로 더 구체적으로 알린다
  const formAtt = (it.attachments || []).filter((a) =>
    /신청서|양식|지원서|서류/.test(a.name) && /\.(hwp|hwpx|doc|docx|zip)/i.test(a.name));
  if (formAtt.length && !it.formId && !it.noForm) {
    warns.push(`${where} — 신청서류 첨부(${formAtt[0].name.slice(0, 30)}…)가 있는데 양식 미등록`);
  }
}

/* 같은 공고 이중 등록 (2026-07-30 추가: 시립대 빅데이터 장학금이 수동·자동으로 두 번 등록돼 있었다) */
for (let a = 0; a < reg.items.length; a++) {
  for (let b = a + 1; b < reg.items.length; b++) {
    if (isDuplicatePair(reg.items[a], reg.items[b])) {
      warns.push(`registered — 같은 공고 이중 등록 의심: ${reg.items[a].id}('${reg.items[a].name.slice(0, 26)}') ↔ ${reg.items[b].id}('${reg.items[b].name.slice(0, 26)}')`);
    }
  }
}

/* ④ — 양식 스키마 */
for (const [key, tpl] of Object.entries(forms.templates)) {
  const where = `forms:${key}`;
  // pledge(서약문)는 필수가 아니다 — 원본에 서약 문구가 아예 없는 양식이 있다.
  // (2026-08-02: 사랑나눔 자기소개서. 서약은 별개 문서인 개인정보 동의서에 들어 있어,
  //  없는 것을 지어내면 원문 그대로 원칙에 어긋난다. forms.js는 없으면 그 줄을 안 그린다.)
  for (const f of ['title', 'docName', 'org', 'sections']) {
    if (tpl[f] == null) errors.push(`${where} — 필수 필드 누락: ${f}`);
  }
  const ids = new Set();
  const secSigs = new Set();
  for (const sec of tpl.sections || []) {
    for (const f of sec.fields || []) {
      if (!f.id || !f.label || !f.type) { errors.push(`${where} — 필드에 id/label/type 누락`); continue; }
      if (ids.has(f.id)) errors.push(`${where} — 필드 id 중복: ${f.id}`);
      ids.add(f.id);
      if (!FIELD_TYPES.includes(f.type)) errors.push(`${where}.${f.id} — 알 수 없는 type: ${f.type}`);
      if (/checks|choice/.test(f.type) && (!Array.isArray(f.options) || !f.options.length)) {
        errors.push(`${where}.${f.id} — ${f.type} 타입인데 options 없음`);
      }
      /* group은 원본 표의 칸들을 한 질문 카드로 묶은 것 — sub가 비면 문서에 그 칸들이 통째로 빠진다 */
      if (f.type === 'group' && (!Array.isArray(f.sub) || f.sub.length < 2)) {
        errors.push(`${where}.${f.id} — group 타입인데 sub가 2개 미만`);
      }
      if (!f.q) warns.push(`${where}.${f.id} — 질문 문구(q) 없음`);
    }
    /* 로봇이 같은 첨부를 두 번 담으면 같은 섹션이 통째로 되풀이된다
       (실측: 동산장학회 45개×2 = 90개, 가송재단 7개×3). 질문 설계기가 화면에서는
       접어 주지만, 원인은 데이터라 여기서 눈에 보이게 해 둔다 */
    const sig = (sec.fields || []).map((f) => (f.label || '').replace(/[\s　]/g, '')).join('|');
    if (sig) { if (secSigs.has(sig)) warns.push(`${where} — 같은 항목의 섹션이 되풀이됨(로봇이 같은 첨부를 두 번 담았을 수 있음)`); secSigs.add(sig); }
  }

  /* ⑥ 질문 개수 상한 (2026-08-17 개발자 지시: 클릭 15 · 직접입력 10 · 전체 20)
     ⚠️ 넘는다고 앱이 질문을 감추지는 않는다 — 전부 보여 주고 여기서 에스컬레이션한다.
     숨기면 학생이 못 채운 칸이 있는 문서를 제출하게 된다.
     세는 기준은 화면(forms.js)과 같은 form-plan.js를 쓴다 — 베끼면 숫자가 갈라진다.
     프로필이 다 채워졌을 때(=최선의 경우)를 센다: '최적화하면 몇 개인가'가 개발자가 볼 숫자다 */
  try {
    const b = formBudgetReport(tpl);
    if (b.over.length) warns.push(`${where} — 질문 상한 초과: ${b.over.join(' · ')} (직접입력 ${b.counts.input}·클릭 ${b.counts.click}·전체 ${b.counts.total}) — 병합하거나 원본과 대조해 정리가 필요합니다`);
  } catch (e) {
    errors.push(`${where} — 질문 개수를 세지 못했습니다: ${e.message}`);
  }
}

/* ⑦ 자기소개서 칸 종류 (2026-10-04 · 로봇·도구 점검) — 세션이 옮긴 양식의 서술형 칸 이름을 essay-ask.js 가 모르면
   주간 작성 규칙 학습 로봇의 검사가 닷새 뒤에 멈췄다(09-24 추가 → 09-29 멈춤 → 10-01 수리). 양식을 고친 그날 여기서 보이게 한다.
   규칙은 verify/essay-unknown-fields.cjs 한 곳(주간 검사 verify-essay-ask.mjs 도 같은 함수).
   🔴 경고다(오류 아님) — 오류로 두면 그날 자동 등록분이 되돌려진다. 학생 화면은 그 칸에도 일반 질문을 내 깨지지 않는다. */
try {
  const { unknownStoryFields } = require('./essay-unknown-fields.cjs');
  for (const u of unknownStoryFields(forms.templates)) {
    warns.push(`forms:${u.form}.${u.id} — 자기소개서 칸 '${u.label.slice(0, 40)}' 의 종류를 모릅니다 · essay-ask.js 의 ESSAY_KINDS 에 이 이름을 더하세요(그대로 두면 학생에게 일반 질문만 나가고, 매주 도는 작성 규칙 학습 로봇이 이 칸 때문에 멈춥니다)`);
  }
} catch (e) {
  warns.push(`자기소개서 칸 종류를 확인하지 못했습니다: ${e.message.slice(0, 80)}`);
}

/* 피드·양식 큐 감사 (2026-07-30 추가) — 로봇이 매일 바꾸는 데이터도 같이 본다.
   그동안 감사는 정식 등록만 봤고, 피드 중복(시립대 40건 중 실제 13건)과
   양식 원본 유실은 사람이 눈으로 볼 때까지 아무도 몰랐다. */
const { urlKey, titleKey } = require('../collector/url-key.cjs');
try {
  const notices = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/notices.json'), 'utf8'));
  const byUrl = new Map(); const byTitle = new Map(); let dup = 0;
  for (const n of notices.items || []) {
    const uk = `u:${urlKey(n.url)}`; const tk = titleKey(n) ? `t:${titleKey(n)}` : null;
    if (byUrl.has(uk) || (tk && byTitle.has(tk))) {
      dup++;
      if (dup <= 3) warns.push(`notices — 같은 공고가 두 번 들어 있음: '${(n.title || '').slice(0, 40)}'`);
    }
    byUrl.set(uk, 1); if (tk) byTitle.set(tk, 1);
  }
  if (dup) errors.push(`notices — 실시간 공고에 중복 ${dup}건 (수집기 중복 제거가 동작하지 않았습니다)`);
  // 첨부 내려받기 주소가 공고 주소로 들어온 것 (앱에서 '원문 보기'가 파일 다운로드가 된다)
  const badUrl = (notices.items || []).filter((n) => /mode=download|attachNo=|fileDown/i.test(n.url || ''));
  if (badUrl.length) warns.push(`notices — 첨부 내려받기 주소가 공고로 들어온 것 ${badUrl.length}건 (예: '${badUrl[0].title.slice(0, 30)}')`);
} catch { /* 피드 파일이 없으면 건너뜀 */ }

/* 대외활동·공모전 피드 감사 (2026-09-25) — 장학 피드와 같은 규칙(중복·첨부 주소)에
   이 파일만의 약속 둘을 더 본다: kind 는 activity-kind.mjs 의 두 값뿐 · 학교가 적힌 글은
   서비스 학교뿐(학교가 빈 글은 전국 — host 가 있어야 한다). 어기면 로봇이 저장 전에 되돌린다. */
try {
  const acts = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/activities.json'), 'utf8'));
  const served = require('../match-engine.js').SERVED_SCHOOLS || [];
  const byUrl = new Map(); let dup = 0; let badKind = 0; let badSchool = 0; let noHost = 0;
  for (const n of acts.items || []) {
    const uk = `u:${urlKey(n.url)}`;
    if (byUrl.has(uk)) dup++;
    byUrl.set(uk, 1);
    if (n.kind !== '공모전' && n.kind !== '대외활동') badKind++;
    if (n.school && served.indexOf(n.school) < 0) badSchool++;
    if (!n.school && !n.host) noHost++;
    if (n.deadline && !/^\d{4}-\d{2}-\d{2}$/.test(n.deadline)) errors.push(`activities — 마감일 형식이 아닙니다(YYYY-MM-DD): '${n.deadline}' (${(n.title || '').slice(0, 30)})`);
    if (n.excerpts && !(Array.isArray(n.excerpts) && n.excerpts.every((x) => x && x.label && x.text))) errors.push(`activities — 발췌 모양이 {label,text}[] 이 아닙니다 (${(n.title || '').slice(0, 30)})`);
  }
  if (dup) errors.push(`activities — 대외활동·공모전에 중복 ${dup}건 (수집기 중복 제거가 동작하지 않았습니다)`);
  if (badKind) errors.push(`activities — kind 가 '공모전'·'대외활동' 이 아닌 글 ${badKind}건 (판정은 collector/activity-kind.mjs 한 곳)`);
  if (badSchool) errors.push(`activities — 서비스하지 않는 학교의 글 ${badSchool}건 (서비스 학교는 match-engine.js SERVED_SCHOOLS — CLAUDE.md 「수집망 44개교 복원」)`);
  if (noHost) warns.push(`activities — 학교도 주최(host)도 없는 전국 글 ${noHost}건 (activity-sources.json 의 host 를 적어 주세요)`);
  /* 유료 관문의 숨김 표시 꼴(2026-11-25) — 경고만(오류면 수집 로봇의 저장이 되돌려진다) */
  warns.push(...require('./act-gate-audit.cjs').actGateWarnings(acts.items || []));
  const badUrl = (acts.items || []).filter((n) => /mode=download|attachNo=|fileDown/i.test(n.url || ''));
  if (badUrl.length) warns.push(`activities — 첨부 내려받기 주소가 글로 들어온 것 ${badUrl.length}건`);
} catch { /* 파일이 없으면 건너뜀 */ }

/* 활동 포스터 사본 감사 (2026-12-02 · 홈 포스터 띠) — 제 try 를 쓴다(소식 감사 안에 두면 여기서 난 오류가 소식 오류로 적히고 소식 검사가 건너뛰어진다 · 리뷰 12-02) */
try {
  /* 활동 포스터 사본 (2026-12-02 · 홈 포스터 띠) — 색인의 그림은 로봇이 만든 해시 이름만(match-engine ACT_POSTER_RE) · 크기 상한(collector/act-posters.mjs POSTER_MAX_BYTES 와 같게).
     파일이 없는 것은 경고다(소식 사진과 같은 까닭 — 앱은 못 받은 그림의 칸을 회색으로 두고, 다음 실행이 색인을 다시 맞춘다) */
  {
    const ME = require('../match-engine.js');
    const ip = path.join(ROOT, ME.ACT_POSTERS_FILE);
    if (fs.existsSync(ip)) {
      let posters = null;
      try { posters = JSON.parse(fs.readFileSync(ip, 'utf8')).posters; } catch { errors.push('act-posters — 색인(data/act-posters.json)을 못 읽는다'); }
      const vals = posters && typeof posters === 'object' ? Object.values(posters) : [];
      const bad = vals.filter((p) => !p || !ME.ACT_POSTER_RE.test(String(p.f || ''))).length;
      const ok = vals.filter((p) => p && ME.ACT_POSTER_RE.test(String(p.f || '')));
      const miss = ok.filter((p) => !fs.existsSync(path.join(ROOT, p.f))).length;
      const big = ok.filter((p) => fs.existsSync(path.join(ROOT, p.f)) && fs.statSync(path.join(ROOT, p.f)).size > 90 * 1024).length;
      if (bad) errors.push(`act-posters — 그림 값이 로봇 꼴(data/act-posters/<해시>.webp)이 아닌 글 ${bad}건 (바깥 주소는 앱이 안 그린다 · collector/act-posters.mjs)`);
      if (big) errors.push(`act-posters — 90KB 를 넘는 포스터 사본 ${big}건 (372px WebP 로 줄인 것만 싣는다)`);
      if (miss) warns.push(`act-posters — 색인에 있는데 파일이 없는 포스터 ${miss}건 (다음 포스터 실행이 색인을 다시 맞춘다)`);
    }
  }
} catch (e) { errors.push(`act-posters — 포스터 감사가 넘어졌습니다: ${e.message}`); }

/* 교내 소식 감사 (2026-09-30) — 학교별 파일(data/news/*.json)마다: 중복 없음 · 갈래는 news-kind.mjs 의 넷 또는 없음 ·
   글의 학교 = 파일의 학교 = 서비스 학교 · 첨부 주소 아님 · 수집일 형식. 어기면 로봇이 저장 전에 되돌린다(활동 피드와 같은 규칙). */
try {
  const dir = path.join(ROOT, 'data/news');
  const served = require('../match-engine.js').SERVED_SCHOOLS || [];
  const NEWS_KINDS = ['학사', '행사', '채용', '생활'];   // collector/news-kind.mjs NEWS_KINDS 와 같다 (이 파일은 CJS 라 못 불러온다 · 관문 「교내 소식」이 이 사본도 대조한다)
  const files = fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => /\.json$/.test(f) && f !== 'index.json') : [];
  /* 썸네일 (2026-10-03) — 로봇이 만든 해시 이름(collector/news-thumb.mjs THUMB_RE 사본 · 관문 대조) · 파일이 있다 · 크기 상한 */
  const THUMB_RE = /^data\/news\/img\/[0-9a-f]{16}\.webp$/;
  const THUMB_MAX = 90 * 1024;   // collector/news-thumb.mjs THUMB_MAX_BYTES 와 같게 (360px · 2026-10-03)
  let dup = 0; let badKind = 0; let badSchool = 0; let badDate = 0; let badUrl = 0; let badThumb = 0; let missThumb = 0; let bigThumb = 0;
  for (const f of files) {
    const doc = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
    const seenU = new Set();
    for (const n of doc.items || []) {
      /* 같은 글인가는 **글 번호가 있으면 글 번호**로 (2026-10-03 · 12차 리뷰 뒤 발견) — 같은 제목의 다른 글은 목록 표식 주소가 같다.
         주소로만 세면 수집기가 일부러 둘로 남긴 글이 '중복'으로 걸려 그 실행의 소식 발행이 통째로 되돌려진다. */
      const uk = n.postId ? `p|${n.school}|${n.postId}` : urlKey(n.url);
      if (seenU.has(uk)) dup++;
      seenU.add(uk);
      if (n.kind && !NEWS_KINDS.includes(n.kind)) badKind++;
      if (n.school !== doc.school || served.indexOf(n.school) < 0) badSchool++;
      if (!/^\d{4}-\d{2}-\d{2}$/.test(n.foundAt || '')) badDate++;
      if (/mode=download|attachNo=|fileDown/i.test(n.url || '')) badUrl++;
      if (n.thumb !== undefined) {
        if (!THUMB_RE.test(String(n.thumb))) badThumb++;
        else if (!fs.existsSync(path.join(ROOT, n.thumb))) missThumb++;
        else if (fs.statSync(path.join(ROOT, n.thumb)).size > THUMB_MAX) bigThumb++;
      }
    }
  }
  if (badThumb) errors.push(`news — 썸네일 값이 로봇 꼴(data/news/img/<해시>.webp)이 아닌 글 ${badThumb}건 (바깥 주소는 앱이 못 그린다 · collector/news-thumb.mjs)`);
  /* 파일이 없는 썸네일은 **경고**다 (리뷰 12차) — 병합(합집합)이 로봇이 지운 그림의 칸을 되살릴 수 있고, 오류로 두면 그 사이 관리자·로봇 저장이 전부 막힌다.
     앱은 못 받은 그림을 빼고 글자 카드로 그리고(error 잡이), 다음 썸네일 단계가 칸을 다시 맞춘다. */
  if (missThumb) warns.push(`news — 썸네일 파일이 없는 글 ${missThumb}건 (다음 썸네일 단계가 칸을 맞춘다 · collector/collect-news-thumbs.mjs)`);
  if (bigThumb) errors.push(`news — ${THUMB_MAX / 1024}KB 를 넘는 썸네일 ${bigThumb}건 (360px WebP 로 줄인 것만 싣는다)`);
  if (dup) errors.push(`news — 교내 소식 파일 안에 중복 ${dup}건 (수집기 중복 제거가 동작하지 않았습니다)`);
  if (badKind) errors.push(`news — 갈래가 ${NEWS_KINDS.join('·')} 밖인 글 ${badKind}건 (판정은 collector/news-kind.mjs 한 곳)`);
  if (badSchool) errors.push(`news — 파일의 학교와 다르거나 서비스하지 않는 학교의 글 ${badSchool}건 (match-engine.js SERVED_SCHOOLS)`);
  if (badDate) errors.push(`news — 수집일(foundAt) 형식이 아닌 글 ${badDate}건`);
  if (badUrl) warns.push(`news — 첨부 내려받기 주소가 글로 들어온 것 ${badUrl}건`);
} catch (e) { errors.push(`news — 소식 파일을 읽지 못했습니다: ${e.message}`); }

/* 양식 원본 큐: '원본 확보됨(fetched)'이라고 표시됐는데 실제 파일이 없으면,
   다음 세션이 양식을 만들 수 없다 (2026-07-30 도레이·염곡 원본이 이렇게 사라졌다) */
try {
  const queue = JSON.parse(fs.readFileSync(path.join(ROOT, 'collector/pending-forms.json'), 'utf8'));
  const files = fs.existsSync(path.join(ROOT, 'collector/extracted'))
    ? fs.readdirSync(path.join(ROOT, 'collector/extracted')) : [];
  const indexTxt = files.includes('forms-index.txt')
    ? fs.readFileSync(path.join(ROOT, 'collector/extracted/forms-index.txt'), 'utf8') : '';
  for (const q of queue.items || []) {
    if (!q.fetched || q.schematized) continue;
    const key = (q.target || q.name || '').trim().slice(0, 10);
    if (key && !indexTxt.includes(key)) {
      warns.push(`pending-forms:${q.id} — 원본 확보(fetched)로 표시됐는데 collector/extracted에 파일이 없습니다: 재확보가 필요합니다`);
    }
  }
} catch { /* 큐가 없으면 건너뜀 */ }

/* 🔴 표식(#n-) 공고에 게시판 원제목이 없으면 **링크 사냥꾼이 영영 못 찾는다** (2026-08-21 신설).
   우리가 가진 이름은 사람이 다듬은 것이라 게시판 행과 글자가 다르다. 그런데 사냥 리포트에는
   다른 실패와 같은 문구로 찍혀서, 중앙대 11건이 3주 동안 '사라진 공고'로 오해받았다.
   감사에서 미리 잡으면 등록하는 그 자리에서 알 수 있다. */
for (const it of reg.items) {
  if (it.sourceUrl && it.sourceUrl.includes('#n-') && !(it.boardTitle || '').trim()) {
    warns.push(`registered:${it.id} — 게시판 목록 주소인데 boardTitle(게시판에 뜨는 제목 그대로)이 없습니다 — 링크 사냥꾼이 이 공고를 찾을 수 없습니다`);
  }
}

/* 🔴 지원 자격 자리에 '요건이 아닌 것'이 들어갔는가 — 매 실행 채점한다 (2026-08-21 신설)
   개발자가 목포향우회·사랑나눔에서 **세 번** 같은 것을 짚어 준 뒤에 만들었다.
   그동안 이 검사가 없어서, 새 잡음 유형이 생겨도 **다음에 누가 앱을 눈으로 볼 때까지** 아무도 몰랐다.
   ⚠️ 채점 규칙은 화면 필터(match-engine)와 **일부러 다른 축**으로 적는다 —
   "조건을 말하는가"가 아니라 "제목·목록·표처럼 생겼는가". 같은 규칙을 쓰면
   필터의 눈으로 필터를 채점하는 셈이라 **새 유형을 영영 못 본다**(그게 이번 실패의 원인이었다).
   규칙 원본은 verify/eligibility-report.mjs 한 곳뿐이고 여기서는 실행만 한다. */
/* 제목 꼬리 (2026-10-04) — 저장된 제목을 공용 청소(cleanTitle)에 다시 넣어 바뀌면 경고. 규칙 원본은 collector/clean-title.mjs 한 곳 ·
   경고다(오류로 두면 낯선 게시판 하나가 로봇 저장 전체를 되돌린다). 같은 꼴이 쌓이면 청소 규칙을 넓힌다. */
try {
  const lines = require('child_process').execFileSync(process.execPath, [require('path').join(__dirname, 'title-tails.mjs')], { encoding: 'utf8' })
    .split('\n').filter((l) => l.startsWith('✕'));
  if (lines.length) warns.push(`제목 꼬리 ${lines.length}건 — 목록 부스러기(부서·날짜·조회수 등)가 남은 제목 (예: ${lines[0].slice(2, 120)}) · 저장하는 로봇이 cleanTitle 을 건너뛰었는지 보세요`);
} catch (e) { warns.push(`제목 꼬리 검사를 돌리지 못했습니다: ${e.message.slice(0, 80)}`); }

try {
  const out = require('child_process')
    .execFileSync(process.execPath, [require('path').join(__dirname, 'eligibility-report.mjs'), '--bad'],
      { encoding: 'utf8' });
  out.split('\n').filter((l) => l.includes('✕')).forEach((l) => {
    const body = l.replace(/^\s*✕\s*/, '').trim();
    /* 자리 축(2026-08-24)은 다른 말을 해야 한다 — '요건이 아닌 줄'이 아니라 '칸이 틀렸다'다 */
    const placed = /두 칸에|제외 칸에|자격 칸만|자격 자리에/.test(body);
    warns.push(`자격 품질: ${body}${placed ? ' — 줄이 엉뚱한 칸에 있습니다' : ' — 지원 자격 자리에 요건이 아닌 줄이 있습니다'}`);
  });
} catch (e) { warns.push(`자격 품질 채점을 돌리지 못했습니다: ${e.message.slice(0, 80)}`); }

/* 🔴 화면에 금액이 뜨는데 근거를 못 보여 주는 공고 (2026-08-27 신설)
   개발자 지적: *"실패분이라는 게 있는 게 말이 된다고 생각해, 사용자 앱에 들어가는 화면인데?"*
   `amountValue`(화면에 뜨는 숫자)는 있는데 `amountSpec`(원문에서 읽은 근거)이 없으면,
   학생은 금액만 보고 어디서 나온 값인지 확인할 길이 없다. 그런 공고는 화면이
   **원문 공고 링크라도** 줘야 한다(원칙 8-1). 링크조차 없으면 오류로 막는다.
   ⚠️ 이 검사는 파서가 나빠지는 것도 같이 잡는다 — 규칙을 잘못 고쳐 읽던 금액을
      못 읽게 되면 여기 건수가 늘어난다(2026-08-27에 실제로 48→35건으로 떨어뜨렸다). */
{
  /* 🔴 **사람이 적은 금액은 이 셈에서 가른다** (2026-09-18 코드 리뷰). 관리자 화면에서
     금액을 손으로 채우면 `amountValue > 0` 이고 `amountSpec` 은 끝내 안 생기므로, 손으로
     채울수록 이 숫자가 늘어 **'파서가 나빠졌나' 를 보던 신호가 못 쓰게 된다.**
     사람이 적은 것은 따로 세어 한 줄로만 알린다(근거는 사람이 원문을 읽은 것이다). */
  const byHand = reg.items.filter((it) => (it.amountValue || 0) > 0 && !it.amountSpec
    && /^관리자 /.test(it.amountFrom || ''));
  const noBasis = reg.items.filter((it) => (it.amountValue || 0) > 0 && !it.amountSpec
    && !/^관리자 /.test(it.amountFrom || ''));
  if (byHand.length) console.log(` · 사람이 적은 금액 ${byHand.length}건 (관리자 화면에서 원문을 읽고 넣은 값 — 로봇 근거가 없는 것이 당연하다)`);
  for (const it of noBasis) {
    const where = `registered:${it.id}`;
    if (!it.sourceUrl) {
      errors.push(`${where} — 화면에 ${it.amountValue.toLocaleString()}원이 뜨는데 원문 근거도 링크도 없습니다`);
    } else {
      warns.push(`${where} — 금액 ${it.amountValue.toLocaleString()}원의 원문 발췌가 없습니다 (원문이 첨부·제목에만 있는 공고 — 화면은 원문 링크를 줍니다)`);
    }
  }
  const withSpec = reg.items.filter((it) => it.amountSpec).length;
  console.log(`금액 근거: 원문 발췌 ${withSpec}건 · 발췌 없이 숫자만 ${noBasis.length}건`);
}

/* 결과 */
console.log(`감사 대상: 정식 등록 ${reg.items.length}건 · 양식 ${Object.keys(forms.templates).length}종`);
/* ── 🔴 자격 자리에 자격이 아닌 줄이 있으면 **저장을 막는다** (2026-08-23) ──
   개발자가 네 번째로 같은 것을 지적하며 물었다: "왜 자꾸 재발하는거지?"
   답은 **발견을 사람에게 맡겨 뒀기 때문**이다. 지금까지 잡음을 찾아내는 일이
   개발자가 앱을 눈으로 보는 것뿐이었고, 그래서 새 유형이 나오면 며칠씩 그대로 나갔다.

   이제 **관문으로 만든다.** 여기서 오류가 나면 수집 워크플로가 그 실행분을 되돌리므로
   잡음이 섞인 데이터는 앱에 하루도 못 나간다. 리포트가 아니라 관문이어야
   '사람이 기억해서 확인하는 일'이 사라진다.

   ⚠️ '글자가 상한 줄'(잘린 조각)은 경고로만 둔다 — 부류가 틀린 게 아니라 수집 단계에서
   글자가 빠진 것이라 성격이 다르고, 버리면 **진짜 요건을 잃는다**
   (동국인재육성의 `…12학점 이상인 경우만 성적 인 (…)` 이 그렇다). */
/* 대학원 전용 공고가 학부생에게 **적합으로** 뜨지 않는가 (2026-10-04 — test-collector 의 실데이터 관문을 여기 경고로 옮겼다).
   🔴 오류로 두지 말 것: 관문에 있던 시절, 로봇이 대학원 전용 공고 하나의 자격 줄을 채운 날부터 수집 실행마다 자동 등록분이 되돌려졌다.
   기대는 2026-09-12 개발자 결정대로 '미달'(fails) 또는 '자격 미확인' — '적합'(점수가 붙고 미달 아님)만 경고한다. 규칙 자체는 관문이 표본으로 잰다. */
{
  const ME = require('../match-engine.js');
  const PR = require('../parse-requirements.js');
  const ug = { name: 't', school: '경희대학교', campus: '서울캠퍼스', track: 'engineering', major: '컴퓨터공학과', year: 3, status: '재학', gpa: 4.0 };
  const shown = reg.items.filter((it) => {
    const ls = it.eligibilityLines || [];
    if (!ls.some((t) => PR.gradTarget(t) === 'body') || ls.some((t) => PR.mentionsUndergrad(t))) return false;
    const fd = ME.fitDetail(it, ug);
    return !fd.unread && !fd.fails.length;
  }).map((it) => it.id);
  if (shown.length) warns.push(`registered — 대학원 전용으로 읽히는데 학부생에게 적합으로 뜨는 공고 ${shown.length}건: ${shown.slice(0, 5).join(', ')} (자격 줄·학위 축 확인)`);
}

{
  /* 화면으로 나가는 문과 **같은 함수**로 본다 — 감사가 제 규칙을 따로 두면
     "감사는 통과하는데 화면엔 잡음이 뜨는" 상태가 된다(이 저장소가 여러 번 겪은 유형). */
  const { requirementLines, REQ_SIGNAL, HARD_THRESHOLD } = require('../match-engine.js');
  /* 규칙은 채점기와 **같은 파일**을 읽는다 — 예전엔 여기 한 벌이 베껴져 있어
     한쪽만 고치면 조용히 갈라졌다(2026-08-24). */
  const { NOISE_KIND: kinds, FRAGMENT: FRAG, MISPLACED } = require('./eligibility-noise.cjs');
  for (const it of reg.items) {
    if (it.program) continue;
    const shownLines = requirementLines(it);
    for (const l of shownLines) {
      for (const [k, re] of Object.entries(kinds)) {
        /* 요건 신호가 뚜렷하면 '자리가 틀린 것'(제외)만 문제 삼는다 — 안 그러면
           `한부모가족증명서 발급 대상 가정의 대학생` 같은 진짜 요건을 잡음이라 부른다 */
        if (!re(l) || (REQ_SIGNAL.test(l) && !MISPLACED.test(k))) continue;
        /* 순위 기준을 **일부러 남긴** 두 자리는 막지 않는다 (2026-08-24, match-engine과 같은 예외):
           ① 같은 줄에 진짜 커트라인이 있다 — 옮기면 그 선이 사라진다
           ② 그 줄이 이 공고의 유일한 자격이다 — 옮기면 카드가 '못 읽었어요'가 된다
           둘 다 채점기(넓은 축)가 경고로 계속 올리므로 눈에서 사라지지는 않는다. */
        if (k.startsWith('순위 기준') && (HARD_THRESHOLD.test(l) || shownLines.length === 1)) continue;
        errors.push(`registered:${it.id} — 지원 자격에 [${k}] 줄이 있습니다: "${l.slice(0, 60)}"`);
        break;
      }
      /* 🔴 **원인을 단정하지 않는다** (2026-08-29 고침). 예전 문구는 `(수집 단계)`라고
         못 박았는데, 걸린 두 건을 원문과 대조해 보니 **둘 다 수집 탓이 아니었다**:
           · 동국인재육성장학 — 원문(5,019자·안 잘림)이 그대로 `경우만 성적 인` 이다
           · 광운대 희망사다리 — 원문이 `( 단 , 현재 중소 ? 중견기업 …` 에서 줄을 바꾼다.
             같은 문서 다른 줄은 `신 · 편입` 으로 가운뎃점이 멀쩡하다 → 우리 인코딩 문제가 아니다
         둘 다 **학교가 문장 중간에 줄을 바꾼 것**이고, 우리는 줄 단위로 담는다.
         원문을 안 열어 보고 원인을 적으면 다음 세션이 없는 버그를 쫓는다 —
         이 저장소가 반복해 배운 '짐작하지 말고 열어 볼 것'을 경고 문구 자체가 어기고 있었다.
         버리지 않고 경고로 두는 이유는 test-collector 에 적혀 있다(버리면 진짜 요건을 잃는다). */
      if (FRAG.test(l)) warns.push(`registered:${it.id} — 자격 줄이 조각나 보입니다 (원문 줄바꿈일 수 있음 — 원문을 열어 확인하세요): "${l.slice(0, 60)}"`);
    }
  }
}


/* ── 🔴 초안이 학생을 탈락시키지 못하게 하는 관문 (2026-08-24) ──
   개발자 지적: "공고 원문·첨부에서 드러난 위험과 같은 위험이 또 있나? 자격 매칭 개발과
   엮어 확인하고 예방할 수 있나?"

   있었다. 코퍼스 전수를 훑어 보니 초안에 영향을 주는 실격·감점 규정이 세 갈래였다:
     ① 블라인드 심사 — 학교명을 쓰면 **심사에서 제외**. 앱이 학교명을 서버로 보낸다.
     ② 분량 미달/초과 — "1페이지 미만 심사 제외" · "2페이지 초과 페이지당 감점".
     ③ 내용 부실/질문 무관 — 초안이 엉뚱하면 제외(품질 규칙이 이미 짚는다).
   (참고: '대필'은 9건 나왔지만 전부 '수업 대필 도우미'라는 근로장학 역할명이었다 —
    자기소개서 대필 금지가 아니다. 오해해서 기능을 막지 않도록 확인 후 남긴다.)

   자격 매칭과 엮는 방식은 **관문을 공유**하는 것이다. 자격 잡음이 리포트가 아니라
   관문이 되어서야 재발이 끝났듯(위 절), 이 위험도 관문으로 막는다:
     **코퍼스가 '블라인드'라고 말하는 공고를 앱(essay-form-rules.json)이 모르면 배포 차단.**
   그러면 새 블라인드 공고가 들어와도 앱이 학교명을 지우지 못한 채 나가는 일이 없다.
   판정은 자격 추출과 **같은 원문 링크 규칙**(notice-source·canon-url)을 쓰는 miner 다. */
try {
  const { mine } = require('../collector/essay-house-mine.mjs');
  const rulesPath = path.join(__dirname, '..', 'data', 'essay-form-rules.json');
  const deployed = fs.existsSync(rulesPath) ? JSON.parse(fs.readFileSync(rulesPath, 'utf8')).notices || {} : {};
  const fresh = mine().perNotice;              // 코퍼스에서 지금 다시 계산한 것
  for (const [id, v] of Object.entries(fresh)) {
    if (v.blind && !(deployed[id] && deployed[id].blind)) {
      errors.push(`essay-form-rules:${id} — 코퍼스는 블라인드 심사 공고라는데 앱이 모릅니다. ` +
        `학교명이 든 초안이 나가면 학생이 심사에서 제외됩니다 — '작성 규칙 학습' 워크플로(읽고 저장)를 돌려 갱신하세요`);
    }
  }
} catch (e) {
  warns.push(`초안 위험 관문을 돌리지 못했습니다: ${e.message.slice(0, 80)}`);
}

/* ── 🔴 학교가 늘면 정식 등록도 학교별로 나눌 때다 (2026-09-26 개발자 지시) ──────────
   개발자: *"그럼 학교 늘리면 그때 다시 학교별로 나누라고 얘기해줘."*
   🔴 재는 규칙은 `verify/data-weight.cjs` **한 곳**이다 — 수집 리포트(→ GitHub 이슈)도 같은
      함수를 쓴다. 여기 베껴 두면 한쪽 숫자만 고치고 다른 쪽이 옛말을 하게 된다.
   ⚠️ 경고다(오류가 아니다) — 오류로 두면 자동 등록이 멈춘다. */
try {
  const { registeredSplitAdvice } = require('./data-weight.cjs');
  const advice = registeredSplitAdvice(reg);
  if (advice.line) warns.push(`registered — ${advice.line}`);
} catch (e) {
  warns.push(`폰이 받는 양을 재지 못했습니다: ${e.message.slice(0, 80)}`);
}

/* ── 출처 목록 — 대외활동·교내 소식 게시판 (2026-10-04 · 로봇·도구 점검) ──────────────────
   관리자 화면이 고치는 설정 파일이라 규칙을 **두 길이 같이 지나는 이 감사**에 둔다 — 예전엔 test-collector 만 실데이터로 재서
   관리자 저장은 통과하고 다음 로봇 실행의 데이터 관문이 빨개졌다. 규칙은 verify/source-rules.cjs 한 곳(관리자 저장소도 같은 함수로 먼저 거절).
   🔴 오류다 — 파일을 못 읽으면 건너뛰지 않고 그것도 오류로 적는다(조용히 꺼지는 검사 금지).
   🔴 결과는 **그대로 errors 에** — 경고로 낮추면 로봇 길(찾기 로봇이 news-sources.json 을 고칠 때)을 막는 곳이 없어진다.
      관문 health-gates/gate.mjs ② 가 아래 줄(결과를 errors 에 펼쳐 넣는 줄)의 꼴을 주석을 걷고 본다.
   집계 사이트 정규식은 collector/link-fix.mjs 한 곳(관리자 화면·저장소와 같은 것) — ES 모듈을 require 로 부른다(Node 20.19+ ·
   위 초안 위험 관문과 같은 길). 못 부르면 이유는 경고에, '그 검사를 못 했다'는 오류는 auditSourceFiles 가 낸다. */
{
  const SR = require('./source-rules.cjs');
  const readCfg = (rel) => JSON.parse(fs.readFileSync(path.join(ROOT, rel), 'utf8'));
  let served = [];
  try { served = require('../match-engine.js').SERVED_SCHOOLS || []; } catch (e) { errors.push(`activity-sources — 서비스 학교 목록(match-engine.js)을 읽지 못했습니다: ${e.message.slice(0, 80)}`); }
  let aggregator = null;
  try { aggregator = require('../collector/link-fix.mjs').AGGREGATOR_RE; } catch (e) { warns.push(`집계 사이트 규칙(collector/link-fix.mjs)을 불러오지 못했습니다: ${e.message.slice(0, 80)}`); }
  errors.push(...SR.auditSourceFiles(readCfg, { served, aggregator }));
}

/* 재단·지자체 글(data/external.json)이 지금 거름 규칙을 따르는가 (2026-10-05 — test-collector 의 실데이터 관문을 여기 경고로 옮겼다 · 점검 collect-09).
   🔴 오류로 두지 말 것: 규칙(external-clean.mjs dropReason)을 더한 날·병합이 지난 글을 되살린 날 모든 로봇의 데이터 관문이 빨개진다.
   수집 로봇이 발행 때마다 전체에 다시 걸므로 경고는 다음 실행에 스스로 사라진다. ES 모듈을 require 로 부른다(Node 20.19+ · 아래 원문 링크 절과 같은 길). */
try {
  const XC = require('../collector/external-clean.mjs');
  const ext = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/external.json'), 'utf8'));
  const left = (ext.items || []).map(XC.tidyExternal).map((n) => [n, XC.dropReason(n, ext.updatedAt || new Date(Date.now() + 9 * 3600000).toISOString().slice(0, 10))]).filter(([, why]) => why);
  if (left.length) warns.push(`external — 지금 규칙이면 빠질 글 ${left.length}건이 실려 있습니다 (예: '${String(left[0][0].title).slice(0, 30)}' · ${left[0][1]}) — 다음 장학 수집 실행이 다시 거릅니다`);
} catch (e) {
  warns.push(`재단·지자체 글 거름을 다시 걸어 보지 못했습니다: ${e.message.slice(0, 80)}`);
}

/* ── 원문 링크 (2026-10-03 · 원문 대신 재단 홈페이지·게시판 목록이 열리던 사고) ──────────
   앱이 보여 주는 링크 **전부**(정식 등록·실시간 공고 학교별 파일·재단·지자체·대외활동·소식)를 한 규칙으로 훑는다 —
   그전엔 정식 등록의 `#n-` 만 봤고 나머지 피드는 아무도 안 봤다. 규칙은 verify/link-audit.cjs 한 곳.
   🔴 경고다(오류 아님) — 실데이터로 로봇 저장을 막지 않는다. 확정은 data/link-check.json(원문 링크 확인 로봇). */
try {
  const { auditLinks } = require('./link-audit.cjs');
  const readJson = (rel) => { try { return JSON.parse(fs.readFileSync(path.join(ROOT, rel), 'utf8')); } catch { return null; } };
  const dirItems = (rel) => {
    const dir = path.join(ROOT, rel);
    if (!fs.existsSync(dir)) return [];
    return fs.readdirSync(dir).filter((f) => /\.json$/.test(f) && f !== 'index.json')
      .flatMap((f) => { const d = readJson(`${rel}/${f}`); return (d && d.items) || []; });
  };
  const byTitle = (n) => String(n.title || '').slice(0, 24);
  const sets = [
    { ds: 'registered', items: reg.items || [], urlOf: (x) => x.sourceUrl, idOf: (x) => x.id },
    { ds: 'notices(학교별)', items: dirItems('data/notices'), urlOf: (x) => x.url, idOf: byTitle },
    { ds: 'external', items: ((readJson('data/external.json') || {}).items) || [], urlOf: (x) => x.url, idOf: byTitle },
    { ds: 'activities', items: (((readJson('data/activities.json') || {}).items) || []).filter((x) => !x.hidden), urlOf: (x) => x.url, idOf: byTitle },
    { ds: 'news', items: dirItems('data/news'), urlOf: (x) => x.url, idOf: byTitle },
  ];
  auditLinks(sets, readJson('data/link-check.json'), readJson('data/link-fixes.json')).warns.forEach((w) => warns.push(w));
} catch (e) {
  warns.push(`원문 링크를 훑지 못했습니다: ${e.message.slice(0, 80)}`);
}

if (errors.length) { console.log('\n[오류 — 반드시 수정]'); errors.forEach((e) => console.log(' ✕', e)); }
if (warns.length) { console.log('\n[경고 — 소급 적용 필요 항목]'); warns.forEach((w) => console.log(' ⚠', w)); }
if (!errors.length && !warns.length) console.log('✓ 모든 데이터가 현재 엔진 기준을 충족합니다');
process.exit(errors.length ? 1 : 0);
