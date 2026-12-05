# AI 클릭 질문 + 자체 제작 문서 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 6번 최종 검토 AI 가 공고마다 자격 줄별 클릭 질문(`asks`)과 자체 제작 문서 뼈대(`aiDoc`)를 함께 내고, 앱은 엔진이 「모름」으로 둔 줄에서 그 질문을 띄워 답으로 판정을 바꾸며, 원본 양식 없는 장학 공고의 「신청 준비」 문서에 AI 절을 넣는다.

**Architecture:** 로봇 쪽은 `final-review.mjs` 의 같은 호출에 칸 둘을 더하고, 받는 정리는 새 순수 모듈 `collector/ai-asks.mjs` 한 곳이 한다. 결과는 지금처럼 `data/card-read.json`(활동은 `data/act-read.json`)의 카드 항목에 실려 `withCardRead`/`withActRead` 가 `sch.cardRead` 로 앱까지 나른다(새 데이터 파일 없음). 앱 판정은 공용 `lineVerdict`(match-engine) 한 곳에서 덮고, 답은 프로필(`profile.lineAnswers` · `profile.traits`)에 둔다.

**Tech Stack:** 빌드 없는 정적 JS(브라우저·서비스워커·Node 겸용) · Node ESM 로봇 · 관문 `verify/test-collector.mjs` · 브라우저 드라이버 `verify/verify-*.js`(Playwright).

**Spec:** `docs/designs/ai-click-questions.md` (2026-11-30 승인)

## Global Constraints

- 🔴 유료 호출 금지 — 시험은 `FINAL_REVIEW_FAKE=<파일>` 로만. `final-review.mjs` 의 `SYSTEM`·`SCHEMA`·`ACT_REVIEW_SYSTEM` 을 바꾸는 커밋은 개발자가 채팅에서 「켜」라고 하기 전에는 **기본 브랜치·main 에 올리지 않는다**(지시문이 바뀌면 이미 검토한 장학 26 · 활동 3 건을 돈 내고 다시 본다).
- 🔴 틀린 미달 금지 — 「잘 모르겠어요」는 늘 모름 · AI 답은 엔진이 판정을 못 낸 줄만 덮는다 · 제외 칸(isExclude)은 덮지 않는다.
- 이름은 `aiDoc`(`prepDoc` 은 「그대로 제출 가능」 표시라 쓰지 않는다 · `forms.js prepKindFor`).
- 처지 연결은 `traits` 만(형편 `flags` 는 안 잇는다) · 처지 질문은 AI 문구 대신 `traitLabel(k)` 로 보인다.
- 원본 신청서가 있으면(`hasOriginalForm`) AI 문서를 안 띄운다 · 쓰던 문서는 바꾸지 않는다.
- 학생 화면 말: 「다른 공고에도 적용됨」류 금지 · 「모름」류 글자 금지(관문 「학생 화면에 '모름'류 글자가 없다」).
- 공고별 답은 서버 사본에 안 싣는다(`syncSafeProfile`).
- ⚠️ 설계 5-2 와 달라진 점: 답을 프로필(`lineAnswers`·`traits`)에 두므로 같은 프로필을 읽는 곳(서비스워커 알림)도 답을 쓴다 — 기기 안에서 화면과 알림이 같은 판정이 된다. 서버(푸시·인스타·what-shows)는 프로필이 없어 그대로.
- 브라우저 드라이버는 `PORT=` 를 준다 · 앱 파일을 바꾸면 `sw.js` 의 `CACHE` 판 번호를 올린다(관례).
- 대외활동 자체 제작 문서는 **시안 승인 전에는 만들지 않는다**(Task 6 은 시안만).

## Review Focus

