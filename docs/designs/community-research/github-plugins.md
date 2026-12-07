# 전문적이고 미감 좋은 화면을 만드는 Claude Code 플러그인·스킬 (깃허브, 2025~2026)

*조사일 2026-12-05. 방법: ① GitHub 검색 API(`search/repositories?q=repo:…`)로 별·최근 push·라이선스·생성일 조회(저장소별 API는 이 세션에서 막혀 검색 API만 썼다) ② 후보 저장소를 얕게 clone 해 매니페스트(plugin.json·marketplace.json·hooks.json)·SKILL.md 머리말·코드 파일·코드 안 외부 주소·사용 기록 흔적을 **읽기만** 했다(아무것도 실행하지 않음) ③ skills.sh 순위 ④ Claude Code 공식 문서. "별"은 2026-12-05 검색 API 값, "최근 커밋"은 clone 한 기본 브랜치 HEAD 날짜.*

## 1. 많이 쓰이는 디자인 플러그인·스킬은 무엇이고, 실제로 있는가

### Takeaway
과제에 적힌 이름(ui-ux-pro-max-skill · interface-design · web-design-guidelines · taste 류 · shadcn 관련)은 **전부 실재**한다. 2026년에 이 분야가 폭발해 별 10만 단위 저장소가 여럿이다(ui-ux-pro-max 159k · taste-skill 126k · impeccable 122k · hallmark 67k · emil 63k). 다만 생긴 지 몇 주 된 저장소의 별(unslop 5주 26k)과 skills.sh 설치 수(별 51개 저장소가 180만 설치)가 서로 안 맞는 경우가 있어, 인기 숫자는 참고만 해야 한다.

### Cited Findings

