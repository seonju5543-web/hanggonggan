# 한대장 — 프로젝트 인수인계 문서 (Claude 세션용)

> 새 세션은 이 문서를 먼저 읽는다. 개발자는 코드를 모른다 — **전문 용어 없이**, 인과를 분명히 설명한다.
> 여기엔 **규칙과 그 규칙을 지키는 관문 위치**만 둔다. 경위·실측·사고 기록은 `SESSIONS.md`. 정리 직전 전문은 그 파일의 **「2026-09-23 이관분」** 절에 통째로 있다.
> 아래에서 **'세부 문서'** = `docs/designs/claude-md-details.md` — 줄인 항목의 원문이 그대로 있다(관문이 같이 잰다).

## 🔴 매 세션 이것만은

전부 **실제로 놓쳐서 사고가 난 것**이다. 세션 시작 점검은 `Skill(skill="session-check")` 하나로 끝난다.

1. **화면 이야기는 `node verify/what-shows.mjs <공고 id 또는 이름> [--school= --campus= --major= …]` 로만 한다.**
   그 자리에서 짠 스크립트로 재면 틀린다(목록 5줄 상한).
2. **브라우저 검사는 `PORT=` 를 준다.** 8123은 다른 워크트리 서버일 수 있다.
3. **검사가 조용하면 통과가 아니라 무력해진 것부터 의심한다.** 새 검사는 고친 것을 되돌려 실패하는지(red-green) 본다.
4. **`data/registered.json`·`forms.json` 은 로봇과 같은 형식(`JSON.stringify(x, null, 1)`)으로 저장한다.**
   다르면 파일 전체가 충돌한다(자동 병합에서 뺀 파일). 끝 개행은 보지 말 것. 손으로 고치기보다 `tools/admin-apply.mjs` 를 쓴다.
5. **확인 안 한 원인을 단정하지 않는다** — 경고 문구에도 보고에도. 원문을 열어 보고 적는다.
6. **개발 업무 질문에는 답 끝에 `node tools/link-wanted.mjs` 결과를 붙여 링크를 요청한다**
   (학습 로봇은 검색을 못 해 사람이 새 링크를 줘야 넓어진다. 주소는 추천하지 않는다).
7. **로봇 운영 수리(저장 전 관문·되돌리기·경보 짝 빠짐)는 묻지 않고 즉시 한다**. 규칙 파일(`collector/*.json`)을 쓰는 로봇은 저장 앞에 `test-collector` 를 거친다 — 없는 로봇이 보이면 그 자리에서 붙인다(관문 「층2 재단 글 사냥꾼」 ⑦-1).
8. 🔴 **돈이 나가는 호출은 개발자가 채팅에서 그 실행을 지시했을 때만.** 유료 워크플로(`eligibility-fill.yml`·`essay-smoke.yml`)를 세션이 돌리거나 `apiEnabled`·`ELIG_AI_ENABLE` 을 켜지 않는다(`card-read.yml` 도 같다 — 켜고 끄는 곳은 `card-read-config.json` `enabled` 하나 · 지금 상태는 그 파일을 본다 · 대외활동 스위치 `activities.enabled`·시험 `act-paid-probe.yml` 도 같다). 비용 질문은 `gh run list` 기록으로 답한다.

## 🔴 수집망 44개교 복원 (2026-09-29 지시)

- **수집·실시간 피드·대외활동은 44개교**(+ 2026-11-19 성신여자대학교 · 개발자 지시). 고치는 자리는 셋이 한 세트 — `schools.json`·`browser-targets.json`(`parked` 는 안 쓰는 게시판 보관 자리 · 지우지 말 것) + `match-engine.js` `SERVED_SCHOOLS`(앱·알림·발행 공용 — 브라우저가 schools.json 을 못 읽어 한 번 더 · 갈라지면 로봇은 모으는데 앱은 숨긴다). 관문 「수집망 복원」·「화면이 보여 주는 학교 = 로봇이 수집하는 학교」.
- **정식 등록(자격 진단·양식)도 44개교** — `auto-register-config.json` `schools` 는 빈 배열(= 수집 학교 전부). 🔴 부작용: 자동 등록은 게시 학교로 `schoolOnly` 를 달아 전국 사업이 한 학교에 묶인다(노션 F-5) → 관리자 「할 일」 '교외인데 한 학교에만' 에서 merge 로 승격 ·
  타교 같은 사업은 자동 승격(`verdict: 'promote'`) · 승격 못 하는 것만 컨펌 대기. 좁히는 것은 개발자 지시 때만(관문 「수집망 복원」).
- **일반 수집 로봇도 예산 안에 스스로 끝낸다** — `collect.mjs` 가 `harvest-budget.mjs` 로 예산 8분·게시판 시한·회전 커서(`collect-cursor.json`)를 쓴다(브라우저 수집기와 같은 규칙). 워크플로 단계 상한 > 예산, 작업 상한 > 단계 합. 관문 「일반 수집 예산」. 상한을 키워 때우지 말 것.
- 8월 30일에 지운 정식 등록 211건은 되살리지 않는다 — 새로 수집한다. 기술 고문 요청서(`docs/advisor/`)는 좁힌 경위·되살린 사실을 적는다 — 관문 「기술 고문 요청서」 · `node docs/advisor/check-brief.mjs` · `node docs/advisor/render.js`.

## 🔴 장학금 판정 자동화 (2026-09-30 지시 — *"2번의 이유를 분석하고 장학금 판정을 자동화"*)

- **왜 원문 증거인가**: 낱말 목록으로 교외를 찾는 옛길은 막혔다 — 남은 길은 **원문 증거**다(경위 SESSIONS.md).
- **판정기 `collector/kind-evidence.mjs`**(`classifyKind` · 순수 함수): 제목 표식 → 학교 제도 표 → 바깥 기관 낱말 → 학교 이름표 + 본문 증거 순 · 이름표 없이 본문 낱말만으로는 교내로 보지 않는다(껍데기를 걷어낸 본문만 `makeStripperMulti`) · 증거 없음 = 교외.
- **소급 로봇 `collector/kind-classify.mjs`**(원문 도착 뒤 · 두 수집 워크플로의 데이터 관문 앞): 확신 high 만 구분을 고치고 제도 이름을 학습 표에 적는다(등록 때만 쓴다 · 앱 화면은 안 넘긴다) · mid 는 후보로만 · 관리자가 교내→교외로 되돌린 이름은 `blocked`(다시 배우지 않는다).
- **범위 승격 `collector/scope-promote.mjs`**(F-5): 학교 한정·교외·로봇 등록분 중 학교 밖 접수 이메일·재단 직접 제출(홈페이지·우편)·타교 같은 사업이면 전국으로(`scopeFrom` 에 근거) · 학교 창구 문장이 있으면 안 푼다 · 합치기는 `collector/registered-merge.mjs` 한 곳.
- **리뷰 3차에서 막은 구멍 넷**(세부 SESSIONS.md 「2026-09-30 — 판정 자동화 리뷰 3차 반영」): ① 학교 이름표에 지역 밑동·두 글자 별칭 금지(`schoolTokens`) ② 전국 등록분은 세 번째 학교 글을 흡수(`isNationalAbsorber`) · 승격은 로봇 등록·교외·사람 미지정·마감 전만 ③ 관리자가 고친 구분·범위는 `kindFrom`·`scopeFrom` 에 '관리자' 표식 ④ 판정 로봇은 리포트 파일을 인자로.
- 🔴 **합칠 때 마감은 날짜를 내는 문구와 함께만 옮긴다**(`deadlineQuote` · 10-01 자동 등록 8건 되돌림). **실데이터에 기댄 고정 검사를 관문에 두지 말 것**(「정식 등록도 나눌 때」의 '지금은 선 아래' 줄이 같은 사고).
- 그 밖: 브라우저 담당 게시판은 `schools.json` `collector:"browser"` 로 일반 로봇이 건너뛴다(빠지면 두 로봇이 같은 게시판을 수집) · 정찰·분교 씨앗(`find-boards.mjs` 는 후보만 리포트)·포털 표 후보·정문 사진은 세부 문서. 관문 「장학금 판정 자동화 · 범위 승격」.

## 🔴 원문 링크 정직성 (2026-10-03 P0 · 장학·활동·소식 전반)

- **링크 이름은 `source-link.js` 한 곳**(`sourceLink`). 주소 글자로 '원문'을 정하지 말 것 — 목록 표식·목록+번호(`isListPlusId`)·홈페이지 꼴·로봇 확정만 이름을 바꾸고 보통 주소는 승인된 그대로. 화면의 링크는 `verify/what-shows.mjs` 링크 줄로 말하고 · 데이터 감사는 **경고만**(`verify/link-audit.cjs`). 관문 「원문 링크 정직성」 · 설계 `docs/designs/source-links.md`.
- **원문 링크 확인 로봇** `collector/link-check.mjs`(매일 · 판정은 `collector/link-landing.mjs` 한 곳 · 학생처럼 새 탭) — 🔴 **주소를 고치지 않는다.** 다른 날 두 번 같은 문제여야 `data/link-check.json` 에 싣는다(앱이 받는다). 제목 먼저·로그인 벽은 나중 · 다른 글 제목을 반드시 넘긴다.
- 🔴 **고치는 로봇은 멀쩡한 주소를 표식으로 덮어쓰지 않는다**. 병합 순위 `preferNotice`: 진짜 주소 > 목록 표식 > 목록+번호.
- **원문 바로잡기**(`source-link.js` ⑥ · 로봇 데이터에 고쳐 쓰면 사라진다): 사람 `data/link-fixes.json`(관리자 「원문 링크 손볼 것」 → `tools/admin-apply.mjs` `linkFix` · 늘 이긴다) ·
  로봇 `data/link-check.json` `fix`(후보 `collector/link-candidates.json` 을 학생처럼 열어 `acceptCandidate` 통과분만). 열쇠 `id:`·`u:` · 회차(`round`)는 층2만. 관문 같은 절 fixes·candidates·admin.

