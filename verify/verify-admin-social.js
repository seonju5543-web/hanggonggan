/* 관리자 「커뮤니티 심사」 화면 검증 (2026-11-28 신설)
   ------------------------------------------------------------------
   `_admin/social.html` + `_admin/social.js` 는 학생이 커뮤니티에 올린 것(학생증·적립 증빙·게시판 신청·
   신고·과팅 사진)을 운영자가 확인하는 화면이다. 신분 서류와 환불을 다루는 열쇠가 오가므로,
   "되는가"보다 **"새지 않는가"** 를 먼저 본다.

   어떻게 재는가
     · 관리자 화면을 **스스로 빌드**해(`_admin/build.sh`) 그 사본을 제 서버로 내준다 — 준비할 것이 없다.
     · 커뮤니티 서버는 이 파일 안의 **가짜 서버**가 대신한다. 화면이 실제로 쓰는 보안 설정(CSP)을
       그대로 두려고 주소는 진짜처럼 `https://….workers.dev` 로 두고, 브라우저에서 나가는 요청을
       가로채 가짜 서버에 넘긴다(느슨한 CSP 로 재면 배포되는 화면이 아닌 것을 재게 된다).

   보는 것
     ① 서버 주소가 비면 요청 0건 + "아직 연결되지 않았습니다"
     ② 틀린 열쇠는 문구만 뜨고 어디에도 안 남는다 · 맞는 열쇠는 이 탭(sessionStorage)에만
     ③ 다섯 구역의 건수 · 학생이 쓴 글 속 HTML 은 글자로만
     ④ 사진은 열쇠를 실은 요청으로 받아 blob 주소로 · 「사진 보기」를 누른 동안에만
     ⑤ 승인·돌려보내기·신고 처리·사진 확인·환불이 약속한 본문 그대로 나간다
     ⑥ 돌려보내기는 이유 없이는 안 나간다(서류·적립·게시판) · 영구 정지·환불은 화면 안에서 한 번 묻는다
     ⑦ 모든 요청이 열쇠를 머리말로만 싣는다(주소에 없다) · 「잠그기」가 전부 지운다

   실행: node verify/verify-admin-social.js      (실패 시 exit 1 · 포트는 빈 것을 스스로 고른다) */

const { chromium } = require('playwright-core');
const { spawnSync } = require('node:child_process');
const http = require('node:http');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { assertOwnServer } = require('./onboard-helper.js');

const ROOT = path.join(__dirname, '..');
const DIST = path.join(ROOT, '_admin', 'dist');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.txt': 'text/plain; charset=utf-8' };

/* 가짜 커뮤니티 서버의 주소 — 화면의 CSP(connect-src https://*.workers.dev)가 그대로 허용하는 꼴 */
const WORKER = 'https://handaejang-social.verify.workers.dev';
const KEY = `verify-admin-key-${Date.now().toString(36)}`;
const WRONG = 'verify-wrong-key-000';
/* 학생이 닉네임·제목·글에 HTML 을 넣었을 때 — 요소가 생기면 안 되고 글자로만 보여야 한다 */
const XSS = '<img src=x onerror="window.__xss=1">';
/* 1×1 PNG */
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');

let failed = 0;
const ok = (cond, label, extra = '') => {
  console.log(`${cond ? '✓' : '✗'} ${label}${extra !== '' && extra != null ? ` — ${typeof extra === 'string' ? extra : JSON.stringify(extra)}` : ''}`);
  if (!cond) failed += 1;
};
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/* ── 가짜 커뮤니티 서버 — 약속(계약)대로만 답한다 ─────────────────────────── */
function fixture() {
  const at = (h) => `2026-11-27T0${h}:02:00Z`;
  return {
    docs: [
      { id: 11, kind: 'student_id', school: '한국외국어대학교', dept: '영어학과', file_path: 'verify/u1/id card.jpg', created_at: at(1) },
      { id: 12, kind: 'enrollment', school: '경희대학교', dept: XSS, file_path: 'verify/u2/enroll.png', created_at: at(2) },
      { id: 13, kind: 'enrollment', school: '성신여자대학교', dept: '경영학과', file_path: 'verify/u3/enroll.pdf', created_at: at(3) },
    ],
    claims: [
      { id: 'c1', kind: 'win_proof', ref: 'reg-abc', title: '봄 장학금 합격', note: '합격 문자 캡처입니다', file_path: 'claims/u1/win.png', created_at: at(1), nickname: '장학왕', school: '한국외국어대학교' },
      { id: 'c2', kind: 'receipt', ref: 'place-7', title: '학교 앞 카페', note: '', file_path: 'claims/u2/receipt.png', created_at: at(2), nickname: XSS, school: '경희대학교' },
      { id: 'c3', kind: 'link_tip', ref: 'https://example.ac.kr/board/view?id=3', title: XSS, note: '새 장학 게시판', file_path: null, created_at: at(3), nickname: '제보자', school: '경희대학교' },
      { id: 'c4', kind: 'link_tip', ref: 'javascript:alert(1)', title: '이상한 링크', note: '', file_path: null, created_at: at(4), nickname: '장난꾼', school: '' },
      { id: 'c5', kind: 'fix_report', ref: 'reg-xyz', title: '마감일이 틀렸어요', note: '원문은 12월 3일입니다', file_path: null, created_at: at(5), nickname: '꼼꼼이', school: '성신여자대학교' },
      { id: 'c6', kind: 'map_suggest', ref: '', title: '정문 앞 스터디카페', note: '24시간 엽니다', file_path: null, created_at: at(6), nickname: '길잡이', school: '성신여자대학교' },
      { id: 'c7', kind: 'receipt', ref: 'place-9', title: '후문 분식집', note: '', file_path: 'claims/u7/receipt.png', created_at: at(7), nickname: '단골', school: '경희대학교' },
    ],
    boards: [
      { id: 'b1', name: '교환학생 준비', description: `${XSS} 교환학생 정보를 나눠요`, school: '한국외국어대학교', created_at: at(1), nickname: '보드장' },
      { id: 'b2', name: '자취 꿀팁', description: '자취 정보를 나눠요', school: '경희대학교', created_at: at(2), nickname: '자취생' },
    ],
    reports: ['r1', 'r2', 'r3', 'r4', 'r5', 'r6'].map((id, i) => ({
      id, target_type: i % 2 ? 'comment' : 'post', target_id: 500 + i, reason: '욕설', detail: '심한 말을 합니다',
      created_at: at(i + 1), count: i + 1, excerpt: `${XSS} 신고된 글 ${id}`,
    })).concat([
      /* 사진 신고 — 진짜 서버는 글 대신 파일 경로를 준다(excerpt 에도 그 경로가 들어온다) */
      { id: 'r7', target_type: 'photo', target_id: 77, reason: '남의 사진', detail: '', created_at: at(7), count: 2, excerpt: 'gating/u9/p9.jpg', file_path: 'gating/u9/p9.jpg' },
    ]),
    photos: [
      { photo_id: 'p1', file_path: 'gating/u1/p1.jpg', nickname: '과팅러', school: '한국외국어대학교' },
      { photo_id: 'p2', file_path: 'gating/u2/p2.jpg', nickname: '둘째', school: '경희대학교' },
    ],
    refunds: ['ord-1', 'ord-used', 'ord-stuck'].map((order_id, i) => ({ order_id, tokens: 30, amount_krw: 3000 + i, paid_at: at(1), created_at: at(i + 2), nickname: i ? '환불러' : XSS, school: '경희대학교' })),
  };
}

