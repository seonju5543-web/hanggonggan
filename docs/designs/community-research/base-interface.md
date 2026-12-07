# 기준 인터페이스 — 게시판·모집·과팅·대화·지갑을 한 커뮤니티 틀에 담는 방식

조사일 2026-12-05. 사실(출처 있음)과 추정(「Inferences」)을 나눴다.
- **유아이볼 한도**: 이 조사에서 결과를 받은 호출은 5회다(에브리타임·당근·카카오톡 앱 필터, 커뮤니티 업종의 「플로팅 버튼」·「빈 화면」 컴포넌트). 이어서 부른 5회(에브리타임 게시판, 당근 커뮤니티, 토스 메인, 커뮤니티 바텀시트, 커뮤니티 글쓰기)는 「오늘의 무료 질문을 모두 사용하셨어요(10/10)」 응답으로 비어 왔다. 무료 등급은 검색마다 앞의 3개 결과만 보여 준다. 그래서 토스 화면, 에브리타임 게시판 목록·글쓰기 화면, 커뮤니티 업종 바텀시트 사례는 유아이볼로 보지 못했다(각 절 「Gaps」).
- **그림 사본**(스크래치패드에만 있음): `/tmp/claude-0/-home-user-hanggonggan/ea904601-1dd9-58df-bfd7-5f363e1764b2/scratchpad/uibowl/base-interface/` 안의 `everytime-store-2025-08.jpg`(에브리타임 스토어 8장), `daangn-store-2024-12.jpg`(당근 스토어 7장과 검색 1장), `kakaotalk-2025-09.jpg`(카카오톡 스토어 6장과 메인·검색 2장), `ours-a.jpg`·`ours-b.jpg`(우리 커뮤니티 shots 01~20). 원본 PNG는 같은 폴더의 `dl/`에 있다.
- **설계 문서 원문 사본**: `/tmp/claude-0/-home-user-hanggonggan/ea904601-1dd9-58df-bfd7-5f363e1764b2/scratchpad/web-dl/`에 Apple HIG JSON, SEED llms.txt, Material Components 문서, TDS HTML 사본을 두었다.

---

## 1. 에브리타임·당근·토스·카카오톡은 여러 기능을 한 틀에 어떻게 담는가(위 탭·아래 탭·홈 피드·세그먼트)

### Takeaway
네 앱 모두 **아래 탭(4~5개)으로 큰 기능을 나누고**, 한 탭 안의 하위 갈래는 **위쪽 글자 탭이나 칩**으로 나눈다. 대화(채팅)는 에브리타임·당근·카카오톡 셋 다 **아래 탭 한 칸**을 따로 받는다. 지갑·포인트는 탭을 따로 받지 않는다. 대화방(당근페이 송금)이나 그 기능의 화면 맨 위(에브리타임 강의평 포인트)에서 **그 자리에 나온다**.

