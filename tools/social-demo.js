/* 커뮤니티 「눌러 보는 시안」 묶기  (2026-11-30 · 개발자 「직접 앱 안에서 눌러볼 수 있는 시안으로」)
   ─────────────────────────────────────────────────────────────────────
   지금 저장소의 앱을 **그대로** 사본으로 떠서, 커뮤니티 스위치만 켜고, 서버 대신 답하는 본보기 서버
   (docs/designs/mockups/social/play/demo-server.js)를 앱보다 먼저 싣는다. 결과 폴더는 서버 없이 열리는 정적 파일이다.

   · 원본 저장소는 건드리지 않는다(실제 앱은 꺼진 그대로) · 돈 0원.
   · 사본에는 앱 코드와 본보기 학생 한 명의 학교 자료만 담는다(전부 담으면 69MB) — 어떤 자료가 필요한지는
     사본을 실제로 띄워 탭을 돌아 보며 앱이 받아 간 파일을 적어 정한다(파일 이름을 여기 박지 않는다).
   · 첨부 PDF·신청서 원본은 담지 않는다(시안의 범위는 커뮤니티다 · 눌러도 열리지 않는다).

   실행: CHROME_PATH=<크롬> node tools/social-demo.js <결과 폴더>
   ───────────────────────────────────────────────────────────────────── */
const { chromium } = require('playwright-core');
const fs = require('fs');
const path = require('path');
const http = require('http');
const https = require('https');

const ROOT = path.join(__dirname, '..');
const PLAY = path.join(ROOT, 'docs/designs/mockups/social/play');
const OUT = process.argv[2] ? path.resolve(process.argv[2]) : '';
const EXE = process.env.CHROME_PATH;
if (!OUT || !EXE) { console.error('쓰는 법: CHROME_PATH=<크롬> node tools/social-demo.js <결과 폴더>'); process.exit(2); }
if (OUT === ROOT || ROOT.startsWith(OUT + path.sep)) { console.error('결과 폴더가 저장소를 덮습니다 — 다른 폴더를 주세요'); process.exit(2); }
/* 결과 폴더는 통째로 지우고 새로 만든다 — 이미 다른 것이 든 폴더(예: data/)를 실수로 주면 지워진다. 비었거나 지난번 시안 사본일 때만 받는다 */
if (fs.existsSync(OUT) && fs.readdirSync(OUT).length && !fs.existsSync(path.join(OUT, 'demo', 'demo-server.js'))) {
  console.error('결과 폴더에 다른 파일이 있습니다 — 빈 폴더나 지난번 시안 사본 폴더를 주세요: ' + OUT); process.exit(2);
}

const FONT_URL = 'https://cdn.jsdelivr.net/npm/pretendard@1.3.9/dist/web/variable/woff2/PretendardVariable.woff2';
const APP_EXT = new Set(['.js', '.css', '.html']);
const SKIP_ROOT = new Set(['sw.js', 'about.html', 'about.js', 'map.html', 'social-pay.html', 'social-pay.js']);   // 서비스워커·바깥 창은 시안 틀에서 못 쓴다
const APP_DIRS = ['icons', 'mascot'];

const setStr = (src, key, val) => {
  const out = src.replace(new RegExp(`(\\b${key}:\\s*)'[^']*'`), `$1'${val}'`);
  if (!out.includes(`${key}: '${val}'`)) throw new Error(`설정 파일의 ${key} 를 바꾸지 못했습니다 — 파일 모양이 바뀐 것 같습니다`);
  return out;
};
const edit = (file, fn) => fs.writeFileSync(path.join(OUT, file), fn(fs.readFileSync(path.join(OUT, file), 'utf8')));

function fetchFile(url, dest) {
  return new Promise((resolve) => {
    https.get(url, (res) => {
      if (res.statusCode !== 200) { res.resume(); resolve(false); return; }
      const w = fs.createWriteStream(dest);
      res.pipe(w);
      w.on('finish', () => resolve(true));
      w.on('error', () => resolve(false));
    }).on('error', () => resolve(false));
  });
}