1. 관리자가 자격 줄을 손으로 고친 공고 — `asks[].line` 이 화면 줄과 안 맞으면 질문이 안 뜨고 판정도 그대로여야 한다(틀린 줄에 붙지 않기). → Task 2 테스트 `ask-line-mismatch`.
2. 4번이 원문을 다시 읽어 카드를 새로 쓴 뒤(아직 6번 전) — 카드에 `asks` 가 없다. 저장해 둔 `lineAnswers` 는 남아 있어도 판정에 안 쓰인다. → Task 2 테스트 `no-asks-no-override`.
3. 같은 줄 글자가 띄어쓰기만 다르게 다시 쓰인 카드 — 답의 열쇠는 공백을 접은 글자라 이어져야 한다. → Task 2 테스트 `line-key-whitespace`.
4. 처지에 이어진 질문에 이미 `traits[k]` 가 답해져 있을 때 — 묻지 않고 그 줄을 푼다 · `traits[k]` 가 없을 때만 묻는다. → Task 3 드라이버 단계.
5. 원본 양식이 나중에 생긴 공고 — AI 문서는 새로 시작하는 학생에게 안 뜨고, 이미 쓰던 학생은 그대로 본다. → Task 4 테스트 `aidoc-written-keeps`.

---

### Task 1: 6번 답 받기 — `collector/ai-asks.mjs` + `final-review.mjs` 배선

**Files:**
- Create: `collector/ai-asks.mjs`
- Modify: `collector/final-review.mjs` (`SYSTEM` 끝에 할 일 5·6 · `SCHEMA` · `applyReview` 의 `entryOut`)
- Modify: `collector/act-card.mjs` (`ACT_REVIEW_SYSTEM` 에 같은 할 일 5·6)
- Test: `verify/test-collector.mjs` 새 절 `■ AI 클릭 질문 — 받기` (「유료 최종 검토」 절 바로 뒤)

**Interfaces:**
- Produces:
  - `ASK_VERDICTS = ['yes', 'no', 'unknown']`
  - `normLine(s: string) -> string` — `PR.untag` 없이 공백만 접고 trim(앱과 같은 열쇠 · Task 2 가 같은 규칙을 match-engine 안에 둔다 — 두 곳의 결과가 같은지 Task 2 테스트가 잰다).
  - `asksOf(raw: any, { lines: string[], source: string, traitKeys: string[] }) -> Ask[]`
    `Ask = { line, q, options: [{ label, verdict }], fact: string|null, quote }`
  - `aiDocOf(raw: any, { source: string, asksLen: number, profileKeys: string[] }) -> AiDoc|null`
    `AiDoc = { sections: [{ title, guide, quote, blanks: [{ label, fill: string|null }] }] }`
  - 카드 항목(`data/card-read.json` items[id])에 `asks: Ask[]` · `aiDoc: AiDoc|null` 칸이 생긴다.

