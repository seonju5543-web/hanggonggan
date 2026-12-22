/* 관리자 페이지 검증 (2026-08-03 신설)
   ------------------------------------------------------------------
   관리자 화면은 Cloudflare에 있고 데이터는 GitHub에서 읽어 온다. 검증할 때마다 진짜
   GitHub 열쇠를 쓸 수는 없으므로, **바깥으로 나가는 요청을 가로채 저장소의 실제 파일로
   응답**해 준다. 그래서 이 검사는 '화면이 진짜 우리 데이터로 제대로 그려지는가'를 본다.

   보는 것
     ① 열쇠 없이는 아무것도 안 보이는가 (잠금이 흉내가 아닌지)
     ② 6개 화면이 실제 데이터로 그려지는가 · 콘솔 오류 0
     ③ 원문 대조 화면에 앱1 내용과 공고 원문이 함께 뜨는가
     ④ 양식 미리보기가 43종 전부 오류 없이 문서를 만들어 내는가 (renderFormDoc 재사용 검증)
     ⑤ 분류(상태·학교·경고등)가 실제로 걸러 내는가

   실행: node verify/verify-admin.js      (준비 필요 없음 — 관리자 화면을 스스로 빌드한다)  */

const { chromium } = require('playwright-core');
const { spawnSync } = require('node:child_process');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const DIST = path.join(ROOT, '_admin', 'dist');
const PORT = Number(process.env.ADMIN_PORT || 8131);
const CHROME = process.env.CHROME_PATH || '/opt/pw-browsers/chromium-1194/chrome-linux/chrome';

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript',
  '.css': 'text/css', '.json': 'application/json', '.txt': 'text/plain' };

let failed = 0;
/* 🔴 **화면을 찾아가는 주소는 '모양'이 아니라 '표식'으로 쓴다** (2026-09-13).
   이 검사 124개가 지키는 것은 대부분 *뜻*이다 — "확인하지 않은 금액은 보내지 않는다",
   "시트를 닫으면 초점이 원래 줄로 돌아온다" 처럼 화면이 어떻게 생겼든 성립해야 하는 것들이다.
   그런데 그 뜻에 닿는 주소를 `.row`·`.card`·`.group-head` 같은 **클래스 이름**으로 적어 두면,
   화면을 다시 짜는 순간 검사가 통째로 깨진다(전면 교체 전 실측: 모양에 묶인 주소 35곳).
   그래서 admin.js 가 뜻을 가진 표식을 내보내고 여기서는 그것만 쓴다:
     [data-row] 공고 한 줄 · [data-row-title] 그 줄의 이름 · [data-rows] 줄 묶음
     [data-group] 구획 · [data-group-head] 구획 제목 · [data-selbar] 선택 바
     [data-pane="app"|"source"] 대조 두 칸 · [data-stat] 숫자 카드
     (이미 있던 것) [data-id] [data-pick] [data-sort] [data-f] [data-act]
   ⚠️ 표식을 새로 만들 때는 **화면이 바뀌어도 남을 이름**인지 먼저 묻는다.
      `data-blue-card` 같은 건 모양이라 또 깨진다. */

/* 🔴 **화면이 줄어도 검사가 지키는 '뜻' 은 그대로다** (2026-09-13 · 탭 8개 → 5개).
   양식은 「목록」의 보기 전환으로, 수집망은 「로봇」 안으로, 데이터 품질은 「할 일」 안으로
   들어갔다. 그래서 아래 검사들은 **주장 문장을 한 글자도 안 바꾸고** 가는 길만 바꾼다.
   ⚠️ 검사를 지우지 않았다 — 지우면 그만큼 덜 보는 것이다. */
async function openList(page) {
  await page.click('.tab[data-tab="list"]');
  await page.waitForSelector('#screen-list:not([hidden])');
}
async function gotoForms(page) {
  await openList(page);
  await page.click('[data-lview="forms"]');
  await page.waitForSelector('#screen-list tr[data-form]', { timeout: 5000 }).catch(() => {});
}
/* 🔴 보기 전환('공고'/'양식')은 화면을 옮겨도 남는다 — 앞선 검사가 '양식' 으로 두고 갔으면
   목록 탭만 눌러서는 공고 줄이 없다(실제로 여기서 멈췄다). 공고 보기까지 확실히 간다. */
async function gotoNotices(page) {
  await openList(page);
  await page.click('[data-lview="notices"]');
  await page.waitForSelector('#screen-list [data-row]', { timeout: 5000 }).catch(() => {});
}

const ok = (cond, label, extra = '') => {
  console.log(`${cond ? '✅' : '❌'} ${label}${extra ? ` — ${extra}` : ''}`);
  if (!cond) failed += 1;
};

function serve() {
  return new Promise((res) => {
    const srv = http.createServer((req, rep) => {
      let p = decodeURIComponent(req.url.split('?')[0]);
      if (p === '/') p = '/index.html';
      const file = path.join(DIST, p);
      if (!file.startsWith(DIST) || !fs.existsSync(file)) { rep.writeHead(404); rep.end(); return; }
      rep.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream' });
      rep.end(fs.readFileSync(file));
    });
    srv.listen(PORT, () => res(srv));
  });
}