## 🔴 유료 관문 (2026-11-20 지시 · 설계 `docs/designs/paid-gate-pipeline.md`)

- 흐름(11-21 · 🔴 **기계 검사 없음**): 수집 → 숨김 등록(`auto-register.mjs` 의 `paidGate`) → 원문 받기(`rescue-bodies.mjs`) → 💰 4번 카드 쓰기 → 학생 화면 → 5번 PDF 변환 → 💰 6번 최종 검토.
- 4번 = `collector/card-read.mjs`: AI 하나가 본문+첨부를 읽어 카드(`cardEntry`)와 첨부 구분(4-1 → `collector/attach-role-ai.json`)을 낸다 · `registered.json` 은 안 고친다.
- 6번 = `collector/final-review.mjs`: 둘째 AI 가 원문·카드·구분·PDF 사본(파일째)을 보고 **고친 완성본**을 낸다(`applyReview` — 카드를 통째로 바꾼다 · 구분은 6번 답이 이긴다) · 카드 읽기·새벽 변환 직후에 돈다(`final-review.yml`) · 못 고친 것만 관리자 「할 일」. 옛 두 읽기의 빠진 줄(`explainLine`)은 그 공고가 닫힐 때까지 `cardLine`(→ `data/card-read-fixes.json`).
- 보이는가 = `match-engine.js` `publishedList`·`paidGateOpen` 한 곳(앱·서비스워커·`what-shows`·인스타·검색 요약·접수 서버 · 푸시 서버는 사본) — 결과 파일을 못 받으면 숨김분은 안 보이고, 사흘 넘게 통과가 없으면 무료 값 + 경보(`card-read.yml`). 그 전 등록분은 숨기지도 다시 읽지도 않는다. 관문 「유료 관문」·「유료 최종 검토」·「유료 카드 읽기」 · `verify-card-read.js`.
- **첨부가 신청서 칸인가 카드인가** — `attachDecision`(attachment-text) 한 곳: AI 구분(4번·6번) → 원본 내용 → 이름 규칙 · 앱은 `attIsForm`(색인 `roles`). 붙은 문서는 서식 쪽을 떼고(`formStartPage`) 공고문 사본은 앞쪽만 · 6번이 잘못됐다 한 사본은 내린다(`collector/pdf-verdicts.mjs`). 스캔 PDF·그림은 `collector/attach-role-read.mjs`. 관문 「첨부를 내용으로 가르기」·「5번 연결」.
- **대외활동·공모전도 같은 길**(11-25): 같은 두 로봇에 `--activities`(파일 이름만 `ACT_FILES`) · 보이는가 `publishedActivities` · 스위치 두 설정 파일의 `activities.enabled` · 시험 `act-paid-probe.yml` · 🔴 글자 파일이 없는 그림이 남은 글(엔진 고장·시간 부족·중단)은 「그림 글자 대기」로 4번에 안 넘긴다 — 돈·사람 몫 없이 다음 날 다시 받고 사흘 뒤 비상망(`ocrPendingOf`). 세부 `docs/designs/activities-tab.md` · 관문 「대외활동 유료 관문」.

## 🔴 학적정보 테일러링 (2026-10-24 개발자 지시 넷 — 원문은 설계 문서 0절)

- 학과 이름 → 계열은 `major-track.js` `trackOfMajor`(확실한 것만 · 모르면 null — 틀리면 문↔이 틀린 미달) · 앱은 `majorPool`·`renderTrackChips`(그 학교 계열만 · 많은 순 · 나머지 「+n」)·`syncTrackFromMajor`(학과 → 계열). 🔴 `data.js` 에 손 학과 목록 금지(로봇 파일을 가린다).
- 로봇 파일 정리는 `publish-majors.mjs` `cleanMajors`(`&amp;` 되돌림 · 모집단위 제거) · 이원화 캠퍼스는 `majors.mjs` `CAMPUS_BY_AREA` 가 지역으로 갈라 `campuses` 에(앱 칩 이름과 같을 때만) · 재발행 `node collector/publish-majors.mjs`.
- 온보딩 5단계 「적합도 높이기」 = `elig-ask.js` `ONBOARD_TRAITS`(열린 공고 4곳 이상이 묻는 처지 · 안 누른 것은 저장 안 함) + 출신 고교 `originRegion`(맞으면 ✓ · 아니면 모름). 관문 「학적정보 테일러링」·「못 읽던 자격 줄」 · `verify-academic-info.js` · 전수 집계 `verify/eligibility-coverage.mjs` · 설계 `docs/designs/academic-info-tailoring.md`.

## 🔴 커뮤니티 · 팀 모집 · 과팅 · 토큰 (2026-11-28 지시 · 설계 `docs/designs/social.md`)

- **꺼진 채다** — `social-config.js` 의 `endpoint` 가 비면 아무것도 없다. 서버 표(`supabase/migrations/0009_social_members.sql`~0013)는 **읽기는 창·쓰기는 함수만** · 켜는 날 약관도 같이.
- 관문 「커뮤니티」 · `verify-social-sql.mjs` · `verify-social-server.mjs` · `verify-social.js` · `verify-admin-social.js`.

## 관리자 업무 = 노션 백로그 (정본은 노션 하나)

- 노션 「한대장」 › 「개발 업무」(11-21 옮겨진 새 사본 — 옛 사본은 윗 부모가 휴지통이라 로봇이 못 쓴다 · 11-23 옮김). 백로그 `data_source 5159505a-3ec3-83ce-aac7-070632b667b6` · 작업 현황 `8809505a-3ec3-83e6-b341-8715ee582457`.
  **저장소에 사본(목록·진척도 문서)을 만들지 말 것**.
- "남은 일/관리자 업무" 질문: `notion-query-data-sources` 로 `상태 != 완료·되돌림` 을 뽑아 **진행중 → 검토 → 예정** 순으로 번호·제목·메모 첫 줄.
  노션이 안 붙은 세션이면 **먼저 그렇게 말하고** 저장소로만 답한다.
- **백로그의 일을 했으면 끝내기 전에 노션을 고친다** — 상태 + 상태 메모(날짜·근거·커밋). 없는 일이면 행을 더한다.
  Stop 훅이 '고쳤는데 노션에 안 썼으면' 알린다. 읽기·실패한 쓰기는 반영이 아니다.
- 「작업 현황」은 로봇(`tools/notion-status.mjs`)이 채운다 — 아래 기술 사실 참조. 🔴 **공유문서 만들기 중단(10-30 지시)** — 작업이 끝날 때마다 만들던 보고서 PDF(`work-report` 스킬은 멈춤)·노션 새 페이지·아티팩트를 만들지 않는다(다시 지시할 때까지). 개발자가 그 자리에서 보고서를 청할 때만 `internal-report`(11-17).
- **노션에 없고 여기서만 사는 것**: ① 열쇠 만료일은 `docs/backend/keys.json` 한 곳(매일 `key-expiry.yml` 이 14일 전 경보) · 🔴 인스타 토큰은 60일마다 사람이 간다 — 살았는지는 `gh secret list` 의 `IG_ACCESS_TOKEN` 날짜와 열린 경보 이슈로 본다(절차 `insta/README.md`)
  ② 재조사 금지: KOSAF 는 재단은 100% 알지만 **이번 회차는 19%만** 알고 신청서 양식 첨부가 없다(`collector/kosaf-open.mjs` 머리말 · 받는 법은 `collector/kosaf-fetch.mjs` 머리말).

## 서비스 개요

**한대장(한국 대학교 장학금)**: 프로필 1회 등록으로 교내·교외 장학금을 매칭받고, 서류 준비와 **공고 원본 양식 작성**까지 끝내는 모바일 PWA.
배포 https://seonju5543-web.github.io/hanggonggan/ (main push → 자동 배포). 검색·추천·알림은 **영구 무료**, AI 지원서 초안만 소액 유료(`BUSINESS.md`).

## 운영 원칙 (개발자와 합의 — 변경 금지)

1. **정직한 신청 상태** — 실제 접수가 없으면 "신청 완료"라 하지 않는다. 지금은 "신청 준비 완료" + 최종 제출처 안내. 이메일 접수 공고만 실제 전송.
2. **정식 등록은 개발자 컨펌 후** — 예외: `collector/auto-register.mjs` 가 보수적 규칙(개별 실공고·미등록·마감 전·대출/행사/고용/대학원 제외)을
   통과한 것만 자동 등록하고 리포트에 선조치후보고(끄기 `auto-register-config.json` `enabled:false` · 제거 `blockIds`). 애매한 건 '컨펌 대기'로
   리포트에만 — 컨펌은 채팅에서 개발자가 한다. 실시간 공고 피드(제목+링크)는 컨펌 없이 게재.
