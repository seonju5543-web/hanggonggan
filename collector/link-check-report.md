## 🔗 원문 링크 확인 리포트 (2026-12-31 02:38 KST · 기준일 2026-12-31)

앱이 보여 주는 원문 링크를 **학생처럼**(로그인·리퍼러 없는 새 탭) 열어, 그 공고가 실제로 뜨는지 봤습니다.
🔴 이 로봇은 주소를 고치지 않습니다 — 확정된 문제만 `data/link-check.json` 에 적고, 앱은 그 링크의 이름을 바꿔 정직하게 보여 줍니다(예: "게시판 목록에서 보기", "원문 공고(확인 필요)").

⏰ 예산(20분)이 다 돼 여기서 멈췄습니다 — 남은 251건은 다음 실행이 이어서 봅니다. 📱 폰 표본은 예산이 모자라 25건을 못 봤습니다.

이번 실행: **149건** 열어 봄 · 공고 확인 120 · 문제로 보임 4 · 판정 못 함 25
앱에 알린 확정 문제(지금 실린 링크): **20건** · 이번에 새로 확정: **3건**

### 새로 확정된 문제 링크 (다른 날 두 번 같은 것을 봤습니다) — 3건
- [대외활동·공모전] act-0nsjuj1 · [병무청] 2027년 병무청 제19기 청춘예찬기자단 공개모집 — **다른 화면이 열림** (다른 글이 열림(제목 불일치))
  https://blog.naver.com/mma9090/224533326306
- [실시간 공고] 두레장학생 모집(학술정보관): 2027-1학기 — **열리지 않음(없는 주소)** (HTTP 404)
  https://www.smu.ac.kr/kor/life/notice.do?mode=view&articleNo=770710&article.offset=0&articleLimit=10
