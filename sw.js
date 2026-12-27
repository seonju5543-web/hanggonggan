/* 한대장 서비스워커 — 오프라인 캐시(PWA) + 알림 전달
   원칙: **설치된 앱은 지우고 다시 깔지 않아도 항상 최신이어야 한다.**
   - 앱 코드(html/js/css)와 데이터(data/*.json)는 '네트워크 우선' — 배포하면 다음 실행에 바로 반영된다.
     (예전엔 코드가 '캐시 우선'이라 아래 CACHE 버전을 손으로 올리는 걸 잊으면 설치된 앱에 영영 반영되지
      않았다. 사람 기억에 의존하던 이 구멍을 2026-07-31에 막았다.)
   - 그림·아이콘은 자주 바뀌지 않으므로 캐시 우선(빠른 실행).
   - 네트워크가 느리거나 끊기면 캐시로 즉시 폴백 — 오프라인 실행은 그대로 보장된다.
   - 아래쪽 '알림' 절: 앱이 닫혀 있을 때의 확인, 알림 클릭 처리, (미래) 서버 푸시 수신구. */
/* 버전 올릴 때 주의 (2026-07-31·08-01 두 번 겪음): 두 개발자가 각자 다른 작업을 하면서
   같은 번호로 올리는 일이 반복된다. v15도 v16도 양쪽이 따로 올려 '내용이 다른 같은 버전'이
   됐다. 합칠 때는 **둘 다보다 큰 번호로** 올려야 설치된 앱의 옛 캐시가 확실히 청소된다.
   v17 = 알림·진짜 푸시(선주) + 원문 링크 정직 표기(Josehyeon)를 합친 판. */
/* v59 = 자격 요건 발췌 수리(Josehyeon) + 신청서 질문 방식 최적화(선주)를 합친 판.
   양쪽이 각자 v58로 올려 또 부딪혔다 — 위 주석의 규칙대로 **둘 다보다 큰 번호**로 올린다. */
/* 🔴 v105 — style.css 를 고쳤으면 **여기도 올려야 한다** (2026-08-30에 두 번 빠뜨렸다).
   349f731·bd3f660 에서 CSS 를 고치고 이 번호를 안 올렸더니, 배포는 성공했는데
   설치된 앱은 옛 CSS 를 계속 내주고 있었다("아직도 각져 있어").
   네트워크 우선이라 결국은 반영되지만, 응답이 3.5초를 넘으면 캐시로 떨어지고
   그 캐시가 옛 판이면 그대로 옛 화면이 보인다. 번호를 올려야 확실히 청소된다. */
/* ⚠️ 두 작업이 같은 날 v151 을 각자 올려 부딪혔다 — 번호는 v152 로 올리고 **둘 다** 남긴다.
   번호만 맞추고 한쪽 파일 목록을 버리면, 버린 쪽 파일이 오프라인에서만 없어 앱이 죽는다. */
/* ⚠️ 두 작업이 같은 날 v172 를 각자 올려 부딪혔다 — 번호는 v173 으로 올리고 **둘 다** 남긴다
   (파일 머리말의 규칙 그대로). */
