/* 학생지도 — 홈 「우리 학교 주변」 · 갈래 시트 · 가게 시트를 진짜 브라우저로 누른다 (2026-11-29 · 계획서 docs/designs/student-map-plan.md)
   무엇을 재나
     ① 홈 줄 — 가게 파일이 있으면 갈래 칸(가게가 있는 갈래만) · 파일이 없으면(404) 구역째 숨는다
     ② 성인 잠금(결정 3) — 출생 연도가 없거나 미성년이면 술집 칸이 「성인 프로필에서 보여요」 · 눌러도 목록이 안 열린다
     ③ 갈래 시트 — 공고 카드 한 벌(.sch-card) · 상위 10곳만 「n위」 · 구역 칩으로 좁히기
     ④ 가게 시트 — 절 차례: 재학생 의견(비어 있으면 비었다고만) → 리뷰에서 모은 특징(근거 수 · 발췌 · 원글 링크) → 기본 정보(네이버 지도 링크)
        🔴 「학생 리뷰」·「후기」라고 부르지 않는다(결정 1) · 내리면 목록으로 돌아간다
     ⑤ 지도 열쇠(map-config.js)가 비면 지도 칸(iframe)이 없다 · 페이지 오류 없음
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
  id: `p-${cat}-${i}`, name: `${cat === 'cafe' ? '시험카페' : '시험포차'}${i}`, category: '카페,디저트>카페', address: `서울 마포구 서교동 ${i}`, tel: `02-000-000${i}`,
  lat: 37.551 + i * 0.0004, lng: 126.923, dist: 100 + i * 80, zone: i % 2 ? 'st:홍대입구역' : 'gate',
  reviews: { blog: 100 - i, cafe: 5, latest: '2026-10-01' },
  tags: [tag('late', '늦게까지 영업', 5), tag('outlet', '콘센트 있음', 3), tag('wait', '웨이팅 있을 때가 있음', 2, true)],
  summary: '늦게까지 열고 콘센트 자리가 있다는 글이 많아요', score: { total: 90 - i, parts: {} },
});
const FIXTURE = {
  v: 1, school: S, updatedAt: '2026-11-29', gate: { name: S, lat: 37.5509, lng: 126.9255 },
  zones: [{ id: 'gate', name: '정문 앞' }, { id: 'st:홍대입구역', name: '홍대입구역' }],
  cats: { cafe: MP.rankCategory(Array.from({ length: 14 }, (_, i) => place(i, 'cafe'))), bar: MP.rankCategory(Array.from({ length: 3 }, (_, i) => place(i, 'bar'))), meet: [] },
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
  if (mode !== 'off') await page.route('**/map-config.js*', (route) => route.fulfill({ status: 200, contentType: 'application/javascript', body: "const MAP_CONFIG = { enabled: true, naverClientId: '' };" }));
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

  console.log('■ 성인 프로필 — 홈 줄 · 갈래 시트 · 가게 시트');
  {
    const { page, errors, ctx } = await fresh(browser, { ...base, birthYear: 2003 });
    const home = await page.$eval('#home-map', (b) => ({ hidden: b.hidden, head: (b.querySelector('h3') || {}).textContent, cats: [...b.querySelectorAll('[data-map-cat]')].map((x) => x.getAttribute('data-map-cat')) }));
    eq('① 홈 「우리 학교 주변」 — 가게가 있는 갈래만(과팅 장소 0곳은 칸 없음)', home, { hidden: false, head: '우리 학교 주변', cats: ['cafe', 'bar'] });
    await page.click('#home-map [data-map-cat="cafe"]');
    await page.waitForTimeout(500);
    const list = await page.$$eval('#detail-sheet .sch-card[data-map-place]', (els) => els.map((e) => ({ rank: (e.querySelector('.badge-map-rank') || {}).textContent || '', name: e.querySelector('.sch-name').textContent })));
    eq('③ 갈래 시트 — 공고 카드 한 벌로 14곳 · 상위 10곳만 「n위」 · 점수 차례', [list.length, list.filter((x) => x.rank).length, list[0], list[10].rank], [14, 10, { rank: '1위', name: '시험카페0' }, '']);
    eq('⑤ 지도 열쇠가 비면 지도 칸이 없다', await page.$('#map-frame') === null, true);
    await page.click('#detail-sheet [data-map-zone="st:홍대입구역"]');
    await page.waitForTimeout(300);
    eq('③ 구역 칩 — 그 구역 가게만', await page.$$eval('#detail-sheet [data-map-place]', (els) => els.length), 7);
    await page.click('#detail-sheet [data-map-place]');
    await page.waitForTimeout(500);
    const t = await sheetText(page);
    const order = ['재학생 의견', '에서 모은 특징', '기본 정보'].map((h) => t.indexOf(h));
    eq('④ 가게 시트 절 차례 — 재학생 의견 → 리뷰에서 모은 특징 → 기본 정보', order.every((v, i) => v >= 0 && (i === 0 || v > order[i - 1])), true);
    eq('  재학생 의견이 없으면 비었다고만 · 특징마다 근거 글 수 · 알아 둘 것', [/아직 남긴 의견이 없어요/.test(t), /리뷰 글 104건에서 모은 특징/.test(t), /글 5건/.test(t), /알아 둘 것/.test(t)], [true, true, true, true]);
    eq('  🔴 「학생 리뷰」·「후기」라고 부르지 않는다', /학생 ?리뷰|후기/.test(t), false);
    const links = await page.$$eval('#detail-sheet a', (as) => as.map((a) => [a.getAttribute('href'), a.getAttribute('target')]));
    eq('  원글 링크·네이버 지도 링크는 새 탭', [links.some(([h, tg]) => h === 'https://blog.example/late' && tg === '_blank'), links.some(([h, tg]) => /^https:\/\/map\.naver\.com\/p\/search\//.test(h) && tg === '_blank')], [true, true]);
    await page.evaluate(() => dismissSheet());
    await page.waitForTimeout(700);
    eq('  내리면 목록으로 돌아간다(같은 구역)', await page.$$eval('#detail-sheet [data-map-place]', (els) => els.length), 7);
    eq('⑤ 페이지 오류 없음', errors, []);
    await ctx.close();
  }

  console.log('■ 미성년·출생 연도 없음 — 술집 잠금');
  for (const [label, prof] of [['미성년', { ...base, birthYear: 2010 }], ['출생 연도 없음', { ...base }]]) {
    const { page, errors, ctx } = await fresh(browser, prof);
    const bar = await page.$eval('#home-map [data-map-cat="bar"]', (b) => b.innerText.replace(/\s+/g, ' ').trim());
    await page.click('#home-map [data-map-cat="bar"]');
    await page.waitForTimeout(500);
    const opened = await page.$$eval('#detail-sheet [data-map-place]', (els) => els.length);
    eq(`② ${label}: 술집 칸은 「만 19세 이상」 · 눌러도 목록이 안 열린다 · 오류 없음`, [bar, opened, errors], ['술집 만 19세 이상', 0, []]);
    await ctx.close();
  }

  console.log('■ 가게 파일이 없는 학교(404)');
  {
    const { page, errors, ctx } = await fresh(browser, { ...base, birthYear: 2003 }, '404');
    eq('① 홈 줄째 숨는다 · 오류 없음', [await page.$eval('#home-map', (b) => b.hidden), errors], [true, []]);
    await ctx.close();
  }

  console.log('■ 스위치가 꺼져 있으면(승인 전 · map-config.js enabled:false) — 파일이 있어도 홈 줄이 없고 받지도 않는다');
  {
    let asked = 0;
    const ctx0 = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
    await ctx0.addInitScript((p) => { localStorage.setItem('handaejang.v1', JSON.stringify({ profile: p, applications: [], docs: {}, notify: {} })); }, { ...base, birthYear: 2003 });
    const page = await ctx0.newPage();
    await page.route('**/map-config.js*', (route) => route.fulfill({ status: 200, contentType: 'application/javascript', body: "const MAP_CONFIG = { enabled: false, naverClientId: '' };" }));
    await page.route(`**/${MY_FILE}*`, (route) => { asked += 1; route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(FIXTURE) }); });
    await page.goto(`http://localhost:${PORT}/`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(1200);
    eq('⑥ 꺼짐: 홈 줄 숨김 · 가게 파일을 받지 않는다', [await page.$eval('#home-map', (b) => b.hidden), asked], [true, 0]);
    await ctx0.close();
  }

  await browser.close();
  console.log(fail ? `\n✕ 실패 ${fail}건` : '\n✅ 학생지도 화면 통과');
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
