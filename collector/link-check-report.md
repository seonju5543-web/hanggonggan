## 🔗 원문 링크 확인 리포트 (2026-12-12 10:46 KST · 기준일 2026-12-12)

앱이 보여 주는 원문 링크를 **학생처럼**(로그인·리퍼러 없는 새 탭) 열어, 그 공고가 실제로 뜨는지 봤습니다.
🔴 이 로봇은 주소를 고치지 않습니다 — 확정된 문제만 `data/link-check.json` 에 적고, 앱은 그 링크의 이름을 바꿔 정직하게 보여 줍니다(예: "게시판 목록에서 보기", "원문 공고(확인 필요)").

_이번 실행은 **원문 후보만** 확인했습니다(후보 파일을 고쳐 push 한 실행 · 앱의 링크는 매일 저녁 실행이 봅니다)._

이번 실행: **0건** 열어 봄 · 공고 확인 0 · 문제로 보임 0 · 판정 못 함 0
앱에 알린 확정 문제(지금 실린 링크): **20건** · 이번에 새로 확정: **0건**

### 새로 확정된 문제 링크 (다른 날 두 번 같은 것을 봤습니다) — 0건
- 없음

### 한 번 본 문제 (다른 날 한 번 더 보고 확정합니다 — 아직 앱 글자를 바꾸지 않습니다) — 2건
- [교내 소식] [취업정보] [freewheelin]세일즈팀 세일즈 담당자 채용(~12... — **다른 화면이 열림** (열기 실패: page.goto: Timeout 20000ms exceeded.)
  https://www.jnu.ac.kr/WebApp/web/HOM/COM/Board/board.aspx?boardID=5&bbsMode=view&page=1&key=71241
- [정식 등록·실시간 공고] auto-knoticeviewnttid26767258 · [수정] 2026-2학기 신라문화장학(일시지원유형) 선발 안내(100명, 1인당 10… — **열리지 않음(없는 주소)** (HTTP 404)
  https://www.dongguk.edu/article/JANGHAKNOTICE/view?nttId=26767258

### 원문 후보 확인 — 찾아 온 주소가 그 공고·그 회차인지 학생처럼 열어 봤습니다
이번에 판정한 후보 **4건** · ✅ 원문으로 올림 0 · 🟡 사람 확인 0 · ❌ 맞지 않음 1 · ⏳ 못 엶(다시 봄) 3
앱에 실린 로봇 바로잡기(`data/link-check.json` fix): **19건** — 앱은 그 링크를 원문으로 엽니다(지금 링크가 이미 원문이면 바꾸지 않습니다).
_후보는 `collector/link-candidates.json` 에 적거나(사람·세션), 로봇이 우리 기록에서 찾습니다(같은 사이트·같은 제목의 글 주소 · 층2 재단 장학금과 짝지은 재단 게시판 글)._

#### ✅ 원문으로 올린 것 (이번 실행)
- 없음

#### 🟡 사람 확인을 기다리는 후보 (전체 0건) — 열어 보고 맞으면 관리자 화면 「원문 링크」에 넣어 주세요
- 없음

#### ❌ 맞지 않은 후보 (이번 실행)
- [층2 재단(바로잡은 원문)] 에몬스장학회 에몬스 장학생 — 게시판 목록(10줄)에서 그 글을 하나로 못 고름 — 5번째라 그만 봅니다
  https://www.emons.co.kr/company/notice/notice_list.php · 후보: 로봇(층2 글 사냥꾼)

#### ⏳ 못 엶 — 며칠 뒤 다시 봅니다 (이번 실행 · 거절이 아닙니다)
- [층2 재단(바로잡은 원문)] 재단법인 수영구장학재단 성적우수장학금 — 게시판 목록(4줄)에서 그 글을 하나로 못 고름 · 다음 2026-12-15
  https://www.suyeong.go.kr/janghak/index.suyeong · 후보: 로봇(층2 글 사냥꾼)
- [층2 재단(바로잡은 원문)] (재단법인)아산사회복지재단 아산MIU자녀장학생 — 게시판 목록(12줄)에서 그 글을 하나로 못 고름 · 다음 2026-12-19
  https://www.asanfoundation.or.kr/af/library/bbs/afLibraryPhotoBbsList.do · 후보: 로봇(층2 글 사냥꾼)
- [층2 재단(바로잡은 원문)] 재단법인 수영구장학재단 성적우수장학금 — 못 엶(본문이 안 그려짐(109자 — 판정 불가)) — 다시 봅니다 · 다음 2026-12-13
  https://www.suyeong.go.kr/janghak/board/view.suyeong?boardId=BBS_0000140&menuCd=DOM_000002802001000000&startPage=1&dataSid=380744 · 후보: 로봇(재단 게시판 글과 짝 — 재단 이름 +1 · 마감 해 +1 · 장학 낱말 +1)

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
- 층2 재단(바로잡은 원문) `2700016004`: 앱에서 그 공고를 못 찾음(지금 보이는 주소·id·층2 코드인지 확인)
- 층2 재단(바로잡은 원문) `2000480007`: 앱에서 그 공고를 못 찾음(지금 보이는 주소·id·층2 코드인지 확인)
- 층2 재단(바로잡은 원문) `2703692001`: 앱에서 그 공고를 못 찾음(지금 보이는 주소·id·층2 코드인지 확인)
- 층2 재단(바로잡은 원문) `2700727005`: 앱에서 그 공고를 못 찾음(지금 보이는 주소·id·층2 코드인지 확인)
- 층2 재단(바로잡은 원문) `2704375001`: 앱에서 그 공고를 못 찾음(지금 보이는 주소·id·층2 코드인지 확인)
- 층2 재단(바로잡은 원문) `2701277003`: 앱에서 그 공고를 못 찾음(지금 보이는 주소·id·층2 코드인지 확인)
- 층2 재단(바로잡은 원문) `2704372001`: 앱에서 그 공고를 못 찾음(지금 보이는 주소·id·층2 코드인지 확인)
- 층2 재단(바로잡은 원문) `2000423012`: 앱에서 그 공고를 못 찾음(지금 보이는 주소·id·층2 코드인지 확인)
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

#### 확인했지만 지금은 앱에 싣지 않는 바로잡기
- [층2 재단(바로잡은 원문)] `2000053007` — 공고가 앱에서 내려감
  https://janghak.gangseo.seoul.kr/sc050101/325152?srchCtgry=&srchStdg=&curPage=&srchKey=&srchText=&srchBeginDt=&srchEndDt=
- [층2 재단(바로잡은 원문)] `2000395001` — 공고가 앱에서 내려감
  https://www.ongjin.go.kr/open_content/main/bbs/bbsMsgDetail.do?msg_seq=26744&bcd=notice
- [층2 재단(바로잡은 원문)] `2000395002` — 공고가 앱에서 내려감
  https://www.ongjin.go.kr/open_content/main/bbs/bbsMsgDetail.do?msg_seq=26744&bcd=notice
- [층2 재단(바로잡은 원문)] `2000395003` — 공고가 앱에서 내려감
  https://www.ongjin.go.kr/open_content/main/bbs/bbsMsgDetail.do?msg_seq=26744&bcd=notice
- [층2 재단(바로잡은 원문)] `2000395006` — 공고가 앱에서 내려감
  https://www.ongjin.go.kr/open_content/main/bbs/bbsMsgDetail.do?msg_seq=26744&bcd=notice
- [층2 재단(바로잡은 원문)] `2000483023` — 공고가 앱에서 내려감
  https://www.seoulfuture.or.kr/home/kor/M025378985/board.do?idx=cb00d1a0008a85e71a41b8741facbffe9c92b5676b1d6934d9efe41731e60154&act=detail&board_code=XL50YTz5
- [층2 재단(바로잡은 원문)] `2701096002` — 공고가 앱에서 내려감
  https://www.jincheon.go.kr/home/sub.do?menukey=406&mode=view&no=1090368397
- [층2 재단(바로잡은 원문)] `2704378001` — 공고가 앱에서 내려감
  https://www.cheongro.org/bbs/board.php?tbl=bbs41&mode=VIEW&num=30&
- [층2 재단(바로잡은 원문)] `2000423012` — 공고가 앱에서 내려감
  https://www.jincheon.go.kr/jcjh/sub.do?menukey=3464&mode=view&no=974401097
- [층2 재단(바로잡은 원문)] `2704215001` — 공고가 앱에서 내려감
  http://www.pyeongnae.co.kr/bbs/board.php?bo_table=notice&wr_id=206
- [층2 재단(바로잡은 원문)] `2000189006` — 공고가 앱에서 내려감
  https://www.cwg.go.kr/www/selectBbsNttView.do?bbsNo=25&key=1226&nttNo=291529
- [층2 재단(바로잡은 원문)] `2701279001` — 공고가 앱에서 내려감
  http://www.jjdss.or.kr/bbs/board.php?bo_table=notice&wr_id=456
- [층2 재단(바로잡은 원문)] `2701279001` — 공고가 앱에서 내려감
  https://jjdssch.or.kr/%EA%B3%B5%EC%A7%80%EC%82%AC%ED%95%AD/?vid=173

### 우리를 막는 것으로 보이는 사이트 (이번 결과를 "판정 못 함"으로 돌렸습니다)
- 없음

### 전체 현황 (앱에 실린 링크 × 지금까지 본 결과)
| 묶음 | 아직 안 봄 | 공고 확인 | 판정 못 함 | 한 번 봄 | 목록 | 첫 화면 | 로그인 | 안 열림 | 다른 화면 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 정식 등록 | 1 | 400 | 20 | 1 | 0 | 0 | 0 | 2 | 1 |
| 실시간 공고 | 35 | 1115 | 102 | 1 | 1 | 0 | 0 | 4 | 1 |
| 재단·지자체 | 2 | 65 | 6 | 0 | 0 | 1 | 1 | 0 | 0 |
| 대외활동·공모전 | 22 | 163 | 9 | 0 | 0 | 0 | 0 | 0 | 1 |
| 교내 소식 | 102 | 1032 | 80 | 1 | 0 | 0 | 0 | 0 | 5 |
| 층2 재단(바로잡은 원문) | 1 | 30 | 12 | 0 | 0 | 0 | 0 | 0 | 4 |

_한 링크가 두 묶음에 함께 실려 있으면 양쪽에 셉니다. 「한 번 봄」은 다른 날 한 번 더 같은 것을 보면 확정됩니다._

### 확정된 문제 전체 (앱이 받는 파일에 적힌 것) — 20건
- [대외활동·공모전] api-youthPolicy-20260928005400113612 · 문화예술 연수단원 지원사업 — **다른 화면이 열림** (다른 글이 열림(제목 불일치))
  https://arko.or.kr/board/view/4053?cid=1811182
- [재단·지자체] 후원신청 지역발전은 지역장학생 후원에서 시작됩니다. [전북은행] 520-13-0354… — **로그인을 요구함** (로그인 요구(제목이 안 보이고 비밀번호 칸))
  https://www.jinjae.kr/main/?gc=877EUFQ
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
- [교내 소식] [교육혁신센터] 2026 AI in Edu(AIED) Awards - Best AI … — **다른 화면이 열림** (다른 글이 열림(제목 불일치))
  https://www.ewha.ac.kr/ewha/news/notice.do?mode=view&articleNo=368457&article.offset=0&articleLimit=10&no=342
- [교내 소식] [한국어센터] 입학식 단기근로학생 모집(12/3, 12/10) — **다른 화면이 열림** (본문이 안 그려짐(129자 — 판정 불가))
  https://www.korea.ac.kr/ko/566/subview.do?enc=Zm5jdDF8QEB8JTJGcG9ydGFsQm9hcmQlMkZrbyUyRjElMkYwMDAwNjAwMDAwMDAwNjE2ODklMkZwb3J0YWxCb2FyZFZpZXcuZG8lM0ZzaXRlSWQlM0RrbyUyNnR5cGUlM0QlMjZpZCUzRCUyNmFydGljbGVJZCUzRCUyNnBhZ2UlM0QlMjZzdGFydERhdGUlM0QlMjZlbmREYXRlJTNEJTI2ZmluZFR5cGUlM0QlMjZmaW5kV29yZCUzRCUyNg%3D%3D
- [교내 소식] [일반] ※신청기간변경 [HUSS-글로벌공생] 모집 안내 — **다른 화면이 열림** (다른 글이 열림(제목 불일치))
  https://www.kw.ac.kr/ko/life/notice.jsp?BoardMode=view&DUID=53731&tpage=1&searchKey=1&searchVal=&srCategoryId=
- [교내 소식] [클립서비스 주식회사] 뮤지컬 내한공연 프로모션 안내 — **다른 화면이 열림** (다른 글이 열림(제목 불일치))
  https://www.pusan.ac.kr/kor/CMS/Board/Board.do?mCode=MN095&mode=view&mgr_seq=3&board_seq=1512658
- [교내 소식] 인공지능혁신융합대학사업단 RE:Local 참가 수요조사 안내 — **다른 화면이 열림** (다른 글이 열림(제목 불일치))
  https://www.seoultech.ac.kr/service/info/notice/?do=commonview&searchtext=&searchtype=-1&nowpage=1&bnum=4691&bidx=898171&qidx=4691&cate=10&allboard=false&nowpage=1
- [실시간 공고] [교외] 2027년 1학기 농림축산식품부 장학생 .. — **열리지 않음(없는 주소)** (HTTP 404)
  https://scholarship.uos.ac.kr/scholarship/notice/notice/detail/20261201
- [실시간 공고] [홍보] 2026년 대전청년내일재단 하반기 인재육성(성취) 장학생 선발 안내(기간 연… — **게시판 목록이 열림** (다른 공고 제목만 여럿 보임(목록))
  https://www.dongguk.edu/article/JANGHAKNOTICE/list?pageNo=2#none
- [실시간 공고] (기한 연장) 2026학년도 국가우수장학금(이공계) 일시지원(한 학기 지원) 유형 장… — **열리지 않음(없는 주소)** (HTTP 404)
  https://www.dongguk.edu/article/JANGHAKNOTICE/view?nttId=26767024
- [실시간 공고] 2027학년도 관정재단 장학생 신청 안내 — **열리지 않음(없는 주소)** (HTTP 404)
  https://www.sejong.ac.kr/kor/intro/notice7.do?mode=view&articleNo=895641&article.offset=0&articleLimit=10
- [실시간 공고] [교외] 방일영문화재단 장학생 선발 안내(10/30 마감, 1학년 탈북학생, 학업장려… — **다른 화면이 열림** (본문이 안 그려짐(261자 — 판정 불가))
  https://www.sogang.ac.kr/ko/detail/551597?bbsConfigFk=141&namepage=ScholarshipNotice
- [정식 등록] auto-larshipdoarticleno377067 · [국가근로] 2026학년도 2학기 국가근로장학생 추가 모집 안내(교수학습개발센터) — **열리지 않음(없는 주소)** (열기 실패: page.goto: Timeout 20000ms exceeded.)
  https://www.ajou.ac.kr/kr/ajou/notice_scholarship.do?mode=view&articleNo=377067&article.offset=0&articleLimit=10
- [정식 등록·실시간 공고] auto-oarticleno160764nocat501 · [국제언어교육원] 2026년 겨울 학기 유학생활도우미 봉사장학생 모집 — **열리지 않음(없는 주소)** (HTTP 404)
  https://www.hongik.ac.kr/kr/newscenter/notice.do?mode=view&articleNo=160764&noCat=501
- [정식 등록] auto-amepagescholarshipnotice-00jgl50 · [교외] 해동과학문화재단 장학생 선발 안내(10/26 마감, 공학계열, 생활비 연 1… — **다른 화면이 열림** (다른 글이 열림(제목 불일치))
  https://www.sogang.ac.kr/ko/detail/551490?bbsConfigFk=141&namepage=ScholarshipNotice

### 열어 보지 않은 것 (세기만 했습니다)
- 게시판 목록 표식(#n-): 실시간 공고 1 — 원문 주소를 아직 못 찾은 글이라 앱이 이미 "게시판 목록"이라고 부릅니다
- 층2(한국장학재단에 등록된 재단 장학금): 19건 — 재단 홈페이지 주소뿐이라 앱이 "재단 홈페이지"라고 부릅니다(그중 공고문 사본이 있는 것 15건) · 바로잡은 원문이 있어 연 것 58건은 따로
- 마감이 지나 앱이 더는 보여 주지 않는 대외활동: 26건
- 앱에 실린 링크 2981건 중 이번 순서에 든 것 0건 (사이트마다 최대 8건 · 학교 서버를 몰아치지 않으려고)
