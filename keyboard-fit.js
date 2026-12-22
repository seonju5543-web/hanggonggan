/* ============================================================
   키보드 위에 화면 맞추기 — 커뮤니티 안쪽 화면(글·방·쓰기)의 **아래 고정 줄이 키보드 뒤로 숨지 않게**
   (2026-12-22 · 커뮤니티 재설계 R1 · docs/designs/community-research/synthesis.md S5-6)
   ------------------------------------------------------------
   🔴 chat.js 의 chatNoteBase·chatFitKeyboard 와 같은 동작이다 — 대장님은 2026-08-29 개발자 지시("대장님은 사용자가 직접 대화하는
      창구이므로 그대로 변경사항 없이 놔둬")로 그대로 두었다(코드 옮기기도 미룸). 나중에 하나로 합칠 때 **둘을 같이 본다**
      (키보드를 아는 법이 갈라지면 한쪽만 고쳐진다).

   왜 필요한가 — 휴대폰은 키보드가 올라와도 화면 높이(innerHeight·dvh)가 그대로인 경우가 많다. 굴러가는 것은 `#app` 하나이고
   (style.css — 문서는 굴리지 않는다) 그 높이가 100dvh 라, 글 화면 맨 아래에 붙인 댓글 줄(position: sticky; bottom: 0)이
   키보드 **뒤에** 남는다. 브라우저가 입력 칸을 보이려고 화면을 통째로 밀어 올리면 머리줄이 위로 잘린다.
   그래서 visualViewport 가 알려 주는 **키보드를 뺀 실제 보이는 칸**에 `#app` 의 높이와 위치를 맞춘다.

   키보드를 아는 법(chat.js 와 같다): '입력 중이 아닐 때 본 가장 큰 보이는 높이'를 기준으로 삼고, 보이는 칸이 그보다
   KBD_FIT_MIN 넘게 줄었으면 키보드다. 아이폰 홈 화면 앱은 키보드가 오르면 innerHeight 도 같이 줄어(chat.js 2026-11-20 기록)
   `innerHeight − 보이는 칸` 으로는 0 이 나온다 — 그래서 innerHeight 를 쓰지 않는다.

   🔴 맞추는 것은 **커뮤니티 전체 화면**(`#app.on-sc-full` — app.js showScreen 이 붙인다)일 때뿐이다. 다른 화면·시트는 건드리지 않는다.
   🔴 `#app` 에 transform 을 걸지 않는다 — 아래 탭·시트·토스트(전부 fixed)가 `#app` 안에 있어 transform 이면 그 기준이 바뀐다
      (interactions.js ① 머리말). 위치는 `top`(position: relative 의 자리 옮김)으로 준다 — fixed 자식의 기준은 그대로다.
   ⚠️ 닫을 때(키보드가 내려감 · 화면이 바뀜) 반드시 되돌린다 — 남기면 다음 화면이 짧게 잘린다.
   🔴 CSS 짝도 있다 — kbd-open 이면 아래 고정 줄의 홈 막대 여백을 뺀다(social.css `#app.kbd-open .sc-page-foot` · 대장님 `.chat-sheet.kbd-open .chat-form` 과 같은 꾀).
      빼먹으면 댓글 칸과 키보드 사이에 빈 띠가 남는다(2026-12-22 R1 검토 — 관문 verify/social-pages-gate.mjs ④ · verify-social.js [11] 이 CDP 안전 영역 흉내로 잰다).
   ⚠️ 실기기(아이폰 홈 화면 앱 · 안드로이드 크롬)에서 아직 눌러 보지 않았다 — 검사는 가짜 visualViewport 로 셈만 본다(verify-social.js [11]).
      실기기에서 볼 것: ① 댓글 칸을 누르면 댓글 줄이 키보드 바로 위에 선다 ② 키보드 위에 빈 띠(홈 막대 자리)가 없다 ③ 머리줄이 위로 잘리지 않는다
      ④ 키보드를 내리거나 화면을 떠나면 #app 높이가 되돌아온다.
   ============================================================ */

const KBD_FIT_MIN = 80;   // 이보다 적게 줄면 키보드가 아니다(주소창이 접히는 정도) — chat.js CHAT_KBD_MIN 과 같은 값(관문 verify/social-pages-gate.mjs ④ 가 대조한다 — 한쪽만 고치면 빨개진다)
let kbdFitBase = 0;

function kbdFitTyping() {
  const a = document.activeElement;
  return !!(a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName));
}
/* 키보드가 없을 때의 보이는 높이를 적어 둔다 — 입력 중이 아니면 새로 재고(화면을 돌리면 작아질 수 있다), 입력 중이면 큰 쪽만 */
function kbdFitNoteBase() {
  const vv = window.visualViewport;
  if (!vv) return;
  const h = Math.round(vv.height);
  kbdFitBase = kbdFitTyping() ? Math.max(kbdFitBase, h) : h;
}
function kbdFitApp() {
  const vv = window.visualViewport;
  if (!vv) return;
  kbdFitNoteBase();
  const app = document.getElementById('app');
  if (!app || !app.classList.contains('on-sc-full')) { kbdFitUndo(); return; }
  const h = Math.round(vv.height);
  const shrunk = Math.max(kbdFitBase, h) - h;
  if (shrunk > KBD_FIT_MIN && kbdFitTyping()) {
    app.classList.add('kbd-open');
    app.style.height = h + 'px';                              // 보이는 칸만큼 — 아래 고정 줄이 키보드 바로 위에 선다
    app.style.minHeight = '0px';                              /* 🔴 .app 의 min-height: 100dvh 가 높이를 도로 늘린다(style.css) — 그동안만 푼다 */
    app.style.top = Math.round(vv.offsetTop || 0) + 'px';     // 브라우저가 화면을 밀었으면 그만큼 따라 내려 머리줄이 안 잘리게
  } else {
    kbdFitUndo();
  }
}
function kbdFitUndo() {
  const app = document.getElementById('app');
  if (!app || !app.classList.contains('kbd-open')) return;
  app.classList.remove('kbd-open');
  app.style.height = '';
  app.style.minHeight = '';
  app.style.top = '';
}

if (typeof window !== 'undefined' && typeof document !== 'undefined' && !window.__kbdFitBound) {
  window.__kbdFitBound = true;
  /* 보이는 칸이 바뀔 때마다(키보드 오르내림 · 사파리가 화면을 미는 것 모두) — chat.js 와 같은 신호 */
  if (window.visualViewport) ['resize', 'scroll'].forEach((ev) => window.visualViewport.addEventListener(ev, kbdFitApp));
  /* 입력 칸을 누른 순간 — 키보드는 조금 늦게 올라온다(chat.js 처럼 한 번 더) · 뗄 때는 내려간 뒤에 */
  document.addEventListener('focusin', (e) => {
    if (!e.target || !/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
    kbdFitApp();
    setTimeout(kbdFitApp, 300);
  });
  document.addEventListener('focusout', () => setTimeout(kbdFitApp, 120));
  /* 화면이 바뀌면(커뮤니티 전체 화면을 떠나면) 바로 되돌린다 — 키보드가 내려가는 신호를 기다리지 않는다 */
  const app = document.getElementById('app');
  if (app && typeof MutationObserver !== 'undefined') {
    new MutationObserver(() => { if (!app.classList.contains('on-sc-full')) kbdFitUndo(); })
      .observe(app, { attributes: true, attributeFilter: ['class'] });
  }
}

if (typeof module !== 'undefined' && module.exports) module.exports = { KBD_FIT_MIN };
