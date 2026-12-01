/* 커뮤니티 눌러 보는 시안 — 안내 띠 · 상태 바꾸기 (앱 코드 **뒤에** 실린다)
   앱의 화면·규칙은 건드리지 않는다. 시안에서만 필요한 것 셋을 한다:
   ① 맨 위 안내 띠(이것은 시안 · 상태 바꾸기)  ② 휴대폰 본인확인처럼 바깥 창으로 나가는 단계를 '마친 것'으로 넘긴다
   ③ 본보기 서버가 "누가 받아 줬다" 같은 일을 만들면 화면을 다시 그린다 */
(function () {
  'use strict';
  var demo = window.__demo;
  if (!demo) return;

  /* 알림 동의 시트는 2.9초 뒤 떠서 화면을 가린다 — 시안에서는 띄우지 않는다 */
  window.notifyMaybeAskConsent = function () {};

  var bar = document.createElement('div');
  bar.id = 'demo-bar';
  bar.innerHTML = '<span class="demo-bar-text"><b>시안</b> 글·닉네임·숫자는 본보기예요</span>'
    + '<button type="button" id="demo-menu-btn" aria-haspopup="true" aria-expanded="false">상태 바꾸기</button>';
  var menu = document.createElement('div');
  menu.id = 'demo-menu';
  menu.hidden = true;
  menu.innerHTML = '<p class="demo-menu-title">어디서부터 눌러 볼까요</p>'
    + '<button type="button" data-demo="ready"><b>처음 상태로</b><small>학교 확인·성인 확인을 마친 학생 · 토큰 37개</small></button>'
    + '<button type="button" data-demo="unverified"><b>학교 확인 전부터</b><small>아무 메일 주소와 숫자 6자리를 넣으면 넘어가요</small></button>'
    + '<button type="button" data-demo="minor"><b>성인 확인 전부터</b><small>과팅 탭의 문턱과 프로필 만들기를 볼 수 있어요</small></button>'
    + '<p class="demo-menu-note">여기서 한 일은 이 화면 안에만 남고, 새로 고치면 처음으로 돌아가요. 실제 앱에서는 아직 꺼져 있어요.</p>';
  document.body.appendChild(bar);
  document.body.appendChild(menu);

  var btn = bar.querySelector('#demo-menu-btn');
  function setMenu(open) { menu.hidden = !open; btn.setAttribute('aria-expanded', open ? 'true' : 'false'); }
  btn.addEventListener('click', function (e) { e.stopPropagation(); setMenu(menu.hidden); });
  document.addEventListener('click', function (e) { if (!menu.hidden && !menu.contains(e.target)) setMenu(false); });

  function say(text) { try { if (typeof toast === 'function') toast(text); } catch (e) { /* 알림은 없어도 된다 */ } }
  function closeAnySheet() { try { if (typeof closeSheet === 'function') closeSheet(); } catch (e) { /* 열린 시트가 없었다 */ } }

  /* 본보기 서버의 상태를 통째로 바꾼 뒤 — 앱이 쥐고 있던 사본을 버리고 커뮤니티를 다시 연다 */
  function restart(mode) {
    demo.reset(mode);
    closeAnySheet();
    cmReset(); tmReset(); gtReset();
    cm.pick = 'hot'; tm.sub = 'posts'; gt.sub = 'posts';
    sc.me = null; sc.doc = null; sc.meLoaded = false; sc.wallet = null; sc.rooms = null;
    sc.verify = { mode: 'mail', sent: '', err: '' };
    sc.tab = mode === 'minor' ? 'gating' : 'board';
    showScreen('community');
    if (typeof appScrollTo === 'function') appScrollTo(0);
    say({ ready: '처음 상태로 돌렸어요', unverified: '학교 확인 전 상태예요 · 「학교 확인」을 눌러 보세요', minor: '성인 확인 전 상태예요 · 과팅 탭이에요' }[mode] || '');
  }
  menu.addEventListener('click', function (e) {
    var b = e.target.closest('[data-demo]');
    if (!b) return;
    setMenu(false);
    restart(b.dataset.demo);
  });

  /* 휴대폰 본인확인은 바깥(본인확인사) 창으로 나가는 단계다 — 시안에서는 마친 것으로 넘긴다 */
  window.addEventListener('click', function (e) {
    var go = e.target.closest && e.target.closest('[data-sc="idv-go"]');
    if (!go) return;
    e.preventDefault();
    e.stopPropagation();
    demo.setAdult();
    closeAnySheet();
    say('시안: 휴대폰 본인확인을 마친 것으로 했어요');
    gtReset();
    scLoadMe().then(function () { if (currentScreen === 'community') renderCommunity(); });
  }, true);

  /* 본보기 서버가 일을 만들었다(팀장이 받아 줬다 · 누가 지원했다) — 보고 있는 탭을 다시 그린다 */
  window.__demoChanged = function () {
    tm.posts = null; tm.offers = null; tm.counts = null; tm.countsAt = 0;
    gt.posts = null; sc.rooms = null;
    scLoadWallet();
    if (typeof currentScreen === 'undefined' || currentScreen !== 'community') return;
    var sheetOpen = document.querySelector('#detail-sheet:not([hidden])');
    if (sheetOpen && gt.post && sheetOpen.querySelector('[data-gt]') && !sheetOpen.querySelector('#gt-body-in')) gtOpenPost(gt.post.id);
    if (sc.tab !== 'board' && sc.tab !== 'wallet') scRenderTab();
  };

  /* 앱이 실제 대외활동 공고를 읽으면, 본보기 팀원 모집 글을 그 공고 두 건에 붙인다(카드 아랫줄 「팀원 모집 n」) */
  function attachToActivities() {
    if (typeof loadActivities !== 'function') return Promise.resolve();
    return Promise.resolve(loadActivities()).then(function () {
      var list = (typeof activitiesForMe === 'function' ? activitiesForMe() : []) || [];
      if (!list.length && typeof liveActivities !== 'undefined') list = liveActivities || [];
      demo.setActivities(list.slice(0, 2).map(function (n) {
        var t = String(n.title || '');
        return { id: n.id || n.url, title: t.length > 30 ? t.slice(0, 30) + '…' : t };
      }));
      tm.posts = null; tm.counts = null; tm.countsAt = 0;
    }).catch(function () { /* 활동 공고를 못 읽으면 모집 글은 공고 없이 보인다 */ });
  }

  /* 부팅 화면이 걷히면 커뮤니티부터 보여 준다 */
  var tries = 0;
  (function waitBoot() {
    var boot = document.getElementById('boot');
    var gone = !boot || boot.hidden || getComputedStyle(boot).display === 'none' || boot.classList.contains('gone');
    tries += 1;
    if (!gone && tries < 60) { setTimeout(waitBoot, 150); return; }
    attachToActivities().then(function () {
      if (typeof showScreen === 'function' && typeof signedIn === 'function' && signedIn() && state && state.profile) showScreen('community');
    });
  })();
})();