- [ ] **Step 1: 실패하는 테스트** — `asksOf`/`aiDocOf` 표본(인터넷·돈 없음):
  ```js
  const A = await import('../collector/ai-asks.mjs');
  const src = '지원자격\n1. 직전 학기 12학점 이상 이수한 자\n2. 기숙사 재사생';
  const lines = ['직전 학기 12학점 이상 이수한 자', '기숙사 재사생'];
  const raw = [
    { line: '직전 학기  12학점 이상 이수한 자', q: '직전 학기에 12학점 이상 들었나요?', options: [{ label: '예', verdict: 'yes' }, { label: '아니요', verdict: 'no' }], fact: null, quote: '직전 학기 12학점 이상 이수한 자' },
    { line: '없는 줄', q: 'x', options: [{ label: '예', verdict: 'yes' }, { label: '아니요', verdict: 'no' }], fact: null, quote: '지원자격' },
    { line: '기숙사 재사생', q: '기숙사에 사나요?', options: [{ label: '예', verdict: 'yes' }, { label: '아니요', verdict: 'unknown' }], fact: 'trait:dorm', quote: '원문에 없는 문장' },
    { line: '기숙사 재사생', q: '기숙사에 사나요?', options: [{ label: '예', verdict: 'yes' }], fact: 'trait:nope', quote: '기숙사 재사생' },
  ];
  const got = A.asksOf(raw, { lines, source: src, traitKeys: ['dorm'] });
  eq('카드 줄·원문 근거가 맞는 질문만 · 「잘 모르겠어요」(unknown)는 늘 끝에 붙는다 · 줄 글자는 카드 줄 그대로', got.map((a) => [a.line, a.options.map((o) => o.verdict)]),
    [['직전 학기 12학점 이상 이수한 자', ['yes', 'no', 'unknown']]]);
  eq('모르는 처지 열쇠는 처지 연결만 떼고 질문은 살린다 · 보기 2개 미만은 버린다', A.asksOf([{ ...raw[2], quote: '기숙사 재사생', fact: 'trait:nope' }], { lines, source: src, traitKeys: ['dorm'] }).map((a) => a.fact), [null]);
  eq('처지 질문의 보기는 예·아니요·잘 모르겠어요 셋으로 맞춘다(학생은 앱 표준 질문에 답한다)', A.asksOf([{ ...raw[2], quote: '기숙사 재사생' }], { lines, source: src, traitKeys: ['dorm'] })[0].options.map((o) => o.label), ['예', '아니요', '잘 모르겠어요']);
  eq('aiDoc — 근거 없는 절·모르는 profile 열쇠·범위 밖 ask 번호는 버린다 · 절이 없으면 null', [
    A.aiDocOf({ sections: [{ title: '수학 계획', guide: '…', quote: '지원자격', blanks: [{ label: '학번', fill: 'profile:studentId' }, { label: 'x', fill: 'profile:nope' }, { label: 'y', fill: 'ask:5' }] }] }, { source: src, asksLen: 1, profileKeys: ['studentId'] }).sections[0].blanks.map((b) => b.fill),
    A.aiDocOf({ sections: [{ title: 't', guide: 'g', quote: '원문에 없음', blanks: [] }] }, { source: src, asksLen: 1, profileKeys: [] }),
  ], [['profile:studentId', null, null], null]);
  ```
  그리고 `applyReview` 표본: `out` 에 `asks`·`aiDoc` 을 주면 `entry.asks`/`entry.aiDoc` 이 실리고, `out` 에 없으면 `asks: []`·`aiDoc: null`; `cardEntry` 가 null(못 읽음)이면 옛 항목의 `asks`·`aiDoc` 이 그대로 남는다.

- [ ] **Step 2: 돌려 실패 확인** — `node verify/test-collector.mjs 2>&1 | grep -A2 "AI 클릭 질문"` → `ai-asks.mjs` 를 못 불러 ✕.

- [ ] **Step 3: `collector/ai-asks.mjs` 구현** — 근거 확인은 `normLine(source).includes(normLine(quote))`(quote 가 8자 미만이면 버림). 질문 문구 `q` 는 120자, 보기 라벨 30자에서 자른다. 처지 열쇠는 `trait:<k>` 꼴이고 `k ∈ traitKeys` 일 때만 살린다. `profileKeys` 는 `['name','school','major','studentId','phone','email','grade']`(forms.js 「신청 개요」 info 칸과 같은 이름).