(async () => {
  /* 🔴 **사람이 미리 준비해야 하는 검사는 관문이 못 된다.** 예전엔 dist 가 없으면 여기서 멈춰,
     이 드라이버를 어떤 워크플로에도 걸 수 없었다 — 그래서 실제로 3항목이 빨간불인 채
     아무도 모르고 방치돼 있었다(2026-09-09 발견). 지금은 **스스로 빌드한다.**
     ⚠️ 늘 새로 빌드한다 — 남아 있는 옛 dist 로 돌면 지금 코드가 아니라 옛 화면을 검사한다. */
  {
    const r = spawnSync('bash', [path.join(ROOT, '_admin/build.sh')], { cwd: ROOT, encoding: 'utf8' });
    if (r.status !== 0) {
      console.error('관리자 화면 빌드 실패 — _admin/build.sh 를 보세요.');
      console.error((r.stderr || '') + (r.stdout || ''));
      process.exit(1);
    }
  }
  if (!fs.existsSync(DIST)) {
    console.error('빌드는 끝났는데 _admin/dist 가 없습니다 — build.sh 의 출력 경로를 보세요.');
    process.exit(1);
  }
  const srv = await serve();
  const browser = await chromium.launch({ executablePath: CHROME });
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });

  const errors = [];
  page.on('pageerror', (e) => errors.push(`PAGEERROR: ${e.message}`));
  /* 🔴 **바깥에서 못 받은 것은 '화면 오류'가 아니다** — 드라이버 일곱이 이미 이 한 줄을 쓴다
     (drive · calendar · chat · essay-ui · explore-sort · personas · apps-manage). 이 파일만
     빠져 있어서, 관리자 화면이 앱1과 같은 서체를 밖에서 받게 되자(2026-09-14) 통신이 막힌
     곳에서 멀쩡한 화면이 빨간불이 됐다.
     ⚠️ 그때 **가짜 CSS 를 물려 주는 가로채기**로 막았었는데 되돌렸다 — 그러면 통신이 되는
     곳(CI·진짜 브라우저)에서도 서체 없이 그려져, 아래 '표가 넘치는가' 같은 **글자 폭에
     기대는 검사**가 실제로 배포되는 화면이 아닌 것을 재게 된다(2026-09-14 코드 리뷰).
     빨간불을 초록으로 바꾸지 않는다는 `onboard-helper.js webfontBanner` 의 방침과도 같다. */
  page.on('console', (m) => {
    if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push(`CONSOLE: ${m.text()}`);
  });
  page.on('dialog', async (d) => { await d.accept(); });

  /* 바깥 요청 가로채기 — 저장소의 진짜 파일로 응답한다 */
  let apiCalls = 0;
  let PAGE_ITEMS = null;   // 화면이 실제로 받은 목록 (아래 raw 가로채기가 채운다)
  let ACT_ITEMS = [];      // 「활동」 탭이 실제로 받은 목록 (2026-09-29)
  let ACT_READ = null;     // 화면이 받은 활동 결과 파일(data/act-read.json) — 배지가 앱과 같은 판정으로 세는지 견준다(2026-11-26)
  const ME = require('../match-engine.js');
  /* 대외활동 유료 확인(2026-11-25) — 「할 일」의 「넘어온 숨김 글」·「둘째 AI 가 넘긴 문제」는 활동 스위치가 켜져야 생긴다. 꺼진 저장소에서도 그 묶음을 재려고
     열려 있는 활동 글 둘에 숨김 표시를 얹어 응답하고(글 수는 그대로), 그 두 글의 기록 파일 둘을 가짜로 준다. 열린 글이 모자라면 검사용 글 둘을 끼운다 */
  const GATE_DAY = (n) => new Date(Date.now() + 9 * 3600e3 + n * 86400e3).toISOString().slice(0, 10);
  const GATE_FX = (() => {
    let items = [];
    try { items = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/activities.json'), 'utf8')).items || []; } catch { /* 없음 */ }
    const open = items.filter((n) => n && n.id && n.url && n.title && !n.hidden && !n.paidGate && (!n.deadline || n.deadline >= GATE_DAY(0))).slice(0, 2);
    if (open.length === 2) return { add: false, held: { id: open[0].id, url: open[0].url, title: open[0].title }, fin: { id: open[1].id, url: open[1].url, title: open[1].title } };
    const mk = (id, title) => ({ id, title, url: `https://example.ac.kr/act/${id}`, kind: '공모전', school: '', host: '검사용', foundAt: GATE_DAY(-3), attachments: [], deadline: GATE_DAY(9) });
    return { add: true, held: mk('verify-gate-held', '검사용 넘어온 숨김 글'), fin: mk('verify-gate-final', '검사용 둘째 AI 가 넘긴 글') };
  })();
  await page.route('https://api.github.com/**', async (route) => {
    apiCalls += 1;
    const u = route.request().url();
    if (u.includes('/compare/')) {
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ahead_by: 3 }) });
    }
    return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ full_name: 'seonju5543-web/hanggonggan' }) });
  });
  /* /owner/repo/<브랜치>/<경로> → 저장소의 그 파일.
     기본 브랜치 이름에 슬래시가 들어 있어(claude/nice-…) 칸 수로 자르면 안 된다. */
  const RAW_PREFIX = '/seonju5543-web/hanggonggan/claude/nice-heisenberg-WESq5/';
  /* 🔴 **일부러 못 읽게 만들 파일** — 맨 끝의 「못 읽은 파일」 절이 채운다.
     그 절이 없으면 늘 비어 있어 아무 영향이 없다(평소 검사는 그대로 돈다). */
  const FORCE_FAIL = new Set();
  /* 원문 링크 손볼 것 (2026-10-04) — 실데이터는 목록 표식·확정 문제가 0건일 수 있다(그게 바라는 상태다).
     그러면 이 절이 조용히 헛돈다 — 검사용으로 넷을 끼워 넣는다: 정식 등록 목록 표식 · 층2 재단 · 소식 목록 표식 · 로봇이 확정한 문제.
     저장소 데이터는 건드리지 않는다. */
  const LFX = {
    regMark: 'https://example.ac.kr/bbs/list.do#n-%EA%B2%80%EC%82%AC%EC%9A%A9',
    badUrl: 'https://example.ac.kr/view.do?seq=990',
    /* ⑥ 넣어 둔 주소인데 로봇이 그 주소도 문제로 확정한 것(열리지 않음) — 그 줄이 학생 이름을 화면과 같게 말하는지 본다(2026-11-16 2차 리뷰) */
    fixBadUrl: 'https://example.ac.kr/view.do?seq=991',
    /* ⑥ 대상 글이 **있는** 넣어 둔 주소인데 로봇이 그 주소를 문제로 확정한 것(로그인 필요) — 그 줄은 학생이 실제로 보는 이름을 말해야 한다.
       위 seq=991 은 대상 글이 없는 열쇠라 '보는 학생이 없다'고 말해야 한다(2026-11-16 3차 리뷰 — 대상 없는 줄이 지은 이름을 학생 화면이라 말했다) */
    fixedRegUrl: 'https://example.ac.kr/view.do?seq=994',
    fixTargetBadUrl: 'https://example.ac.kr/view.do?seq=992',
    newsMark: 'https://news.example.ac.kr/bbs/list.do#n-%EC%86%8C%EC%8B%9D',
    newsFile: 'verify-linkfix-news.json',
    due: new Date(Date.now() + 9 * 3600e3 + 20 * 86400e3).toISOString().slice(0, 10),
    /* 층2 묶음은 마감 가까운 순 앞 30건만 그린다 — 검사용 재단은 오늘 마감으로 맨 앞에 둔다 */
    kosafDue: new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10),
  };
  await page.route('https://raw.githubusercontent.com/**', async (route) => {
    const u = new URL(route.request().url());
    const rel = u.pathname.startsWith(RAW_PREFIX)
      ? u.pathname.slice(RAW_PREFIX.length)
      : u.pathname.split('/').slice(4).join('/');
    if (FORCE_FAIL.has(rel)) return route.fulfill({ status: 500, body: '' });
    const f = path.join(ROOT, rel);
    /* 검사용 준비 카드(아래)의 그림은 저장소에 없다 — 404 가 콘솔 오류로 남지 않게 빈 그림으로 답한다 */
    if (rel.startsWith('insta/pub/verify-insta-1/')) return route.fulfill({ status: 200, contentType: 'image/jpeg', body: '' });
    if (rel === `data/news/${LFX.newsFile}`) {
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ school: '검사용대학교', items: [
        { title: '검사용 소식 목록 표식', url: LFX.newsMark, school: '검사용대학교', campus: '', foundAt: '2026-10-03', postId: '77' }] }) });
    }
    if (rel === 'collector/act-read-review.json') return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ updatedAt: GATE_DAY(0), items: {}, gateHeld: { [GATE_FX.held.id]: 'no-source' } }) });
    if (rel === 'collector/act-final-review.json') return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ updatedAt: GATE_DAY(0), items: { [GATE_FX.fin.id]: { summary: '검사용 요약', changes: [],
      problems: [{ kind: 'pdf-broken', doc: '검사용 요강.hwp', reason: '앱에 올렸던 공고문·안내문 사본 「검사용 요강.hwp」의 변환이 잘못됐습니다.', check: '원본 첨부를 열어 확인해 주세요.' }] } } }) });
    if (!f.startsWith(ROOT) || !fs.existsSync(f)) return route.fulfill({ status: 404, body: '' });
    let body = fs.readFileSync(f, 'utf8');
    /* 🔴 검수 대기가 0건이면 '컨펌 작업대'와 '다중 선택' 검사가 **조용히 사라진다**
       (2026-08-14에 실제로 그렇게 됐다 — 밀린 105건을 전부 검수하자 두 항목이 실패했다).
       검수 대기 0건은 우리가 바라는 상태이므로, 그때도 그 기능이 살아 있는지는 확인해야 한다.
       그래서 **검사용 대기 공고를 끼워 넣는다.** 저장소 데이터는 건드리지 않는다.
       🔴 마감 전 대기 공고가 **6건**이 되게 채운다(2026-10-04 로봇·도구 점검 admin-F1) — 「많이 지울 때 숫자 확인」 검사가
          6건을 골라야 하는데, 실데이터 건수에 기대면 검수를 다 끝낸 날 조용히 사라진다(위와 같은 유형). */
    if (rel === 'data/registered.json') {
      const db = JSON.parse(body);
      const todayF = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
      const openAuto = db.items.filter((x) => x.auto && !(x.deadline && x.deadline < todayF)).length;
      if (openAuto < 6) {
        for (let n = 1; n <= 6 - openAuto; n += 1) db.items.push({
          id: `verify-pending-${n}`, name: `검사용 대기 공고 ${n}`, type: '교외',
          provider: '검사용', amount: '금액 원문 확인', amountValue: 0,
          /* 마감을 가깝게 둔다 — '마감 임박만 고르기'가 실제로 여러 건을 잡는지 봐야 하므로 */
          deadline: new Date(Date.now() + 9 * 3600e3 + n * 86400e3).toISOString().slice(0, 10),
          period: '접수 기간 원문 확인',
          summary: '검사 드라이버가 끼워 넣은 항목입니다(저장소에는 없습니다).',
          documents: ['원문 공고에서 확인'], eligibility: { selective: true },
          noForm: '검사용', auto: true, attachments: [],
          sourceUrl: `https://example.ac.kr/view.do?seq=${900 + n}`,
          sourceKind: 'auto', listedAt: '2026-08-14',
        });
        body = JSON.stringify(db);
      }
      /* 🔴 **이 기능이 성공하면 그 기능을 재는 검사가 조용해진다** (2026-09-18 코드 리뷰).
         「금액을 로봇이 못 읽은 공고」·「마감을 로봇이 못 읽은 공고」 두 절은 그런 공고가
         0건이면 항목 대부분을 건너뛴다 — 그런데 0건은 **우리가 바라는 상태**다. 그러면
         만원→원 변환·자릿수 천장·파생 예고를 누가 깨뜨려도 초록불이 된다(위 검수 대기와 같은 유형).
         그래서 **조건 없이** 픽스처를 끼워 넣는다. 저장소 데이터는 건드리지 않는다. */
      {
        const db2 = JSON.parse(body);
        const future = new Date(Date.now() + 9 * 3600e3 + 30 * 86400e3).toISOString().slice(0, 10);
        const base = {
          type: '교외', provider: '검사용', summary: '검사 드라이버가 끼워 넣은 항목입니다(저장소에는 없습니다).',
          documents: ['원문 공고에서 확인'], eligibility: { selective: true },
          noForm: '검사용', attachments: [], sourceKind: 'auto', listedAt: '2026-09-01',
        };
        for (const n of [1, 2]) db2.items.push({
          ...base, id: `verify-noamount-${n}`, name: `검사용 금액 미확인 공고 ${n}`,
          amount: '금액 원문 확인', amountValue: 0, deadline: future, period: '접수 기간 원문 확인',
          sourceUrl: `https://example.ac.kr/view.do?seq=${950 + n}`,
        });
        db2.items.push({
          ...base, id: 'verify-nodeadline-1', name: '검사용 마감 미확인 공고',
          amount: '100만원', amountValue: 1000000, period: '접수 기간 원문 확인',
          sourceUrl: 'https://example.ac.kr/view.do?seq=953',
        });
        /* 원문 링크 손볼 것 — 목록 표식 1 · 로봇이 확정한 문제 1 (마감·금액은 채워 다른 '적는 자리'에 끼지 않게) */
        db2.items.push({
          ...base, id: 'verify-linkfix-reg', name: '검사용 목록 표식 공고', amount: '100만원', amountValue: 1000000,
          deadline: LFX.due, period: '접수 기간 원문 확인', sourceUrl: LFX.regMark, boardTitle: '검사용 목록 표식 공고',
        }, {
          ...base, id: 'verify-linkfix-bad', name: '검사용 확정 문제 공고', amount: '100만원', amountValue: 1000000,
          deadline: LFX.due, period: '접수 기간 원문 확인', sourceUrl: LFX.badUrl,
        }, {
          ...base, id: 'verify-linkfix-fixed', name: '검사용 넣어 둔 주소 공고', amount: '100만원', amountValue: 1000000,
          deadline: LFX.due, period: '접수 기간 원문 확인', sourceUrl: LFX.fixedRegUrl,
        });
        /* 이중수혜 칸 (2026-12-22) — 「중복 가능」·「범위 모름」 공고가 실데이터에서 다 닫혀도 아래 검사가 조용해지지 않게 끼워 넣는다.
           값의 꼴은 로봇(parse-amount exclusivityFrom)이 쓰는 그대로 */
        db2.items.push({
          ...base, id: 'verify-excl-allowed', name: '검사용 중복 가능 공고', amount: '100만원', amountValue: 1000000,
          deadline: future, period: '접수 기간 원문 확인', sourceUrl: 'https://example.ac.kr/view.do?seq=961',
          exclusivity: { kind: 'allowed', scope: 'external', raw: '본 장학금은 타 장학금과 중복지원 가능합니다' },
        }, {
          ...base, id: 'verify-excl-unspec', name: '검사용 범위 모름 공고', amount: '100만원', amountValue: 1000000,
          deadline: future, period: '접수 기간 원문 확인', sourceUrl: 'https://example.ac.kr/view.do?seq=962',
          exclusivity: { kind: 'forbidden', scope: 'unspecified', raw: '당해연도 내 동일인 중복 지급 불가' },
        });
        body = JSON.stringify(db2);
      }
      PAGE_ITEMS = JSON.parse(body).items;   // 화면이 실제로 받은 목록 — 아래 건수 비교는 전부 이걸 기준으로 한다
    }
    /* 인스타 — 게시 대기가 0건이면 '게시·카드 보기' 검사가 조용히 사라진다(위 검수 대기와 같은 유형).
       검사용 준비 카드를 끼워 넣는다. 저장소 장부는 건드리지 않는다. */
    /* 대외활동·공모전 (2026-09-29) — 첫 수집 전에는 파일이 비어 있어 「활동」 탭 검사가 조용히 사라진다.
       검사용 글 3건(숨긴 글 1건 포함)을 끼워 넣는다. 저장소 데이터는 건드리지 않는다. */
    if (rel === 'data/activities.json') {
      const db = JSON.parse(body);
      db.items = db.items || [];
      if (!db.items.length) {
        db.items.push(
          { title: '검사용 해외봉사단 모집', url: 'https://example.ac.kr/act/1', kind: '대외활동', school: '한국외국어대학교', campus: '', foundAt: '2026-09-28', attachments: [], deadlineHint: '신청기간 : 10.1 ~ 10.15' },
          { title: '검사용 아이디어 공모전', url: 'https://example.ac.kr/act/2', kind: '공모전', school: '경희대학교', campus: '', foundAt: '2026-09-27', attachments: [] },
          { title: '검사용 숨긴 글', url: 'https://example.ac.kr/act/3', kind: '대외활동', school: '', host: '검사용', foundAt: '2026-09-26', attachments: [], hidden: true, hiddenBy: '관리자 2026-09-29' },
        );
        body = JSON.stringify(db);
      }
      if (GATE_FX.add) db.items.push({ ...GATE_FX.held }, { ...GATE_FX.fin });
      for (const n of db.items) if (n && (n.id === GATE_FX.held.id || n.id === GATE_FX.fin.id)) n.paidGate = GATE_DAY(-3);
      body = JSON.stringify(db);
      ACT_ITEMS = JSON.parse(body).items;
    }
    if (rel === 'data/act-read.json') { try { ACT_READ = JSON.parse(body); } catch { ACT_READ = null; } }
    if (rel === 'data/kosaf-open.json') {
      const db = JSON.parse(body);
      db.items = (db.items || []).concat([{ code: 'verify0001', org: '검사용재단', name: '검사용 재단 장학금', kind: '기타', due: LFX.kosafDue,
        home: 'https://verify-found.or.kr', fields: {}, files: [] }]);
      body = JSON.stringify(db);
    }
    if (rel === 'data/link-check.json') {
      const db = JSON.parse(body);
      db.bad = { ...(db.bad || {}), [LFX.badUrl]: { v: 'other', at: '2026-10-03' }, [LFX.fixBadUrl]: { v: 'gone', at: '2026-10-03' }, [LFX.fixTargetBadUrl]: { v: 'login', at: '2026-10-03' } };
      body = JSON.stringify(db);
    }
    if (rel === 'data/link-fixes.json') {
      const db = JSON.parse(body);
      db.fix = { ...(db.fix || {}), 'id:verify-linkfix-gone': { url: LFX.fixBadUrl, by: '검사', at: '2026-10-03', title: '검사용 넣어 둔 주소' },
        'id:verify-linkfix-fixed': { url: LFX.fixTargetBadUrl, by: '검사', at: '2026-10-03', title: '검사용 넣어 둔 주소(대상 있음)' } };
      body = JSON.stringify(db);
    }
    if (rel === 'data/news/index.json') {
      const db = JSON.parse(body);
      db.files = { ...(db.files || {}), 검사용대학교: { file: LFX.newsFile, count: 1 } };
      body = JSON.stringify(db);
    }
    if (rel === 'insta/seen.json') {
      const db = JSON.parse(body);
      db.prepared = db.prepared || [];
      if (!db.prepared.some((x) => x.status === 'prepared')) db.prepared.push({
        status: 'prepared', code: 'verify-insta-1', org: '검사용', name: '검사용 카드', due: new Date(Date.now() + 9 * 3600e3 + 5 * 86400e3).toISOString().slice(0, 10),
        tplNo: 1, dir: 'insta/pub/verify-insta-1', at: '2026-09-12', cards: 4 });
      body = JSON.stringify(db);
    }
    return route.fulfill({ status: 200, contentType: 'application/json', body });
  });

  /* 푸시 발송 서버 — 이 샌드박스는 workers.dev에 닿지 못한다(프록시 차단).
     흉내 내 주지 않으면 콘솔에 연결 실패가 찍혀 '오류 없음' 검사가 깨진다.
     제품은 못 닿을 때 정직한 안내를 띄우므로 결함이 아니다(그 경로도 아래에서 확인한다). */
  await page.route('https://handaejang-push.seonju5543.workers.dev/**', (route) => route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify({ ok: true, configured: true, step: 'idle', lastError: null, subs: 2 }),
  }));

  await page.goto(`http://localhost:${PORT}/`, { waitUntil: 'domcontentloaded' });

  /* ① 잠금 — 열쇠 전에는 데이터가 하나도 없어야 한다 */
  ok(await page.isVisible('#gate'), '입장 화면이 먼저 뜬다');
  ok(await page.isHidden('#app'), '열쇠 전에는 본 화면이 숨겨져 있다');
  const leaked = await page.evaluate(() => document.body.innerText);
  ok(!/정식 등록 \d/.test(leaked) && !/검수 전 \d/.test(leaked),
    '열쇠 전에는 운영 현황 숫자가 전혀 보이지 않는다');

  /* 열쇠가 틀리면 못 들어간다 */
  await page.route('https://api.github.com/repos/seonju5543-web/hanggonggan',
    (r) => r.fulfill({ status: 401, contentType: 'application/json', body: '{}' }), { times: 1 });
  await page.fill('#gate-key', 'bad-key');
  await page.click('#gate-enter');
  await page.waitForTimeout(600);
  ok(await page.isVisible('#gate'), '열쇠가 틀리면 입장하지 못한다',
    (await page.textContent('#gate-msg')).trim());
  errors.length = 0;   // 위에서 일부러 낸 401은 오류로 세지 않는다

  /* ② 올바른 열쇠로 입장 — 만료일 칸은 일부러 비운다(아래 「할 일」이 '모른다'를 말하는지 본다) */
  const gateHadExpiry = await page.isVisible('#gate-expires');
  await page.fill('#gate-key', 'github_pat_testtoken');
  await page.click('#gate-enter');
  await page.waitForSelector('#app:not([hidden])', { timeout: 15000 });
  ok(true, '올바른 열쇠로 입장');
  ok(apiCalls > 0, '열쇠를 GitHub에 실제로 확인한다 (흉내가 아님)');
  const apiCallsBeforeExpiry = apiCalls;

  const regFile = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/registered.json'), 'utf8'));
  /* 화면이 받은 목록으로 비교한다 — 검사용 대기 공고를 끼워 넣었을 수 있다(위 참조).
     파일로 비교하면 끼워 넣은 만큼 건수가 어긋나 멀쩡한 화면이 실패로 읽힌다. */
  const reg = { ...regFile, items: PAGE_ITEMS || regFile.items };
  const forms = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/forms.json'), 'utf8'));
  const total = reg.items.length;
  /* '검수 전'은 자동 등록분 중 **아직 마감되지 않은 것**이다.
     마감이 지난 것은 이미 학생에게 의미가 없으므로 '마감·종료'로 간다 (화면의 statusOf와 같은 기준). */
  const TODAY = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
  /* 🔴 화면의 statusOf 와 **같은 기준**으로 센다 — 마감이 지난 자동 등록분은 '검수 전'이 아니라
     '마감·종료'다. 예전엔 가로채기 안에서 `.filter((x) => x.auto)` 로만 세어 마감분까지 넣었고,
     그 값이 늘 채워져 아래 마감 조건은 **한 번도 실행되지 않는 죽은 줄**이었다. 그래서 마감된
     자동 등록분이 하나라도 생기는 날 이 검사가 앱을 탓하며 빨간불이 됐다(실제로 4건이 되자 그랬다). */
  const autoN = reg.items.filter((x) => x.auto && !(x.deadline && x.deadline < TODAY)).length;

  /* ③ 6개 화면 */
  const todoText = await page.textContent('#screen-todo');
  ok(/오늘 할 일/.test(todoText), '① 오늘 할 일 화면이 그려진다');
  ok(todoText.includes(String(autoN)), '① 검수 전 건수가 실제 데이터와 같다', `검수 전 ${autoN}건`);

  /* ①-열쇠 만료 (2026-09-16 · 백로그 F-4) — GitHub 은 만료일을 안 알려 주므로 사람이 적어 둔 날을 센다.
     🔴 안 적어 두었으면 '모른다' 카드가 **할 일**에 올라와야 한다 — 조용한 초록이면 만료를 컨펌이
        죽는 날에나 안다. 적어 두면 남은 날을 세고, 열쇠를 지우면 날짜도 같이 사라진다(맨 끝 검사). */
  {
    ok(gateHadExpiry, '입장 화면에 열쇠 만료일 칸이 있다 (선택)');
    const card = page.locator('#screen-todo [data-stat]', { hasText: '관리자 열쇠' }).first();
    ok(await card.count() === 1, '만료일을 안 적어 두면 「할 일」에 열쇠 카드가 올라온다');
    ok(await card.count() === 1 && /만료일을 안 적어 두었습니다/.test(await card.textContent()),
      '  카드가 「모른다」고 말한다 (지어내지 않는다)');
    const TEN = new Date(Date.now() + 9 * 3600e3 + 10 * 864e5).toISOString().slice(0, 10);
    /* 🔴 칸이 없으면 fill 이 시간초과로 **드라이버를 통째로 죽인다** — 그러면 뒤 항목 190개가 못 돈다.
       없을 때는 이 항목만 빨간불로 적고 지나간다(카드를 빼고 돌려 실제로 그렇게 죽는 것을 봤다). */
    if (await page.locator('#todo-key-expires').count()) {
      await page.fill('#todo-key-expires', TEN);
      await page.click('#todo-key-save');
      await page.waitForTimeout(200);
    } else ok(false, '  카드에 만료일을 적는 칸이 있다');
    const card2 = page.locator('#screen-todo [data-stat]', { hasText: '관리자 열쇠' }).first();
    ok(/10일/.test(await card2.textContent()), '  만료일을 적어 두면 남은 날을 센다', (await card2.textContent()).trim().slice(0, 60));
    ok(/임박/.test(await card2.textContent()), '  14일 안이면 임박이라고 부른다');
    const where = await page.evaluate(() => ({
      s: sessionStorage.getItem('handaejang.admin.key.expires'), l: localStorage.getItem('handaejang.admin.key.expires'),
      keyS: !!sessionStorage.getItem('handaejang.admin.key'),
    }));
    ok(where.s === TEN && !where.l && where.keyS, '  만료일은 열쇠가 있는 곳(이번엔 세션)에 같이 산다', JSON.stringify(where));
    ok(apiCalls === apiCallsBeforeExpiry, '  적어 두는 일은 저장소에 아무것도 보내지 않는다');
    /* 멀리 두면 정상 띠로 접힌다 — 카드가 아니라 아래 정상 목록에 이름만 */
    const FAR = new Date(Date.now() + 9 * 3600e3 + 80 * 864e5).toISOString().slice(0, 10);
    if (await page.locator('#todo-key-expires').count()) {
      await page.fill('#todo-key-expires', FAR);
      await page.click('#todo-key-save');
      await page.waitForTimeout(200);
    }
    const strip = await page.locator('#screen-todo .allclear').count()
      ? await page.textContent('#screen-todo .allclear') : '';
    ok(await page.locator('#screen-todo [data-stat]', { hasText: '관리자 열쇠' }).count() === 0
      && /관리자 열쇠/.test(strip),
      '  80일 남았으면 카드가 아니라 정상 띠에 접힌다');
  }

  await gotoNotices(page);   /* 🔴 보기 전환이 '양식' 으로 남아 있을 수 있다 — 공고 보기까지 확실히 간다 */
  const rows = await page.locator('#screen-list [data-row]').count();
  ok(rows === total, '② 공고 전체가 조건 없이 전부 보인다', `${rows}/${total}건`);

  await page.click('.tab[data-tab="review"]');
  await page.waitForSelector('#screen-review:not([hidden])');
  const revRows = await page.locator('#screen-review [data-row]').count();
  ok(revRows === autoN, '③ 컨펌 작업대에 검수 전 공고만 온다', `${revRows}건`);

  /* 미등록 피드 — 이미 등록한 공고가 '아직 등록 안 함'으로 다시 올라오면 안 된다
     (주소 정규화가 수집기와 갈라지면 같은 공고를 두 번 등록하게 된다) */
  const unreg = await page.evaluate(() => {
    const api = window.__admin;
    const regKeys = new Set(api.D.reg.map((x) => x.sourceUrl).filter(Boolean));
    const list = [...document.querySelectorAll('#screen-review a.btn[href]')].map((a) => a.href);
    return { shown: list.length, overlap: list.filter((u) => regKeys.has(u)).length };
  });
  ok(/수집됐지만 아직 등록 안 한 공고/.test(await page.textContent('#screen-review')),
    '③ 미등록 피드가 함께 보인다');
  ok(unreg.overlap === 0, '③ 이미 등록한 공고가 미등록으로 다시 올라오지 않는다',
    `표시 ${unreg.shown}건 · 중복 ${unreg.overlap}건`);

  await gotoForms(page);
  const formRows = await page.locator('#screen-list tr[data-form]').count();
  ok(formRows === Object.keys(forms.templates).length, '④ 양식 목록이 전부 보인다', `${formRows}종`);

  await page.click('.tab[data-tab="robots"]');
  await page.waitForSelector('#screen-robots:not([hidden])');
  ok(/수집망/.test(await page.textContent('#screen-robots')), '⑤ 수집망 화면이 그려진다');

  await page.click('.tab[data-tab="todo"]');
  await page.waitForSelector('#screen-todo:not([hidden])');
  ok(/데이터 품질/.test(await page.textContent('#screen-todo')), '⑥ 데이터 품질 화면이 그려진다');

  /* 줄마다 같은 말을 되풀이하지 않는다 (2026-09-13)
     🔴 실측: 「컨펌 작업대」 14줄이 전부 '검수 전' 이었고, 10줄이 '마감일 없음' 을
     배지와 오른쪽 칸에 **두 번** 달고 있었다. 줄마다 다른 것은 제목뿐인데 같은 말이
     줄 수만큼 반복돼 정작 제목이 묻혔다. */
  {
    await page.click('.tab[data-tab="review"]');
    await page.waitForSelector('#screen-review:not([hidden])');
    const rep = await page.evaluate(() => {
      const rows = [...document.querySelectorAll('#screen-review [data-row]')];
      const n = rows.length;
      const withStatus = rows.filter((r) => /검수 전/.test(r.textContent)).length;
      const twice = rows.filter((r) => (r.textContent.match(/마감일 없음/g) || []).length > 1).length;
      return { n, withStatus, twice };
    });
    ok(rep.n >= 3 && rep.withStatus === 0,
      '전부 같은 상태면 줄마다 되풀이하지 않는다', `${rep.n}줄 중 상태를 되풀이한 줄 ${rep.withStatus}`);
    ok(/이 목록은 전부/.test(await page.textContent('#screen-review')),
      '대신 머리줄에 한 번 적는다');
    ok(rep.twice === 0, "한 줄 안에서 '마감일 없음' 을 두 번 말하지 않는다", `${rep.twice}줄`);
  }

  /* ⑥-2 같은 원인을 한 줄로 묶는다 (2026-09-13)
     🔴 실측으로 경고 11건 = 서로 다른 원인 2개였고, 그중 하나가 10건이었다.
     예전에는 한 글자도 안 다른 같은 문장이 열 줄을 채웠다. */
  {
    const q = await page.textContent('#screen-todo');
    const groups = await page.locator('#screen-todo [data-pgroup]').count();
    /* 규칙을 베끼지 않고 원본을 불러 센다 — 화면이 쓰는 것과 같은 파일이다 */
    const { checkEntry } = require('./entry-rules.cjs');
    const formIdSet = new Set(Object.keys(forms.templates));
    const warnN = reg.items.reduce((n, it) => n + (checkEntry(it, { formIds: formIdSet }) || []).length, 0);
    ok(groups > 0 && groups < warnN,
      '같은 원인은 한 줄로 묶는다', `원인 ${groups}가지 / 지적 ${warnN}건`);
    ok(await page.locator('#screen-todo [data-fixrun]').count() >= 1,
      '로봇이 고칠 수 있는 원인에는 그 자리에 버튼이 있다');
    /* 🔴 코드 지식이 없는 개발자가 읽는 화면이다 — 파일 이름과 push 를 시키지 않는다 */
    ok(!/run-[a-z-]+\.txt|수정 후 push|git |커밋/.test(q),
      "화면이 '파일을 고쳐서 push 하라'고 시키지 않는다");
    /* 0건은 카드로 자리를 먹지 않는다 — 두 화면에 같은 규칙이 적용되는지 본다 */
    for (const [tab, name] of [['todo', '오늘 할 일'], ['todo', '할 일(데이터 품질 포함)']]) {
      await page.click(`.tab[data-tab="${tab}"]`);
      await page.waitForSelector(`#screen-${tab}:not([hidden])`);
      const zero = await page.evaluate((t) => [...document.querySelectorAll(`#screen-${t} [data-stat] .v`)]
        .filter((el) => el.textContent.trim() === '0').length, tab);
      ok(zero === 0, `${name} — 0건은 카드로 자리를 먹지 않는다`);
    }
    await page.click('.tab[data-tab="todo"]');
  await page.waitForSelector('#screen-todo:not([hidden])');
  }

  /* ⑦ 인스타 (2026-09-12) — 게시 대기 · 판형 번호 · 트랙션 · 댓글이 한 화면에 */
  await page.click('.tab[data-tab="insta"]');
  await page.waitForSelector('#screen-insta:not([hidden])');
  const igText = await page.textContent('#screen-insta');
  ok(/게시 대기/.test(igText) && /트랙션/.test(igText) && /댓글/.test(igText) && /판형/.test(igText),
    '⑦ 인스타 화면에 게시 대기·판형·트랙션·댓글 구획이 다 있다');
  const igTpls = JSON.parse(fs.readFileSync(path.join(ROOT, 'insta/templates.json'), 'utf8')).templates;
  const igTplCards = await page.locator('#screen-insta .ig-tpl-card').count();
  ok(igTplCards === igTpls.length, '⑦ 판형이 번호 전부 보인다', `${igTplCards}/${igTpls.length}벌`);
  for (const t of igTpls) ok(igText.includes(`${t.no}번 ${t.name}`), `⑦ ${t.no}번 ${t.name} 이 번호와 함께 적힌다`);
  const igRows = await page.locator('#screen-insta [data-ig-publish]').count();
  ok(igRows >= 1, '⑦ 게시 대기 카드에 게시 버튼이 있다', `${igRows}건`);
  /* 게시 버튼은 바로 쏘지 않고 **한 번 더 묻는다** — 되돌릴 수 없는 일이다 */
  const apiBefore = apiCalls;
  await page.locator('#screen-insta [data-ig-publish]').first().click();
  await page.waitForSelector('#sheet:not([hidden])');
  ok(/인스타에 게시/.test(await page.textContent('#sheet')), '⑦ 게시 버튼이 먼저 확인 시트를 연다');
  ok(apiCalls === apiBefore, '⑦ 확인 전에는 워크플로를 깨우지 않는다');
  await page.click('#sheet [data-close]');
  await page.waitForSelector('#sheet', { state: 'hidden' });
  /* 카드 보기 시트 — 그림 줄 + 캡션 자리 */
  await page.locator('#screen-insta [data-ig-view]').first().click();
  await page.waitForSelector('#sheet:not([hidden])');
  ok(await page.locator('#sheet .ig-strip').count() === 1 && await page.locator('#sheet #ig-caption').count() === 1,
    '⑦ 카드 보기 시트에 그림 줄과 캡션이 있다');
  await page.click('#sheet [data-close]');
  await page.waitForSelector('#sheet', { state: 'hidden' });
  /* 판형 고르기 — 관리자 화면의 step 글자가 워크플로 선택지와 같은가는 verify-insta C11 이 본다 */
  const igSel = await page.locator('#screen-insta select.ig-tpl').first().locator('option').count();
  ok(igSel === igTpls.length, '⑦ 판형 고르기에 번호가 전부 있다', `${igSel}개`);

  /* 지원 자격 미확보 — 고치는 자리는 상세에 있었는데 **몇 건인지 세는 자리가 없어서**
     76건이 밀려 있어도 화면이 조용했다(2026-08-12). 학생 앱과 같은 칸으로 센다. */
  const noEligN = reg.items.filter((x) => !(x.eligibilityLines || []).length && !x.eligibilityVerified).length;
  const eligCard = await page.locator('#screen-todo [data-stat]', { hasText: '지원 자격 미확보' }).first().textContent();
  ok(/지원 자격 미확보/.test(eligCard || ''), '⑥ 지원 자격 미확보 건수를 센다');
  ok((eligCard || '').includes(String(noEligN)), '⑥ 그 건수가 실제 데이터와 같다', `${noEligN}건`);

  /* ④ 원문 대조 */
  await gotoNotices(page);   /* 🔴 보기 전환이 '양식' 으로 남아 있을 수 있다 — 공고 보기까지 확실히 간다 */
  const withExcerpt = reg.items.find((x) => (x.excerpts || []).length);
  if (withExcerpt) {
    /* 🔴 **화면을 정해서 집는다.** 「할 일」이 데이터 품질을 품으면서 같은 공고 줄이
       접힌 <details> 안에도 생겼고, 화면을 안 정하면 그 **안 보이는 줄**을 집어 멈춘다
       (실제로 여기서 멈췄다). 보고 있는 화면 안에서 찾는다. */
    await page.click(`#screen-list [data-row][data-id="${withExcerpt.id}"]`);
    await page.waitForSelector('#sheet:not([hidden])');
    const sheet = await page.textContent('#sheet');
    ok(sheet.includes('앱1에 나가는 내용'), '원문 대조 — 왼쪽에 앱1 내용');
    ok(sheet.includes('공고 원문'), '원문 대조 — 오른쪽에 공고 원문');
    ok(sheet.includes(withExcerpt.excerpts[0].slice(0, 20)), '원문 발췌가 그대로 표시된다');
    const editable = await page.locator('#sheet [data-ed]').count();
    ok(editable >= 10, '상세에서 바로 고칠 수 있다', `${editable}개 항목`);
    await page.click('#sheet [data-close]');
  } else {
    ok(false, '원문 발췌가 있는 공고를 찾지 못함');
  }

  /* ④-1a 코드 리뷰가 잡은 일곱 (2026-09-13) — 전부 내가 전면 교체하며 만든 것이다.
     되돌아오면 빨간불이 뜨게 못 박는다. */
  {
    /* ① 화면이 사라진 곳을 가리키는 버튼 → 누르면 **빈 화면**(오류도 안 난다) */
    await page.click('.tab[data-tab="todo"]');
    await page.waitForSelector('#screen-todo:not([hidden])');
    const goTargets = await page.evaluate(() => [...document.querySelectorAll('#app [data-go]')]
      .map((b) => b.dataset.go));
    const known = ['todo', 'review', 'list', 'robots', 'insta', 'activities'];
    ok(goTargets.every((g) => known.includes(g)),
      '화면으로 보내는 버튼이 전부 살아 있는 화면을 가리킨다', goTargets.join(',') || '없음');
    /* 그리고 모르는 이름이 와도 갇히지 않는다 */
    const survived = await page.evaluate(() => {
      const el = document.createElement('button');
      el.dataset.go = '없는화면';
      document.getElementById('screen-todo').appendChild(el);
      el.click();
      const v = [...document.querySelectorAll('section.screen')].filter((x) => !x.hidden).length;
      el.remove();
      return v;
    });
    ok(survived >= 1, '모르는 화면 이름을 눌러도 빈 화면에 갇히지 않는다', `보이는 화면 ${survived}개`);

    /* ② 같은 id 가 둘이면 byId 가 첫 번째만 집어, 누른 버튼 아래는 빈 채로 남는다 */
    await page.click('.tab[data-tab="robots"]');
    await page.waitForSelector('#screen-robots:not([hidden])');
    const dupIds = await page.evaluate(() => {
      const seen = {}, dup = [];
      document.querySelectorAll('#app [id]').forEach((el) => {
        if (seen[el.id]) dup.push(el.id); else seen[el.id] = 1;
      });
      return [...new Set(dup)];
    });
    ok(dupIds.length === 0, '화면 안에 같은 id 가 두 번 나오지 않는다', dupIds.join(',') || '없음');

    /* ⑦ 성공이 '못 읽음' 과 같은 색으로 보이면 안 된다 */
    const pillGood = await page.evaluate(() => {
      const el = document.createElement('span');
      el.className = 'pill good'; el.textContent = 'x';
      document.body.appendChild(el);
      const c = getComputedStyle(el).backgroundColor;
      el.remove();
      const p2 = document.createElement('span');
      p2.className = 'pill'; p2.textContent = 'x';
      document.body.appendChild(p2);
      const base = getComputedStyle(p2).backgroundColor;
      p2.remove();
      return { c, base };
    });
    ok(pillGood.c !== pillGood.base, "'성공' 알약이 보통 알약과 다른 색이다", pillGood.c);

    /* ⑤ 모아 둔 수정을 시트가 보여 준다 — 안 보이면 다음 저장이 옛 값으로 덮어쓴다 */
    await gotoNotices(page);
    const tid = await page.evaluate(() => window.__admin.D.reg[0].id);
    await page.click(`#screen-list [data-row][data-id="${tid}"]`);
    await page.waitForSelector('#sheet:not([hidden])');
    await page.fill('#sheet [data-ed="note"]', '리뷰 확인용 메모');
    await page.click('#sheet [data-act="save"]');
    await page.waitForTimeout(300);
    await page.click(`#screen-list [data-row][data-id="${tid}"]`);
    await page.waitForSelector('#sheet:not([hidden])');
    const shown = await page.inputValue('#sheet [data-ed="note"]');
    ok(shown === '리뷰 확인용 메모', '다시 열면 모아 둔 수정이 그대로 보인다', shown.slice(0, 20));
    await page.click('#sheet [data-close]');
    await page.click('[data-act="flush-drop"]');
    await page.waitForTimeout(200);
  }

  /* ⑤-2 이중수혜 칸은 **지금 값을 사실대로** 보이고, 안 건드리면 안 바꾼다 (2026-12-22).
     🔴 예전: 「범위 모름」(unspecified)은 고르기 칸에 자리가 없어 「정하지 않음」으로 떠, 다른 칸만 고쳐 저장해도 이중수혜 칸을 지우는 줄이 생겼다 ·
        「중복 가능」(allowed)은 범위만 보고 「교외 전부 중복 불가」가 골라져 떠, 저장하면 **중복 불가로 뒤집혔다**(교외 장학금 받는 학생에게 틀린 미달).
     공고는 드라이버가 끼워 넣은 두 건(verify-excl-*) · 바뀌는 칸은 화면이 아니라 Node 에서 공용 원본(tools/edit-diff.mjs)으로 센다 */
  {
    const { diffPatch: dpx } = await import(require('node:url').pathToFileURL(path.join(ROOT, 'tools/edit-diff.mjs')).href);
    const openOne = async (id) => {
      await gotoNotices(page);
      await page.fill('#f-q', id);
      await page.waitForTimeout(400);
      await page.click(`#screen-list [data-row][data-id="${id}"]`);
      await page.waitForSelector('#sheet:not([hidden])');
    };
    const pick = () => page.$eval('#sheet [data-ex-scope]', (s) => ({ v: s.value, t: (s.options[s.selectedIndex] || {}).textContent || '', all: [...s.options].map((o) => o.value) }));
    const rowsOf = async (id) => {
      const patch = await page.evaluate((x) => window.__admin.pendingMap().get(x), id);
      return { patch, keys: dpx((PAGE_ITEMS || []).find((it) => it.id === id) || {}, patch || {}).map((d) => d.key) };
    };
    /* ① 중복 가능 — 「지금 값 그대로」로 뜨고 그대로 저장하면 이중수혜를 보내지 않는다 */
    await openOne('verify-excl-allowed');
    const a = await pick();
    ok(a.v === 'keep' && /중복 가능/.test(a.t), "「중복 가능」 공고는 이중수혜 칸이 '지금 값 그대로 — 중복 가능 …'으로 뜬다 (「중복 불가」가 골라져 뜨지 않는다)", JSON.stringify(a));
    await page.click('#sheet [data-act="save"]');
    await page.waitForTimeout(300);
    const ra = await rowsOf('verify-excl-allowed');
    ok(!!ra.patch && !('exclusivity' in ra.patch) && !ra.keys.includes('exclusivity'), '  그대로 저장하면 이중수혜 칸을 안 보낸다 — 「중복 불가」로 뒤집히지 않는다', JSON.stringify(ra.patch && ra.patch.exclusivity));
    /* 근거 문장만 고치면 조용히 버리지 않고 막힌 줄로 보인다(화면에서 정하지 않는 값) */
    await openOne('verify-excl-allowed');
    await page.fill('#sheet [data-ex-raw]', '본 장학금은 타 장학금과 중복지원 가능합니다 (고침)');
    await page.click('#sheet [data-act="save"]');
    await page.waitForTimeout(300);
    const pa2 = await page.evaluate((x) => window.__admin.pendingMap().get(x), 'verify-excl-allowed');
    const blk = dpx((PAGE_ITEMS || []).find((it) => it.id === 'verify-excl-allowed') || {}, pa2 || {}).find((d) => d.key === 'exclusivity');
    ok(!!(blk && blk.block && pa2.exclusivity.kind === 'allowed'), "  「지금 값 그대로」에서 근거 문장만 고치면 막힌 줄로 보인다 (조용히 버리지도 「중복 불가」로 바꾸지도 않는다)", JSON.stringify(blk && blk.block));
    /* ② 범위 모름 — 그 값이 골라져 뜨고 그대로 저장하면 바뀌는 칸이 없다 */
    await openOne('verify-excl-unspec');
    const u = await pick();
    ok(u.v === 'unspecified' && u.all.includes('unspecified') && /원문에 없음/.test(u.t), "「범위 모름」 공고는 그 값('…원문에 없음')이 골라져 뜬다 (「정하지 않음」으로 뜨지 않는다)", JSON.stringify(u));
    await page.click('#sheet [data-act="save"]');
    await page.waitForTimeout(300);
    const ru = await rowsOf('verify-excl-unspec');
    ok(!!ru.patch && 'exclusivity' in ru.patch && !ru.keys.includes('exclusivity'), '  그대로 저장하면 이중수혜 줄이 안 생긴다 (칸을 지우지 않는다)', JSON.stringify(ru.keys));
    /* ③ 다른 범위를 고를 수 있다 — 범위 모름으로 바꾸는 줄의 「바뀐 뒤」가 사실대로 나간다 */
    await openOne('verify-excl-allowed');
    /* 고를 자리가 없으면 selectOption 이 시한까지 기다리다 드라이버 전체가 넘어진다 — 없으면 아래 줄이 빨간불로 말하고 넘어간다 */
    if (await page.locator('#sheet [data-ex-scope] option[value="unspecified"]').count()) await page.selectOption('#sheet [data-ex-scope]', 'unspecified');
    await page.click('#sheet [data-act="save"]');
    await page.waitForTimeout(300);
    const pa3 = await page.evaluate((x) => window.__admin.pendingMap().get(x), 'verify-excl-allowed');
    ok(!!(pa3 && pa3.exclusivity && pa3.exclusivity.kind === 'forbidden' && pa3.exclusivity.scope === 'unspecified'), '  범위 모름을 골라 저장할 수 있다 (kind forbidden · scope unspecified)', JSON.stringify(pa3 && pa3.exclusivity));
    await page.click('[data-act="flush"]');
    await page.waitForTimeout(400);
    const exRow = await page.locator('#sheet [data-diff-row][data-diff-key="exclusivity"]').first().textContent().catch(() => '');
    ok(/대상 모름/.test(exRow) && !/좁은 범위/.test(exRow), '  전후 대조가 범위 모름을 「좁은 범위」라 부르지 않는다', exRow.replace(/\s+/g, ' ').slice(0, 120));
    await page.click('#sheet [data-close]').catch(() => {});
    await page.click('[data-act="flush-drop"]').catch(() => {});
    await page.waitForTimeout(200);
    await page.fill('#f-q', '').catch(() => {});
    await page.waitForTimeout(400);
  }

  /* ④-1b 작업대 — 대조 폭 · 이어서 처리 · 모르는 칸 (2026-09-13) */
  {
    await gotoNotices(page);
    /* 비어 있는 칸이 있는 공고를 고른다 — 없으면 이 검사가 헛돈다 */
    const missId = await page.evaluate(() => {
      const A = window.__admin;
      const hit = A.D.reg.find((x) => !x.deadline || !x.amountValue);
      return hit ? hit.id : null;
    });
    if (missId) {
      await page.click(`#screen-list [data-row][data-id="${missId}"]`);
      await page.waitForSelector('#sheet:not([hidden])');
      ok(await page.locator('#sheet .field-first').count() === 1,
        '모르는 칸이 맨 위에 선다 (배지로 알리지 않고 그 자리를 준다)');
      const order = await page.evaluate(() => {
        const first = document.querySelector('#sheet .field-first');
        const eds = [...document.querySelectorAll('#sheet [data-ed]')];
        return { top: eds.findIndex((e) => first && first.contains(e)), total: eds.length };
      });
      ok(order.top === 0, '그 칸이 다른 칸보다 먼저 온다', `${order.total}칸 중 ${order.top + 1}번째`);
      /* 🔴 대조 폭 — 이 도구의 본업이 '원문과 등록 내용을 나란히 보는 것' 이다.
         예전에는 760px 서랍 안 2단이라 한 칸이 약 355px 이었다. */
      const w = await page.evaluate(() => {
        const p2 = document.querySelector('#sheet [data-pane="source"]');
        return p2 ? Math.round(p2.getBoundingClientRect().width) : 0;
      });
      ok(w >= 480, '넓은 화면에서 원문 읽는 폭이 넉넉하다', `${w}px`);
      /* 이어서 처리 — 시트를 닫고 목록에서 같은 줄을 다시 찾지 않아도 된다 */
      const hasNext = await page.locator('#sheet [data-act="next"]').count();
      if (hasNext) {
        const before = await page.textContent('#sheet .sheet-head h3');
        await page.click('#sheet [data-act="next"]');
        await page.waitForTimeout(400);
        const after = await page.textContent('#sheet .sheet-head h3');
        ok(before !== after, '다음 공고로 바로 넘어간다');
        ok(!(await page.isHidden('#sheet')), '넘어갈 때 시트가 닫히지 않는다');
      } else {
        ok(false, '다음 공고 버튼이 없다');
      }
      await page.click('#sheet [data-close]');
    } else {
      ok(false, '비어 있는 칸이 있는 공고를 찾지 못함 (검사가 헛돈다)');
    }
  }

  /* ④-2 저장해 둔 공고 원문 (2026-09-13)
     🔴 **집에 있는 원문을 두고 새 탭으로 학교 게시판을 다시 찾아가고 있었다.**
     `collector/extracted/notices-text.json` 에 공고 전문이 있는데 화면이 안 읽고 있었다.
     ⚠️ 여기서 **건수를 센다** — '원문 칸이 있다' 만 보면 한 건도 안 뜨는 상태로 통과한다
        (이 저장소가 여러 번 당한 '조용한 실패'). 최소 건수를 못 박는다. */
  const srcCount = await page.evaluate(async () => {
    const A = window.__admin;
    if (!A || !A.ensureSources) return null;
    const st = await A.ensureSources();
    if (st !== 'ready') return { state: st };
    const reg2 = A.D.reg;
    const noExc = reg2.filter((x) => !(x.excerpts || []).length);
    return {
      state: st,
      all: reg2.length,
      withSrc: reg2.filter((x) => !!A.storedSource(x)).length,
      noExc: noExc.length,
      noExcWithSrc: noExc.filter((x) => !!A.storedSource(x)).length,
    };
  });
  ok(srcCount && srcCount.state === 'ready', '저장해 둔 공고 원문을 읽어 온다', JSON.stringify(srcCount));
  if (srcCount && srcCount.state === 'ready') {
    ok(srcCount.withSrc >= 20,
      '등록 공고 상당수에 저장해 둔 원문이 붙는다', `${srcCount.withSrc}/${srcCount.all}건`);
    ok(srcCount.noExcWithSrc >= 10,
      '발췌가 없던 공고에도 읽을 원문이 생긴다 (새 탭 왕복이 사라지는 자리)',
      `${srcCount.noExcWithSrc}/${srcCount.noExc}건`);
    /* 원문이 붙는 공고를 실제로 열어 화면에 글자가 보이는지 본다 — 숫자만 맞고 화면은 빈 경우를 막는다 */
    const someId = await page.evaluate(() => {
      const A = window.__admin;
      const hit = A.D.reg.find((x) => !(x.excerpts || []).length && !!A.storedSource(x));
      return hit ? hit.id : null;
    });
    if (someId) {
      /* 🔴 화면을 **지정해서** 찾는다 (2026-09-14) — `[data-id]` 만 쓰면 숨은 화면(할 일)의
         같은 줄이 먼저 잡혀 '보이지 않는 요소'를 30초 기다리다 죽는다. 지금 보는 화면은 목록이다.
         뜻은 그대로다: '원문이 붙는 공고를 열면 글자가 보인다'. */
      await page.click(`#screen-list [data-row][data-id="${someId}"]`);
      await page.waitForSelector('#sheet:not([hidden])');
      await page.waitForSelector('#sheet .src-body', { timeout: 5000 }).catch(() => {});
      const bodyLen = await page.evaluate(() => (document.querySelector('#sheet .src-body')?.textContent || '').length);
      ok(bodyLen > 100, '그 공고를 열면 원문 글자가 실제로 보인다', `${bodyLen}자`);
      await page.click('#sheet [data-close]');
    } else {
      ok(false, '원문이 붙는 발췌 없는 공고를 찾지 못함');
    }
  }

  /* ⑤ 양식 미리보기 — 등록된 전 양식이 오류 없이 문서를 만들어 내는가 */
  const preview = await page.evaluate(() => {
    const bad = [];
    let drawn = 0;
    const api = window.__admin;
    if (!api) return { drawn: 0, bad: ['관리자 상태를 읽지 못했습니다'] };
    Object.keys(api.D.forms).forEach((id) => {
      try {
        const html = api.previewDoc(id);
        if (!html || html.length < 50) bad.push(`${id}: 빈 문서`);
        else drawn += 1;
      } catch (e) { bad.push(`${id}: ${e.message}`); }
    });
    return { drawn, bad };
  });
  ok(preview.bad.length === 0 && preview.drawn === Object.keys(forms.templates).length,
    `양식 ${preview.drawn}종 전부 문서 생성 성공`,
    preview.bad.slice(0, 3).join(' / '));

  /* 화면에서도 미리보기가 실제로 뜨는지 (1종) */
  await gotoForms(page);

  /* 미리보기는 '눈에 보이는 버튼'이어야 한다 — 줄 클릭만으로는 개발자가 찾지 못했다(2026-08-14) */
  const previewBtns = await page.locator('#screen-list [data-form-preview]').count();
  const rowsForPreview = await page.locator('#screen-list tr[data-form]').count();
  ok(previewBtns === rowsForPreview && rowsForPreview > 0,
    '양식 목록 줄마다 미리보기 버튼이 보인다', `버튼 ${previewBtns} / 줄 ${rowsForPreview}`);

  /* 🔴 **맨 앞 양식을 그냥 누르지 말 것.** 원문 링크는 그 양식을 쓰는 공고가 있을 때만 그려지는데,
     지금 등록된 양식의 대부분은 연결된 공고가 없다(학교를 둘로 좁히면서 공고만 줄었다).
     맨 앞을 누르면 '주인 없는 양식'이 걸려 링크가 0개가 되고, 멀쩡한 화면이 실패로 읽힌다.
     '공고 id를 박지 말 것'(CLAUDE.md)과 같은 유형이라 **그때그때 고른다.** */
  const pick = await page.evaluate(() => {
    const rows = [...document.querySelectorAll('#screen-list tr[data-form]')].map((tr) => tr.dataset.form);
    const owned = [];
    for (const id of rows) {
      const owner = window.__admin.D.reg.find((it) => it.formId === id);
      if (!owner) continue;
      owned.push(id);
      if (window.safeUrl(owner.sourceUrl)) return { id, linked: true, owned: owned.length };
    }
    return { id: owned[0] || rows[0] || null, linked: false, owned: owned.length };
  });
  ok(pick.id != null, '미리보기를 열 양식을 골랐다', pick.id || '양식이 하나도 없다');

  /* ⚠️ 양식이 하나도 없으면 여기서 **멈춘다** — `[data-form-preview="null"]` 을 누르려다
     시간초과로 죽으면 뒤 항목이 통째로 안 돌고, 진짜 원인('양식이 0종')이 묻힌다. */
  if (pick.id == null) {
    await browser.close(); srv.close();
    console.log(`\n❌ ${failed}개 항목 실패 — 양식이 하나도 없어 나머지를 재지 못했습니다`);
    process.exit(1);
  }

  await page.click(`#screen-list [data-form-preview="${pick.id}"]`);
  await page.waitForSelector('#sheet:not([hidden])');
  const docLen = await page.locator('#sheet .doc-preview').innerText();
  ok(docLen.length > 80, '양식 화면에서 생성 문서 미리보기가 뜬다', `${docLen.length}자`);

  /* 원본과 대조하려면 원문 주소가 같은 화면에 있어야 한다.
     ⚠️ 링크를 걸 수 있는 양식이 하나도 없으면 **조용히 건너뛰지 않고** 실패시킨다 —
        그건 화면이 아니라 데이터가 무너진 것이고, 그때야말로 알아야 한다. */
  const sheetLinks = await page.evaluate(() =>
    [...document.querySelectorAll('#sheet a[href^="http"]')].map((a) => a.href));
  ok(pick.linked && sheetLinks.length > 0,
    '양식 미리보기 시트에 원본 링크가 있다',
    `${sheetLinks.length}개 · 공고가 연결된 양식 ${pick.owned}종`);
  await page.click('#sheet [data-close]');

  /* 목록에도 원문 링크가 있어야 한다(시트를 열지 않고 대조 시작) */
  const rowLinks = await page.locator('#screen-list tr[data-form] a[href^="http"]').count();
  ok(rowLinks > 0, '양식 목록 줄에 원문·첨부 링크가 있다', `${rowLinks}개`);

  /* ⑥ 분류가 실제로 걸러 내는가 */
  await gotoNotices(page);   /* 🔴 보기 전환이 '양식' 으로 남아 있을 수 있다 — 공고 보기까지 확실히 간다 */
  await page.click('[data-f="status"][data-v="unreviewed"]');
  await page.waitForTimeout(200);
  const filtered = await page.locator('#screen-list [data-row]').count();
  ok(filtered === autoN, '상태 분류가 실제로 걸러 낸다', `검수 전 ${filtered}건`);

  await page.click('[data-f="status"][data-v="all"]');
  await page.waitForTimeout(200);

  /* 소속·성격·접수·경고등 필터는 '필터 더보기' 안에 접혀 있다 (2026-08-09).
     기본에서 접혀 있는 것 자체가 검사 대상이다 — 5줄이 늘 펼쳐져 있으면 목록이 화면 밖으로 밀린다. */
  ok(await page.locator('.filters-more').count() === 1, '나머지 필터는 접어 둔다');
  ok(!(await page.locator('.filters-more').evaluate((el) => el.open)), '필터 더보기는 기본이 닫힘');
  await page.click('.filters-more > summary');
  await page.waitForSelector('#f-school', { state: 'visible' });

  const schools = [...new Set(reg.items.map((x) => (x.eligibility || {}).schoolOnly).filter(Boolean))];
  if (schools.length) {
    await page.selectOption('#f-school', schools[0]);
    await page.waitForTimeout(250);
    const n = await page.locator('#screen-list [data-row]').count();
    const expect = reg.items.filter((x) => (x.eligibility || {}).schoolOnly === schools[0]).length;
    ok(n === expect, `학교 분류가 실제로 걸러 낸다 (${schools[0]})`, `${n}/${expect}건`);

    /* 접힌 필터가 걸려 있으면 목록 위에 태그로 보여야 한다 —
       안 그러면 "왜 몇 건밖에 안 보이지?"의 원인을 화면에서 알 수 없다 */
    ok(await page.locator('.ftag[data-clear="school"]').count() === 1,
      '걸려 있는 필터가 목록 위에 태그로 보인다');
    ok(await page.locator('.filters-more').evaluate((el) => el.open),
      '필터를 고른 뒤에도 펼친 상태가 유지된다');

    await page.click('.ftag[data-clear="school"]');
    await page.waitForTimeout(250);
    ok(await page.locator('#screen-list [data-row]').count() === reg.items.length,
      '태그를 누르면 그 필터가 풀린다');

    /* 🔴 **접혀 있던 패널을 펼치자마자 고르는 경우** (2026-09-13 · CI 8회 연속 빨간불의 정체).
       <details> 의 toggle 이벤트는 **비동기**다. 그래서 펼치자마자 필터를 고르면
       change → rerender 가 toggle 을 앞질러, F.open 이 아직 false 인 채로 다시 그려진다 —
       패널이 접혀 버려 연달아 고를 수가 없다.
       ⚠️ 위 항목은 사이에 기다림이 있어 이 경합을 못 잡는다. 로컬은 초록불인데
          **CI 에서만** 빨간불이었다(runs 273~282 · 8회 연속). 그래서 여기서는
          **한 태스크 안에서** 펼치고 고르는 것을 만들어 순서와 무관하게 재현한다.
       ⚠️ 먼저 진짜로 접어 둬야 한다 — 이미 펼쳐진 것을 같은 태스크에서 false→true 로
          되돌리면 브라우저가 toggle 을 아예 안 낸다(값이 안 바뀐 셈이라 경합이 안 생긴다). */
    await page.evaluate(() => { document.querySelector('.filters-more').open = false; });
    await page.waitForTimeout(200);          // toggle 이 도착해 F.open=false 가 되게 둔다
    const schoolV = schools[0];
    await page.evaluate((v) => {
      const d = document.querySelector('.filters-more');
      d.open = true;                                                // toggle 은 다음 태스크
      const sel = document.querySelector('#f-school');
      sel.value = v;
      sel.dispatchEvent(new Event('change', { bubbles: true }));     // 같은 태스크에서 다시 그린다
    }, schoolV);
    await page.waitForTimeout(250);
    ok(await page.locator('.filters-more').evaluate((el) => el.open),
      '펼치자마자 골라도 접히지 않는다 (toggle 을 앞질러 다시 그려도)');
    await page.evaluate(() => {                                      // 뒤 검사를 위해 되돌린다
      const sel = document.querySelector('#f-school');
      sel.value = 'all';
      sel.dispatchEvent(new Event('change', { bubbles: true }));
    });
    await page.waitForTimeout(250);
  }

  /* ⑦ 다중 선택 (B3) — 87건을 한 줄씩 누르는 것을 끝내는 기능이라 여기서 실제로 눌러 본다 */
  await page.click('.tab[data-tab="review"]');
  await page.waitForSelector('#screen-review:not([hidden])');

  ok(await page.locator('#screen-review [data-row] input[data-pick]').count() > 0,
    '컨펌 작업대의 줄마다 선택 네모가 있다');
  ok(await page.locator('[data-selbar]').count() === 0, '아무것도 안 골랐을 땐 선택 바가 없다');

  await page.locator('#screen-review input[data-pick]').first().check();
  await page.waitForTimeout(120);
  ok(await page.locator('[data-selbar]').count() === 1, '하나 고르면 선택 바가 나타난다');
  ok(!(await page.locator('#sheet').isVisible()), '네모를 눌러도 상세 시트가 열리지 않는다');

  await page.click('[data-sel="urgent"]');
  await page.waitForTimeout(200);
  const urgentN = Number((await page.locator('[data-selbar-n]').innerText()).replace(/\D/g, ''));
  ok(urgentN > 1, '마감 임박만 고르기가 여러 건을 선택한다', `${urgentN}건`);

  /* 실제로 여러 id를 보내는지 — 이 검사가 이 기능의 핵심이다.
     보내는 요청을 가로채 개수를 세고, 진짜 실행은 시키지 않는다. */
  /* 요청을 가로챈다. 보내기(dispatches)는 내용을 받아 적고, 그 뒤 '결과 기다리기'(runs)는
     **성공한 실행 하나**를 돌려준다 — 안 그러면 화면이 6분간 결과를 기다리며 `jobBusy` 잠금을
     붙들고 있어서, 이어지는 검사가 "앞선 작업이 아직 끝나지 않았어요"로 막힌다.
     (이 잠금은 제품이 옳게 동작하는 것이다. 검사가 그 사정을 몰랐던 것이 문제였다.) */
  const fakeRun = () => ({
    workflow_runs: [{
      id: 1, status: 'completed', conclusion: 'success',
      created_at: new Date(Date.now() + 5000).toISOString(),
      html_url: 'https://example.invalid/run',
    }],
  });
  await page.route('**/actions/workflows/**/runs**', (route) => route.fulfill({
    status: 200, contentType: 'application/json', body: JSON.stringify(fakeRun()),
  }));

  let sentIds = null;
  await page.route('**/actions/workflows/**/dispatches', (route) => {
    try { sentIds = JSON.parse(route.request().postData() || '{}'); } catch { sentIds = 'parse-fail'; }
    route.fulfill({ status: 204, body: '' });
  });
  await page.click('[data-sel="confirm"]');
  await page.waitForSelector('#sheet:not([hidden])');
  const listedN = await page.locator('#sheet [data-rows] [data-row]').count();
  ok(listedN === urgentN, '실행 전에 대상 목록을 실제로 보여 준다', `${listedN}건 표시`);

  await page.click('#sheet [data-bulk-go]');
  await page.waitForTimeout(600);
  const payload = (() => { try { return JSON.parse(sentIds?.inputs?.payload || '{}'); } catch { return {}; } })();
  ok(Array.isArray(payload.ids) && payload.ids.length === urgentN,
    '다중 선택이 실제로 여러 id를 보낸다', `보낸 id ${payload.ids ? payload.ids.length : 0}개`);
  ok(sentIds?.inputs?.action === 'confirm', '보내는 동작 이름이 confirm이다');
  /* 앞선 작업이 끝나야(jobBusy 해제) 다음 요청이 나간다 — 화면이 '반영 완료'라고 말할 때까지 기다린다 */
  await page.waitForFunction(() => /반영 완료/.test(document.querySelector('#job-text')?.textContent || ''),
    null, { timeout: 20000 });
  await page.unroute('**/actions/workflows/**/dispatches');

  /* ⑦-2 버튼 길이 끝까지 가는가 (2026-10-04 로봇·도구 점검 · 관문 verify/health-gates/admin.mjs 와 짝).
     보내는 요청·결과 읽기를 전부 가로챈다(진짜 실행은 시키지 않는다). 위 fakeRun(성공)이 결과 읽기의 기본값이다.
     🔴 가로채기를 풀 때는 **이 절의 처리기만** 푼다(unroute 에 처리기를 넘긴다) — 주소만 넘기면 위 fakeRun 까지 풀린다. */
  {
    const { needsBulkExpect } = await import(require('node:url').pathToFileURL(path.join(ROOT, 'tools/edit-diff.mjs')).href);
    const listN = (PAGE_ITEMS || []).length;
    const idle = () => page.waitForFunction(() => !window.__admin.jobBusy(), null, { timeout: 30000 }).then(() => true, () => false);
    const jobText = () => page.evaluate(() => document.querySelector('#job-text')?.textContent || '');
    let sent = null;
    let nSent = 0;
    const onDispatch = (route) => {
      nSent += 1;
      try { sent = JSON.parse(route.request().postData() || '{}'); } catch { sent = 'parse-fail'; }
      route.fulfill({ status: 204, body: '' });
    };
    const payloadOf = () => { try { return JSON.parse(sent?.inputs?.payload || '{}'); } catch { return {}; } };
    await page.route('**/actions/workflows/**/dispatches', onDispatch);
    const review = async () => {
      await page.click('.tab[data-tab="review"]');
      await page.waitForSelector('#screen-review:not([hidden])');
      await page.locator('[data-sel="none"]').first().click();
      await page.waitForTimeout(150);
    };
    const pickN = async (n) => {
      const picks = page.locator('#screen-review [data-row] input[data-pick]');
      const have = await picks.count();
      for (let i = 0; i < Math.min(n, have); i += 1) await picks.nth(i).check();
      await page.waitForTimeout(120);
      return have;
    };

    /* F1 — 6건 되돌리기: 지울 건수를 숫자로 한 번 더 받는다(저장소 문턱과 같은 함수) */
    await idle();
    await review();
    const have = await pickN(6);
    ok(have >= 6, 'F1 많이 지우기 검사 표본 — 컨펌 작업대에 고를 줄이 6개 이상 (모자라면 표본 부족 — 조용히 건너뛰지 않는다)', `${have}줄`);
    ok(needsBulkExpect(6, listN), '  (표본 확인) 6건 되돌리기는 저장소 문턱에 걸린다', `목록 ${listN}건`);
    await page.click('[data-selbar] [data-sel="revert"]');
    await page.waitForSelector('#sheet:not([hidden])');
    const field = page.locator('#sheet [data-bulk-expect]');
    const go = page.locator('#sheet [data-bulk-go]');
    const hasField = (await field.count()) === 1;
    ok(hasField, 'F1 6건 되돌리기 시트에 지울 건수 숫자 칸이 있다');
    ok(await go.isDisabled(), '  숫자를 적기 전에는 실행 버튼이 잠겨 있다');
    if (hasField) {
      ok((await field.inputValue()) === '', '  숫자를 화면이 미리 채우지 않는다');
      await field.fill('5');
      ok(await go.isDisabled(), '  틀린 숫자(5)를 적으면 계속 잠겨 있다');
      await field.fill('6');
      ok(!(await go.isDisabled()), '  맞는 숫자(6)를 적으면 풀린다');
    }
    sent = null;
    if (!(await go.isDisabled())) await go.click();
    else await page.click('#sheet [data-close]');
    await page.waitForTimeout(700);
    const p6 = payloadOf();
    ok(sent?.inputs?.action === 'revert' && p6.expect === 6 && Array.isArray(p6.ids) && p6.ids.length === 6,
      '  보내는 요청에 지울 건수(expect 6)와 id 6개가 실린다', JSON.stringify({ action: sent?.inputs?.action, expect: p6.expect, ids: p6.ids && p6.ids.length }));
    await idle();

    /* 작은 삭제(2건)는 — 문턱 함수가 아니라고 하면 숫자를 묻지 않는다 */
    await review();
    await pickN(2);
    await page.click('[data-selbar] [data-sel="remove"]');
    await page.waitForSelector('#sheet:not([hidden])');
    const want2 = needsBulkExpect(2, listN);
    ok(((await field.count()) === 1) === want2, `  2건 삭제는 ${want2 ? '목록이 작아 숫자를 묻는다' : '숫자를 묻지 않는다'} (문턱은 저장소와 같은 함수)`, `목록 ${listN}건`);
    sent = null;
    if (!want2 && !(await go.isDisabled())) {
      await go.click();
      await page.waitForTimeout(700);
      const p2 = payloadOf();
      ok(sent?.inputs?.action === 'remove' && p2.ids?.length === 2 && !('expect' in p2), '  작은 삭제는 expect 없이 id 2개만 보낸다', JSON.stringify(p2).slice(0, 120));
      await idle();
    } else await page.click('#sheet [data-close]');

    /* F4 — 같은 대기줄(collector)에 기다리는 실행이 있으면 보내지 않는다(보내면 그 실행이 시작 전에 취소될 수 있다) */
    let queueMode = 'pending';
    const qRun = { id: 77, name: '장학금 공고 수집', path: '.github/workflows/collect-scholarships.yml', status: 'pending', html_url: 'https://example.invalid/queued' };
    const isQueueUrl = (u) => /\/actions\/runs\?/.test(u.href);
    const onQueue = (route) => {
      const st = new URL(route.request().url()).searchParams.get('status');
      const runs = (queueMode === 'pending' && st === 'pending') ? [qRun]
        : (queueMode === 'running' && st === 'in_progress') ? [{ ...qRun, status: 'in_progress' }] : [];
      if (queueMode === 'broken') return route.fulfill({ status: 500, contentType: 'application/json', body: '{}' });
      route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ total_count: runs.length, workflow_runs: runs }) });
    };
    await page.route(isQueueUrl, onQueue);
    const confirmOne = async () => {
      await review();
      await pickN(1);
      await page.click('[data-selbar] [data-sel="confirm"]');
      await page.waitForSelector('#sheet:not([hidden])');
      await page.click('#sheet [data-bulk-go]');
    };
    nSent = 0;
    await confirmOne();
    await page.waitForTimeout(800);
    const tQ = await jobText();
    ok(nSent === 0, 'F4 같은 줄에 기다리는 수집 로봇 실행이 있으면 요청을 보내지 않는다', `보낸 횟수 ${nSent}`);
    ok(/줄을 서 있어요/.test(tQ) && /다시 눌러/.test(tQ), '  「줄을 서 있어요 … 다시 눌러 주세요」라고 알린다', tQ.slice(0, 90));
    ok(await idle(), '  작업 잠금이 풀린다');
    /* 로봇 「지금 실행」도 같은 줄의 로봇이면 같은 확인 — 손으로 깨운 수집 로봇이 줄에서 기다리던 다른 실행을 취소시키지 않게 */
    nSent = 0;
    await page.click('.tab[data-tab="robots"]');
    await page.waitForSelector('#screen-robots:not([hidden])');
    await page.click('#screen-robots [data-run="collect-scholarships.yml"]');
    await page.waitForSelector('#sheet:not([hidden]) [data-ask-go]');
    await page.click('#sheet [data-ask-go]');
    await page.waitForTimeout(700);
    const tRb = await jobText();
    ok(nSent === 0 && /줄을 서 있어요/.test(tRb), '  로봇 「지금 실행」(일반 수집 로봇)도 같은 줄에 기다리는 실행이 있으면 보내지 않는다', `보낸 횟수 ${nSent} · ${tRb.slice(0, 60)}`);
    queueMode = 'running';
    nSent = 0;
    await confirmOne();
    await page.waitForTimeout(500);
    const tR = await jobText();
    ok(nSent === 1, '  실행 중인 로봇만 있으면 보낸다 (실행 중인 것은 취소되지 않는다)', `보낸 횟수 ${nSent}`);
    ok(/수집 로봇이 끝나면 이어서 반영/.test(tR), '  그때는 「수집 로봇이 끝나면 이어서 반영됩니다」', tR.slice(0, 90));
    await idle();
    /* 줄을 읽지 못하면 막지 않는다 — 다만 확인했다고 말하지 않는다(확인 안 한 것을 단정하지 않는다) */
    queueMode = 'broken';
    nSent = 0;
    await confirmOne();
    await page.waitForTimeout(500);
    const tU = await jobText();
    ok(nSent === 1 && /줄 상태를 확인하지 못했습니다/.test(tU), '  줄을 읽지 못하면(500) 막지 않고 보내되 「줄 상태를 확인하지 못했습니다」라고 덧붙인다', `보낸 횟수 ${nSent} · ${tU.slice(0, 70)}`);
    await idle();
    queueMode = 'empty';

    /* 줄 서는 동안은 '반영 중'이 아니라 '줄 서는 중'이라고 말한다 */
    let runMode = 'queued';
    const qAt = () => new Date(Date.now() + 5000).toISOString();
    const onRuns = (route) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ workflow_runs: [
      runMode === 'queued' ? { id: 41, status: 'queued', conclusion: null, created_at: qAt(), html_url: 'https://example.invalid/run41' }
        : { id: 41, status: 'completed', conclusion: 'success', created_at: qAt(), html_url: 'https://example.invalid/run41' }] }) });
    await page.route('**/actions/workflows/**/runs**', onRuns);
    nSent = 0;
    await confirmOne();
    const sawQueued = await page.waitForFunction(() => /줄 서는 중/.test(document.querySelector('#job-text')?.textContent || ''), null, { timeout: 8000 }).then(() => true, () => false);
    ok(nSent === 1 && sawQueued, 'F4 보낸 실행이 줄을 서 있으면 「줄 서는 중」이라고 말한다 (반영 중이라고 하지 않는다)', (await jobText()).slice(0, 80));
    runMode = 'done';
    ok(await page.waitForFunction(() => /반영 완료/.test(document.querySelector('#job-text')?.textContent || '') && !window.__admin.jobBusy(), null, { timeout: 30000 }).then(() => true, () => false),
      '  줄에서 풀려 끝나면 「반영 완료」 (줄 서는 동안은 15초마다 다시 본다)');
    await page.unroute('**/actions/workflows/**/runs**', onRuns);

    /* F9 — 실패를 단계 결과로 가른다(예전엔 무엇이든 '검사를 통과하지 못해 되돌렸습니다') */
    let failMode = 'apply';
    const failRun = () => ({ id: 31, status: 'completed', conclusion: (failMode === 'early' || failMode === 'midsave') ? 'cancelled' : 'failure', created_at: qAt(), html_url: 'https://example.invalid/run31' });
    /* 단계 결과 표본 — 입력 거절(apply·noann) · 감사 실패(audit) · 저장 도중 취소(midsave) */
    const stepsFor = (mode) => (mode === 'audit' ? [
      { name: '요청 내용 적용', status: 'completed', conclusion: 'success', number: 5 }, { name: '데이터 감사', status: 'completed', conclusion: 'success', number: 6 },
      { name: '감사 실패 — 변경을 통째로 되돌림', status: 'completed', conclusion: 'success', number: 7 }, { name: '저장', status: 'completed', conclusion: 'skipped', number: 9 },
      { name: '감사 실패를 실패로 끝낸다', status: 'completed', conclusion: 'failure', number: 10 }]
      : mode === 'midsave' ? [
        { name: '요청 내용 적용', status: 'completed', conclusion: 'success', number: 5 }, { name: '데이터 감사', status: 'completed', conclusion: 'success', number: 6 },
        { name: '저장', status: 'completed', conclusion: 'cancelled', number: 9 }]
        : [{ name: '요청 내용 적용', status: 'completed', conclusion: 'failure', number: 5 }, { name: '데이터 감사', status: 'completed', conclusion: 'skipped', number: 6 },
          { name: '저장', status: 'completed', conclusion: 'skipped', number: 8 }, { name: '🚨 실패 알림', status: 'completed', conclusion: 'success', number: 10 }]);
    const onFailRuns = (route) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ workflow_runs: [failRun()] }) });
    const onJobs = (route) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(failMode === 'early' ? { total_count: 0, jobs: [] } : { total_count: 1, jobs: [{
      id: 501, status: 'completed', conclusion: failMode === 'midsave' ? 'cancelled' : 'failure', html_url: 'https://example.invalid/job501',
      check_run_url: 'https://api.github.com/repos/seonju5543-web/hanggonggan/check-runs/501',
      steps: stepsFor(failMode) }] }) });
    const onAnn = (route) => (failMode === 'apply'
      ? route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify([
        { message: '관리자 조정 실패 — 한 번에 6건을 지우는 요청입니다(지금 164건). 실수로 목록을 통째로 지우는 것을 막으려고 지울 건수를 숫자로 한 번 더 받습니다 — 받은 값: 없음', annotation_level: 'failure' },
        { message: 'Process completed with exit code 1.', annotation_level: 'failure' }]) })
      : route.fulfill({ status: 403, contentType: 'application/json', body: JSON.stringify({ message: 'Resource not accessible by personal access token' }) }));
    const isJobs = (u) => /\/actions\/runs\/\d+\/jobs/.test(u.href);
    const isAnn = (u) => /\/check-runs\/\d+\/annotations/.test(u.href);
    await page.route('**/actions/workflows/**/runs**', onFailRuns);
    await page.route(isJobs, onJobs);
    await page.route(isAnn, onAnn);
    const failCase = async (mode) => {
      failMode = mode;
      await confirmOne();
      await page.waitForFunction(() => /bad/.test(document.querySelector('#job')?.className || '') && !window.__admin.jobBusy(), null, { timeout: 20000 }).catch(() => {});
      return jobText();
    };
    const tA = await failCase('apply');
    ok(/한 번에 6건/.test(tA) && /요청을 받지 않았습니다/.test(tA) && !/검사를 통과하지 못해/.test(tA),
      'F9 입력 거절이면 저장소가 남긴 사유를 그대로 보인다 (감사 탓으로 적지 않는다)', tA.slice(0, 100));
    ok(!(await page.evaluate(() => window.__admin.jobBusy())), '  작업 잠금이 풀린다');
    const tB = await failCase('noann');
    ok(/실행 기록에서/.test(tB) && !/한 번에/.test(tB) && !/검사를 통과하지 못해/.test(tB),
      '  사유를 못 읽으면(권한 없음 403) 지어내지 않고 「실행 기록에서」로 끝낸다', tB.slice(0, 100));
    const tC = await failCase('early');
    ok(/시작 전에 취소/.test(tC) && /바뀌지 않았습니다/.test(tC), '  작업이 0개인 취소는 「시작 전에 취소됐습니다」', tC.slice(0, 100));
    const tD = await failCase('audit');
    ok(/데이터 감사를 통과하지 못해/.test(tD) && !/요청을 받지 않았습니다/.test(tD), '  감사가 걸렸으면 「데이터 감사를 통과하지 못해 되돌렸습니다」', tD.slice(0, 100));
    const tE = await failCase('midsave');
    ok(/저장됐는지는 확인하지 못했습니다/.test(tE) && !/바뀌지 않았습니다/.test(tE), '  저장 도중에 멈췄으면 저장 여부를 단정하지 않는다 (「바뀌지 않았습니다」라고 하지 않는다)', tE.slice(0, 100));
    ok(!(await page.evaluate(() => window.__admin.jobBusy())), '  다섯 경우 모두 작업 잠금이 풀린다');
    await page.unroute('**/actions/workflows/**/runs**', onFailRuns);
    await page.unroute(isJobs, onJobs);
    await page.unroute(isAnn, onAnn);
    await page.unroute(isQueueUrl, onQueue);
    await page.unroute('**/actions/workflows/**/dispatches', onDispatch);
    await page.click('[data-sel="none"]').catch(() => {});
  }

  /* ⑨ 화면에서 직접 등록 (C) — 관리자 화면의 목적 절반이 여기 있었다.
     예전 코드에는 "등록 버튼은 다음 단계에 붙습니다"라고 적혀 있었다. */
  await page.click('.tab[data-tab="review"]');
  await page.waitForSelector('#screen-review:not([hidden])');
  ok(await page.locator('[data-reg-open]').count() > 0, '미등록 공고 줄에 등록 버튼이 있다');

  await page.locator('[data-reg-open]').first().click();
  await page.waitForSelector('#sheet:not([hidden])');
  ok((await page.locator('#sheet #rg-name').inputValue()).length > 5,
    '등록 시트에 수집된 제목이 미리 채워진다');
  ok(await page.locator('#sheet [data-pane]').count() === 2, '왼쪽 앱1 내용 · 오른쪽 공고 원문 두 칸으로 대조한다');
  ok(await page.locator('#sheet #rg-amountValue').inputValue() === '',
    '금액은 비워 둔다 (지어내지 않는다)');

  let regSent = null;
  await page.route('**/actions/workflows/**/dispatches', (route) => {
    try { regSent = JSON.parse(route.request().postData() || '{}'); } catch { regSent = 'parse-fail'; }
    route.fulfill({ status: 204, body: '' });
  });
  await page.click('#sheet [data-reg-go]');
  await page.waitForTimeout(600);
  const regPayload = (() => { try { return JSON.parse(regSent?.inputs?.payload || '{}'); } catch { return {}; } })();
  ok(regSent?.inputs?.action === 'register', '등록 동작을 보낸다');
  ok(!!(regPayload.notice && regPayload.notice.url), '보내는 내용에 공고 원문 주소가 들어 있다');
  ok(!!(regPayload.patch && regPayload.patch.name), '보내는 내용에 제목이 들어 있다');
  ok(!regPayload.patch?.amountValue, '확인하지 않은 금액은 보내지 않는다');
  await page.unroute('**/actions/workflows/**/dispatches');
  await page.unroute('**/actions/workflows/**/runs**');

  /* ⑧ 잘린 목록 더 보기 (B1) — 예전엔 268건 중 80건만 화면에서 도달 가능했다 */
  await page.click('.tab[data-tab="review"]');
  await page.waitForSelector('#screen-review:not([hidden])');
  const moreBtns = await page.locator('#screen-review [data-more]').count();
  if (moreBtns) {
    /* 🔴 [data-row] 로 세지 말 것 — 그 표식은 '컨펌 대기 공고 한 줄'(③ 건수 검사가 기댄다)이라
       미등록 후보 줄에는 없다. 그래서 후보가 80건을 넘어 버튼이 처음 생긴 날(2026-09-30 · 44개교 복원)
       늘어난 줄을 못 보고 63 → 63 으로 빨간불이 됐다. 버튼이 늘리는 목록의 줄(.row)을 센다. */
    const rowsN = () => page.locator('#screen-review [data-rows] > .row').count();
    const before = await rowsN();
    await page.locator('#screen-review [data-more]').first().click();
    await page.waitForTimeout(250);
    const after = await rowsN();
    ok(after > before, '더 보기를 누르면 잘려 있던 줄이 실제로 늘어난다', `${before} → ${after}줄`);
  } else {
    ok(true, '더 보기 버튼 — 지금 데이터에선 잘린 목록이 없어 건너뜀');
  }

  /* ⑩ 로봇 통제판 (E) — 로봇이 뭐라고 하는지 화면이 말해 주는가 */
  await page.route('**/api.github.com/repos/*/*/issues?**', (route) => route.fulfill({
    status: 200, contentType: 'application/json', body: JSON.stringify([
      { number: 9001, title: '🚨 관리자 화면이 잠기지 않았습니다', html_url: 'https://example.invalid/1', created_at: '2026-08-09T00:00:00Z', comments: 0 },
      { number: 9002, title: '🔧 원문 주소를 3회 못 찾은 공고 1건', html_url: 'https://example.invalid/2', created_at: '2026-08-05T00:00:00Z', comments: 0 },
      { number: 9003, title: '🤖 장학공고 수집 리포트 2026-08-08 (새 공고 14건)', html_url: 'https://example.invalid/3', created_at: '2026-08-08T00:00:00Z', comments: 3 },
    ]),
  }));
  await page.click('.tab[data-tab="robots"]');
  await page.waitForSelector('#screen-robots:not([hidden])');
  await page.waitForFunction(() => !/불러오는 중/.test(document.querySelector('#robot-issues')?.textContent || ''),
    null, { timeout: 10000 });

  /* 7번 화면 점검 기록 (2026-12-11 개발자 지시) — 파일에 적힌 것이 최신부터 그려지고, 고친 것은 원인·조치까지 보인다 */
  {
    const recs = JSON.parse(fs.readFileSync(path.join(ROOT, 'collector/screen-review.json'), 'utf8')).items;
    const last = recs[recs.length - 1];
    const got = await page.locator('#screen-log [data-slog]').evaluateAll((els) => els.map((e) => ({ at: e.dataset.slog, t: e.textContent, open: !!e.querySelector('details[open]') })));
    ok(got.length === Math.min(5, recs.length) && got[0].at === last.at && got[0].open, '화면 점검 기록 — 최신 날짜가 맨 위에 펼쳐져 있고 다섯 날까지 보인다', got.map((g) => g.at).join(' '));
    ok(last.fixed.every((f) => got[0].t.includes(f.t) && got[0].t.includes(f.why) && got[0].t.includes(f.how)) && last.ask.every((x) => got[0].t.includes(x)),
      '화면 점검 기록 — 고친 것(원인·조치)과 정할 것이 그대로 보인다');
  }

  const issueText = await page.textContent('#robot-issues');
  ok(/잠기지 않았습니다/.test(issueText), '🚨 경보를 맨 위에 보여 준다');
  ok(/원문 주소를 3회/.test(issueText), '🔧 조치 요청도 함께 보여 준다');
  ok(/수집 리포트 1건/.test(issueText), '수집 리포트는 접어 둔다 (경보가 묻히지 않게)');
  ok(await page.locator('#n-robots').textContent() === '2', '탭 배지가 경보 건수를 센다 (리포트는 안 센다)');
  ok(await page.locator('#screen-robots [data-run]').count() >= 16, '로봇 16종 이상에 실행 버튼이 있다');

  /* 로봇이 마지막에 언제 돌았나 (2026-09-13)
     🔴 예전에는 '지금 실행'·'기록 ↗' 두 버튼뿐이라 **"어제 수집 잘 됐나"를 알려면
     GitHub 으로 나가야 했다.** 이제 줄마다 마지막 실행이 적힌다.
     ⚠️ 이 검사 환경은 바깥 통신이 막혀 있어 '읽지 못했습니다' 가 뜨는 것이 정상이다 —
        그래서 **'정상으로 보이지 않는가'** 를 본다(못 읽은 것을 성공으로 위장하지 않는지). */
  {
    /* ⚠️ 로봇 줄만 센다 — 수집망이 이 화면으로 들어와 `.row` 가 그것 말고도 있다.
       로봇 줄의 표식은 '실행 버튼을 가진 줄' 이다. */
    const counts = await page.evaluate(() => {
      const rows = [...document.querySelectorAll('#screen-robots [data-rows] [data-row]')]
        .filter((r) => r.querySelector('[data-run]'));
      const said = rows.filter((r) => /마지막 실행|도는 중|실행 기록 없음/.test(r.textContent));
      return { rows: rows.length, said: said.length };
    });
    ok(counts.rows >= 16 && counts.said === counts.rows,
      '로봇 줄마다 마지막 실행이 적힌다', `${counts.said}/${counts.rows}줄`);
    const t = await page.textContent('#screen-robots');
    /* 🔴 이 검사 환경은 바깥 통신이 막혀 있다. 그래서 **'못 읽었다고 말하는가'** 를 본다 —
       못 읽은 것을 성공으로 위장하면(초록으로 보이면) 그게 가장 나쁘다. */
    const said = /마지막 실행을 읽지 못했습니다|실행 기록 없음|마지막 실행 (성공|실패|취소됨)|도는 중/.test(t);
    ok(said, '마지막 실행을 글자로 말한다 (색만으로 말하지 않는다)');
    ok(!(/읽지 못했습니다/.test(t) && /마지막 실행 성공/.test(t)),
      "못 읽었을 때 '성공'으로 위장하지 않는다");
    /* 수집망을 로봇 화면으로 흡수했다 — 학교가 둘로 줄어 탭 하나를 차지할 이유가 없어졌다 */
    ok(/수집망/.test(t) && /게시판 주소가 없는 학교/.test(t),
      '수집망 내용이 로봇 화면 안에 있다');
  }

  /* 🔴 버튼 **개수**만 세던 검사가 2026-08-12까지 진짜 결함을 놓쳤다 — 리포트 버튼 5개 중
     2개(일반 수집·심층 수집)가 저장소에 없는 파일을 가리켜 **영원히 빈 화면**이었는데,
     개수는 5였으므로 통과했다. 이제 **가리키는 파일이 실제로 있는지**를 본다. */
  const reportPaths = await page.locator('#screen-robots [data-report]')
    .evaluateAll((els) => els.map((e) => e.dataset.report));
  ok(reportPaths.length >= 4, `리포트 버튼이 있다 — ${reportPaths.length}종`);
  /* 판정 기준은 '지금 파일이 있는가'가 아니라 **'로봇이 그 파일을 저장하는가'** 다.
     갓 고친 리포트는 다음 실행 전까지 저장소에 없을 수 있지만, 워크플로의 `git add`에
     들어 있으면 반드시 생긴다. 반대로 아무도 저장하지 않는 리포트는 영원히 빈 화면이다. */
  const wfDir = path.join(ROOT, '.github', 'workflows');
  const wfAll = fs.readdirSync(wfDir).filter((f) => f.endsWith('.yml'))
    .map((f) => fs.readFileSync(path.join(wfDir, f), 'utf8')).join('\n');
  const dead = reportPaths.filter((p) => !fs.existsSync(path.join(ROOT, p))
    && !new RegExp(`git add[^\\n]*${p.replace(/[.]/g, '\\.')}`).test(wfAll));
  ok(dead.length === 0,
    `리포트 버튼이 가리키는 파일을 로봇이 실제로 저장한다${dead.length ? ` — 아무도 안 만드는 것: ${dead.join(', ')}` : ''}`);

  /* 입력이 필요한 로봇은 빈 값으로 던지면 GitHub이 422로 거부한다 — 화면이 먼저 막아야 한다.
     ⚠️ **누르는 검사는 맨 끝에서 한다** — 아래 관리자 조정 검사들이 '앞 작업이 끝났나'를
     알림 띠(#job-text)의 문구로 판단하기 때문에, 여기서 띠 문구를 덮어쓰면 그 판단이
     빗나가 뒤 항목이 줄줄이 실패한다(실제로 겪음). 여기서는 **붙어 있는지만** 본다. */
  /* 🔴 로봇마다 입력이 여럿이다 (2026-09-14) — 숫자를 박지 않고 **목록과 대 본다**.
     옛 판은 `[data-run-input-name]` 하나만 셌는데, 그 표식이 없어지는 순간 조용히 0을 세고
     '입력이 필요한 로봇' 이 늘어도 알 수 없었다. */
  const inputCheck = await page.evaluate(() => window.__admin.robots()
    .filter((r) => (r.inputs || []).length)
    .map((r) => ({ f: r.f, want: r.inputs.length,
      got: document.querySelectorAll(`#screen-robots [data-robot="${r.f}"] [data-run-input]`).length })));
  ok(inputCheck.length >= 1 && inputCheck.every((x) => x.got === x.want),
    '입력이 필요한 로봇에 입력칸이 붙어 있다',
    `${inputCheck.length}종 · ${inputCheck.filter((x) => x.got !== x.want).map((x) => `${x.f} ${x.got}/${x.want}`).join(', ') || '전부 일치'}`);

  /* 양식 변환 API가 멈춘 것을 화면이 말하는가 (2026-08-12 신설).
     8/11에 잔액이 떨어져 유료 변환이 멈췄는데 실패가 리포트 '건너뜀'에 한 줄로 섞여
     화면은 아무 말도 하지 않았다. **리포트에 실패가 있는데 '정상'이라고 말하면 실패**. */
  await page.waitForFunction(() => !/확인하는 중/.test(document.querySelector('#api-health')?.textContent || ''),
    null, { timeout: 10000 });
  const apiText = await page.textContent('#api-health');
  const reportHasFail = /API 호출 실패/.test(
    fs.existsSync(path.join(ROOT, 'collector/browser-report.md'))
      ? fs.readFileSync(path.join(ROOT, 'collector/browser-report.md'), 'utf8') : '');
  ok(reportHasFail ? /호출 실패/.test(apiText) : /정상|읽지 못/.test(apiText),
    '양식 변환 API가 멈추면 화면이 알린다 (리포트와 화면이 어긋나지 않는다)',
    reportHasFail ? '리포트에 실패 있음' : '리포트에 실패 없음');

  await page.waitForFunction(() => !/확인하는 중/.test(document.querySelector('#push-health')?.textContent || ''),
    null, { timeout: 10000 });
  const bare = (t) => (t || '').replace(/['’‘"“”]/g, '');   // 화면 문구의 따옴표는 무시하고 본다
  const pushText = bare(await page.textContent('#push-health'));
  ok(/등록된 폰/.test(pushText) && /살아 있는 폰 수가 아닙니다/.test(pushText),
    '푸시 서버 상태와 그 한계를 함께 보여 준다');

  /* 못 닿을 때 '정상'으로 보이면 안 된다 — 이 화면 전체의 규칙 */
  const pushFail = await page.evaluate(async () => {
    const box = document.querySelector('#push-health');
    const orig = window.fetch;
    window.fetch = () => Promise.reject(new Error('연결 실패'));
    await window.__admin.loadPushHealth();
    window.fetch = orig;
    return box.textContent;
  });
  ok(/읽지 못했습니다/.test(bare(pushFail)) && /정상으로 보지 마세요/.test(bare(pushFail)),
    '푸시 상태를 못 읽으면 정상으로 보지 말라고 말한다');

  /* 🔴 이 화면의 존재 이유가 '로봇이 뭐라고 하는지'다 —
     못 읽었을 때 '아무 말 없음'으로 보이면 화면이 거짓말하는 것이다 */
  const failText = await page.evaluate(async () => {
    const box = document.querySelector('#robot-issues');
    box.innerHTML = '<p class="muted">불러오는 중…</p>';
    const orig = window.fetch;
    window.fetch = () => Promise.reject(new Error('네트워크 끊김'));
    await window.__admin.loadRobotIssues();
    window.fetch = orig;
    return box.textContent;
  });
  ok(/읽지 못했습니다/.test(failText) && /아무 말 없음이 아닙니다/.test(failText.replace(/[''"]/g, '')),
    '로봇 소식을 못 읽으면 그렇다고 말한다 (조용히 비우지 않는다)');
  await page.unroute('**/api.github.com/repos/*/*/issues?**');

  /* ⑪ 키보드·읽어 주기 (B6) — 예전엔 상세를 **마우스로만** 열 수 있었다.
     마우스를 한 번도 쓰지 않고 조작되는지 실제로 눌러 본다. */
  await gotoNotices(page);   /* 🔴 보기 전환이 '양식' 으로 남아 있을 수 있다 — 공고 보기까지 확실히 간다 */

  const openedByKey = await page.evaluate(() => {
    const row = document.querySelector('#screen-list [data-row]');
    if (!row) return 'no-row';
    row.focus();
    if (document.activeElement !== row) return 'not-focusable';
    row.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    return 'sent';
  });
  await page.waitForTimeout(300);
  ok(openedByKey === 'sent' && await page.isVisible('#sheet'),
    '목록 줄에 초점이 가고 Enter로 상세가 열린다', openedByKey);

  ok(await page.locator('#sheet').getAttribute('aria-modal') === 'true',
    '시트가 대화상자로 알려진다 (aria-modal)');
  ok(await page.evaluate(() => document.querySelector('#sheet').contains(document.activeElement)),
    '시트를 열면 초점이 시트 안으로 들어간다');

  /* 초점 가두기 — Tab이 뒤 화면으로 새 나가면 키보드 사용자가 길을 잃는다 */
  const trapped = await page.evaluate(() => {
    const sheet = document.querySelector('#sheet');
    const f = [...sheet.querySelectorAll('input, select, textarea, button, [href]')]
      .filter((el) => !el.disabled && el.offsetParent !== null);
    if (!f.length) return 'no-focusable';
    f[f.length - 1].focus();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true }));
    return sheet.contains(document.activeElement) ? 'kept' : 'escaped';
  });
  ok(trapped === 'kept', '시트 안에서 Tab이 뒤 화면으로 새지 않는다', trapped);

  await page.keyboard.press('Escape');
  await page.waitForTimeout(250);
  ok(await page.evaluate(() => {
    const a = document.activeElement;
    return !!(a && a.matches && a.matches('#screen-list [data-row]'));
  }), '시트를 닫으면 초점이 원래 줄로 돌아온다');

  /* 탭 줄 — 좌우 화살표와 aria-selected */
  ok(await page.locator('.tab[data-tab="list"]').getAttribute('aria-selected') === 'true',
    '지금 보고 있는 탭이 aria-selected로 표시된다');
  await page.evaluate(() => {
    const t = document.querySelector('.tab[data-tab="list"]');
    t.focus();
    document.querySelector('#tabs').dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true }));
  });
  await page.waitForTimeout(250);
  ok(await page.locator('.tab[data-tab="review"]').getAttribute('aria-selected') === 'true',
    '좌우 화살표로 탭을 넘길 수 있다');

  ok(await page.locator('#job').getAttribute('aria-live') === 'polite'
    && await page.locator('#toast').getAttribute('aria-live') === 'polite',
    '진행·알림 표시가 읽어 주기에 잡힌다 (aria-live)');

  /* ⑫ 정렬 (B2) — 예전엔 어디에도 사용자 정렬이 없었다 */
  await gotoNotices(page);   /* 🔴 보기 전환이 '양식' 으로 남아 있을 수 있다 — 공고 보기까지 확실히 간다 */
  ok(await page.locator('[data-sort]').count() >= 4, '정렬 버튼이 있다');

  const firstBy = async () => (await page.locator('#screen-list [data-row] [data-row-title]').first().innerText()).trim();
  await page.click('[data-sort="name"]');
  await page.waitForTimeout(250);
  const asc = await firstBy();
  await page.click('[data-sort="name"]');           // 같은 것을 다시 누르면 방향이 뒤집힌다
  await page.waitForTimeout(250);
  const desc = await firstBy();
  ok(asc !== desc, '같은 정렬을 다시 누르면 방향이 뒤집힌다', `${asc.slice(0, 14)} ↔ ${desc.slice(0, 14)}`);

  /* 마감 없는 공고가 맨 위를 차지하면 급한 것이 안 보인다 */
  await page.click('[data-sort="deadline"]');
  await page.waitForTimeout(250);
  ok(!/기한|미확인/.test(await firstBy()) , '마감 임박순에서 기한 미확인이 맨 위에 오지 않는다');

  /* ⑬ 되돌릴 수 없는 동작의 확인 (B5) — window.confirm이 아니라 대상을 보여 주는 시트 */
  /* '되돌리기'는 **검수 전 공고에만** 붙는다 — 아무 줄이나 고르면 그 버튼이 없다.
     그래서 컨펌 작업대(전부 검수 전)에서 연다. */
  await page.evaluate(() => { window.__confirmUsed = 0; const o = window.confirm;
    window.confirm = () => { window.__confirmUsed += 1; return false; }; window.__origConfirm = o; });
  await page.click('.tab[data-tab="review"]');
  await page.waitForSelector('#screen-review:not([hidden])');
  await page.click('#screen-review [data-row]');
  await page.waitForSelector('#sheet:not([hidden])');
  await page.click('#sheet [data-act="revert"]');
  await page.waitForTimeout(400);

  const askText = await page.textContent('#sheet');
  const usedConfirm = await page.evaluate(() => { window.confirm = window.__origConfirm; return window.__confirmUsed; });
  ok(usedConfirm === 0, '되돌리기에 브라우저 기본 confirm을 쓰지 않는다');
  ok(/차단/.test(askText) && /되돌리기/.test(askText),
    '되돌리기 확인 화면이 무엇을 하는지 보여 준다');
  ok(await page.locator('#sheet [data-rows] [data-row]').count() >= 1, '어느 공고인지 목록으로 보여 준다');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(200);

  /* ⑭ 밝게/어둡게 — 🔴 **검사를 지웠다. 고장이 아니라 결정의 결과다** (2026-09-13).
     개발자 지시 *"디자인 측면에서도 앱1과 같은 체계를 맞춰줘"* 에 따라 관리자 화면의
     어두운 화면을 없앴다. 앱1이 밝은 한 벌뿐이기 때문이고(style.css 2067 — "다크모드 규칙을
     넣지 말 것"), 관리자만 어두운 화면을 두니 실제로 어긋남이 있었다 — `--shadow` 가 어두운
     정의 두 벌 중 한 벌에만 있어 밝은 OS 에서 어둡게 바꾸면 밝은 화면용 그림자가 남았다.
     그래서 여기 있던 검사 둘('테마 버튼이 실제로 화면 밝기를 바꾼다' · '고른 밝기를 기억한다')이
     가리키던 `#btn-theme` 가 더는 없다.
     ⚠️ 되살리려면 **앱1과 함께** 해야 한다. 관리자만 되살리면 같은 어긋남이 돌아온다.
     그 대신 지금 지켜야 하는 것은 '어두운 화면이 다시 생기지 않는 것' 이라, 아래에서 그것을 센다. */
  ok(await page.locator('#btn-theme').count() === 0,
    '밝기 전환 버튼이 없다 (앱1과 같은 밝은 화면 한 벌)');
  ok(await page.evaluate(() => document.documentElement.getAttribute('data-theme')) === null,
    '화면에 밝기 속성이 붙지 않는다');

  /* ⑮ 시트가 끝까지 스크롤되는가 (2026-08-09 개발자 제보)
     flex 세로 배치는 내용이 넘치면 **자식을 눌러 줄인다**. 그래서 안쪽 스크롤 상자만
     스크롤되고 시트는 넘치지 않아 **맨 아래 칸이 납작하게 눌려 보이지 않았다.** */
  await gotoForms(page);
  const withUse = Object.keys(forms.templates).find((id) => reg.items.some((x) => x.formId === id));
  if (withUse) {
    await page.click(`#screen-list tr[data-form="${withUse}"]`);
    await page.waitForSelector('#sheet:not([hidden])');
    const geom = await page.evaluate(() => {
      const sh = document.querySelector('#sheet');
      const last = sh.querySelector('[data-rows]:last-of-type');
      return {
        scrollable: sh.scrollHeight > sh.clientHeight + 4,
        lastH: last ? Math.round(last.getBoundingClientRect().height) : -1,
      };
    });
    ok(geom.scrollable, '시트 내용이 넘치면 시트가 실제로 스크롤된다');
    ok(geom.lastH > 20, '맨 아래 칸이 눌리지 않는다 (이 양식을 쓰는 공고)', `높이 ${geom.lastH}px`);
    await page.keyboard.press('Escape');
    await page.waitForTimeout(200);
  } else {
    ok(true, '시트 스크롤 — 연결된 공고가 있는 양식이 없어 건너뜀');
  }

  /* ⑯ 선택 바가 헤더 뒤로 숨지 않는가 — 위에 붙이면 sticky 헤더에 가려진다 */
  await page.click('.tab[data-tab="review"]');
  await page.waitForSelector('#screen-review:not([hidden])');
  await page.click('[data-sel="urgent"]');
  await page.waitForTimeout(250);
  const barGeom = await page.evaluate(() => {
    const bar = document.querySelector('[data-selbar]');
    if (!bar) return null;
    const top = document.querySelector('.topbar').getBoundingClientRect();
    const b = bar.getBoundingClientRect();
    return { pos: getComputedStyle(bar).position, overlapsHeader: b.top < top.bottom, inView: b.bottom <= window.innerHeight + 2 };
  });
  ok(barGeom && barGeom.pos === 'fixed', '선택 바가 화면에 고정된다');
  ok(barGeom && !barGeom.overlapsHeader, '선택 바가 헤더 뒤로 숨지 않는다');
  ok(barGeom && barGeom.inView, '선택 바가 화면 안에 보인다');
  /* 화면 안내 문구와 실제 위치가 어긋나면 안 된다 (예전엔 '아래'라 적고 위에 붙였다) */
  ok(/화면 아래/.test(await page.textContent('#screen-review')), '안내 문구가 실제 위치와 맞다');

  /* 🔴 ⑯-2 **화면 제목 밑줄은 고른 뒤에도 남아야 한다** (2026-09-14 코드 리뷰가 잡았다).
     이 화면은 제목 **앞에** 선택 바를 그리는데 그 바는 고른 것이 있을 때만 나온다. 밑줄을
     `:first-child` 로 찾고 있었더니, 체크를 하나 누르는 순간 밑줄이 사라지고 대신 제목 위에
     가로줄이 그어졌다(잰 값: 96.73px → 0 · border-top 0 → 1px). 지금은 표식으로 찾는다. */
  const titleNow = await page.evaluate(() => {
    const h = document.querySelector('#screen-review [data-screen-title] h2');
    if (!h) return null;
    return { under: getComputedStyle(h, '::after').width,
             rule: getComputedStyle(h.parentElement).borderTopWidth };
  });
  ok(titleNow && parseFloat(titleNow.under) > 10, '고른 뒤에도 화면 제목 밑줄이 남는다', JSON.stringify(titleNow));
  ok(titleNow && parseFloat(titleNow.rule) === 0, '고른 뒤에도 화면 제목 위에 줄이 안 생긴다', JSON.stringify(titleNow));

  /* 🔴 ⑯-3 **탭을 연 직후에도** 선택 바가 화면 안에 있어야 한다 (2026-09-14).
     화면(.screen)에 등장 애니메이션이 있고 그것이 transform 을 쓰면, 도는 동안 그 화면이
     `position: fixed` 의 기준을 가로채 선택 바가 화면 밖으로 밀린다. 처음엔 `both` 라
     **영구히** 4,054px 아래였고(이 검사가 잡았다), `backwards` 로 고친 뒤에도 **0.22초 동안은**
     같았다. 지금은 등장에서 transform 을 뺐다 — 이 검사는 그것이 되돌아오면 빨간불이 된다.
     ⚠️ 기다리지 않고 잰다. 기다리면 애니가 끝나 버려 이 검사가 헛돈다. */
  await page.click('.tab[data-tab="list"]');
  await page.waitForTimeout(300);
  await page.click('.tab[data-tab="review"]');
  const barEarly = await page.evaluate(() => {
    const bar = document.querySelector('[data-selbar]');
    if (!bar) return null;
    const b = bar.getBoundingClientRect();
    return { inView: b.bottom <= window.innerHeight + 2, bottom: Math.round(b.bottom),
             screenTransform: getComputedStyle(bar.closest('.screen')).transform };
  });
  ok(barEarly && barEarly.inView, '탭을 연 직후에도 선택 바가 화면 안에 있다', JSON.stringify(barEarly));
  ok(barEarly && barEarly.screenTransform === 'none',
    '  화면에 transform 이 없다 (있으면 화면 안의 fixed 가 전부 기준을 잃는다)', JSON.stringify(barEarly));

  /* 🔴 ⑯-4 유리(backdrop-filter) 도 **transform 과 같은 함정**이다 — 그 안에 fixed 를 두면
     기준이 화면이 아니라 그 유리가 된다. 지금은 하나도 없다(2026-09-14 실측). 나중에 머리줄
     안에 고정 요소를 하나 넣는 순간 조용히 같은 일이 나므로 여기서 센다. */
  const glassFixed = await page.evaluate(() => {
    const out = [];
    document.querySelectorAll('.topbar, .group-head').forEach((g) => {
      g.querySelectorAll('*').forEach((e) => {
        const pos = getComputedStyle(e).position;
        if (pos === 'fixed' || pos === 'absolute') out.push((g.className || '?') + ' > ' + (e.className || e.tagName));
      });
    });
    return out;
  });
  ok(glassFixed.length === 0, '유리(머리줄·구획 머리) 안에 화면 고정 요소가 없다', JSON.stringify(glassFixed));

  await page.click('[data-sel="none"]');
  await page.waitForTimeout(200);

  /* 🔴 ⑯-5 **구획 머리 글자와 줄 제목이 같은 자리에 선다** (2026-09-14 코드 리뷰).
     구획 머리의 좌우 여백을 0 으로 두었더니 제목이 줄보다 16px 왼쪽에 섰다(66 vs 82).
     앱1 은 둘이 정확히 같은 x 에 선다. 밀도를 바꿔도 같아야 한다. */
  await page.click('.tab[data-tab="list"]');
  await page.waitForSelector('#screen-list:not([hidden])');
  /* 🔴 앞 단계가 '양식 보기'로 바꿔 놓았을 수 있다 — 공고 보기로 되돌리고 필터도 푼다.
     안 그러면 잴 것이 없어 이 검사가 **영영 건너뛴 채 초록불**이 된다. */
  const back = await page.$('#screen-list [data-lview="notices"]');
  if (back) { await back.click(); await page.waitForTimeout(300); }
  const all = await page.$('#screen-list [data-st="all"], #screen-list .ftag-all');
  if (all) { await all.click(); await page.waitForTimeout(300); }
  await page.waitForTimeout(400);
  /* 🔴 모양(클래스)이 아니라 **표식**으로 찾는다 — 이 화면의 규칙이다 */
  const alignAt = async () => page.evaluate(() => {
    const sc = document.querySelector('#screen-list');
    const g = sc.querySelector('[data-group-head]'); const t = sc.querySelector('[data-row-title]');
    if (!g || !t) return { missing: { head: !g, rowTitle: !t } };
    return { head: Math.round(g.getBoundingClientRect().x + parseFloat(getComputedStyle(g).paddingLeft)),
             row: Math.round(t.getBoundingClientRect().x) };
  });
  const alignNormal = await alignAt();
  await page.evaluate(() => document.documentElement.setAttribute('data-density', 'compact'));
  await page.waitForTimeout(250);
  const alignCompact = await alignAt();
  await page.evaluate(() => document.documentElement.removeAttribute('data-density'));
  await page.waitForTimeout(200);
  /* ⚠️ **없으면 조용히 통과시키지 않는다** — 무엇이 없었는지 적고 건너뛴다(이 저장소가
     'ㅇㅇ이 없어 0건인 채 초록불'로 여러 번 당했다). 픽스처에 구획이 생기면 저절로 켜진다. */
  if (alignNormal && alignNormal.missing) {
    ok(true, `구획 머리 정렬 — 잴 것이 없어 건너뜀 ${JSON.stringify(alignNormal.missing)}`);
  } else {
    ok(alignNormal && alignNormal.head === alignNormal.row,
      '구획 머리 글자가 줄 제목과 같은 자리에 선다', JSON.stringify(alignNormal));
    ok(alignCompact && !alignCompact.missing && alignCompact.head === alignCompact.row,
      '  촘촘히 볼 때도 같다 (밀도를 바꿔도 제목이 옆으로 안 움직인다)', JSON.stringify(alignCompact));
  }

  /* 🔴 ⑯-6 **구역 머리 바로 밑의 빈 안내가 선을 또 긋지 않는다** (2026-09-14).
     `선(구역 머리) → 제목 → 선(빈 안내)` 샌드위치가 세 곳 있었다. 앱1 이 똑같이 겪고
     `.empty:first-child` 로 고쳤는데, 이 화면에서는 앞에 `.sec-head` 가 있어 그것만으로는
     안 잡힌다(`.sec-head + .empty` 가 필요하다). */
  const sandwich = await page.evaluate(() => {
    const bad = [];
    for (const t of ['todo', 'list', 'review', 'robots', 'insta']) {
      document.querySelectorAll(`#screen-${t} .empty`).forEach((e) => {
        const prev = e.previousElementSibling;
        if (prev && parseFloat(getComputedStyle(prev).borderTopWidth) > 0
            && parseFloat(getComputedStyle(e).borderTopWidth) > 0) bad.push(t + ': ' + e.textContent.trim().slice(0, 20));
      });
    }
    return bad;
  });
  ok(sandwich.length === 0, '제목이 선 두 개 사이에 끼지 않는다', JSON.stringify(sandwich));
  await page.click('.tab[data-tab="review"]');
  await page.waitForTimeout(200);

  /* ⑰ 자격 요건 편집 (D1) — 예전엔 화면에서 **읽기 전용**이라 못 읽은 자격을 채울 수 없었다.
     🔴 기계 판정용(eligibility)과 사람이 읽는 문장(eligibilityLines)이 섞이면
     매칭·알림·홈 합계가 조용히 망가진다. 보내는 내용에서 그 분리를 확인한다. */
  await page.click('.tab[data-tab="review"]');
  await page.waitForSelector('#screen-review:not([hidden])');
  await page.click('#screen-review [data-row]');
  await page.waitForSelector('#sheet:not([hidden])');

  ok(await page.locator('#sheet [data-eg]').count() >= 6, '자격을 화면에서 고칠 수 있다 (읽기 전용이 아니다)');
  ok(await page.locator('#sheet #eg-verified').count() === 1, "'제한 없음을 확인했다' 체크칸이 있다");

  await page.fill('#sheet #eg-minGpa', '3.5');
  await page.fill('#sheet #eg-years', '1,2');
  await page.fill('#sheet #eg-lines', '1) 본교 재학생\n2) 직전 학기 성적 3.5 이상');
  const picks = await page.locator('#sheet [data-eline]').count();
  if (picks) await page.locator('#sheet [data-eline]').first().check();

  /* 앞선 검사(등록)가 결과를 기다리며 `jobBusy` 잠금을 6분간 붙들고 있으면
     이 저장 요청이 "앞선 작업이 아직 끝나지 않았어요"로 막힌다(제품이 옳다).
     그래서 '실행 결과'도 함께 흉내 내 앞 작업이 끝나게 한다. */
  await page.route('**/actions/workflows/**/runs**', (route) => route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify({
      workflow_runs: [{
        id: 2, status: 'completed', conclusion: 'success',
        created_at: new Date(Date.now() + 5000).toISOString(),
        html_url: 'https://example.invalid/run',
      }],
    }),
  }));
  await page.waitForFunction(() => {
    const t = document.querySelector('#job-text')?.textContent || '';
    return !/요청을 보냈어요|반영 중/.test(t);
  }, null, { timeout: 25000 }).catch(() => {});

  let editSent = null;
  await page.route('**/actions/workflows/**/dispatches', (route) => {
    try { editSent = JSON.parse(route.request().postData() || '{}'); } catch { editSent = 'parse-fail'; }
    route.fulfill({ status: 204, body: '' });
  });
  /* 🔴 저장은 이제 **바로 보내지 않는다** (2026-09-13) — 장부에 모았다가
     '한꺼번에 반영' 한 번으로 나간다. 한 건마다 GitHub 작업이 끝나기를 기다리던 것이
     하루치 대기의 대부분이었기 때문이다(건당 30~60초 × 13건).
     그래서 검사도 저장 → 한꺼번에 반영 두 걸음으로 간다. **보는 것은 그대로다** —
     어떤 값이 어느 칸으로 나가는가. */
  await page.click('#sheet [data-act="save"]');
  await page.waitForTimeout(300);
  ok(editSent === null, '저장을 눌러도 아직 보내지 않는다 (모아 뒀다가 한 번에)');
  ok(await page.locator('#pending-bar:not([hidden])').count() === 1,
    '모아 둔 수정이 있다고 화면이 말한다');
  /* 🔴 '한꺼번에 반영' 은 이제 **바로 안 보낸다** (2026-09-14) — 무엇이 바뀌는지 전후로
     보여 주고 한 번 더 묻는다. 화면이 '전부 몇 칸' 을 늘어놓지 않는지까지 본다:
     화면은 `years:'1,2'` 를 보내는데 저장소는 `[1,2]` 로 넣으므로 날것끼리 대 보면
     **안 바뀐 칸이 '바뀜' 으로** 뜬다(그래서 tools/edit-diff.mjs 한 곳으로 센다). */
  await page.click('[data-act="flush"]');
  await page.waitForTimeout(400);
  ok(editSent === null, '「한꺼번에 반영」도 바로 보내지 않는다 — 먼저 무엇이 바뀌는지 보여 준다');
  /* 🔴 화면이 센 것을 화면에게 다시 묻지 않는다 — 같은 함수를 두 번 부르면 어떤 규칙을 써도
     늘 같은 수가 나와 이 검사가 헛돈다(만들면서 실제로 그랬다). **Node 에서** 공용 원본
     `tools/edit-diff.mjs` 로 따로 세어 댄다. */
  const staged = await page.evaluate(() => [...window.__admin.pendingMap().entries()]
    .map(([id, patch]) => ({ id, patch })));
  const { diffPatch } = await import(
    require('node:url').pathToFileURL(path.join(ROOT, 'tools/edit-diff.mjs')).href);
  const calcN = staged.reduce((a, x) => a
    + diffPatch((PAGE_ITEMS || []).find((it) => it.id === x.id) || {}, x.patch).length, 0);
  const shownN = await page.locator('#sheet [data-diff-row]').count();
  const stagedKeys = staged.reduce((a, x) => a + Object.keys(x.patch).length, 0);
  ok(shownN >= 1, '바뀌는 칸을 전후로 보여 준다', `${shownN}칸`);
  ok(shownN === calcN,
    '보여 주는 칸 수가 저장소가 실제로 바꾸는 칸 수와 같다 (보낸 키를 다 늘어놓지 않는다)',
    `화면 ${shownN} / Node 계산 ${calcN} / 보낸 키 ${stagedKeys}`);
  ok(stagedKeys > calcN,
    '  (보낸 키가 바뀌는 칸보다 많다 — 이 검사가 헛돌지 않는다)', `${stagedKeys} > ${calcN}`);
  await page.click('#sheet [data-ask-go]');
  await page.waitForTimeout(700);
  const sentPayload = (() => { try { return JSON.parse(editSent?.inputs?.payload || '{}'); } catch { return {}; } })();
  ok(Array.isArray(sentPayload.edits) && sentPayload.edits.length >= 1,
    '여러 건을 한 번에 보낼 수 있는 모양으로 나간다', `${(sentPayload.edits || []).length}건`);
  const ep = (sentPayload.edits && sentPayload.edits[0] && sentPayload.edits[0].patch) || {};

  ok(ep.eligibility && ep.eligibility.minGpa === '3.5' && ep.eligibility.years === '1,2',
    '기계 판정용 값이 eligibility로 간다');
  ok(Array.isArray(ep.eligibilityLines) && ep.eligibilityLines.length >= 2,
    '사람이 읽는 문장은 eligibilityLines로 따로 간다', `${(ep.eligibilityLines || []).length}줄`);
  ok(!Object.values(ep.eligibility || {}).some((v) => typeof v === 'string' && v.length > 40),
    '기계 판정칸에 긴 자유 문장이 섞이지 않는다');
  ok('eligibilityVerified' in ep, "'제한 없음 확인' 여부를 함께 보낸다");
  await page.unroute('**/actions/workflows/**/dispatches');
  await page.unroute('**/actions/workflows/**/runs**');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(200);

  /* ⑱ 양식 큐 조작 (D2) — 예전엔 알려만 주고 못 고쳤다 */
  await gotoForms(page);
  const pend = JSON.parse(fs.readFileSync(path.join(ROOT, 'collector/pending-forms.json'), 'utf8')).items || [];
  const waiting = pend.filter((q) => q.fetched && !q.schematized && !q.retired).length;
  if (waiting) {
    ok(await page.locator('[data-fq="retire"]').count() === waiting,
      '스키마화 대기 줄마다 그만 시도 버튼이 있다', `${waiting}건`);
    await page.locator('[data-fq="retire"]').first().click();
    await page.waitForSelector('#sheet:not([hidden])');
    const t = await page.textContent('#sheet');
    ok(/자동 재시도 멈추기/.test(t) && /리포트에는 계속 표시/.test(t),
      '멈추기 전에 무슨 일이 생기는지 알려 준다');
    await page.keyboard.press('Escape');
    await page.waitForTimeout(200);
  } else {
    ok(true, '양식 큐 — 대기 건이 없어 건너뜀');
  }
  /* 스키마 자체는 화면에서 만들지 않는다 — 원본과 같은 구조여야 하므로(운영 원칙 4) */
  ok(/스키마 자체는 화면에서 만들지 않습니다/.test(await page.textContent('#screen-list')),
    '스키마를 화면에서 만들지 않는 이유를 밝힌다');

  /* ⑲ 다시 그릴 때 잃는 것 (B7) — 필터를 누르면 스크롤·입력 중이던 값이 날아갔다.
        166줄을 훑다가 칩 하나 눌렀는데 맨 위로 튀면 훑던 자리를 다시 찾아야 한다. */
  await gotoNotices(page);   /* 🔴 보기 전환이 '양식' 으로 남아 있을 수 있다 — 공고 보기까지 확실히 간다 */
  await page.setViewportSize({ width: 420, height: 720 });
  await page.evaluate(() => window.scrollTo(0, 900));
  await page.waitForTimeout(60);
  const beforeY = await page.evaluate(() => window.scrollY);
  /* 🔴 Playwright의 click()은 누르기 전에 그 요소를 화면 안으로 **끌어온다** —
     그러면 우리가 재려는 스크롤 위치를 검사 도구가 먼저 망가뜨린다.
     실제 사용자는 이미 보이는 칩을 누르므로, 여기서는 끌어오지 않고 그대로 누른다. */
  await page.evaluate(() => document.querySelector('#screen-list [data-sort="listed"]').click());
  await page.waitForTimeout(120);
  const afterY = await page.evaluate(() => window.scrollY);
  ok(beforeY > 300 && Math.abs(afterY - beforeY) < 60,
    '정렬을 바꿔도 훑던 자리를 잃지 않는다', `${beforeY} → ${afterY}`);

  /* 검색칸은 글자를 칠 때마다 다시 그려진다 — 초점과 커서 자리까지 지켜야 이어서 칠 수 있다 */
  await page.fill('#f-q', '장학');
  await page.waitForTimeout(400);
  const caret = await page.evaluate(() => {
    const el = document.querySelector('#f-q');
    return { focused: document.activeElement === el, v: el.value, pos: el.selectionStart };
  });
  ok(caret.focused && caret.v === '장학' && caret.pos === 2,
    '검색 중에 초점과 커서 자리가 유지된다', JSON.stringify(caret));
  await page.fill('#f-q', '');
  await page.waitForTimeout(400);

  /* ⑳ 스캔 지점 (B0-6) — 마감 임박순일 때만 구획으로 나눈다 */
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.evaluate(() => document.querySelector('#screen-list [data-sort="deadline"]').click());
  await page.waitForTimeout(150);
  if (await page.locator('#screen-list [data-sort="deadline"].on .c').textContent() !== '↑') {
    await page.evaluate(() => document.querySelector('#screen-list [data-sort="deadline"]').click());
    await page.waitForTimeout(150);
  }
  const groups = await page.locator('#screen-list [data-group-head]').count();
  ok(groups >= 2, '마감 임박순에서는 기한 구획으로 나뉜다', `${groups}구획`);
  /* 🔴 **끝난 공고가 첫 화면을 차지하지 않는다** (2026-09-13).
     실측으로 48건 중 28건이 마감 지난 것이었고, 기본 정렬(마감 임박순)의 첫 구획이
     「마감 지남 28건」이었다 — 정작 봐야 할 검수 전 14건은 한참 스크롤해야 나왔다.
     ⚠️ 숨긴 것이 아니다. 자리만 뒤로 옮겼는지 본다(건수는 위 검사가 48/48로 지킨다). */
  {
    const heads = await page.evaluate(() => [...document.querySelectorAll('#screen-list [data-group-head]')]
      .map((h) => h.textContent.trim()));
    const over = heads.findIndex((h) => /마감 지남/.test(h));
    ok(over !== 0, '마감 임박순에서 끝난 공고가 맨 위에 오지 않는다',
      heads.length ? heads.map((h) => h.split(' ')[0]).join(' → ') : '구획 없음');
    if (over >= 0) {
      ok(over === heads.length - 1 || /기한 미확인/.test(heads[heads.length - 1] || ''),
        "'마감 지남' 은 맨 아래 구획이다");
    }
  }
  const grouped = await page.evaluate(() => {
    const heads = [...document.querySelectorAll('#screen-list [data-group-head]')];
    const sum = [...document.querySelectorAll('#screen-list [data-group] [data-rows]')]
      .reduce((a, b) => a + b.children.length, 0);
    const all = document.querySelectorAll('#screen-list [data-row]').length;
    const sticky = heads[0] && getComputedStyle(heads[0]).position;
    return { sum, all, sticky, labels: heads.map((h) => h.firstChild.textContent.trim()) };
  });
  ok(grouped.sum === grouped.all, '구획으로 나눠도 공고가 한 건도 사라지지 않는다',
    `${grouped.sum}/${grouped.all}건`);
  ok(grouped.sticky === 'sticky', '구획 제목은 스크롤 중에도 화면에 남는다', grouped.sticky);
  await page.evaluate(() => document.querySelector('#screen-list [data-sort="name"]').click());
  await page.waitForTimeout(150);
  ok(await page.locator('#screen-list [data-group-head]').count() === 0,
    '제목순에서는 구획을 만들지 않는다 (기한 구획이 뜻을 잃으므로)');

  /* ㉑ 밀도 (B0-7) — 글자를 줄이지 않고 줄 간격만 줄인다 */
  const dens = await page.evaluate(() => {
    const row = document.querySelector('#screen-list [data-row]');
    const before = { pad: getComputedStyle(row).paddingTop,
      font: getComputedStyle(row.querySelector('.t')).fontSize };
    document.querySelector('#btn-density').click();
    const after = { pad: getComputedStyle(row).paddingTop,
      font: getComputedStyle(row.querySelector('.t')).fontSize,
      saved: localStorage.getItem('handaejang.admin.density'),
      attr: document.documentElement.getAttribute('data-density') };
    return { before, after };
  });
  ok(parseFloat(dens.after.pad) < parseFloat(dens.before.pad),
    '촘촘하게를 켜면 줄 간격이 실제로 줄어든다', `${dens.before.pad} → ${dens.after.pad}`);
  ok(dens.after.font === dens.before.font,
    '촘촘하게가 글자를 작게 만들지는 않는다 (대비·치수 규칙 유지)', dens.after.font);
  ok(dens.after.saved === 'compact' && dens.after.attr === 'compact',
    '고른 밀도가 기기에 남는다');
  await page.evaluate(() => document.querySelector('#btn-density').click());
  await page.waitForTimeout(100);

  /* ㉒ 좁은 화면의 표 (B0-10) — 넘칠 때만 안내가 붙는다.
        전 화면을 돌며 재는 이유: 한 화면만 보면 그 화면의 표가 안 넘칠 때
        **안내가 한 번도 안 뜨는데도 검사는 통과**한다(뜻 없는 검사가 된다). */
  const hints = {};
  /* ⚠️ 화면이 다섯으로 줄었다 — 양식은 「목록」의 보기 전환이라 따로 한 번 더 돈다.
     그래야 예전에 보던 표(양식 표)를 계속 본다. */
  for (const n of ['todo', 'list', 'listForms', 'review', 'robots']) {
    if (n === 'listForms') await gotoForms(page);
    else await page.click(`.tab[data-tab="${n}"]`);
    await page.waitForTimeout(200);
    hints[n] = await page.evaluate((s2) => [...document.querySelectorAll(`#screen-${s2} .scroller`)]
      .map((sc) => ({ over: sc.scrollWidth > sc.clientWidth + 4,
        hint: sc.nextElementSibling?.classList.contains('scroll-hint') || false })),
    n === 'listForms' ? 'list' : n);
  }
  const flat = Object.values(hints).flat();
  ok(flat.some((x) => x.over), '좁은 화면에서 실제로 넘치는 표가 있다 (검사가 헛돌지 않는다)',
    `${flat.filter((x) => x.over).length}/${flat.length}개`);
  ok(flat.length > 0 && flat.every((x) => x.over === x.hint),
    '표가 넘칠 때만 옆으로 밀라고 안내한다 (안 넘치면 안 붙는다)',
    JSON.stringify(hints));

  /* ㉓ 시트 하단 바 (B0-11) — 저장 버튼이 스크롤에 묻히면 안 된다 */
  await gotoNotices(page);   /* 🔴 보기 전환이 '양식' 으로 남아 있을 수 있다 — 공고 보기까지 확실히 간다 */
  await page.locator('#screen-list [data-row]').first().click();
  await page.waitForSelector('#sheet:not([hidden])');
  const foot = await page.evaluate(() => {
    const f = document.querySelector('#sheet .sheet-foot');
    if (!f) return null;
    const sheet = document.querySelector('#sheet');
    sheet.scrollTop = sheet.scrollHeight;      // 맨 아래
    const atEnd = f.getBoundingClientRect();
    sheet.scrollTop = 0;                        // 맨 위
    const atTop = f.getBoundingClientRect();
    return { pos: getComputedStyle(f).position, atTop: atTop.height,
      visibleAtTop: atTop.bottom <= window.innerHeight + 1 && atTop.height > 0,
      atEnd: atEnd.height };
  });
  ok(foot && foot.pos === 'sticky', '시트 아래 버튼 줄이 화면에 붙어 있다', foot?.pos);
  ok(foot && foot.visibleAtTop && foot.atTop > 20,
    '시트를 맨 위로 올려도 저장 버튼이 보인다', JSON.stringify(foot));
  await page.keyboard.press('Escape');
  await page.waitForTimeout(200);
  await page.setViewportSize({ width: 1280, height: 900 });

  /* 데이터 읽기 실패를 조용히 넘기지 않는가 (A1) — 없는 파일을 읽게 해 배너를 확인한다 */
  const failShown = await page.evaluate(async () => {
    const w = window.__admin;
    if (!w) return 'no-admin';
    w.D.failed = [{ path: 'data/registered.json', why: '응답 500' }];
    document.querySelector('#datafail').hidden = true;
    w.renderDataFail();
    const box = document.querySelector('#datafail');
    return (!box.hidden && /믿지 마세요/.test(box.textContent)) ? 'shown' : 'hidden';
  });
  ok(failShown === 'shown', '데이터를 못 읽으면 화면 맨 위에 경고가 뜬다', failShown);

  /* 입력이 필요한 로봇 — 실제로 눌러 본다 (알림 띠를 덮어쓰므로 맨 끝에서) */
  await page.click('.tab[data-tab="robots"]');
  await page.waitForSelector('#screen-robots:not([hidden])');
  /* 🔴 입력 칸은 이제 로봇마다 여러 개다(`[data-run-key]`) — 옛 표식 `data-run-input-name`
     하나만 보던 검사는 그 이름이 없어지는 순간 조용히 0건을 눌렀다. */
  await page.fill('#screen-robots [data-run-input="fetch-page.yml"]', '');
  await page.click('#screen-robots [data-run="fetch-page.yml"]');
  await page.waitForTimeout(200);
  ok(/먼저 채우세요|주소를 넣어/.test(await page.textContent('#job') || ''),
    '주소 없이 누르면 실행하지 않고 알려 준다');
  await page.fill('#screen-robots [data-run-input="fetch-page.yml"]', 'ftp://x');
  await page.click('#screen-robots [data-run="fetch-page.yml"]');
  await page.waitForTimeout(200);
  ok(/http/.test(await page.textContent('#job') || ''),
    'http 가 아닌 주소도 막는다');

  /* 화면 이름이 주소에 남는가 — "로봇 탭 보세요"를 링크로 전할 수 있어야 한다 */
  ok(/#robots$/.test(page.url()), '지금 보는 화면이 주소에 남는다', page.url().split('/').pop());
  await page.evaluate(() => { location.hash = '#list'; });
  await page.waitForTimeout(300);
  ok(await page.isVisible('#screen-list'), '주소의 화면 이름으로 그 화면이 열린다');
  /* 🔴 없어진 화면 이름으로 들어와도 **갇히지 않는다** — 예전 링크('#quality')를
     아직 쓰는 사람이 있다. 모르는 이름이면 기본 화면이 열려야 한다. */
  await page.evaluate(() => { location.hash = '#quality'; });
  await page.waitForTimeout(300);
  ok(await page.evaluate(() => [...document.querySelectorAll('section.screen')]
    .some((el) => !el.hidden)), '없어진 옛 화면 이름으로 들어와도 빈 화면에 갇히지 않는다');

  /* ══ 경고마다 고치는 로봇 (2026-09-14 · 「지금 바로 ④」) ═══════════════════
     예전엔 원인 한 줄에 버튼 하나였고, 그 버튼이 **입력 없이** 로봇을 깨웠다.
     `eligibility-fill.yml` 의 mode 기본값은 '전부' 라 한 번 누르면 전수(약 2,229원)가 돌고,
     `deep-fetch.yml` 의 form_targets 기본값은 엉뚱한 공고('조병두')다. */
  /* 🔴 앞선 관리자 조정이 '실행 결과'를 기다리며 `jobBusy` 를 붙들고 있으면 아래 저장이
     전부 막힌다 — 제품이 옳다(반만 반영되면 안 된다). 그러니 **먼저 끝나게 해 준다**.
     ⚠️ 이걸 빼면 아래 세 항목이 '0건' 으로 조용히 실패한다(실제로 겪었다). */
  await page.route('**/actions/workflows/**/runs**', (route) => route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify({
      workflow_runs: [{
        id: 9, status: 'completed', conclusion: 'success',
        created_at: new Date(Date.now() + 5000).toISOString(),
        html_url: 'https://example.invalid/run',
      }],
    }),
  }));
  await page.waitForFunction(() => !window.__admin.jobBusy(), null, { timeout: 30000 }).catch(() => {});

  await page.click('.tab[data-tab="todo"]');
  await page.waitForSelector('#screen-todo:not([hidden])');
  const fixBtns = await page.locator('#screen-todo [data-fixrun]').count();
  const fixCauses = await page.evaluate(() => new Set([...document.querySelectorAll('#screen-todo [data-fixrun]')]
    .map((b) => b.dataset.fixrun)).size);
  ok(fixBtns >= 1, '경고 줄에 고치는 로봇 버튼이 있다', `${fixBtns}개 · 원인 ${fixCauses}가지`);
  /* 화면 어디에도 '사람에게 시키는 말' 이 없다 — 개발자는 코드 지식이 없다 */
  const todoText2 = await page.textContent('#screen-todo');
  ok(!/push\s*하세요|파일을\s*고쳐/.test(todoText2), "'파일을 고쳐서 push 하세요' 같은 말이 없다");

  let fixSent = null;
  await page.route('**/actions/workflows/**/dispatches', (route) => {
    try { fixSent = JSON.parse(route.request().postData() || '{}'); } catch { fixSent = 'parse-fail'; }
    route.fulfill({ status: 204, body: '' });
  });
  const mainFix = page.locator('#screen-todo [data-fixrun="eligibility-fill.yml"][data-fixplan="main"]').first();
  if (await mainFix.count()) {
    await mainFix.click();
    await page.waitForSelector('#sheet:not([hidden])');
    ok(/원/.test(await page.textContent('#sheet') || ''),
      '돈이 나가는 로봇은 금액을 글자로 한 번 더 말한다');
    await page.click('#sheet [data-ask-go]');
    await page.waitForTimeout(400);
    const inp = (fixSent && fixSent.inputs) || {};
    ok(inp.mode === '시범 3건만',
      "눈에 띄는 버튼은 '시범 3건만' 으로 부른다 (기본값 '전부' 가 그대로 나가지 않는다)", JSON.stringify(inp));
    fixSent = null;
    await page.locator('#screen-todo [data-fixrun="eligibility-fill.yml"][data-fixplan="all"]').first().click();
    await page.waitForSelector('#sheet:not([hidden])');
    await page.click('#sheet [data-ask-go]');
    await page.waitForTimeout(400);
    ok(((fixSent && fixSent.inputs) || {}).mode === '전부', "흐린 버튼만 '전부' 로 부른다");
    /* 🔴 심층 수집은 **지금 걸린 공고**의 첨부를 받아야 한다 — 값을 안 보내면 워크플로
       기본값('조병두')이 이겨 엉뚱한 공고를 받아 온다(실측). */
    const deep = page.locator('#screen-todo [data-fixrun="deep-fetch.yml"]').first();
    if (await deep.count()) {
      fixSent = null;
      await deep.click();
      await page.waitForSelector('#sheet:not([hidden])');
      await page.click('#sheet [data-ask-go]');
      await page.waitForTimeout(400);
      const ft = ((fixSent && fixSent.inputs) || {}).form_targets || '';
      ok(ft.length > 1 && ft !== '조병두',
        '심층 수집은 지금 걸린 공고 제목을 보낸다 (워크플로 기본값이 그대로 나가지 않는다)',
        ft.slice(0, 40));
    } else {
      ok(true, '양식 정보가 빠진 공고가 0건이라 심층 수집 버튼을 못 눌렀다');
    }
  } else {
    ok(false, "자격 미확보 경고가 0건이라 '고치는 로봇' 버튼을 못 눌렀다 (규칙이 되돌아갔는지 보세요)");
  }
  await page.unroute('**/actions/workflows/**/dispatches');

  /* ══ 교외인데 한 학교에만 보이는 공고 — 센 결과만 (C2) ══════════════════
     🔴 **날것 원문에서 세면 안 된다.** 학교 게시판 페이지는 메뉴·머리말에 학교 이름이 늘
        들어 있어 17건 중 16건이 걸린다(실측). 아래가 그것을 잡는다 —
        메뉴를 걷어내지 않으면 '한 번도 안 나온 건수'가 화면과 Node 계산에서 갈라진다. */
  {
    const { pathToFileURL } = require('node:url');
    const ns = await import(pathToFileURL(path.join(ROOT, 'collector/notice-source.mjs')).href);
    const pb = await import(pathToFileURL(path.join(ROOT, 'collector/page-boilerplate.mjs')).href);
    const rd = (rel) => { try { return JSON.parse(fs.readFileSync(path.join(ROOT, rel), 'utf8')); } catch { return null; } };
    const texts = rd('collector/extracted/notices-text.json') || [];
    const bodies = rd('collector/extracted/browser-bodies.json') || {};
    const idx = ns.indexTexts(texts, bodies);
    const strip = pb.makeStripper(texts);
    /* 별칭은 앱1의 UNIV_ALIASES 하나다 — 지어내지 않는다 */
    const dataJs = fs.readFileSync(path.join(ROOT, 'data.js'), 'utf8');
    const at = dataJs.indexOf('const UNIV_ALIASES = {');
    // eslint-disable-next-line no-new-func
    const ALIAS = new Function(`return ${dataJs.slice(dataJs.indexOf('{', at), dataJs.indexOf('\n};', at) + 2)}`)();
    const MARK = String.fromCharCode(0);

    const wide = (PAGE_ITEMS || []).filter((it) => it.type === '교외' && (it.eligibility || {}).schoolOnly);
    const calc = wide.map((it) => {
      const src = ns.sourceFor(it, idx);
      if (!ns.hasText(src) || ns.looksLikeErrorPage(src.text)) return 'nosrc';
      const body = strip(src.url || '', src.text);
      const school = it.eligibility.schoolOnly;
      const words = [school, ...Object.keys(ALIAS).filter((k) => ALIAS[k] === school)]
        .sort((a, b) => b.length - a.length);
      let rest = body; let hit = 0;
      for (const w of words) { const n = rest.split(w).length - 1; if (n) { hit += n; rest = rest.split(w).join(MARK); } }
      return hit ? 'hit' : 'zero';
    });
    const calcZero = calc.filter((x) => x === 'zero').length;
    const calcNosrc = calc.filter((x) => x === 'nosrc').length;

    await page.click('#todo-src-scan > summary');
    await page.waitForSelector('[data-scope-wide]', { timeout: 20000 });
    const shown = await page.locator('[data-scope-wide] [data-scope-row]').count();
    ok(shown === wide.length, '교외인데 한 학교에만 보이는 공고를 전부 줄로 보여 준다',
      `화면 ${shown} / 계산 ${wide.length}`);
    const seen = await page.evaluate(() => {
      const w = window.__admin;
      const st = w.scopeWideItems().map((it) => w.scopeCount(it).state);
      return { zero: st.filter((x) => x === 'zero').length, nosrc: st.filter((x) => x === 'nosrc').length };
    });
    ok(seen.zero === calcZero,
      '🔴 한 번도 안 나온 건수가 화면과 저장소 계산에서 같다 (메뉴를 걷어내고 센다)',
      `화면 ${seen.zero} / 계산 ${calcZero}`);
    ok(seen.nosrc === calcNosrc, '원문이 없어 못 센 건수도 같다', `화면 ${seen.nosrc} / 계산 ${calcNosrc}`);
    const scopeText = await page.textContent('[data-scope-wide]');
    /* 🔴 **'보고도 못 찾았다' 와 '볼 것이 없었다' 를 갈라 적는가** — 모르는 것을 0으로 적으면
       사람이 '이건 전국이구나' 로 읽는다. 줄마다 어느 쪽인지 실제로 센다. */
    const lineKinds = await page.evaluate(() => {
      const w = window.__admin;
      return w.scopeWideItems().map((it, i) => ({
        state: w.scopeCount(it).state,
        text: (document.querySelectorAll('[data-scope-wide] [data-scope-count]')[i] || {}).textContent || '',
      }));
    });
    const nosrcLines = lineKinds.filter((x) => x.state === 'nosrc');
    const zeroLines = lineKinds.filter((x) => x.state === 'zero');
    ok(nosrcLines.every((x) => /셀 수 없습니다/.test(x.text) && !/찾지 못했습니다/.test(x.text)),
      '원문이 없는 줄은 「셀 수 없습니다」라고만 적는다 (안 세어 본 것을 0으로 적지 않는다)',
      `${nosrcLines.length}줄`);
    ok(zeroLines.every((x) => /한 번도 찾지 못했습니다/.test(x.text)),
      '한 번도 안 나온 줄은 본문 글자 수와 함께 그렇게 적는다', `${zeroLines.length}줄`);
    /* 🔴 화면이 판정하지 않는다 — 숫자와 인용문만 적는다 (운영 원칙 8-1) */
    ok(!/전국입니다|해당 없음|바꿔야 합니다|전국으로 바꿔야/.test(scopeText),
      '화면이 「전국이다/아니다」를 단정하지 않는다');
    ok(/사람이 정합니다/.test(await page.textContent('[data-scope-note]')),
      '누가 정하는지 화면이 말한다');

    /* 고른 것을 전국으로 — 나가는 payload 를 본다 */
    let scopeSent = null;
    await page.route('**/actions/workflows/**/dispatches', (route) => {
      try { scopeSent = JSON.parse(route.request().postData() || '{}'); } catch { scopeSent = 'parse-fail'; }
      route.fulfill({ status: 204, body: '' });
    });
    await page.evaluate(() => { window.__admin.pendingMap().clear(); });
    const picks = page.locator('[data-scope-wide] [data-scope-pick]');
    await picks.nth(0).check(); await picks.nth(1).check();
    await page.click('[data-scope-go]');
    await page.waitForTimeout(200);
    /* 상세에서 고쳐 둔 것이 살아 있는가 — 부분 patch 는 **덮어쓰기 병합**이어야 한다 */
    const merged = await page.evaluate(() => {
      const w = window.__admin;
      const id = [...w.pendingMap().keys()][0];
      w.pendingMap().set(id, { ...w.pendingMap().get(id), deadline: '2026-12-31' });
      w.goNationwide([id]);
      const p = w.pendingMap().get(id);
      return { id, deadline: p.deadline, elig: p.eligibility };
    });
    ok(merged.deadline === '2026-12-31', '먼저 고쳐 둔 마감일이 살아 있다 (덮어쓰기 병합)', JSON.stringify(merged));
    ok(merged.elig && !('schoolOnly' in merged.elig), '학교 한정이 빠진다');
    ok(merged.elig && merged.elig.selective === true, '다른 자격 칸은 그대로 남는다');

    await page.click('[data-act="flush"]');
    await page.waitForTimeout(400);
    ok(await page.locator('#sheet [data-diff-row]').count() >= 2,
      'C2 로 모아 둔 것도 전후 대조에 그대로 뜬다');
    await page.click('#sheet [data-ask-go]');
    await page.waitForTimeout(700);
    const sp = (() => { try { return JSON.parse(scopeSent?.inputs?.payload || '{}'); } catch { return {}; } })();
    const ed = (sp.edits || []).find((x) => x.id === merged.id) || {};
    ok((sp.edits || []).length >= 2, '고른 만큼 한 번에 나간다', `${(sp.edits || []).length}건`);
    ok(ed.patch && ed.patch.eligibility && !('schoolOnly' in ed.patch.eligibility),
      '나가는 payload 의 자격에 학교 한정이 없다', JSON.stringify(ed.patch && ed.patch.eligibility));
    ok(ed.patch && ed.patch.eligibility && ed.patch.eligibility.selective === true,
      '나가는 payload 에 다른 자격 칸은 남아 있다');
    await page.unroute('**/actions/workflows/**/dispatches');
    await page.unroute('**/actions/workflows/**/runs**');
    await page.evaluate(() => { window.__admin.pendingMap().clear(); });
  }

  /* ══ 마감을 로봇이 못 읽은 공고 — 사람이 적는다 (2026-09-17 · G-3 컨펌 C) ══════════
     포스터 그림·스캔 PDF 는 무료 경로로 글자가 안 나온다. 개발자가 "API 대신 관리자가 수동
     입력"으로 정했다. 🔴 화면은 날짜를 짐작하지 않는다 — 링크와 원문 문구만 주고 사람이 적는다. */
  {
    const noDl = (PAGE_ITEMS || regFile.items).filter((it) => !it.deadline);
    /* 🔴 앞선 C2 반영이 '실행 결과'를 기다리는 동안 여기서 적어 두면, 그 반영이 끝나는 순간
       장부(pendingClear)가 통째로 비워져 적어 둔 마감이 사라진다 — 실제로 그렇게 빨간불이었다.
       실행 결과를 바로 돌려주고, 끝나기를 기다린 뒤에 시작한다. */
    await page.route('**/actions/workflows/**/runs**', (route) => route.fulfill({
      status: 200, contentType: 'application/json',
      body: JSON.stringify({ workflow_runs: [{ id: 11, status: 'completed', conclusion: 'success',
        created_at: new Date(Date.now() + 5000).toISOString(), html_url: 'https://example.invalid/run' }] }),
    }));
    const idle = await page.waitForFunction(() => !window.__admin.jobBusy(), null, { timeout: 30000 }).then(() => true, () => false);
    ok(idle, '앞선 반영이 끝나 화면이 잠겨 있지 않다 (안 끝나면 아래가 엉뚱한 이유로 빨간불이 된다)');
    await page.evaluate(() => { window.__admin.pendingMap().clear(); });
    await page.click('.tab[data-tab="todo"]');
    await page.waitForSelector('#screen-todo:not([hidden])');
    const dlRows = await page.locator('[data-deadline-fill] [data-dl-row]').count();
    ok(dlRows === noDl.length, '마감을 모르는 공고를 전부 줄로 보여 준다', `화면 ${dlRows} / 데이터 ${noDl.length}`);
    ok(dlRows >= 1, '  이 절이 조용해지지 않는다 (드라이버가 픽스처를 스스로 주입한다)', `${dlRows}줄`);
    if (dlRows) {
      const t = await page.textContent('[data-dl-note]');
      ok(/짐작하지 않습니다/.test(t) && /사람이/.test(t), '화면이 날짜를 짐작하지 않는다고 말한다 (누가 적는지도)');
      ok(!/\d{4}-\d{2}-\d{2}/.test(await page.locator('[data-deadline-fill] input[type=date]').first().inputValue()),
        '  날짜 칸이 비어서 시작한다 (미리 채워 넣지 않는다)');
      const linked = await page.locator('[data-deadline-fill] [data-dl-row]:has(a[href^="http"])').count();
      ok(linked === dlRows, '  줄마다 원문·첨부 링크가 있다', `${linked}/${dlRows}`);
      const id = await page.locator('[data-deadline-fill] [data-dl-row]').first().getAttribute('data-dl-row');
      await page.fill(`[data-dl-input="${id}"]`, '2026-12-31');
      await page.click(`[data-dl-save="${id}"]`);
      await page.waitForTimeout(250);
      const staged = await page.evaluate((x) => window.__admin.pendingMap().get(x), id);
      ok(staged && staged.deadline === '2026-12-31', '적어 두기가 모아 둔 수정에 마감일로 들어간다', JSON.stringify(staged));
      ok(await page.locator('#pending-bar:not([hidden])').count() === 1, '  모아 둔 수정 줄이 뜬다');
      ok(/모아 둠 · 2026-12-31/.test(await page.textContent(`[data-dl-row="${id}"]`)), '  줄에 적어 둔 날짜가 보인다');
      ok(await page.locator('[data-deadline-fill] [data-dl-row]').count() === dlRows,
        '  적어 둔 뒤에도 줄 수가 그대로다 (저장 전엔 사라지지 않는다)');
      /* 🔴 다른 줄에 쳐 두고 아직 안 누른 날짜가 살아 있는가 — 구획을 통째로 다시 그리면 사라진다 */
      if (dlRows >= 2) {
        const other = await page.locator('[data-deadline-fill] [data-dl-row]').nth(1).getAttribute('data-dl-row');
        await page.fill(`[data-dl-input="${other}"]`, '2026-11-30');
        await page.fill(`[data-dl-input="${id}"]`, '2026-12-30');
        await page.click(`[data-dl-save="${id}"]`);
        await page.waitForTimeout(200);
        ok(await page.inputValue(`[data-dl-input="${other}"]`) === '2026-11-30',
          '  한 줄을 적어 둬도 다른 줄에 쳐 둔 날짜는 그대로 있다');
        await page.fill(`[data-dl-input="${id}"]`, '2026-12-31');
        await page.click(`[data-dl-save="${id}"]`);
        await page.waitForTimeout(200);
      }
      /* 달력에 없는 날은 그 자리에서 막는다 */
      await page.fill(`[data-dl-input="${id}"]`, '');
      await page.click(`[data-dl-save="${id}"]`);
      await page.waitForTimeout(150);
      const still = await page.evaluate((x) => window.__admin.pendingMap().get(x), id);
      ok(still && still.deadline === '2026-12-31', '  빈 값으로 누르면 먼저 적어 둔 것을 지우지 않는다');

      /* 나가는 payload 에 실리는가 */
      let dlSent = null;
      await page.route('**/actions/workflows/**/dispatches', (route) => {
        try { dlSent = JSON.parse(route.request().postData() || '{}'); } catch { dlSent = 'parse-fail'; }
        route.fulfill({ status: 204, body: '' });
      });
      await page.click('[data-act="flush"]');
      await page.waitForSelector('#sheet:not([hidden]) [data-ask-go]', { timeout: 8000 }).catch(() => {});
      ok(await page.locator('#sheet [data-diff-row]').count() >= 1, '  전후 대조에 마감일 줄이 뜬다');
      await page.click('#sheet [data-ask-go]');
      await page.waitForTimeout(700);
      const sp = (() => { try { return JSON.parse(dlSent?.inputs?.payload || '{}'); } catch { return {}; } })();
      const ed = (sp.edits || []).find((x) => x.id === id) || {};
      ok(ed.patch && ed.patch.deadline === '2026-12-31', '  나가는 payload 에 마감일이 실린다 (저장소가 관리자 표식을 붙인다)',
        JSON.stringify(ed.patch));
      await page.waitForFunction(() => !window.__admin.jobBusy(), null, { timeout: 30000 }).catch(() => {});
      await page.unroute('**/actions/workflows/**/dispatches');
      await page.evaluate(() => { window.__admin.pendingMap().clear(); });
    } else {
      ok(true, '마감을 모르는 공고가 0건이라 적어 두기를 못 눌렀다');
    }
    await page.unroute('**/actions/workflows/**/runs**');
  }

  /* ══ 금액을 로봇이 못 읽은 공고 — 사람이 적는다 (2026-09-17 · F-9 컨펌 2) ══════════
     개발자가 "관리자 화면에서 손으로 채운다"로 정했다. 🔴 화면은 금액을 짐작하지 않는다.
     🔴 그리고 **숫자만 적으면 감사가 묶음 전체를 되돌린다**(카드 문구에 숫자가 없는데
        amountValue > 0 이면 오류) — 그래서 전후 대조에 '금액 문구' 칸이 같이 떠야 한다. */
  {
    const items = (PAGE_ITEMS || regFile.items);
    const dd = (deadline) => (deadline
      ? Math.round((new Date(`${deadline}T00:00:00Z`) - new Date(`${TODAY}T00:00:00Z`)) / 86400000) : null);
    const noAmt = items.filter((it) => !(Number(it.amountValue) > 0) && !it.amountSpec
      && (dd(it.deadline) == null || dd(it.deadline) >= 0));
    await page.route('**/actions/workflows/**/runs**', (route) => route.fulfill({
      status: 200, contentType: 'application/json',
      body: JSON.stringify({ workflow_runs: [{ id: 12, status: 'completed', conclusion: 'success',
        created_at: new Date(Date.now() + 5000).toISOString(), html_url: 'https://example.invalid/run' }] }),
    }));
    await page.evaluate(() => { window.__admin.pendingMap().clear(); });
    await page.click('.tab[data-tab="todo"]');
    await page.waitForSelector('#screen-todo:not([hidden])');
    const amRows = await page.locator('[data-amount-fill] [data-am-row]').count();
    ok(amRows === noAmt.length, '금액을 모르는 공고를 전부 줄로 보여 준다 (마감 지난 것은 뺀다)',
      `화면 ${amRows} / 데이터 ${noAmt.length}`);
    /* 🔴 픽스처를 주입하므로 0건일 수 없다 — 0이면 절이 조용해진 것이지 통과가 아니다 */
    ok(amRows >= 2, '  이 절이 조용해지지 않는다 (드라이버가 픽스처를 스스로 주입한다)', `${amRows}줄`);
    if (amRows) {
      const t = await page.textContent('[data-am-note]');
      ok(/짐작하지 않습니다/.test(t) && /만원/.test(t), '화면이 금액을 짐작하지 않는다고 말한다 (단위도 적는다)');
      ok(/전액|%/.test(t), '  숫자 한 칸으로 못 적는 공고는 비워 두라고 말한다 (0원이 지어낸 숫자보다 낫다)');
      ok(await page.locator('[data-amount-fill] input[data-am-input]').first().inputValue() === '',
        '  금액 칸이 비어서 시작한다 (미리 채워 넣지 않는다)');
      const linked = await page.locator('[data-amount-fill] [data-am-row]:has(a[href^="http"])').count();
      ok(linked === amRows, '  줄마다 원문·첨부 링크가 있다', `${linked}/${amRows}`);
      /* 첫 줄이 아니라 **카드 문구에 숫자가 없는** 줄로 잰다(2026-12-11) — 「시급 12,790원」 처럼 문구가 이미 있는 공고는 숫자를 넣어도 문구가 안 바뀌는 것이 맞아, 그날 첫 줄이 그 공고면 빨개졌다 */
      const amIds = await page.locator('[data-amount-fill] [data-am-row]').evaluateAll((els) => els.map((e) => e.dataset.amRow));
      const id = amIds.find((x) => !/\d/.test(((PAGE_ITEMS || []).find((i) => i.id === x) || {}).amount || ''));
      /* 🔴 자릿수 실수 — 만원 칸에 300만원을 원으로 치면 300억이 된다. 그 자리에서 막는다 */
      await page.fill(`[data-am-input="${id}"]`, '3000000');
      await page.click(`[data-am-save="${id}"]`);
      await page.waitForTimeout(200);
      ok(!await page.evaluate((x) => window.__admin.pendingMap().get(x), id),
        '  만원 칸에 원 단위를 치면 적히지 않는다 (300억이 될 뻔한 자리)');
      await page.fill(`[data-am-input="${id}"]`, '300');
      await page.click(`[data-am-save="${id}"]`);
      await page.waitForTimeout(250);
      const staged = await page.evaluate((x) => window.__admin.pendingMap().get(x), id);
      ok(staged && staged.amountValue === 3000000, '적어 두기가 만원을 원으로 바꿔 모아 둔다',
        JSON.stringify(staged));
      ok(/모아 둠 · 300만원/.test(await page.textContent(`[data-am-row="${id}"]`)), '  줄에 적어 둔 금액이 보인다');
      ok(await page.locator('[data-amount-fill] [data-am-row]').count() === amRows,
        '  적어 둔 뒤에도 줄 수가 그대로다 (저장 전엔 사라지지 않는다)');
      if (amRows >= 2) {
        const other = amIds.find((x) => x !== id);
        await page.fill(`[data-am-input="${other}"]`, '500');
        await page.click(`[data-am-save="${id}"]`);
        await page.waitForTimeout(200);
        ok(await page.inputValue(`[data-am-input="${other}"]`) === '500',
          '  한 줄을 적어 둬도 다른 줄에 쳐 둔 숫자는 그대로 있다');
      }
      let amSent = null;
      await page.route('**/actions/workflows/**/dispatches', (route) => {
        try { amSent = JSON.parse(route.request().postData() || '{}'); } catch { amSent = 'parse-fail'; }
        route.fulfill({ status: 204, body: '' });
      });
      await page.click('[data-act="flush"]');
      await page.waitForSelector('#sheet:not([hidden]) [data-ask-go]', { timeout: 8000 }).catch(() => {});
      const diffText = await page.textContent('#sheet');
      ok(/금액 문구/.test(diffText) && /300만원/.test(diffText),
        '  전후 대조가 카드 문구까지 예고한다 (숫자만 고치면 감사가 묶음을 되돌린다)');
      await page.click('#sheet [data-ask-go]');
      await page.waitForTimeout(700);
      const sp = (() => { try { return JSON.parse(amSent?.inputs?.payload || '{}'); } catch { return {}; } })();
      const ed = (sp.edits || []).find((x) => x.id === id) || {};
      ok(ed.patch && ed.patch.amountValue === 3000000, '  나가는 payload 에 금액이 원 단위로 실린다',
        JSON.stringify(ed.patch));
      await page.waitForFunction(() => !window.__admin.jobBusy(), null, { timeout: 30000 }).catch(() => {});
      await page.unroute('**/actions/workflows/**/dispatches');
      await page.evaluate(() => { window.__admin.pendingMap().clear(); });
    } else {
      ok(true, '금액을 모르는 마감 전 공고가 0건이라 적어 두기를 못 눌렀다');
    }
    await page.unroute('**/actions/workflows/**/runs**');
  }

  /* ══ 저장 때 막히는 값은 **그 줄에서** 막는다 (2026-09-14) ═══════════════
     🔴 한 건이라도 규칙을 어기면 저장소는 **묶음 전체**를 멈춘다(그게 맞다 — 반만 반영되면
        안 된다). 그러면 멀쩡한 12건까지 함께 죽는다. 화면이 **어느 줄이 막혔는지** 보여 주고
        보내기 버튼을 잠가야, 사람이 그 줄만 고쳐서 다시 누를 수 있다.
     ⚠️ `2026-13-99` 는 달력에 없는 날이다 — 모양 검사만으로는 통과한다(저장소가 겪은 구멍). */
  await page.click('.tab[data-tab="review"]');
  await page.waitForSelector('#screen-review:not([hidden])');
  await page.click('#screen-review [data-row]');
  await page.waitForSelector('#sheet:not([hidden])');
  if (await page.locator('#sheet [data-ed="deadline"]').count()) {
    await page.fill('#sheet [data-ed="deadline"]', '2026-13-99');
    await page.click('#sheet [data-act="save"]');
    await page.waitForTimeout(250);
    let blockedSent = null;
    await page.route('**/actions/workflows/**/dispatches', (route) => {
      blockedSent = route.request().postData() || '';
      route.fulfill({ status: 204, body: '' });
    });
    await page.click('[data-act="flush"]');
    await page.waitForTimeout(400);
    ok(await page.locator('#sheet [data-diff-row].is-bad').count() >= 1,
      '저장 때 막히는 값은 그 줄이 빨갛게 뜬다');
    ok(await page.locator('#sheet [data-ask-go]').isDisabled(),
      '막힌 값이 있으면 보내기 버튼이 잠긴다 (한 줄이 묶음 전체를 죽이지 않게)');
    await page.click('#sheet [data-ask-go]', { force: true }).catch(() => {});
    await page.waitForTimeout(250);
    ok(blockedSent === null, '잠긴 버튼을 눌러도 아무것도 나가지 않는다');
    await page.unroute('**/actions/workflows/**/dispatches');
    await page.click('#sheet [data-close]').catch(() => {});
    await page.evaluate(() => { window.__admin.pendingMap().clear(); });
    await page.keyboard.press('Escape');
    await page.waitForTimeout(150);
  } else {
    ok(false, '상세에 마감일 칸이 없어 막힘 검사를 못 했다');
  }

  /* ══ 교내 소식 「소식」 탭 (2026-09-30) ═══════════════════════════════════════
     학교 공지 게시판 출처와 앱 홈 「우리 학교 소식」 글을 다루는 화면. 출처 줄 수는 news-sources.json 과, 배지는
     '게시판 주소가 없는 학교 수'와 대조한다(사람 손이 필요한 것을 세는 배지). 글 목록은 첫 수집 전엔 파일이 없어 여기서 안 잰다. */
  {
    await page.click('.tab[data-tab="news"]');
    await page.waitForSelector('#screen-news:not([hidden])');
    const nsrc = JSON.parse(fs.readFileSync(path.join(ROOT, 'collector/news-sources.json'), 'utf8'));
    const nsN = await page.locator('#screen-news [data-news-src-rows] [data-row]').count();
    ok(nsN === (nsrc.sources || []).length, '「소식」 탭 — 출처 줄 수가 news-sources.json 과 같다', `${nsN} / ${(nsrc.sources || []).length}`);
    const nBadge = await page.$eval('#n-news', (e) => e.textContent.trim());
    const nMissing = (nsrc.sources || []).filter((x) => !x.boardUrl).length;
    ok(nBadge === String(nMissing), '  탭 배지 = 게시판 주소가 없는 학교 수', `${nBadge} / ${nMissing}`);
    ok(await page.locator('#screen-news [data-news-add] [data-news-src-add]').count() === 1, '  출처 추가 칸이 있다');
    await page.click('.tab[data-tab="todo"]');
  }

  /* ══ 대외활동·공모전 「활동」 탭 (2026-09-29) ═══════════════════════════════
     앱 「대외활동」 탭의 글과 출처를 다루는 화면. 건수는 화면이 실제로 받은 목록(ACT_ITEMS)과 대조하고,
     '숨기기'는 진짜로 admin-apply 를 깨우는지(보내는 동작 이름·주소)까지 본다. */
  {
    await page.click('.tab[data-tab="activities"]');
    await page.waitForSelector('#screen-activities:not([hidden])');
    const visible = ACT_ITEMS.filter((n) => !n.hidden);
    const rowsN = await page.locator('#screen-activities [data-act-rows] [data-row]').count();
    ok(rowsN === visible.length, '「활동」 탭 — 글 수가 화면이 받은 목록(숨긴 글 제외)과 같다', `${rowsN} / ${visible.length}`);
    const badge = await page.$eval('#n-activities', (e) => e.textContent.trim());
    /* 2026-11-26 — 배지·「게재 중」은 **앱에 보이는 글** 수다(유료 확인을 기다리는 숨김 글은 빼고 — 앱의 판정 match-engine paidGateOpen 으로 센다).
       목록 줄은 그대로 숨기지 않은 글 전부(관리자가 숨김 글도 올리기 취소·숨기기 한다) · 검사용 숨김 표시가 둘이라 둘이 빠져야 한다 */
    const appVisible = ACT_ITEMS.filter((n) => n && n.url && !n.hidden && (!!n.paidOpen || ME.paidGateOpen(n, ACT_READ, GATE_DAY(0))));
    const shownCard = await page.$$eval('#screen-activities [data-stat]', (els) => { const c = els.find((e) => (e.querySelector('.k') || {}).textContent === '게재 중'); return c ? c.querySelector('.v').textContent.trim() : null; });
    /* 🔴 숨김 글 수를 고정 숫자로 재지 않는다 — 진짜 data/activities.json 에 유료 확인을 기다리는 글이 하나라도 있으면 차이가 2 를 넘는다(리뷰 3차 I1 · 실데이터에 기댄 고정 검사 금지).
       대신 검사용 숨김 글 둘이 목록 줄엔 있고 앱 판정에선 빠지는지 본다(빠지지 않으면 이 검사가 판정을 재지 않는 것이다) */
    const gateIds = [GATE_FX.held.id, GATE_FX.fin.id];
    const fxListed = gateIds.every((id) => visible.some((n) => n.id === id)), fxOut = gateIds.every((id) => !appVisible.some((n) => n.id === id));
    ok(badge === String(appVisible.length) && shownCard === String(appVisible.length) && fxListed && fxOut,
      '  탭 배지·「게재 중」은 앱에 보이는 글 수(유료 확인을 기다리는 검사용 숨김 글 둘은 빠진다 — 앱과 같은 판정)', `${badge} · ${shownCard} / ${appVisible.length} (숨기지 않은 글 ${visible.length} · 검사용 숨김 글 목록에 ${fxListed} · 앱 판정에서 빠짐 ${fxOut})`);
    const hiddenN = await page.locator('#screen-activities [data-act-hidden] [data-row]').count();
    ok(hiddenN === ACT_ITEMS.filter((n) => n.hidden).length, '  숨긴 글은 접힌 칸에 따로', String(hiddenN));
    /* 칩으로 거른다 */
    await page.click('#screen-activities [data-actf="공모전"]');
    await page.waitForTimeout(200);
    const contestN = await page.locator('#screen-activities [data-act-rows] [data-row]').count();
    ok(contestN === visible.filter((n) => n.kind === '공모전').length, '  공모전 칩이 실제로 거른다', String(contestN));
    await page.click('#screen-activities [data-actf="all"]');
    await page.waitForTimeout(200);
    /* 출처 수 = 파일의 sources 수 */
    const srcFile = JSON.parse(fs.readFileSync(path.join(ROOT, 'collector/activity-sources.json'), 'utf8'));
    const srcN = await page.locator('#screen-activities [data-act-src-rows] [data-row]').count();
    ok(srcN === (srcFile.sources || []).length, '  출처 줄 수가 activity-sources.json 과 같다', `${srcN} / ${(srcFile.sources || []).length}`);
    /* 숨기기 — 확인 시트 → 진짜 요청 */
    let actSent = null;
    await page.route('**/actions/workflows/**/dispatches', (route) => {
      try { actSent = JSON.parse(route.request().postData() || '{}'); } catch { actSent = 'parse-fail'; }
      route.fulfill({ status: 204, body: '' });
    });
    const first = visible[0];
    await page.click(`#screen-activities [data-act-hide="${first.url}"]`);
    await page.waitForSelector('#sheet:not([hidden])');
    ok(await page.locator('#sheet [data-rows] [data-row]').count() === 1, '  숨기기 전에 그 글을 보여 준다');
    await page.click('#sheet [data-ask-go]');
    await page.waitForTimeout(600);
    const ap = (() => { try { return JSON.parse(actSent?.inputs?.payload || '{}'); } catch { return {}; } })();
    ok(actSent?.inputs?.action === 'activityHide' && Array.isArray(ap.urls) && ap.urls[0] === first.url,
      '  숨기기가 activityHide 와 그 글의 주소를 보낸다', JSON.stringify(actSent?.inputs || null).slice(0, 120));
    await page.waitForFunction(() => /반영 완료|실패|확인/.test(document.querySelector('#job-text')?.textContent || ''), null, { timeout: 20000 }).catch(() => {});
    await page.unroute('**/actions/workflows/**/dispatches');
    /* 출처 추가 — 집계 사이트는 화면에서 먼저 막는다 (저장소도 막는다) */
    await page.fill('#screen-activities [data-act-in="boardUrl"]', 'https://linkareer.com/list/activity');
    await page.fill('#screen-activities [data-act-in="host"]', '검사');
    let addSent = null;
    await page.route('**/actions/workflows/**/dispatches', (route) => { addSent = 'sent'; route.fulfill({ status: 204, body: '' }); });
    await page.click('#screen-activities [data-act-src-add]');
    await page.waitForTimeout(400);
    ok(addSent === null, '  집계 사이트 주소는 출처 추가가 나가지 않는다');
    await page.unroute('**/actions/workflows/**/dispatches');
    await page.click('.tab[data-tab="todo"]');
    await page.waitForSelector('#screen-todo:not([hidden])');
  }

  /* ══ 원문 링크 손볼 것 — 관리자가 진짜 원문 주소를 넣는다 (2026-10-04 · 개발자 지시 *"관리자 페이지에 원문 공고를 추가할 수 있는 칸"*) ══
     보는 것: 펼치면 네 갈래(정식 등록 표식 · 층2 재단 · 소식 표식 · 확정 문제)가 학생이 지금 보는 이름과 함께 뜬다 ·
     목록 표식 주소는 화면이 먼저 막는다 · 보통 글 주소는 모아 두고 · 반영 시트가 주소와 학생 이름의 전후를 보여 준다 ·
     나가는 요청은 linkFix 와 그 공고·지금 주소·새 주소다. 저장소 쪽은 test-collector 「원문 링크 정직성」 admin 갈래가 잰다. */
  {
    await page.route('**/actions/workflows/**/runs**', (route) => route.fulfill({
      status: 200, contentType: 'application/json',
      body: JSON.stringify({ workflow_runs: [{ id: 11, status: 'completed', conclusion: 'success', created_at: new Date(Date.now() + 5000).toISOString(), html_url: 'https://example.invalid/run' }] }),
    }));
    await page.waitForFunction(() => !window.__admin.jobBusy(), null, { timeout: 30000 }).catch(() => {});
    await page.click('.tab[data-tab="todo"]');
    await page.waitForSelector('#screen-todo:not([hidden])');
    ok(await page.locator('#screen-todo [data-lf-card]').count() === 1, '원문 링크 — 「할 일」에 「원문 링크 손볼 것」 카드가 있다');
    await page.click('#todo-link-fix > summary');
    await page.waitForSelector('#link-fix-slot [data-lf-group="marker"]', { timeout: 20000 }).catch(() => {});
    const rowInfo = (key) => page.evaluate((k) => {
      const r = [...document.querySelectorAll('#link-fix-slot [data-lf-row]')].find((x) => x.dataset.lfRow === k);
      if (!r) return null;
      const g = r.closest('[data-lf-group]');
      return { group: g ? g.dataset.lfGroup : '', label: (r.querySelector('[data-lf-label]') || {}).textContent || '',
        now: (r.querySelector('[data-lf-now]') || {}).getAttribute ? r.querySelector('[data-lf-now]').getAttribute('rel') : '' };
    }, key);
    const reg = await rowInfo('id:verify-linkfix-reg');
    const kos = await rowInfo('id:kosaf-verify0001');
    const nws = await rowInfo(`u:${LFX.newsMark}`);
    const bad = await rowInfo('id:verify-linkfix-bad');
    ok(reg && reg.group === 'marker' && /게시판 목록 ↗/.test(reg.label), '  정식 등록 목록 표식 — ① 묶음 · 학생이 지금 보는 이름(「게시판 목록 ↗」)', JSON.stringify(reg));
    ok(kos && kos.group === 'kosaf' && /재단 홈페이지 ↗/.test(kos.label), '  층2 재단 — ④ 묶음 · 「재단 홈페이지 ↗」', JSON.stringify(kos));
    ok(nws && nws.group === 'marker', '  교내 소식 목록 표식 — 학교별 소식 파일까지 읽어 ① 묶음에 든다', JSON.stringify(nws));
    /* 문제 링크 이름은 로봇이 본 것(TROUBLE_TAG — 로그인 필요·열리지 않음·다른 화면)을 말한다(2026-11-16 · 예전 「(확인 필요)」) — 표는 화면과 같은 source-link.js 에서 */
    const troubleTags = Object.values(require(path.join(__dirname, '..', 'source-link.js')).TROUBLE_TAG);
    ok(bad && bad.group === 'bad' && troubleTags.some((t) => bad.label.includes(`(${t})`)) && !/확인 필요/.test(bad.label),
      '  로봇이 확정한 문제 — ⑤ 묶음 · 로봇이 본 것을 이름에 말한다(「(다른 화면)」 등 · 「확인 필요」 아님)', JSON.stringify(bad));
    /* 🔴 관리자에게 학생 화면을 설명하는 글도 화면과 같은 이름을 말한다(2026-11-16 2차 리뷰 — ⑤ 설명·⑥ 줄·안내 문단이 예전 「(확인 필요)」 를 그대로 말했다).
       기대 이름은 화면과 같은 source-link.js 표에서 만든다(베껴 적지 않는다) */
    const SLX = require(path.join(__dirname, '..', 'source-link.js'));
    const want = troubleTags.map((t) => SLX.SURFACE_LABELS.detail.trouble.replace('{t}', t));
    const lfTexts = await page.evaluate(() => {
      const t = (sel) => (document.querySelector(sel) || {}).textContent || '';
      const fixedRow = (k) => [...document.querySelectorAll('#link-fix-slot [data-lf-fixed]')].find((x) => x.dataset.lfFixed === k);
      const badLine = (k) => { const r = fixedRow(k); const b = r && r.querySelector('[data-lf-fixed-bad]'); return { status: r ? r.dataset.lfStatus : '', bad: b ? b.textContent : '' }; };
      return { bad: t('#link-fix-slot [data-lf-group="bad"] p.muted'), note: t('#link-fix-slot [data-lf-note]'), gone: badLine('id:verify-linkfix-gone'), tgt: badLine('id:verify-linkfix-fixed'), all: t('#link-fix-slot') };
    });
    ok(want.every((w) => lfTexts.bad.includes(w) && lfTexts.note.includes(w)) && !/확인 필요/.test(lfTexts.all),
      `  관리자 설명도 학생 화면과 같은 이름 — ⑤ 설명·안내 문단에 ${want.join('·')} · 「확인 필요」 없음`, JSON.stringify({ bad: lfTexts.bad.slice(-160), note: lfTexts.note.slice(0, 200) }));
    /* ⑥ 넣어 둔 주소가 문제로 확정됐을 때 — 대상 글이 있으면 학생이 실제로 보는 이름(그 글로 source-link.js 를 불러 만든다 · 베껴 적지 않는다),
       대상 글이 없으면 학생 이름을 말하지 않고 '보는 학생이 없다'고 말한다(2026-11-16 3차 리뷰) */
    SLX.setLinkChecks({ bad: { [LFX.fixTargetBadUrl]: { v: 'login', at: '2026-10-03' } } });
    SLX.setLinkFixes({ fix: { 'id:verify-linkfix-fixed': { url: LFX.fixTargetBadUrl, by: '검사', at: '2026-10-03' } } });
    const tgtItem = PAGE_ITEMS.find((x) => x.id === 'verify-linkfix-fixed');
    const wantTgt = tgtItem ? SLX.sourceLink(tgtItem, 'detail').label : '';
    SLX.setLinkChecks({}); SLX.setLinkFixes({});
    ok(/로그인 필요/.test(wantTgt) && lfTexts.tgt.status === 'applied' && lfTexts.tgt.bad.includes(`학생에게는 「${wantTgt}」로 보입니다`),
      `  ⑥ 대상 글이 있는 넣어 둔 주소가 문제로 확정됨 — 학생이 실제로 보는 이름(「${wantTgt}」)을 말한다`, JSON.stringify(lfTexts.tgt));
    ok(lfTexts.gone.status === 'none' && /보는 학생은 없습니다/.test(lfTexts.gone.bad) && !/학생에게는/.test(lfTexts.gone.bad) && !/↗/.test(lfTexts.gone.bad),
      '  ⑥ 대상 글이 없는 넣어 둔 주소가 문제로 확정됨 — 학생 이름을 짓지 않고 「보는 학생은 없습니다」라고 말한다', JSON.stringify(lfTexts.gone));
    ok(reg && /noreferrer/.test(reg.now || ''), '  「지금 링크 열기」는 학생처럼 리퍼러 없이 연다');
    const regSel = '#link-fix-slot [data-lf-row="id:verify-linkfix-reg"]';
    await page.fill(`${regSel} [data-lf-url]`, 'https://example.ac.kr/bbs/list.do#n-%EB%8B%A4%EB%A5%B8');
    await page.click(`${regSel} [data-lf-stage]`);
    await page.waitForTimeout(200);
    const toastMark = (await page.textContent('#toast')) || '';
    ok(/목록 표식/.test(toastMark) && await page.evaluate(() => window.__admin.linkFixStage().size) === 0,
      '  목록 표식(#n-) 주소를 붙여 넣으면 화면이 막는다 — 모아 두지 않는다', toastMark);
    const NEWURL = 'https://example.ac.kr/bbs/view.do?id=4242';
    await page.fill(`${regSel} [data-lf-url]`, NEWURL);
    await page.click(`${regSel} [data-lf-stage]`);
    await page.waitForTimeout(200);
    ok(await page.evaluate(() => window.__admin.linkFixStage().size) === 1 && await page.locator('#linkfix-bar:not([hidden])').count() === 1,
      '  보통 글 주소는 모아 둔다 — 「원문 주소」 줄이 뜬다(공고 수정과 다른 장부)');
    let lfSent = null;
    await page.route('**/actions/workflows/**/dispatches', (route) => {
      try { lfSent = JSON.parse(route.request().postData() || '{}'); } catch { lfSent = 'parse-fail'; }
      route.fulfill({ status: 204, body: '' });
    });
    await page.click('#linkfix-bar [data-lf-flush]');
    await page.waitForSelector('#sheet:not([hidden])');
    const sheetTxt = (await page.textContent('#sheet')) || '';
    ok(lfSent === null && sheetTxt.includes(LFX.regMark) && sheetTxt.includes(NEWURL) && /게시판 목록 ↗/.test(sheetTxt) && /원문 공고 ↗/.test(sheetTxt),
      '  반영 전에 시트가 지금 주소 → 새 주소 · 학생 이름 「게시판 목록」 → 「원문 공고」를 보여 준다(아직 안 보냄)');
    await page.click('#sheet [data-ask-go]');
    await page.waitForTimeout(700);
    const lp = (() => { try { return JSON.parse(lfSent?.inputs?.payload || '{}'); } catch { return {}; } })();
    const f0 = (lp.fixes || [])[0] || {};
    ok(lfSent?.inputs?.action === 'linkFix' && f0.ds === 'registered' && f0.id === 'verify-linkfix-reg' && f0.from === LFX.regMark && f0.url === NEWURL && !('by' in f0),
      '  나가는 요청 = linkFix · 그 공고 · 지금 주소(from) · 새 주소 (누가는 저장소가 정한다 — 보내지 않는다)', JSON.stringify(lfSent?.inputs || null).slice(0, 200));
    /* '반영 완료' 글자는 다시 읽기(loadAll) **전에** 뜬다 — 작업 잠금이 풀릴 때까지 기다려야 끝난 것이다 */
    await page.waitForFunction(() => /반영 완료/.test(document.querySelector('#job-text')?.textContent || '') && !window.__admin.jobBusy(), null, { timeout: 30000 }).catch(() => {});
    ok(await page.evaluate(() => window.__admin.linkFixStage().size) === 0, '  반영이 끝나면 모아 둔 것을 비운다');
    await page.unroute('**/actions/workflows/**/dispatches');
    await page.unroute('**/actions/workflows/**/runs**');
  }

  /* 콘솔 오류 */
  ok(errors.length === 0, '콘솔·페이지 오류 없음', errors.slice(0, 3).join(' | '));

  /* ══ 대외활동 유료 확인 — 「할 일」의 넘어온 숨김 글 · 둘째 AI 가 넘긴 문제 (2026-11-25 · 설계 docs/designs/paid-gate-activities.md 5-7) ══
     보는 것: 넘어온 글이 사람 말로 뜬다(로봇 말 없음) · 「올리기」가 activityGate 와 그 글의 주소를 보낸다 · 「확인했어요」가 activityReviewDone 과 그 줄을 보낸다.
     저장소 쪽(표시를 지우지 않는다 · 활동용 기록 파일)은 test-collector 「대외활동 유료 관문 ⑥」이 잰다 */
  {
    const sent = [];
    await page.route('**/actions/workflows/**/dispatches', (route) => {
      try { sent.push(JSON.parse(route.request().postData() || '{}')); } catch { sent.push('parse-fail'); }
      route.fulfill({ status: 204, body: '' });
    });
    await page.route('**/actions/workflows/**/runs**', (route) => route.fulfill({
      status: 200, contentType: 'application/json',
      body: JSON.stringify({ workflow_runs: [{ id: 31, status: 'completed', conclusion: 'success', created_at: new Date(Date.now() + 5000).toISOString(), html_url: 'https://example.invalid/run' }] }),
    }));
    const idle = () => page.waitForFunction(() => !window.__admin.jobBusy(), null, { timeout: 30000 }).then(() => true, () => false);
    const openPaid = () => page.evaluate(() => { const d = document.querySelector('#todo-paid'); if (d) d.open = true; return !!d; });
    await idle();
    await page.click('.tab[data-tab="todo"]');
    await page.waitForSelector('#screen-todo:not([hidden])');
    ok(await openPaid(), '유료 확인(대외활동) — 「할 일」에 유료 확인 묶음이 있다');
    const heldRows = await page.$$eval('#todo-paid [data-act-gate-row]', (els) => els.map((e) => [e.dataset.actGateRow, e.innerText.replace(/\s+/g, ' ')]));
    ok(heldRows.length === 1 && heldRows[0][0] === GATE_FX.held.url && /원문\(본문·첨부\)을 받지 못해/.test(heldRows[0][1]) && /올리기\(무료 값으로\)/.test(heldRows[0][1]) && /숨기기/.test(heldRows[0][1]),
      '  사람에게 넘어온 숨김 글 한 줄 — 까닭을 사람 말로 · 단추 둘(올리기 · 숨기기)', JSON.stringify(heldRows).slice(0, 200));
    ok(!/no-source|gateHeld|paidGate|unreadable/.test(heldRows.map((r) => r[1]).join(' ')), '  로봇 말(no-source·gateHeld…)이 화면에 없다');
    const finRows = await page.$$eval('#todo-paid [data-act-done-row]', (els) => els.map((e) => [e.dataset.actDoneRow, e.dataset.actDoneKey, e.innerText.replace(/\s+/g, ' ')]));
    ok(finRows.length === 1 && finRows[0][0] === GATE_FX.fin.id && finRows[0][1] === 'final|pdf-broken|검사용 요강.hwp' && /확인했어요/.test(finRows[0][2]),
      '  둘째 AI 가 넘긴 문제 한 줄 — 「확인했어요」 단추', JSON.stringify(finRows).slice(0, 200));
    await page.click('#todo-paid [data-act-gate-row] [data-act-gate-op="open"]');
    await page.waitForTimeout(500);
    /* 2026-11-26 — 「올리기」는 한 번 묻고 돈다(askSheet · 잘못 눌러 되돌릴 수 없는 일을 막는다). 묻는 창이 뜨고 아직 아무것도 안 보냈다 → 창의 「올리기」를 눌러야 보낸다 */
    const askOpen = await page.evaluate(() => { const g = document.querySelector('[data-ask-go]'); return g ? [g.innerText.trim(), !!g.closest('[hidden]')] : null; });
    ok(Array.isArray(askOpen) && askOpen[0] === '올리기' && !askOpen[1] && sent.length === 0, '  「올리기」를 누르면 묻는 창이 먼저 뜬다(아직 보내지 않았다)', JSON.stringify([askOpen, sent.length]));
    await page.click('[data-ask-go]');
    await page.waitForTimeout(800);
    const p1 = (() => { try { return JSON.parse(sent[0]?.inputs?.payload || '{}'); } catch { return {}; } })();
    ok(sent[0]?.inputs?.action === 'activityGate' && Array.isArray(p1.urls) && p1.urls[0] === GATE_FX.held.url && p1.op === 'open',
      '  「올리기」가 activityGate 와 그 글의 주소 · op open 을 보낸다', JSON.stringify(sent[0]?.inputs || null).slice(0, 160));
    await idle();
    await openPaid();
    await page.click('#todo-paid [data-act-done-row] [data-act-done-op]');
    await page.waitForTimeout(800);
    const p2 = (() => { try { return JSON.parse(sent[1]?.inputs?.payload || '{}'); } catch { return {}; } })();
    ok(sent[1]?.inputs?.action === 'activityReviewDone' && Array.isArray(p2.items) && p2.items[0]?.id === GATE_FX.fin.id && p2.items[0]?.key === 'final|pdf-broken|검사용 요강.hwp',
      '  「확인했어요」가 activityReviewDone 과 그 글 · 그 줄을 보낸다', JSON.stringify(sent[1]?.inputs || null).slice(0, 160));
    await idle();
    await page.unroute('**/actions/workflows/**/dispatches');
  }

  /* ══ 못 읽은 파일 — 화면이 그 숫자를 단정하지 않는가 (2026-09-14) ═══════════
     🔴 관리자 화면이 말하는 「게시판 2곳」은 파일에서 센 것이다. 그 파일을 못 읽었을 때
        조용히 빈 값으로 바꾸면 인터넷이 끊겨도 화면은 **「게시판 0곳 · 모든 게시판 정상」**
        이라고 말한다 — 확인하지 않은 것을 확인했다고 말하는 것이다(운영 원칙 8-1).
        층2(한국장학재단)를 화면에 붙일 때도 똑같은 자리가 생긴다.
     ⚠️ 이 저장소에 이미 배너 검사가 있었지만 그것은 `D.failed` 를 **손으로 넣고** 그리는
        함수만 불렀다 — 읽기 쪽이 실패를 안 적게 바뀌어도 그대로 통과한다(무력해진 관문).
        여기서는 **진짜로 못 읽게 만들고** 화면을 처음부터 다시 연다. */
  {
    /* ⚠️ 다시 열 때 열쇠를 **또 넣으면 안 된다** — 기억해 둔 열쇠가 있으면 잠금 화면이
       아예 안 뜨고, 안 보이는 '들어가기' 버튼을 기다리다 죽는다(만들면서 실제로 그랬다).
       잠금 화면이 떠 있을 때만 넣는다. */
    const reopen = async () => {
      await page.goto(`http://localhost:${PORT}/`, { waitUntil: 'domcontentloaded' });
      await page.waitForTimeout(300);
      if (await page.locator('#gate:not([hidden])').count()) {
        await page.fill('#gate-key', 'github_pat_testtoken');
        await page.click('#gate-enter');
      }
      await page.waitForSelector('#app:not([hidden])', { timeout: 15000 });
      await page.waitForTimeout(500);
    };

    /* 🔴 일부러 낸 500 은 브라우저가 콘솔에 한 줄 찍는다 — 그것만 골라 뺀다.
       통째로 비우면 이 절에서 생긴 **진짜** 오류까지 사라진다. */
    const errAt = errors.length;
    FORCE_FAIL.add('collector/schools.json');
    await reopen();

    const recorded = await page.evaluate(() => (window.__admin.D.failed || []).map((f) => f.path));
    ok(recorded.includes('collector/schools.json'),
      '못 읽은 파일을 읽기 쪽이 실제로 장부에 적는다 (조용한 읽기로 옮기면 여기서 걸린다)',
      JSON.stringify(recorded));

    const banner = await page.evaluate(() => {
      const b = document.querySelector('#datafail');
      return { hidden: !b || b.hidden, text: b ? b.textContent : '' };
    });
    ok(!banner.hidden, '화면 맨 위에 경고가 뜬다');
    ok(/믿지 마세요/.test(banner.text), '  아래 숫자를 믿지 말라고 말한다');
    ok(banner.text.includes('collector/schools.json'),
      '  어느 파일을 못 읽었는지 이름을 댄다 (사람이 고칠 수 있게)');

    /* 🔴 그 파일에서 센 숫자가 **경고 없이** 나오면 안 된다.
       로봇 화면은 「게시판 N곳」이라고 말한다 — 못 읽은 회차에는 0이 되므로,
       그 자리에 갈 때 경고가 함께 떠 있어야 한다. */
    await page.click('.tab[data-tab="robots"]');
    await page.waitForSelector('#screen-robots:not([hidden])');
    await page.waitForTimeout(200);
    const counted = await page.evaluate(() => {
      const t = document.querySelector('#screen-robots').textContent || '';
      const b = document.querySelector('#datafail');
      return { zero: /게시판\s*0\s*곳/.test(t), warned: !!b && !b.hidden };
    });
    ok(!counted.zero || counted.warned,
      '파일에서 센 숫자를 말할 때는 경고가 함께 떠 있다 (0곳을 맨몸으로 말하지 않는다)',
      JSON.stringify(counted));
    ok(counted.zero,
      '  (못 읽으면 실제로 0이 된다 — 이 검사가 헛돌지 않는다)', JSON.stringify(counted));

    /* 다시 읽히면 경고가 스스로 걷힌다 — 안 걷히면 사람이 배너를 무시하게 된다 */
    FORCE_FAIL.clear();
    await reopen();
    const cleared = await page.evaluate(() => {
      const b = document.querySelector('#datafail');
      return { failed: (window.__admin.D.failed || []).length, hidden: !b || b.hidden };
    });
    ok(cleared.failed === 0 && cleared.hidden,
      '다시 읽히면 경고가 스스로 걷힌다', JSON.stringify(cleared));

    /* 일부러 낸 500 한 줄만 걷어 낸다 (그 외에 이 절에서 난 오류는 그대로 남는다) */
    const mine = errors.splice(errAt).filter((e) => !/status of 500/.test(e));
    errors.push(...mine);
  }

  /* 콘솔 오류 — 화면을 다시 연 뒤에도 깨끗한가 */
  ok(errors.length === 0, '콘솔·페이지 오류 없음 (다시 연 뒤에도)', errors.slice(0, 3).join(' | '));

  /* 열쇠 지우기 */
  await page.click('#btn-logout');
  await page.waitForSelector('#gate', { timeout: 8000 });
  const stored = await page.evaluate(() => localStorage.getItem('handaejang.admin.key')
    || sessionStorage.getItem('handaejang.admin.key'));
  ok(!stored, '열쇠 지우기를 누르면 기기에서 실제로 사라진다');
  const storedExp = await page.evaluate(() => localStorage.getItem('handaejang.admin.key.expires')
    || sessionStorage.getItem('handaejang.admin.key.expires'));
  ok(!storedExp, '  적어 둔 만료일도 같이 사라진다 (다음 열쇠에 옛 날짜가 붙지 않게)');

  await browser.close();
  srv.close();

  console.log(failed === 0
    ? '\n✅ 관리자 페이지 검증 통과'
    : `\n❌ ${failed}개 항목 실패`);
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
