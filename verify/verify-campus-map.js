/* 학생지도 — 홈 그림 칸 「학교 주변」 → 지도 화면 → 가게 시트를 진짜 브라우저로 누른다 (2026-11-29 · 계획서 docs/designs/student-map-plan.md)
   화면 모양은 11-29 개발자 지시 "우리학교 주변 누르면 지도가 딱 뜨고 … 처음부터 보이게 하지 말고" 그대로.
   무엇을 재나
     ① 홈 — 그림 칸 줄에 「학교 주변」 칸 하나(옛 홈 구역 없음) · 가게 파일이 없으면(404) 칸이 없다
     ② 지도 화면 — 누르면 화면 가득 · 위에 뒤로 + 갈래 칩 · 지도(열쇠가 있으면 map.html) · 아래 판은 낮게 시작해 손가락으로 끌어 올린다(11-30 · 「목록 보기」 단추 없음)
        · 지도 핀·묶음을 누르면 그 자리 가게만 아래 판에 · 「전체 보기」로 되돌린다
     ③ 성인 잠금(결정 3) — 출생 연도가 없거나 미성년이면 술집 칩이 잠겨 눌러도 목록이 안 바뀐다
     ④ 가게 시트 — 절 차례: 리뷰에서 모은 특징(근거 수 · 발췌 · 원글 링크) → 기본 정보(네이버 지도 링크) · 재학생 의견 절은 의견 기능 전엔 없다 · 요약 한 줄 없음(12-07)
        🔴 「학생 리뷰」·「후기」라고 부르지 않는다(결정 1) · 내리면 지도 화면이 그대로 · 뒤로를 누르면 홈
     ⑤ 지도 열쇠가 비면 지도 칸이 비고 목록이 펼쳐진 채 · 페이지 오류 없음
     ⑥ 스위치(map-config.js enabled:false · 승인 전)면 칸도 없고 파일도 안 받는다
   데이터는 가짜 응답(page.route) — 파일 이름은 앱 규칙(match-engine mapFileFor)으로 만든다.
   🔴 PORT= 를 반드시 준다(CLAUDE.md 매 세션 2). 실행: python3 -m http.server <포트> 뒤  PORT=<포트> node verify/verify-campus-map.js */
const { chromium } = require('playwright-core');
const { assertOwnServer, dismissNotify } = require('./onboard-helper');
const ME = require('../match-engine.js');
const MP = require('../map-places.js');
const EXE = process.env.CHROME_PATH || '/opt/pw-browsers/chromium-1194/chrome-linux/chrome';
const PORT = process.env.PORT || 8123;

let fail = 0;
const eq = (label, got, want) => {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) { fail++; console.log(`  ✕ ${label}\n      받은 값: ${JSON.stringify(got)}\n      기대 값: ${JSON.stringify(want)}`); }
  else console.log(`  ✓ ${label}`);
};

