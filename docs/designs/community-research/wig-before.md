# 커뮤니티 화면 — 웹 인터페이스 규칙 기준선(재설계 전)

작성 2026-12-19 · 커뮤니티 재설계 R0(관문 준비 · 전후 기준선). 재설계 끝(`synthesis.md` 6절 12 「web-interface-guidelines 전후 지적 수」)에 **같은 잣대로 다시 재어 견준다.**
고침 2026-12-22(R0 독립 검토) — A2 에 빠졌던 과팅 사진 칸 하나를 더했다(세는 건 101 → 102) · 규칙마다 다른 세는 단위를 아래 「세는 단위」에 적었다.

- **잣대**: 저장소 스킬 web-interface-guidelines(`.claude/skills/web-interface-guidelines/SKILL.md` — vercel-labs/web-interface-guidelines `command.md` 434b7f9 고정본 · MIT)의 규칙 17갈래. 스킬 머리말대로 **우리 화면 결정이 이긴다** — 부딪히는 규칙은 「제외」로 따로 센다(4절).
- **잰 판**: 커밋 `bd97e43e0`(R0 고침 전). 아래 줄 번호는 전부 그 판의 것이다.
- **잰 파일 일곱**: `social.js` · `social-community.js` · `social-team.js` · `social-gating.js` · `social.css` · `social-pay.html` · `social-pay.js`. 앱 공용 파일(`style.css` · `index.html` · `app.js`)이 대신 해 주는 것은 「공용이 함」(5절)으로 적고 세지 않는다.
- **세는 법**: 한 건 = 그 규칙의 **단위** 하나(아래 「세는 단위」 — 줄 수로 세지 않는다) · 한 자리가 두 규칙에 걸리면 앞 갈래에서만 센다 · 「제외」는 합계에 넣지 않는다 · 「해당 없음」은 이 앱(바닐라 JS · 빌드 없음 · 한국어 한 벌 · 밝은 한 벌)에 없는 꼴.
- **세는 단위**(규칙마다 다르다 — 줄로 세면 Fo8 만 해도 10건이 13건으로 불어, 고치지 않은 자리가 는 것처럼 보인다):
  - **기본 — 그리는 자리 하나**: 칸 · 고르기 묶음 · 단추 · 제목 · 그림 · 바뀌는 글자 자리 · 빈 꼴 자리 · CSS 선택자 하나에 1건. 붙은 두 줄이라도 칸이 둘이면 2건(`social-community.js:354 · 355`) · 떨어진 두 줄이라도 한 단추를 그리는 줄과 누름을 받는 줄이면 1건(`social.js:686 · 1121`) · 한 틀이 여럿을 그리면 1건(탭 다섯 `social.js:547-548`). A2 의 칸에는 사진 칸(`type="file"`)·체크칸도 들고, Fo1·Fo5 는 글자 칸(28칸)만 본다. A2·A3·A4·A6·A7·A9·F5·Fo1·Fo5·T5·C1·C2·C3·C4·To3·S1·S2·Co4 와 제외의 Fo7·Fo9·I1·N1·N3 이 이 단위다(지금 0 인 규칙이 새로 걸려도 이 단위로 센다).
  - **Fo8 — 칸을 검사하는 보내기 흐름 하나**: 보내기 전에 칸을 따져 오류 글을 내는 흐름(`scErrShow` 에 따옴표 문구를 넘기는 곳)마다 1건. 한 흐름의 여러 함수·여러 줄은 1건(메일 인증의 번호 받기·번호 확인 `social.js:620 · 628` · `social.js:765 · 771` · `social-gating.js:138 · 141`) · 시트 틀이 같아도 보내는 일이 다르면 따로(글 올리기 `social-community.js:316` · 글 고치기 `341`) · 서버 오류 글만 내는 흐름(초대·지원·영입 …)은 따질 칸이 없어 세지 않는다.
  - **N4 — 받기·거절 짝 하나**: 두 단추를 그리는 줄과 누름을 받는 줄을 합쳐 1건(`social-team.js:154-155 · 337`).
  - **T4·Co3·Co5 — 문구 하나**: 붙은 줄이라도 문구가 둘이면 2건(`social.js:232 · 233`). Co5 는 오류 글 하나(`SC_ERR`·`FAIL` 열쇠 하나 · 되돌아온 길 하나)마다.
  - **P5 — 쪽 하나**: 미리 잇지 않은 주소가 여럿이어도 1건(`social-pay.html:21 · 43`).
  - **An2·Ho1 — 클래스 하나**(바탕 규칙과 `:active` 규칙을 합쳐 · `social.css:129 · 139`) · **L1 — 날짜 글자를 만드는 함수 하나** · **Fo11 — 결정 하나**.
- 재설계는 화면을 새 화면·함수로 옮기므로 줄 번호는 다시 맞지 않는다. 다시 잴 때는 **규칙별 건수와 함수 이름**으로 견준다(7절).

---

## 1. 한눈에

| 파일 | 세는 건 | 제외 |
|---|---:|---:|
| `social.js` | 32 | 11 |
| `social-community.js` | 13 | 2 |
| `social-team.js` | 14 | 6 |
| `social-gating.js` | 21 | 8 |
| `social.css` | 11 | 8 |
| `social-pay.html` | 5 | 0 |
| `social-pay.js` | 6 | 0 |
| 여러 파일에 걸친 결정 하나(쓰던 글 경고) | — | 1 |
| **합계** | **102** | **36** |