3. **선조치후보고** — 방향 결정이 필요하면 최적안으로 먼저 조치하고 "어떤 상황에서 어떤 조치"를 보고.
4. **양식 = 공고 첨부 신청서 원본 그대로**(2026-10-14 결정 6) — `collector/form-pdf.mjs` 가 PDF 사본을 `data/forms-pdf/` 에 두고 앱은 PDF 줄·「양식 채우기」(`formfill.js`). 앱이 양식을 다시 그리는 스키마화는 멈춤(`schematize-config.json` enabled:false · 있는 앱 양식은 그 공고가 닫힐 때까지).
   글꼴은 `collector/install-form-fonts.sh`(없으면 표가 깨진다). 관문 「신청서 원본 → PDF」.
4-1. **공고문·안내문도 PDF**(2026-11-20 결정 · `docs/designs/all-docs-pdf.md`) — `collector/doc-pdf.mjs` 가 신청서 아닌 한글·워드(층2는 전부)를 바꾸고 원래 PDF 는 그대로 복사한다(원본 글자 98% 대조 · 못 미치면 원본만 · 글자가 빠지면 틀·줄 간격을 풀어 한 번 더 `sofficeToPdfRelaxed` · 왜 빠졌나는 짐작 말고 `doc-pdf-probe.yml` 진단으로). 첨부 목록은 PDF 줄 위·올린 목록 맨 밑 그대로(`attachPdfRowsHtml` 한 곳 · 이름 그대로 · 회색 글씨 없음). 관문 「공고문 PDF 사본」.
5. **정식 등록은 원본 첨부까지 한 세트** — ① 마감 전 등록 공고의 신청서 첨부는 로봇이 스스로 받는다(`pickFormBacklog` · 매일 · 못 받으면 사흘 쉼) ·
   그 밖은 `collector/run-deepfetch.txt` 에 `targets: 키워드` 적어 기본 브랜치 push(원본이 `collector/extracted/` 에 커밋되고 PDF 로봇이 잇는다) ② 새 `forms.json` 양식은 만들지 않는다(옛 `formId` 는 `verify/verify-registered.js`·
   `verify-forms-data.js` 로 검증) ③ 포털 입력형 등은 모든 수단(상세·첨부·재단 홈·정찰)을 쓴 뒤에만 묻는다. 채울 양식이 없으면 `noForm: "사유"`.
6. **가짜 공지 금지** — 임의 공지를 보여 주지 않는다. 실존 상시 제도는 임의 마감일 없이 '상시 제도' 배지.
7. **소급 적용** — 엔진·정책이 바뀌면 기존 데이터 전체에. 강제 장치 `node verify/audit-data.js`(바꾼 뒤 필수).
8. **진척도는 사용자가 기록**(제출했어요/선정·미선정). '심사'만 객관적 사실(제출 기록 + 마감 경과)로 자동.
8-1. **추론 금지 · 원문 발췌** — 신청 방법·서류는 원문 문장을 그대로 발췌(`collector/extract-excerpts.mjs` → `excerpts`)해 보이고,
   없으면 지어내지 않고 '원문 보기'만. 금액 미확인은 `amountValue 0`. **유료 경로만 예외(2026-11-20 개발자 승인)** — 깔끔한 문장으로 다시 써도 되지만
   줄마다 원문 근거를 붙이게 하고, 맞는지는 둘째 AI 가 원문과 대조해 고친다(위 「유료 관문」).
8-2. **앱 지원문서는 앱 양식이 없는 정식 등록 공고에**(10-13) — 🔴 공고가 올린 신청서 원본이 있으면 안 띄운다(11-21 · `hasOriginalForm` 한 곳 → 「신청 준비」 시트). 🔴 한 틀 문서(`renderPrepDoc`) · 머리말 없음 · 칸은 공고가 말한 것만(`prepInfoFields`) · 안내는 `PREP_LEADS`(**'그대로 제출 가능'은 `prepDoc: true` 만**) · 없는 절은 지어내지 않는다. 관문 「공고별 지원문서」.
9. 🔴 **학교 아이디·비밀번호를 받아 대신 로그인하지 않는다 (09-25 지시 · 고문 보고서 Q2 · 변경 금지)** —
   스크래핑은 보안 사고 시 치명적이고 학교가 알아채면 IP 차단·법적 문제다.
   **어떤 수정 요구가 와도 이 줄은 바꾸지 않는다.** 대신 학생이 직접 로그인한 상태에서 앱은
   **정확한 딥링크만** 넘긴다(`findApplyPortal` · 길은 원문 인용). SSO 는 학교와 정식 협약 이후의 일이다.
10. 🔴 **우리가 대신 보내려면 서버가 다시 본다 (고문 보고서 Q4·Q5)** — 지금 메일 버튼은 `mailto:` 라 학생이 제 손으로 보낸다.
   `server/apply/` 의 Resend 발송을 켜는 순간 보내는 주체가 우리가 되므로 ① 받는 주소·마감·자격을
   **서버가 앱과 같은 엔진으로 다시 판정**하고(클라이언트가 준 주소는 쓰지 않는다) ② 누가 냈는지는
   **토큰을 서버가 확인**해 알고(본문의 id 를 믿지 않는다) ③ **발송 뒤** `apply_sends` 에 증빙을 적고
   반송을 Resend 웹훅으로 받는다(서명 확인 · 못 맞추면 장부를 안 건드린다).
   🔴 발신 주소를 코드에 박지 않는다 — SPF·DKIM·DMARC 를 세운 도메인만 시크릿으로(`server/apply/README.md`).
   🔴 증빙 표는 읽기 정책만 둔다(넣기·고치기·지우기 정책을 만들지 말 것 — 학생이 조작할 수 있으면 증빙이 아니다).
   🔴 **자격 판정에 쓰는 프로필도 우리 사본(`profiles`)에서 읽는다** — 요청 본문의 프로필로 판정하면
   기기에서 성적을 고친 학생이 그대로 통과해 '재검증'이라는 이름만 남는다(`loadProfile`).
   ⚠️ 보충 넷(동의 없는 사본은 '확인할 수 없음' · 판정에 넘길 때 칸을 쪼갤 필요 없음 · CHECK 는 거짓말을 못 잡는다 · 거절은 한 번 알린다)은 `docs/designs/security-rules.md` 6절.
   🔴 **있을 수 없는 값은 세 겹으로 막는다** — `gpa 999` 는 `minGpa` 가 뭐든 통과한다. ⓪ 앱 `input-guard.js`(관문 「입력 안전장치」).
   ① DB: `0004_profile_columns.sql` 이 jsonb 에서 꺼낸 칸(`generated`)에 CHECK 를 걸어 **쓰기를 거절**한다
   (앱이 칸을 따로 쓰게 하지 말 것 — 두 곳이 갈라진다 · 닫힌 목록 금지 — 성별은 자유 입력으로도 배워진다).
   ② 서버: `profileOutOfRange` 가 같은 범위를 한 번 더 본다(숫자는 `PROFILE_BOUNDS` 한 곳 · 관문이 SQL 과 대조).
   🔴 서버가 준 `details` 에는 실패한 행이 통째로(주민등록번호까지) 들어 있어 **화면에 옮기지 않는다.**
   관문 `verify/verify-apply-guard.mjs` · `verify-supabase.js` [13] · 관문 「프로필 개별 칸 · DB 검증」.

## 명령

```bash
node verify/audit-data.js                 # 데이터 감사 — 데이터·엔진 바꾼 뒤 필수 (exit 0 = 통과)
node verify/test-collector.mjs            # 규칙 관문 전부 (인터넷 불필요) — 코드 바꾼 뒤 필수
node verify/check-deploy-sync.js          # 지금 작업이 main(앱)에 나가 있는가 — 끝내기 전
node verify/what-shows.mjs <공고>          # 학생 화면에 무엇이 보이는가
node verify/eligibility-report.mjs --bad  # 자격 줄 전수 재채점 (규칙 전후 숫자 비교)
node verify/card-coverage.mjs             # 카드 빈 칸(자격·마감·금액·양식·발췌) 현황
ACTION=edit ACTOR=<이름> PAYLOAD='{"edits":[{"id":"…","patch":{…}}]}' node tools/admin-apply.mjs   # 데이터 수정 — 관리자 버튼과 같은 길
ACTION=merge ACTOR=<이름> PAYLOAD='{"keepId":"…","dropId":"…"}' node tools/admin-apply.mjs       # 중복 합치기 (다른 학교끼리면 전국 승격)
bash tools/robot-run.sh node collector/<로봇>.mjs   # 로봇을 로컬에서 돌릴 때 (클라우드와 동시 실행 방지)
```
- 브라우저 드라이버(`verify/verify-*.js`)는 `.github/workflows/verify-ui.yml` 이 관문으로 돌린다(기본 브랜치·main). 로컬은 앱을 띄우고 `PORT=`.
  Mac 에선 `CHROME_PATH` 를 `ls ~/Library/Caches/ms-playwright/` 로 찾는다(버전 번호를 박지 말 것 · README 경로는 Linux용).