/* 앱의 index.html → 시안 첫 장. 시안 틀이 <html>·<head>·<body> 를 스스로 씌우므로 안쪽만 남긴다 */
function buildPage(hasFont) {
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const body = html.slice(html.indexOf('<body>') + '<body>'.length, html.lastIndexOf('</body>'));
  const firstScript = body.indexOf('<script');
  if (firstScript < 0) throw new Error('index.html 에서 스크립트 줄을 못 찾았습니다');
  const sheets = [...html.slice(0, html.indexOf('</head>')).matchAll(/<link rel="stylesheet" href="([^"]+)"/g)].map((m) => m[1]).filter((h) => !/^https?:/.test(h));
  return [
    '<title>한대장 커뮤니티 시안</title>',
    hasFont ? '<link rel="stylesheet" href="demo/font.css">' : '',
    ...sheets.map((h) => `<link rel="stylesheet" href="${h}">`),
    '<link rel="stylesheet" href="demo/demo.css">',
    body.slice(0, firstScript),
    '<script src="demo/demo-server.js"></script>',
    body.slice(firstScript),
    '<script src="demo/demo-ui.js"></script>',
    '',
  ].join('\n');
}

function serve(dir, onMiss) {
  /* 🔴 charset 을 꼭 붙인다 — 시안 틀은 첫 장에 charset 을 스스로 씌우지만 이 시험 서버에는 그게 없어, 안 붙이면 한글 정규식이 전부 깨진다 */
  const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.png': 'image/png', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.woff2': 'font/woff2' };
  return new Promise((resolve) => {
    const srv = http.createServer((req, res) => {
      let p = decodeURIComponent(req.url.split('?')[0]);
      if (p === '/') p = '/index.html';
      let file = path.join(dir, p);
      if (!file.startsWith(dir)) { res.writeHead(403); res.end(); return; }
      if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) {
        const alt = onMiss ? onMiss(p) : null;
        if (!alt) { res.writeHead(404); res.end('404'); return; }
        file = alt;
      }
      res.writeHead(200, { 'content-type': types[path.extname(file)] || 'application/octet-stream', 'cache-control': 'no-store' });
      res.end(fs.readFileSync(file));
    });
    srv.listen(0, () => resolve(srv));
  });
}