### Cited Findings
**에브리타임**(유아이볼 자료 2025-08 · MAU 300만)
- 영어 화면의 아래 탭은 다섯 개다: `Home · Timetable · Board · Chat · Benefit`. 같은 화면의 빈 시간표 상태는 회색 한 줄 「No timetable in this semester」와 빨간 단추 「Create new timetable」뿐이다. 아래에는 「친구 이름 검색」 시트 손잡이가 붙어 있다 — [유아이볼 에브리타임 메인/시간표](https://uibowl.io/name/%EC%97%90%EB%B8%8C%EB%A6%AC%ED%83%80%EC%9E%84?patterns=%EB%A9%94%EC%9D%B8&imgId=cmdwl6f2o0021lc07ufbpej32)
- 홈의 구성: 학교 이름 머리줄과 오른쪽 검색·종(빨간 숫자 배지), 위쪽 카드, 바로가기 아이콘 줄(학교 홈·열람실 현황·학사 포털·사이버 강의실·학사 공지 등), 「실시간 인기 글」 목록과 「더 보기 >」 — [유아이볼 에브리타임 iPhone 스크린샷(스토어 8장)](https://uibowl.io/name/%EC%97%90%EB%B8%8C%EB%A6%AC%ED%83%80%EC%9E%84?patterns=iPhone%20%EC%8A%A4%ED%81%AC%EB%A6%B0%EC%83%B7)
- 채팅 화면(스토어 4번째 장): 머리에 글자 둘 「채팅 · 쪽지」가 있고, 밑에 칩 줄(재학생·24학번·경영학과…)이 있다. 그 아래에 그룹 채팅방 카드(「사회과학대 모여라」 「경영학과 전체 대화방」 「17학번 졸업생 모임」, 「참여 가능」 표시)가 이어진다. 오른쪽 아래에는 검은 원형 떠 있는 단추가 있다 — 같은 출처
- 그룹 채팅은 2023-12-12 리브랜딩 때 나왔다. 만든 사람이 **학번·학과로 참여를 제한**할 수 있다 — [ZDNet 2023-12-12](https://zdnet.co.kr/view/?no=20231212100106), [한국경제](https://www.hankyung.com/article/202312129601i), [비누랩스 뉴스룸](https://www.vinuteam.com/newsroom/19)

**당근**(유아이볼 자료 2024-12 · MAU 1,950만)
- 아래 탭 다섯: `홈 · 동네생활 · 동네지도 · 채팅 · 나의 당근` — [유아이볼 당근 검색/동네지도](https://uibowl.io/name/%EB%8B%B9%EA%B7%BC?patterns=%EA%B2%80%EC%83%89&patternName=%EB%8F%99%EB%84%A4%EC%A7%80%EB%8F%84). 2024년 9월 원래 있던 「내 근처」 탭을 지도 중심으로 바꿔 「동네지도」로 만들었다 — [전자신문 2024-09-20](https://www.etnews.com/20240920000161)
- 홈 맨 위에 당근알바·중고차·부동산 직거래가 붙는다. 서비스는 거래·커뮤니티·지도 세 목적으로 갈렸다 — [바이라인네트워크 2025-04](https://byline.network/2025/04/09_daangn/)
- 2025-12에는 「동네생활」 탭 **안을** 「모임」과 「카페」로 나누는 시험을 했다. 탭을 새로 만들지 않았다 — [머니투데이 2025-12-17](https://www.mt.co.kr/tech/2025/12/17/2025121610513090254)
- 스토어 장면(2024-12 자료, 그림을 직접 본 것)
  - 홈: 「서초동 ∨」와 검색·종, 다른 서비스로 가는 가로 칩 줄, 목록 줄(왼쪽 정사각 사진, 제목, 「동네 · 시간」, 굵은 가격, 오른쪽 아래 채팅·관심 수), **오른쪽 아래 주황 원형 「+」 단추**가 있다.
  - 동네생활: 맨 위에 모임 동그라미 줄(「모임 둘러보기」 등), 칩 줄(주제·인기글·동네맛집·취미생활)이 있다. 목록 줄은 갈래 이름, 제목, 미리보기, 「동네 · 시간 · 조회」, 오른쪽 사진으로 되어 있다.
  - 알바 상세: 아래 고정 줄에 「♡ · 전화문의 · 지원하기」가 있다.
  - 대화방: 머리에 물건 카드(「판매중 ∨ 선인장 팔아요 35,000원」)와 동작 칩(「약속 잡기」 「송금하기」)이 있다. 당근페이는 바텀시트(「송금하기 / 송금요청」)로 열린다.
  - 출처: [유아이볼 당근 iPhone 스크린샷](https://uibowl.io/name/%EB%8B%B9%EA%B7%BC?patterns=iPhone%20%EC%8A%A4%ED%81%AC%EB%A6%B0%EC%83%B7)

**카카오톡**(유아이볼 자료 2025-09 · MAU 4,800만)
- 아래 탭은 아이콘 다섯 개다(친구·채팅·지금·쇼핑·더보기). 채팅(30)과 지금(74)에 숫자 배지가 붙는다 — [유아이볼 카카오톡 검색/메인 1번째](https://uibowl.io/name/%EC%B9%B4%EC%B9%B4%EC%98%A4%ED%86%A1?patterns=%EA%B2%80%EC%83%89&imgId=cmg0cg7gp0005ju04jrcdvcwy)
- 「지금」 탭: 제목 밑에 알약 둘 「숏폼 / 오픈채팅」이 있다. 오픈채팅 목록 줄은 사진, 방 이름과 인원, 마지막 말, 시각으로 되어 있고, 밑에 「지금 뜨는 커뮤니티」 묶음이 있다. 검색 결과는 글자 탭(전체·메시지·채팅방·친구·프로필·채널)으로 나뉜다 — [유아이볼 카카오톡 iPhone 스크린샷](https://uibowl.io/name/%EC%B9%B4%EC%B9%B4%EC%98%A4%ED%86%A1?patterns=iPhone%20%EC%8A%A4%ED%81%AC%EB%A6%B0%EC%83%B7)
- 2025-09-23 친구 탭을 피드(격자) 꼴로 바꿨다가 반발을 샀다. 카카오는 12월 업데이트(12-15 목표)로 **목록을 다시 기본**으로 하고 피드는 고르는 보기로 남기기로 했다 — [한국경제 2025-11-23](https://www.hankyung.com/article/2025112395797), [ZDNet 2025-12-10](https://zdnet.co.kr/view/?no=20251210174759). 12-16부터 단계적으로 배포됐다(버전 25.11.0)는 것은 블로그 출처다. 친구 탭 맨 위가 「친구 / 소식」 두 탭이 됐다는 설명은 블로그 출처다 — [블로그](https://pleasedontbe.com/kakaotalk-update-rollback/). 유아이볼 자료(2025-09)는 이 되돌림 **이전** 화면이다.

**토스**(유아이볼 미확인 — 한도 소진)
- 하단 「전체」 탭이 있다(설정·토스프라임 진입 안내) — [토스피드](https://toss.im/tossfeed/article/toss-prime). 2021년 구성은 탭 5개 「홈·소비·혜택·주식·전체」였다(**옛 버전**) — [UXKit 블로그 2021](https://dev200ok.blogspot.com/2021/04/uxkit-toss.html)
- 토스증권 홈은 2022 개편 때 「내 주식 / 오늘의 발견」 두 탭으로 나뉘었다(아래 탭 안의 위쪽 탭) — [토스피드 MTS 홈 개편](https://toss.im/tossfeed/article/mts-new-home)

**참고 — 우리와 처지가 같은 앱**(서비스 앱 안에 「커뮤니티」가 아래 탭 한 칸)
- 숨고(2023-12)의 커뮤니티 탭
  - 머리 「커뮤니티」와 종·프로필이 있고, 글자 탭 「숨고생활 / 고수노하우」(밑줄)가 이어진다.
  - 그 아래 검색창, 갈래 아이콘 줄, 「지금 가장 뜨거운 숨고픽」 카드, 드롭다운 칩(서비스·지역)이 있다.
  - **오른쪽 아래 원형 연필 단추**가 있다. 아래 탭은 홈·고수찾기·커뮤니티·채팅·받은 견적이다.
  - 출처: [유아이볼 숨고 커뮤니티](https://uibowl.io/name/%EC%88%A8%EA%B3%A0?patterns=%EC%BB%A4%EB%AE%A4%EB%8B%88%ED%8B%B0&imgId=d562kl8373hjqtpkrrs8w6pr)
- 블라인드(2023-12, **옛 자료**)
  - 머리에 로고·검색창·**대화 아이콘**이 있다. 글자 탭 「홈 / 인기」, 채널 칩 줄과 「전체」, 「최신순 · 채널 보기」가 이어진다.
  - **오른쪽 아래 글자 붙은 「글쓰기」 알약 단추**가 있다. 아래 탭은 홈·회사·채용·알림·마이페이지다.
  - 출처: [유아이볼 블라인드 메인](https://uibowl.io/name/%EB%B8%94%EB%9D%BC%EC%9D%B8%EB%93%9C?patterns=%EB%A9%94%EC%9D%B8&imgId=v7ttfj3fvmrvnnsunvhonh5n)

### Inferences
- 「아래 탭 = 큰 기능, 위쪽 글자 탭·칩 = 그 안의 갈래」가 네 앱의 공통 문법이다. 카카오 「지금」의 숏폼/오픈채팅, 토스증권의 내 주식/오늘의 발견, 에브리타임 채팅의 채팅/쪽지, 당근 동네생활의 모임/카페가 모두 같은 꼴이다. 우리 커뮤니티는 이미 앱 아래 탭 한 칸이다. 그래서 **안쪽은 위쪽 탭 + 칩**으로 나누는 것이 관례와 맞는다(숨고 커뮤니티 탭이 바로 그 꼴).
- 대화는 세 앱에서 「모든 기능이 공유하는 한 받은편지함」이다. 당근 채팅 탭에는 중고거래·알바·부동산 대화가 한곳에 모인다. 우리 「대화」도 팀·과팅 방을 한 목록에 두는 지금 방식이 맞다. 다만 그 목록을 **게시판·모집과 같은 층의 탭**으로 둘지, **머리줄 아이콘**으로 뺄지는 갈린다(6절 후보 A·B).
- 돈·포인트는 독립 탭보다 **쓰는 자리에 붙는다**(당근페이 시트가 대화방 안에, 에브리타임 포인트가 강의평 화면 맨 위에). 「지갑」을 다섯 탭 중 하나로 두는 지금 틀은 레퍼런스에서 드문 배치다.
- 카카오의 피드 개편 반발과 되돌림은 「익숙한 목록을 기본으로, 새 보기는 선택으로」가 안전하다는 사례다(추정 — 반발 원인 분석 자료는 보지 않았다).

### Gaps
- 토스 앱의 2026년 현재 아래 탭 이름(「증권」인지 「주식」인지, 「토스페이」 탭이 있는지)은 공식 출처로 확인하지 못했다. 유아이볼 한도가 끝나 화면도 못 봤다.
- 에브리타임 아래 탭의 **한국어** 이름(영어 화면만 봄)과 「Benefit」 탭의 내용은 확인하지 못했다. 「채팅」 탭이 언제 아래 탭으로 올라왔는지 알려 주는 기사도 찾지 못했다.
- 에브리타임 채팅 화면의 검은 원형 단추가 정확히 무엇인지(방 만들기로 보임)는 그림만으로 확정하지 못했다.

---

## 2. 목록 한 줄·카드·바텀시트와 새 화면 — 무엇을 시트로, 무엇을 화면으로 여는가

### Takeaway
설계 문서와 레퍼런스 앱의 기준은 같다. **짧은 확인·선택·메뉴는 바텀시트**로, **길게 읽거나 입력창이 따로 있는 것(글 상세+댓글, 대화방)은 뒤로(<) 가는 새 화면**으로, **글쓰기처럼 입력이 긴 독립 작업은 닫기(X)가 붙은 전체 화면**으로 연다. 목록 한 줄은 「왼쪽 · 가운데 · 오른쪽」 세 칸이고, 줄 안에 누르는 곳을 여럿 섞지 않는다.

### Cited Findings
**시트 vs 화면 기준(설계 문서)**
- Apple HIG
  - 시트는 「requesting specific information … or presenting a simple task」에 쓴다. 「For complex or prolonged user flows, consider alternatives to sheets」 — 길고 여러 단계면 전체 화면 모달을 쓴다.
  - 「Display only one sheet at a time」 — 시트 위에 시트를 띄우지 않는다.
  - 메시지·메일의 **작성 시트는 전체 높이로만** 연다.
  - 「Support swiping to dismiss a sheet」. 저장 안 한 내용이 있으면 버릴지 묻는 확인을 띄운다.
  - Done 단추는 Cancel이나 Back과 짝을 짓는다.
  - 출처: [Apple HIG Sheets](https://developer.apple.com/design/human-interface-guidelines/sheets)
- 당근 SEED Bottom Sheet
  - 기본은 「아래로 드래그하거나 바깥을 누르면 닫힘」이다.
  - **복잡한 양식·결제처럼 실수하면 안 되는 작업, 시트 안에서 화면이 바뀌는 경우**에는 위에 닫기 단추를 두고 손잡이를 없애 실수로 닫히지 않게 한다.
  - 최대 높이는 화면의 90%다. **그보다 길면 스크롤보다 페이지로 표현하길 권장**한다.
  - 최대 너비는 480px이고, 스냅 포인트를 쓰면 손잡이가 꼭 있어야 한다.
  - 출처: [SEED Bottom Sheet](https://seed-design.io/llms/components/bottom-sheet.txt)
- 당근 SEED Top Navigation
  - 뒤로(<)는 「이전 화면으로 이동」이다. 예시 그림이 **2단계 게시글 상세 → 피드로 Back**이다.
  - 닫기(X)는 「현재 레이어/플로우 종료, 입력 값이 폐기될 수 있음」이다. 예시 그림이 **글쓰기 화면의 Close → 처음 들어온 곳**이다.
  - 출처: [SEED Top Navigation](https://seed-design.io/llms/components/top-navigation.txt)
- 당근 SEED Menu Sheet
  - 「작업과 관련된 선택지를 제공하는 시트」다. 삭제·신고·나가기는 Critical 톤으로 쓴다.
  - **스크롤이 생기지 않게** 그룹과 개수를 유지한다. 머리 제목은 한 줄이고, 설명은 꼭 필요할 때만 넣는다.
  - 출처: [SEED Menu Sheet](https://seed-design.io/llms/components/menu-sheet.txt)
- 토스 TDS BottomSheet: 「페이지를 벗어나지 않고 사용자에게 추가적인 상세 설명을 보여주거나, 특정 액션을 유도하고 싶을 때」 쓴다 — [TDS Mobile BottomSheet](https://tossmini-docs.toss.im/tds-mobile/components/bottom-sheet/)
- Material 3: 바텀시트는 「secondary content anchored to the bottom of the screen」이다. standard(본 화면과 공존)와 modal(뒤를 어둡게 덮음) 두 갈래가 있다 — [Material Components BottomSheet 문서](https://github.com/material-components/material-components-android/blob/master/docs/components/BottomSheet.md)
- 토스 제품 원칙 「One thing per one page」: 한 화면에 목표·행동 하나만 둔다. 그 결과 여러 단계 퍼널이 생긴다 — [토스 기술 블로그 엔지니어링 노트 1](https://toss.tech/article/engineering-note-1), [토스 기술 블로그 「모티베이션을 디자인하기」](https://toss.tech/article/design-motivation), [pxd 토스 디자인 컨퍼런스 후기](https://story.pxd.co.kr/1411)

**레퍼런스 앱의 실제 배치(그림을 직접 봄)**
- 에브리타임 글 상세는 **새 화면**이다.
  - 머리는 「< 자유게시판 / 한국대 서울캠」이다. 본문 밑에 공감·댓글·스크랩 수와 「공감」 「스크랩」 단추가 있다.
  - 댓글은 「익명1 · 익명(글쓴이) · 익명3」처럼 번호가 붙고, 답글은 들여 쓴다.
  - **댓글 입력줄이 아래에 고정**돼 있고 그 왼쪽에 「익명」 체크가 있다.
  - 출처: [유아이볼 에브리타임 스토어 2번째 장](https://uibowl.io/name/%EC%97%90%EB%B8%8C%EB%A6%AC%ED%83%80%EC%9E%84?patterns=iPhone%20%EC%8A%A4%ED%81%AC%EB%A6%B0%EC%83%B7)
- 당근
  - 알바 상세는 **새 화면 + 아래 고정 행동 줄**(전화문의·지원하기)이다.
  - 부동산·중고차 직거래는 **X로 닫는 전체 화면**이다.
  - 당근페이 송금은 **대화방 위 바텀시트**다.
  - 출처: [유아이볼 당근 iPhone 스크린샷](https://uibowl.io/name/%EB%8B%B9%EA%B7%BC?patterns=iPhone%20%EC%8A%A4%ED%81%AC%EB%A6%B0%EC%83%B7)
- 카카오톡: 대화방과 프로필은 전체 화면이다 — [유아이볼 카카오톡 iPhone 스크린샷](https://uibowl.io/name/%EC%B9%B4%EC%B9%B4%EC%98%A4%ED%86%A1?patterns=iPhone%20%EC%8A%A4%ED%81%AC%EB%A6%B0%EC%83%B7)

**목록 한 줄 기준**
- TDS ListRow: 「left · contents · right 세 영역으로 나뉘어」 있다.
  - left는 아이콘·이미지로 항목을 직관적으로 알게 한다.
  - contents는 주요 텍스트 정보다.
  - right는 「부가적인 정보나 상호작용 요소」를 둔다.
  - 구분선·위아래 여백·로딩 상태 옵션이 있다.
  - 출처: [TDS ListRow 이해하기](https://tossmini-docs.toss.im/tds-mobile/components/ListRow/list-row-overview/)
- 앱인토스 안내(검색 요약 — 원문 문장은 내려받은 쪽에서 찾지 못함): 「화면 맨 위에 Top, 그 아래에 ListRow를 쓰면 대부분의 화면을 빠르게 만들 수 있다」, 「Card UI 대신 ListRow를 쓸 수 있다」 — [앱인토스 TDS 컴포넌트](https://developers-apps-in-toss.toss.im/design/components.html)
- SEED List
  - List Item은 「사용자가 빠르게 인지하고 단순한 액션을 필요로 할 때」 쓴다.
  - **「List Item은 표현 공간에 제약이 있기 때문에 복잡하게 상호작용 요소를 조합하지 마세요」**.
  - 좌우 간격은 16px보다 좁히지 않는다. List Header로 묶어 쓴다.
  - 출처: [SEED List](https://seed-design.io/llms/components/list.txt)
- 레퍼런스 줄 모양(그림을 직접 봄)
  - 에브리타임 인기 글 줄: 별명, 굵은 제목, 미리보기 두 줄, 게시판 이름·날짜, 공감·댓글 수 — [유아이볼 에브리타임 스토어 1번째 장](https://uibowl.io/name/%EC%97%90%EB%B8%8C%EB%A6%AC%ED%83%80%EC%9E%84?patterns=iPhone%20%EC%8A%A4%ED%81%AC%EB%A6%B0%EC%83%B7)
  - 당근 줄: 왼쪽 사진, 제목, 「동네 · 시간」, 굵은 가격, 오른쪽 아래 숫자 — [유아이볼 당근 스토어 1번째 장](https://uibowl.io/name/%EB%8B%B9%EA%B7%BC?patterns=iPhone%20%EC%8A%A4%ED%81%AC%EB%A6%B0%EC%83%B7)
  - 카카오 오픈채팅 줄: 사진, 방 이름과 인원, 마지막 말, 시각·안 읽음 배지 — [유아이볼 카카오톡 스토어 3번째 장](https://uibowl.io/name/%EC%B9%B4%EC%B9%B4%EC%98%A4%ED%86%A1?patterns=iPhone%20%EC%8A%A4%ED%81%AC%EB%A6%B0%EC%83%B7)

**우리 지금 틀(저장소 관찰)**
- 글 상세(댓글·입력줄 포함), 글쓰기, 팀 지원, 과팅 상세, **대화방까지 전부** 같은 바텀시트 `#detail-sheet`로 열린다 — [social.js `openSheetShell` 부분](/home/user/hanggonggan/social.js), shots [06-post-sheet](/home/user/hanggonggan/docs/designs/mockups/social/shots/06-post-sheet.jpg)·[07-compose](/home/user/hanggonggan/docs/designs/mockups/social/shots/07-compose.jpg)·[09-team-apply](/home/user/hanggonggan/docs/designs/mockups/social/shots/09-team-apply.jpg)·[12-gating-sheet](/home/user/hanggonggan/docs/designs/mockups/social/shots/12-gating-sheet.jpg)·[15-room](/home/user/hanggonggan/docs/designs/mockups/social/shots/15-room.jpg)
- 모집 목록 카드 한 장에 누르는 곳이 셋이다: 카드, 「신고·차단」 링크, 「지원하기」 단추 — [08-team-list](/home/user/hanggonggan/docs/designs/mockups/social/shots/08-team-list.jpg)

### Inferences
- 우리 기준안(세 갈래):
  - **새 화면(< 뒤로)**: 글 상세+댓글, 모집 글 상세, 과팅 글 상세, 대화방, 지갑 전체 내역. 길고, 입력줄이 따로 있고, SEED의 「90% 넘으면 페이지」 조건에 걸린다.
  - **전체 화면(X 닫기)**: 글쓰기, 모집 글 쓰기, 과팅 글 열기. 입력이 길어 실수로 쓸려 닫히면 안 된다(HIG 작성 시트 전체 높이 · SEED 글쓰기 Close 예시).
  - **바텀시트**: 지원·참가 확인(한마디와 토큰 값), 신고·차단·삭제 메뉴(Menu Sheet, Critical 톤), 정렬·필터, 학교 확인·닉네임처럼 한두 칸짜리 입력.
- 지금처럼 대화방을 시트로 열면 두 문제가 생긴다. 메시지를 위로 넘기다 시트가 같이 끌려 닫힐 수 있다(우리 규칙은 「시트는 아래로 쓸어 닫음」). 방 안에서 신고 시트를 열면 시트 위 시트가 된다(HIG 「one sheet at a time」 위반). 둘 다 그림과 문서로 본 판단이고, 실제 손으로 재현해 보지는 않았다.
- 글쓰기를 시트로 둘 거라면 HIG대로 「쓰던 글이 있으면 쓸어 닫을 때 확인」을 붙여야 한다. 우리 `sc.drafts`(임시 저장)가 있어 피해는 줄지만 같은 기준은 아니다.
- 모집 카드의 「신고·차단」은 SEED List 원칙(줄 안에 상호작용 섞지 않기)과 맞지 않는다. 상세 화면의 「⋯」 메뉴 시트로 옮기고, 줄은 통째로 누르는 곳 하나로 두는 것이 레퍼런스(에브리타임·당근 줄 어디에도 신고 단추가 없음)와 같다.

### Gaps
- 에브리타임 게시판 **목록** 화면과 **글쓰기** 화면(전체 화면인지, 시트인지)은 유아이볼 한도 때문에 보지 못했다.
- 커뮤니티 업종의 바텀시트 사례(유아이볼 `search_components 바텀시트`)는 한도로 비어 왔다.
- 정적 PWA(바닐라 JS)에서 「새 화면 + 뒤로」를 history API로 할 때 iOS 뒤로 쓸기와 충돌하는지는 이 조사에서 확인하지 않았다(구현 단계 확인 거리).

---

## 3. 토스 TDS·당근 SEED·Material 3·Apple HIG의 탭·세그먼트·목록·시트·쓰기 단추(FAB) 규칙

### Takeaway
네 시스템 모두 다섯 가지에서 같다.
- 아래 탭은 5개 이하에 이동 전용이다.
- 위쪽 탭은 화면 맨 위에서 콘텐츠 전체를 바꾸는 이동이다.
- 세그먼트는 같은 내용을 거르거나 보기를 바꾸는 조작이고, 4~5개 이하로 한 화면에 하나만 둔다.
- 쓰기 단추(FAB)는 그 화면의 주 행동 **하나**, 오른쪽 아래.
- 빈·오류 상태는 「그림·제목·(설명)·해결 단추」 한 묶음이다.

### Cited Findings
**아래 탭(탭 바·내비게이션 바)**
- HIG
  - 「Use a tab bar to support navigation, not to provide actions」.
  - 탭 바는 늘 보여야 한다(가리는 건 모달일 때만).
  - 「it's generally easier to navigate among fewer tabs」, 「Avoid overflow tabs」(넘치면 More 탭).
  - 「Don't disable or hide tab bar buttons … If a section is empty, explain why its content is unavailable」.
  - 라벨은 「single words whenever possible」, 배지는 「Reserve badges for critical information」.
  - iOS 26: 탭 바가 「floats above content at the bottom of the screen」. 미니 플레이어 같은 액세서리가 붙은 탭 바는 아래로 스크롤할 때 줄어들 수 있고, 맨 뒤에 검색 탭을 둘 수 있다.
  - 출처: [Apple HIG Tab bars](https://developer.apple.com/design/human-interface-guidelines/tab-bars)
- SEED Bottom Navigation
  - **5개를 넘지 않게**, 더 필요하면 화면 위쪽 Tabs를 쓴다.
  - 라벨은 한글 5자 이내다.
  - 배지는 점(작게)이나 숫자(1~99, 넘으면 99+)다. **3개 이상 탭에 배지 금지**.
  - 아이콘은 Fill 한 가지 스타일만 쓴다.
  - 출처: [SEED Bottom Navigation](https://seed-design.io/llms/components/bottom-navigation.txt)
- Material 3: 「Navigation bars can have three to five destinations」 — [Material Components BottomNavigation 문서](https://github.com/material-components/material-components-android/blob/master/docs/components/BottomNavigation.md)

**위쪽 탭**
- SEED Tabs
  - Line·Chip 두 스타일이 있다. Large는 「화면 전체 콘텐츠를 전환하는 Navigation」, Medium은 좁은 영역의 서브 콘텐츠용이다.
  - Line Fill 배치는 **최대 5개**이고, 6개 이상이거나 라벨이 길면 Hug(가로 스크롤)를 쓴다.
  - **2단 구조는 「1차 분류에는 Line, 2차 분류에는 Chip」**이다. Chip 탭이 화면 전체를 바꾸면 Solid, 일부만 바꾸면 Outline이다.
  - 화면의 다른 Chip과 스타일을 달리한다.
  - 새 콘텐츠 배지는 「확인하면 사라지는 동작」이고 「여러 탭에 동시에 표시하는 것은 지양」한다.
  - 출처: [SEED Tabs](https://seed-design.io/llms/components/tabs.txt)
- Material 3: 「Primary tabs are placed at the top of the content pane under an app bar. They display the main content destinations」. 「Secondary tabs are used within a content area to further separate related content」 — [Material Components Tabs 문서](https://github.com/material-components/material-components-android/blob/master/docs/components/Tabs.md)
- TDS Tab: 「여러 콘텐츠를 한 화면에서 효율적으로 전환」한다. 아이템이 많으면 `fluid`로 가로 스크롤한다 — [TDS Tab](https://tossmini-docs.toss.im/tds-mobile/components/tab/)

**세그먼트**
- SEED Segmented Control
  - **4개 이하**, **한 화면에 하나만** 둔다.
  - 「Tabs는 탐색(Navigation)을 위한 것이고, Segmented Control은 조작(Manipulation)을 위한 것」이다. 세그먼트는 자기가 제어하는 콘텐츠 **바로 위**에 두고 현재 뷰의 데이터만 바꾼다. 필터링·정렬·보기 전환용이다.
  - 출처: [SEED Segmented Control](https://seed-design.io/llms/components/segmented-control.txt)
- HIG
  - 「closely related choices that affect an object, state, or view」, iPhone에서는 「no more than about five segments」.
  - 라벨은 명사로 쓰고, 「A segmented control that displays text labels doesn't need introductory text」.
  - **「For switching between completely separate sections of an app, use a tab bar instead」**.
  - 출처: [Apple HIG Segmented controls](https://developer.apple.com/design/human-interface-guidelines/segmented-controls)

**쓰기 단추(FAB)**
- SEED FAB
  - **화면 우측 하단**에 두고 **「화면 내 주요 액션으로 하나만 존재」**한다.
  - 가장자리와 아래 고정 요소에서 20만큼 띄운다.
  - 선택지가 여럿이면 Menu Type을 쓴다.
  - **스낵바는 늘 FAB 위**에 뜬다.
  - Extended(글자 라벨)는 짧게 쓰고, 색은 바꿀 수 없다.
  - 보조 행동은 Contextual Floating Button으로 따로 쓴다.
  - 출처: [SEED FAB](https://seed-design.io/llms/components/floating-action-button.txt)
- SEED Contextual Floating Button: 「조건적으로 노출되는 보조 액션」이다. 콘텐츠 근처에 여러 개 둘 수 있다(예: 맨 위로, 새 글 n개) — [SEED Contextual Floating Button](https://seed-design.io/llms/components/contextual-floating-button.txt)
- Material 3: 「A floating action button (FAB) represents the primary action of a screen」. 예시 배치는 `layout_gravity="bottom|end"`이다. 스낵바가 FAB를 가리지 않게 움직인다 — [Material Components FAB 문서](https://github.com/material-components/material-components-android/blob/master/docs/components/FloatingActionButton.md)
- 레퍼런스(그림을 직접 봄): 당근 홈은 주황 원형 「+」, 숨고 커뮤니티는 원형 연필, 블라인드는 글자 붙은 「글쓰기」 알약, 에브리타임 채팅은 검은 원형이다. **모두 오른쪽 아래 하나**다(1절 출처들).

**목록·시트·결과 상태**
- 목록: TDS ListRow 세 영역, SEED List 「복잡한 상호작용 조합 금지」(2절 출처).
- 시트: HIG·SEED·TDS(2절 출처).
- SEED Result Section
  - 구성은 「Asset + Title + (Description) + (Button)」이다. 크기는 둘이다: 전체 화면 Large, 카드·섹션 안 Medium.
  - **Empty**: 「사용자가 무엇을 해야 할지 알려주어 행동을 유도」한다. Empty 그림은 주로 아이콘으로 쓴다.
  - **Error**: 「다음에 취해야 할 행동을 명확하게」 안내한다.
  - 실패 화면 단추는 처지에 맞춰 고른다: 뒤로(<) = 고칠 게 있음, 닫기(X) = 임시 레이어, 「돌아가기」 = 안전한 곳으로, 「다시시도」 = 같은 작업 재실행.
  - 출처: [SEED Result Section](https://seed-design.io/llms/components/result-section.txt)
- TDS Result 예시 문구: 제목 「다시 시도해주세요」, 설명 「시스템에 잠깐 문제가 생겨 화면을 불러오지 못했어요.」, 단추 「다시 시도하기」 — [TDS Result](https://tossmini-docs.toss.im/tds-mobile/components/result/)
- 레퍼런스 빈 상태(그림을 직접 봄)
  - 당근 중고차 판매내역: 칩에 개수(「판매중 0 · 거래완료 0 · 숨김 0」)가 있고, 가운데 회색 한 줄 「판매중인 게시글이 없어요」만 있다(그림·단추 없음) — [유아이볼 당근 내역/중고차](https://uibowl.io/name/%EB%8B%B9%EA%B7%BC?patterns=%EB%82%B4%EC%97%AD&imgId=cm49g1kn1001jjf0cogdqkg7a)
  - 라우드소싱: 얼굴 아이콘, 「아직 개최된 콘테스트가 없어요.」, 단추 「콘테스트 개최하기」 — [유아이볼 라우드소싱 마이페이지](https://uibowl.io/name/%EB%9D%BC%EC%9A%B0%EB%93%9C%EC%86%8C%EC%8B%B1?patterns=%EB%A7%88%EC%9D%B4%ED%8E%98%EC%9D%B4%EC%A7%80&imgId=clx0frzey002djt0cqrf7jcje)
  - 에브리타임 시간표: 한 줄과 단추 하나 — 1절 출처
- SEED Loading
  - **1초 안 로딩은 아무것도 표시하지 않는다**(깜빡임).
  - 1~4초는 Progress Circle이나 Skeleton이다. 목록처럼 반복되는 화면은 Skeleton, 무한 스크롤 추가 로딩은 Progress Circle이다.
  - 출처: [SEED Loading 패턴](https://seed-design.io/llms/patterns/loading.txt)

**가져다 쓸 수 있는가(라이선스)**
- SEED Design은 **Apache-2.0**이다. React·CSS·Figma·MCP 패키지가 있고, 문서는 `seed-design.io/llms.txt`로 기계가 읽을 수 있다 — [GitHub daangn/seed-design](https://github.com/daangn/seed-design), [SEED llms.txt](https://seed-design.io/llms.txt)
- TDS UI Kit은 「모든 자료의 권리는 … 토스에 있어요」라고 적혀 있다. 사용은 앱인토스 서비스 범위 안으로 제한된다 — [앱인토스 TDS 컴포넌트](https://developers-apps-in-toss.toss.im/design/components.html)

### Inferences
- 우리 규칙(서체 한 벌·`style.css` 토큰만)을 지키려면 SEED CSS 패키지를 통째로 들여올 수 없다(색·간격 토큰이 SEED 것으로 바뀐다). 가져올 것은 **글로 적힌 규칙**(탭 2단, FAB 하나, 시트 90%, 결과 상태 묶음, 로딩 1초 규칙)이다. SEED는 Apache-2.0이고 llms.txt로 규칙을 그대로 읽을 수 있어 「기준」 문서로 삼기 가장 좋다. TDS는 구조 규칙만 참고하고 자산·코드는 쓰지 않는다.
- 우리 앱 아래 탭은 6칸(홈·장학금·대외활동·신청내역·커뮤니티·MY — [shots 04](/home/user/hanggonggan/docs/designs/mockups/social/shots/04-board-hot.jpg) 아래쪽)이다. SEED(5개 이하)·M3(3~5)·HIG(적을수록, 넘침 피함) 기준을 넘는다. 커뮤니티 범위 밖이지만, 커뮤니티 안에 탭을 하나 더 두는 안은 이 문제를 키운다(6절 후보 D 기각 이유).
- 우리 「과팅」의 칩 「과팅·학팅 글 / 자동 매칭 / 내 프로필」과 「모집」의 칩 「모집 글 / 팀 구해요 / 받은·보낸 신청」은 거르기(필터)와 다른 기능·설정을 한 줄에 섞었다. SEED의 「세그먼트·칩 = 같은 콘텐츠 조작, 탭 = 다른 콘텐츠로 이동」 구분과 맞지 않는다([08-team-list](/home/user/hanggonggan/docs/designs/mockups/social/shots/08-team-list.jpg), [11-gating-list](/home/user/hanggonggan/docs/designs/mockups/social/shots/11-gating-list.jpg)).
- 우리 화면 오른쪽 아래에는 이미 도우미 마스코트 단추 `.chat-fab`(끌어서 옮김)가 모든 화면에 떠 있다 — [index.html `btn-chat-fab`](/home/user/hanggonggan/index.html), [style.css `.chat-fab`](/home/user/hanggonggan/style.css). 쓰기 FAB를 오른쪽 아래에 두면 SEED의 「FAB 하나」 규칙과 부딪힌다. 지금도 모집 목록의 「지원하기」를 가린다([08-team-list](/home/user/hanggonggan/docs/designs/mockups/social/shots/08-team-list.jpg)). 커뮤니티 화면에서는 마스코트를 숨기거나 자리를 옮겨야 한다(개발자 결정 거리).

### Gaps
- m3.material.io와 HIG 웹 페이지는 자바스크립트로 그려져 WebFetch로 본문을 못 받았다. M3는 같은 팀의 Material Components(Android) 문서로, HIG는 Apple의 문서 JSON으로 대신 읽었다. M3의 「한 화면 FAB 하나」 문장 원문과 M3 Expressive(2025) FAB 메뉴 규칙 원문은 확인하지 못했다.
- TDS ListRow 「영역 구성하기」의 세부 규칙(줄 높이 S·M·L·XL 등)은 검색 요약으로만 봤다.

---

## 4. 여러 기능의 일관성을 지키면서 기능마다 개성을 남기는 방법

### Takeaway
레퍼런스 앱은 **겉틀(머리줄·탭·목록 줄·시트·쓰기 단추·결과 상태)을 한 벌로 고정**하고, 개성은 세 곳에만 둔다.
- 목록 줄의 **오른쪽 숫자 하나**(가격·시급·인원·값)
- 상세 화면의 **아래 고정 행동 줄**(채팅하기·지원하기·전화문의)
- 대화방 **머리의 출처 카드**

기능 사이 연결은 「다른 탭으로 보내기」가 아니라 **그 자리에 시트나 카드로 끼워 넣기**다.

### Cited Findings
- 당근은 중고거래·동네생활·알바·부동산·중고차를 같은 목록 줄 문법(사진·제목·「동네·시간」·굵은 숫자·작은 반응 수)으로 그린다. 바뀌는 것은 굵은 숫자의 뜻(가격 / 시급 / 월세)과 상세의 아래 행동 줄(알바는 「전화문의·지원하기」)이다 — [유아이볼 당근 iPhone 스크린샷](https://uibowl.io/name/%EB%8B%B9%EA%B7%BC?patterns=iPhone%20%EC%8A%A4%ED%81%AC%EB%A6%B0%EC%83%B7)
- 당근 대화방은 머리에 **물건 카드와 상태**(「판매중 ∨」)와 **다음 행동 칩**(「약속 잡기」 「송금하기」)을 둔다. 돈은 **대화방 위 바텀시트**(「송금하기 / 송금요청」)로 움직인다 — 같은 출처
- 당근은 서비스를 거래·커뮤니티·지도 세 목적으로 나눴다. 동네생활 탭 안 「모임/카페」 시험처럼 **새 기능도 기존 탭 안의 갈래로** 넣는다 — [바이라인네트워크](https://byline.network/2025/04/09_daangn/), [머니투데이](https://www.mt.co.kr/tech/2025/12/17/2025121610513090254)
- 카카오톡은 아래 탭마다 같은 머리줄 문법(제목과 오른쪽 아이콘)을 쓰고, 탭 안 갈래만 알약(「숏폼/오픈채팅」)으로 둔다. 숏폼을 대화방에 공유하는 장면도 스토어 그림에 있다 — [유아이볼 카카오톡 iPhone 스크린샷](https://uibowl.io/name/%EC%B9%B4%EC%B9%B4%EC%98%A4%ED%86%A1?patterns=iPhone%20%EC%8A%A4%ED%81%AC%EB%A6%B0%EC%83%B7)
- 에브리타임은 강의실 검색 화면 맨 위에 **「내 포인트 현황 16 포인트 >」 줄**을 두고, 그 밑에 **「강의평 등록하고 10 포인트 적립하기 >」** 알림 상자를 둔다. 포인트를 버는 행동 바로 옆에 보상을 적는다 — [유아이볼 에브리타임 검색/강의실](https://uibowl.io/name/%EC%97%90%EB%B8%8C%EB%A6%AC%ED%83%80%EC%9E%84?patterns=%EA%B2%80%EC%83%89&patternName=%EA%B0%95%EC%9D%98%EC%8B%A4)
- SEED는 하나의 토큰·컴포넌트 원천으로 React·iOS·Android·Lynx 화면을 맞춘다 — [GitHub daangn/seed-design](https://github.com/daangn/seed-design). 탭 2단 규칙은 「1차 Line, 2차 Chip」이다 — [SEED Tabs](https://seed-design.io/llms/components/tabs.txt)
- 토스 제품 원칙(『유난한 도전』 요약, 2차 출처): Simplicity 아래 UX 원칙으로 「One thing per One Page · Tap & Scroll · Easy to Answer · **Value First Cost Later** · No Ads Patterns · Context-based · No More Loading · Sleek Experience」를 든다 — [disquiet 요약](https://disquiet.io/articles/wVs1w2), [메일리 요약](https://maily.so/eddy/posts/knrjvlp1rld)
- 우리 쪽에도 이미 연계가 하나 있다. 대외활동 상세 시트 안에 「팀원 모집」 묶음(모집 글 줄, 「팀원 모집 글 쓰기」, 「전체 보기」)과 「이야기」 묶음이 붙는다 — [19-activity-sheet-team](/home/user/hanggonggan/docs/designs/mockups/social/shots/19-activity-sheet-team.jpg)

### Inferences
- 우리에게 옮기면(추정):
  - **일관 부분(한 벌)**: 머리줄(제목 「커뮤니티」와 토큰 알약), 1차 글자 탭, 2차 칩(거르기만), 3칸 목록 줄, 오른쪽 아래 쓰기 단추 하나, 시트·새 화면 규칙(2절), 결과 상태 한 묶음.
  - **분야별 개성**:
    - 줄 오른쪽 숫자: 게시판 = 추천·댓글, 모집 = 「n명 찾는 중」 또는 지원 값, 과팅 = 「3:3」과 참가 값, 대화 = 안 읽음 수, 지갑 = ±토큰.
    - 상세 아래 행동 줄: 게시판 = 댓글 입력줄, 모집 = 「지원하기」, 과팅 = 「상대 팀으로 신청」, 대화 = 메시지 입력줄.
    - 과팅만 프로필 사진 카드(지금의 주선 팀 3/3 카드)를 둔다.
- **기능 연계 기준(당근·에브리타임 방식)**:
  - ① 대화방 머리에 출처 카드: 모집 글·과팅 글 제목, 상태(지원 수락됨·맡긴 토큰 n), 다음 행동 칩.
  - ② 토큰은 쓰는 자리의 확인 시트에서 움직인다. 지갑 탭으로 보내지 않는다. 지금도 시트이지만 「가치 먼저, 값은 나중」 순서로 줄인다.
  - ③ 토큰을 버는 행동 옆에 「+n」을 적는다(베스트 글, 답변 채택).
  - ④ 지갑은 잔액·내역·받는 법만 둔다.
- 「값이 얼마인가」를 시트 첫 줄 상자로 크게 쓰는 지금 방식([09-team-apply](/home/user/hanggonggan/docs/designs/mockups/social/shots/09-team-apply.jpg): 「올린 사람이 정한 값은 토큰 3개예요…」와 세 줄 설명)은 토스의 「Value First Cost Later」와 반대 순서다. 값은 단추 글자(「토큰 3개 맡기고 지원」) 하나로 충분하다는 판단이 가능하다(추정, 시험해 보지 않음).

### Gaps
- 토스 제품 원칙 목록은 책 요약(2차 출처)으로만 봤다. 토스 공식 원문 목록은 찾지 못했다.
- 「대화방 머리 출처 카드」가 실제 완료율을 올린다는 수치 근거는 찾지 못했다(사례만 있음).

---

## 5. 한국 대학생이 기대하는 커뮤니티 화면 관례(에브리타임 기준)

### Takeaway
에브리타임 사용자는 다섯 가지를 기본으로 기대한다.
- **익명이 기본인 댓글 입력줄**(체크 「익명」, 「익명1 · 익명(글쓴이)」 번호)
- 글 상세 = 새 화면과 아래 고정 댓글 입력줄
- 「실시간 인기 글」류 인기 묶음과 「더 보기」
- 공감·댓글·스크랩 숫자
- 학번·학과로 거르는 그룹 채팅

포인트는 그것을 버는 화면 맨 위에 보인다.

### Cited Findings
- 글 상세: 머리 「< 자유게시판 / 학교 캠퍼스」, 익명 글쓴이·날짜, 굵은 제목, 공감·댓글·스크랩 숫자와 「공감」 「스크랩」 단추가 있다. 댓글은 「익명1」 「익명(글쓴이)」 「익명3」으로 번호가 붙고 답글은 들여 쓴다. 아래 고정 입력줄 왼쪽에 「익명」 체크가 있다 — [유아이볼 에브리타임 스토어 2번째 장(2025-08)](https://uibowl.io/name/%EC%97%90%EB%B8%8C%EB%A6%AC%ED%83%80%EC%9E%84?patterns=iPhone%20%EC%8A%A4%ED%81%AC%EB%A6%B0%EC%83%B7)
- 홈: 「실시간 인기 글」 줄(별명·제목·미리보기·게시판 이름·공감·댓글 수·날짜)과 「더 보기 >」, 학교 생활 바로가기 아이콘 — 같은 출처 1번째 장
- 검색: 최근 검색어 칩(지우기 ×, 「전체 삭제」)과 인기 검색어 칩 — [유아이볼 에브리타임 검색](https://uibowl.io/name/%EC%97%90%EB%B8%8C%EB%A6%AC%ED%83%80%EC%9E%84?patterns=%EA%B2%80%EC%83%89)
- 강의실: 「내 포인트 현황 16 포인트 >」 줄, 「강의평 등록하고 10 포인트 적립하기」 안내, 강의평 줄의 「인기」 빨간 배지 — [유아이볼 에브리타임 검색/강의실](https://uibowl.io/name/%EC%97%90%EB%B8%8C%EB%A6%AC%ED%83%80%EC%9E%84?patterns=%EA%B2%80%EC%83%89&patternName=%EA%B0%95%EC%9D%98%EC%8B%A4)
- 그룹 채팅: 학번·학과로 참여 제한. 신입생 환영방부터 졸업생 모임까지 쓴다. 실명이나 별명 중에 고른다(앱스토어 설명) — [ZDNet](https://zdnet.co.kr/view/?no=20231212100106), [비누랩스 뉴스룸](https://www.vinuteam.com/newsroom/19), [앱스토어](https://apps.apple.com/kr/app/%EC%97%90%EB%B8%8C%EB%A6%AC%ED%83%80%EC%9E%84/id642416310)
- 아래 탭 Home · Timetable · Board · Chat · Benefit — [유아이볼 에브리타임 메인/시간표](https://uibowl.io/name/%EC%97%90%EB%B8%8C%EB%A6%AC%ED%83%80%EC%9E%84?patterns=%EB%A9%94%EC%9D%B8&imgId=cmdwl6f2o0021lc07ufbpej32)
- 우리 지금 틀과 견주기(저장소 관찰)
  - 같은 것: 익명 체크(「익명으로 (끄면 닉네임이 보여요)」), 「베스트」 표시, 「추천 n · 댓글 n」 숫자, 「인기」 칩.
  - 다른 것: 글 상세가 시트이고, 입력줄이 시트 안 맨 아래에 있다 — [04-board-hot](/home/user/hanggonggan/docs/designs/mockups/social/shots/04-board-hot.jpg), [06-post-sheet](/home/user/hanggonggan/docs/designs/mockups/social/shots/06-post-sheet.jpg)

### Inferences
- 우리 학생들에게 가장 낯선 부분은 「글 상세가 시트로 뜨는 것」과 「대화방이 시트로 뜨는 것」일 가능성이 크다. 에브리타임·카카오톡 둘 다 새 화면이다(추정, 사용자 시험 없음).
- 익명 체크 문구 「익명으로 (끄면 닉네임이 보여요)」의 괄호 설명은 에브리타임이 쓰지 않는다(체크 글자 「익명」 하나). 해피토크 줄이기 대상이다(추정).
- 「베스트」는 에브리타임의 HOT/BEST 관례와 이름이 맞는다. 다만 우리 게시판 탭의 칩 「인기 / 내 글 / 저장한 글 / 자유게시판 …」은 「내 것」과 「게시판 목록」이 한 줄에 섞였다. 에브리타임은 「내가 쓴 글 · 댓글 단 글 · 스크랩」을 게시판 목록 쪽 고정 메뉴로 둔다(**학습 지식 — 이 조사에서 그림으로 확인 못 함**).

### Gaps
- 에브리타임 **게시판 목록**의 쓰기 단추 위치(아래 가운데 「글 쓰기」 알약으로 기억하지만 **확인하지 못함**)와 HOT 게시판 기준(공감 수)은 유아이볼 한도·출처 부족으로 확인하지 못했다. 쓸 때 「미확인」으로 적을 것.
- 2026년 대학생 대상 커뮤니티 이용 조사(어떤 화면 관례를 기대하는지 수치)는 찾지 않았다(범위·시간 제약).

---

## 6. (목표 산출물) 우리 커뮤니티의 기준 인터페이스 후보 — 모양·목록 한 줄·시트/새 화면·쓰기 단추·빈/오류 상태

### Takeaway
후보는 셋(A·B·C)이고, 하나(D)는 기각한다.
- **A**: 지금 틀(글자 탭 다섯과 칩)을 규칙에 맞게 다듬는다.
- **B**: 탭을 게시판·모집·과팅 셋으로 줄이고, 대화·토큰은 머리줄 아이콘으로 뺀다.
- **C**: 커뮤니티 홈 한 장에 다섯 분야를 모으고, 분야마다 새 화면을 연다.
- **D(기각)**: 커뮤니티 안 아래 탭이나 세그먼트 다섯.

설계 문서 규칙(HIG·SEED·M3)과 가장 많이 맞는 것은 **B**다. 콘텐츠가 적은 출시 초기의 빈 화면 문제에는 **C의 「내 대화·마감 임박」 한 묶음**을 B의 첫 탭 머리에 섞는 안이 레퍼런스와 가장 가깝다(추정 — 점수화는 다음 단계).

### Cited Findings
**우리 지금 틀(저장소)**
- 탭 정의 `SC_TABS = [['board','게시판'],['team','팀 모집'],['gating','과팅'],['chat','대화'],['wallet','지갑']]`. 위쪽 글자 탭으로 그리고 대화에 새 말 점(`has-new`)을 단다 — [social.js:35, 550~553](/home/user/hanggonggan/social.js)
- 화면 순서(위에서 아래로)
  - 제목 「커뮤니티」와 오른쪽 「토큰 37」 알약
  - 「닉네임 · 학교 · 학과 수정」 줄
  - 글자 탭 다섯
  - 칩 줄
  - 안내 띠(「「동아리 홍보」 게시판은 운영자 승인을 기다리고 있어요」)
  - 「+ 게시판 만들기」 링크와 「글쓰기」 단추(목록 위 같은 줄)
  - 목록
  - 출처: [04-board-hot](/home/user/hanggonggan/docs/designs/mockups/social/shots/04-board-hot.jpg)
- 모집·과팅도 목록 위 줄에 「이번 주 무료 지원 ○○ 0번 남음」과 「모집 글 쓰기」·「글 열기」 단추를 두고, 접는 안내 「지원 값은 어떻게 되나요 ▾」·「참가 값은 어떻게 되나요 ▾」를 붙인다 — [08-team-list](/home/user/hanggonggan/docs/designs/mockups/social/shots/08-team-list.jpg), [11-gating-list](/home/user/hanggonggan/docs/designs/mockups/social/shots/11-gating-list.jpg)
- 지갑: 큰 잔액 상자(「37 토큰 · 맡겨 둔 토큰 3 · 답을 기다리는 신청 1건」), 「이번 주 무료 신청」 줄, 「토큰 받는 방법」 줄, 「최근 내역」 ±. 그리고 「차단한 사람 보기」 링크가 지갑 아래에 있다 — [16-wallet](/home/user/hanggonggan/docs/designs/mockups/social/shots/16-wallet.jpg), [17-wallet-earn](/home/user/hanggonggan/docs/designs/mockups/social/shots/17-wallet-earn.jpg)
- 빈 상태는 「아직 열린 대화방이 없어요」에 이유 한 줄(「팀 지원이 받아들여지거나 과팅이 성사되면 여기에 방이 열려요」)을 붙인다. 오류는 까닭 글과 「다시 불러오기」 단추다. 로딩은 뼈대(`scSkel`)다 — [social.js:232, 304, 869](/home/user/hanggonggan/social.js)
- 오른쪽 아래 도우미 마스코트 `.chat-fab`가 커뮤니티 목록 위에도 떠서 마지막 줄과 「지원하기」를 가린다 — [08-team-list](/home/user/hanggonggan/docs/designs/mockups/social/shots/08-team-list.jpg), [index.html:917](/home/user/hanggonggan/index.html)

**판단에 쓴 규칙(앞 절 출처 그대로)**
- HIG 「tab bar … navigation, not … actions」, 「segmented … completely separate sections → tab bar」 — [Tab bars](https://developer.apple.com/design/human-interface-guidelines/tab-bars), [Segmented controls](https://developer.apple.com/design/human-interface-guidelines/segmented-controls)
- SEED: 탭 2단(Line→Chip), Line Fill 최대 5, 세그먼트 ≤4·조작용, FAB 하나·우하단·Menu Type, 시트 90% 넘으면 페이지, Result Section, Root Top Navigation은 「앱의 최상위 루트 탭에서 사용되며, 핵심 액션 진입을 제공」 — [SEED Tabs](https://seed-design.io/llms/components/tabs.txt), [Segmented](https://seed-design.io/llms/components/segmented-control.txt), [FAB](https://seed-design.io/llms/components/floating-action-button.txt), [Bottom Sheet](https://seed-design.io/llms/components/bottom-sheet.txt), [Result Section](https://seed-design.io/llms/components/result-section.txt), [Top Navigation](https://seed-design.io/llms/components/top-navigation.txt)
- 레퍼런스 머리줄 아이콘: 블라인드(대화 아이콘), 에브리타임 홈(검색·종), 숨고(종·프로필) — 1절 유아이볼 출처

### Inferences
**후보 비교(모두 추정 — 화면 시안·사용자 시험 전)**

| | A. 글자 탭 5 + 칩 (지금 틀 보강) | B. 콘텐츠 탭 3 + 머리줄 대화·토큰 | C. 커뮤니티 홈(허브) + 분야 새 화면 | D. 안쪽 아래 탭·세그먼트 5 (기각) |
|---|---|---|---|---|
| 모양 | 머리줄(커뮤니티 · 토큰 알약) → Line 탭 Fill 5(게시판·모집·과팅·대화·지갑) → 칩(거르기만) | 머리줄(커뮤니티 · 💬대화 아이콘+배지 · 토큰 알약) → Line 탭 Fill 3(게시판·모집·과팅) → 칩(거르기만) | 홈 한 장: 내 상태 줄 → 내 대화(안 읽은 방 ≤2줄) → 인기 글 3줄 → 모집 중(마감 임박) 2~3줄 → 이번 주 과팅 2줄. 묶음 머리 「전체 보기」 → 분야 새 화면 | 커뮤니티 안에 두 번째 아래 탭, 또는 세그먼트 5칸 |
| 대화·지갑 | 탭 | 아이콘 → 새 화면(대화 목록·지갑) | 홈의 묶음 + 머리줄 토큰 알약 → 새 화면 | — |
| 쓰기 단추 | 피드 탭 셋에만 FAB(라벨 탭마다 다름). 대화·지갑 탭엔 없음 | 세 탭 모두 FAB 하나(「글쓰기」 「모집 글 쓰기」 「과팅 열기」) — 「탭 = 목록 + 쓰기」 한 문법 | 홈: FAB 메뉴형(글·모집·과팅 셋 중 고르기). 분야 화면: 그 분야 FAB | — |
| 근거 | SEED 2단 탭·Fill ≤5, M3 primary tabs | HIG 탭=이동, SEED Root Top Nav 「핵심 액션 진입」, 블라인드·숨고 머리줄 | 에브리타임 홈(인기 글·더 보기), 당근 동네생활(모임 줄+피드), 카카오 「지금」, SEED List Header·FAB Menu | HIG(탭 바는 늘 보이는 한 줄), SEED 세그먼트 ≤4·조작용 → 위반 |
| 장점 | 변경이 가장 적다. 다섯 분야가 한 줄에 보인다 | 탭 셋이 같은 문법이라 일관성이 가장 높다. 대화·토큰은 어느 탭에서나 한 번에 간다. 배지가 머리줄에 있어 덜 놓친다 | 글이 적은 출시 초기에도 한 화면이 찬다. 분야 사이 연결이 한눈에 보인다 | — |
| 단점 | 「콘텐츠 탭」과 「내 것 탭」이 섞여 FAB가 생겼다 없어졌다 한다. 탭 다섯이 각각 빈 화면을 가질 수 있다 | 대화 목록이 아이콘 뒤로 한 단계 숨는다 → 성사 카드·알림에서 「대화방 열기」로 이어 줘야 한다. 새 화면·뒤로 처리가 필요하다 | 구현·화면 수가 가장 많다. 홈이 길어지면 안내 글이 끼기 쉽다. 분야 거르기는 한 단계 깊어진다 | 앱 아래 탭(6칸) 위에 두 번째 아래 줄이 생긴다 |
| 우리 제약 | 모두 지킴 | 모두 지킴(새 화면은 `#app` 안 스크롤) | 모두 지킴(묶음 구분선은 목록에만) | — |

**어느 후보든 공통으로 쓸 「기준」안(레퍼런스와 설계 문서에서 겹치는 것만)**
1. **목록 한 줄**: 왼쪽·가운데·오른쪽 세 칸(TDS ListRow).
   - 왼쪽(선택): 갈래 칩(「학팅 3:3」 「베스트」)이나 아바타.
   - 가운데: 제목 1줄(굵게, 말줄임), 미리보기 0~2줄, 메타 1줄(익명·학교·시간).
   - 오른쪽: 숫자 **하나**(추천·댓글 / 「n명 찾는 중」 / 값 n 토큰 / 안 읽음 / ±토큰).
   - **줄 전체가 누르는 곳 하나**다. 「지원하기」·「신고·차단」은 상세로 옮긴다(SEED List).
   - 좌우 여백은 16px 이상이고, 구분선은 목록 안에서만 쓴다.
2. **시트 vs 새 화면**(2절)
   - 상세+댓글·대화방·지갑 내역 = 새 화면(<).
   - 글쓰기 셋 = 닫기(X) 전체 화면. 쓰던 글이 있으면 확인.
   - 확인·메뉴·필터·한두 칸 입력 = 바텀시트. 시트 위 시트는 금지.
3. **쓰기 단추**: 오른쪽 아래 **하나**, 글자 붙은 알약(「글쓰기」).
   - 스낵바·토스트는 그 위에 띄운다.
   - 커뮤니티 화면에서는 `.chat-fab`(마스코트)를 숨기거나 왼쪽 아래로 옮긴다(SEED 「FAB 하나」). 개발자 결정이 필요하다.
   - 보조 동작(「맨 위로」 「새 글 n개」)은 SEED Contextual Floating Button처럼 조건부로 띄운다.
4. **빈 상태**(SEED Result Section Medium · HIG 「explain why」)
   - 아이콘(선택), 제목 한 줄, 필요할 때만 이유 한 줄, **해결 단추 하나**(예: 「첫 글 쓰기」).
   - 탭을 숨기거나 끄지 않는다(HIG).
   - 칩에 개수를 붙여 비었음을 미리 보이는 당근식도 가능하다.
5. **오류 상태**(SEED·TDS Result): 제목 한 줄(「불러오지 못했어요」)과 「다시 시도」. 시트 안이면 「닫기」, 새 화면이면 「뒤로」를 처지에 맞게 고른다.
6. **로딩**(SEED Loading): 1초 안이면 아무것도 표시하지 않는다. 목록은 뼈대, 더 불러오기는 작은 원형 표시.
7. **배지**(SEED): 새 대화는 점이나 숫자(99+). 확인하면 사라지고, 세 곳 이상에 동시에 달지 않는다.
8. **문구**(HIG segmented · SEED menu/bottom sheet)
   - 탭·칩·세그먼트 라벨은 짧은 명사로 쓰고, 소개 글은 붙이지 않는다.
   - 시트 제목은 한 줄, 설명은 꼭 필요할 때만 쓴다.
   - 「이번 주 무료 지원 ○○ 0번 남음」 「지원 값은 어떻게 되나요 ▾」 같은 목록 위 안내 줄은 쓰기 단추나 확인 시트 안의 한 줄로 옮길 거리다.
9. **기능 연계**(4절)
   - 대화방 머리에 출처 카드와 다음 행동 칩을 둔다.
   - 토큰은 쓰는 자리 시트에서, 버는 자리 옆에 「+n」으로 보인다.
   - 지갑은 잔액·내역·받는 법만 둔다. 「차단한 사람」은 지갑이 아니라 설정·내 정보 쪽으로 옮긴다.

**B를 기준 틀로 삼을 때의 위험(추정)**
- 대화가 탭에서 아이콘으로 바뀐다. 모집·과팅의 끝(성사 → 대화)이 끊기지 않게, 성사 알림·지원 상태 줄에서 바로 그 방을 여는 연결이 꼭 필요하다(당근 대화방 출처 카드의 역연결).
- 지금 검사 드라이버(`verify-social.js` 등)가 탭 다섯·시트 열기를 잠그고 있을 가능성이 크다. 틀을 바꾸면 드라이버도 같이 옮겨야 한다(CLAUDE.md 「화면을 바꾸면 검사 드라이버도 같이 옮긴다」).

### Gaps
- 후보별 점수(사용성 비교)는 이 노트 범위 밖이다(다음 단계 「UX 비교 점수화」).
- 유아이볼 한도로 「커뮤니티 업종 탭 구조」 「바텀시트」 「글쓰기」 사례를 더 보지 못했다. B·C 중 무엇이 한국 대학생에게 더 익숙한지 판단할 근거는 에브리타임 홈(허브형)과 블라인드·숨고(탭형)뿐이다.
- 앱 전체 아래 탭 6칸 문제는 커뮤니티 범위 밖이라 대안을 조사하지 않았다.