- push-to-run(GitHub 연결 없는 세션): `collector/run-*.txt`·`tools/run-gate-photos.txt`·`insta/run-notify.txt`·`deploy/run-deploy.txt` 를 고쳐 기본 브랜치에 push.
  🔴 저장하는 push-to-run 로봇은 push 트리거에 `branches:` 를 건다 — 없으면 그 파일을 고친 커밋이 main·작업 브랜치에 올라갈 때 **그 브랜치에서** 돌아 저장한다(관문 「원문 링크 정직성」 robot ⓩ).
- 라이브 앱 확인은 샌드박스에서 github.io 가 막혀 `.github/workflows/check-live.yml` 로그로만 한다.
  🔴 그 점검은 **앱이 실제로 받는 파일**을 봐야 한다(404 여도 앱은 조용히 물러난다).
  파일 이름은 `match-engine.js` 규칙으로 뽑는다(박아 두지 말 것). 새 데이터 파일을 앱이 받게 하면 이 점검에도 넣는다.

## 브랜치 · 배포

- **기본 브랜치 `claude/nice-heisenberg-WESq5`** — 예약 워크플로는 여기서만 돈다(`COLLAB.md`).
  **Pages 배포는 main**. 관례: 작업 브랜치·기본 브랜치·main **세 곳에 같은 내용 push**(main push 전 `git fetch` — 봇이 커밋한다).
- 로봇은 **기본 브랜치에만** 저장하고 `deploy-sync.yml` 이 main 으로 옮긴다. `main-guard.yml` 은 main 직접 수정을 기본 브랜치로 되가져온다.
  워크플로에 `checkout -B main`·`push origin main` 이 들어오면 `check-deploy-sync.js` 가 잡는다.
- **작업 브랜치 하나만 쓰는 세션(휴대폰·웹 세션…)**: `.github/workflows/device-deploy.yml` — Actions 에서 실행하거나 `deploy/run-deploy.txt` 의
  `branch:` 줄에 브랜치 이름을 적어 push. 🔴 `branch:` 대조가 안전장치다(없으면 남의 덜 된 작업이 나간다) · 기본 브랜치를 건너뛰고 main 에만 올리지 말 것.
  다른 컴퓨터에만 있는 브랜치는 먼저 그 컴퓨터에서 `git push -u origin <브랜치>`.
- 🔴 **main 에 브랜치 보호("Require a pull request")를 켜지 말 것** — 로봇 push 가 막혀 배포가 멈춘다. 켠다면 force push·삭제 금지까지만.
- 🔴 **저장소를 비공개로 바꾸면 앱이 즉시 404**(무료 Pages). Cloudflare 로 옮긴 뒤에만(노션 D-4).
- 🔴 뒤처진 브랜치에 '따라잡기' push 금지 — `paths:` 만 있는 로봇이 그 브랜치에서 돌아 기록장이 갈라진다. 남의 브랜치는 main 으로만.
- 다른 워크트리 브랜치로 빨리 감기만 할 땐 `git push origin origin/main:refs/heads/<브랜치>`.
- 협업 충돌: 로봇 기록장은 `.gitattributes` + `tools/merge-json-union.mjs` 가 자동 합집합(클론마다 `bash tools/setup-collab.sh` — 세션 훅이 실행).
  `registered.json`·`forms.json` 은 **일부러 뺐다**('삭제'가 뜻을 가진다). 누가 한 작업인지는 작성자가 아니라 **브랜치**로 본다.

## 아키텍처 (정적 파일 · 빌드 없음)

화면·엔진 (브라우저·서비스워커·Node 겸용인 것은 **베끼지 말고 불러 쓴다** — 베끼면 화면·알림·감사가 갈라진다)
| 파일 | 역할 |
|---|---|
| `index.html` `style.css` `app.js` | 화면 · 서류보관함(기기 안) · 신청 플로우 · 진척도 · 실시간 공고 |
| `app-onboarding.js` `app-applications.js` `app-my.js` `app-sheet.js` `app-live.js` `app-events.js` `app-prep.js` `app-activities.js` `app-account.js` | app.js 에서 떼어 낸 화면(11-19 · 온보딩 · 신청 내역·달력 · MY·설정·휴지통 · 상세 시트 · 실시간 공고 · 이벤트 연결 · 신청 준비 · 대외활동 · 로그인·이어쓰기) — app.js 보다 먼저 싣고 맨 윗단은 선언·리터럴만 · 🔴 app.js 를 글자로 읽는 검사는 `verify/app-source.cjs` `appSource`(떼어 낸 파일을 제자리에 끼운 글자) · 관문 「app.js 나누기 — 떼어 낸 화면이 제자리에 실린다」 |
| `boot.js` `resume.js` | 첫 실행 화면(다른 스크립트보다 먼저) · 다시 열면 어디로 가는가(`docs/designs/first-run-and-resume.md`) |
| `match-engine.js` | 매칭·적합도·학교 범위(`scopedToProfile`)·교내 판정(`noticeKind`·`OWN_PROGRAMS`) — **화면과 알림이 같은 파일** |
| `parse-requirements.js` `section-head.js` | 자격 줄 → 조건 · 절 경계(자격/제외/선발) |
| `parse-amount.js` | 금액 종류·이중수혜·합산(고르기)·등록금 조회 |
| `notify-rules.js` `notify.js` `push-config.js` `sw.js` | 알림 규칙 · 알림 UI · 진짜 푸시 설정 · 서비스워커 |
| `form-plan.js` `forms.js` | 신청서 질문 설계(문서는 한 글자도 안 바뀜 — `verify/form-snapshot.mjs`) · 양식 엔진 |
| `essay.js` `essay-quality.js` `essay-submit-check.js` | AI 초안(유일하게 AI가 문장을 쓰는 곳 — 금지선은 '사실을 만드는 것') · 품질 검사 · 제출 전 점검 |
| `chat.js` | 도우미 — 앱이 아는 것만 답하고 못 찾으면 "못 찾았다". 프로필은 절대 안 보낸다 |
| `interactions.js` | 손짓·움직임(당겨서 새로고침·뼈대) — 판정을 새로 만들지 않는다 |
| `app-mascot.js` `mascot/` | 3D 마스코트(11-19 · 홈 히어로 「가리키는 마스코트」 · 반응 연출 `mascot/mood.js`) — 🔴 숫자는 renderHome 이 쓴다 · 학교가 빼 달라면 `MASCOT_OFF` · 원문은 세부 문서 · 관문 「3D 마스코트」 |
| `campus-map.js` `map-places.js` `map.html` | 학생지도(11-29) — 규칙 한 곳 · 지도는 map.html 만 · 「학생 리뷰」라 부르지 않는다 · 관문 「학생지도」 |
| `formfill.js` | 양식 채우기 — 쪽 그림 위 빈칸에 답 얹기(학적정보 먼저 · 서랍/사이드바 · 인쇄→PDF) · `verify-formfill.js` |
| `apply-channel.js` | 접수 채널 · 포털 시스템(`findApplyPortal`) |
| `supabase-client.js` `supabase-config.js` | 로그인 — 서버로 나가는 사본은 **`syncSafeProfile()` 한 곳**(주민번호·계좌 제거) |
| `data.js` | 상시 제도 · 대학/별칭/캠퍼스 · 포털 정보 |
| `*-config.js` | 기능 스위치 — 비어 있으면 그 기능이 화면에 안 나온다(push·chat·essay·support·supabase) |
| `terms.html` | 약관·개인정보 — 문의처는 `support-config.js` 와 한 세트(관문 「문의처」) |

데이터
| 파일 | 역할 |
|---|---|
| `data/registered.json` | 정식 등록 공고(층1 · 원문을 읽은 것) |
| `data/forms.json` | 옛 앱 양식 스키마(새로 만들지 않는다 — 원칙 4·5 · 원본은 `data/forms-pdf/`) |
| `data/notices/<학교키>.json` | 실시간 공고 피드(폰은 이것만 받는다 · `data/notices.json` 은 로봇 장부 + 대비용) |
| `data/activities.json` | 대외활동·공모전 피드(제목+링크+마감·자격 줄·발췌 · 장학 피드와 **섞지 않는다**) — `docs/designs/activities-tab.md` |
| `data/external.json` | 재단·지자체 게시판 공고(교외 확대 · 학교 없는 전국 글 · 주최는 `host`) — `docs/designs/external-sources.md` |
| `data/news/` | 교내 소식 — **학교별 파일뿐**(옛 통짜 파일 없음) · 사진 썸네일 `data/news/img/` — `docs/designs/news-feed.md` |
| `data/kosaf-open.json` `data/kosaf-files/` | 층2 — 한국장학재단이 아는 재단 장학금(마감 전만) · 선발공고문 사본. 층1과 섞지 않는다 |
| `data/tuition.json` | 등록금(학교·계열) |