/* ⚠️ 오늘 여러 작업이 같은 번호를 각자 올렸다 — 번호는 올리고 **한 일은 다 남긴다**(파일 머리말 규칙). */
/* ⚠️ 또 부딪혔다 — 같은 날 네 갈래가 각자 번호를 달았다. 규칙대로 **번호는 올리고 한 일은 다 남긴다**. */
const CACHE = 'handaejang-v297';  /* v297 — 커뮤니티 남은 서버 몫(영입 제안의 역할 · 틀린 코드 상한 · 이번 달 셈 · 2026-12-27 · 커뮤니티는 꺼진 채)
   v296 — 대장님 작별 인사에서 지킬 수 없는 약속 「장학금 소식은 알림으로 챙겨 드릴게요!」 지움(2026-12-24 개발자 「글자 삭제해」 · chat-kb.js)
                                     v295 — 커뮤니티 재설계 R0~R11(2026-12-22~24 · social*.js · social.css · keyboard-fit.js — 커뮤니티는 social-config.js 가 비어 있어 여전히 꺼짐): 기준 인터페이스(위 글자 탭 셋 · 글·대화방은 #app 안 새 화면 · 확인·메뉴만 시트) · 다섯 분야 화면 · 공용 부품 · 최악 자료 다듬기
                                     v294 — 앱 전체 안내 글 정리(2026-12-07 · 해피토크 삭제·간결화): 깨우기 알림 본문 「우리 학교 · 내 조건 맞춤」 지움 · 알림 동의 시트·알림함·알림 토스트·제출 알림 본문 줄임(notify.js · notify-rules.js)
                                     v293 — 또 두 갈래가 각자 v292 를 달았다 — 번호는 올리고 한 일은 다 남긴다(12-05)
                                     v292 — 한양대 ERICA 학생 홈에 하냥이(mascot/part-6.js · 2026-12-05 개발자 지시 "끝나면 바로 배포해도 돼") · 수집 글의 &prime; 기호를 글자로 · v291 — 학생지도 목록 제목 갈래 이름만 · 카드 누르면 지도 확대 · 칩 줄 가로로만(12-05) · v290 — 홈 「나에게 맞는 대외활동·공모전」을 포스터 띠로(카드 석 장 뺌 · 포스터 사본 색인 data/act-posters.json)
                                     v292 — 두 갈래가 각자 v291 을 달았다 — 번호는 올리고 한 일은 다 남긴다(12-05)
                                     v291 — 학생지도 목록 제목 갈래 이름만 · 카드 누르면 지도 확대 · 칩 줄 가로로만(12-05)
                                     v291 — 커뮤니티 작업 브랜치와 병합(2026-12-04 · social*.js · social.css 는 social-config.js 가 비어 있으면 화면에 안 나온다)
                                     v290 — 홈 「나에게 맞는 대외활동·공모전」을 포스터 띠로(카드 석 장 뺌 · 포스터 사본 색인 data/act-posters.json)
                                     v289 — 학생지도 정보 늘림: 새 꼬리표(분위기·뷰·친절·주차·반려동물) · 알림용 꼬리표는 카드에서 뒤로 · 가게 시트에 가게가 올린 링크(map-places.js · campus-map.js · 2026-12-01) · 이전: v288 v288 — 학생지도 오류 고침: 카드를 눌러도 지도가 튀지 않음 · 이름표 겹침 없앰 · 지도 못 띄우면 알림 · map.html 콘솔 오류(campus-map.js · map-frame.js · map.html · 2026-12-01) · 이전: v287 v287 — 학생지도 핀 네이버처럼: 지도 위 순위 없음 · 겹친 곳은 숫자만 · 한 곳은 같은 핀 · 크게 확대하면 이름(map-frame.js · map.html · 2026-12-01) · 이전: v286 v286 — 대외활동 자체 제작 문서(승인 시안 12-01 · 활동 시트 「신청 준비 시작」 · 신청 내역에 활동 줄) · AI 문서가 있으면 장학금용 기본 절 셋 없음(forms.js · app-activities.js · app.js · 2026-12-01) · 이전: v285 v285 — 6-2 AI 클릭 질문: 맞춰 볼 자격 상자에 AI 질문 · 판정은 엔진이 모름으로 둔 줄만(match-engine lineVerdict · app-sheet) · 신청 준비 문서에 AI 절(forms.js aiDocFor · 2026-12-01) · 이전: v284 v284 — 학생지도 아래 판 끌기·핀 묶음·핀 누르면 그 자리 목록(네이버 지도처럼 · 2026-11-30) · 이전: v283 v283 — 학생지도 학생 화면 스위치 켬(map-config.js enabled:true · 2026-11-30 개발자 승인) · 이전: v282 v282 — 학생지도 스위치 끔(map-config.js enabled:false · 승인 전 학생 화면에 안 나온다 · 2026-11-29) · 이전: v281 v281 — 학생지도(campus-map.js · map-places.js · map-config.js · map.html · map-frame.js · 2026-11-29) · 이전: v280 v280 — 첨부 줄 전체가 링크(「열기 ›」·아이콘을 눌러도 PDF 가 열린다 · style.css · 2026-11-27) · 이전: v279 v279 — 서류 이름 줄이기는 끝 괄호만 · data.js docShortName 한 곳(체크리스트·서류 도우미·도우미 답·양식 엔진 · 「(서식3) 추천서(선택)」 이 빈 이름이었다 · 끝 「 .」 도 뗀다 · 리뷰 10·11차) · 괄호 하나로 된 조건 줄엔 보관함 칸이 없다(data.js slotForDoc · 2026-11-27 리뷰 10차) · 이전: v278 v278 — 대외활동 시트 「공고 안내」: 여덟 줄 규칙 그대로 · 같은 뜻 이름표 한 줄 · 이미 나온 문장은 묶기 전에(match-engine·app-sheet·app-activities · 2026-11-26 리뷰 3차) · 수집 글의 &emsp; 를 빈칸으로(app.js ENTITIES) · 이전: v277 v277 — 대외활동 유료 관문 화면(숨김 글 거르기·AI 카드 얹기 · 공고 안내 「문의」 자리 · 제목 대상 줄) — 옛 app-activities·app-sheet·match-engine 이 캐시에서 나오지 않게(켜기 전에 · 2026-11-26) · 이전: v276 v276 — 쓰던 양식 저장·이어서 쓰기 · 홈 그림 칸 한 줄(게시·광고 문의·학교 홈·종정시·e-class·도서관) · 게시 요청·광고 문의 한 화면(2026-11-22 · 작업 브랜치 eloquent-volta 합침) · 이전: v275 v275 — 마스코트 반응 연출(mascot/mood.js · 2026-11-22 · 화남·회장님 의자·이럴 수는 없어·졸기 등) · 이전: v274 v274 — MY 로그인한 판: 계정·메일·작은 빨간 글자 로그아웃(탈퇴는 설정 화면만) · 로그아웃은 서버를 기다리지 않고 바로 로그인 판으로(2026-11-22 은서) · 이전: v273 v273 — 소셜 로그인 뒤에도 MY 로그인 판이 로그인·회원가입으로 뜨던 것: 토큰 안의 사용자 번호로 로그인 상태를 안다(2026-11-21 은서) · 이전: v272 v272 — 보관함·신청 내역 줄에 갈래 칩(장학·교내 / 공모전·대외활동) · 신청 내역 달력에 장학금·대외활동 칩(2026-11-21 선주) · 이전: v271 v271 — 설치한 앱에서 PDF 를 열면 뒤로 단추가 있는 앱 안 보기(pdf-view.js · pdfjs/ · 2026-11-21 선주) · 이전: v270 v270 — Apple 로그인 버튼(2026-11-21 은서) · 이전: v269 v269 — 금액 상세는 「자격 요건 매칭」 하나(추정·어림은 「약」) · 매칭된 공고 줄은 안 연다(2026-11-20) · 이전: v268 v268 — 대장님 창 위에서 밀어도 뒤 화면이 올라가지 않게(대화 목록만 굴러감 · 2026-11-20) · 이전: v267 v267 — 홈 히어로 「가리키는 마스코트」(2026-11-20 승인 시안 · 안내 줄 넷 · 쓰던 신청서 띠 삭제) · 이전: v266 v266 — 대장님 키보드 자리 맞춤 다시(아이폰은 innerHeight 도 같이 줄어 첫 수리가 헛돌았다 · 2026-11-20 화면 녹화) · 이전: v265 v265 — 대장님 말귀·지식(chat-nlu.js · chat-kb.js · 공고 한 건의 칸 묻기) · 입력 칸 키보드 자리 맞춤(2026-11-20) · 이전: v264 v264 — 첨부 문서 PDF 통일(PDF 줄 위·올린 목록 맨 밑 · data/docs-pdf 건너뜀 · 2026-11-20) · 이전: v263 v263 — 3D 마스코트(app-mascot.js · mascot/ 엔진은 늦게 싣는다) · 홈 「n건 신청 준비」·일괄 준비 삭제(2026-11-19) · 이전: v262 v262 — app.js 나누기 9단계: 로그인·이어쓰기(동기화·계정 카드·로그인 시트)를 app-account.js 로(2026-11-19 · 글자 그대로 옮김) · 이전: v261 v261 — app.js 나누기 8단계: 대외활동·공모전 탭을 app-activities.js 로(2026-11-19 · 글자 그대로 옮김) · 이전: v260 v260 — app.js 나누기 7단계: 신청 준비를 app-prep.js 로(2026-11-19 · 글자 그대로 옮김) · 이전: v259 v259 — app.js 나누기 6단계: 이벤트 연결(bindEvents)을 app-events.js 로(2026-11-19 · 글자 그대로 옮김) · 이전: v258 v258 — app.js 나누기 5단계: 실시간 공고 구역을 app-live.js 로(2026-11-19 · 글자 그대로 옮김) · 이전: v257 v257 — app.js 나누기 4단계: 상세 시트를 app-sheet.js 로(2026-11-19 · 글자 그대로 옮김) · 이전: v256 v256 — app.js 나누기 3단계: MY 화면(보관함·설정·휴지통)을 app-my.js 로(2026-11-19 · 글자 그대로 옮김) · 이전: v255 v255 — app.js 나누기 2단계: 신청 내역 화면을 app-applications.js 로(2026-11-19 · 글자 그대로 옮김) · 이전: v254 v254 — app.js 나누기 1단계: 온보딩(첫 화면)을 app-onboarding.js 로(2026-11-19 · 글자 그대로 옮김) · 이전: v253 v253 — app.js 안 쓰는 상수 정리(SORT_KEYS·activityWhere · 2026-11-19) · 이전: v252 v252 — 안 쓰는 함수 정리(app.js otherManualDocs·autoDocs · notify.js pushReasonText · 2026-11-19) · 이전: v251 v251 — 입력 안전장치: 평점 999·출생연도 3000 같은 값은 칠 때부터 막는다(input-guard.js · 2026-11-17 HDJ-요청-2026-001 후속) · 이전: v250 v250 — 보호자 거주 줄의 「학생 주소 무관」을 예외로 읽지 않는다(2026-11-17) · 이전: v249 v249 — 알림 켜기: 일시 실패는 다시 시도 후에만 꺼짐(2026-11-17 은서) · 이전: v248 v248 — 인용은 통째로 싣거나 통째로 뺀다(2026-11-16 2차 리뷰 · 원칙 8-1): 금액 상세 원문·달력 줄 선발인원·초안 기간·층2 공고 안내 줄에서 「확인 필요」 마디만 잘라 보이던 것 · 이전: v247 v247 — '모름'류 글자 빼기 리뷰 보강(2026-11-16): 「어긋난 요건 없음」은 다 판정했을 때만 · 자격 못 읽은 공고 신청 안내 한 문장 · 달력·금액 상세·선정 줄·초안·문제 주소 이름에서 낱말 빼기 · 게시판 글로 간 공고도 알림(feedOnlyBoardRows) · 이전: v246 v246 — 학생 화면에서 '모름'류 글자 빼기(2026-11-15 · 개발자 결정 11-02): 모르는 금액·주관·기한·방법은 안 그린다 · 「자격 미확인」 알약 없음 · 기한·자격을 다 모르는 정식 공고는 게시판 글로 (기본 브랜치 v245 위에 합침) · 이전: v245 v245 — 공고 보관함 장학금·대외활동 칩(2026-11-16 은서) · 이전: v244 v244 — 장학 시트도 목록 점 없이·줄 간격 좁게(2026-11-15 은서) · 이전: v243 v243 — 장학 시트 「접수」 점 되돌림(점 빼기는 활동 시트만 · 2026-11-15 은서) · 이전: v242 v242 — 이용 횟수 세기(usage-report.js · 누가는 안 담고 카테고리별 합계만 · 2026-11-15 은서) · 이전: v241 v241 — 상세 시트 목록 점 삭제·줄 간격 좁힘·「더 보기」 줄 수 삭제(2026-11-15 은서) · 이전: v240 v240 — 초기화 창 안내 한 줄 삭제(2026-11-15 은서) · 이전: v239 v239 — 초기화할 때 서류 보관함·휴지통도 지울 수 있게(공용 기기 · 2026-11-15 은서) · 이전: v238 v238 — 앱 오류 수집 창구 켬(배포 주소에서만 · 2026-11-11 은서) · 이전: v237 v237 — 앱 오류 수집 창구(error-report.js · 2026-11-10 은서 · 스위치 errorReport 기본 꺼짐) · 이전: v236 v236 — 양식 채우기(2026-10-31 · 양식 5단계 첫 조각): 원본 쪽 그림 위 빈칸에 학적정보 먼저 얹기(formfill.js · 서랍/사이드바 · 인쇄→PDF) · 학과 자동추천은 캠퍼스 목록 뒤에 학교 전체 · 이전: v235 v235 — 학적정보 테일러링(2026-10-24 개발자 지시): 학교·캠퍼스에 맞춘 계열 칩·학과 목록(major-track.js) · 온보딩 「적합도 높이기」 클릭 질문 · 대외활동 탭 관심 관문 · 이전: v234 v234 — 공고 카드 품질(2026-10-15 세현): 틀린 미달·못 읽던 줄 판정 · 깨진 글자 · 「공고 안내」 골라 보이기 · 같은 줄 두 번 없앰 · 이전: v233 v233 — 신청 준비 시트 「원본 양식 그대로 보기」 줄 · 원본 PDF 는 서비스워커가 안 가로챈다 (2026-10-14 시안 A) · 이전: v232 v232 — 수집 글의 부등호 기호(≥ ≤)를 글자로 (2026-10-12 은서) · 이전: v231 v231 — AI 초안은 로그인 토큰을 실어 보낸다(서버 문지기) · 겹화살표 기호 (2026-10-12 은서 백엔드 2) · 이전: v230 v230 — 로봇·도구 점검(2026-10-04~11 · 기본 브랜치 v229 위에 합침): 푸시를 받았는데 알림 규칙 파일이 안 실렸어도 알림 1건은 띄운다(NOTIFY_RULES 를 typeof 로) · 카드 윗줄·포털 이름 정리 · 이전: v229 v229 — MY 문구 정리(작은 글씨는 상태·숫자만 · 설명 문장 걷음) (2026-10-10 은서) · 이전: v228 v228 — MY C안 구조(머리줄 + 메뉴 줄 넷 + 로그인 카드 · 안쪽 화면 내 정보·서류함·공고 보관함) (2026-10-10 은서) · 이전: v227 v227 — MY 보관함 접힘·로그인 MY 안·알림 스위치 하나 · 게시판 공고 3장+더보기 · 교내 소식 요약 (2026-10-10 은서 업무 분장 2차) · 이전: v226 v226 — 홈 그림 칸 6개(대외활동·공모전 추가 · 크기 축소) · 정렬 용어 통일 '등록 최신순' (2026-10-10 은서 업무 분장) · 이전: v225 v225 — 'AI 티' 정리 A·D·E·G·H: 제목 밑줄·카드 모름 표시·상세 게시판 표식·서류 ?·정렬 알약 (2026-10-06)
                                     v224 — 시작 화면: 켤 때마다 학사모 인트로 → 페이드 · 끊김 수리(덮개 밑 홈 다시 그리기를 모아 한 번에 · 첫 알림 확인·동의 시트는 덮개가 걷힌 뒤) (2026-10-04 개발자 지적) · v223 — 시작 화면: 오늘 처음 · 4시간 넘게 쉬면 학사모 인트로 + 걷힘을 페이드로 (2026-10-04 개발자 결정 · 기본 브랜치 v222 위에 합침) · v222 — 바로잡은 원문(관리자 data/link-fixes.json · 로봇 확인분)을 링크 이름 한 곳이 먼저 쓴다 (2026-10-04) · v221 — 원문 링크 정직성(v218 · 기본 브랜치 v220 위에 합침): 링크 이름을 source-link.js 한 곳에서 (층2 재단 홈페이지를 '원문'이라 부르지 않음 · 목록 안내 · 확인 필요 장부) · v220 — 대외활동 분야 줄이 옆으로 밀 때 위아래로도 밀리던 것 수리 (2026-10-03 개발자 신고) · v219 — 대외활동: 분야 칩 줄을 종류 칩보다 작게 (2026-10-03 개발자 지시) · v218 — 대외활동: 분야 칩 줄(종류 칩 아래) · 기타 = 분야 못 읽은 글 (2026-10-03 개발자 지시) · v217 — 홈: 그림 칸 숫자 배지를 동그라미로 · 구역 제목 위 선 넷 제거 (2026-10-03 개발자 지시) · v216 — 홈: 금액 아래 한 줄(#hero-sub)과 구획 설명 한 줄 제거 (2026-10-03 개발자 지시) · v215 — 홈 디자인 수리: 다크 색 누수 · 360px 히어로 · 히어로 숫자 중복 · 구획 설명 한 줄 · 죽은 히어로 CSS (2026-10-03) · v214 — 대외활동 북마크·달력 (2026-10-02) · v213 — 신청 내역: 결과를 적을 때까지 남김 (2026-10-02) · v212 — 신청 내역: 내려간 공고 안 보임 (2026-10-02) · v211 — 장학금 상세 맨 아래를 한 문단으로(마감 · 중복 수혜 · 문의 · 링크) (2026-10-02 CTO)
                                     v210 — 장학금 상세: 마감일·문의·원문 링크를 맨 아래 한 묶음으로 (2026-10-02 CTO)
                                     v209 — 홈 히어로: 버튼을 그림 칸 위로 · 그림 작게 (2026-10-01 CTO)
                                     v208 — 대외활동 자격·적합도 (장학과 같은 엔진·시트) (2026-10-01) · v207 — 대외활동 카드가 장학 카드와 한 벌 · 누르면 상세 시트 (2026-10-01) · v206 — 홈 히어로 시안 I4: 흰 바탕 · 그림 4칸 · 숫자 배지 (2026-10-01 CTO)
                                     v205 — 활동 카드 D-day·분야·원문 발췌 · 마감 임박순 (2026-09-29 4차 리서치)
                                     v204 — 대외활동·공모전 탭 (2026-09-25 · 노션 UI-34)
                                     v203 — 카드 제목이 기관명을 담는다 (2026-09-21 개발자 지시
                                     "공고 이름이 너무 축약되어 있음"). `장학생 (2026 하반기)` 처럼
                                     누구 것인지 모르던 제목을 되살리고, 대신 윗줄에서 기관명을
                                     뺀다 — 카드에 한 번만 나오되 그 한 번이 굵은 줄이다.

                                     v202 — 학교가 스스로 운영하는 장학 제도를 '교내'로 본다
                                     (2026-09-20 · match-engine 의 OWN_PROGRAMS). 경희대
                                     반영장학·우정장학 둘·경희꿈도전장학이 교외로 떠 있었다.
                                     ⚠️ 등록 단계에서만 쓴다 — 게시판 글 판정은 표식 그대로다.

                                     v201 — 처지(trait) 종류를 늘리고 넓혔다 (2026-09-19 ·
                                     물을 것이 있는 공고 18 → 27곳). 징계는 어느 칸에 있든
                                     결격이고(`TRAIT_DISQUALIFY`), 제외 칸에서는 그것만
                                     미달을 낸다. 물어서 답을 받은 성취는 ✓ 가 된다.
                                   v200 — 시작 화면이 정문 투어링(사진 3장 무작위 · 학교당 2.5초)이
                                     됐다 (2026-09-18 개발자 결정 · 노션 UI-3). 사진은 assets/gates/ —
                                     그림 규칙(캐시 우선)을 그대로 탄다.
                                   v199 — 「또는」 줄에서 처지 '아니요' 가 미달을 만들지
                                     않는다 (개발자 결정). `농어촌 출신 또는 기초생활수급자`
                                     가 기초생활수급자에게 미달로 떴다. 처지 축에만 · 맞은
                                     조건이 「또는」 반대편 갈래에 있을 때만 푼다.
                                   v198 — 학교가 제목에 `[교내]` 라고 **직접 적어 둔** 게시판
                                     글은 '교내' 칸에도 함께 뜬다 (개발자 지적 "실시간 공고 보니까
                                     교내에서 진행되는 거 있는데 교내탭에는 안 들어가져 있어").
                                     주최를 알아맞히는 것이 아니라 주최자가 적어 둔 글자를 읽는다 —
                                     표식 없는 글은 예전처럼 홈에만 남는다.
                                   v196 — '교내' 칸에는 **우리가 확인한 교내 공고만** 두고,
                                     학교 게시판 새 공고는 **홈**으로 옮겼다 (개발자 지시
                                     "어디에 게시되느냐가 아니라 어떤 재단이 주최하는가").
                                     누르면 게시판으로 나가는 동작은 그대로다.
                                   v195 — 실시간 공고 카드 첫 줄이 제목과 같은 말을 한다
                                     (개발자 지적 "교내공고에서 교내로"). `교내 공고` 로 못 박혀
                                     있어 제목이 `[공통][교외]` 인 공고가 교내로 떴다(27건 중 26건).
                                     누르면 학교 게시판으로 나가는 동작은 그대로다.
                                   v194 — '교내/교외'와 '주관 기관' 바로잡기 (개발자 지시 2026-09-18).
                                     교내는 표식이 있을 때만 · 게시한 학교를 주관 기관으로 적지 않는다.
                                     초안·제출처 안내·도우미가 '모름' 값을 학생에게 안 흘리게 같이 고침.
                                   v193 — 아이콘 버튼·뒤로 버튼의 **손가락 표적**을 44 로
                                     (개발자 결정 「충돌」 9 (b) · 2026-09-18). 보이는 모양은
                                     38×38 · 40×40 그대로고 안 보이는 덧판만 넓혔다.
                                   v192 — 네 갈래를 합쳤다:
                                     ① MY 「공통 서류정보」 아래 ~ 「서류 보관함」 빈 띠 줄이기 (v188 알림함 색·제출 서류 점 포함)
                                     ② 장학금 찾기 칩 둘 제거 — '우리 학교'를 '교내'에 합치고 '신청 가능만' 폐지
                                     ③ 자격 확인 도우미 — 못 읽은 자격을 공고 팝업 안에서 묻는다 (노션 AI-1)
                                     ④ 검색창 글자 17→16px · MY 「데이터 초기화」를 보관함 쪽으로 당김
                                   v197 — 자격 확인 도우미에 **처지(trait)** 를 붙였다: 프로필에 칸이
                                     없던 개인 사정(수상·혼인·재직·기숙사·검정고시·종교 등 열둘)을
                                     예/아니요로 묻는다 (노션 AI-1 · 개발자 지시) */