- [ ] **Step 4: `final-review.mjs` 배선**
  - `SCHEMA.properties` 에 `asks`(위 꼴 배열 · `required: ['line','q','options','fact','quote']` · `fact` 는 `type: ['string','null']`)와 `aiDoc`(`anyOf: [null, {sections…}]`), `required` 에 둘 다.
  - `SYSTEM` 끝(「카드와 첨부 구분의 규칙은…」 앞)에 할 일 5·6 을 더한다: 5 = 카드의 **자격 줄**마다 앱이 판정 못 할 만한 줄에 학생 말투 질문 한 줄 · 보기 2~4개와 각 보기의 판정 · 처지 목록(지시문에 `TRAIT_LABEL` 열쇠·이름을 박아 준다 — `createRequire` 로 `../elig-ask.js` 를 불러 만든다) · 원문 근거 문장 그대로. 6 = 첨부에 신청 양식(form·mixed)이 **없을 때만** `aiDoc` 절(제목·쓸 내용 안내·근거·빈칸) · 있으면 null. 사실을 지어 쓰지 말 것.
  - `applyReview`: `next` 가 있으면 `entryOut = { ...next, asks: asksOf(o.asks, { lines: next.eligibility, source: sourceText(parts), traitKeys }), aiDoc: aiDocOf(o.aiDoc, …), hash, readAt, reviewedAt }`. `next` 가 없으면 지금처럼 `entry` 그대로.
  - `act-card.mjs` 의 `ACT_REVIEW_SYSTEM` 에 같은 5·6 문단(활동 말투 — 「참가 자격」).

- [ ] **Step 5: 통과 확인** — 같은 명령으로 새 절 ✓ · `node verify/test-collector.mjs 2>&1 | tail -1` → `✓ 수집기 규칙 전부 통과`.

- [ ] **Step 6: 가짜 답으로 한 바퀴** — `FINAL_REVIEW_FAKE` 파일(공고 2건 · 하나는 asks 둘·aiDoc 있음, 하나는 둘 다 없음)을 scratchpad 에 만들고 `FINAL_REVIEW_FAKE=<파일> node collector/final-review.mjs` 를 임시 복사본(관문들이 쓰는 `sb`/임시 저장소 방식)에서 돌려 `data/card-read.json` 두 항목의 `asks.length`·`aiDoc` 을 확인. 실데이터에는 쓰지 않는다.

- [ ] **Step 7: 커밋(작업 브랜치에만)** — `git add collector/ai-asks.mjs collector/final-review.mjs collector/act-card.mjs verify/test-collector.mjs && git commit -m "6-2 AI 클릭 질문: 6번 답에 asks·aiDoc (지시문 변경 — 「켜」 전엔 기본 브랜치에 안 올림)"`

### Task 2: 판정 — `lineVerdict` 가 AI 답으로 「모름」 줄만 덮는다

**Files:**
- Modify: `match-engine.js` (`noticeCtx` 에 `asks`·`id` · `lineVerdict` 를 감싼다)
- Modify: `supabase-client.js` (`syncSafeProfile` 에서 `lineAnswers` 를 뺀다)
- Test: `verify/test-collector.mjs` 새 절 `■ AI 클릭 질문 — 판정`

**Interfaces:**
- Consumes: 카드 항목의 `asks`(Task 1) — 앱에선 `sch.cardRead.asks`.
- Produces:
  - `aiAskFor(sch, line) -> Ask|null` (match-engine · 브라우저 전역 + module.exports) — 줄 열쇠는 `aiLineKey(s) = String(s).replace(/\s+/g, ' ').trim()`.
  - `aiAskVerdict(text, p, ctx) -> 'ok'|'no'|null`
  - 프로필 칸 `profile.lineAnswers: { [schId]: { [aiLineKey(line)]: optionIndex } }`.