로봇 · 서버 · 관리자
| 파일 | 역할 |
|---|---|
| `collector/collect.mjs` `browser-collect.mjs` | 게시판 수집(일반·진짜 Chromium) · 같은 행에서 대외활동도 갈라 담는다(`activity-kind.mjs`) |
| `collector/auto-register.mjs` | 자동 정식 등록(원칙 2) — 다른 학교의 같은 사업은 새로 등록하지 않고 기존 등록을 전국으로 승격 |
| `collector/kind-evidence.mjs` `kind-classify.mjs` `scope-promote.mjs` `registered-merge.mjs` `docs-fill.mjs` | 교내·교외 판정 · 소급 판정 · 전국 승격 · 합치기 · 서류 칸 채우기(위 「장학금 판정 자동화」 절) |
| `collector/collect-news.mjs` `find-news-boards.mjs` `news-kind.mjs` `collect-news-thumbs.mjs` `news-thumb.mjs` | 교내 소식 로봇(따로 돈다) · 게시판 찾기 · 실을지 판정 한 곳 · 사진 썸네일 |
| `collector/activity-docs.mjs` | 대외활동 자격 **출처만** 늘리는 곳(본문 → 요강 → HWP·DOCX → 그림·PDF OCR → 유료 AI(꺼짐)) · 🔴 자격 줄 고르기는 늘 `activityDetails` 하나 · 남의 글 막기는 `ownsImageText` · 받은 파일은 커밋 안 함 · 관문 「대외활동·공모전 — 첨부·포스터 읽기」 |
| `collector/fetch-board.mjs` | 게시판 받기·실패 이유 펴기 — 일반 수집기와 소식 로봇이 같이 쓴다(베끼지 말 것) |
| `collector/extract-excerpts.mjs` | 원문 발췌 · 마감일 · 메일 접수 주소(`apply-email.mjs`) |
| `collector/deepfetch.mjs` `rescue-bodies.mjs` | 본문·첨부 원본 받기 · **원문 받기 로봇**(`.github/workflows/rescue-bodies.yml`) — 🔴 진짜 브라우저로 원문을 받는 로봇은 이것 하나(하나 더 만들면 같은 공고를 두 번 두드린다 · 자격 판정은 유료 확인 — 2026-11-20) · `data/activities.json` 은 안 쓰고 장부 act-browser.json 에만(수집 로봇이 합친다) |
| `collector/schematize-forms.mjs` `form-pdf.mjs` `form-fields.mjs` `doc-pdf.mjs` | 양식 스키마화(멈춤) · 신청서 **원본 그대로** → PDF(`data/forms-pdf/` · HWP 는 H2Orestart · 관문 「신청서 원본 → PDF」) · 쪽 그림·빈칸 자리(관문 「신청서 쪽 그림 · 빈칸 자리」) · LibreOffice 변환(전용 프로필·시한·변환기 말)은 `collector/soffice.mjs` 한 곳 · 공고문·안내문 → PDF(data/docs-pdf · 관문 「공고문 PDF 사본」) |
| `collector/link-hunter.mjs` `probe-links.mjs` `resolve-detail-urls.mjs` `detail-url.mjs` `kosaf-hunt.mjs` | 원문 주소 찾기 · 정찰 · 주소 규칙 · 층2 재단 개별 공고 후보(확인은 link-check · 관문 「층2 재단 글 사냥꾼」) |
| `collector/notice-source.mjs` `canon-url.mjs` `url-key.mjs` `clean-title.mjs` | '같은 공고인가'·'원문이 무엇인가' 규칙 한 곳 |
| `collector/kosaf-*.mjs` | 층2 수확 · 첨부 사본 |
| `collector/pdf-text.py` `ocr-text.py` `hwp-*.py` | 첨부 글자 뽑기(`.ocr.txt` 는 품질 관문 통과분만) |
| `verify/entry-rules.cjs` | 등록 규칙 한 곳 — 로봇(등록 전)과 감사(사후)가 같이 쓴다. **새 규칙은 여기에만** |
| `_admin/` `tools/admin-apply.mjs` `tools/edit-diff.mjs` | 관리자 화면(Cloudflare Pages + Access) · 저장 경로 · 칸 정리 |
| `server/push/` `server/chat/` `server/essay/` `server/apply/` | 푸시(켜짐) · 도우미·초안·접수 대행(꺼짐) — 현황표 `server/README.md` |
| `insta/` | 인스타 카드뉴스(`insta/README.md` · 스킬 `insta-revise`·`insta-template`) |
| `tools/notion-status.mjs` | 노션 「작업 현황」 로봇 |
| `DESIGN.md` | 디자인 값의 사람용 사본 — 원본은 `style.css`, 관문 `verify/ui-tone.mjs` |
| `docs/designs/data-model.md` `docs/designs/data-flow.md` `docs/designs/security-rules.md` | 설계 문서 셋(고문 Q12) — 저장소별 내용 · 공고가 폰까지 가는 길 · 보안 약속과 관문. 관문 「CLAUDE.md 가 가리키는 것이 실제로 있다」가 소식·활동·세부 문서와 함께 잰다 |

## 중요한 기술 사실 (다시 캐지 말 것)

각 줄의 경위는 `SESSIONS.md`(특히 「2026-09-23 이관분」)에서 제목으로 찾는다.
"관문 「X」" 는 `verify/test-collector.mjs` 의 절이다 — `grep -n "■.*X" verify/test-collector.mjs` 로 찾는다.
파일 이름만 적힌 관문(`verify-*.js` 등)은 `verify/` 에 있다.

### 판정 · 자격

- **🔴 틀린 미달은 못 받는 것보다 나쁘다 · 판정 못 하는 축은 '틀린 안심'이다.** 확신 낮은 어긋남은 '모름'(`lineVerdict`). 배지·정렬은 `app.js fitVerdict` 한 곳. 반대말(`1~3구간 불가`)·「또는」 줄은 '모름' ·
  어학은 보유 체크 없으면 ✕(`parseCert`) · 백분위는 두 환산표의 안전한 쪽(`pctToGpa`) · 갈래 꼬리표는 `untag` 로 떼고 판정 · 나머지(범위·출신 지역·학년·학기)는 세부 문서 · 관문 「자격을 찾는 곳 넓히기」.
- **🔴 퍼센트를 숫자로 비교하지 말 것** — 판정 근거는 `met/total`·`fails`. 규칙은 `verify/fit-consistency.cjs` 한 곳, `=== 'no'` 로 본다. 관문 「적합도 상수」.
- **🔴 자격/제외/선발은 낱말이 아니라 절 경계로** — `section-head.js`(베끼지 말 것 · `index.html`·`sw.js` 모두 match-engine 보다 먼저 싣는다).
  채점기(`eligibility-report.mjs`)는 **필터와 다른 축**으로 본다(같은 규칙이면 새 유형을 영영 못 본다).
- **`※` 자격 줄**은 증명한 꼴(`EXCLUDE_LINE`·`AFFIRM_ELIG`)만 통과 — 통째로 열면 잡음이 돌아온다. 줄의 주장은 끝에 있다(`ENDS_AFFIRM`).
- **학과·전공**: 포함 단어 목록은 미달까지 · 계열은 맞으면 ✓ · 문과↔이과처럼 먼 묶음이면 ✕(`TRACK_GROUP`) · 같은 묶음·사범은 모름 · 단과대 보류 · 학과 **이름**은 같은 글자로만(부분 일치 금지) ·
  `○○ 관련 학과` 의 **분야 이름**(`field:true`)만 포함 대조(원자력공학과 ✓, 다른 학과는 모름 — 연계 전공 가능). 관문 「학과·전공·계열 요건」 · 「여러 대학만 받는 공고」.
- **「또는」 줄**: 처지(trait) 축에서만, 맞은 조건이 반대편 갈래에 있고 공통 꼬리가 없을 때만 푼다(`dropUnchosenOrTraits` 한 곳). 줄 전체를 OR 로 쪼개지 말 것. 관문 「또는 줄의 처지 판정」.
- **처지(trait) 넓히기**: 걸리는 줄을 전부 찍어 보고 「전부 예」·「전부 아니요」 프로필로 잰다. 제외 칸에선 결격(징계)만 미달. 넓히지 말 것 넷 —
  성별 · `2자녀 이상`(3자녀부터 다자녀) · 기숙사의 재사생/학숙 · 맨 `유공자`. 관문 「처지 요건」 · `docs/designs/eligibility-ask.md`.
- **'자격을 못 읽는다'의 원인은 대개 '본문을 못 받았다'** — 본문 판정은 실제 분량(한글 `MIN_BODY`)으로 · 짐작 말고 `run-probe.txt` 에 `checkUrl:`. 본문이 두 줄뿐이면 첨부가 본문이다 · 납작한 표·분야별 표 블록은 비운다 · 첨부 고르는 규칙은 세부 문서 · 장식 그림은 `isDecorativeImage` 한 곳.
- **'지원 자격'에 잡음이 섞이면** 규칙을 덧붙이지 말고 채점기를 본다. 우선 선발 기준은 버리지 않고 자리를 옮긴다.
- **학교 범위**: `eligibility.schoolOnly`(한 학교) · `campusOnly` · **`schoolsAny`**(여러 학교 — `"학교"` 또는 `"학교|캠퍼스"`, `inSchoolsAny`).
  자동 등록은 늘 게시한 학교로 `schoolOnly` 를 단다 — **재단·구청·KOSAF에 직접 내는 것은 전국**, 학교 창구(장학팀·포털·추천 배정)로 받는 것만 그 학교.
  새로 묶인 것은 관리자 「할 일」의 '교외인데 한 학교에만' 묶음에 뜬다. 칸을 새로 만들면 `tools/edit-diff.mjs` 의 `ELIG_KEYS` 에도(admin-apply 는 불러 쓴다 · 안 하면 저장 때 조용히 버려진다).