가장 많은 셋: 입력·고르기에 이름이 이어져 있지 않다(24 — 칩 묶음 22 · 이름표가 `<span>` 인 칸 2) · 입력칸 자동완성 속성 없음(21) · 오류가 단추 위 한 줄뿐이고 그 칸으로 초점이 가지 않는다(10). 셋 다 **한 곳을 고치면 여럿이 같이 풀린다**(`scChips` · 쓰기 화면 틀 `#screen-cwrite` · `scErrShow`).

R0 가 같이 고친 것 가운데 이 표에 걸린 것은 하나다 — 신고 시트 「까닭」 묶음 이름(`social.js:798`, 아래 A2). R0 뒤 숫자는 **세는 건 101 · 제외 37**(신고 보내기를 고르기 전 `aria-disabled` 로 둔 것이 S8 결정이라 Fo7 제외가 하나 는다).

R2(2026-12-22 · 머리줄·탭)가 그 자리를 다시 지으며 같이 고친 것 여섯(아래 「✔ R2」) — A3 탭 화살표·Home·End · T5 알약 숫자 폭 · C3 지갑의 빈 묶음 제목 둘 · C2 상태 줄 글자 칸 · To3 칩 줄 끝 손짓. R0 뒤 숫자(101)에서 이 여섯을 빼면 **95 · 제외 37** — R1(글을 제 화면으로)이 다시 지은 자리의 몫은 적어 두지 않아 12단계에 함께 잰다. R2 가 새로 지은 자리(머리줄 대화 단추 · 지갑 시트 · 지갑 전체·대화 목록 화면 · 칩 줄 오른쪽 칸 · 「게시판 ›」 시트)를 같은 잣대로 훑어 새로 걸린 것은 없었다 — 그림만 있는 단추에 `aria-label` · 꾸밈 그림 `aria-hidden` · 숫자 배지는 `aria-hidden`(단추 이름이 진짜 수를 말한다) · 누르는 줄은 `<button>` · 숫자 `tabular-nums`(12단계에 다시 잰다).