const S = '홍익대학교';
const base = {
  school: S, campus: '', track: 'humanities', major: '', year: 2, status: '재학', gpa: 3.5, bracket: 5, flags: [], nationality: 'korean',
  onboarded: true, common: { studentId: '', birth: '', phone: '', email: '', bank: '', account: '' },
};
const MY_FILE = ME.mapFileFor(S);
const tag = (id, t, n, note) => ({ id, t, n, ...(note ? { note: true } : {}), q: [{ text: `${t} 근거 문장`, url: `https://blog.example/${id}`, src: '블로그' }] });
const place = (i, cat) => ({
  id: `p-${cat}-${i}`, name: `${{ cafe: '시험카페', food: '시험식당' }[cat] || '시험포차'}${i}`, category: cat === 'food' ? ['한식>국밥', '중식>짬뽕', '일식>초밥,롤', '양식>이탈리아음식'][i % 4] : cat === 'cafe' && i % 3 === 0 ? '카페,디저트>베이커리' : cat === 'bar' ? '술집>요리주점' : '카페,디저트>카페', desc: cat === 'bar' && i === 0 ? '단체석 · 개별룸 완비' : '', address: `서울 마포구 서교동 ${i}`, tel: `02-000-000${i}`,
  lat: 37.551 + i * 0.0004, lng: 126.923, dist: 100 + i * 80, zone: i % 2 ? 'st:홍대입구역' : 'gate',
  reviews: { blog: 100 - i, cafe: 5, latest: '2026-10-01' },
  tags: [tag('late', '늦게까지 영업', 5), tag('outlet', '콘센트 있음', 3), tag('wait', '웨이팅 있을 때가 있음', 2, true)],
  summary: '늦게까지 열고 콘센트 자리가 있다는 글이 많아요', score: { total: 90 - i, parts: {} },
});
const FIXTURE = {
  v: 1, school: S, updatedAt: '2026-11-29', gate: { name: S, lat: 37.5509, lng: 126.9255 },
  zones: [{ id: 'gate', name: '정문 앞' }, { id: 'st:홍대입구역', name: '홍대입구역' }],
  cats: { cafe: MP.rankCategory(Array.from({ length: 14 }, (_, i) => place(i, 'cafe'))), bar: MP.rankCategory(Array.from({ length: 3 }, (_, i) => place(i, 'bar'))), food: MP.rankCategory(Array.from({ length: 4 }, (_, i) => place(i, 'food'))) },
};

async function fresh(browser, profile, mode) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, serviceWorkers: 'block' });
  await ctx.addInitScript((p) => {
    if (!localStorage.getItem('handaejang.v1')) localStorage.setItem('handaejang.v1', JSON.stringify({ profile: p, applications: [], docs: {}, notify: {} }));
  }, profile);
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  /* 스위치(map-config.js enabled)는 승인 전까지 false — 화면 규칙은 켠 상태로 잰다 · mode 'off' 는 진짜 파일 그대로(꺼짐) */
  if (mode !== 'off') await page.route('**/map-config.js*', (route) => route.fulfill({ status: 200, contentType: 'application/javascript', body: `const MAP_CONFIG = { enabled: true, naverClientId: '${mode === 'key' ? 'TEST' : ''}' };` }));
  /* 열쇠가 있는 판 — 진짜 네이버 대신 받은 핀 수만 적는 지도 페이지(앱과 지도 사이 말 주고받기를 잰다) */
  if (mode === 'key') await page.route('**/map.html*', (route) => route.fulfill({ status: 200, contentType: 'text/html',
    body: '<!doctype html><body><script>addEventListener("message",function(e){if(e.origin!==location.origin)return;var d=e.data||{};if(d.type==="places"){document.body.dataset.pins=String(d.places.filter(function(p){return p.top}).length);document.body.dataset.focus=String((d.focus||[]).length);document.body.dataset.zoom=d.zoomTo?(d.focus||[]).join(","):"";}});parent.postMessage({type:"ready"},location.origin);<\/script></body>' }));
  await page.route(`**/${MY_FILE}*`, (route) => (mode === '404'
    ? route.fulfill({ status: 404, body: 'no' })
    : route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(FIXTURE) })));
  await page.goto(`http://localhost:${PORT}/`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(1200);
  await dismissNotify(page);
  return { page, errors, ctx };
}
const sheetText = (page) => page.$eval('#detail-sheet', (e) => e.innerText);