- [정식 등록·실시간 공고] auto-amepagescholarshipnotice-09j8czz · [교외] 관정이종환교육재단 장학생 선발 안내(11/23 마감, 등록금 전액 or 학업… — **다른 화면이 열림** (다른 글이 열림(제목 불일치))
  https://www.sogang.ac.kr/ko/detail/551732?bbsConfigFk=141&namepage=ScholarshipNotice

### 한 번 본 문제 (다른 날 한 번 더 보고 확정합니다 — 아직 앱 글자를 바꾸지 않습니다) — 1건
- [대외활동·공모전] api-vol1365-3528255 · 국립어린이청소년도서관 「책 읽어주세요」 대학생 자원봉사자 모집 안내 — **다른 화면이 열림** (공고 화면이 아님(작성일·조회·첨부 표지가 없음))
  https://1365.go.kr/vols/P9210/partcptn/timeCptn.do?type=show&progrmRegistNo=3528255 → 실제로 간 곳 https://www.1365.go.kr/vols/P9210/partcptn/timeCptn.do

### 원문 후보 확인 — 찾아 온 주소가 그 공고·그 회차인지 학생처럼 열어 봤습니다
이번에 판정한 후보 **9건** · ✅ 원문으로 올림 0 · 🟡 사람 확인 0 · ❌ 맞지 않음 0 · ⏳ 못 엶(다시 봄) 9
앱에 실린 로봇 바로잡기(`data/link-check.json` fix): **21건** — 앱은 그 링크를 원문으로 엽니다(지금 링크가 이미 원문이면 바꾸지 않습니다).
_후보는 `collector/link-candidates.json` 에 적거나(사람·세션), 로봇이 우리 기록에서 찾습니다(같은 사이트·같은 제목의 글 주소 · 층2 재단 장학금과 짝지은 재단 게시판 글)._

#### ✅ 원문으로 올린 것 (이번 실행)
- 없음

#### 🟡 사람 확인을 기다리는 후보 (전체 1건) — 열어 보고 맞으면 관리자 화면 「원문 링크」에 넣어 주세요
- [층2 재단(바로잡은 원문)] 재단법인 수영구장학재단 성적우수장학금 — 로봇이 5번 못 엶(열기 실패: page.goto: net::ERR_EMPTY_RESPONSE at https://www.suyeong.go) — 사람이 열어 …
  https://www.suyeong.go.kr/janghak/board/view.suyeong?boardId=BBS_0000140&menuCd=DOM_000002802001000000&startPage=1&dataSid=380744 · 후보: 로봇(재단 게시판 글과 짝 — 재단 이름 +1 · 마감 해 +1 · 장학 낱말 +1)
  잣대: 겹침 ✓ · 착지 ?

#### ❌ 맞지 않은 후보 (이번 실행)
- 없음

#### ⏳ 못 엶 — 며칠 뒤 다시 봅니다 (이번 실행 · 거절이 아닙니다)
- [층2 재단(바로잡은 원문)] 운경재단 장학금 — 못 엶(열기 실패: page.goto: Timeout 20000ms exceeded.) — 다시 봅니다 · 다음 2027-01-07
  https://economics.yonsei.ac.kr/economics/community/under_notice.do?mode=view&articleNo=486797 · 후보: Claude 정기 세션
- [층2 재단(바로잡은 원문)] 재단법인 보담장학회 장학생 — 못 엶(열기 실패: page.goto: Timeout 20000ms exceeded.) — 다시 봅니다 · 다음 2027-01-07
  https://ysb.yonsei.ac.kr/ysb/news/notice.do?mode=view&articleNo=55538 · 후보: Claude 정기 세션
- [층2 재단(바로잡은 원문)] 재단법인 수영구장학재단 성적우수장학금 — 못 엶(열기 실패: page.goto: net::ERR_EMPTY_RESPONSE at https://www.suyeong.go) — 다시 봅니다 · 다음 20…
  https://www.suyeong.go.kr/index.suyeong?menuCd=DOM_000000103001001002&boardId=BBS_0000037&dataSid=382853 · 후보: Claude 정기 세션 (2026-12-29 · 이 컴퓨터에서 열리지 않아 후보로)
- [층2 재단(바로잡은 원문)] 광혜원면장학회 장학생 — 게시판을 못 엶(page.goto: Timeout 20000ms exceeded. Call log: - navigating…) · 다음 2027-01-03
  https://www.jincheon.go.kr/home/sub.do?menukey=429 · 후보: Claude 정기 세션 (2026-12-29 · 이 컴퓨터에서 열리지 않아 후보로)
- [층2 재단(바로잡은 원문)] 사단법인대불 시곡장학금 — 못 엶(열기 실패: page.goto: Timeout 20000ms exceeded.) — 다시 봅니다 · 다음 2027-01-01
  http://www.daebul.or.kr/bbs/board.php?bo_table=2020&wr_id=1914 · 후보: Claude 정기 세션 (2026-12-30 · 이 컴퓨터에서 열리지 않아 후보로)
- [층2 재단(바로잡은 원문)] 유진장학회 장학생 — 게시판을 못 엶(page.goto: Timeout 20000ms exceeded. Call log: - navigating…) · 다음 2027-01-03
  https://www.jincheon.go.kr/site/edu/sub.do?menukey=2818 · 후보: Claude 정기 세션 (2026-12-29 · 이 컴퓨터에서 열리지 않아 후보로)
- [층2 재단(바로잡은 원문)] 성옥문화재단 성옥장학생 — 못 엶(본문이 안 그려짐(66자 — 판정 불가)) — 다시 봅니다 · 다음 2027-01-01
  http://www.sungok.or.kr/bbs/board.php?bo_table=notice&wr_id=135 → 실제로 간 곳 http://www.sungok.or.kr/bbs/board.php?bo_table=notice&wr_id=135&ckattempt=1 · 후보: Claude 정기 세션 (2026-12-30 · 이 컴퓨터에서 열리지 않아 후보로)
- [층2 재단(바로잡은 원문)] 재단법인 우양 일반대학생장학금(마루) — 못 엶(다른 글로 보이나 기대 제목이 앱 이름뿐(판정 보류)) — 다시 봅니다 · 다음 2027-01-01
  https://www.wooyang.org/News/?bmode=view&idx=177168952 · 후보: Claude 정기 세션 (2026-12-30 · 이 컴퓨터에서 열리지 않아 후보로)
- [층2 재단(바로잡은 원문)] 하동군장학재단(하동군청) 학업성적우수자 — 게시판을 못 엶(page.goto: Timeout 20000ms exceeded. Call log: - navigating…) · 다음 2027-01-01
  http://scholarship.hadong.go.kr · 후보: Claude 정기 세션 (2026-12-30 · 이 컴퓨터에서 열리지 않아 후보로)

#### ⚠️ 후보 파일(collector/link-candidates.json)에서 쓰지 못한 줄
- 1번째 줄: 60일이 지난 후보
- 2번째 줄: 60일이 지난 후보
- 3번째 줄: 60일이 지난 후보
- 4번째 줄: 60일이 지난 후보
- 5번째 줄: 60일이 지난 후보
- 6번째 줄: 60일이 지난 후보
- 7번째 줄: 60일이 지난 후보
- 50번째 줄: 같은 후보가 두 번 적힘
- 51번째 줄: 같은 후보가 두 번 적힘
- 54번째 줄: 같은 후보가 두 번 적힘
- 층2 재단(바로잡은 원문) `2700016004`: 앱에서 그 공고를 못 찾음(지금 보이는 주소·id·층2 코드인지 확인)
- 층2 재단(바로잡은 원문) `2000480007`: 앱에서 그 공고를 못 찾음(지금 보이는 주소·id·층2 코드인지 확인)
- 층2 재단(바로잡은 원문) `2703692001`: 앱에서 그 공고를 못 찾음(지금 보이는 주소·id·층2 코드인지 확인)
- 층2 재단(바로잡은 원문) `2700727005`: 앱에서 그 공고를 못 찾음(지금 보이는 주소·id·층2 코드인지 확인)
- 층2 재단(바로잡은 원문) `2704375001`: 앱에서 그 공고를 못 찾음(지금 보이는 주소·id·층2 코드인지 확인)
- 층2 재단(바로잡은 원문) `2701277003`: 앱에서 그 공고를 못 찾음(지금 보이는 주소·id·층2 코드인지 확인)
- 층2 재단(바로잡은 원문) `2704372001`: 앱에서 그 공고를 못 찾음(지금 보이는 주소·id·층2 코드인지 확인)
- 층2 재단(바로잡은 원문) `2000423012`: 앱에서 그 공고를 못 찾음(지금 보이는 주소·id·층2 코드인지 확인)
- 층2 재단(바로잡은 원문) `2000204008`: 앱에서 그 공고를 못 찾음(지금 보이는 주소·id·층2 코드인지 확인)
- 층2 재단(바로잡은 원문) `2701295001`: 앱에서 그 공고를 못 찾음(지금 보이는 주소·id·층2 코드인지 확인)
- 층2 재단(바로잡은 원문) `2704364001`: 앱에서 그 공고를 못 찾음(지금 보이는 주소·id·층2 코드인지 확인)
- 층2 재단(바로잡은 원문) `0571003`: 앱에서 그 공고를 못 찾음(지금 보이는 주소·id·층2 코드인지 확인)
- 층2 재단(바로잡은 원문) `0596010`: 앱에서 그 공고를 못 찾음(지금 보이는 주소·id·층2 코드인지 확인)
- 층2 재단(바로잡은 원문) `0596010`: 앱에서 그 공고를 못 찾음(지금 보이는 주소·id·층2 코드인지 확인)
- 층2 재단(바로잡은 원문) `2000347003`: 앱에서 그 공고를 못 찾음(지금 보이는 주소·id·층2 코드인지 확인)
- 층2 재단(바로잡은 원문) `2000347003`: 앱에서 그 공고를 못 찾음(지금 보이는 주소·id·층2 코드인지 확인)
- 층2 재단(바로잡은 원문) `2704219001`: 앱에서 그 공고를 못 찾음(지금 보이는 주소·id·층2 코드인지 확인)
- 층2 재단(바로잡은 원문) `2704219001`: 앱에서 그 공고를 못 찾음(지금 보이는 주소·id·층2 코드인지 확인)
- 층2 재단(바로잡은 원문) `2701180001`: 앱에서 그 공고를 못 찾음(지금 보이는 주소·id·층2 코드인지 확인)
- 층2 재단(바로잡은 원문) `2700004002`: 앱에서 그 공고를 못 찾음(지금 보이는 주소·id·층2 코드인지 확인)
- 층2 재단(바로잡은 원문) `2000483023`: 앱에서 그 공고를 못 찾음(지금 보이는 주소·id·층2 코드인지 확인)
- 층2 재단(바로잡은 원문) `0731002`: 앱에서 그 공고를 못 찾음(지금 보이는 주소·id·층2 코드인지 확인)
- 층2 재단(바로잡은 원문) `2700003009`: 앱에서 그 공고를 못 찾음(지금 보이는 주소·id·층2 코드인지 확인)
- 층2 재단(바로잡은 원문) `0723001`: 앱에서 그 공고를 못 찾음(지금 보이는 주소·id·층2 코드인지 확인)
- 층2 재단(바로잡은 원문) `2700724005`: 앱에서 그 공고를 못 찾음(지금 보이는 주소·id·층2 코드인지 확인)
- 층2 재단(바로잡은 원문) `2000307005`: 앱에서 그 공고를 못 찾음(지금 보이는 주소·id·층2 코드인지 확인)
- 층2 재단(바로잡은 원문) `2704374001`: 앱에서 그 공고를 못 찾음(지금 보이는 주소·id·층2 코드인지 확인)
- 층2 재단(바로잡은 원문) `2703603001`: 앱에서 그 공고를 못 찾음(지금 보이는 주소·id·층2 코드인지 확인)
- 층2 재단(바로잡은 원문) `2703679001`: 앱에서 그 공고를 못 찾음(지금 보이는 주소·id·층2 코드인지 확인)
- 층2 재단(바로잡은 원문) `0774003`: 앱에서 그 공고를 못 찾음(지금 보이는 주소·id·층2 코드인지 확인)
- 층2 재단(바로잡은 원문) `2704387001`: 앱에서 그 공고를 못 찾음(지금 보이는 주소·id·층2 코드인지 확인)
- 층2 재단(바로잡은 원문) `2000189006`: 앱에서 그 공고를 못 찾음(지금 보이는 주소·id·층2 코드인지 확인)
- 층2 재단(바로잡은 원문) `2701279001`: 앱에서 그 공고를 못 찾음(지금 보이는 주소·id·층2 코드인지 확인)
- 층2 재단(바로잡은 원문) `2701279001`: 앱에서 그 공고를 못 찾음(지금 보이는 주소·id·층2 코드인지 확인)
- 층2 재단(바로잡은 원문) `2000189006`: 앱에서 그 공고를 못 찾음(지금 보이는 주소·id·층2 코드인지 확인)
- 층2 재단(바로잡은 원문) `2700602003`: 앱에서 그 공고를 못 찾음(지금 보이는 주소·id·층2 코드인지 확인)
- 층2 재단(바로잡은 원문) `2700039023`: 앱에서 그 공고를 못 찾음(지금 보이는 주소·id·층2 코드인지 확인)
- 층2 재단(바로잡은 원문) `2700602003`: 앱에서 그 공고를 못 찾음(지금 보이는 주소·id·층2 코드인지 확인)

#### 확인했지만 지금은 앱에 싣지 않는 바로잡기
- [층2 재단(바로잡은 원문)] `2000189006` — 공고가 앱에서 내려감
  https://www.cwg.go.kr/www/selectBbsNttView.do?bbsNo=25&key=1226&nttNo=291529
- [층2 재단(바로잡은 원문)] `2701279001` — 공고가 앱에서 내려감
  http://www.jjdss.or.kr/bbs/board.php?bo_table=notice&wr_id=456
- [층2 재단(바로잡은 원문)] `2701279001` — 공고가 앱에서 내려감
  https://jjdssch.or.kr/%EA%B3%B5%EC%A7%80%EC%82%AC%ED%95%AD/?vid=173
- [층2 재단(바로잡은 원문)] `2704166003` — 공고가 앱에서 내려감
  https://medicine.snu.ac.kr/fnt/nac/selectNoticeDetail.do?bbsId=BBSMSTR_000000000001&nttId=32266
- [층2 재단(바로잡은 원문)] `2704141001` — 공고가 앱에서 내려감
  https://parkseoboscholarship.org/26/?q=YToxOntzOjEyOiJrZXl3b3JkX3R5cGUiO3M6MzoiYWxsIjt9&bmode=view&idx=175729239&t=board

### 우리를 막는 것으로 보이는 사이트 (이번 결과를 "판정 못 함"으로 돌렸습니다)
- 없음

### 판정 못 한 링크 (이번 실행 · 사이트별 · 문제로 세지 않습니다)
- www.cbnu.ac.kr — 6건 · 가장 많은 이유: 열기 실패: page.goto: Timeout 20000ms exceeded. (6건)
- www.skku.edu — 3건 · 가장 많은 이유: 열기 실패: page.goto: Timeout 20000ms exceeded. (3건)
- student.snu.ac.kr — 2건 · 가장 많은 이유: 열기 실패: 시한 45초 초과 (2건)
- www.ewha.ac.kr — 2건 · 가장 많은 이유: 열기 실패: page.goto: Timeout 20000ms exceeded. (2건)
- www.kookmin.ac.kr — 1건 · 가장 많은 이유: 열기 실패: page.goto: Timeout 20000ms exceeded.
- 1365.go.kr — 1건 · 가장 많은 이유: 열기 실패: page.goto: net::ERR_EMPTY_RESPONSE at http…
- youth.gyeongnam.go.kr — 1건 · 가장 많은 이유: 글 표지도 제목도 없음(판정 불가)
- dcoe.or.kr — 1건 · 가장 많은 이유: 열기 실패: page.goto: Timeout 20000ms exceeded.
- www.saha.go.kr — 1건 · 가장 많은 이유: 본문이 안 그려짐(279자 — 판정 불가)
- nysc.or.kr — 1건 · 가장 많은 이유: 글 표지도 제목도 없음(판정 불가)
- form.naver.com — 1건 · 가장 많은 이유: 본문이 안 그려짐(46자 — 판정 불가)
- www.work24.go.kr — 1건 · 가장 많은 이유: 본문이 안 그려짐(0자 — 판정 불가)
- www.yonsei.ac.kr — 1건 · 가장 많은 이유: HTTP 403
- www.jnu.ac.kr — 1건 · 가장 많은 이유: 열기 실패: page.goto: Timeout 20000ms exceeded.
- www.knu.ac.kr — 1건 · 가장 많은 이유: 열기 실패: page.goto: Timeout 20000ms exceeded.
- …외 1곳

### 전체 현황 (앱에 실린 링크 × 지금까지 본 결과)
| 묶음 | 아직 안 봄 | 공고 확인 | 판정 못 함 | 한 번 봄 | 목록 | 첫 화면 | 로그인 | 안 열림 | 다른 화면 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 정식 등록 | 0 | 446 | 17 | 0 | 0 | 0 | 0 | 3 | 3 |
| 실시간 공고 | 8 | 1069 | 109 | 0 | 0 | 0 | 0 | 6 | 2 |
| 재단·지자체 | 0 | 58 | 11 | 0 | 0 | 1 | 0 | 0 | 0 |
| 대외활동·공모전 | 7 | 144 | 9 | 1 | 0 | 0 | 0 | 0 | 2 |
| 교내 소식 | 46 | 969 | 145 | 0 | 0 | 0 | 0 | 1 | 1 |
| 층2 재단(바로잡은 원문) | 6 | 25 | 12 | 0 | 0 | 0 | 0 | 0 | 4 |

_한 링크가 두 묶음에 함께 실려 있으면 양쪽에 셉니다. 「한 번 봄」은 다른 날 한 번 더 같은 것을 보면 확정됩니다._

### 확정된 문제 전체 (앱이 받는 파일에 적힌 것) — 20건
- [대외활동·공모전] api-youthPolicy-20260928005400113612 · 문화예술 연수단원 지원사업 — **다른 화면이 열림** (다른 글이 열림(제목 불일치))
  https://arko.or.kr/board/view/4053?cid=1811182
- [대외활동·공모전] act-0nsjuj1 · [병무청] 2027년 병무청 제19기 청춘예찬기자단 공개모집 — **다른 화면이 열림** (다른 글이 열림(제목 불일치))
  https://blog.naver.com/mma9090/224533326306
- [재단·지자체] 대학등록금은 국가장학금으로! 국가장학금 신청 — **사이트 첫 화면이 열림** (사이트 첫 화면(제목이 안 보임))
  https://www.kosaf.go.kr/ko/main.do
- [층2 재단(바로잡은 원문)] kosaf-2000001135 · (재)한국장학재단 대학생 재능봉사 캠프 — **다른 화면이 열림** (공고 화면이 아님(작성일·조회·첨부 표지가 없음))
  https://portal.kosaf.go.kr/CO/jspAction.do?forwardOnlyFlag=Y&forwardPage=pt/mk/contents/PTMKKsSrvMntoringCamp_01M&ignoreSession=Y&naviParam=MK,03,02,01,01
- [층2 재단(바로잡은 원문)] kosaf-2703680001 · 2027학년도 소망장학생 모집요강 — **다른 화면이 열림** (다른 글이 열림(제목 불일치))
  https://somang.net/community/notice/news?uid=215969&mod=document&pageid=1
- [층2 재단(바로잡은 원문)] kosaf-2000001126 · (재)한국장학재단 국가근로장학금 — **다른 화면이 열림** (공고 화면이 아님(작성일·조회·첨부 표지가 없음))
  https://www.kosaf.go.kr/ko/scholar.do?pg=scholarship05_04_01&naviParam=JH,03,01,08
- [층2 재단(바로잡은 원문)] kosaf-2700776002 · 2027학년도 선광문화재단 드림장학생 선발안내 — **다른 화면이 열림** (다른 글이 열림(제목 불일치))
  https://www.sunkwang.org/user/board/view.php?sq=358&board_code=notice
- [교내 소식] 시설관리팀 일반 근로학생 모집 안내 — **열리지 않음(없는 주소)** (알림창 「삭제된 게시물입니다.」)
  https://kau.ac.kr/kaulife/notice.php?code=s1101&page=&mode=read&seq=11621 → 실제로 간 곳 about:blank
- [교내 소식] 대학행정시스템 패치 작업 안내(12/18(금), 18시~22시) — **다른 화면이 열림** (다른 글이 열림(제목 불일치))
  https://www.uos.ac.kr/korNotice/view.do?list_id=FA1&seq=32028&sort=1&pageIndex=1&searchCnd=&searchWrd=&cate_id=&viewAuth=Y&writeAuth=Y&board_list_num=10&lpageCount=12&menuid=2000005009002000000&identified=anonymous&
- [실시간 공고] [공통][교외]2027-1 동문홍보대상 장학생 모집(~2/11) — **다른 화면이 열림** (다른 글이 열림(제목 불일치))
  https://dep.hufs.ac.kr/bbs/student/2431/276580/artclView.do
- [실시간 공고] [교외] 2027년 1학기 농림축산식품부 장학생 .. — **열리지 않음(없는 주소)** (HTTP 404)
  https://scholarship.uos.ac.kr/scholarship/notice/notice/detail/20261201
- [실시간 공고] (기한 연장) 2026학년도 국가우수장학금(이공계) 일시지원(한 학기 지원) 유형 장… — **열리지 않음(없는 주소)** (HTTP 404)
  https://www.dongguk.edu/article/JANGHAKNOTICE/view?nttId=26767024
- [실시간 공고] 2027학년도 관정재단 장학생 신청 안내 — **열리지 않음(없는 주소)** (HTTP 404)
  https://www.sejong.ac.kr/kor/intro/notice7.do?mode=view&articleNo=895641&article.offset=0&articleLimit=10
- [실시간 공고] 두레장학생 모집(학술정보관): 2027-1학기 — **열리지 않음(없는 주소)** (HTTP 404)
  https://www.smu.ac.kr/kor/life/notice.do?mode=view&articleNo=770710&article.offset=0&articleLimit=10
- [정식 등록] auto-larshipdoarticleno377067 · [국가근로] 2026학년도 2학기 국가근로장학생 추가 모집 안내(교수학습개발센터) — **열리지 않음(없는 주소)** (열기 실패: page.goto: Timeout 20000ms exceeded.)
  https://www.ajou.ac.kr/kr/ajou/notice_scholarship.do?mode=view&articleNo=377067&article.offset=0&articleLimit=10
- [정식 등록·실시간 공고] auto-oarticleno160764nocat501 · [국제언어교육원] 2026년 겨울 학기 유학생활도우미 봉사장학생 모집 — **열리지 않음(없는 주소)** (HTTP 404)
  https://www.hongik.ac.kr/kr/newscenter/notice.do?mode=view&articleNo=160764&noCat=501
- [정식 등록·실시간 공고] auto-enoticedoarticleno770566 · 두레장학생 모집(학술정보관): 27. 2월부터 — **열리지 않음(없는 주소)** (HTTP 404)
  https://www.smu.ac.kr/kor/life/notice.do?mode=view&articleNo=770566&article.offset=0&articleLimit=10
- [정식 등록] auto-amepagescholarshipnotice-00jgl50 · [교외] 해동과학문화재단 장학생 선발 안내(10/26 마감, 공학계열, 생활비 연 1… — **다른 화면이 열림** (다른 글이 열림(제목 불일치))
  https://www.sogang.ac.kr/ko/detail/551490?bbsConfigFk=141&namepage=ScholarshipNotice
- [정식 등록] auto-amepagescholarshipnotice-0he48mo · [발전기금] 서강 나눔의터(여교수회) 장학생 선발 안내(11/5 마감, 학업보조비 1… — **다른 화면이 열림** (다른 글이 열림(제목 불일치))
  https://www.sogang.ac.kr/ko/detail/551689?bbsConfigFk=141&namepage=ScholarshipNotice
- [정식 등록·실시간 공고] auto-amepagescholarshipnotice-09j8czz · [교외] 관정이종환교육재단 장학생 선발 안내(11/23 마감, 등록금 전액 or 학업… — **다른 화면이 열림** (다른 글이 열림(제목 불일치))
  https://www.sogang.ac.kr/ko/detail/551732?bbsConfigFk=141&namepage=ScholarshipNotice

### 열어 보지 않은 것 (세기만 했습니다)
- 게시판 목록 표식(#n-): 없음 — 원문 주소를 아직 못 찾은 글이라 앱이 이미 "게시판 목록"이라고 부릅니다
- 층2(한국장학재단에 등록된 재단 장학금): 34건 — 재단 홈페이지 주소뿐이라 앱이 "재단 홈페이지"라고 부릅니다(그중 공고문 사본이 있는 것 18건) · 바로잡은 원문이 있어 연 것 64건은 따로
- 마감이 지나 앱이 더는 보여 주지 않는 대외활동: 62건
- 이번 순서에 들었지만 시간이 모자라 못 본 것: 251건 (다음 실행이 이어서 봅니다)
- 앱에 실린 링크 2934건 중 이번 순서에 든 것 400건 (사이트마다 최대 8건 · 학교 서버를 몰아치지 않으려고)

> ⚠ **데이터 관문이 빨갛지만 이번 실행 전부터 있던 빨간불입니다** — 이번 실행분을 되돌려도 똑같이 빨갛고, 다시 얹어도 새로 걸린 검사가 없어 이번 실행분(`data/link-check.json`·`collector/link-check-state.json`·`collector/link-candidates-state.json`)은 저장했습니다. 원래 있던 빨간불은 사람이 봐야 합니다(실행을 빨간불로 끝냅니다).
>
> 걸린 검사: 「[자동 등록 실행] 🔴 끝난 공고(이름표 뒤 지난 날짜 · &nbsp; 한글 날짜 · M/D 마감)는 마감 경과로 거른다」 · 「[자동 등록 실행] 🔴 정식 등록에만 있는 같은 사업(다른 학교 · 다른 제목)도 형제다 — 내년도 글을 따로 등록하지 않고 '같은 사업으로 보이는 다른 글'로 보류」 · 「[자동 등록 실행] 리포트 이유별 — 형제 보류 셋(재단 글 둘 · 정식 등록 형제 하나)이 한 묶음으로 세어진다」