- [ ] **Step 1: 실패하는 테스트** (vm 으로 `section-head.js`·`parse-requirements.js`·`match-engine.js` 를 싣는 기존 절과 같은 방식):
  - `ask-basic`: 엔진이 조건을 못 읽는 줄 `'본교 미래설계 프로그램 수료자'` + `asks` 한 개(보기 yes/no/unknown) — 답 없음 → `requirementMatch` null · 답 0 → `'ok'` · 답 1 → `'no'` · 답 2 → null.
  - `ask-engine-wins`: 엔진이 조건을 읽는 줄(`'평점 3.0 이상'`)에 asks 가 있어도 `p.gpa=2.5` → `'no'`, `p.gpa` 없음 + 답 0 → 여전히 null(엔진 조건이 있는 줄은 AI 가 못 덮는다 — `PR.parseLine(PR.untag(text), false).conds.length > 0` 이면 덮지 않음).
  - `ask-fact`: `fact: 'trait:dorm'` · 보기 예=yes 아니요=unknown — `p.traits.dorm=true` → `'ok'` · `false` → null(✕ 아님) · 없음 → null.
  - `ask-exclude`: 같은 줄을 `isExclude=true` 로 → 덮지 않음.
  - `ask-line-mismatch`: `eligibilityFrom: '관리자 …'` 인 공고(카드 자격을 안 덮음) → 답이 있어도 null.
  - `no-asks-no-override`: `cardRead.asks` 없음 + `lineAnswers` 있음 → null.
  - `line-key-whitespace`: 카드 줄 `'본교  미래설계\n프로그램 수료자'` 와 답 열쇠 `'본교 미래설계 프로그램 수료자'` → `'ok'`. 그리고 표본 줄 다섯에서 `aiLineKey(x) === (await import('../collector/ai-asks.mjs')).normLine(x)`(로봇과 앱의 열쇠가 같다).
  - `fit-moves`: 위 공고의 `fitDetail(sch, p).met` 이 답 0 뒤 1 늘고, 답 1 뒤 `fails` 에 그 줄 · `fitVerdict` 규칙은 `verify/fit-consistency.cjs` 를 그대로 부른다(퍼센트 비교 금지).
  - `sync-strips`: `syncSafeProfile({ lineAnswers: { a: { x: 0 } }, traits: { dorm: true } }, true)` → `lineAnswers` 없음 · `traits` 그대로.

- [ ] **Step 2: 돌려 실패 확인** — 새 절 ✕(`aiAskFor` 없음).

- [ ] **Step 3: 구현** — 지금 `lineVerdict` 이름을 `lineVerdictBase` 로 바꾸고 새 `lineVerdict(text, p, isExclude, ctx, detail)` 가 부른 뒤, 결과가 `'ok'`/`'no'` 가 아니고 `!isExclude` 면 `aiAskVerdict(text, p, ctx)` 로 덮는다(null 이면 기본값 그대로). `noticeCtx` 반환에 `id: sch.id`, `asks: (sch.cardRead && sch.cardRead.eligibility && sch.cardRead.asks) || null`(관리자 줄이면 `withCardRead` 가 `eligibility: null` 로 둔다 → asks 도 안 씀). verdict 매핑 `yes→'ok'`, `no→'no'`, `unknown→null`. `fact` 질문은 `p.traits[k] === true` 면 「예」 보기, `=== false` 면 「아니요」 보기의 verdict, 그 밖엔 null. `syncSafeProfile` 에 `delete p.lineAnswers`.

- [ ] **Step 4: 통과 확인** — 새 절 ✓ · 전체 `✓ 수집기 규칙 전부 통과` · `node verify/audit-data.js` exit 0 · `node verify/eligibility-report.mjs --bad` 숫자가 바뀌기 전과 같다(실데이터엔 아직 asks 가 없다).

- [ ] **Step 5: 커밋** — `git commit -m "6-2 AI 클릭 질문: 판정 — 엔진이 모름으로 둔 줄만 AI 답으로 (lineVerdict 한 곳)"`

### Task 3: 화면 — 「맞춰 볼 자격」 상자에 AI 질문

**Files:**
- Modify: `app-sheet.js` (`eligAskHtml`·`eligAskRowsHtml` 옆에 `eligAiRowsHtml(sch)` · `eligAskCollect` · `eligAskWireTraits` 와 같은 꼴의 보기 배선)
- Modify: `sw.js` (`CACHE` 판 번호 +1, 주석 한 줄)
- Test: `verify/verify-elig-ask.js` (새 ⑪)

**Interfaces:**
- Consumes: `aiAskFor`, `aiLineKey`, `requirementMatch`(Task 2) · `askableFields(line, profile, sch)`(elig-ask) · `traitLabel`.
- Produces: 버튼 표식 `data-elig-ai="<줄 열쇠>"` `data-elig-opt="<보기 번호>"`(처지 질문은 지금 `data-elig-trait` 버튼을 그대로 쓴다).