function makeWorker() {
  /* 실패 이름은 진짜 서버(server/social/worker.js)가 쓰는 것 — already_answered(409) · file_not_deleted(502 · 심사는 끝남) · cancel_failed(502) */
  const w = { calls: [], queue: fixture(), key: KEY, failIds: new Set(['r6']), undeleted: new Set(['c7']) };
  const json = (status, body) => ({ status, type: 'application/json', body: JSON.stringify(body) });
  const drop = (list, field, id) => { const i = w.queue[list].findIndex((x) => x[field] === id); if (i < 0) return false; w.queue[list].splice(i, 1); return true; };
  w.handle = (method, url, headers, raw) => {
    const u = new URL(url);
    let body = null;
    try { body = raw ? JSON.parse(raw) : null; } catch { body = '(JSON 아님)'; }
    w.calls.push({ method, path: u.pathname, search: u.search, url, key: headers['x-admin-key'], body });
    if (headers['x-admin-key'] !== w.key) return json(401, { error: 'unauthorized' });
    if (method === 'GET' && u.pathname === '/admin/queue') return json(200, w.queue);
    if (method === 'GET' && u.pathname === '/admin/file') {
      const p = u.searchParams.get('path') || '';
      const known = [...w.queue.docs, ...w.queue.claims, ...w.queue.photos, ...w.queue.reports].some((x) => x.file_path === p);
      if (!known) return json(404, { error: 'not_found' });
      if (p.endsWith('.pdf')) return { status: 200, type: 'application/pdf', body: Buffer.from('%PDF-1.4 가짜') };
      return { status: 200, type: 'image/png', body: PNG };
    }
    if (method !== 'POST' || !body || typeof body !== 'object') return json(400, { error: 'bad_request' });
    const list = { '/admin/doc': 'docs', '/admin/claim': 'claims', '/admin/board': 'boards', '/admin/report': 'reports', '/admin/photo': 'photos' }[u.pathname];
    if (list) {
      const field = list === 'photos' ? 'photo_id' : 'id';
      if (w.failIds.has(body[field])) return json(409, { error: 'already_answered' });
      if (w.undeleted.has(body[field])) { const it = w.queue[list].find((x) => x[field] === body[field]); drop(list, field, body[field]); return json(502, { error: 'file_not_deleted', path: it ? it.file_path : '' }); }
      return drop(list, field, body[field]) ? json(200, { ok: true }) : json(404, { error: 'not_found' });
    }
    if (u.pathname === '/admin/refund') {
      if (body.order_id === 'ord-used') return json(200, { ok: true, status: 'used' });
      if (body.order_id === 'ord-stuck') return json(502, { error: 'cancel_failed', status: 'refunded' });
      if (body.order_id === 'ord-none') return json(404, { error: 'not_found' });
      return json(200, { ok: true, status: 'refunded' });
    }
    return json(404, { error: 'not_found' });
  };
  return w;
}

/* ── 내 서버 — 빌드한 관리자 화면 사본을 /_admin/ 아래로 내준다 ───────────────
   설정 파일(social-config.js)만 검사가 주소를 바꿔 끼운다 — 나머지는 빌드 결과 그대로다. */
