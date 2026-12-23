/* 커뮤니티 안쪽 화면 장치 — 글·방 같은 것은 시트가 아니라 #app 안 새 화면 (2026-12-22 · 커뮤니티 재설계 R1 · docs/designs/community-research/synthesis.md S4·S5)
   test-collector 「커뮤니티」 절이 부르고(socialPagesGate(eq)), 따로도 돈다: node verify/social-pages-gate.mjs [저장소 폴더 — 되돌린 사본으로 red-green 할 때]
   브라우저에서 실제로 여닫는 것은 verify/verify-social-board.js [4] · verify-social-team.js [5] · verify-social.js [11] 이 본다(2026-12-23 분야별로 나눔 · 공용 준비 verify/social-harness.js).
   여기는 **글자로 보는 짝**이다 — 빠지면 모든 화면 전환이 멈추거나
   조용히 옛길로 돌아가는 것들:
     ① 이름 목록은 app-sheet.js SC_PAGES 한 곳 — index.html 에 그 이름 그대로 틀 아홉(🔴 하나라도 빠지면 showScreen 이 그 화면을 숨기다 넘어진다)
     ② 오른쪽으로 쓸기 표가 아홉 모두 함수(온 곳으로 · scNavBack)를 갖고, 쓸기 끝에서 그 함수를 부른다
     ③ showScreen 이 같은 목록을 쓴다 — 화면 목록 · 안쪽 화면 · 아래 탭 숨김(다섯) · #app 표식 · 아래 탭 표시 「커뮤니티」
     ④ 마스코트는 화면 표식(CSS)으로 숨는다(대장님 chat.js 는 그대로) · 키보드 맞춤 파일이 실리고 서비스워커가 담는다 · 키보드 문턱 두 벌(chat.js ↔ keyboard-fit.js)이 같다 ·
        키보드가 오르면 아래 고정 줄의 홈 막대 여백을 뺀다 · 당겨서 새로고침은 글·방·쓰기에서 멈춘다 · 돌아가기는 scNavBack 하나(안드로이드 뒤로 단추 history 는 붙이지 않는다 — D7) */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PAGES = ['cpost', 'cteam', 'cgate', 'croom', 'crooms', 'cmine', 'cref', 'cwallet', 'cwrite'];
const FULL = ['cpost', 'cteam', 'cgate', 'croom', 'cwrite'];
const plain = (x) => JSON.parse(JSON.stringify(x));   // 다른 실행 환경(vm)에서 온 값을 이쪽 값으로