const ASSETS = ['.', 'index.html', 'style.css', 'boot.js', 'resume.js', 'interactions.js', 'app-onboarding.js', 'app-applications.js', 'app-my.js', 'app-sheet.js', 'app-live.js', 'app-events.js', 'app-mascot.js', 'app-prep.js', 'app-activities.js', 'app-account.js', 'app.js', 'formfill.js', 'map-places.js', 'map-config.js', 'campus-map.js', 'map.html', 'map-frame.js', 'post-request.js', 'ad-inquiry.js', 'school-links.js', 'pdf-view.js', 'apply-channel.js', 'data.js', 'forms.js', 'form-plan.js', 'essay.js', 'essay-config.js', 'essay-ask.js', 'essay-quality.js', 'essay-submit-check.js',
  'input-guard.js',
  'elig-ask.js',
  /* 학과 이름 → 계열 (2026-10-24) — 온보딩이 쓴다 · 빠지면 오프라인 온보딩에서 계열 칩이 여덟 개 전부로 물러난다(죽지는 않는다 · typeof 로 본다) */
  'major-track.js',
  'section-head.js', 'parse-requirements.js', 'parse-amount.js', 'match-engine.js', 'notify-rules.js', 'notify.js', 'push-config.js', 'support-config.js',
  /* 원문 링크 이름 한 곳(2026-10-03) — 빠지면 **오프라인에서** 이 파일만 없어 상세 시트·카드가 넘어진다.
     ⚠️ 장부(data/link-check.json)는 여기 넣지 않는다 — 없을 수 있는 파일이라 addAll 이 통째로 실패한다.
        장부는 다른 data/*.json 처럼 아래 네트워크 우선 길로 받는다(못 받으면 앱이 조용히 넘어간다). */
  'source-link.js',
  /* 대장님 말귀·지식(2026-11-20) — 빠지면 오프라인에서 대장님이 인사·사용법을 못 알아듣는다(chat.js 는 typeof 로 보고 넘어간다) */
  'chat-config.js', 'chat-nlu.js', 'chat-kb.js', 'chat.js',
  /* 커뮤니티(2026-11-28) — 빠지면 오프라인에서 index.html 이 부르는 이 파일들만 없어 콘솔 오류가 난다(화면은 social-config 가 비면 어차피 안 그린다) */
  'social.css', 'social-config.js', 'social.js', 'social-community.js', 'social-team.js', 'social-gating.js',
  /* 키보드 위에 화면 맞추기(2026-12-22 · 커뮤니티 재설계 R1) — 커뮤니티 글·방·쓰기 화면이 쓴다 · 빠지면 오프라인에서 이 파일만 없어 콘솔 오류 */
  'keyboard-fit.js',
  /* 로그인 — 목록에서 빠지면 **오프라인에서** 이 파일만 없어 앱이 죽는다.
     ⚠️ importScripts 에는 넣지 않는다: 서비스워커는 로그인을 모른다(푸시는 지금처럼
        기기 안에서 판단한다). 넣으면 서버에 붙는 경로가 하나 더 생겨 경계가 흐려진다. */
  'supabase-config.js', 'supabase-client.js', 'error-report.js', 'usage-report.js', 'terms.html',
  'manifest.json', 'icons/icon.svg', 'icons/icon-192.png', 'icons/icon-512.png'];