R3(2026-12-22 · 공용 부품)가 부품을 갈아 끼우며 같이 고친 것 서른넷(아래 「✔ R3」) — 칩 묶음 이름 14(scChips·scMultiChips·scPriceChips 의 이름 인자) · 칸 autocomplete·spellcheck 9(쓰기 화면 scWriteField 와 시트 칸) · 빠진 칸으로 초점 5(scErrShow 셋째 인자 · 쓰기 화면 「올리기」) · 받기·거절 두 번 누르기 3(+ 받아서 성사면 확인 시트) · 「한 번 더 누르면」을 낭독기에 알림 1(#sc-live) — 그리고 값을 모르는 후기 단추 · 목록 제목 2줄. 숫자는 12단계에 다시 잰다(R1·R2 몫과 함께).

---

## 2. 규칙별 건수

건수·제외의 단위는 규칙마다 다르다 — 머리말 「세는 단위」대로 센다.

| 갈래 | 규칙(원문 요약) | 건수 | 제외 | 메모 |
|---|---|---:|---:|---|
| 접근성 | A1 그림만 있는 단추에 `aria-label` | 0 | | 그림만 있는 단추가 없다 |
| | A2 입력·고르기에 이름(`<label>`·`aria-label`) | 24 | | 칩 묶음 22 · 이름표가 `<span>` 인 입력칸 2(친구 초대 · 과팅 사진) |
| | A3 누르는 것은 키보드로도 | 2 | | 탭에 화살표 이동 없음 · 말풍선 `div` 를 눌러 펴기 |
| | A4 하는 일은 `<button>`, 가는 길은 `<a>` | 1 | | 「본인확인 하러 가기」 |
| | A5 그림에 `alt` | 0 | | |
| | A6 꾸밈 그림에 `aria-hidden` | 1 | | 아래 탭 단추의 svg |
| | A7 바뀌는 글자에 `aria-live` | 2 | | `scArm` 글자 · 결제 창 제목 |
| | A8 ARIA 보다 의미 있는 태그 | 0 | | A3 과 겹친 것은 거기서 셈 |
| | A9 제목 차례 · 건너뛰기 고리 | 1 | | 과팅 프로필 묶음 제목이 `<p>` |
| | A10~A12 제목 고리 여백 · 미디어 | — | | 해당 없음 |
| 초점 | F1~F4 보이는 초점 · `outline:none` · `:focus-visible` · `:focus-within` | 0 | | 공용이 함(5절) |
| | F5 붙은 머리·바닥이 초점을 덮지 않게 | 2 | | 댓글 줄 · 대화 입력줄 |
| 입력 | Fo1 `autocomplete`·`name` (+ 인증 아닌 칸 `autocomplete="off"`) | 21 | | `name` 은 28칸 전부 없음 — 폼을 서버로 보내지 않아(스크립트가 읽는다) 건수는 `autocomplete` 로 센다 |
| | Fo2 맞는 `type`·`inputmode` | 0 | | |
| | Fo3 붙여넣기 막지 않기 | 0 | | |
| | Fo4 이름표를 눌러도 칸으로 | 0 | | A2 에서 셈 |
| | Fo5 메일·번호·닉네임은 `spellcheck="false"` | 4 | | |
| | Fo6 체크칸은 글자와 한 자리 | 0 | | `.sc-check` 가 감싼다 |
| | Fo7 보내기 단추는 요청 전까지 켜 둔다 | 0 | 1 | 4절 |
| | Fo8 오류는 그 칸 옆 · 보낼 때 첫 오류로 초점 | 10 | | 칸을 검사하는 보내기 흐름 10개(함수 11개 — 메일 인증의 번호 받기·번호 확인이 한 흐름) |
| | Fo9 자리표시 글은 `…` 로 끝 · 본보기 꼴 | 0 | 13 | 4절 |
| | Fo10 = Fo1 에 합침 | — | | |
| | Fo11 저장 안 한 글이 있으면 떠나기 전에 묻기 | 0 | 1 | 4절 |
| 움직임 | An1 움직임 줄이기 | 0 | | 공용이 함 |
| | An2 `transform`·`opacity` 만 움직인다 | 0 | 2 | 4절 |
| | An3~An8 `transition: all` · 기준점 · SVG · 끊을 수 있게 · 자동 재생 | 0 | | 톡(`sc-bump`)은 `transform` · 0.24초 |
| 글자 | T1 `…` · T2 굽은 따옴표 · T3 붙는 빈칸 | 0 | | 따옴표는 「」 |
| | T4 기다림 글자는 `…` 로 끝 | 6 | | |
| | T5 숫자는 `tabular-nums` | 1 | | 머리 토큰 알약 |
| | T6 제목 `text-wrap: balance` | 0 | | `h3`·`.sheet-title` 은 공용이 함 · `<p>` 는 `pretty` |
| 내용 | C1 긴 글자가 상자를 넘지 않게 | 3 | | |
| | C2 flex 안 글자에 `min-width: 0` | 2 | | |
| | C3 빈 값·빈 목록을 망가진 꼴로 그리지 않기 | 5 | | |
| | C4 학생 글의 짧은·보통·아주 긴 꼴 | 1 | | 목록 제목 줄 수 |
| 그림 | I1 `<img>` 에 `width`·`height` | 0 | 2 | 4절 |
| | I2·I3 `loading="lazy"` · 우선순위 | — | | 해당 없음(사진은 받아서 `blob:` 주소로 넣는다) |
| 성능 | P1 50줄 넘는 목록은 가상화 | 0 | | 목록 상한 50·60 · S3 「더 보기」 단추 |
| | P2·P3 그리는 중 배치 읽기 · 읽기·쓰기 묶기 | 0 | | `scRenderMsgs`·`scSheetFill` 은 읽고 나서 쓴다 |
| | P4 입력칸은 가볍게 | 0 | | |
| | P5 CDN 에 `preconnect` | 1 | | 결제 창 |
| | P6~P8 글꼴 preload · 동영상 | 0 | | 공용 · 해당 없음 |
| 길·상태 | N1·N3 주소가 탭·거르기를 담는다 · 깊은 고리 | 0 | 4 | 4절 |
| | N2 가는 길은 `<a>` | 0 | | A4 와 같은 1건(겹쳐 세지 않음) |
| | N4 되돌릴 수 없는 일은 확인이나 되돌리기 | 3 | | 받기·거절 짝 셋이 한 번 누름 |
| 손 | To1 `touch-action` · To2 누름 판 색 | 0 | | 공용이 함 · `social.css:155` |
| | To3 시트·상자에 `overscroll-behavior: contain` | 2 | | |
| | To4~To7 고무줄 · 끌기 · 손짓 대신 길 · 자동 초점 | 0 | | 끌기 없음 · 답글 초점은 학생이 누른 뒤 |
| 안전 영역 | S1 꽉 찬 화면은 `env(safe-area-inset-*)` | 1 | | 결제 창 |
| | S2 쓸데없는 스크롤 막대 | 1 | | 결제 창 `100vh` |
| | S3 잴 것은 flex·grid 로 | 0 | | |
| 어두운 꼴 | D1~D3 `color-scheme` · `theme-color` · `<select>` 색 | 0 | | 앱은 밝은 한 벌 · `theme-color` 는 `--bg` 와 같다 · `<select>` 없음 |
| 지역 | L1 날짜·시각은 `Intl.DateTimeFormat` | 0 | 3 | 4절 |
| | L2 숫자·돈은 `Intl.NumberFormat` | 0 | | 원 금액은 `toLocaleString('ko-KR')` |
| | L3 언어 감지 · L4 `translate="no"` | — | | 해당 없음(한국어 앱 · 한국어 사용자) |
| 하이드레이션 | H1~H3 | — | | 해당 없음(서버에서 그리지 않는다) |
| 올려 두기 | Ho1 단추·고리에 `:hover` | 0 | 6 | 4절 |
| | Ho2 누름·초점이 쉴 때보다 또렷 | 0 | | 누름 = 글자색 `--accent` |
| 글 | Co1 능동 · Co6 1인칭 없음 · Co7 `&` | 0 | | 1인칭은 `verify/ui-tone.mjs` 가 막는다 |
| | Co2 Title Case | — | | 해당 없음(한국어) |
| | Co3 셀 수는 숫자로 | 0 | 4 | 4절 |
| | Co4 단추 글자는 구체적으로 | 1 | | 「확인」 |
| | Co5 오류 글에 다음 걸음 | 7 | | |
| 피할 꼴 | 줄인 확대 · 붙여넣기 막기 · `transition: all` · 초점 없앰 · `div` 클릭 · 크기 없는 그림 · 이름 없는 칸 · 날짜 박기 · 자동 초점 · GIF · 손짓만 | 0 | | 위 갈래와 같은 것(겹쳐 세지 않음 — A3·A2·I1·L1) |
| **합계** | | **102** | **36** | |

---

## 3. 파일:줄 목록

꼴: `파일:줄 (함수) — 규칙 — 고칠 것`. 「→ 단계」는 그 자리를 다시 짓는 `synthesis.md` 6절 단계.

### social.js

```text
social.js:578 (scVerifyOpen) — A2 — 「학교 메일 · 학생증·재학증명서」 칩 묶음에 이름이 없다 → role="group" + 이름(칩 묶음 22곳 중 19곳이 scChips·scPriceChips 를 지난다 — 이름 인자 하나로 같이 풀린다 · 손으로 만든 셋은 따로) ✔ R3 에서 고침(scChips 이름 인자 — 칩 묶음은 전부 이름을 단다)
social.js:605 (scVerifyOpen) — A2 — 「서류」 이름표(span)가 칩 묶음과 이어져 있지 않다 → role="group" aria-labelledby ✔ R3 에서 고침
social.js:749 (scClaimOpen) — A2 — 「무엇을 올리나요」 같음 ✔ R3 에서 고침
social.js:798 (scReportOpen) — A2 — 「까닭」 같음 ✔ R0 에서 고침
social.js:547-548 (renderCommunity) — A3 — role="tab" 단추에 화살표·Home·End 이동이 없고 탭 다섯이 전부 Tab 차례에 든다 → 고른 탭만 tabindex=0 + 화살표(→ 2단계 탭 셋으로 바꿀 때) ✔ R2 에서 고침
social.js:969 · 1135 (scRenderMsgs · scClick 'msg') — A3 — 말풍선 div 를 눌러 시각·신고를 펴는데 키보드로 닿지 않는다 → 단추로, 또는 펴는 일을 말 메뉴로(→ 6단계 CH-03)
social.js:686 · 1121 (scAdultOpen · scClick 'idv-go') — A4 — 다른 쪽(결제·본인확인 창)으로 가는 길이 <button> + location.href → <a href>
social.js:473 (scEnsureNav) — A6 — 아래 탭 「커뮤니티」 단추의 svg 에 aria-hidden 이 없다(이름은 글자가 이미 말한다) → aria-hidden="true"
social.js:264-282 (scArm) — A7 — 글자를 「한 번 더 누르면 …」으로 바꿔도 낭독기에 알리지 않는다 → 숨은 aria-live 칸(S14 · GT-20 → 3단계) ✔ R3 에서 고침(숨은 aria-live 칸 #sc-live · scSay)
social.js:607 · 610 (scVerifyOpen) — Fo1 — 학교·학과 칸에 autocomplete 없음 → autocomplete="off"(학교는 organization 도 됨)
social.js:664 (scProfileOpen) — Fo1 — 학과 칸 같음 ✔ R3 에서 고침
social.js:751 · 753 (scClaimOpen) — Fo1 — 이름·한마디 칸 같음
social.js:799 (scReportOpen) — Fo1 — 덧붙일 말 칸 같음 ✔ R3 에서 고침
social.js:590 (scVerifyOpen) — Fo5 — 인증 번호 칸에 spellcheck="false" 없음
social.js:661 (scProfileOpen) — Fo5 — 닉네임 칸 같음 ✔ R3 에서 고침
social.js:781 (scInviteOpen) — Fo5 — 친구 닉네임 칸 같음(→ 8단계 D13 초대 코드로 바뀜)
social.js:620 · 628 (scMailSend · scMailCheck) — Fo8 — 오류가 단추 위 한 줄(.auth-err)뿐 · 그 칸으로 초점이 가지 않는다 → 칸 옆에 · 초점을 틀린 칸으로
social.js:643-644 (scDocSend) — Fo8 — 같음
social.js:670 (scProfileSave) — Fo8 — 같음 ✔ R3 에서 고침(scErrShow 셋째 인자 — 그 칸으로 초점)
social.js:765 · 771 (scClaimSend) — Fo8 — 같음
social.js:232 (scSkel) — T4 — '불러오는 중' → '불러오는 중…'(뼈대가 없을 때만 쓰는 글자)
social.js:233 (scSkel) — T4 — 낭독기 글 '불러오는 중이에요' → '…' 로 끝
social.js:972 (scRenderMsgs) — T4 — 보내는 말의 '보내는 중' → '보내는 중…'
social.js:707-708 (scRenderWallet) — C3 — 「이번 주 무료 신청」 아래 줄이 0개면 제목만 남는다 → 줄이 없으면 제목째 숨김 ✔ R2 에서 고침(지갑 시트 · 지갑 전체 화면)
social.js:713-714 (scRenderWallet) — C3 — 「토큰 받는 방법」 같음 ✔ R2 에서 고침
social.js:975 (scRenderMsgs) — C3 — 말이 하나도 없는 방은 빈 칸 → 「아직 나눈 말이 없어요」(목록 줄이 이미 쓰는 글자)
social.js:595 (scVerifyOpen) — Co4 — 「확인」 → 「번호 확인」
social.js:104 (SC_ERR suspended) — Co5 — 「이용이 잠시 멈춘 계정이에요」에 다음 걸음이 없다 → 문의 길
social.js:156 (SC_ERR not_found) — Co5 — 「찾지 못했어요」 같음 → 「목록에서 다시 열어 주세요」 꼴
social.js:161 (SC_ERR 23514) — Co5 — 「입력한 값이 규칙에 맞지 않아요」에 어느 칸인지 없다
```

### social-community.js

```text
social-community.js:299 (cmCompose) — A2 — 「어느 게시판에」 묶음(손으로 만든 칩)이 이름과 이어져 있지 않다 ✔ R3 에서 고침
social-community.js:301 (cmCompose) — A2 — 「어느 공고의 후기인가요」 같음 ✔ R3 에서 고침
social-community.js:309 (cmCompose) — A2 — 「현상금」 같음 ✔ R3 에서 고침
social-community.js:357 (cmBoardNew) — A2 — 「누가 보나요」 같음 ✔ R3 에서 고침
social-community.js:303 · 305 (cmCompose) — Fo1 — 제목·내용 칸에 autocomplete 없음 ✔ R3 에서 고침(쓰기 화면 칸 scWriteField)
social-community.js:354 · 355 (cmBoardNew) — Fo1 — 게시판 이름·설명 칸 같음
social-community.js:316 (cmPostSend) — Fo8 — 오류가 단추 위 한 줄뿐 · 빈 칸으로 초점이 가지 않는다(S7 「빠진 칸으로 초점」 → 3단계 쓰기 화면) ✔ R3 에서 고침(쓰기 화면 — 「올리기」는 빠진 칸으로 초점)
social-community.js:341 (cmEditSend) — Fo8 — 같음 ✔ R3 에서 고침(같은 쓰기 화면)
social-community.js:363 (cmBoardSend) — Fo8 — 같음
social-community.js:164 (cmDrawPost) — C3 — 값을 못 읽으면 「토큰 개로 전체 보기」(숫자 빈칸) → 값이 없으면 단추 글자도 값 없이(W08 → 4단계) ✔ R3 에서 고침(값을 모르면 단추는 「전체 보기」 · 값 줄 없음 — scCommitLabel)
social-community.js:173-175 (cmDrawPost) — C3 — 댓글이 없으면 「댓글 0」 아래 빈 칸 → 「아직 댓글이 없어요」(S9)
```

### social-team.js

```text
social-team.js:173 (tmCompose) — A2 — 「찾는 역할」 여럿 고르기 묶음이 이름과 이어져 있지 않다 ✔ R3 에서 고침
social-team.js:174 · 175 (tmCompose) — A2 — 「몇 명」·「지원 값」 같음 ✔ R3 에서 고침
social-team.js:230 (tmScoutOpen) — A2 — 「어느 팀으로」 같음 ✔ R3 에서 고침
social-team.js:261 · 265 (tmCardEdit) — A2 — 「할 수 있는 역할」·「영입 제안 값」 같음 ✔ R3 에서 고침
social-team.js:168 · 170 (tmCompose) — Fo1 — 제목·소개 칸에 autocomplete 없음 ✔ R3 에서 고침(쓰기 화면 칸)
social-team.js:208 (tmApplyOpen) — Fo1 — 한마디 칸 같음 ✔ R3 에서 고침
social-team.js:231 (tmScoutOpen) — Fo1 — 한마디 칸 같음 ✔ R3 에서 고침
social-team.js:262 · 263 (tmCardEdit) — Fo1 — 쓸 줄 아는 것·소개 칸 같음 ✔ R3 에서 고침(쓰기 화면 칸)
social-team.js:186 (tmPostSend) — Fo8 — 오류가 단추 위 한 줄뿐 · 빈 칸으로 초점이 가지 않는다 ✔ R3 에서 고침(쓰기 화면 — 빠진 칸으로 초점)
social-team.js:154-155 · 337 (tmDrawOffers · 'answer') — N4 — 「받기」(토큰이 쓰이고 방이 열린다)·「거절」이 한 번 누름 → 받기는 두 번(S10) · 거절은 까닭 시트(RC-12 → 5단계) ✔ R3 에서 받기·거절 두 번 누르기(거절 까닭 시트 RC-12 는 5단계)
```

### social-gating.js

```text
social-gating.js:118 (gtProfileHtml) — A2 — 「성별」 묶음이 이름과 이어져 있지 않다 ✔ R3 에서 고침
social-gating.js:128 (gtProfileHtml) — A2 — 사진 칸(type="file")의 이름표가 <span>(div.field) 이라 칸과 이어지지 않는다 → <label> 또는 aria-labelledby(R0 검토에서 더함)
social-gating.js:251 (gtPostSheetHtml) — A2 — 친구 초대 칸의 이름표가 <span>(div.field) 이라 칸과 이어지지 않는다 → <label> 또는 aria-labelledby
social-gating.js:316 · 317 · 318 · 322 (gtCompose) — A2 — 「어떤 만남」·「몇 대 몇」·「언제가 좋나요」·「참가 값」 같음 ✔ R3 에서 고침
social-gating.js:374 · 375 · 376 (gtDrawMatch) — A2 — 「우리 팀 인원」·「상대 학교」·「언제가 좋나요」 같음 ✔ R3 에서 고침
social-gating.js:115 (gtProfileHtml) — A9 — 「과팅 프로필」 묶음 제목이 <p> → 제목 태그(<h3>)
social-gating.js:120 · 122 · 125 (gtProfileHtml) — Fo1 — 학번·소개·관심사 칸에 autocomplete 없음
social-gating.js:319 · 320 (gtCompose) — Fo1 — 어디서·한마디 칸 같음 ✔ R3 에서 고침(쓰기 화면 칸)
social-gating.js:251 (gtPostSheetHtml) — Fo5 — 친구 닉네임 칸에 spellcheck="false" 없음(→ 10단계 GT-11 초대 코드로 바뀜)
social-gating.js:138 · 141 (gtProfileSave) — Fo8 — 오류가 단추 위 한 줄뿐 · 그 칸으로 초점이 가지 않는다
social-gating.js:330 (gtPostSend) — Fo8 — 같음 ✔ R3 에서 고침(쓰기 화면 — 빠진 칸으로 초점)
social-gating.js:209-210 · 395 (gtPostSheetHtml · 'seat-answer') — N4 — 자리 「받기」·「거절」이 한 번 누름 → 두 번 · 성사면 확인 시트(GT-09 → 7단계) ✔ R3 에서 고침(두 번 누르기 · 받아서 성사면 확인 시트 scConfirm)
social-gating.js:211-212 · 396 (gtPostSheetHtml · 'invite-answer') — N4 — 초대 「받기」·「거절」 같음 ✔ R3 에서 고침(같은 gtAnswerPress)
```

### social.css

```text
social.css:169 (.sc-cmt-form) — F5 — 시트를 Tab 으로 내려갈 때 아래 붙은 댓글 줄이 초점 단추를 덮는다 → 시트 스크롤에 scroll-padding-bottom(→ 4단계 글이 제 화면이 될 때)
social.css:207 (.sc-room .sc-room-input) — F5 — 대화 입력줄 같음(→ 6단계)
social.css:97 (.sc-purse) — T5 — 「토큰 37」 숫자가 바뀌며 폭이 흔들린다 → font-variant-numeric: tabular-nums ✔ R2 에서 고침
social.css:133 (.sc-post-ref, .sc-post-board) — C1 — 시트 안에서 띄어쓰기 없는 긴 영문·주소가 넘친다 → overflow-wrap: anywhere
social.css:180 (.sc-room-name) — C1 — 긴 방 이름 같음(그리드 1fr 칸이 글자만큼 늘어난다)
social.css:227 (.sc-attach-row span) — C1 — 공고 시트 아래 줄의 긴 글 제목 같음
social.css:16 (.sc-note) — C2 — 글자 span 에 min-width: 0 이 없어 긴 게시판 이름이 단추를 민다 ✔ R2 에서 고침
social.css:188 (.sc-room-head) — C2 — 방 제목(h3)에 min-width: 0 이 없어 긴 이름이 「나가기」를 민다
social.css:131 (.sc-post-title) — C4 — 목록 제목의 줄 수에 끝이 없다(60자 → 3~4줄) → 2줄까지(S3 · BD-03 → 4단계) ✔ R3 에서 고침(목록 제목 2줄까지 — 목록 줄 해부 S3)
social.css:81 (.sc-scroll) — To3 — 가로 칩 줄 끝에서 브라우저 '뒤로' 손짓으로 번질 수 있다 → overscroll-behavior-x: contain ✔ R2 에서 고침
social.css:194 (.sc-msgs) — To3 — 시트 안 둘째 스크롤 상자 · 끝에서 시트로 번진다 → contain(대화방이 제 화면이 되면 상자째 사라진다 — CH-01 → 6단계)
```

### social-pay.html

```text
social-pay.html:35-36 — A7 — 결과는 제목(h1)이 말하는데 알림 칸(role="status")은 둘째 줄에만 있다 → 제목과 글을 한 알림 칸 안에
social-pay.html:35 — T4 — 처음 제목 「잠시만요」 → 「잠시만요…」
social-pay.html:21 · 43 — P5 — jsdelivr(글꼴)·cdn.portone.io(결제 스크립트)에 preconnect 없음
social-pay.html:26 (.sp-wrap) — S1 — viewport-fit=cover 인데 안전 영역 여백이 없다(가로 화면의 노치) → padding 에 env(safe-area-inset-*)
social-pay.html:26 (.sp-wrap) — S2 — min-height: 100vh — 휴대폰 주소창만큼 넘쳐 쓸데없이 굴러간다 → 100dvh
```

### social-pay.js

```text
social-pay.js:60 (payConfirm) — T4 — 「결제를 확인하고 있어요」 → … 로 끝
social-pay.js:95 (idvConfirm) — T4 — 「확인하고 있어요」 같음
social-pay.js:40 (FAIL.not_paid) — Co5 — 「결제가 끝나지 않았어요」에 다음 걸음이 없다
social-pay.js:42 (FAIL.not_found) — Co5 — 「주문을 찾지 못했어요」 같음(payStart 70행은 「앱의 지갑에서 다시 시작해 주세요」를 붙인다 — 같은 꼴로)
social-pay.js:131 (시작 · 결제 돌아옴 code) — Co5 — 휴대폰에서 결제창을 거쳐 실패로 돌아오면 다시 하기 단추가 없다 → 「결제하기」를 다시 보인다
social-pay.js:135 (시작 · 본인확인 돌아옴 code) — Co5 — 본인확인 같음
```

---

## 4. 제외 — 따르지 않는 규칙과 까닭

| 규칙 | 자리 | 건수 | 까닭(우리 결정) |
|---|---|---:|---|
| Fo7 보내기 단추를 요청 전까지 켜 둔다 | `social.js:888·954` 대화 보내기 | 1 | 「빈 말은 못 보낸다는 것이 단추에 보인다」(social.md 13-1 · F10) · S7 「다 채워야 켜짐」. 단 S7 은 `disabled` 가 아니라 `aria-disabled`(초점은 받게) — 6단계에서 그 꼴로. R0 의 신고 보내기(`aria-disabled` · S8)도 이 갈래라 R0 뒤 2건 |
| Fo9 자리표시 글 끝 `…` | `social.js:583·590·607·610·664·887` · `social-community.js:184` · `social-team.js:168·208·262` · `social-gating.js:120·125·319` | 13 | 앱 전체 자리표시 글이 「예: 컴퓨터공학과」 꼴이다(index.html 온보딩·MY 전부) — 커뮤니티만 `…` 를 붙이면 앱 안에서 꼴이 갈라진다 |
| Fo11 떠나기 전에 묻기 | 쓰던 글 전부(`data-keep` 칸) | 1 | 쓰던 글은 기기 메모리에 남기고 X 에 묻지 않는다(D27 · social.md 13-1) · 앱은 `beforeunload` 를 쓰지 않는다(CLAUDE.md 「첫 화면」 — 저장은 `visibilitychange`) |
| An2 `transform`·`opacity` 만 | `social.css:32`(.sc-tab) · `76`(.sc-purse) | 2 | 누르면 **글자색**이 바뀐다(CLAUDE.md 「화면」 개발자 결정) — 색이 움직이는 것이 그 결정 자체다 |
| I1 `<img>` 에 `width`·`height` | `social-gating.js:127·220` | 2 | `.sc-photo` 가 `width: 100%` + `aspect-ratio: 1` 로 자리를 미리 잡는다(밀림 0) — 크기 속성의 목적이 이미 서 있다 |
| N1·N3 주소에 탭·거르기 | `social.js:547` 위 탭 · `social-community.js:76` 게시판 칩 · `social-team.js:92` 팀 모집 칩 · `social-gating.js:99` 과팅 칩 | 4 | 앱 어디도 history 를 쓰지 않는다(D7) · 탭·칩은 이 기기에 기억(D8 · BD-14) · 결제·본인확인 복귀만 주소 꼴(`#community/<탭>` — R0) |
| L1 `Intl.DateTimeFormat` | `social.js:322`(scWhen 「12.3」) · `329-330`(scClock 「오후 3:05」) · `social-gating.js:45`(gtNextDropLabel 「밤 9시」) | 3 | 앱은 한국어 한 벌이고 꼴은 설계가 정했다(S3 「오늘 오후 6:05 · 어제 · 12.3」) — `Intl` 의 ko-KR 날짜 꼴(「12. 3.」)과 다르다 |
| Ho1 `:hover` | `social.css:129·139`(.sc-post) · `178·184`(.sc-room-row) · `225`(.sc-attach-row) · `31·35`(.sc-tab) · `97`(.sc-purse) · `146-150`(.btn-link) | 6 | 손가락 앱 · 누름은 글자색 · '카드마다 hover 같은 어디에나 있는 움직임'은 넣지 않는다(`social.css` 70행 · social.md 13절 「AI 티」) |
| Co3 셀 수는 숫자로 | `social.js:797` 「세 명이 신고하면」 · `social-team.js:206·229` 「사흘」 · `social-gating.js:124` 「다섯 개까지」 | 4 | 13-2 말 다듬기에서 정한 글 · 「세 명이 신고하면」은 `verify/verify-social.js` [7] 이 잠근 글(S8 「그대로」) |
| **합계** | | **36** | |

---

## 5. 공용이 함 · 해당 없음

- **공용이 함(세지 않음)**: 보이는 초점(`style.css` 의 `:where(button, a, input, select, textarea, [tabindex]):focus-visible` · 입력칸은 `--ring`) · 움직임 줄이기(`style.css` 전역 `prefers-reduced-motion` 묶음 — `.sc-bump` 도 꺼진다) · 두 번 눌러 확대 늦음(`html { touch-action: pan-x pan-y }`) · 시트 끝 번짐(`.sheet` `overscroll-behavior: contain`) · 화면 제목 h2 「커뮤니티」(index.html) · 공용 단추·칩 꼴(`.btn`·`.chip` — 누름 판 색은 `style.css` 몫).
- 앱 전체 결정이라 이 파일들 밖: `index.html` 뷰포트의 `maximum-scale=1, user-scalable=no`(피할 꼴 「확대 막기」 — `style.css` 「두 손가락 확대 막기」와 한 세트). `social-pay.html` 은 확대를 막지 않는다(그대로 둔다).
- **해당 없음**: 하이드레이션 셋 · 미디어 자막·조작 · SVG 변형 · 자동 재생 · GIF · Title Case · `&` · 언어 감지 · `translate="no"` · 다크 모드 `color-scheme` · 네이티브 `<select>` · 끌기 중 선택 막기 · 글꼴 preload(동적 부분집합 CSS — 앱 공용).

---

## 6. 그 밖에 본 것(규칙 밖 — 뒤 단계가 그 자리를 지을 때)

1. 숫자 칸을 `esc()` 없이 끼운다 — `social.js:858` `${r.people}명` · `social-community.js:52·53·56·164·166·383` · `social-team.js:137` · `social-gating.js:169·231·371` 등. 서버가 준 숫자라 지금은 해가 없지만 CLAUDE.md 「모든 렌더링 `esc()`」 — 그 줄을 다시 짓는 단계에서 `Number()` 로.
2. 차단 풀기 실패를 알리지 않는다 — `social.js:1132`(→ D5 차단 목록 자리를 지을 때).
3. 댓글 「등록」은 빈 칸에도 켜져 있고 눌러도 아무 일이 없다 · 대화 「보내기」는 잠긴다 — 둘이 다르다(`social-community.js:185·192` → S7 「올리기 켜짐 규칙」 한 벌).
4. 과팅 친구 초대 칸이 비었으면 눌러도 아무 일이 없다 — `social-gating.js:399`(→ GT-11 초대 코드).
5. 목록 숫자 0 을 그대로 보인다(「추천 0 · 댓글 0」) — `social-community.js:56·383`(→ S3 · BD-03).
6. 메타 글자가 `--text-weak`(3.6:1) — `social.css:136·165·181·185·228`(→ S14 `--text-sub` 7.6:1). 🔴 단 228(`.sc-attach-row small` — 공고 시트 아래 커뮤니티 줄)은 승인 화면(D18)이라 시안을 보여 준 뒤에 — R3 가 먼저 바꿨다가 검토에서 되돌렸다(2026-12-22).
7. 「짝 찾기 신청」이 토큰이 들 때도 단추가 값을 말하지 않는다 — `social-gating.js:378`(→ W08).

---

## 7. 다시 재는 법(6절 12단계)

1. 같은 일곱 파일(새 화면 파일이 생기면 더한다 — 「잰 파일」을 2절 표 위에 적는다) · 같은 규칙 표(2절 갈래·번호 그대로) · 같은 세는 법(머리말) · 같은 제외 표(4절 — 결정이 바뀌었으면 그 줄을 옮긴 까닭을 적는다).
   **단위는 머리말 「세는 단위」대로** — 줄 수로 세면 Fo8 처럼 건수가 불어 전후가 견줘지지 않는다.
2. 기계로 거를 수 있는 것은 먼저 걸러 놓고 눈으로 본다 — 입력칸(`<input`·`<textarea` 마다 이름(감싼 `<label>`·`aria-label`·`aria-labelledby`)·`autocomplete`·`spellcheck`·`placeholder` — 이름은 사진 칸(`type="file"`)·체크칸까지 본다. 기준선은 이름을 눈으로만 보다 과팅 사진 칸을 놓쳐 R0 검토에서 더했다) · 고르기 묶음(`scChips(`·`scPriceChips(`·`chip-group`) · 기다림 글자(`중'` · `중…`) · 칸 오류(따옴표 문구를 넘기는 `scErrShow(` — 보내기 흐름으로 묶어 Fo8 로 센다).
3. 견주는 단위는 **규칙별 건수**와 **함수 이름**(줄 번호는 재설계로 바뀐다). 0 이 된 줄 · 새로 생긴 줄 · 제외로 옮긴 줄을 따로 적는다.

---

## 부록 — R0 에서 같이 한 일(`synthesis.md` 9절 · S8)

| 무엇 | R0 | 까닭 · 남은 몫 |
|---|---|---|
| 9절 1 — 서버 표 파일 목록을 손으로 적음 | 고침(커밋 a22c86776 · fed701f74) | `verify/social-migrations.mjs` 한 곳 · R0 에서 `verify-social-sql.mjs` [0] 초록 다시 확인 |
| 6절 0 — 사진용 가짜 자료가 익명 글에 학교를 넣음 | 고침 | `tools/social-shots.js` `post()` 가 진짜 창(0011 `cm_posts_v`)처럼 익명 글의 학교를 비우고 닉네임을 「익명」으로 · 사진 04~06 다시 찍음(07 글쓰기는 글이 안 보여 그대로) · 신고 시트 사진 21 을 더함 |
| S8 — 신고 까닭이 첫 칸(「욕설·비방」)으로 골라진 채 열림 | 고침 | 아무것도 안 골라진 채 열고 「신고 보내기」는 고르기 전 `aria-disabled`(눌러도 요청 없음 · 초점은 까닭 칩으로) · 「까닭」 묶음에 이름(role="group") · 남은 몫(뜻 한 줄 `SC_REPORT_HINT` · 「상대에게 알리지 않아요」 · 보낸 뒤 토스트 「차단」)은 3단계 |
| 9절 12 — 결제·본인확인에서 돌아오면 늘 지갑 탭 | 고침 | 돌아갈 곳을 주소 꼴로 — 결제는 `#community/wallet` · 본인확인은 시작한 탭(과팅 `#community/gating` · 지갑에서 토큰을 사려다 왔으면 `#community/wallet`) · 맨 `#community` 는 예전처럼 지갑 · 탭 이름은 `SC_TABS` 에 있는 것만. 2단계(지갑 탭이 시트로)는 `wallet` 을 지갑 시트로 잇기만 하면 된다 |
| 9절 2 — `ownRow` 넓히기 | 미룸(8단계) | 앱이 `ticket_holds`·`earn_claims`·`token_orders` 를 아직 읽지 않는다 — 읽는 날 넓힌다 |
| 9절 3 · 4 — 차단 방향 · 피하기 짝 도우미 | 미룸(4·10단계) | 0014 서버 설계 몫(창 안에 풀어 쓴다) |
| 9절 5 — `--space-48`·`--space-44` | 고칠 것 없음 | 코드에 쓴 곳이 없다(문서에만) — 쓸 때 `calc(var(--space-40) + var(--space-8))` |
| 9절 6 — 토스트·마스코트·쓰기 알약 같은 높이 | 미룸(3단계) | 쓰기 알약이 생길 때 |
| 9절 7 · 8 · 13 — 돌아올 때 목록을 다시 받음 · 쓸어 뒤로 고정 표 · 활동 시트 `keepScroll` | 미룸(1단계) | `app.js`·`app-sheet.js`·`app-activities.js`(커뮤니티 밖 앱 파일) · 새 화면 장치와 한 번에 |
| 9절 9 · 10 · 11 | 고칠 것 없음 | 사실 확인(D7 · 마스코트 숨김 · 이어보기) |
| RC-12 · GT-09 — 받기·거절이 한 번 누름 | 미룸(5·7단계) | 거절 까닭 시트·서버 `reason`·`declined_before` 와 한 묶음 사양이라 그 단계에서(3절 N4) |