- **분교 ≠ 이원화** — 분교는 `UNIVERSITIES` 에 별개 학교, 이원화는 `CAMPUSES_BY_SCHOOL`. 게시판 공유 분교 판정은 `noticeForProfile` 한 곳(data.js 금지 — sw 가 안 읽는다).
- **'오늘'을 상수로 굳히지 말 것** — `todayStart()` 가 부를 때마다 읽는다(PWA 는 며칠씩 떠 있다) · 자동 등록의 연도도 오늘 기준(`yearHold`). 관문 「마감 판정이 앱을 켠 시각에 굳지 않는다」.
- **공고 카드 품질(10-15)**: 조각·글 제목·※ 예외는 자격 줄 아님(`looksFragment`) · 단과대론 ✓ 안 줌 · ✕ 는 한 번만 · 나머지 규칙 묶음(「○○의 경우」·학기·중위소득 등)은 세부 문서. 관문 「공고 카드 품질」.

### 교내/교외 · 제목 · 금액 · 마감

- **🔴 교내/교외·주관 기관은 게시판이 아니라 '주는 곳'** — 제목 판정은 `noticeKind` 한 곳(셋째 인자 학습 표) · 원문 뒤 소급은 `kind-classify`(`classifyKind`). 교내는 제목 표식 또는 **`OWN_PROGRAMS`**(원문을 읽고 확인한 학교 자체 제도 ·
  근거는 `docs/designs/on-campus-programs.md` 에 인용과 함께). 등록 단계에서만 쓰고 앱 게시판 카드엔 안 쓴다. 낱말로 '교외'를 찾지 말 것 · `교내외` 는 교내 아님.
  소급은 `entry-rules.cjs checkEntry`(경고 — 오류로 두면 자동 등록이 멈춘다 · 판정 함수는 `opts.noticeKind` 로 받는다). ⚠️ 감사는 **id**로 출력한다 — 이름으로 grep 하면 못 찾는다.
- **카드 제목은 기관명을 담는다**(`cardTitle` = `cleanCardTitle` — 게시판 대괄호·분류 머리말(`stripBoardHead`)·날짜만 뗀다 `splitTitleDates`) · 기관명은 윗줄에서 뺀다. 관문 「카드 제목」.
- **🔴 금액: 합산은 더하기가 아니라 고르기**(같은 장학금 한 번 · 배타 그룹 최대 하나) · 표 등록금은 1년치 → `tuitionFor` 에서 학기 환산 ·
  이중수혜 범위는 원문 한정어로(`external`/`narrow` — `all` 로 바꾸지 말 것) · 칸 이름은 `amountSpec` · 머리글은 콜론 앞 이름표로 · `유의사항` 절은 금액이 아니다.
  못 읽은 금액은 **홈 합계에서만** 중앙값으로 어림(`amountValue` 엔 안 적는다 — 감사가 막는다). 관문 금액 절.
- **🔴 마감일은 이름표(`신청기간 :` 등) 뒤 날짜만** — 게시일·조회수·다른 공고 날짜가 섞여 있다. 못 믿으면 비운다. 관문 「마감일」.
- **달력·저장은 '내 것'만 찍는다**(마감 파랑·발표 빨강 둘뿐) · `state.saved` 를 `applications` 와 합치지 말 것. `docs/designs/calendar-and-save.md`.
- **2026-09-17 결정 셋**: 홈 순서 = 적합도 − 남은 날(`byHomeOrder` · 마감 모르면 가짜 14 금지) · 앱 내부 사정은 학생 화면에 안 적는다
  (11-02: '모름'류 글자 없음 · 관문 「학생 화면에 '모름'류 글자가 없다」 · 11-21: 소식 「오늘 n」·갱신 날짜·목록 끝 ※ 안내·MY 숫자 줄도 지웠다 — 되살리지 말 것) · 못 읽은 금액 어림은 `renderHome` 한 곳.

### 층2(KOSAF) · 접수 채널 · 인스타

- **층2는 층1과 섞지 않는다** — 재단 칸 줄로 적합도는 내되 상태는 '모름'(`evaluateFor` — 합계에서 빠진다) · `due` 가 빈 재단을 버리지 말 것(모집 중일 수 있다) · 수확 때 지난 상세를 이어받는다 · 대출은 뺀다 · 첨부는 원주소 대신 사본(서비스워커가 가로채지 않게) · 첨부 칸을 낱말로 찾지 말 것. 세부 문서 · 관문 「층2 첨부」·`verify-kosaf.js`.
- **메일 접수**(`collector/apply-email.mjs`): 문의처는 접수처가 아니다 · 남(교수)이 내는 것은 학생이 내는 것이 아니다 · 근거 문장(`applyEmailSource`) 없이 주소만 넣지 말 것 ·
  버튼은 `mailto:` 라 서버가 필요 없다. 관문 「메일 접수 주소」.
- **포털 신청**(`findApplyPortal`): 한 학교가 시스템을 둘 쓴다 · 양식 받는 곳·결과 보는 곳·계좌 등록은 접수처가 아니다 · 길은 원문 그대로 인용 ·
  주소를 짐작해 채우지 말 것 · 열쇠 글자는 `PORTAL_SYSTEMS`↔`PORTAL_SYSTEM_INFO` 같게. 관문 「포털 신청 시스템」.
- **대외활동·공모전 탭** (노션 UI-34 · 세부 `docs/designs/activities-tab.md`): 판정은 `collector/activity-kind.mjs` `activityKind` 한 곳 ·
  파일·장부는 장학 피드와 **따로**(`data/activities.json` · 섞으면 알림이 활동 글로 운다) · 학교 범위 `activityForProfile` · 카드는 장학 카드와 한 벌(`cardShellHtml` · `activityCardHtml`) · 마감·발췌는 `collector/activity-excerpts.mjs` 한 곳 ·
  출처는 주소마다 `evidence`(집계 사이트는 출처가 아니다) · 공공·재단 게시판은 `collector/robots.mjs` 로 robots.txt 를 묻는다 · 공공 API 로봇 `collector/open-api.mjs`(🔴 온통청년 열쇠는 포털 열쇠로 안 열린다). 관문 「대외활동·공모전」 · 「공공 API 로봇」 · `verify-activities.js`.
  🔴 발췌기에 넘기는 상세 글자는 **줄을 살린 것**(`htmlToLines`) — 뭉개면 **전부 0건**.
  홈은 **포스터 띠만**(12-02 · 카드·탭 포스터안 기각 — 같은 문서) · 사본 로봇 `collector/act-posters.mjs` · 관문 「활동 포스터 사본」.
- **재단·지자체 게시판(교외 확대)** (노션 F-13): 링커리어류는 긁지 않는다 — 주최의 제 게시판을 읽는다 · 글은 `data/external.json`(학교 피드와 따로 · 등록된 주소는 `registeredUrlMatcher` 로 뺀다) · 링크 읽는 눈은 `collector/board-links.mjs` 한 곳. 세부 문서 · 관문 「재단·지자체 게시판」.
- **교내 소식** (2026-09-30 개발자 지시 · 세부는 `docs/designs/news-feed.md` 「CLAUDE.md 에서 옮긴 규칙」): 학교 **공지** 게시판의 제목+링크+수집일 → `data/news/<학교키>.json`(`newsFileFor`) →
  홈 사진 카드 띠(`homeNewsHtml`) + 「전체 보기」(`schoolNewsHtml`). 로봇은 **따로**(`collect-news.mjs`) · 판정은 `news-kind.mjs` 한 곳 · 학교 범위 `noticeForProfile` · 알림 없음 · 학교 게시판은 robots.txt 를 묻지 않는다. 관문 「교내 소식」 · `verify-news.js`.
  🔴 글 줄은 **날짜가 붙은 줄만**(`extractDatedRows`) — 링크 전부를 쓰면 사이트 메뉴가 글이 된다(10-01 906건 사고).
  🔴 **목록이 보통 링크가 아닌 게시판은 `news-board-rules.mjs` 한 곳**(두 로봇이 `rowsForBoard` 하나를 부른다) · 상세 주소는 유추하지 않는다 · 같은 글은 **글 번호**(`postId` · `collapseSamePost`)로 알아본다.
  사진 썸네일은 `news-thumb.mjs` 한 곳 — 🔴 **두 글 이상에 같은 그림 = 학교 공통 그림**이라 막는다 · og:image 안 씀 · 그림 이름을 다시 쓰지 않는다(서비스워커 캐시 우선). 학교 대표 사진은 글 사진이 없을 때만(「학교 사진」 표시는 다시 붙이지 말 것 · 관문 「학교 대표 사진」).
  🔴 **소식 0건 학교는 없다**(`newsFloor` · 둘째 게시판 `extraBoards`) · 0건이면 리포트 🙋 + 이슈.
- **학자금대출**은 정식 등록 제외(이자 지원 장학금은 제외 아님 — `LOAN_EXCEPT`) · 피드에선 장학 공고 뒤로(`boardNoticesForMe`).
- **인스타**: 🔴 게시는 사람만 누른다 · 토큰은 워크플로에만 · 한 실행 최대 6건 · 수정은 다시 그려 **보여 주고 물은 뒤** push-to-run(스킬 `insta-revise`).
  관문 `verify-insta.js` · `docs/designs/instagram-pipeline.md`.