- [ ] **Step 1: 실패하는 드라이버 단계** — 가짜 공고 하나(자격 줄 `'본교 미래설계 프로그램 수료자'` · `cardRead.asks` 한 개)와 처지 질문 공고 하나를 페이지에 넣고: ① 「맞춰 볼 자격 n」 의 n 이 AI 질문 줄을 센다 ② 펼치면 질문 문구와 보기 셋 ③ 「예」→ 저장 → 위 자격 블록의 그 줄이 ✓ ④ 처지 질문은 `traitLabel('dorm')` 문구로 보이고, `traits.dorm` 이 이미 있으면 안 보인다 ⑤ 엔진이 묻는 줄(`askableFields` 가 칸을 내는 줄)에는 AI 질문이 안 붙는다 ⑥ 화면 글자에 「모름」「적용됨」이 없다. 공고 id·포트를 박지 말 것(`pickTarget`·`PORT`).

- [ ] **Step 2: 돌려 실패 확인** — `PORT=<포트> CHROME_PATH=<경로> node verify/verify-elig-ask.js` → ⑪ ✕.

- [ ] **Step 3: 구현** — AI 질문을 띄우는 줄 = `requirementLines(sch, null, { all: true })` 중 `requirementMatch(l, profile, sch) == null` 이고 `!askableFields(l, profile, sch).length` 이고 `aiAskFor(sch, l)` 가 있는 줄 · `fact` 질문은 `traits[k]` 가 이미 있으면 뺀다. 보기 버튼은 `elig-yn` 꼴(예/아니요가 아닌 보기도 같은 알약). `eligAskCollect` 가 고른 보기를 `state.profile.lineAnswers[sch.id][aiLineKey(line)] = i` 로, 처지 질문은 지금처럼 `traits` 로 저장. 「맞춰 볼 자격 n」 의 n 은 지금 `left` + AI 질문 줄 중 아직 판정 없는 줄. 대외활동 시트는 같은 상자(`eligAskWire(sch, () => openActivityDetail(url))`)라 따로 손대지 않는다 — 드라이버에서 활동 공고 하나로도 한 번 잰다.

- [ ] **Step 4: 통과 확인** — `verify-elig-ask.js` 전부 ✓ · `verify-settings.js`·`verify-activities.js` 그대로 ✓ · `node verify/ui-tone.mjs` ✓.

- [ ] **Step 5: 커밋** — `git commit -m "6-2 AI 클릭 질문: 맞춰 볼 자격 상자에 AI 질문 (장학·활동 한 벌)"`

### Task 4: 장학 「신청 준비」 문서에 `aiDoc` 절

**Files:**
- Modify: `forms.js` (`buildPrepTemplate(sch)` — 「신청 개요」 다음에 `aiDoc` 절)
- Modify: `app-live.js` (`attachPrepTemplate` — 쓰던 문서면 aiDoc 없이 짓기)
- Test: `verify/test-collector.mjs` 새 절 `■ AI 클릭 질문 — 자체 제작 문서` (vm 으로 forms.js) + `verify/verify-apply-prep.js` 한 단계

**Interfaces:**
- Consumes: `sch.cardRead.aiDoc`, `sch.cardRead.asks`(Task 1) · `state.profile.lineAnswers`(Task 2).
- Produces: 템플릿 절 `{ heading: title, note: guide, quote, fields: [{ id: 'ai<절>_<칸>', label, type: 'text', prefill }] }` — `prefill` 은 `profile:<k>` 이면 그 프로필 값, `ask:<i>` 이면 그 질문에 고른 보기 라벨(답 없으면 빈칸).