const NET_TIMEOUT = 3500; /* 이 시간 안에 응답이 없으면 캐시부터 보여주고, 받아온 최신본은 다음 실행에 쓴다 */

/* 알림 규칙은 앱 화면과 똑같은 파일을 쓴다 — 판단 기준이 두 벌로 갈라지지 않게 */
try { importScripts('section-head.js', 'parse-requirements.js', 'parse-amount.js', 'match-engine.js', 'notify-rules.js'); } catch (e) { /* 못 읽으면 알림만 비활성 */ }

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

/* 서버에 '바뀐 것 있나요?'를 반드시 물어보는 요청을 만든다.
   그냥 fetch만 하면 브라우저가 자기 캐시(GitHub Pages는 10분)를 그대로 내주기 때문에
   배포한 내용이 최대 10분, 상황에 따라 더 오래 안 보인다. no-cache는 매번 서버에 확인하고
   안 바뀌었으면 304(내용 없음)로 끝나므로 데이터도 거의 쓰지 않는다. */
function freshRequest(request) {
  try {
    return request.mode === 'navigate'
      ? new Request(request.url, { cache: 'no-cache', credentials: 'same-origin' })
      : new Request(request, { cache: 'no-cache' });
  } catch { return request; }
}

/* 네트워크 우선 + 캐시 폴백(시간초과 포함) */
function networkFirst(request, fallbackTo) {
  return new Promise((resolve) => {
    let settled = false;
    const finish = (res) => { if (!settled && res) { settled = true; resolve(res); } };
    const fromCache = () => caches.match(request).then((c) => c || (fallbackTo ? caches.match(fallbackTo) : null));

    const timer = setTimeout(() => { fromCache().then(finish); }, NET_TIMEOUT);

    fetch(freshRequest(request))
      .then((res) => {
        clearTimeout(timer);
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(request, copy)).catch(() => {});
        }
        finish(res);
      })
      .catch(() => {
        clearTimeout(timer);
        fromCache().then((c) => finish(c || Response.error()));
      });
  });
}