#### 이미 설치된 것 (과제가 준 목록)
| 이름 | 출처 저장소 | 별 | 최근 | 라이선스 | skills.sh 설치 |
|---|---|---|---|---|---|
| emil | [emilkowalski/skills](https://github.com/emilkowalski/skills) | 62,895 | push 2026-12-02 · 설치판 커밋 f2a50de | MIT | emil-design-eng 510.6K |
| impeccable | [pbakaus/impeccable](https://github.com/pbakaus/impeccable) | 122,322 | push 2026-12-05 · 설치판 4.13.1(fd00b34) | Apache-2.0 (단 설치판 `.grok-plugin/plugin.json` 은 "MIT" 로 적음 — 표기 불일치) | 461.4K |
| frontend-design (Anthropic) | [anthropics/claude-plugins-official](https://github.com/anthropics/claude-plugins-official) `plugins/frontend-design` · [anthropics/skills](https://github.com/anthropics/skills) `skills/frontend-design` | 49,191 / 204,601 | 2026-12-05 / 2026-12-04 | Apache-2.0 / API 표기 없음 | 1.2M (#16) |
| design (Anthropic) | [anthropics/knowledge-work-plugins](https://github.com/anthropics/knowledge-work-plugins) | 37,624 | 2026-12-05 | Apache-2.0 | — |
| design-skills | [cuellarfr/design-skills](https://github.com/cuellarfr/design-skills) | 138 | 2026-09-30 | MIT | — |
| superdesign | [superdesigndev/superdesign-skill](https://github.com/superdesigndev/superdesign-skill) | 1,118 | 2026-08-21 | MIT | — |
| animation-studio | [i-afaqrashid/claude-animation-studio](https://github.com/i-afaqrashid/claude-animation-studio) | 확인 못 함 | — | MIT(plugin.json) | — |
- 설치 상태 근거: `~/.claude/plugins/installed_plugins.json`(emil@emilkowalski · impeccable@impeccable, 2026-12-05 설치)·`known_marketplaces.json`, 카탈로그 플러그인의 `plugin.json`(design-skills→cuellarfr · superdesign→superdesigndev · animation-studio→i-afaqrashid · frontend-design·design→Anthropic) — 로컬 파일 `/root/.claude/plugins/`.
- 저장소 안에는 emil 스킬 12개를 그대로, impeccable 은 **참고 문서만**(`impeccable-ref`) 넣었다 — [/home/user/hanggonggan/.claude/skills/impeccable-ref/SKILL.md](/home/user/hanggonggan/.claude/skills/impeccable-ref/SKILL.md), [/home/user/hanggonggan/SESSIONS.md](/home/user/hanggonggan/SESSIONS.md) 23~32행.

#### 새 후보 (설치 안 됨) — 존재·인기 확인
| 이름 | 저장소 | 별 | 최근 커밋 | 라이선스 | skills.sh 설치 |
|---|---|---|---|---|---|
| UI UX Pro Max | [nextlevelbuilder/ui-ux-pro-max-skill](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill) | 159,112 | 2026-12-05 (생성 2025-11-30) | MIT | 492.1K |
| Taste Skill | [Leonxlnx/taste-skill](https://github.com/Leonxlnx/taste-skill) | 125,822 | 2026-11-27 (생성 2026-02-19) | MIT | design-taste-frontend 867.1K · high-end-visual-design 459.0K · minimalist-ui 425.2K |
| Hallmark | [Nutlope/hallmark](https://github.com/Nutlope/hallmark) | 67,155 | 2026-11-11 (생성 2026-04-27) | MIT | 캡처 범위 밖 |
| web-design-guidelines | [vercel-labs/agent-skills](https://github.com/vercel-labs/agent-skills) `skills/web-design-guidelines` (원 규칙 [vercel-labs/web-interface-guidelines](https://github.com/vercel-labs/web-interface-guidelines) 1,341★ MIT) | 35,474 | 2026-11-20 | 저장소 라이선스 표기 없음 | 946.5K (#58) |
| unslop | [heydamir/unslop](https://github.com/heydamir/unslop) | 26,381 | 2026-12-05 (생성 2026-10-29) | CC-BY-4.0 | 캡처 범위 밖 |
| stitch-skills | [google-labs-code/stitch-skills](https://github.com/google-labs-code/stitch-skills) | 16,639 | 2026-12-04 | Apache-2.0 | — |
| ui-skills (모음 사이트) | [ibelick/ui-skills](https://github.com/ibelick/ui-skills) | 11,722 | 2026-12-05 | MIT | — |
| transitions.dev | [Jakubantalik/transitions.dev](https://github.com/Jakubantalik/transitions.dev) | 6,710 | push 2026-12-03 | NOASSERTION | — |
| Apple Design Skill | [dickwu/apple-design-skill](https://github.com/dickwu/apple-design-skill) | 6,384 | 2026-12-04 | MIT | — |
| Interface Design | [Dammyjay93/interface-design](https://github.com/Dammyjay93/interface-design) | 6,087 | **2026-06-20** | MIT | 캡처 범위 밖 |
| Make Interfaces Feel Better | [jakubkrehel/make-interfaces-feel-better](https://github.com/jakubkrehel/make-interfaces-feel-better) | 4,468 | 2026-12-01 | MIT | 캡처 범위 밖 |
| Oil UI | [oil-oil/oil-ui](https://github.com/oil-oil/oil-ui) | 4,283 | 2026-12-05 (생성 2026-09-30) | MIT (+유료 'Pro' 판) | — |
| Motion Design Skill | [LottieFiles/motion-design-skill](https://github.com/LottieFiles/motion-design-skill) | 4,160 | 2026-11-19 | MIT | — |
| design-review 워크플로 | [OneRedOak/claude-code-workflows](https://github.com/OneRedOak/claude-code-workflows) | 3,924 | 2026-10-08 | MIT | — |
| Designer Skills | [Owl-Listener/designer-skills](https://github.com/Owl-Listener/designer-skills) | 3,607 | 2026-11-30 | MIT | — |
| UX/UI Agent Skills (XIAS) | [plugin87/ux-ui-agent-skills](https://github.com/plugin87/ux-ui-agent-skills) | 3,283 | 2026-11-18 | MIT | — |
| unslop-anything | [erkamyaman/unslop-anything](https://github.com/erkamyaman/unslop-anything) | 2,980 | 2026-12-05 (**생성 2026-11-09**) | MIT | — |
| design-motion-principles | [kylezantos/design-motion-principles](https://github.com/kylezantos/design-motion-principles) | 1,709 | 2026-05-30 | MIT | — |
| userinterface-wiki | [raphaelsalaja/userinterface-wiki](https://github.com/raphaelsalaja/userinterface-wiki) | 969 | 2026-03-17 (push 07-29) | MIT | — |
| mobile-app-ui-design | [ceorkm/mobile-app-ui-design](https://github.com/ceorkm/mobile-app-ui-design) | 646 | 2026-10-28 | **없음** | — |
| Uizze | [uizze/uizze](https://github.com/uizze/uizze) | 174 | push 2026-12-03 | MIT·Apache-2.0 혼합 | ui-taste 1.2M (#17) · ios-design 421.8K (출처 표기 uizze.sh) |
| Sleek design-mobile-apps | [designed-by-ai/skills](https://github.com/designed-by-ai/skills) | **51** | push 2026-12-01 | MIT | **1.8M (#4)** |
| shadcn 스킬 | [shadcn-ui/ui](https://github.com/shadcn-ui/ui) `skills/shadcn/SKILL.md` · `skills/migrate-radix-to-base/` | 130,009 | push 2026-12-05 | MIT | — |
| Magic MCP | [21st-dev/magic-mcp](https://github.com/21st-dev/magic-mcp) | 6,832 | push 2026-09-09 | ISC | — |

- skills.sh 순위 수치(설치 수·순위)는 [skills.sh](https://skills.sh) 를 요약 도구로 읽은 값이다. 페이지는 설치 수를 어떻게 세는지 설명하지 않는다 — [skills.sh](https://skills.sh).
- 설치 수를 모으는 쪽: `npx skills` CLI 가 `https://www.skills.sh/tele/t` 로 익명 사용 기록을 보내고(기본 켬), `DISABLE_TELEMETRY`·`DO_NOT_TRACK` 로 끈다(`src/utils/telemetry.ts` 3·81행, `src/api/types.ts`) — [vercel-labs/skills](https://github.com/vercel-labs/skills) (42,437★, MIT).
- 'taste 류'는 여럿이 실재: Leonxlnx/taste-skill(위)·[Leonxlnx/taste-skill-classics](https://github.com/Leonxlnx/taste-skill-classics)(73★)·[senlindesign/taste-skill](https://github.com/senlindesign/taste-skill)(546★)·[codeswithroh/tastemaker](https://github.com/codeswithroh/tastemaker)(647★)·[rob1-alt/ui-taste](https://github.com/rob1-alt/ui-taste)(76★)·[madebymustafa/design-taste](https://github.com/madebymustafa/design-taste)(246★), Google stitch-skills 안의 `taste-design`, emil 안의 `learn-taste` — GitHub 검색 API 결과 및 각 저장소.
- 검색에서 존재만 확인하고 내용은 보지 않은 것: [nexu-io/open-design](https://github.com/nexu-io/open-design)(111,124★ · 스킬이 아니라 디자인 작업 공간 앱) · [alchaincyf/huashu-design](https://github.com/alchaincyf/huashu-design)(31,691★ · 중국어) · [ConardLi/garden-skills](https://github.com/ConardLi/garden-skills)(16,271★) · [zanwei/design-dna](https://github.com/zanwei/design-dna)(2,199★) · [s0xDk/refactoring-ui-skill](https://github.com/s0xDk/refactoring-ui-skill)(717★) · [edisonmbli/refactoring-ui-skill](https://github.com/edisonmbli/refactoring-ui-skill)(603★) · [educlopez/ui-craft](https://github.com/educlopez/ui-craft)(501★) · [skydashnet/material-design-3-ui-skill](https://github.com/skydashnet/material-design-3-ui-skill)(467★).
- 모음 목록: [ComposioHQ/awesome-claude-skills](https://github.com/ComposioHQ/awesome-claude-skills) 81,035★ · [hesreallyhim/awesome-claude-code](https://github.com/hesreallyhim/awesome-claude-code) 59,420★ · [VoltAgent/awesome-agent-skills](https://github.com/VoltAgent/awesome-agent-skills) 37,815★ · [travisvn/awesome-claude-skills](https://github.com/travisvn/awesome-claude-skills) 16,012★(마지막 push 2026-04-28) · [wilwaldon/Claude-Code-Frontend-Design-Toolkit](https://github.com/wilwaldon/Claude-Code-Frontend-Design-Toolkit) 1,429★("November 2026 · 64 entries · 11 sections" — 실사용자 해설이 달린 화면 전용 목록).

### Inferences
- 별과 설치 수는 서로 맞지 않는 경우가 있다(Sleek: 별 51 · 설치 180만 #4, Uizze: 별 174 · 설치 120만 #17). 숫자를 부풀렸거나, CLI 기록 방식 때문일 수 있다 — 어느 쪽인지는 모른다. **인기 순위만으로 고르면 안 되고**, 아래 2~4번의 내용·안전성으로 골라야 한다.
- 실사용자 목록(wilwaldon)과 skills.sh 가 함께 꼽는 '주류'는 frontend-design · impeccable · ui-ux-pro-max · taste · interface-design · make-interfaces-feel-better · web-design-guidelines · emil 이다. 이 중 셋(emil·impeccable·frontend-design)은 이미 깔려 있다.

### Gaps
- 저장소별 API(정확한 최근 커밋·이슈·릴리스)가 이 세션에서 막혀("GitHub access to this repository is not enabled") 검색 API·clone 으로 대신했다. animation-studio·ui-design-review(UXKIN)·codesign(IMG.LY) 의 원 저장소와 별은 확인 못 함.
- ibelick 의 실제 스킬(`baseline-ui`·`fixing-accessibility` 등)은 [ibelick/ui-skills](https://github.com/ibelick/ui-skills) 의 `src/data/registry.ts` 가 `ibelick/skills` 저장소를 가리킨다는 것까지만 확인 — 그 저장소의 별·내용은 확인 못 함.
- 별·설치 수가 부풀려졌는지는 검증할 방법이 없었다.

## 2. 각각 하는 일과 산출물

### Takeaway
크게 다섯 갈래다 — ⓐ '처음 그리기·미적 방향'(frontend-design·taste·hallmark·oil-ui·ui-ux-pro-max) ⓑ 'AI 티 걷어 내기·다듬기'(impeccable·unslop·unslop-anything) ⓒ '규칙 검사'(web-design-guidelines) ⓓ '디테일·움직임'(emil·make-interfaces-feel-better·motion 류) ⓔ '설계 절차·UX 이론'(interface-design·designer-skills·design-skills·design). **앱 화면(마케팅 페이지 아님)을 정면으로 겨냥한 것은 interface-design 과 unslop-anything 정도**이고, taste·hallmark·oil-ui 는 웹사이트·랜딩 페이지가 주 대상이다.

### Cited Findings
| 이름 | 하는 일 | 산출물 | 주 대상 |
|---|---|---|---|
| ui-ux-pro-max | 로컬 검색 DB(스타일 80·팔레트 194·글꼴 짝 74·차트 25·스택 23)에서 제품 유형에 맞는 디자인 시스템을 골라 줌. 우선순위 표(예: "Touch & Interaction CRITICAL — Min size 44×44px, 8px+ spacing, Loading feedback") · UX 지침 141개 | `python scripts/search.py … --design-system [--persist]` → `design-system/<slug>/MASTER.md`, `--tokens dtcg/css` 토큰 파일. 플러그인은 스킬 7개(ui-ux-pro-max·design-system·ui-styling·design·brand·banner-design·slides) | 웹·모바일·데스크톱 전반 — [저장소](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill) `.claude-plugin/plugin.json`(v2.15.0)·`.claude/skills/ui-ux-pro-max/SKILL.md` |
| taste-skill (v2.5.1) | "professional company websites at the level of figma.com and x.ai" — 한 화면 한 구역, 실제 사진, 히어로 등장 연출, 셰이더 효과(테크·게임만), 실제 브라우저 검사·마감 관문 | 완성 웹페이지 + 검사 결과 | 랜딩·회사·상점·SaaS 사이트(정적 HTML/CSS 또는 React 등) — [저장소](https://github.com/Leonxlnx/taste-skill) `skills/taste-skill/SKILL.md` |
| hallmark (v2) | 테마 50개 중 셋을 내놓고 페이지를 짓고 린트. '바닥' 관문(대비·포커스·움직임 줄이기·지어낸 사실·깨진 폰 화면)은 절대 통과 못 함. `/hallmark redesign <path>`·`/hallmark audit <path>`. 사진 755장(공개 라이선스) | 웹페이지 + 감사 보고 | "websites and new pages" — 기존 디자인엔 이름을 불러야만 씀 — [저장소](https://github.com/Nutlope/hallmark) README·SKILL.md |
| unslop | "vibecoded, AI-looking UI" 를 고침 — 제품에서 방향을 찾고 **간격→색→아이콘→문구→글자→배치→디테일→그림→움직임** 순서로 고침(SKILL.md 절 1~9) · 참고 문서 `cjk.md`·`tokens.md`·`signs.md` 등 | 고친 화면 코드(+선택: 스냅숏·'story' 영상) | 기존 화면 — [저장소](https://github.com/heydamir/unslop) |
| unslop-anything | AI·템플릿 티 나는 **모바일 앱·웹앱·웹사이트** 찾고 고치기. `review / treat / style <name> / scan / chart / follow-up`. 24점 채점, 탐지 스크립트. 지원 목록에 "plain HTML and CSS"·Ionic·Capacitor | 점수·발견 목록·고친 코드 | 모바일 우선 — [저장소](https://github.com/erkamyaman/unslop-anything) README("Score 10 to 18 out of 24 … when the topic list fails to load, the screen showed an empty dropdown and a dead button") |
| web-design-guidelines | 파일을 Web Interface Guidelines 규칙(191줄)에 대 보고 `file:line` 으로 짧게 보고. 범주: 접근성·포커스·폼·움직임·글자·내용 처리·그림·성능·이동과 상태·**터치와 상호작용·안전 영역과 배치**·다크 모드·지역화·하이드레이션·hover·**내용과 문구**·피해야 할 것 | 검토 목록(file:line) | 모든 웹 UI 코드 — [저장소](https://github.com/vercel-labs/agent-skills) `skills/web-design-guidelines/SKILL.md`·`references/command.md` |
| interface-design | 대시보드·관리 화면·SaaS 앱·도구·설정·데이터 화면 전용("Not for: Landing pages, marketing sites"). 절: Intent First(누구·무엇을·어떤 느낌) · Product Domain Exploration · One focal point per view · Density is a decision · Use What Exists(Styling: system → component → token → utility) · Polish & Motion Essentials · 결정을 `.interface-design/system.md` 에 저장·재사용 | 화면 코드 + 디자인 결정 기억 파일 | 앱 화면 — [저장소](https://github.com/Dammyjay93/interface-design) |
| make-interfaces-feel-better | 작은 디테일 원칙: 동심 모서리(바깥=안+여백) · 광학 정렬 · 깊이엔 그림자/구조엔 테두리 · 끊을 수 있는 전환 · 진입 시차 · 부드러운 퇴장 · 아이콘 전환 값 · `tabular-nums` · `text-wrap: balance/pretty` · 그림 테두리 · 누르면 축소 · 터치 영역 | 검토·수정 지침(문서 5개: typography·surfaces·animations·icons·performance) | 웹 UI — [저장소](https://github.com/jakubkrehel/make-interfaces-feel-better) |
| designer-skills | 9개 묶음·스킬 111개: hicks-law · error-handling-ux · state-machine · feedback-patterns · loading-states · onboarding-design · navigation-patterns · form-design · search-ux · gesture-patterns · peak-end-rule 등 | 설계 문서·명세 | 과정 전반 — [저장소](https://github.com/Owl-Listener/designer-skills) |
| apple-design-skill | developer.apple.com 의 HIG 123쪽을 근거로 검토·개선(Flutter·RN·Tauri·Electron·SwiftUI·UIKit·AppKit) | 검토 결과 | 모바일·데스크톱 앱 — [저장소](https://github.com/dickwu/apple-design-skill) |
| oil-ui | 0→1 설계 · **3방향 비교 HTML(오프라인)** · 스크린숏 재현 · 실제 브라우저 검토(공개판) / 기존 프로젝트 개편·DESIGN.md 정리는 **Pro** | 비교 페이지·화면 | 웹·앱 — [저장소](https://github.com/oil-oil/oil-ui) README 표 |
| ux-ui-agent-skills | 실행 스킬 26개 · 관문 52개 · 디자인 시스템 2,144개(2,087개는 실제 사이트에서 잰 값) | 관문 통과 기록·화면 | 웹 — [저장소](https://github.com/plugin87/ux-ui-agent-skills) README |
| OneRedOak design-review | 디자인 검토 에이전트·슬래시 명령·원칙 예시·CLAUDE.md 조각(문서 4개) | 검토 보고 | 웹 — [저장소](https://github.com/OneRedOak/claude-code-workflows) `design-review/` |
| motion 류(LottieFiles·design-motion-principles·transitions.dev) | 움직임 원칙(타이밍·이징·연출) / Emil·Jakub·Jhey 기법 / 전환 43종+ 모음 | 문서·전환 코드 | [LottieFiles](https://github.com/LottieFiles/motion-design-skill) · [kylezantos](https://github.com/kylezantos/design-motion-principles) · [Jakubantalik](https://github.com/Jakubantalik/transitions.dev) |
| uizze | 웹·iOS 실제 화면 80만+ 장(uizze.com)을 근거로 설계·비교(`ui-radar`·`anti-ui-slop`·`image-to-ui`) | 참고 화면·화면 | [저장소](https://github.com/uizze/uizze) |
| Sleek design-mobile-apps | sleek.design REST API 로 모바일 화면을 만들고 RN/HTML 로 구현. **Sleek 계정 + `SLEEK_API_KEY`**, 지속 사용은 Pro 요금제 | 외부 서비스의 화면 | [저장소](https://github.com/designed-by-ai/skills) |
| stitch-skills | Google Stitch MCP 와 함께 쓰는 스킬 16개(DESIGN.md 추출·React 변환 등) | Stitch 프로젝트·React | [저장소](https://github.com/google-labs-code/stitch-skills) |
| shadcn 스킬 · Magic MCP | shadcn/ui(React·Radix·Tailwind) 컴포넌트 안내 · 21st.dev 컴포넌트 생성 | React 컴포넌트 | [shadcn-ui/ui](https://github.com/shadcn-ui/ui) · [21st-dev/magic-mcp](https://github.com/21st-dev/magic-mcp) |

- 실사용자 해설(2026-11): frontend-design 은 "The one you install first … Everything else on this list assumes you have it", impeccable 은 "Strongest on interfaces that already exist", interface-design 은 "For dashboards, apps, tools, and admin panels. Marketing sites are out of scope. It records design decisions … so they stay consistent across sessions", taste v2 는 "aimed at professional company websites … you need Node 22+ and Chrome" — [wilwaldon/Claude-Code-Frontend-Design-Toolkit](https://github.com/wilwaldon/Claude-Code-Frontend-Design-Toolkit).
- impeccable 은 명령 24개(steer·review·finish·plan 묶음)와 결정적 규칙 62개짜리 'slop 탐지기'(`npx impeccable detect src/`)를 둔다 — [같은 목록](https://github.com/wilwaldon/Claude-Code-Frontend-Design-Toolkit), 설치판 `.grok-plugin/plugin.json`("1 skill with 24 commands").
- hallmark 는 루트의 `design.md`/`DESIGN.md` 를 "a locked system: it overrides everything below" 로 다룬다 — [Nutlope/hallmark](https://github.com/Nutlope/hallmark) `skills/hallmark/SKILL.md`.

### Inferences
- 우리 커뮤니티는 '마케팅 페이지'가 아니라 **앱 안 화면**(목록·글·대화·지갑)이다. 그래서 taste·hallmark·oil-ui 처럼 히어로·사진·테마를 내세우는 도구는 핵심 문제(정보 구조·상태·기능 연계)를 거의 건드리지 않는다.
- '기능 연계' 문제(예: 모집 글 → 대화방 → 지갑으로 이어지는 흐름)에 직접 닿는 것은 designer-skills 의 흐름·상태 스킬(feedback-patterns·loading-states·error-handling-ux·navigation-patterns)과 interface-design 의 Intent First 정도이고, 나머지는 대부분 '보이는 품질' 도구다.

### Gaps
- unslop 의 `references/cjk.md`(한·중·일 글자 처리)는 파일 존재만 확인, 내용은 안 읽었다.
- oil-ui 'Pro' 의 값·결제 방식은 확인 못 함. transitions.dev 는 clone 하지 않아 내용·라이선스 조건을 모른다.
- 각 도구가 실제로 우리 화면 품질을 얼마나 올리는지는 시험해 보지 않았다(시범 적용 필요).

## 3. 설치 명령과 안전성 (훅 · 실행 파일 · 네트워크 · 사용 기록)

### Takeaway
**자동으로 도는 훅이 있는 것은 셋**: impeccable(세션 시작·파일 수정·끝 — 설치됨), taste-skill(스킬을 부른 뒤 대화 끝까지 Stop 훅, 헤드리스 Chrome), ux-ui-agent-skills(훅 3개). **실행 파일을 내려받는 것은 impeccable**(엔진을 GitHub 릴리스에서 받음), **사용 기록을 보내는 것은 impeccable(끌 수 있음)과 `npx skills` 설치 도구 자체(기본 켬)**. interface-design·web-design-guidelines·make-interfaces-feel-better·design-motion-principles·LottieFiles·mobile-app-ui-design 은 **코드 0줄 문서뿐**이다.

### Cited Findings
#### Claude Code 공식 규칙
- "Installing a plugin adds its skills, agents, hooks, and MCP servers" · "A plugin can run hooks and MCP servers, so read the pane before you install." 범위: user(`~/.claude/settings.json`)·project(`.claude/settings.json`, 커밋됨)·local(`.claude/settings.local.json`) — [Install and manage plugins](https://code.claude.com/docs/en/discover-plugins).
- 셸 설치: `claude plugin install <name>@<marketplace> [--scope project|local]`, 한 번에: `claude plugin install <name> --marketplace owner/repo`(v2.1.292+), 세션 안: `/plugin marketplace add owner/repo` → `/plugin install <plugin>@<marketplace>` — [같은 문서](https://code.claude.com/docs/en/discover-plugins).
- 자동 업데이트는 공식 마켓만 기본 켬, "every other marketplace, including the community marketplace, third-party marketplaces" 는 기본 끔 — [같은 문서](https://code.claude.com/docs/en/discover-plugins).
- 클라우드 세션: "Plugins you install on your computer at user or local scope aren't available in cloud sessions" — claude.ai 계정(claude.ai/customize/plugins)에 넣어야 한다 — [같은 문서](https://code.claude.com/docs/en/discover-plugins).
- 훅이 도는 때: 플러그인 `hooks/hooks.json` 은 "When plugin is enabled". 스킬 머리말 훅은 "don't run before you or Claude invoke the skill. They're removed when you exit or leave the conversation with a command such as /clear or /resume" — [Hooks](https://code.claude.com/docs/en/hooks).
- `allowed-tools`: 스킬을 부르면 적힌 도구를 묻지 않고 쓴다 · "A skill can grant itself broad tool access, so review the `allowed-tools` of skills checked into a repository before you run Claude Code there." — [Skills](https://code.claude.com/docs/en/skills).

#### 도구별 (clone 한 파일을 읽어 확인)
| 이름 | 설치 명령 (README) | 자동 훅 | 스킬이 돌리는 코드 | 내려받는 실행 파일 | 외부 통신 | 사용 기록 |
|---|---|---|---|---|---|---|
| impeccable (설치됨) | `/plugin marketplace add pbakaus/impeccable` | **있음** — SessionStart · PostToolUse(Edit\|Write) · Stop 이 `scripts/impeccable` 실행 | 런처(sh)·브라우저 스크립트 5개 | **있음** — 엔진을 `https://github.com/pbakaus/impeccable/releases/download` 에서 `~/.impeccable` 로 | impeccable.style 카탈로그 | **있음** — "With telemetry on, it also records anonymously which direct[ion]…" · `DO_NOT_TRACK`·`IMPECCABLE_NO_TELEMETRY` 로 끔 |
| emil (설치됨) | `npx skills@latest add emilkowalski/skills` | 없음 | `fix-layout-shift/scripts/shifts.cjs` 1개 | 없음 | localhost 뿐 | 흔적 없음 |
| taste-skill | `/plugin marketplace add Leonxlnx/taste-skill` → `/plugin install taste-skill@taste-skill` · `npx skills add https://github.com/Leonxlnx/taste-skill --skill "design-taste-frontend"` | **있음** — SKILL.md 머리말 `hooks: Stop` → `scripts/gate.mjs`(timeout 600) | JS 157개(컴포넌트·효과), Node 22+ · Chrome/Edge/Chromium 필요 · ffmpeg 선택 | 없음 | unsplash·wikimedia(사진) | 흔적 없음 |
| ui-ux-pro-max | `/plugin marketplace add nextlevelbuilder/ui-ux-pro-max-skill` → `/plugin install ui-ux-pro-max@ui-ux-pro-max-skill` · `npx ui-ux-pro-max-cli init --ai claude` | 없음 | Python 163개(`search.py` 등) | 없음 | 'design' 스킬 로고 생성이 외부 AI(MuAPI·UberLLM 등, 코드 안 `api.muapi.ai`·`api.uberllm.dev`) | 흔적 없음 |
| hallmark | `/plugin marketplace add nutlope/hallmark` → `/plugin install hallmark@hallmark` · `npx skills add nutlope/hallmark -g` | 없음(수정 때 검사 훅은 clone 에서 `install-hook.mjs` 로 따로 넣을 때만) | 50개(sloplint·capture·imagegen 등) | 없음 | 그림 생성 `api.together.xyz`(`TOGETHER_API_KEY`) | 흔적 없음 |
| unslop | `claude plugin install unslop --marketplace heydamir/unslop` 또는 `claude plugin marketplace add heydamir/unslop` → `claude plugin install unslop@heydamir [--scope project]` | 없음 | `story.mjs`·`snapshot.mjs`(Playwright 선택) | 없음 | 흔적 없음(127.0.0.1) | 흔적 없음 |
| unslop-anything | `/plugin marketplace add erkamyaman/unslop-anything` → `/plugin install unslop-anything@unslop-anything` · `npx unslop-anything` | 없음 | `detect.js`·`dom-probe.js` (+ 유지보수용 `research/` 수집 파이프라인) | 없음 | 코드 안 fonts.googleapis.com 등 | 흔적 없음 |
| web-design-guidelines | `npx skills add https://github.com/vercel-labs/agent-skills --skill web-design-guidelines` (플러그인 매니페스트 없음) | 없음 | 없음 | 없음 | **없음** — "The rules are bundled … Do not fetch rules from the network", 원본 커밋 434b7f9 고정 + SHA-256 | 없음 |
| interface-design | `npx skills add https://github.com/dammyjay93/interface-design --skill interface-design --agent claude-code -g` · `/plugin marketplace add Dammyjay93/interface-design` → `/plugin menu` | 없음 | 없음(파일 15개, 65KB) | 없음 | 없음 | 없음 |
| make-interfaces-feel-better | `npx skills add jakubkrehel/make-interfaces-feel-better` | 없음 | 없음 | 없음 | 없음 | 없음 |
| designer-skills | `/plugin marketplace add Owl-Listener/designer-skills` → `/plugin install ui-design@designer-skills` 등 | 없음 | 스킬엔 없음(`scripts/` 는 저장소 관리용 Python) | 없음 | 없음 | 없음 |
| apple-design-skill | `claude plugin marketplace add dickwu/apple-design-skill` → `claude plugin install apple-design@apple-design-skill` | 없음 | 스킬엔 없음(`pull-hig.mjs` 는 관리용) | 없음 | 없음 | 없음 |
| oil-ui | `npx skills add oil-oil/oil-ui --skill oil-ui -a claude-code` | 없음 | 22개(+`assets/vendor/alpine.min.js`) · SKILL.md 에 `allowed-tools` | 없음 | polyhaven·loc.gov 등 | 흔적 없음 |
| ux-ui-agent-skills | `/plugin marketplace add plugin87/ux-ui-agent-skills` → `/plugin install ux-ui-agent-skills@ux-ui-agent-skills` | **있음** — SessionStart 사전 점검 · PostToolUse(Write\|Edit) 관문 · Stop 측정 요구(node) | 125개 | 없음 | 디자인 시스템 받기 1종 | **없음** — SECURITY.md "No telemetry" |
| uizze | `npx skills@latest add uizze/uizze` | 없음 | 62개 · `anti-ui-slop` 이 `allowed-tools: Read, Glob, Grep, WebFetch` | 없음 | uizze.com | 확인 못 함 |
| Sleek | `npx skills add sleekdotdesign/agent-skills` | 없음 | 없음 | 없음 | sleek.design API(키·유료) | 서비스 쪽 |
| stitch-skills | `npx skills add google-labs-code/stitch-skills --skill '*'` · `npx plugins add … --target claude-code` | 없음 | 38개 · 스킬마다 `allowed-tools` | 없음 | `stitch.googleapis.com` | 확인 못 함 |
- 근거 저장소: 각 표 행의 저장소(1번 표 링크) — impeccable 은 설치판 `/root/.claude/plugins/cache/impeccable/impeccable/4.13.1/hooks/hooks.json`·`skills/impeccable/scripts/impeccable` 258행·[README](https://github.com/pbakaus/impeccable) 236행·저장소 `CLAUDE.md` 96행("The choice-ping telemetry (`--chosen`) honors `DO_NOT_TRACK` and `IMPECCABLE_NO_TELEMETRY`"); taste-skill 은 [README](https://github.com/Leonxlnx/taste-skill)("The skill runs its scripts with Node 22+ and an installed Chrome, Edge or Chromium") 와 `scripts/gate.mjs`("each in its own headless Chrome with its own temp profile"); ux-ui-agent-skills 는 `hooks/hooks.json`·[SECURITY.md](https://github.com/plugin87/ux-ui-agent-skills)("The only network access is the design-system fetch").
- clone 한 모든 SKILL.md 머리말 중 `hooks:` 가 있는 것은 taste-skill 하나였다(`allowed-tools` 는 stitch-skills·oil-ui·uizze) — 위 저장소들.
- 이 저장소의 앞선 판단: impeccable 원본은 "화면 파일을 고칠 때마다 도는 훅·내려받는 엔진 실행 파일·사용 기록 전송이 딸려 있어, 저장소에 든 것을 그대로 실행하는 클라우드 세션에는 넣지 않았다"; 원본은 환경 준비 스크립트로 깔고 `DO_NOT_TRACK=1` — [/home/user/hanggonggan/SESSIONS.md](/home/user/hanggonggan/SESSIONS.md) 26·32행.

### Inferences
- 우리 저장소의 안전 기준(남의 실행 파일·기록 전송을 묻지 않고 켜지 않는다)으로 보면 **문서만 있는 스킬**(interface-design · web-design-guidelines · make-interfaces-feel-better · designer-skills 의 개별 문서)은 impeccable-ref 와 같은 방식 — 고정 커밋의 문서만 `.claude/skills/<이름>/` 에 LICENSE·NOTICE 와 함께 복사 — 으로 넣으면 위험이 사실상 0이다.
- `npx skills add` 는 설치 도구가 기본으로 사용 기록을 보내므로, 쓸 거면 `DO_NOT_TRACK=1` 을 붙이거나 git clone 후 문서만 복사하는 편이 기준에 맞다.
- taste-skill 은 스킬을 한 번 부르면 그 대화가 끝날 때까지 매 턴 끝에 최대 600초짜리 브라우저 검사가 걸릴 수 있다(공식 문서의 스킬 훅 수명 + gate.mjs 설명으로 추론). 클라우드 세션 작업 흐름을 크게 늦출 위험이 있다.
- 플러그인으로 넣으면 클라우드 세션마다 사라지므로(공식 문서), 쓰려면 환경 준비 스크립트(개발자 승인 카드) 또는 claude.ai 계정 플러그인에 넣어야 한다 — emil·impeccable 이 이미 이 길을 탔다.

### Gaps
- Claude Code 의 `/plugin install` 자체가 따로 사용 기록을 보내는지는 확인 안 함.
- stitch-skills·oil-ui 의 `allowed-tools` 목록 내용(여러 줄 YAML)은 안 펼쳐 봤다.
- 코드 안 외부 주소는 글자 검색으로만 셌다 — 실제로 언제 호출되는지(선택 기능인지)는 hallmark·ui-ux-pro-max 일부만 확인.

## 4. 모바일 커뮤니티 앱 화면 품질에 실제로 도움이 되는가 — 우리 환경 적합성과 추천

### Takeaway
우리 조건(빌드 없는 바닐라 JS · 고정 토큰 · Pretendard 한 벌 · 해피토크 금지 · 앱 안 화면)에 맞는 것은 **'방향을 새로 고르는' 도구가 아니라 '정해진 시스템 안에서 판단·검사하는' 도구**다. 추천 셋: ① **web-design-guidelines**(검사 규칙집 — 재설계 전후 채점) ② **interface-design**(앱 화면 설계 절차 — 공통 기준 + 분야별 개성) ③ **unslop**(이미 만든 화면을 고치는 순서 — impeccable 의 둘째 의견). 셋 다 자동 훅이 없고, ①②는 코드가 0줄이다.

### Cited Findings
- web-design-guidelines 규칙 가운데 우리 화면에 바로 닿는 것: "Icon-only buttons need `aria-label`", "Handle empty states—don't render broken UI for empty strings/arrays", "`font-variant-numeric: tabular-nums` for number columns/comparisons", "`touch-action: manipulation`", "`overscroll-behavior: contain` in modals/drawers/sheets", "Loading states end with `…`", 범주 'Safe Areas & Layout'·'Content & Copy'·'Anti-patterns (flag these)' — [vercel-labs/agent-skills](https://github.com/vercel-labs/agent-skills) `skills/web-design-guidelines/references/command.md`.
- interface-design: "Use for: Dashboards, admin panels, SaaS apps, tools, settings pages, data interfaces" · "Intent First — Who is this human? What must they accomplish? What should this feel like?" · "Styling: system → component → token → utility" · "One focal point per view" · "Density is a decision, expressed in px" · 결정 저장 `.interface-design/system.md` — [Dammyjay93/interface-design](https://github.com/Dammyjay93/interface-design). 반면 토큰 이름을 `--ink`·`--parchment` 처럼 세계관 있게 지으라고 권한다(같은 SKILL.md 'Where Defaults Hide').
- unslop: "Finds a direction from the product itself, then fixes spacing, color, icons, copy, type, layout, details, visuals and motion in that order, and can generate a real hero visual with an image tool when one is available" · 라이선스 CC-BY-4.0 — [heydamir/unslop](https://github.com/heydamir/unslop).
- ui-ux-pro-max 의 플러그인 설명이 드는 스택(React·Next.js·Vue·Svelte·Astro·SwiftUI·RN·Flutter·Tailwind·shadcn/ui 등 23종)에 순수 HTML/바닐라 JS 는 따로 없다; 핵심 기능이 스타일·팔레트·글꼴 추천이고 `--persist` 는 `design-system/<slug>/MASTER.md` 를 새로 쓴다 — [nextlevelbuilder/ui-ux-pro-max-skill](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill).
- unslop-anything 은 "plain HTML and CSS"·Ionic·Capacitor 를 지원 목록에 적고, `style <name>` 으로 Material 3·HIG 등 다른 스타일을 입힌다 — [erkamyaman/unslop-anything](https://github.com/erkamyaman/unslop-anything).
- make-interfaces-feel-better 의 'Scale on Press'(누르면 축소)·'Shadows for Elevation' — [jakubkrehel/make-interfaces-feel-better](https://github.com/jakubkrehel/make-interfaces-feel-better). 우리 결정은 "누르면 회색 판이 아니라 글자색이 바뀐다"(과제 하드 제약·CLAUDE.md 「화면」).

### Inferences
#### 적합성 판정
| 이름 | 바닐라 JS·빌드 없음 | 고정 토큰·Pretendard | 앱 안 화면·모바일 | 안전 | 판정 |
|---|---|---|---|---|---|
| web-design-guidelines | 맞음(일부 React 'Hydration' 절은 무관) | 강요 없음 | 터치·안전 영역·시트 규칙 있음 | 문서·네트워크 금지 | **추천 ①** |
| interface-design | 맞음(프레임워크 무관) | 기억 파일을 DESIGN.md·style.css 로 돌리고, 새 토큰 이름 짓기는 건너뛰면 맞음 | 앱 화면 전용 | 문서만 | **추천 ②** |
| unslop | 맞음(스냅숏만 Playwright) | '색·글자' 단계를 "토큰 안에서만"으로 묶어야 함 · '그림 생성' 단계 생략 | 기존 화면 고치기 | 훅 없음 · CC-BY(출처 표시) | **추천 ③** (impeccable 과 겹침 — 둘째 의견) |
| make-interfaces-feel-better | 맞음(CSS 수준) | '누르면 축소'·그림자 규칙은 우리 결정과 충돌 → 빼고 씀 | 디테일 | 문서만 | 참고 (emil 과 겹침) |
| designer-skills | 맞음 | 무관 | 흐름·상태 체크리스트(loading-states·feedback-patterns·error-handling-ux·navigation-patterns) | 문서만 | 참고 — '기능 연계' 점검표로 문서 몇 개만 |
| unslop-anything | 맞음(plain HTML 명시) | `style` 명령은 쓰면 안 됨 | 모바일 우선 · 상태 결함 찾기 | 훅 없음 | 참고 (생긴 지 4주 — 성숙도 위험) |
| OneRedOak design-review | 맞음 | 무관 | 검토 절차 | 문서만 | 참고 (우리 `verify-*.js` 드라이버가 이미 비슷) |
| apple-design-skill | 웹 언급 없음 | 무관 | iOS 감 | 문서 | 참고 (emil `apple-design` 과 겹침 · HIG 원문 재배포 라이선스 불확실) |
| ui-ux-pro-max | 순수 HTML 스택 없음 | **충돌**(스타일·팔레트·글꼴 추천이 핵심) | 일부 모바일 규칙 | Python 실행 · 로고 생성 외부 AI | 비추천 (UX 규칙 141개만 읽을거리) |
| taste-skill | 정적 HTML 가능 | **충돌**(사진·히어로 연출·효과) | 회사 웹사이트용 | Stop 훅·헤드리스 Chrome | 비추천 |
| hallmark | 페이지 단위 | DESIGN.md 를 잠긴 시스템으로 존중(장점) | 웹페이지용 | 이미지 API 키 | 비추천 (`audit` 만 참고 가능) |
| ux-ui-agent-skills | 맞음 | 디자인 시스템 2,144개 중 고르기 | — | 자동 훅 3개 | 비추천 (관문 아이디어만) |
| oil-ui | 시안용 HTML(외부 JS 포함) | — | — | `allowed-tools` · Pro | 비추천 (3방향 비교 발상만) |
| stitch·superdesign·Sleek·uizze·Magic MCP·shadcn | 외부 서비스·계정 또는 React 전용 | — | — | 외부 통신 | 비추천 |

#### 추천 1~3 (근거)
1. **web-design-guidelines** — 설치 946.5K(#58)로 검증된 주류, 규칙 191줄·17 범주가 고정본(커밋+SHA-256)이고 네트워크를 쓰지 않으며 `file:line` 으로 보고한다. 사용자가 요구한 '비교 후 점수'에서 **재설계 전후를 같은 잣대로 세는 객관 기준**이 된다. 도입: 라이선스 표기 없는 agent-skills 대신 원본 [vercel-labs/web-interface-guidelines](https://github.com/vercel-labs/web-interface-guidelines)(MIT)의 `command.md` 고정본을 문서만 복사. 우리 결정과 다른 규칙(hover 류, 로딩 글자 — 해피토크 금지)은 제외 목록을 붙인다.
2. **interface-design** — 마케팅이 아닌 '앱 화면' 전용이고, 사용자 요구("모든 분야에 맞는 기준 인터페이스 + 분야별 개성 유지")와 구조가 같다: 공통은 `system → component → token`, 분야마다 'Intent First'(게시판·모집·과팅·대화·지갑 각각 누가·무엇을·어떤 느낌). 코드 0줄·MIT. 주의: 마지막 커밋 2026-06-20(반년 가까이 정지) · 기억 파일은 DESIGN.md 로 대체.
3. **unslop** — 개발자 평가("기대수준에 못 미친다")와 같은 상황, 즉 '이미 만든 AI 티 나는 화면'을 고치는 **정해진 순서**(간격→색→아이콘→문구→글자→배치→디테일→그림→움직임)를 준다. 문구 단계가 해피토크 정리와 겹치고 CJK 참고 문서가 있다. 훅·외부 통신 흔적 없음. 주의: impeccable(설치됨)의 critique·polish·quieter·distill 과 역할이 많이 겹치므로 "둘째 의견"으로만 · CC-BY-4.0 출처 표시 · 색·글자는 토큰 안에서만.
- 대안: ③ 대신 **make-interfaces-feel-better**(MIT·문서 12개) — emil 과 같은 계열이라 새로 얻는 것은 표면·글자 디테일(동심 모서리·tabular-nums·text-wrap) 정도.
- 이 세션 도구 목록에는 실제 앱 화면 DB 로 UIbowl 과 Mobbin MCP 가 이미 있다(이 세션의 지연 로드 도구 목록에서 확인). uizze 의 `ui-radar` 류(실제 화면 80만 장)는 그것과 역할이 겹치므로 따로 깔 이유가 약하다.

### Gaps
- 추천 셋을 우리 커뮤니티 화면(`social*.js`·`social.css`)에 시범 적용해 점수가 오르는지는 아직 재지 않았다 — 도입 전 한 화면으로 전후 비교 필요.
- web-design-guidelines 191줄 전체를 우리 결정과 하나씩 대조하지는 않았다(제외 목록 미작성).
- unslop 의 `tokens.md`·`cjk.md` 가 고정 토큰·한글 서체를 어떻게 다루는지 안 읽었다.

## 5. 이미 설치된 것과의 겹침

### Takeaway
새 후보의 상당수는 이미 깔린 emil(움직임·제스처·모바일 감)·impeccable(비평·다듬기·검사)·frontend-design(미적 방향)과 겹친다. **새로 메우는 빈칸은 두 개뿐**이다 — '코드 수준 규칙 검사'(web-design-guidelines)와 '앱 화면 설계 절차·결정 유지'(interface-design).

### Cited Findings
- emil 설치판의 스킬 21개: improve-animations · ask-emil · animate · remove-animations · gestures · break-ui · prototype · apple-design · animate-expo · fix-layout-shift · animation-vocabulary · review-animations · **learn-taste**("Turn a session's design corrections into rules … in DESIGN.md, a project skill, or a lint check") · find-animation-opportunities · choreograph · write-swift · pick-ui-library · mobile-native 등 — 설치판 `/root/.claude/plugins/cache/emilkowalski/emil/f2a50de0df80/skills/`, [emilkowalski/skills](https://github.com/emilkowalski/skills).
- 저장소 `.claude/skills` 에 복사된 emil 스킬은 12개(animate·animation-performance·animation-vocabulary·apple-design·break-ui·choreograph·emil-design-eng·find-animation-opportunities·gestures·mobile-native·remove-animations·review-animations) — prototype·learn-taste·pick-ui-library·fix-layout-shift·improve-animations 는 플러그인(환경 준비 스크립트)으로만 있다 — [/home/user/hanggonggan/.claude/skills](/home/user/hanggonggan/.claude/skills), [SESSIONS.md](/home/user/hanggonggan/SESSIONS.md).
- design-skills(cuellarfr) 10개: interaction-design · journey-mapping · accessibility-audit(WCAG 2.2) · design-critique · ux-writing · design-systems · design-elevation · ux-research · ux-strategy · design-ops — [cuellarfr/design-skills](https://github.com/cuellarfr/design-skills).
- design(Anthropic): design-critique · design-system · ux-copy · accessibility-review · research-synthesis · user-research · design-handoff (+ asana·atlassian·intercom·linear·slack 연결, 인증 필요) — 이 세션의 설치 플러그인 목록·[anthropics/knowledge-work-plugins](https://github.com/anthropics/knowledge-work-plugins).
- design-motion-principles 는 "based on Emil Kowalski, Jakub Krehel, and Jhey Tompkins' techniques" — [kylezantos/design-motion-principles](https://github.com/kylezantos/design-motion-principles).

### Inferences
| 역할 | 이미 있음 | 겹치는 새 후보 | 새로 얻는 것 |
|---|---|---|---|
| 움직임·제스처·모바일 감 | emil (animate·gestures·mobile-native·apple-design·choreograph…) | design-motion-principles · LottieFiles motion · transitions.dev · make-interfaces-feel-better(움직임 절) · apple-design-skill · userinterface-wiki | 거의 없음 (make-interfaces 의 표면·글자 디테일 정도) |
| AI 티 걷기·비평·다듬기 | impeccable (critique·audit·polish·quieter·distill·harden) · ui-design-review · design-skills:design-elevation | unslop · unslop-anything · hallmark audit · taste · oil-ui 검토 | 고치는 순서가 다른 둘째 의견(unslop) · 모바일 상태 결함 탐지(unslop-anything) |
| 새 화면의 미적 방향 | frontend-design · superdesign | taste · hallmark · oil-ui · ui-ux-pro-max | 없음 — 고정 토큰이라 오히려 충돌 |
| 규칙 검사(접근성·터치 등) | design:accessibility-review · design-skills:accessibility-audit · impeccable audit | **web-design-guidelines** · ui-ux-pro-max 의 141개 지침 | 코드 줄 단위로 대는 고정 규칙집(web-design-guidelines) |
| 설계 절차·UX 이론 | design · design-skills | designer-skills · **interface-design** | 앱 화면 전용 '의도→도메인→시스템 안에서' 절차와 결정 유지(interface-design) · 흐름·상태 문서 몇 개(designer-skills) |
| 실제 앱 화면 참고 | ui-design-review:compare(UXKIN 인증 필요) · 세션 MCP(UIbowl·Mobbin) | uizze ui-radar · Sleek | 없음 |
| 결정 고정·학습 | 저장소 관문(`verify/ui-tone.mjs`)·DESIGN.md · emil learn-taste | interface-design system.md · ux-ui-agent-skills 관문 · hallmark DESIGN.md 잠금 | interface-design 의 '결정 기억' 발상(우리는 DESIGN.md 로) |

### Gaps
- ui-design-review(UXKIN)·codesign 의 실제 기능 범위는 이 세션에서 인증이 안 돼 확인 못 함 — 겹침 판단은 스킬 설명만으로 했다.
- 설치된 frontend-design 과 anthropics/skills 의 `frontend-design` 이 같은 판인지(설명 문장은 같음)는 파일 대조를 안 했다.