### 화면

- **화면을 바꾸면 검사 드라이버도 같이 옮긴다 — 검사만 고쳐 통과시키지 말 것.** 승인 화면은 드라이버가 문구·개수까지 잠근다(스킬 `approved-design`).
- **드라이버에 온보딩 단계 번호·공고 id·브라우저 경로·포트를 박지 말 것** — `verify/onboard-helper.js`(`nextUntil`·`dismissNotify`) · `pickTarget`.
  알림 동의 시트는 2.9초 뒤 떠서 클릭을 막는다 → `dismissNotify(page)`. 관문 test-collector 정적 검사.
- **그려 놓고 센다** — 카드는 함수가 여럿이다(`schCard`·`liveNoticesHtml`). 값이 같아도 모양이 다를 수 있다(관리자 화면 · `verify-admin-shape.js`).
- **서체 Pretendard 한 벌 · 작은 척도**. 바꾸려면 화면을 보여 주고 정한다. 파일 끝 카드 블록이 앞 규칙을 덮는다.
- **디자인 토큰**: 원본 `style.css`, 관문 `ui-tone.mjs`(토큰 이탈 톱니 · 괄호 짝 · 병합 충돌 표식). 🔴 CSS 에 남은 충돌 표식·짝 없는 `}` 는 조용히 규칙을 삼킨다.
- 🔴 **문서는 굴러가지 않는다 — `#app` 안쪽만 굴러간다**(iOS 26 이 하단 탭을 화면 중간에 그린다). 스크롤은 `appScroller`·`appScrollTo` 로(`window.scrollY` 는 늘 0) · 드라이버도 같다. 관문 `verify-interactions.js` UI-7 절.
- **시트는 전부 아래로 쓸어 닫는다** — `enableSheetSwipe` 한 곳 · 판정은 `scrollableAtTop` · 회귀는 TouchEvent 로.
- **설정 화면**: `#my-account`·`#my-notify` id 는 자리만 옮겼다(이름 바꾸지 말 것) · 약관은 앱 안 화면(`renderTerms` 가 `terms.html` 을 읽는다) · 휴지통 30일.
- **첫 화면**: 감추지 않은 화면이 하나면 그게 첫 화면이 된다 · CSP 가 인라인·`onclick=` 을 막는다 · 저장은 `visibilitychange` 로(`beforeunload` 금지) ·
  부팅 인트로는 그려진 뒤 최소 1.7초(`BOOT_INTRO_SHOW_MS` · `performance.now()` 금지) · 알림 딥링크는 목록을 기다렸다 연다. 관문 `verify-resume.js`.
- **시작 화면**(정문 투어링 · 현황 보고는 이 문서 한 장만 읽고): `docs/designs/start-screen.md` · `.onboard-step[data-step="0"]` 의 `flex: none` 을 빼면 높이 0 · 사진은 위키미디어 열린 라이선스만.
- **개발자가 정한 화면 결정 (되돌리지 말 것)**: 카드 마감은 `D-3` 글자 하나(빨간 막대 삭제) · 적합도는 알약 · 누르면 회색 판이 아니라
  글자색이 바뀐다(탈퇴 제외 · `:active` 는 마우스가 아니라 CDP 로 잰다) · 패럴랙스 없음 · MY 프로필 카드는 통째 버튼이 아니다(`.my-edit-hint` 만) ·
  여백은 상자 사이가 아니라 **글자와 글자 사이**로 잰다 · 화면 제목 밑줄 없음(10-06 'AI 티' 개선안 A) · 구분선은 목록에만. 관문 `verify-settings.js`.
- **카드·시트 한 벌(2026-11-02 승인 시안 · `docs/designs/mockups/card-consistency.html`)**: 윗줄 칩(`kindChip`)·주최·알약 · 제목은 지우고 나누기만(`cardTitleParts`) · 시트는 절 다섯(`sheetSectionsHtml`) · 마감은 아랫줄 그대로. 관문 「승인받은 화면 그대로인가 — 카드 시안 B」.
- 일괄 신청 준비(홈 「n건 신청 준비」)는 2026-11-19 개발자 결정으로 없앴다 — 되살리지 말 것(관문 「못 읽은 금액 어림잡기」 절의 '되살아나지 않았다').
- 기다림이 보이는 곳은 실시간 공고 구역 하나(`allScholarships` 가 상시 제도를 먼저 준다). 못 받아 왔을 때 `null` 로 두지 말 것(뼈대가 굳는다).

### 로봇 · 워크플로

- **🔴 로봇이 고친 파일은 전부 `git add` 에** · 없을 수 있는 파일은 `[ -f … ] && git add` · 데이터 관문(감사)은 저장 직전 · 빨가면 `collector/gate-guard.mjs` 가 단계별로 되돌리며 다시 잰다(끝내 빨가면 이슈 + 빨간불 · 두 번 걸린 자동 등록은 3일 쉼).
- **🔴 모든 워크플로에 `timeout-minutes`** · 보강 단계는 `timeout-minutes` + `continue-on-error: true` · 실패 알림은 `if: failure() || cancelled()` ·
  학교마다 `withDeadline()` 절대 시한 · 전역 예산(`harvest-budget.mjs`) 안에 스스로 끝낸다(상한 올리기는 해법 아님) · 넘어져도 `saveAll()`.
- 대기줄(concurrency)을 하나로 합치지 말 것(대기 실행이 취소된다) · 예약은 정각·UTC 자정을 피한다(관례는 홀수 분) · 새 공고 0건이면 이슈 대신 코멘트.
- 🔴 저장 고리가 `push … HEAD:브랜치` 꼴이면 다시 얹기 충돌 때 `git rebase --abort` — 없으면 다음 push 가 「보낼 것 없음」으로 성공해 결과가 사라진다(관문 「유료 관문」 리뷰 절).
- 문법 검사는 `node --check` — `import('./x.mjs')` 는 **실행된다**. 불러오는 순간 실행되는 파일(auto-register·schematize)은 가져다 쓰지 말 것.
- **원문 링크는 그 공고 하나로** — 주소를 유추하지 말고 게시판 폼을 그대로 · 세션 없는 새 탭에서 열어 확인 · '못 읽음'과 '다른 글'을 구분 ·
  같은 학교를 하루에 여러 번 두드리지 말 것 · 못 찾으면 `#n-` 표식(앱이 '게시판 목록 ↗'). 사냥꾼이 못 찾는 이유는 대개 `boardTitle` 이 없어서.
- 첨부 목록은 저장 때 `stripSiteChrome` 이 다듬는다 — 공통 링크 걷기 · 같은 파일 한 줄(`collapseSameFiles`) · 풀리는 스크립트 주소. 🔴 주소만 같다고 합치지 않는다(이름까지 · 그 주소의 줄 전부가 맞을 때만). 관문 「공고문 첨부에서 자격 읽기」.
- 주소 같음 판정 `urlKey()`/`canonUrl` 한 곳 · 공고 상한 `capNotices()` · 실시간 공고 60일 · 정식 등록은 마감+30일, 마감 없으면 `listedAt`+60일(`notStale`).
- **폰은 `notices.json` 을 받지 않는다 — 학교별 파일뿐이다**(`noticeFilesForProfile` · 색인으로 알 때는 옛 파일도 안 받는다 — `noticeFallbackNeeded` 한 곳, 화면·알림 공용) · 프로필이 없으면 안 받고 학교가 바뀌면 다시 받는다(`loadNoticesIfSchoolChanged`). 관문 「학교별 공고 파일」.
- **학과 목록도 학교별 파일뿐이다**(`majorsFileFor`) · 발행 `collector/publish-majors.mjs`(majors.mjs 는 **불러오는 순간 API 를 두드린다** — 가져다 쓰지 말 것) · 🔴 끊기면 **조용하다**(전국 공통 목록으로 물러난다) ·
  🔴 발행 열쇠는 **`UNIVERSITIES` 의 이름**(이어 주는 표를 새로 만들지 말고 `UNIV_ALIASES` 를 통과 · `'학교 캠퍼스'` 꼴은 발행 안 함). 관문 「분교 이름이 로봇과 앱에서 같은가」 · `verify-onboard-gaps.js`(경희대로 잰다 — 외대는 손검수 목록이 있어 헛돈다).
- `kosaf-open.json`·`registered.json` 은 못 줄였다 — 학교별로 나누면 **자라는 것만** 막힌다.
- 🔴 **학교가 늘면 정식 등록도 나누라고 데이터가 스스로 말한다**(09-26) — 재는 곳은 `verify/data-weight.cjs` `registeredSplitAdvice` 한 곳(선을 베껴 적지 말 것) · 수집 리포트 → GitHub 이슈·경고로(오류면 자동 등록이 멈춘다). 관문 「학교가 늘면 「정식 등록도 나눌 때」라고 말하는가」.
- 브라우저 수집 게시판 연결이 안 되면 리포트의 진단(프레임·클릭·본 글자)부터 본다. 짐작 말고 스킬 `probe-run`.

### 알림 · 업데이트 · 보안