export async function socialPagesGate(eq, root = path.join(HERE, '..')) {
  const rd = (f) => fs.readFileSync(path.join(root, f), 'utf8').replace(/\r\n/g, '\n');
  const { appSource } = createRequire(import.meta.url)('./app-source.cjs');
  const sheetSrc = rd('app-sheet.js'), html = rd('index.html'), css = rd('social.css'), sw = rd('sw.js'), core = rd('social.js');
  const app = appSource(root);

  /* ① 목록 — app-sheet.js 를 빈 환경에 실어 그 값을 그대로 읽는다(글자 맞추기가 아니라) */
  const c = {};
  vm.createContext(c);
  let got = null, threw = '';
  try {
    vm.runInContext(sheetSrc + '\n;globalThis.__pages = { SC_PAGES, SC_PAGES_FULL, SWIPE_BACK_TO };', c, { filename: 'app-sheet.js' });
    got = c.__pages;
  } catch (e) { threw = e.message; }
  eq('⑤-1 안쪽 화면 이름은 app-sheet.js SC_PAGES 한 곳 — 아홉(글·모집 글·과팅 글·대화방 · 대화 목록·내 활동·공고 모아 보기·지갑 전체 · 쓰기) · 아래 탭을 숨기는 것은 다섯',
    got ? [plain(got.SC_PAGES), plain(got.SC_PAGES_FULL)] : threw, [PAGES, FULL]);
  if (!got) return;
  const sec = (n) => (html.match(new RegExp(`<section id="screen-${n}" class="screen" hidden data-sc-page aria-labelledby="${n}-h">[\\s\\S]*?</section>`)) || [''])[0];
  eq('  🔴 index.html 에 아홉 화면의 틀이 다 있다 — 숨은 채 · ‹(온 곳으로) · 제목(열면 초점을 받는다) · 몸 · 아래 고정 줄 자리(빠지면 showScreen 이 넘어진다)',
    plain(got.SC_PAGES).filter((n) => {
      const s = sec(n);
      return !(s && s.includes('data-sc="nav-back"') && s.includes(`<h2 id="${n}-h" tabindex="-1">`) && s.includes(`id="${n}-sub"`) && s.includes(`id="${n}-body"`) && s.includes(`id="${n}-foot"`));
    }), []);

  /* ② 쓸기 표 — 아홉 모두 함수 · 부르면 scNavBack(social.js 가 없으면 커뮤니티로 물러난다) */
  const calls = [];
  c.scNavBack = () => calls.push('back');
  c.showScreen = (n, o) => calls.push(['show', n, !!(o && o.back)]);
  const fns = plain(got.SC_PAGES).filter((n) => typeof got.SWIPE_BACK_TO[n] === 'function');
  const call = (n) => { if (typeof got.SWIPE_BACK_TO[n] === 'function') got.SWIPE_BACK_TO[n](); };   // 함수가 아니면 부르지 않는다 — 관문은 넘어지지 않고 빨개진다
  call('cpost');
  delete c.scNavBack;
  call('cwallet');
  eq('  오른쪽으로 쓸기 표 — 아홉 모두 함수(이름이 아니라 온 곳으로) · 부르면 scNavBack · social.js 가 없으면 커뮤니티로 · MY 안쪽 화면은 이름 그대로',
    [fns.length, plain(calls), got.SWIPE_BACK_TO.trash], [9, ['back', ['show', 'community', true]], 'settings']);
  eq('  쓸기 끝에서 값이 함수면 그것을 부른다(이름이면 그 화면으로)', /if \(typeof to === 'function'\) to\(\);\s*else showScreen\(to, \{ back: true \}\);/.test(sheetSrc), true);

  /* ③ showScreen 이 같은 목록을 쓴다 */
  const fn = app.slice(app.indexOf('function showScreen('), app.indexOf('\nfunction resumeMark('));
  eq('  showScreen 이 같은 목록을 쓴다 — 화면 목록 · 안쪽 화면(오른쪽에서 들어옴 · 가로 손짓) · 아래 탭은 다섯에서만 숨김 · #app 표식 · 아래 탭 표시는 「커뮤니티」',
    [/'my', \.\.\.SC_PAGES, 'myinfo'/.test(fn), /const SUB = \[\.\.\.SC_PAGES, /.test(fn),
      /\$\('#bottom-nav'\)\.hidden = name === 'onboarding' \|\| name === 'formfill' \|\| SC_PAGES_FULL\.includes\(name\);/.test(fn),
      /\$\('#app'\)\.classList\.toggle\('on-sc-full', SC_PAGES_FULL\.includes\(name\)\);/.test(fn), /SC_PAGES\.includes\(name\) \? 'community'/.test(fn)],
    [true, true, true, true, true]);

  /* ④ 나머지 짝 */
  eq('  마스코트는 화면 표식(#app.on-sc-full)으로 숨는다(대장님 chat.js 는 고치지 않는다 · 2026-08-29 지시) · 그 화면에선 아래 여백(탭+마스코트 몫)을 두지 않는다',
    [/#app\.on-sc-full \.chat-fab, #app\.on-sc-full \.chat-hint \{ display: none !important; \}/.test(css), /#app\.on-sc-full \{ padding-bottom: 0; \}/.test(css)], [true, true]);
  const at = (s) => html.indexOf(`<script src="${s}"`);
  eq('  키보드 맞춤(keyboard-fit.js) — app.js 뒤 · 커뮤니티 앞에 싣고 · 서비스워커가 담는다 · 머리말이 짝(chat.js chatNoteBase·chatFitKeyboard)을 가리킨다(합칠 때 둘을 같이 본다)',
    [at('app.js') > 0 && at('app.js') < at('keyboard-fit.js') && at('keyboard-fit.js') < at('social-config.js'), sw.includes("'keyboard-fit.js'"), /chatNoteBase·chatFitKeyboard/.test(rd('keyboard-fit.js'))],
    [true, true, true]);
  /* 키보드를 아는 법이 두 벌이다(대장님 chat.js 는 2026-08-29 지시로 그대로 — 코드 옮기기도 미룸). 머리말 낱말만 보면 한쪽의 문턱·규칙을 고쳐도
     조용히 갈라진다(R1 검토) — 두 파일의 **문턱 값**과 **기준 높이 규칙**('입력 중이 아닐 때 본 높이 · 입력 중이면 큰 쪽만')을 대조한다 */
  {
    const chatSrc = rd('chat.js'), kf = rd('keyboard-fit.js');
    const num = (src, name) => { const m = src.match(new RegExp(`\\bconst ${name} = (\\d+);`)); return m ? Number(m[1]) : null; };
    const kMin = num(kf, 'KBD_FIT_MIN'), cMin = num(chatSrc, 'CHAT_KBD_MIN');
    eq('  키보드 문턱 두 벌이 같다 — keyboard-fit.js KBD_FIT_MIN = chat.js CHAT_KBD_MIN · 기준 높이 규칙도 같다(입력 중이 아닐 때 본 높이 · 입력 중이면 큰 쪽만 — 한쪽만 고치면 빨개진다)',
      [kMin !== null && kMin === cMin ? 'same' : `${kMin} ≠ ${cMin}`,
        /if \(!typing\) chatVvBase = Math\.round\(vv\.height\);\s*else chatVvBase = Math\.max\(chatVvBase, Math\.round\(vv\.height\)\);/.test(chatSrc),
        /kbdFitBase = kbdFitTyping\(\) \? Math\.max\(kbdFitBase, h\) : h;/.test(kf)],
      ['same', true, true]);
  }
  eq('  🔴 키보드가 오르면 아래 고정 줄의 홈 막대 여백을 뺀다(#app.kbd-open .sc-page-foot — 대장님 .chat-sheet.kbd-open .chat-form 과 같은 짝 · 빼먹으면 댓글 칸과 키보드 사이에 빈 띠 · 검사기 화면은 안전 영역이 0 이라 글자로도 잰다)',
    /#app\.kbd-open \.sc-page-foot \{ padding-bottom: var\(--space-8\); \}/.test(css), true);
  eq('  당겨서 새로고침은 글·방·쓰기 화면에서 시작하지 않는다(당기면 장학 자료를 받고 아래 고정 줄이 같이 밀렸다 · synthesis S5-8)',
    /isBlocked: \(\) => \{[\s\S]{0,240}?if \(\$\('#app'\)\.classList\.contains\('on-sc-full'\)\) return true;/.test(app), true);
  eq('  돌아가기는 scNavBack 하나 — ‹ 와 「목록으로」(data-sc="nav-back")가 그것을 부른다 · 안드로이드 뒤로 단추(history)는 붙이지 않는다(D7)',
    [/else if \(k === 'nav-back'\) scNavBack\(\);/.test(core), /history\.pushState/.test(core + rd('social-community.js'))], [true, false]);
}

/* 따로 돌릴 때 — 되돌린 사본으로 red-green: node verify/social-pages-gate.mjs /tmp/사본 */
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  let fail = 0;
  const eq = (name, got, want) => {
    const ok = JSON.stringify(got) === JSON.stringify(want);
    if (!ok) fail++;
    console.log(`  ${ok ? '✓' : '✕'} ${name}${ok ? '' : `\n      나온 값: ${JSON.stringify(got).slice(0, 400)}`}`);
  };
  console.log('■ 커뮤니티 안쪽 화면 장치 (재설계 R1)');
  await socialPagesGate(eq, process.argv[2] ? path.resolve(process.argv[2]) : undefined);
  console.log(fail ? `\n✕ 실패 ${fail}건` : '\n✓ 전부 통과');
  process.exit(fail ? 1 : 0);
}
