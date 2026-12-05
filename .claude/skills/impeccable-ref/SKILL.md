---
name: impeccable-ref
description: 화면을 만들거나 다듬을 때 읽는 디자인 참고 문서 묶음(Impeccable 의 참고 문서만 옮긴 것 — 프로그램·훅·사용 기록 전송 없음). "AI 가 만든 티"를 걷어 내기 · 화면 비평(critique) · 기술 점검(audit) · 마지막 다듬기(polish) · 움직임(animate) · 여백(layout) · 글자(typeset) · 색(colorize) · 덜어내기(distill) · 덜 시끄럽게(quieter)를 할 때, 또는 개발자가 "디자인 개선", "AI 티", "다듬어 줘", "polish", "critique" 라고 할 때 쓴다.
---

# Impeccable 참고 문서 (문서만)

출처: https://github.com/pbakaus/impeccable (Apache-2.0 · Paul Bakaus) — `plugin/skills/impeccable/reference/` 의 문서 일부를 **그대로** 옮겼다.
옮긴 판: 커밋 `fd00b34ef636a3b69b82e500b18370664dc9274e` (2026-12-04). 라이선스는 이 폴더의 `LICENSE`·`NOTICE.md`.

## 🔴 원본과 다른 점 (2026-12-05 개발자 지시 「깃허브 플러그인 직접 설치」로 넣으면서)

원본 플러그인은 **스스로 도는 프로그램**이 딸려 있다 — 화면 파일을 고칠 때마다 도는 검사 훅, 처음 쓸 때 내려받는 엔진 실행 파일, 익명 사용 기록 전송.
이 저장소에는 **넣지 않았다**(클라우드 세션은 저장소에 든 것을 그대로 실행한다 — 남이 만든 실행 파일과 기록 전송을 묻지 않고 켜지 않는다).

- 참고 문서가 `"${CLAUDE_SKILL_DIR}/scripts/impeccable" …` 를 돌리라고 하는 곳은 **건너뛴다**. 그 스크립트는 여기에 없다.
  - 화면을 그려 보는 일(`shot`)은 이 저장소의 방식으로 한다 — `tools/social-shots.js` 처럼 Playwright 로 찍거나 `verify/verify-*.js` 드라이버.
  - `context`·`pin`·`hooks`·`doctor`·`foundations`·`live` 는 쓰지 않는다.
- 원본의 `PRODUCT.md`·`DESIGN.md` 를 새로 쓰라는 지시는 따르지 않는다 — 이 저장소의 `DESIGN.md` 는 `style.css` 의 사람용 사본이고 관문(`verify/ui-tone.mjs`)이 잰다.
- 원본 플러그인은 2026-12-05 개발자 지시 「impeccable 설치해」로 **클라우드 환경(Default)의 준비 스크립트**에 들어갔다 — 그 환경의 세션에는 스킬 `impeccable:impeccable` 이 따로 실린다(사용 기록 전송은 `DO_NOT_TRACK=1` 로 끔). 이 폴더는 그 환경을 안 쓰는 세션을 위한 문서 사본이다. 둘이 부딪히면 아래 「이 저장소에서 먼저 지킬 것」이 이긴다.

## 이 저장소에서 먼저 지킬 것 (참고 문서보다 앞선다)

참고 문서는 일반론이다. 아래와 부딪히면 **이 저장소의 결정이 이긴다**(CLAUDE.md 「화면」 · `DESIGN.md`).

- 서체는 Pretendard 한 벌 · 작은 척도. 색·여백·모서리는 `style.css` 의 토큰만(`ui-tone.mjs` 가 생 px·생 색을 센다).
- 패럴랙스 없음 · 누르면 회색 판이 아니라 **글자색**이 바뀐다 · 화면 제목 밑줄 없음 · 구분선은 목록에만 · 카드 마감은 `D-3` 글자 하나.
- 문서는 굴러가지 않는다 — `#app` 안쪽만(`appScroller`). CSP 가 인라인 스크립트·`onclick=` 을 막는다. 남이 쓴 글자는 전부 `esc()`.
- 승인받은 화면(시안)은 문구·개수까지 드라이버가 잠근다 — 바꾸려면 **보여 주고 정한다**(스킬 `approved-design`).
- 화면을 바꾸면 그 화면의 검사 드라이버도 같이 옮긴다. 검사만 고쳐 통과시키지 않는다.

## 무엇을 할 때 어느 문서를 읽나

| 하려는 일 | 읽을 문서 |
|---|---|
| 화면을 점수 매겨 비평한다 | `reference/critique.md` · `reference/critique-rubric.md` |
| 접근성·성능·반응형을 기술적으로 점검한다 | `reference/audit.md` |
| 내보내기 전 마지막으로 다듬는다 | `reference/polish.md` · `reference/craft-floor.md` |
| 움직임·누름 반응을 넣는다 | `reference/animate.md` (Emil 의 `animate`·`review-animations` 스킬과 함께) |
| 여백·줄맞춤·리듬 | `reference/layout.md` |
| 글자 크기·굵기·위계 | `reference/typeset.md` |
| 색 | `reference/colorize.md` |
| 너무 밋밋하다 / 너무 시끄럽다 | `reference/bolder.md` / `reference/quieter.md` |
| 필요 없는 것을 덜어낸다 | `reference/distill.md` |
| 헷갈리는 문구를 고친다 | `reference/clarify.md` |
| 오류·빈 화면·긴 글자·넘침 | `reference/harden.md` |
| 화면 크기·기기 | `reference/adapt.md` |
| 처음 쓰는 흐름·빈 상태 | `reference/onboard.md` |
| 로딩·그리기 성능 | `reference/optimize.md` |
| 개성·작은 즐거움 | `reference/delight.md` |

필요한 문서만 읽는다(전부 읽지 않는다).