(async () => {
  fs.rmSync(OUT, { recursive: true, force: true });
  fs.mkdirSync(path.join(OUT, 'demo'), { recursive: true });

  /* ① 앱 코드 */
  for (const f of fs.readdirSync(ROOT)) {
    const full = path.join(ROOT, f);
    if (fs.statSync(full).isFile() && APP_EXT.has(path.extname(f)) && !SKIP_ROOT.has(f) && f !== 'index.html') fs.copyFileSync(full, path.join(OUT, f));
  }
  for (const d of APP_DIRS) fs.cpSync(path.join(ROOT, d), path.join(OUT, d), { recursive: true });
  for (const f of ['demo-server.js', 'demo-ui.js', 'demo.css']) fs.copyFileSync(path.join(PLAY, f), path.join(OUT, 'demo', f));

  /* ② 스위치 — 사본에서만 켠다. 주소는 어디로도 가지 않는 이름(본보기 서버가 브라우저 안에서 가로챈다) */
  edit('supabase-config.js', (s) => setStr(setStr(s, 'url', 'https://demo.invalid'), 'anonKey', 'demo-key'));
  /* 푸시는 시안에서 끈다(발송 서버를 부를 일이 없다) · 로그인 설정 파일은 설치 안내 주석을 떼고 값만 남긴다 */
  edit('push-config.js', (s) => setStr(setStr(s, 'endpoint', ''), 'publicKey', ''));
  edit('supabase-config.js', (s) => s.replace(/\/\*[\s\S]*?\*\//g, ''));
  /* 학생지도는 바깥 지도(네이버)를 불러야 해서 시안 틀에서 못 뜬다 — 사본에서만 끈다(홈에 깨진 칸이 남지 않게) */
  edit('map-config.js', (s) => {
    const out = s.replace(/enabled:\s*true/, 'enabled: false').replace(/(naverClientId:\s*)'[^']*'/, "$1''");
    if (/enabled:\s*true/.test(out)) throw new Error('map-config.js 의 스위치를 끄지 못했습니다');
    return out;
  });
  edit('social-config.js', (s) => setStr(setStr(setStr(s, 'endpoint', 'https://demo.invalid/worker'), 'storeId', 'demo'), 'idvChannelKey', 'demo'));

  /* ③ 서체 — 시안 틀은 바깥 스타일시트를 막는다. 서체 파일을 사본에 같이 둔다(못 받으면 기기 서체로 보인다) */
  const hasFont = await fetchFile(FONT_URL, path.join(OUT, 'demo', 'PretendardVariable.woff2'));
  if (hasFont) fs.writeFileSync(path.join(OUT, 'demo', 'font.css'), '@font-face { font-family: "Pretendard Variable"; font-weight: 45 920; font-style: normal; font-display: swap; src: url("PretendardVariable.woff2") format("woff2-variations"); }\n');
  fs.writeFileSync(path.join(OUT, 'index.html'), buildPage(hasFont));

  /* ④ 자료 — 사본을 띄워 돌아 보며, 앱이 받아 간 파일 가운데 저장소에 있는 것만 담는다 */
  const wanted = new Set();
  const srv = await serve(OUT, (p) => {
    const src = path.join(ROOT, p);
    if (!src.startsWith(ROOT + path.sep) || !fs.existsSync(src) || !fs.statSync(src).isFile()) return null;
    if (!/^\/(data|assets)\//.test(p) && p !== '/terms.html' && p !== '/manifest.json') return null;
    if (/\.pdf$/i.test(p)) return null;
    wanted.add(p.slice(1));
    return src;
  });
  const browser = await chromium.launch({ executablePath: EXE });
  const errors = [];
  try {
    const page = await (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage();
    page.on('pageerror', (e) => errors.push(String(e.message)));
    await page.goto(`http://localhost:${srv.address().port}/`, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => typeof currentScreen !== 'undefined' && currentScreen === 'community', null, { timeout: 30000 });
    for (const nav of ['home', 'explore', 'activities', 'applications', 'my', 'community']) {
      await page.click(`.nav-item[data-nav="${nav}"]`).catch(() => {});
      await page.waitForTimeout(1500);
      await page.evaluate(() => { const s = document.querySelector('.app'); if (s) s.scrollTop = s.scrollHeight; });
      await page.waitForTimeout(700);
    }
    /* 공고 화면도 하나씩 열어 본다(시트가 받는 자료) */
    await page.evaluate(() => { const s = allScholarships().find((x) => x && x.id && !String(x.id).startsWith('act:')); if (s) openDetail(s.id); });
    await page.waitForTimeout(1500);
    await page.evaluate(() => { closeSheet(); const l = (typeof activitiesForMe === 'function' ? activitiesForMe() : []) || []; if (l[0]) openActivityDetail(l[0].url); });
    await page.waitForTimeout(1500);
  } finally { await browser.close(); srv.close(); }

  /* 홈의 소식 사진은 보이는 것만 받는다 — 담은 소식 파일이 가리키는 사진은 전부 담는다 */
  for (const f of [...wanted].filter((p) => /^data\/news\/[^/]+\.json$/.test(p))) {
    const text = fs.readFileSync(path.join(ROOT, f), 'utf8');
    for (const m of text.matchAll(/data\/news\/img\/[A-Za-z0-9._-]+/g)) if (fs.existsSync(path.join(ROOT, m[0]))) wanted.add(m[0]);
  }
  let bytes = 0;
  for (const rel of wanted) {
    const dest = path.join(OUT, rel);
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.copyFileSync(path.join(ROOT, rel), dest);
    bytes += fs.statSync(dest).size;
  }

  const all = [];
  (function walk(d) { for (const f of fs.readdirSync(d)) { const full = path.join(d, f); if (fs.statSync(full).isDirectory()) walk(full); else all.push(path.relative(OUT, full)); } })(OUT);
  fs.writeFileSync(path.join(OUT, '..', path.basename(OUT) + '.files.json'), JSON.stringify(all.filter((f) => f !== 'index.html').sort(), null, 1));
  console.log(`시안 사본: ${OUT}`);
  console.log(`  파일 ${all.length}개 · 자료 ${wanted.size}개(${(bytes / 1048576).toFixed(1)}MB) · 서체 ${hasFont ? '담음' : '못 받음(기기 서체로 보인다)'}`);
  if (errors.length) { console.log('  화면 오류:'); [...new Set(errors)].slice(0, 8).forEach((e) => console.log('   ✗ ' + e)); }
  process.exit(errors.length ? 1 : 0);
})();