function serve(dir, cfg) {
  return new Promise((res) => {
    const srv = http.createServer((req, rep) => {
      let p = decodeURIComponent(req.url.split('?')[0]);
      if (!p.startsWith('/_admin/')) { rep.writeHead(404); rep.end(); return; }
      p = p.slice('/_admin'.length);
      if (p === '/') p = '/index.html';
      const file = path.join(dir, p);
      if (!file.startsWith(dir) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { rep.writeHead(404); rep.end(); return; }
      rep.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
      rep.end(p === '/social-config.js' ? cfg.text : fs.readFileSync(file));
    });
    srv.listen(Number(process.env.SOCIAL_ADMIN_PORT || 0), () => res(srv));   // 0 = 빈 포트를 스스로 고른다(남의 서버를 잴 일이 없다)
  });
}

(async () => {
  /* 늘 새로 빌드한다 — 남아 있는 옛 dist 로 돌면 지금 코드가 아닌 것을 잰다(verify-admin.js 와 같은 이유) */
  const b = spawnSync('bash', [path.join(ROOT, '_admin/build.sh')], { cwd: ROOT, encoding: 'utf8' });
  if (b.status !== 0) {
    console.error('관리자 화면 빌드 실패 — _admin/build.sh 를 보세요.');
    console.error((b.stderr || '') + (b.stdout || ''));
    process.exit(1);
  }
  /* 빌드 결과를 따로 떠 두고 그 사본을 내준다 — 재는 도중 다른 검사가 dist 를 다시 만들어도 흔들리지 않는다 */
  const COPY = fs.mkdtempSync(path.join(os.tmpdir(), 'hdj-admin-social-'));
  fs.cpSync(DIST, COPY, { recursive: true });

  console.log('■ 빌드 · 배선');
  ok(['social.html', 'social.js', 'social-config.js'].every((f) => fs.existsSync(path.join(COPY, f))), '빌드가 세 파일(social.html·social.js·social-config.js)을 옮긴다');
  const shipped = fs.readFileSync(path.join(COPY, 'social-config.js'), 'utf8');
  const cfgOf = (endpoint) => shipped.replace(/endpoint:\s*'[^']*'/, `endpoint: '${endpoint}'`);
  ok(/const SOCIAL_ADMIN_CONFIG = \{[\s\S]*endpoint:\s*'[^']*'/.test(shipped), '설정 파일이 SOCIAL_ADMIN_CONFIG.endpoint 한 칸이다');
  const html = fs.readFileSync(path.join(COPY, 'social.html'), 'utf8');
  const js = fs.readFileSync(path.join(COPY, 'social.js'), 'utf8');
  const csp = (/http-equiv="Content-Security-Policy" content="([^"]+)"/.exec(html) || [])[1] || '';
  const dir = (name) => ((csp.split(';').map((s) => s.trim()).find((s) => s.startsWith(`${name} `)) || '').split(/\s+/).slice(1));
  ok(same(dir('script-src'), ["'self'"]), 'CSP — 실행 코드는 self 뿐이다', dir('script-src'));
  ok(same(dir('img-src'), ["'self'", 'blob:']), 'CSP — 그림은 self 와 blob: 뿐이다(바깥 주소·data: 없음)', dir('img-src'));
  ok(same(dir('connect-src'), ['https://*.workers.dev']), 'CSP — 통신은 커뮤니티 서버(workers.dev)뿐이다', dir('connect-src'));
  ok(!/<script(?![^>]*\ssrc=)[^>]*>/.test(html) && !/\son[a-z]+\s*=/.test(html.replace(/<!--[\s\S]*?-->/g, '')), '인라인 스크립트·인라인 핸들러가 없다');
  const code = js.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
  ok(!/\bconsole\s*\./.test(code), '🔴 화면 코드가 콘솔에 아무것도 찍지 않는다(학생 정보가 기록에 남지 않는다)');
  ok(!/\blocalStorage\b/.test(code) && /sessionStorage/.test(code), '🔴 열쇠 저장 칸은 sessionStorage 뿐이다(localStorage 를 쓰지 않는다)');
  ok(!/\b(?:window\.)?(?:confirm|alert|prompt)\s*\(/.test(code), 'window.confirm·alert·prompt 를 쓰지 않는다');
  ok(/href="social\.html"/.test(fs.readFileSync(path.join(COPY, 'index.html'), 'utf8')), '관리자 화면(index.html)에서 이 화면으로 가는 링크가 있다');

  const cfg = { text: cfgOf('') };
  const srv = await serve(COPY, cfg);
  const PORT = srv.address().port;
  await assertOwnServer(PORT, '_admin/social.js');     // 내주는 화면 코드가 이 폴더의 것과 글자까지 같은가
  const ORIGIN = `http://localhost:${PORT}`;
  const PAGE = `${ORIGIN}/_admin/social.html`;

  const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined });
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const worker = makeWorker();

  const errors = [];
  const chatter = [];        // 화면이 콘솔에 찍은 것(오류 말고) — 한 줄도 없어야 한다
  const requests = [];       // 브라우저에서 나간 요청 전부
  let dialogs = 0;
  const watch = (page) => {
    page.on('pageerror', (e) => errors.push(`PAGEERROR: ${e.message}`));
    page.on('console', (m) => {
      /* 바깥에서 못 받은 것(서체·일부러 낸 401/409)은 화면 오류가 아니다 — 다른 드라이버들과 같은 한 줄 */
      if (m.type() === 'error') { if (!/Failed to load resource/.test(m.text())) errors.push(`CONSOLE: ${m.text()}`); return; }
      /* `[DOM] …` 은 브라우저가 스스로 붙이는 개발자용 귀띔(비밀번호 칸이 form 밖에 있다 등)이다 — 화면 코드가 찍은 것이 아니다 */
      if (!/^\[DOM\] /.test(m.text())) chatter.push(m.text());
    });
    page.on('dialog', async (d) => { dialogs += 1; await d.dismiss(); });
    page.on('request', (r) => requests.push({ url: r.url(), method: r.method(), type: r.resourceType() }));
  };
  /* 커뮤니티 서버로 가는 요청을 가짜 서버가 받는다 (사전 확인 OPTIONS 는 브라우저 드라이버가 스스로 답한다) */
  await context.route(`${WORKER}/**`, async (route) => {
    const r = route.request();
    const out = worker.handle(r.method(), r.url(), r.headers(), r.postData());
    await route.fulfill({ status: out.status, headers: { 'content-type': out.type, 'access-control-allow-origin': '*', 'cache-control': 'no-store' }, body: out.body });
  });

  const page = await context.newPage();
  page.setDefaultTimeout(8000);
  watch(page);

  const card = (k) => `[data-card="${k}"]`;
  const gone = (sel, p = page) => p.waitForSelector(sel, { state: 'detached', timeout: 4000 }).then(() => true).catch(() => false);
  const count = (q, p = page) => p.textContent(`[data-count="${q}"]`).then((t) => Number(t));
  const posts = (pathname) => worker.calls.filter((c) => c.method === 'POST' && c.path === pathname);
  const lastPost = (pathname) => posts(pathname).slice(-1)[0] || {};
  const quiet = async (fn) => { const n = worker.calls.length; await fn(); await page.waitForTimeout(350); return worker.calls.length - n; };
  /* blob 주소가 아직 살아 있는가 — 그림으로 다시 걸어 본다(버렸으면 못 연다) */
  const blobAlive = (url, p = page) => p.evaluate((u) => new Promise((res) => { const i = new Image(); i.onload = () => res(true); i.onerror = () => res(false); i.src = u; }), url);

  /* ── ① 서버 주소가 비어 있을 때 ───────────────────────────────── */
  console.log('\n■ ① 서버 주소가 비어 있으면');
  await page.goto(PAGE);
  await page.waitForSelector('#so-off:not([hidden])');
  await page.waitForTimeout(500);
  ok(/커뮤니티 서버가 아직 연결되지 않았습니다/.test(await page.innerText('body')), '"커뮤니티 서버가 아직 연결되지 않았습니다" 가 보인다');
  ok(await page.isHidden('#so-gate') && await page.isHidden('#so-app'), '  열쇠 칸도 심사 화면도 보이지 않는다');
  {
    const out = requests.filter((r) => !r.url.startsWith(ORIGIN) && !/^https:\/\/cdn\.jsdelivr\.net\//.test(r.url));
    const xhr = requests.filter((r) => r.type === 'fetch' || r.type === 'xhr');
    ok(out.length === 0 && xhr.length === 0 && worker.calls.length === 0, '🔴 요청을 하나도 보내지 않는다(제 파일·서체 말고 0건)', out.map((r) => r.url).concat(xhr.map((r) => r.url)));
  }

  /* ── ② 열쇠 ───────────────────────────────────────────────── */
  console.log('\n■ ② 열쇠');
  cfg.text = cfgOf(WORKER);
  await page.goto(PAGE);
  await page.waitForSelector('#so-gate:not([hidden])');
  await page.waitForTimeout(300);
  ok(worker.calls.length === 0, '열쇠를 넣기 전에는 서버에 아무것도 묻지 않는다', worker.calls.length);
  await page.fill('#so-key', WRONG);
  await page.click('#so-enter');
  await page.waitForSelector('#so-gate-msg:not([hidden])');
  ok(/열쇠가 맞지 않습니다/.test(await page.textContent('#so-gate-msg')), '틀린 열쇠 — "열쇠가 맞지 않습니다" 가 뜬다', await page.textContent('#so-gate-msg'));
  {
    const st = await page.evaluate(() => ({ ss: Object.keys(sessionStorage).length, ls: Object.keys(localStorage).length, cards: document.querySelectorAll('[data-card]').length }));
    ok(st.ss === 0 && st.ls === 0, '🔴 틀린 열쇠는 어디에도 저장되지 않는다', st);
    ok(await page.isHidden('#so-app') && st.cards === 0, '  심사 화면이 열리지 않는다');
  }
  await page.fill('#so-key', KEY);
  await page.keyboard.press('Enter');                         // 엔터로도 들어간다
  await page.waitForSelector('#so-app:not([hidden])');
  {
    const st = await page.evaluate(() => ({ ss: Object.entries(sessionStorage), ls: JSON.stringify(Object.entries(localStorage)), cookie: document.cookie, href: location.href, input: document.querySelector('#so-key').value }));
    ok(st.ss.length === 1 && st.ss[0][1] === KEY, '맞는 열쇠는 이 탭의 sessionStorage 에 한 칸으로 남는다', st.ss.map((x) => x[0]));
    ok(!st.ls.includes(KEY) && !st.cookie.includes(KEY) && !st.href.includes(KEY) && st.input === '', '🔴 localStorage·쿠키·주소·입력 칸에는 열쇠가 남지 않는다');
  }

  /* ── ③ 다섯 구역 ───────────────────────────────────────────── */
  console.log('\n■ ③ 다섯 구역과 건수');
  {
    const want = { docs: 3, claims: 7, boards: 2, reports: 7, photos: 2, refunds: 3 };
    const got = {};
    const cards = {};
    for (const q of Object.keys(want)) { got[q] = await count(q); cards[q] = await page.locator(`[data-list="${q}"] [data-card]`).count(); }
    ok(same(got, want), '제목 옆 건수가 서버가 준 대기 건수와 같다', got);
    ok(same(cards, want), '  카드도 그만큼 그려진다', cards);
    const heads = await page.$$eval('#so-app section[data-queue] h2', (hs) => hs.map((h) => h.textContent.replace(/\s*\d+\s*$/, '').trim()));
    ok(same(heads, ['서류 확인', '적립 심사', '게시판 신청', '신고', '과팅 사진', '환불']), '구역 이름 — 서류 확인 · 적립 심사 · 게시판 신청 · 신고 · 과팅 사진 + 환불', heads);
    ok(/누른 동안에만 보이고[\s\S]*저장하지 않습니다[\s\S]*서버가 그 파일을 지웁니다/.test(await page.textContent('[data-queue="docs"] .sec-head p')), '🔴 서류 확인 제목 아래에 사진 다루는 약속 한 줄이 있다');
    ok(/한국외국어대학교/.test(await page.textContent(card('docs:11'))) && /영어학과/.test(await page.textContent(card('docs:11'))) && /학생증/.test(await page.textContent(card('docs:11'))), '서류 카드에 종류·학생이 적은 학교·학과가 보인다');
    const c5 = await page.textContent(card('claims:c5'));
    ok(/틀린 정보 알리기/.test(c5) && /reg-xyz/.test(c5) && /마감일이 틀렸어요/.test(c5) && /원문은 12월 3일입니다/.test(c5) && /꼼꼼이/.test(c5), '적립 카드에 종류·관련 항목·제목·학생이 적은 말·닉네임이 보인다');
    const r3 = await page.textContent(card('reports:r3'));
    ok(/신고 3건/.test(r3) && /욕설/.test(r3) && /심한 말을 합니다/.test(r3) && /신고된 글 r3/.test(r3), '신고 카드에 신고 건수·이유·덧붙인 말·글 일부가 보인다');
  }

  /* ── ③-2 학생이 쓴 글 속 HTML ──────────────────────────────── */
  console.log('\n■ ③-2 학생이 쓴 글 속 HTML 은 글자로만');
  {
    const x = await page.evaluate((XSS_TEXT) => ({
      fired: typeof window.__xss !== 'undefined',
      imgs: document.querySelectorAll('#so-app img').length,
      handlers: document.querySelectorAll('#so-app [onerror], #so-app [onclick], #so-app [onload]').length,
      where: ['docs:12', 'claims:c2', 'claims:c3', 'boards:b1', 'reports:r1'].filter((k) => !document.querySelector(`[data-card="${k}"]`).textContent.includes(XSS_TEXT)),
    }), XSS);
    ok(!x.fired && x.imgs === 0 && x.handlers === 0, '🔴 닉네임·제목·학과·설명·신고 글의 <img onerror> 가 요소가 되지 않는다', x);
    ok(x.where.length === 0, '  그 글자가 다섯 자리 모두 글자 그대로 보인다', x.where);
  }

  /* ── ④ 사진 ───────────────────────────────────────────────── */
  console.log('\n■ ④ 사진 — 누른 동안에만');
  ok(worker.calls.filter((c) => c.path === '/admin/file').length === 0, '「사진 보기」를 누르기 전에는 사진을 받지 않는다');
  await page.click(`${card('docs:11')} [data-act="view"]`);
  await page.waitForSelector(`${card('docs:11')} img`);
  const blob11 = await page.getAttribute(`${card('docs:11')} img`, 'src');
  {
    const call = worker.calls.filter((c) => c.path === '/admin/file').slice(-1)[0] || {};
    ok(call.method === 'GET' && call.key === KEY, '사진 요청이 열쇠를 머리말로 싣는다');
    ok(new URL(call.url || 'https://x/').searchParams.get('path') === 'verify/u1/id card.jpg', '  path 에 그 서류의 file_path 를 그대로(주소 안전하게) 넣는다', call.search);
    const w = await page.$eval(`${card('docs:11')} img`, (i) => (i.complete ? i.naturalWidth : -1));
    ok(/^blob:/.test(blob11) && w === 1, '받은 그림을 blob 주소로 보여 준다(실제로 그려진다)', `${String(blob11).slice(0, 5)}… · 폭 ${w}`);
  }
  await page.click(`${card('docs:11')} [data-act="view"]`);       // 사진 닫기
  ok(await page.locator(`${card('docs:11')} img`).count() === 0 && !(await blobAlive(blob11)), '🔴 「사진 닫기」를 누르면 그림이 사라지고 blob 주소도 버려진다');
  await page.click(`${card('docs:13')} [data-act="view"]`);       // 그림이 아닌 파일(PDF)
  await page.waitForSelector(`${card('docs:13')} [data-err]:not([hidden])`);
  ok(/그림이 아닌 파일/.test(await page.textContent(`${card('docs:13')} [data-err]`)) && await page.locator(`${card('docs:13')} img`).count() === 0, '그림이 아닌 파일이면 쉬운 말로 알리고 깨진 그림을 남기지 않는다');

  /* ── ⑤ 서류 확인 ──────────────────────────────────────────── */
  console.log('\n■ ⑤ 서류 확인 — 승인 · 돌려보내기');
  await page.click(`${card('docs:12')} [data-act="view"]`);
  await page.waitForSelector(`${card('docs:12')} img`);
  const blob12 = await page.getAttribute(`${card('docs:12')} img`, 'src');
  await page.click(`${card('docs:12')} [data-act="ok"]`);
  ok(await gone(card('docs:12')), '승인하면 카드가 사라진다');
  ok(same(lastPost('/admin/doc').body, { id: 12, ok: true, reason: '', school: '경희대학교' }), '  POST /admin/doc {id, ok:true, reason:"", school} — 번호는 받은 꼴(숫자) 그대로 · 학교 이름을 안 고쳤으면 학생이 적은 그대로', lastPost('/admin/doc').body);
  ok(await count('docs') === 2, '  건수가 줄어든다', await count('docs'));
  ok(!(await blobAlive(blob12)), '🔴 심사를 보내 카드가 사라지면 보던 사진(blob)도 버려진다');
  {
    const sent = await quiet(() => page.click(`${card('docs:11')} [data-act="reject"]`));
    ok(sent === 0 && await page.isVisible(`${card('docs:11')} [data-err]`) && /이유를 적어 주세요/.test(await page.textContent(`${card('docs:11')} [data-err]`)), '🔴 이유 없이 돌려보내기 — 요청이 안 나가고 이유를 적으라고 알린다(서류)', sent);
    ok(await page.locator(card('docs:11')).count() === 1, '  카드는 그대로 있다');
    await page.fill(`${card('docs:11')} [data-school]`, '  한국외대 → 한국외국어대학교 ');
    await page.fill(`${card('docs:11')} [data-reason]`, '  사진이 흐려서 이름이 안 보여요  ');
    await page.click(`${card('docs:11')} [data-act="reject"]`);
    ok(await gone(card('docs:11')), '이유를 적으면 돌려보내진다');
    ok(same(lastPost('/admin/doc').body, { id: 11, ok: false, reason: '사진이 흐려서 이름이 안 보여요', school: '한국외대 → 한국외국어대학교' }), '  POST /admin/doc {id, ok:false, reason, school} — 앞뒤 빈칸은 뗀다 · 운영자가 바로잡은 학교 이름이 함께 간다(리뷰 16번)', lastPost('/admin/doc').body);
  }

  /* ── ⑤-2 적립 심사 ───────────────────────────────────────── */
  console.log('\n■ ⑤-2 적립 심사');
  {
    const sent = await quiet(() => page.click(`${card('claims:c1')} [data-act="reject"]`));
    ok(sent === 0 && await page.locator(card('claims:c1')).count() === 1, '🔴 이유 없이 돌려보내기 — 요청이 안 나간다(적립)', sent);
    await page.click(`${card('claims:c1')} [data-act="ok"]`);
    ok(await gone(card('claims:c1')) && same(lastPost('/admin/claim').body, { id: 'c1', ok: true, reason: '' }), '승인 — POST /admin/claim {id, ok:true, reason:""} · 카드가 사라진다', lastPost('/admin/claim').body);
    await page.fill(`${card('claims:c5')} [data-reason]`, '원문도 12월 1일입니다');
    await page.click(`${card('claims:c5')} [data-act="reject"]`);
    ok(await gone(card('claims:c5')) && same(lastPost('/admin/claim').body, { id: 'c5', ok: false, reason: '원문도 12월 1일입니다' }), '돌려보내기 — POST /admin/claim {id, ok:false, reason}', lastPost('/admin/claim').body);
    await page.click(`${card('claims:c7')} [data-act="ok"]`);       // 가짜 서버: 심사는 반영하고 502 file_not_deleted 로 답한다
    const c7gone = await gone(card('claims:c7'));
    const banner = await page.evaluate(() => { const b = document.querySelector('#so-fail'); return { hidden: b.hidden, text: b.textContent, kids: b.children.length }; });
    ok(c7gone && !banner.hidden && /사진 파일을 지우지 못했습니다/.test(banner.text) && banner.text.includes('claims/u7/receipt.png') && banner.kids === 0,
      '🔴 심사는 끝났는데 서버가 사진을 못 지웠으면 — 카드는 치우고(다시 못 보낸다) 어느 파일을 손으로 지울지 위에 남긴다', banner.text.slice(0, 60));
    ok(await count('claims') === 4, '  건수가 줄어든다', await count('claims'));
    const tip = await page.evaluate(() => {
      const c = document.querySelector('[data-card="claims:c3"]');
      const a = c.querySelector('a[data-open]');
      return { text: c.textContent.includes('https://example.ac.kr/board/view?id=3'), href: a && a.href, target: a && a.target, rel: a && a.rel.split(/\s+/).sort().join(' '), label: a && a.textContent };
    });
    ok(tip.text && tip.href === 'https://example.ac.kr/board/view?id=3' && tip.target === '_blank' && tip.rel === 'noopener noreferrer' && /새 탭에서 열기/.test(tip.label || ''), '링크 제보 — 주소가 글자로 보이고 「새 탭에서 열기」는 noopener noreferrer 새 탭이다', tip);
    const bad = await page.evaluate(() => {
      const c = document.querySelector('[data-card="claims:c4"]');
      return { links: [...c.querySelectorAll('a')].map((a) => a.getAttribute('href')), text: c.textContent.includes('javascript:alert(1)'), note: !!c.querySelector('[data-nolink]') };
    });
    ok(bad.links.length === 0 && bad.text && bad.note, '🔴 http(s) 가 아닌 주소(javascript:)는 글자로만 보이고 여는 링크를 만들지 않는다', bad);
  }

  /* ── ⑤-3 게시판 신청 ─────────────────────────────────────── */
  console.log('\n■ ⑤-3 게시판 신청');
  {
    const sent = await quiet(() => page.click(`${card('boards:b1')} [data-act="reject"]`));
    ok(sent === 0 && await page.locator(card('boards:b1')).count() === 1, '🔴 이유 없이 돌려보내기 — 요청이 안 나간다(게시판)', sent);
    await page.click(`${card('boards:b1')} [data-act="ok"]`);
    ok(await gone(card('boards:b1')) && same(lastPost('/admin/board').body, { id: 'b1', ok: true, reason: '' }), '승인 — POST /admin/board {id, ok:true, reason:""}', lastPost('/admin/board').body);
    await page.fill(`${card('boards:b2')} [data-reason]`, '비슷한 게시판이 이미 있어요');
    await page.click(`${card('boards:b2')} [data-act="reject"]`);
    ok(await gone(card('boards:b2')) && same(lastPost('/admin/board').body, { id: 'b2', ok: false, reason: '비슷한 게시판이 이미 있어요' }), '돌려보내기 — POST /admin/board {id, ok:false, reason}', lastPost('/admin/board').body);
    ok(await count('boards') === 0 && /기다리는 것이 없습니다/.test(await page.textContent('[data-list="boards"]')), '다 처리하면 건수 0 과 빈 안내가 보인다');
  }

  /* ── ⑤-4 신고 ────────────────────────────────────────────── */
  console.log('\n■ ⑤-4 신고 처리');
  for (const [id, action] of [['r1', 'none'], ['r2', 'hide'], ['r3', 'suspend7'], ['r4', 'suspend30']]) {
    await page.click(`${card(`reports:${id}`)} [data-action="${action}"]`);
    const removed = await gone(card(`reports:${id}`));
    ok(removed && same(lastPost('/admin/report').body, { id, action }), `${action} — POST /admin/report {id, action:"${action}"} · 카드가 사라진다`, lastPost('/admin/report').body);
  }
  {
    const sent = await quiet(() => page.click(`${card('reports:r5')} [data-action="ban"]`));
    ok(sent === 0 && await page.isVisible('#so-ask') && /영구 정지/.test(await page.textContent('#so-ask')) && /신고된 글 r5/.test(await page.textContent('#so-ask')), '🔴 영구 정지 — 바로 안 나가고 화면 안 확인 창이 무엇에 대한 일인지 보여 준다', sent);
    const focusOnCancel = await page.evaluate(() => document.activeElement && document.activeElement.hasAttribute('data-ask-cancel'));
    ok(focusOnCancel, '  처음 초점은 「취소」에 있다(엔터를 잘못 쳐도 나가지 않는다)');
    const sent2 = await quiet(() => page.click('#so-ask [data-ask-cancel]'));
    ok(sent2 === 0 && await page.isHidden('#so-ask') && await page.locator(card('reports:r5')).count() === 1, '  「취소」 — 요청이 안 나가고 카드는 그대로다', sent2);
    await page.click(`${card('reports:r5')} [data-action="ban"]`);
    await page.keyboard.press('Escape');
    ok(await page.isHidden('#so-ask') && posts('/admin/report').length === 4, '  Esc 로도 닫히고 요청은 안 나간다');
    await page.click(`${card('reports:r5')} [data-action="ban"]`);
    await page.click('#so-ask [data-ask-go]');
    ok(await gone(card('reports:r5')) && same(lastPost('/admin/report').body, { id: 'r5', action: 'ban' }) && posts('/admin/report').length === 5, '  확인 창에서 한 번 누르면 POST /admin/report {id, action:"ban"} 가 한 번 나간다', lastPost('/admin/report').body);
  }
  {
    const r7 = await page.evaluate(() => {
      const c = document.querySelector('[data-card="reports:r7"]');
      return { view: !!c.querySelector('[data-act="view"]'), quote: !!c.querySelector('[data-excerpt]'), kind: /과팅 사진/.test(c.textContent) };
    });
    await page.click(`${card('reports:r7')} [data-act="view"]`);
    await page.waitForSelector(`${card('reports:r7')} img`);
    const call = worker.calls.filter((c) => c.path === '/admin/file').slice(-1)[0] || {};
    ok(r7.view && !r7.quote && r7.kind && new URL(call.url || 'https://x/').searchParams.get('path') === 'gating/u9/p9.jpg' && call.key === KEY, '사진 신고 — 글 대신 「사진 보기」로 그 사진을 본다(경로를 글처럼 보여 주지 않는다)', r7);
    await page.click(`${card('reports:r7')} [data-act="view"]`);
  }
  {
    await page.click(`${card('reports:r6')} [data-action="hide"]`);        // 가짜 서버가 409 already_answered 로 거절한다
    await page.waitForSelector(`${card('reports:r6')} [data-err]:not([hidden])`);
    const st = await page.evaluate(() => {
      const c = document.querySelector('[data-card="reports:r6"]');
      return { text: c.querySelector('[data-err]').textContent, disabled: [...c.querySelectorAll('button')].filter((b) => b.disabled).length };
    });
    ok(/이미 처리했습니다/.test(st.text) && !/already_answered/.test(st.text) && st.disabled === 0 && await count('reports') === 2, '🔴 서버가 거절하면 쉬운 말로 이유를 적고 카드를 그대로 둔다(단추도 다시 눌린다)', st);
  }

  /* ── ⑤-5 과팅 사진 ───────────────────────────────────────── */
  console.log('\n■ ⑤-5 과팅 사진');
  await page.click(`${card('photos:p1')} [data-act="view"]`);
  await page.waitForSelector(`${card('photos:p1')} img`);
  ok(/^blob:/.test(await page.getAttribute(`${card('photos:p1')} img`, 'src')), '과팅 사진도 blob 주소로 보여 준다');
  await page.click(`${card('photos:p1')} [data-act="ok"]`);
  ok(await gone(card('photos:p1')) && same(lastPost('/admin/photo').body, { photo_id: 'p1', ok: true }), '통과 — POST /admin/photo {photo_id, ok:true}', lastPost('/admin/photo').body);
  await page.click(`${card('photos:p2')} [data-act="reject"]`);
  ok(await gone(card('photos:p2')) && same(lastPost('/admin/photo').body, { photo_id: 'p2', ok: false }), '거절 — POST /admin/photo {photo_id, ok:false} (이유 칸 없음)', lastPost('/admin/photo').body);

  /* ── ⑥ 환불 ──────────────────────────────────────────────── */
  console.log('\n■ ⑥ 환불');
  {
    /* 학생이 요청한 환불 목록(2026-12-27) — 단추도 확인 창을 거친다 */
    const c1 = await page.textContent(card('refunds:ord-1'));
    ok(/3,000원/.test(c1) && /30개/.test(c1) && c1.includes(XSS), '환불 요청 카드 — 닉네임(글자 그대로) · 금액 · 토큰 · 주문 번호', c1.slice(0, 200));
    const s = await quiet(() => page.click(`${card('refunds:ord-1')} [data-act="refund"]`));
    ok(s === 0 && /ord-1/.test(await page.textContent('#so-ask')) && /3,000원/.test(await page.textContent('#so-ask')), '🔴 목록의 「환불」도 바로 안 나가고 확인 창이 누구의 얼마인지 보여 준다', s);
    await page.click('#so-ask [data-ask-cancel]');
  }
  {
    const sent0 = await quiet(() => page.click('#so-refund-go'));
    ok(sent0 === 0 && await page.isHidden('#so-ask') && await page.isVisible('[data-refund-err]'), '주문 번호 없이 누르면 요청도 확인 창도 없이 알린다', sent0);
    await page.fill('#so-order', ' ord-1 ');
    const sent1 = await quiet(() => page.click('#so-refund-go'));
    ok(sent1 === 0 && await page.isVisible('#so-ask') && /ord-1/.test(await page.textContent('#so-ask')), '🔴 환불 — 바로 안 나가고 확인 창이 주문 번호를 보여 준다', sent1);
    const sent2 = await quiet(() => page.click('#so-ask [data-ask-cancel]'));
    ok(sent2 === 0 && posts('/admin/refund').length === 0, '  「취소」 — 요청이 안 나간다', sent2);
    await page.click('#so-refund-go');
    await page.click('#so-ask [data-ask-go]');
    await page.waitForSelector('[data-refund-ok]:not([hidden])');
    ok(same(lastPost('/admin/refund').body, { order_id: 'ord-1' }) && posts('/admin/refund').length === 1, '  확인하면 POST /admin/refund {order_id} 가 한 번 나간다', lastPost('/admin/refund').body);
    ok(/환불했습니다/.test(await page.textContent('[data-refund-ok]')), '  refunded → "환불했습니다"');
    ok(await gone(card('refunds:ord-1')) && await count('refunds') === 2, '  끝난 요청은 목록에서 빠진다', await count('refunds'));
    await page.fill('#so-order', 'ord-used');
    await page.click('#so-refund-go');
    await page.click('#so-ask [data-ask-go]');
    await page.waitForSelector('[data-refund-err]:not([hidden])');
    ok(/이미 사용한 주문/.test(await page.textContent('[data-refund-err]')) && await page.isHidden('[data-refund-ok]'), '  used → "이미 사용한 주문이라 환불하지 않았습니다"', await page.textContent('[data-refund-err]'));
    for (const [order, want, label] of [['ord-stuck', /토큰은 거뒀지만 결제 취소가 되지 않았습니다[\s\S]*포트원 콘솔/, '🔴 cancel_failed → 토큰만 거두고 돈이 안 돌아간 것을 숨기지 않고 사람이 할 일을 말한다'], ['ord-none', /주문 번호를 찾지 못했습니다/, 'not_found → "그 주문 번호를 찾지 못했습니다"']]) {
      await page.fill('#so-order', order);
      await page.click('#so-refund-go');
      await page.click('#so-ask [data-ask-go]');
      await page.waitForFunction((o) => { const e = document.querySelector('[data-refund-err]'); return !e.hidden && e.textContent.includes(o); }, order);
      ok(want.test(await page.textContent('[data-refund-err]')) && await page.isHidden('[data-refund-ok]'), `  ${label}`, await page.textContent('[data-refund-err]'));
    }
  }

  ok(await gone(card('refunds:ord-used')) && await page.isVisible(card('refunds:ord-stuck')) && await page.isEnabled(`${card('refunds:ord-stuck')} [data-act="refund"]`),
    '🔴 이미 사용(used)은 목록에서 빠지고 · 결제 취소가 남은 것(cancel_failed)은 남아 다시 누를 수 있다', await count('refunds'));

  /* ── ⑦ 열쇠가 다니는 길 ──────────────────────────────────── */
  console.log('\n■ ⑦ 열쇠가 다니는 길');
  {
    const noHeader = worker.calls.filter((c) => !c.key);
    const afterEnter = worker.calls.slice(1).filter((c) => c.key !== KEY);
    ok(worker.calls.length > 20 && noHeader.length === 0 && afterEnter.length === 0, `🔴 서버로 간 요청 ${worker.calls.length}건 전부 x-admin-key 머리말을 싣는다`, noHeader.concat(afterEnter).map((c) => c.path));
    const leaky = requests.filter((r) => r.url.includes(KEY) || r.url.includes(WRONG) || /[?&](?:key|admin[-_]?key|token)=/i.test(r.url));
    ok(leaky.length === 0, `🔴 브라우저에서 나간 요청 ${requests.length}건 어느 주소에도 열쇠가 없다`, leaky.map((r) => r.url));
    const elsewhere = requests.filter((r) => !r.url.startsWith(ORIGIN) && !r.url.startsWith(WORKER) && !/^https:\/\/cdn\.jsdelivr\.net\//.test(r.url) && !/^blob:/.test(r.url));
    ok(elsewhere.length === 0, '  커뮤니티 서버 말고 다른 곳으로는 아무것도 안 나간다', elsewhere.map((r) => r.url));
    ok(dialogs === 0, '  브라우저 확인 창(window.confirm 등)이 한 번도 뜨지 않았다', dialogs);
  }

  /* ── ⑧ 새로고침 · 같은 탭 · 새 탭 ─────────────────────────── */
  console.log('\n■ ⑧ 새로고침 · 같은 탭 · 새 탭');
  await page.click('#so-reload');
  await page.waitForTimeout(400);
  {
    const got = {};
    for (const q of ['docs', 'claims', 'boards', 'reports', 'photos']) got[q] = await count(q);
    ok(same(got, { docs: 1, claims: 4, boards: 0, reports: 2, photos: 0 }), '「새로고침」 — 서버에 남은 대기 건수를 다시 그린다', got);
    ok(/claims\/u7\/receipt\.png/.test(await page.textContent('#so-fail')), '  못 지운 사진 알림은 새로고침해도 남아 있다(사람이 지울 때까지 잊지 않게)');
  }
  await page.reload();
  await page.waitForSelector('#so-app:not([hidden])');
  ok(await count('docs') === 1 && await page.isHidden('#so-gate'), '같은 탭을 다시 열면 열쇠를 다시 묻지 않는다(sessionStorage)');
  {
    const other = await context.newPage();
    other.setDefaultTimeout(8000);
    watch(other);
    await other.goto(PAGE);
    await other.waitForSelector('#so-gate:not([hidden])');
    ok(await other.isHidden('#so-app') && await other.evaluate(() => Object.keys(sessionStorage).length) === 0, '🔴 새 탭에는 열쇠가 따라가지 않는다 — 다시 넣어야 열린다');
    await other.close();
  }

  /* ── ⑨ 잠그기 ────────────────────────────────────────────── */
  console.log('\n■ ⑨ 잠그기');
  await page.click(`${card('claims:c2')} [data-act="view"]`);
  await page.waitForSelector(`${card('claims:c2')} img`);
  const blobC2 = await page.getAttribute(`${card('claims:c2')} img`, 'src');
  await page.click('#so-lock');
  await page.waitForSelector('#so-gate:not([hidden])');
  {
    const st = await page.evaluate(() => ({ ss: Object.keys(sessionStorage).length, ls: Object.keys(localStorage).length, cards: document.querySelectorAll('[data-card]').length, imgs: document.querySelectorAll('img').length, text: document.querySelector('#so-app').textContent }));
    ok(!/claims\/u7/.test(st.text), '  위쪽 알림에 남아 있던 파일 경로도 지워진다');
    ok(st.ss === 0 && st.ls === 0, '🔴 「잠그기」 — sessionStorage 의 열쇠가 지워진다', { ss: st.ss, ls: st.ls });
    ok(await page.isHidden('#so-app') && st.cards === 0 && st.imgs === 0 && !/장난꾼|제보자|성신여자대학교/.test(st.text), '  심사 화면이 닫히고 학생 정보(카드·사진)가 화면에 남지 않는다', { cards: st.cards, imgs: st.imgs });
    ok(!(await blobAlive(blobC2)), '  보던 사진(blob)도 버려진다');
    const n = worker.calls.length;
    await page.reload();
    await page.waitForSelector('#so-gate:not([hidden])');
    await page.waitForTimeout(300);
    ok(worker.calls.length === n && await page.isHidden('#so-app'), '  잠근 뒤 다시 열어도 열쇠를 물을 뿐 서버에 묻지 않는다');
  }

  /* ── ⑩ 쓰던 열쇠가 더는 안 맞을 때 ───────────────────────── */
  console.log('\n■ ⑩ 쓰던 열쇠를 서버가 더는 안 받을 때');
  await page.fill('#so-key', KEY);
  await page.click('#so-enter');
  await page.waitForSelector('#so-app:not([hidden])');
  worker.key = `${KEY}-바뀜`;                                  // 서버 쪽 열쇠가 바뀌었다
  await page.fill(`${card('docs:13')} [data-reason]`, 'PDF 말고 사진으로 올려 주세요');
  await page.click(`${card('docs:13')} [data-act="reject"]`);
  await page.waitForSelector('#so-gate:not([hidden])');
  ok(/열쇠가 더 이상 맞지 않습니다/.test(await page.textContent('#so-gate-msg')) && await page.evaluate(() => Object.keys(sessionStorage).length) === 0 && await page.locator('[data-card]').count() === 0,
    '401 이 오면 열쇠를 지우고 문으로 돌아간다(화면에 학생 정보를 남기지 않는다)');

  /* ── 끝 ──────────────────────────────────────────────────── */
  console.log('\n■ 화면 오류 · 기록');
  ok(errors.length === 0, '화면 오류·보안 설정(CSP) 위반이 없다', errors.slice(0, 5));
  ok(chatter.length === 0, '🔴 화면이 콘솔에 아무것도 찍지 않았다(학생 정보가 기록에 남지 않는다)', chatter.slice(0, 3));

  await browser.close();
  srv.close();
  fs.rmSync(COPY, { recursive: true, force: true });
  console.log(failed ? `\n✗ 실패 ${failed}건` : '\n✓ 커뮤니티 심사 화면 검증 전부 통과');
  process.exit(failed ? 1 : 0);
})().catch((e) => {
  console.error(`✗ 검사가 끝까지 못 돌았습니다 — ${e && e.stack ? e.stack : e}`);
  process.exit(1);
});
