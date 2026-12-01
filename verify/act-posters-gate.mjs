/* ■ 활동 포스터 사본 (2026-12-02 개발자 지시 — 홈 「나에게 맞는 대외활동·공모전」은 포스터 띠만)
   로봇 collector/act-posters.mjs 가 포스터 사본(data/act-posters/)과 색인(data/act-posters.json)을 쓰고, 앱 홈이 그 색인으로 띠를 그린다.
   test-collector 가 부르고(actPostersGate(eq)), 따로도 돈다: node verify/act-posters-gate.mjs (인터넷 없음) */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

export async function actPostersGate(eq) {
  console.log('\n■ 활동 포스터 사본 — 로봇 (collector/act-posters.mjs)');
  const P = await import('../collector/act-posters.mjs').catch((e) => ({ loadError: e.message }));
  eq('act-posters.mjs 를 불러온다(불러오는 것만으로는 돌지 않는다)', P.loadError || 'ok', 'ok');
  if (P.loadError) return;
  const req = createRequire(import.meta.url);
  const ME = req('../match-engine.js');
  const root = new URL('../', import.meta.url);
  const text = (rel) => fs.readFileSync(new URL(rel, root), 'utf8');

  eq('색인 파일·그림 이름 꼴이 로봇과 앱 엔진에서 같다(갈라지면 로봇은 쓰는데 앱은 안 그린다)',
    [ME.ACT_POSTERS_FILE, String(ME.ACT_POSTER_RE)], [P.POSTER_INDEX, String(P.POSTER_RE)]);
  eq('그림 이름은 내용 해시(같은 그림 = 같은 이름 · 이름을 다시 쓰지 않는다 — 서비스워커가 그림을 캐시 우선으로 준다)',
    [P.POSTER_RE.test(P.posterName(Buffer.from('a'))), P.posterName(Buffer.from('a')) === P.posterName(Buffer.from('a')), P.posterName(Buffer.from('a')) === P.posterName(Buffer.from('b'))], [true, true, false]);

  /* 포스터 꼴 — 세로는 5:7 로 자르고(whole 아님), 정사각·큰 가로 그림은 통째로(whole), 작은 배너·띠는 버린다 */
  eq('세로 포스터(891×1260)는 위쪽부터 자른다 · 정사각(1080×1080)·큰 가로(1920×1080)는 통째로',
    [P.posterPlan(891, 1260), P.posterPlan(1080, 1080), P.posterPlan(1920, 1080)], [{ whole: false }, { whole: true }, { whole: true }]);
  eq('🔴 작은 가로 배너(846×510)·가로 띠(2154×340)·작은 그림(200×280)·크기 모름은 포스터가 아니다',
    [P.posterPlan(846, 510), P.posterPlan(2154, 340), P.posterPlan(200, 280), P.posterPlan(0, 0), P.posterPlan(undefined, 5)], [null, null, null, null, null]);

  /* 후보 — 제목 뒤 본문 그림과 그림 첨부만 · 꾸밈 그림·서식·javascript: 첨부는 뺀다(고르는 눈은 activity-docs candidateFiles) */
  const n1 = { id: 'act-a', title: '2026 겨울 해커톤 참가자 모집', url: 'https://x.ac.kr/b/1', attachments: [{ name: '포스터.png', url: 'javascript:down(1)' }, { name: '참가신청서.hwp', url: 'https://x.ac.kr/f/2' }, { name: '행사 포스터.jpg', url: 'https://x.ac.kr/f/3.jpg' }] };
  const html = '<html><head><title>2026 겨울 해커톤 참가자 모집</title></head><body><img src="/img/top_logo.png"><h3>2026 겨울 해커톤 참가자 모집</h3><div><img src="/up/poster1.png"><img src="/img/btn_list.gif"></div></body></html>';
  eq('후보는 그림 첨부(http)와 제목 뒤 본문 그림 — 사이트 머리 그림·단추·서식·javascript: 첨부는 없다',
    P.posterCandidates(n1, html, 'https://x.ac.kr/b/1').map((c) => c.url), ['https://x.ac.kr/f/3.jpg', 'https://x.ac.kr/up/poster1.png']);

  eq('학교 게시판이 아닌 글(공공·재단 사이트)은 robots.txt 를 묻고 연다 · 학교 게시판 글은 묻지 않는다 · 묻는 자리는 글을 열기 앞',
    [P.needsRobots({ school: '' }), P.needsRobots({ host: '청년재단' }), P.needsRobots({ school: '성균관대학교' }), /if \(needsRobots\(n\) && !\(await robotsAllows\(n\.url\)\)\) return \{ none: [^}]+\};\s+let page;\s+try \{ page = await pageText\(n\.url\)/.test(fs.readFileSync(new URL('../collector/act-posters.mjs', import.meta.url), 'utf8'))], [true, true, false, true]);

  /* 열어 볼 글 */
  const today = '2026-12-02';
  const items = [
    { id: 'a', url: 'https://x.ac.kr/1', title: 'a', foundAt: '2026-11-30' },
    { id: 'b', url: 'https://x.ac.kr/2', title: 'b', deadline: '2026-12-01', foundAt: '2026-11-30' },           // 마감 지남
    { id: 'c', url: 'https://x.ac.kr/3', title: 'c', hidden: true, foundAt: '2026-11-30' },                      // 숨김
    { id: 'd', url: 'https://x.ac.kr/4', title: 'd', deadline: '2026-12-02', foundAt: '2026-12-01' },           // 오늘 마감 = 아직 열림
    { id: 'e', url: 'https://x.ac.kr/5', title: 'e', foundAt: '2026-11-29' },
    { id: 'f', url: 'https://x.ac.kr/6', title: 'f', foundAt: '2026-11-28' },
    { id: 'g', url: 'https://x.ac.kr/7', title: 'g', foundAt: '2026-11-27' },
    { id: 'h', url: 'https://x.ac.kr/8', title: 'h', foundAt: '2026-11-26' },
    { id: 'i', url: '#n-목록표식', title: 'i', foundAt: '2026-11-26' },                                          // 열 수 없는 주소
    { id: 'j', url: 'https://x.ac.kr/10', title: 'j', foundAt: '2026-11-25' },
  ];
  const F = (k) => `data/act-posters/${k.repeat(16)}.webp`;
  const led = { posts: {
    e: { at: '2026-12-01', school: 'x.ac.kr', file: F('e'), v: P.RULES_V },                       // 받았다
    f: { at: '2026-12-01', school: 'x.ac.kr', none: '글에 그림이 없음', v: P.RULES_V },             // 없다
    g: { at: '2026-12-02', school: 'x.ac.kr', err: '글 HTTP 503', tries: 1, v: P.RULES_V },        // 오늘 실패 — 하루 뒤에
    h: { at: '2026-11-30', school: 'x.ac.kr', err: '글 HTTP 503', tries: 3, v: P.RULES_V },        // 세 번 실패 — 그만
    j: { at: '2026-11-30', school: 'x.ac.kr', err: '글 HTTP 503', tries: 1, v: P.RULES_V },        // 이틀 전 실패 — 다시
  }, srcSeen: {}, commonFiles: {} };
  const q = (opts) => P.planQueue(items, led, { today, ...opts }).map((n) => n.id);
  eq('열어 볼 글 — 마감 전·안 숨김·열 수 있는 주소 · 받은 글·없는 글·오늘 실패·세 번 실패는 건너뛴다 · 새 글부터', q({}), ['d', 'a', 'j']);
  eq('  받았다던 파일이 사라졌으면 다시 받는다', q({ fileExists: () => false }), ['d', 'a', 'e', 'j']);
  eq('  빼 달라는 글(noPoster)은 열지 않는다 · 한 실행의 상한(max)', [q({ noPoster: new Set(['d']) }), q({ max: 1 })], [['a', 'j'], ['d']]);
  eq('  🔴 고르는 규칙 판(RULES_V)이 옛것인 결과는 다시 찾는다(소급)',
    P.planQueue(items, { posts: { f: { ...led.posts.f, v: P.RULES_V - 1 } } }, { today }).some((n) => n.id === 'f'), true);

  /* 앱이 받는 색인 */
  const led2 = { posts: {
    a: { at: today, school: 'x.ac.kr', file: F('a'), v: 1 },
    b: { at: today, school: 'x.ac.kr', file: F('b'), v: 1 },                    // 마감 지난 글
    c: { at: today, school: 'x.ac.kr', file: F('c'), v: 1 },                    // 숨긴 글
    d: { at: today, school: 'x.ac.kr', file: F('d'), whole: true, v: 1 },
    e: { at: today, school: 'x.ac.kr', file: 'https://evil.example/x.webp', v: 1 },   // 로봇 꼴이 아닌 값
    f: { at: today, school: 'x.ac.kr', file: F('f'), v: 1 },                    // 공통 그림으로 드러난 파일
    g: { at: today, school: 'x.ac.kr', none: '없음', v: 1 },
  }, srcSeen: {}, commonFiles: { 'x.ac.kr': [F('f')] } };
  eq('색인 — 마감 전·안 숨긴 글의 로봇 그림만 · 통째로 보일 그림은 whole · 공통 그림·바깥 주소·없는 글은 없다',
    P.buildIndex(items, led2, { today }), { a: { f: F('a') }, d: { f: F('d'), whole: true } });
  eq('  파일이 실제로 없으면 색인에 안 싣는다 · 빼 달라는 글은 색인에서도 빠진다',
    [P.buildIndex(items, led2, { today, fileExists: (f) => f !== F('a') }), P.buildIndex(items, led2, { today, noPoster: new Set(['d']) })], [{ d: { f: F('d'), whole: true } }, { a: { f: F('a') } }]);

  /* 실제로 돌려 본다(받기 없이 — ACT_POSTER_OFFLINE) : 색인 다시 쓰기 · 고아 그림 지우기 · 🔴 활동 파일은 한 글자도 안 고친다 */
  {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hdj-actposter-'));
    fs.mkdirSync(path.join(dir, 'data/act-posters'), { recursive: true }); fs.mkdirSync(path.join(dir, 'collector'), { recursive: true });
    const actRaw = JSON.stringify({ items: items.slice(0, 4) }, null, 1);
    fs.writeFileSync(path.join(dir, 'data/activities.json'), actRaw);
    for (const k of ['a', 'b', 'z']) fs.writeFileSync(path.join(dir, F(k)), 'x');   // a: 열린 글 · b: 마감 지난 글 · z: 아무 글도 안 쓰는 그림
    fs.writeFileSync(path.join(dir, 'collector/act-posters.json'), JSON.stringify({ posts: { a: led2.posts.a, b: led2.posts.b }, srcSeen: {}, commonFiles: {} }));
    const run = (extra = {}) => { try { execFileSync(process.execPath, [fileURLToPath(new URL('../collector/act-posters.mjs', import.meta.url))], { env: { ...process.env, ACT_POSTER_ROOT: dir, ACT_POSTER_OFFLINE: '1', ...extra }, stdio: 'pipe' }); return 0; } catch (e) { return e.status || 1; } };
    const code = run();
    const idx = JSON.parse(fs.readFileSync(path.join(dir, 'data/act-posters.json'), 'utf8'));
    eq('실행(받기 없이) — 끝까지 가고, 색인에는 열린 글의 포스터만, 마감 지난 글·주인 없는 그림 파일은 지운다',
      [code, idx.posters, fs.readdirSync(path.join(dir, 'data/act-posters')).sort()], [0, { a: { f: F('a') } }, [path.basename(F('a'))]]);
    eq('  🔴 활동 파일(data/activities.json)은 읽기만 한다 — 한 글자도 안 바뀐다(여러 로봇이 쓰는 파일)', fs.readFileSync(path.join(dir, 'data/activities.json'), 'utf8') === actRaw, true);
    const snap = () => ['data/act-posters.json', 'collector/act-posters-report.md'].map((f) => fs.statSync(path.join(dir, f)).mtimeMs).concat(fs.readFileSync(path.join(dir, 'collector/act-posters.json'), 'utf8'));
    const before = snap();
    run();
    eq('  바뀐 것이 없으면 색인·리포트를 다시 쓰지 않고 장부도 글자 그대로다(날마다 빈 커밋을 만들지 않는다)', JSON.stringify(snap()) === JSON.stringify(before), true);
    fs.writeFileSync(path.join(dir, 'collector/activity-config.json'), JSON.stringify({ posters: 'off' }));
    run();
    eq('  전체 끄기(activity-config posters: "off") — 색인을 비우고 그림을 전부 지운다',
      [JSON.parse(fs.readFileSync(path.join(dir, 'data/act-posters.json'), 'utf8')).posters, fs.readdirSync(path.join(dir, 'data/act-posters'))], [{}, []]);
    fs.rmSync(dir, { recursive: true, force: true });
  }

  console.log('\n■ 활동 포스터 사본 — 홈 포스터 띠 (2026-12-02 승인 화면 · docs/designs/mockups/activity-posters/home.jpg)');
  const app = req('./app-source.cjs').appSource(root);   // app.js 는 떼어 낸 화면을 끼운 글자로 읽는다
  const home = (app.match(/function homeActivitiesHtml\(\) \{[\s\S]*?\n\}/) || [''])[0];
  eq('홈 「나에게 맞는 대외활동·공모전」은 포스터 띠를 그린다 — 포스터가 있는 글만(activityPoster) · 칸은 activityPosterTileHtml',
    [/\.filter\(\(m\) => activityPoster\(m\.n\)\)/.test(home), /id="home-activity-posters"/.test(home), /activityPosterTileHtml\(m\.n\)/.test(home)], [true, true, true]);
  eq('  🔴 카드 석 장(#home-activity-list · activityCardHtml)이 이 구역에 되살아나지 않았다 (2026-12-02 개발자 "띠만 두고 공고 리스트 들은 빼버려")',
    [/id="home-activity-list"/.test(app), /activityCardHtml/.test(home)], [false, false]);
  eq('  관문 전에는 예전 그대로 관문 단추 하나 · 띠의 차례는 예전 카드와 같다(적합 → 관심 → 홈 점수 → 마감)',
    [/if \(!activityGateDone\(p\)\)[\s\S]{0,300}act-gate-cta/.test(home), /fitRank\(a\) - fitRank\(b\) \|\| likes\(b\.n\) - likes\(a\.n\) \|\| homeScore\(b\) - homeScore\(a\) \|\| byDeadline\(a, b\)/.test(home), /fitVerdict\(m\.fit, m\.fd\) !== 'no'/.test(home)], [true, true, true]);
  const tile = (app.match(/function activityPosterTileHtml\(n\) \{[\s\S]*?\n\}/) || [''])[0];
  eq('  띠의 칸은 단추이고 누르면 카드와 같은 시트(data-activity) · 글자는 카드가 쓰는 것(ddayWords · kindChip · splitTitleWho) · 전부 esc()',
    [/<button type="button" class="news-tile act-poster-tile" data-activity="\$\{esc\(n\.url\)\}"/.test(tile), /esc\(ddayWords\(d\)\)/.test(tile) && /esc\(kindChip\(n\)\.label\)/.test(tile) && /esc\(splitTitleWho\(activityTitle\(n\)\)\.title\)/.test(tile), /src="\$\{esc\(p\.f\)\}"/.test(tile)], [true, true, true]);
  const pick = (app.match(/function activityPoster\(n\) \{[\s\S]*?\n\}/) || [''])[0];
  eq('  🔴 그림은 로봇이 만든 해시 이름일 때만 그린다(ACT_POSTER_RE) · 색인은 엔진이 정한 파일(ACT_POSTERS_FILE)에서 받는다',
    [/ACT_POSTER_RE\.test\(String\(p\.f \|\| ''\)\)/.test(pick), /fetch\(ACT_POSTERS_FILE, \{ cache: 'no-store' \}\)/.test(app)], [true, true]);
  const css = text('style.css');
  eq('  칸 치수는 124×174(5:7) · 통째로 보일 그림(is-whole)은 자르지 않는다',
    [/\.act-poster-photo \{ width: 124px; height: 174px; \}/.test(css), /\.act-poster-photo\.is-whole \.news-tile-img \{ object-fit: contain;/.test(css)], [true, true]);

  console.log('\n■ 활동 포스터 사본 — 워크플로·배포·라이브 점검');
  const wf = text('.github/workflows/act-posters.yml');
  const robot = text('collector/act-posters.mjs');
  eq('워크플로가 제 파일 넷(그림 폴더·색인·장부·리포트)만 저장한다 — 활동 파일은 git add 하지 않는다',
    [['data/act-posters', 'data/act-posters.json', 'collector/act-posters.json', 'collector/act-posters-report.md'].map((f) => wf.includes(`git add ${f}`)), /git add[^\n]*activities\.json/.test(wf)], [[true, true, true, true], false]);
  eq('  단계 상한 > 로봇 예산(2.5분) · 작업 상한 > 단계 합 · 그림 도구는 판을 고정해 이 단계에서만 설치 · 저장은 관문이 초록일 때만',
    [Number((wf.match(/name: 포스터 받기\n\s+timeout-minutes: (\d+)/) || [])[1]) * 60000 > Number((wf.match(/ACT_POSTER_BUDGET_MS: '(\d+)'/) || [])[1]),
      Number((wf.match(/\n    timeout-minutes: (\d+)/) || [])[1]) > [...wf.matchAll(/\n        timeout-minutes: (\d+)/g)].slice(0, 3).reduce((a, m) => a + Number(m[1]), 0),
      /npm i sharp@0\.35 /.test(wf), /id: save\n\s+if: always\(\) && steps\.audit\.outcome == 'success'/.test(wf)], [true, true, true, true]);
  eq('  기본 브랜치에서만 돈다 · 다시 얹기 충돌 때 rebase --abort(없으면 다음 push 가 「보낼 것 없음」으로 성공해 결과가 사라진다)',
    [/if: github\.ref_name == 'claude\/nice-heisenberg-WESq5'/.test(wf), /git pull --rebase --autostash origin "\$\{\{ github\.ref_name \}\}" \|\| git rebase --abort \|\| true/.test(wf)], [true, true]);
  eq('  경보 짝 — 여는 단계와 닫는 단계의 제목이 같다(받기 단계 · 데이터 관문)',
    ['🚨 활동 포스터 사본 — 받기 단계가 끝까지 못 갔어요', '🚨 활동 포스터 사본 — 데이터 관문 실패'].map((t) => wf.split(`title: ${t}`).length - 1), [2, 2]);
  eq('  배포 감시 목록(deploy-sync)에 이 로봇 이름이 있다(없으면 포스터가 최대 12시간 앱에 안 나간다)', [/^name: 활동 포스터 사본$/m.test(wf), text('.github/workflows/deploy-sync.yml').includes("'활동 포스터 사본'")], [true, true]);
  const live = text('.github/workflows/check-live.yml');
  eq('  라이브 점검이 색인과 그림 하나를 본다 — 이름은 엔진에서(ACT_POSTERS_FILE · 박아 두지 않는다)', [/out\.push\(M\.ACT_POSTERS_FILE\)/.test(live), /M\.ACT_POSTER_RE\.test\(first\.f\)/.test(live)], [true, true]);
  eq('  로봇은 활동 파일에 쓰지 않는다(쓰는 곳은 색인·그림·장부·리포트 넷뿐)',
    [(robot.match(/writeFileSync\(/g) || []).length, [...robot.matchAll(/writeFileSync\((LEDGER_PATH|REPORT_PATH|indexPath|path\.join\(ROOT, rel\)),/g)].map((m) => m[1]).sort()], [4, ['LEDGER_PATH', 'REPORT_PATH', 'indexPath', 'path.join(ROOT, rel)']]);
}

if (process.argv[1] && import.meta.url === new URL(`file://${process.argv[1]}`).href) {
  let fail = 0;
  const eq = (label, got, want) => { const ok = JSON.stringify(got) === JSON.stringify(want); if (!ok) fail += 1; console.log(`  ${ok ? '✓' : '✕'} ${label}${ok ? '' : `\n      받은 값: ${JSON.stringify(got)}\n      기대 값: ${JSON.stringify(want)}`}`); };
  await actPostersGate(eq);
  console.log(fail ? `\n✕ 실패 ${fail}건` : '\n✓ 활동 포스터 사본 관문 통과');
  process.exit(fail ? 1 : 0);
}