- [ ] **Step 1: 실패하는 테스트**
  - `aidoc-sections`: `aiDoc` 절 둘 → 템플릿 절 순서가 「신청 개요」, AI 절 둘, 그다음 지금 절들(작성형 서류·기본 절) — 지금 절은 하나도 안 빠진다.
  - `aidoc-not-free`: `aiDoc` 이 있어도 `prepKindFor(sch)` 는 그대로(`prepDoc: true` 가 아니면 'free' 가 아니다).
  - `aidoc-written-keeps`: 그 공고에 쓰던 답(`state.applications[id].formAns` 가 비어 있지 않음)이 있으면 `attachPrepTemplate` 은 aiDoc 없이 짓는다.
  - `aidoc-original-form`: `hasOriginalForm(sch)` 이 참이면 `formTplIdFor(sch)` 는 지금처럼 null(새로 시작하는 학생에게 안 뜬다).
  - 드라이버: aiDoc 있는 가짜 공고의 「신청 준비」 → AI 절 제목·안내가 보이고, 학번 칸이 프로필 값으로 차 있고, 근거 문장은 접혀 있다.

- [ ] **Step 2: 돌려 실패 확인.**

- [ ] **Step 3: 구현** — `buildPrepTemplate` 이 `sch.cardRead && sch.cardRead.aiDoc` 이 있으면 절을 끼운다(머리말 `PREP_TAG` 그대로). 근거는 지금 시트의 접는 꼴(`<details>`)로. `attachPrepTemplate` 은 쓰던 답이 있으면 `buildPrepTemplate({ ...s, cardRead: { ...s.cardRead, aiDoc: null } })`.

- [ ] **Step 4: 통과 확인** — 새 절 ✓ · `verify/form-snapshot.mjs`(문서 한 글자도 안 바뀜 — 원본 양식 쪽) ✓ · `verify-apply-prep.js` ✓.

- [ ] **Step 5: 커밋** — `git commit -m "6-2 자체 제작 문서: 원본 양식 없는 장학 공고의 신청 준비 문서에 AI 절"`

### Task 5: 마무리 — 리뷰 · 문서 · 배포 나누기

**Files:**
- Modify: `docs/designs/ai-click-questions.md` (관문 위치 · 상태 「구현됨(지시문은 「켜」 대기)」)
- Modify: `docs/designs/eligibility-ask.md` (AI 질문 줄 한 절)

- [ ] **Step 1:** `Skill(superpowers:requesting-code-review)` — 리뷰어에게 Task 1~4 범위 · Review Focus 다섯 줄을 준다.
- [ ] **Step 2:** `node verify/test-collector.mjs` · `node verify/audit-data.js` · 드라이버 셋(`verify-elig-ask.js`·`verify-apply-prep.js`·`verify-activities.js`) 전부 ✓.
- [ ] **Step 3: 나눠 올리기** — 앱·엔진 커밋(Task 2·3·4 — 실데이터에 asks 가 없어 화면이 안 바뀐다)은 세 브랜치에 · 로봇 지시문 커밋(Task 1)은 작업 브랜치에만 두고 개발자에게 「켜」를 묻는다.
- [ ] **Step 4:** 노션 백로그에 행 추가·상태(연결된 작업공간에 「한대장」이 있을 때만 · 없으면 보고에 적는다).

### Task 6: 대외활동 자체 제작 문서 — 시안만

**Files:**
- Create: `docs/designs/mockups/ai-doc-activities.html`

- [ ] **Step 1:** 스킬 `approved-design` 을 불러 규칙을 읽는다.
- [ ] **Step 2:** 시안 한 장 — 활동 시트 아랫줄에서 들어가는 「신청 준비」 화면(머리말 `PREP_TAG` · AI 절 · 학적정보 빈칸 · 근거 접기 · 원본 양식이 있으면 지금의 「양식 채우기」 그대로). 장학 「신청 준비」 문서 모양을 그대로 따른다.
- [ ] **Step 3:** 개발자에게 보이고 정한다. 승인 전에는 구현하지 않는다(승인되면 계획을 따로 쓴다).