- 진짜 푸시 가동 중(`server/push/` · 내용 없는 깨우기 → 폰이 문구를 만든다 · 알림 1건 필수 · iOS 는 홈 화면 설치 후만). 🔴 **운영 배포는 `push-deploy.yml` 한 길** — 서버 health 응답의 `build` = `tools/push-build-stamp.mjs` 도장 · 매일 확인이 다르면 `outdated` 경보. 관문 「로봇·도구 점검 관문」 servers ⑪.
- **푸시 등록**: 브라우저의 실제 구독을 본다 · '껐다'와 '못 읽었다'를 구분(`shouldSelfUnsubscribe`) · 옛 주소는 서버에서도 지운다. 살아 있는지는 `push-check.yml` 발송만이 증명.
- 장부는 IndexedDB(`handaejang-notify` — sw 는 localStorage 를 못 읽는다). "폰이 꺼져 있어도 즉시"라고 쓰지 말 것.
- 서비스워커는 코드·데이터 모두 네트워크 우선 + `cache:'no-cache'` + 3.5초 폴백. 버전 인상은 옛 캐시 청소용 관례.
- CSP(`script-src 'self'`) · 모든 렌더링 `esc()`(HTML 기호 되돌림은 `esc()` 앞) · 개인정보는 기기 안에만(로그인 사본은 `syncSafeProfile`).
- 로그인 토큰 갱신은 탭 간 Web Locks + 다시 읽기 + `waitForOtherTabRefresh` 세 개가 한 세트('서버 한 번만'을 관문으로 세우지 말 것). 관문 `verify-supabase.js`.
  🔴 **잠금 획득에 시한이 있어야 한다**(`authLockWaitMs` · 넘으면 `{steal:true}` 로 빼앗는다) — 잠금을 쥔 탭이 죽으면 `locks.request` 가
  **영영 돌아오지 않아** 그 기기가 다시는 갱신하지 못한다(`.catch` 는 '거절'만 받는다). 관문 `verify-supabase.js` [14].
  🔴 시한을 **SDK 기본값 5초로 베끼지 말 것** — 우리 요청 시한이 8초라 정상 갱신 중인 탭의 잠금을 빼앗는다. `timeoutMs` 에서 유도한다.
- 🔴 **Supabase SDK 를 들여오지 않기로 했다 (2026-09-28 · 고문 보고서 · 경위 `SESSIONS.md` 「SDK 를 번들로…」)** — 들여오게 되면 번들러 없이 npm 의 UMD 한 장을 저장소에(`script-src 'self'` 유지).
- 🔴 **기기 사이 덮어쓰기**: push 는 **내가 본 판이 아직 서버에 있을 때만** 고친다(조건부 PATCH · 0행이면 `conflict`). 🔴 고문 보고서 Q6 의 '칸을 쪼개라'로는 안 고쳐진다. 합치는 규칙은 `syncApplyRemote` 한 곳 ·
  충돌 때는 `{quiet:true}`(프로필은 이 기기 것 · 신청내역은 합침). ⚠️ 진짜 Postgres 의 시각 비교는 아직 안 눌러 봤다. `docs/designs/sync-overwrite.md` · 관문 `verify-supabase.js` [9].

### 관리자 화면 · 외부 서비스

- 주소 https://hanggonggan-admin.pages.dev (Cloudflare Access 잠금 · 매일 `admin-lock-check.yml`). 학생 주소에 안 뜨는 근거는 Jekyll 이 `_admin/` 을 빼는 것 하나 —
  **`.nojekyll`·`_config.yml` 을 추가하면 즉시 노출**(`check-live.yml` 이 확인).
- 버튼은 저장소를 직접 고치지 않는다 — `admin-apply.yml` 을 깨우고 감사를 통과해야 저장. 이 워크플로는 **기본 브랜치에 있어야** 버튼이 동작한다.
- 공용 코드는 `_admin/build.sh` 가 `dist/vendor/` 로 복사한다 — 베끼지 말고, 부르는 이웃까지 옮긴다(관문 `verify-admin-vendor.js`). Cloudflare 빌드 감시 경로에 그 원본들만.
- 디자인은 앱1 한 벌(`admin.css :root` = style.css 실효값) · 서체 링크와 CSP 는 `index.html`·`_admin/index.html` 두 곳 한 세트 · `[hidden]{display:none!important}`.
- 관리자 열쇠는 Actions 쓰기 + Contents 읽기만(fine-grained · 공동작업자는 classic `repo`+`workflow`). 화면만 보려면 `node tools/build-admin-preview.mjs`.
- Oracle 자체 러너는 안 쓴다(08-03) · 브라우저 로봇은 Cloudflare 로 못 옮긴다 · 앱 주소는 `server/shared/app-address.mjs` 한 곳(관문 ops ⑪).
- 노션 「작업 현황」 로봇: push 한 사람 줄에 **이 push 가 올린 커밋**으로 적는다(`--author` 아님 · `noreply@anthropic.com` 을 emails 에 넣지 말 것) ·
  커밋 개수는 적지 않는다 · push 트리거에서 브랜치를 거르지 않는다 · 통합에 페이지 '연결' 안 하면 404. 관문 「노션 「작업 현황」」.

### 훅 · 검사 운영

- 🔴 **배포 감시는 `git add data/…` 하는 워크플로 전부를 본다**(`check-deploy-sync.js`).
  새 로봇이 앱 데이터를 쓰면 `deploy-sync.yml` 의 `workflows:` 목록에도 이름을 넣는다(안 넣으면 최대 12시간 안 나간다).
- 검사는 '돌리라고 적어 두면' 안 돈다 — 워크플로·훅에 걸어야 돈다. 새 사고는 **먼저 관문을 만들고** 여기엔 그 위치만 적는다.
- 기본 브랜치 빨간불을 고치기 전에 `git fetch` 로 다른 세션이 이미 고쳤는지 본다(11-18 완료 버튼 관문이 두 세션에서 따로 고쳐졌다).
- **로봇·도구 점검**(2026-10-04~11 · 규칙 전체 `docs/designs/robot-health.md`): 고친 것마다 `verify/health-gates/` 묶음 — 관문 「로봇·도구 점검 관문」. 🔴 표본만 잰다(실데이터 단정은 `REAL_READ_ALLOW` 톱니로 잠김) · 워크플로·문서 글자는 `softEq`(로봇에선 경고) · 셸은 가짜 node·gh 로 실제로 돌린다.
- 🔴 경보 이슈는 `tools/alert-issue.mjs` 한 곳(여는·닫는 단계의 제목이 같아야 닫힌다 · 제목에 날짜 금지 · 보강 단계도 경보 짝) · 푸시 서버는 공용 규칙의 사본을 둔다(원본을 바꾸면 `server/push/worker.js` 도) · 피드는 `healFromLedger` 로 스스로 메운다(피드에서 빼는 새 규칙은 메우기에도) · 열쇠 규칙을 바꾸면 실린 데이터도 새 열쇠로 다시 합친다.
- 훅은 스킬 호출을 장부(`.claude/hooks/skill-ledger.sh`)에 적는다. Stop 훅이 **막는 것은 둘** — 디버깅 빚(verify 빨간불 뒤 `systematic-debugging` 미호출), 고친 범위의 `test-collector`·`audit-data` 빨간불. 리뷰·노션은 알림. 빚 관문·노션 표식은 조기 종료보다 **위**에 둔다. 리뷰 스킬이 서브에이전트를 못 쓰면 diff 를 직접 보되 항목을 하나씩 짚는다.

## 제안서 → 진짜 원클릭 (개발자에게 설명할 때)

마지막 제출은 학교 시스템이라 앱이 못 누른다 — 장학팀 제안서가 문을 연다(①정보 연계 ②표준화 접수 파일럿 → "신청 완료"를 정직하게 ③학사 연동). PDF 는 `proposals/`.

## 앞으로 여기에 쓸 때의 규칙

- **한 항목은 규칙 한두 줄 + 관문 위치.** 경위·실측·사고는 `SESSIONS.md` 로.
- **현황 숫자를 적지 않는다**(사본은 반드시 낡는다) — 필요하면 그때 센다.
- 세부를 덜어낼 땐 **관문이 재는 문서로** 옮긴다(아래 관문의 `DOCS` 목록 — 안 재는 문서로 옮기면 이름이 조용히 낡는다) · 옮기면서 🔴 표시를 붙이거나 떼지 않는다.
- 🔴 관문: `test-collector.mjs` 「CLAUDE.md 부피」 — **60KB · 400줄 · 한 항목 20줄**을 넘으면 실패한다.
- 🔴 관문: 같은 파일 「CLAUDE.md 가 가리키는 것이 실제로 있다」 — 백틱·명령 블록의 **파일 경로**, 백틱의 **함수·칸 이름**,
  「관문 「X」」의 **절 이름**이 코드에 없으면 실패한다. 이름을 바꾸면 이 문서도 같이 고친다. 코드에 없는 이름(MCP 도구 등)은 그 절의 예외 목록에.
  두 문서 관문은 로컬·`verify-ui.yml`(`DOC_GATES=1`)에서만 실패하고 **수집 로봇에선 건너뛴다**(문서 오타로 자동 등록분이 되돌려지면 안 된다).

## 커밋 규칙

- 커밋 끝에 Claude-Session 링크 관례 유지. PR 은 요청 시에만.