(async () => {
  await assertOwnServer(PORT);
  const browser = await chromium.launch({ executablePath: EXE });

  const tileGos = (page) => page.$$eval('#hero-tiles [data-hero-go]', (els) => els.map((e) => e.getAttribute('data-hero-go')));
  const openMap = async (page) => { await page.click('#hero-tiles [data-hero-go="map"]'); await page.waitForTimeout(500); };
  const panelCards = (page) => page.$$eval('#map-view .map-panel [data-map-place]', (els) => els.map((e) => ({ rank: (e.querySelector('.badge-map-rank') || {}).textContent || '', name: e.querySelector('.sch-name').textContent })));

  console.log('■ 성인 프로필 · 지도 열쇠 있음 — 홈 칸 → 지도 화면 → 가게 시트');
  {
    const { page, errors, ctx } = await fresh(browser, { ...base, birthYear: 2003 }, 'key');
    const gos = await tileGos(page);
    eq('① 홈 — 그림 칸에 「학교 주변」 하나 · 옛 홈 구역(#home-map)은 없다', [gos.includes('map'), await page.$('#home-map') === null], [true, true]);
    await openMap(page);
    const v = await page.evaluate(() => { const m = document.getElementById('map-view'); const r = m.getBoundingClientRect(); return { shown: !m.hidden, full: Math.round(r.height) >= innerHeight - 1, chips: [...m.querySelectorAll('.map-chip')].map((c) => c.textContent + (c.classList.contains('active') ? '*' : '')), frame: !!m.querySelector('#map-frame'), back: !!m.querySelector('[data-map-close]') }; });
    eq('② 누르면 지도 화면이 가득 — 뒤로 · 갈래 칩 카페·맛집·술집(카페 켜짐 · 과팅 장소 없음) · 지도', v, { shown: true, full: true, chips: ['카페*', '맛집', '술집'], frame: true, back: true });
    await page.waitForTimeout(600);
    eq('  지도에 상위 10곳을 번호 핀으로 보낸다', await page.$eval('#map-frame', (f) => f.contentDocument.body.dataset.pins), '10');
    let cards = await panelCards(page);
    const snap = () => page.$eval('#map-view .map-panel', (p) => p.dataset.snap);
    const headTxt = () => page.$eval('#map-view .map-panel-head', (h) => h.innerText.replace(/\s+/g, ' ').trim());
    /* 손가락 끌기 — TouchEvent 로(CLAUDE.md 「시트는 전부 아래로 쓸어 닫는다 · 회귀는 TouchEvent 로」) · ms 가 짧으면 빠른 튕김 */
    const drag = (dy, ms) => page.evaluate(async ({ dy, ms }) => {
      const el = document.querySelector('#map-view .map-panel .card-list');
      const r = el.getBoundingClientRect(), x = r.left + 30, y0 = Math.min(r.top + 20, innerHeight - 40);
      const fire = (type, yy) => { const t = new Touch({ identifier: 1, target: el, clientX: x, clientY: yy }); el.dispatchEvent(new TouchEvent(type, { touches: type === 'touchend' ? [] : [t], changedTouches: [t], bubbles: true, cancelable: true })); };
      fire('touchstart', y0);
      for (let i = 1; i <= 8; i++) { await new Promise((res) => setTimeout(res, ms / 8)); fire('touchmove', y0 + dy * i / 8); }
      fire('touchend', y0 + dy);
      await new Promise((res) => setTimeout(res, 350));
    }, { dy, ms });
    eq('  아래 판은 낮게 시작 · 「목록 보기·지도 크게」 단추 없음 · 머리는 갈래 이름만 「카페」(12-05 지시 — 「상위 10곳」 말고) · 카드는 14곳 다 그려 둔다(끌어 올리면 바로 보이게)',
      [await snap(), await headTxt(), cards.length, cards[0]], ['peek', '카페', 14, { rank: '1위', name: '시험카페0' }]);
    eq('  하위 칩은 낮게 둬도 보인다(판 맨 위)', await page.$$eval('#map-view .map-panel .map-sub', (els) => els.map((e) => e.textContent)), ['전체', '유명디저트']);
    await drag(-250, 800);
    eq('  목록을 천천히 위로 밀면 판이 따라 올라와 가까운 단계(중간)에 선다', await snap(), 'half');
    await drag(-250, 100);
    eq('  빠르게 위로 튕기면 다음 단계(높게)', await snap(), 'full');
    await drag(220, 800);
    eq('  높게에서 목록 맨 위일 때 아래로 당기면 판이 내려온다(중간)', await snap(), 'half');
    await page.mouse.move(195, 760); await page.mouse.wheel(0, 120); await page.waitForTimeout(400);
    eq('  마우스 휠로도 한 단계씩(아래로 굴리면 올라옴)', await snap(), 'full');
    await page.click('#map-view [data-map-grip]'); await page.waitForTimeout(350);
    eq('  손잡이를 누르면 한 단계씩 — 높게에서 누르면 맨 아래로', await snap(), 'peek');
    /* 지도에서 핀·묶음을 누른 것처럼 — 지도 페이지 안에서 부모에게 말을 보낸다 */
    const frame = page.frames().find((f) => /map\.html/.test(f.url()));
    await frame.evaluate(() => parent.postMessage({ type: 'pick', ids: ['p-cafe-0', 'p-cafe-2', 'p-cafe-zzz'] }, location.origin));
    await page.waitForTimeout(400);
    cards = await panelCards(page);
    eq('③ 핀·묶음을 누르면 그 자리 가게만 아래 판에(모르는 id 는 버림) · 순위는 원래 순위 · 판이 중간까지 올라옴 · 지도엔 고른 핀 표시 · 가게 시트는 바로 안 열림',
      [await headTxt(), cards.map((x) => x.rank + ' ' + x.name), await snap(), await page.$eval('#map-frame', (f) => f.contentDocument.body.dataset.focus), await page.$eval('#detail-sheet', (e) => e.classList.contains('show'))],
      ['이 위치 2곳 전체 보기', ['1위 시험카페0', '3위 시험카페2'], 'half', '2', false]);
    await page.click('#map-view [data-map-unpick]'); await page.waitForTimeout(300);
    cards = await panelCards(page);
    eq('  「전체 보기」를 누르면 다시 카페 목록', [await headTxt(), cards.length], ['카페', 14]);
    const subs = () => page.$$eval('#map-view .map-panel .map-sub', (els) => els.map((e) => e.textContent + (e.classList.contains('active') ? '*' : '')));
    eq('  하위 칩 — 가게가 있는 칩만(이 표본의 카페는 베이커리 업종만 근거가 있다) · 처음엔 전체', await subs(), ['전체*', '유명디저트']);
    const look = async () => page.$eval('#map-view', (m) => {
      const st = (el) => { const c = getComputedStyle(el); return { border: c.borderTopWidth, bg: c.backgroundColor, color: c.color, weight: c.fontWeight }; };
      return { sub: st(m.querySelector('.map-sub:not(.active)')), subOn: st(m.querySelector('.map-sub.active')), cat: st(m.querySelector('.map-chip')) };
    });
    let lk = await look();
    eq('  하위 칩 모양(11-30 다른 앱 조사 반영) — 목록 판 안의 작은 테두리 칩 · 고른 칩은 남색 테두리·글자·굵게 · 위 갈래 칩은 그림 + 이름',
      [lk.sub.border, lk.subOn.color, lk.subOn.weight, lk.sub.weight !== lk.subOn.weight, await page.$$eval('#map-view .map-view-top .map-sub', (e) => e.length), await page.$$eval('#map-view .map-chip svg', (e) => e.length)],
      ['1px', 'rgb(39, 80, 143)', '800', true, 0, 3]);
    await page.click('#map-view [data-map-sub="dessert"]');
    await page.waitForTimeout(400);
    lk = await look();
    eq('  누른 칩이 남색이 된다(유명디저트)', [await page.$eval('#map-view .map-sub.active', (e) => e.textContent), lk.subOn.color], ['유명디저트', 'rgb(39, 80, 143)']);
    const dc = await panelCards(page);
    eq('  유명디저트를 누르면 그 가게만 · 그 안에서 다시 1위부터 · 머리 「카페 · 유명디저트」 · 지도 핀도 5',
      [dc.map((x) => x.name), dc.map((x) => x.rank), await page.$eval('#map-view .map-panel-title', (h) => h.textContent), await page.$eval('#map-frame', (f) => f.contentDocument.body.dataset.pins)],
      [['시험카페0', '시험카페3', '시험카페6', '시험카페9', '시험카페12'], ['1위', '2위', '3위', '4위', '5위'], '카페 · 유명디저트', '5']);
    await page.click('#map-view [data-map-sub=""]');
    await page.waitForTimeout(300);
    eq('  전체를 누르면 다시 14곳', (await panelCards(page)).length, 14);
    eq('  구역은 칩 줄이 아니라 「구역 전체 ▾」 하나 · 하위 칩 줄 안 오른쪽', [await page.$$eval('#map-view [data-map-zone]', (e) => e.length), await page.$eval('#map-view .map-subs .map-zone-pick > span', (e) => e.textContent.trim())], [0, '구역 전체']);
    await page.selectOption('#map-view [data-map-zone-select]', 'st:홍대입구역');
    await page.waitForTimeout(300);
    eq('  구역 칩 — 그 구역 가게만 · 지도도 그 구역만', [(await panelCards(page)).length, await page.$eval('#map-frame', (f) => f.contentDocument.body.dataset.pins)], [7, '5']);
    /* 12-05 신고 「옆으로 넘기면 그 카테고리 표 전체가 움직인다」 — 칩 줄은 가로로만 · 판 안 목록은 판보다 넓지 않다 */
    const axis = await page.$eval('#map-view', (m) => {
      const subs = m.querySelector('.map-subs'), cs = getComputedStyle(subs), body = m.querySelector('.map-panel-body'), br = body.getBoundingClientRect();
      return { oy: cs.overflowY, ta: cs.touchAction, ob: cs.overscrollBehaviorX, wide: [...body.querySelectorAll('*')].filter((e) => !e.closest('.map-subs') && (e.getBoundingClientRect().right > br.right + 1 || e.getBoundingClientRect().left < br.left - 1)).length   /* 칩 줄 안은 원래 옆으로 굴러가는 칸이라 뺀다 */, sw: body.scrollWidth - body.clientWidth };
    });
    eq('  🔴 칩 줄은 가로로만 움직인다(세로 숨김 · 손짓이 판으로 안 넘어감) · 판 안에 판보다 넓은 것이 없다(12-05)', axis, { oy: 'hidden', ta: 'pan-x', ob: 'contain', wide: 0, sw: 0 });
    await page.click('#map-view .map-panel [data-map-place]');
    await page.waitForTimeout(500);
    eq('  카드를 누르면 지도가 그 가게로 확대한다(12-05 지시) — 지도에 그 한 곳 + 확대 신호', await page.$eval('#map-frame', (f) => f.contentDocument.body.dataset.zoom), await page.$eval('#map-view .map-panel [data-map-place]', (e) => e.getAttribute('data-map-place')));
    const t = await sheetText(page);
    const order = ['에서 모은 특징', '기본 정보'].map((h) => t.indexOf(h));
    eq('④ 가게 시트 — 재학생 의견 절이 없다(의견 기능 전엔 빈 절을 그리지 않는다 · 12-07) · 절 차례 리뷰에서 모은 특징 → 기본 정보', [/재학생 의견/.test(t), order.every((x, i) => x >= 0 && (i === 0 || x > order[i - 1]))], [false, true]);
    eq('  특징마다 근거 글 수 · 알아 둘 것 · 요약 한 줄은 그리지 않는다(12-07 — 같은 꼬리표가 목록에 있다)', [/리뷰 글 104건에서 모은 특징/.test(t), /글 5건/.test(t), /알아 둘 것/.test(t), /콘센트 자리가 있다는 글이 많아요/.test(t), await page.$('#detail-sheet .map-summary') === null], [true, true, true, false, true]);   // 표본 summary 가 이 글자다 — 옛 코드에선 true(빨강)
    eq('  🔴 「학생 리뷰」·「후기」라고 부르지 않는다', /학생 ?리뷰|후기/.test(t), false);
    const links = await page.$$eval('#detail-sheet a', (as) => as.map((a) => [a.getAttribute('href'), a.getAttribute('target')]));
    eq('  원글 링크·네이버 지도 링크는 새 탭', [links.some(([h, tg]) => h === 'https://blog.example/late' && tg === '_blank'), links.some(([h, tg]) => /^https:\/\/map\.naver\.com\/p\/search\//.test(h) && tg === '_blank')], [true, true]);
    await page.evaluate(() => dismissSheet());
    await page.waitForTimeout(700);
    eq('  내리면 지도 화면이 그대로(같은 구역)', [await page.$eval('#map-view', (m) => m.hidden), (await panelCards(page)).length], [false, 7]);
    await page.click('#map-view [data-map-close]');
    await page.waitForTimeout(300);
    eq('  뒤로를 누르면 홈 · 페이지 오류 없음', [await page.$eval('#map-view', (m) => m.hidden), !(await page.$eval('#screen-home', (s) => s.hidden)), errors], [true, true, []]);
    await ctx.close();
  }

  console.log('■ 지도 열쇠 없음 — 지도 칸이 비고 목록이 펼쳐진 채');
  {
    const { page, errors, ctx } = await fresh(browser, { ...base, birthYear: 2003 });
    await openMap(page);
    eq('⑤ 지도 칸 없음 · 판은 중간 높이로 · 목록 14곳 · 오류 없음', [await page.$('#map-frame') === null, await page.$eval('#map-view .map-panel', (p) => p.dataset.snap), (await panelCards(page)).length, errors], [true, 'half', 14, []]);
    await ctx.close();
  }

  console.log('■ 미성년·출생 연도 없음 — 술집 잠금');
  for (const [label, prof] of [['미성년', { ...base, birthYear: 2010 }], ['출생 연도 없음', { ...base }]]) {
    const { page, errors, ctx } = await fresh(browser, prof);
    await openMap(page);
    const lock = await page.$eval('#map-view [data-map-cat="bar"]', (b) => b.classList.contains('is-locked'));
    await page.click('#map-view [data-map-cat="bar"]');
    await page.waitForTimeout(400);
    const head = await page.$eval('#map-view .map-panel-title', (h) => h.textContent);
    await page.click('#map-view [data-map-cat="food"]');
    await page.waitForTimeout(400);
    const food = await page.$eval('#map-view .map-panel-title', (h) => h.textContent);
    const foodSubs = await page.$$eval('#map-view .map-sub', (els) => els.map((e) => e.textContent));
    eq(`③ ${label}: 술집 칩이 잠겨 눌러도 카페 목록 그대로 · 맛집은 열리고 하위 칩 한식·중식·일식·양식 · 오류 없음`, [lock, head, food, foodSubs, errors], [true, '카페', '맛집', ['전체', '한식', '중식', '일식', '양식'], []]);
    await ctx.close();
  }

  console.log('■ 가게 파일이 없는 학교(404)');
  {
    const { page, errors, ctx } = await fresh(browser, { ...base, birthYear: 2003 }, '404');
    eq('① 「학교 주변」 칸이 없다 · 오류 없음', [(await tileGos(page)).includes('map'), errors], [false, []]);
    await ctx.close();
  }

  console.log('■ 스위치가 꺼져 있으면(승인 전 · map-config.js enabled:false) — 파일이 있어도 칸이 없고 받지도 않는다');
  {
    let asked = 0;
    const ctx0 = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
    await ctx0.addInitScript((p) => { localStorage.setItem('handaejang.v1', JSON.stringify({ profile: p, applications: [], docs: {}, notify: {} })); }, { ...base, birthYear: 2003 });
    const page = await ctx0.newPage();
    await page.route('**/map-config.js*', (route) => route.fulfill({ status: 200, contentType: 'application/javascript', body: "const MAP_CONFIG = { enabled: false, naverClientId: '' };" }));
    await page.route(`**/${MY_FILE}*`, (route) => { asked += 1; route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(FIXTURE) }); });
    await page.goto(`http://localhost:${PORT}/`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(1200);
    eq('⑥ 꺼짐: 「학교 주변」 칸 없음 · 가게 파일을 받지 않는다', [(await tileGos(page)).includes('map'), asked], [false, 0]);
    await ctx0.close();
  }

  await browser.close();
  console.log(fail ? `\n✕ 실패 ${fail}건` : '\n✅ 학생지도 화면 통과');
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