/* 캐시 우선(그림 등 잘 안 바뀌는 것) */
function cacheFirst(request) {
  return caches.match(request).then((cached) => cached || fetch(request).then((res) => {
    if (res && res.ok) {
      const copy = res.clone();
      caches.open(CACHE).then((c) => c.put(request, copy)).catch(() => {});
    }
    return res;
  }));
}

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  let url;
  try { url = new URL(e.request.url); } catch { return; }
  if (url.origin !== self.location.origin) return; /* 외부(폰트 CDN 등)는 브라우저에 맡긴다 */

  /* 🔴 **받아 둔 공고문 원본은 우리가 가로채지 않는다** (2026-09-12 — data/kosaf-files/).
     이유 둘, 둘 다 실제로 깨지는 길이다:
       ① 학생이 `target="_blank"` 로 여는 PDF·HWP 는 `mode === 'navigate'` 라 아래
          '화면 자체' 가지로 들어간다. 그러면 느린 회선에서 **3.5초 시한에 걸려
          index.html 이 대신 나간다** — 공고문을 눌렀는데 앱이 또 열린다.
       ② 네트워크 우선은 받은 것을 캐시에 넣는다. 공고문은 건당 0.2~2MB 라
          몇 개만 눌러도 폰 캐시가 앱 전체보다 커진다(오프라인에 쓸 것도 아니다).
     브라우저에 맡기면 둘 다 없다 — 내려받기는 브라우저가 원래 잘하는 일이다. */
  if (/\/data\/kosaf-files\//.test(url.pathname)) return;
  /* 신청서 원본 PDF 사본(data/forms-pdf/ · 2026-10-13)도 같은 이유로 — 새 탭으로 여는 PDF 는 navigate 라 index.html 이 대신 나간다 */
  if (/\/data\/forms-pdf\//.test(url.pathname)) return;
  if (/\/data\/form-pages\//.test(url.pathname)) return;   // 공고문에서 뗀 서식 쪽(2026-10-13)
  if (/\/data\/docs-pdf\//.test(url.pathname)) return;   // 공고문·안내문 PDF 사본(2026-11-20 · collector/doc-pdf.mjs)

  /* 화면 자체 */
  if (e.request.mode === 'navigate') {
    e.respondWith(networkFirst(e.request, 'index.html'));
    return;
  }

  /* 그림·아이콘 — 캐시 우선 */
  if (/\.(?:png|jpg|jpeg|gif|svg|webp|ico|woff2?)$/i.test(url.pathname)) {
    e.respondWith(cacheFirst(e.request));
    return;
  }

  /* 앱 코드(js·css·html)와 데이터(data/*.json) — 네트워크 우선(항상 최신) */
  e.respondWith(networkFirst(e.request));
});

/* ============================================================
   알림 — 앱이 닫혀 있을 때의 확인 · 알림 클릭 처리 · (미래) 서버 푸시 수신구
   ============================================================ */
const NF_DB = 'handaejang-notify';
const NF_STORE = 'state';

function nfOpen() {
  return new Promise((res, rej) => {
    const rq = indexedDB.open(NF_DB, 1);
    rq.onupgradeneeded = () => {
      if (!rq.result.objectStoreNames.contains(NF_STORE)) rq.result.createObjectStore(NF_STORE, { keyPath: 'k' });
    };
    rq.onsuccess = () => res(rq.result);
    rq.onerror = () => rej(rq.error);
  });
}
function nfTx(mode, fn) {
  return nfOpen().then((db) => new Promise((res, rej) => {
    const tx = db.transaction(NF_STORE, mode);
    const out = fn(tx.objectStore(NF_STORE));
    tx.oncomplete = () => res(out && out.result);
    tx.onerror = () => rej(tx.error);
  }));
}
const nfGet = (k) => nfTx('readonly', (st) => st.get(k));
const nfPut = (k, v) => nfTx('readwrite', (st) => st.put(Object.assign({ k }, v)));

/* 앱 화면이 열려 있지 않을 때의 확인.
   프로필·신청내역은 앱이 IndexedDB에 남겨 둔 사본(ctx)을 읽는다(서비스워커는 localStorage를 못 읽음).
   실제로 불리는 건 백그라운드 확인을 지원하는 기기뿐이라 '선택 기능'이다. */
async function backgroundCheck() {
  if (typeof NOTIFY_RULES === 'undefined' || typeof evaluate !== 'function') return 0;

  const ctx = await nfGet('ctx').catch(() => null);
  const profile = ctx && ctx.profile;
  if (!profile || !profile.school) return 0;

  const ledger = NOTIFY_RULES.normalizeLedger(await nfGet('ledger').catch(() => null));
  if (!ledger.enabled) return 0; // 사용자가 끈 상태면 아무것도 하지 않는다

  const readJson = (url) => fetch(url, { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
  /* 공고는 **학교별 파일**에서 읽는다 (2026-08-17) — 화면(app.js loadNotices)과 같은 규칙.
     여기만 옛 파일을 보면, 화면에는 있는 공고를 알림이 모르거나 그 반대가 된다
     (이 저장소가 match-engine.js를 화면·알림이 함께 쓰는 것과 같은 이유). */
  const noticeFiles = typeof noticeFilesForProfile === 'function' ? noticeFilesForProfile(profile) : [];
  /* 🔴 색인을 나란히 받아, 우리에게 그 학교 공고가 **없다는 것을 알 때는** 옛 파일을 받지
     않는다 (2026-09-26 · 고문 보고서). 판정은 match-engine 의 `noticeFallbackNeeded` 한 곳 —
     화면(app.js loadNotices)과 같은 함수다. 여기만 다르게 두면 화면에 없는 공고를 알림이
     알리거나 그 반대가 된다. */
  const [reg, idx, ...noticeDocs] = await Promise.all([
    readJson('data/registered.json'),
    noticeFiles.length ? readJson('data/notices/index.json') : Promise.resolve(null),
    ...(noticeFiles.length ? noticeFiles : ['data/notices.json']).map(readJson),
  ]);
  const gotAny = noticeDocs.some(Boolean);
  /* ⚠️ 아래 판정을 `typeof` 로 감싼다 — 서비스워커는 **옛 match-engine.js 를 캐시에서 내줄 수
     있다**(코드 리뷰에서 잡았다). 감싸지 않으면 그 자리에서 던져 `backgroundCheck` 가 통째로
     실패하고, 푸시를 받은 폰이 문구 없는 기본 알림을 띄운다. */
  let notices;
  if (gotAny) {
    notices = { items: noticeDocs.filter(Boolean).flatMap((d) => d.items || []) };
  } else if (!noticeFiles.length || typeof noticeFallbackNeeded !== 'function'
             || noticeFallbackNeeded(idx, noticeFiles)) {
    notices = await readJson('data/notices.json');   // 배포 엇갈림·색인 못 읽음 → 물러난다
  } else {
    notices = { items: [] };                         // 우리에게 그 학교 공고가 없다
  }

  /* 유료 카드 읽기 결과를 화면과 **같은 함수**로 얹는다(match-engine applyCardRead · 2026-11-15) — 안 얹으면 화면은 고친 마감을, 알림은 옛 마감을 말한다.
     못 받으면 그대로(무료 길) · 옛 엔진이 캐시에서 올 수 있어 typeof 로 감싼다 */
  /* 2026-11-20 유료 관문 — 유료 확인 전 숨김분도 화면과 같은 함수(publishedList)로 거른다 · card-read.json 을 못 받아도 거른다 */
  if (reg && typeof publishedList === 'function') {
    const cardRead = await readJson('data/card-read.json').catch(() => null);
    const cardFixes = await readJson('data/card-read-fixes.json').catch(() => null);   // 관리자가 살린 줄 — 화면과 같은 값
    reg.items = publishedList(reg.items || [], cardRead, null, cardFixes);
  } else if (reg) reg.items = (reg.items || []).filter((s) => !s.paidGate);
  const out = NOTIFY_RULES.evaluate({
    now: Date.now(),
    profile,
    applications: (ctx && ctx.applications) || [],
    scholarships: scopedToProfile((reg && reg.items) || [], profile),
    notices: (notices && notices.items) || [],
    ledger,
    matchStatus: (sch) => evaluate(sch, profile).status,
    noticeForProfile,
    notStale: (sch) => notStale(sch),
  });

  if (out.events.length) {
    NOTIFY_RULES.pushToInbox(out.ledger, out.events, Date.now());
    const show = out.events.length > 3
      ? [{ key: 'sum:' + Date.now(), title: `새 알림 ${out.events.length}건 확인하기`, body: NOTIFY_RULES.summaryBody(out.events), url: './?screen=notifications' }]
      : out.events;
    for (const ev of show) {
      await self.registration.showNotification(ev.title, {
        body: ev.body || '',
        tag: ev.key || 'handaejang',
        icon: 'icons/icon-192.png',
        badge: 'icons/icon-192.png',
        lang: 'ko',
        data: { url: ev.url || './', schId: ev.schId || null, type: ev.type || null },
      });
    }
  }
  await nfPut('ledger', out.ledger);
  return out.events.length;
}

self.addEventListener('periodicsync', (e) => {
  if (e.tag !== 'handaejang-check') return;
  e.waitUntil(backgroundCheck().catch(() => {}));
});
self.addEventListener('sync', (e) => {
  if (e.tag !== 'handaejang-check') return;
  e.waitUntil(backgroundCheck().catch(() => {}));
});

/* ── 서버 푸시 수신구 ─────────────────────────────────────────
   앱을 켜지 않아도, 화면이 꺼져 있어도 여기가 깨어난다.
   발송 서버(server/push/)는 **내용 없는 '깨우기' 푸시**만 보낸다. 무엇을 알릴지는
   여기서 **기기 안 프로필**로 판단한다 — 그래서 개인정보가 서버로 나가지 않는다.
   브라우저 규칙상 푸시를 받으면 반드시 눈에 보이는 알림을 하나는 띄워야 하므로,
   규칙상 알릴 것이 없으면 조용한 안내 1건으로 대신한다. */
self.addEventListener('push', (e) => {
  e.waitUntil((async () => {
    let p = {};
    try { p = e.data ? e.data.json() : {}; } catch (err) { p = {}; }

    // 서버가 문구까지 실어 보낸 경우 (지금 발송 서버는 쓰지 않지만, 나중을 위해 남겨 둔다)
    if (p && p.title) {
      await self.registration.showNotification(p.title, {
        body: p.body || '',
        tag: p.tag || 'handaejang-push',
        icon: 'icons/icon-192.png',
        badge: 'icons/icon-192.png',
        lang: 'ko',
        data: { url: p.url || './', schId: p.schId || null, type: p.type || null },
      });
      return;
    }

    // 사용자가 알림을 꺼 뒀는데도 깨워졌다면(해지 요청이 서버에 안 닿은 경우 등)
    // 구독을 스스로 정리하고 조용히 끝낸다 — 끈 사람에게 알림을 띄우지 않는다.
    // ⚠️ 단, **'껐다'와 '못 읽었다'는 다르다.** 예전에는 장부 읽기에 실패해도 기본 장부
    //    (enabled:false)를 만들어 "껐다"로 단정하고 구독을 끊어, 알림을 켜 둔 폰이 발송
    //    서버에서 조용히 사라졌다. 판정은 notify-rules.js 한 곳에 있다(화면·검사와 공유).
    let rawLedger = null;
    let ledgerRead = true;
    try { rawLedger = await nfGet('ledger'); } catch (err) { ledgerRead = false; }
    // 🔴 typeof 로 본다 — 공용 파일 하나가 안 실리면(병합 충돌 표식·문법 오류) notify-rules.js 의 `var NOTIFY_RULES` 가
    //    아예 없어 이 줄에서 던지고, 그러면 알림이 0건이 된다(크롬은 제 문구를 띄우고 iOS 는 되풀이되면 구독을 끊을 수 있다).
    //    아래 '알림 1건 필수'까지 가야 한다(2026-10-04 로봇·도구 점검 · 관문 verify/health-gates/servers.mjs ⑩).
    if (typeof NOTIFY_RULES !== 'undefined' && NOTIFY_RULES.shouldSelfUnsubscribe(rawLedger, ledgerRead)) {
      try {
        const sub = await self.registration.pushManager.getSubscription();
        if (sub) await sub.unsubscribe();
      } catch (err) { /* 무시 */ }
      return;
    }

    // 내용 없는 깨우기 푸시 — 기기 안에서 판단해 정확한 알림을 만든다
    let shown = 0;
    try { shown = await backgroundCheck(); } catch (err) { shown = 0; }
    if (shown > 0) return;

    /* 본문 「우리 학교 · 내 조건 맞춤」은 2026-12-07 지웠다 — 홍보 문구였고, 이 알림은 새로 알릴 것이 없을 때(0건·실패)만 떠서
       '내 조건 맞춤'이 그 순간의 사실과도 어긋났다. '알림 1건 필수'는 제목이 채운다(관문 verify/health-gates/servers.mjs ⑩) */
    await self.registration.showNotification('장학 공고 둘러보기', {
      body: '',
      tag: 'handaejang-wake',
      icon: 'icons/icon-192.png',
      badge: 'icons/icon-192.png',
      lang: 'ko',
      data: { url: './?screen=explore', schId: null, type: 'wake' },
    });
  })());
});

/* 알림을 누르면: 이미 열려 있는 앱이 있으면 그 화면으로, 없으면 앱을 새로 연다 */
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const data = e.notification.data || {};
  const target = new URL(data.url || './', self.registration.scope).href;
  e.waitUntil((async () => {
    const clients = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const c of clients) {
      if (c.url.startsWith(self.registration.scope)) {
        try { await c.focus(); } catch (err) { /* 포커스 불가 브라우저 */ }
        c.postMessage({ type: 'notify-click', data });
        return;
      }
    }
    await self.clients.openWindow(target);
  })());
});

self.addEventListener('message', (e) => {
  const msg = e.data || {};
  if (msg.type === 'notify-check') e.waitUntil(backgroundCheck().catch(() => {}));
  if (msg.type === 'skip-waiting') self.skipWaiting();
});
