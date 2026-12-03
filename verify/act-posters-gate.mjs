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
  eq('세로 포스터(891×1260)는 위쪽부터 자른다 · 정사각에 가까운 것(1080×1080 · 1000×950)은 통째로',
    [P.posterPlan(891, 1260), P.posterPlan(1080, 1080), P.posterPlan(1000, 950)], [{ whole: false }, { whole: true }, { whole: true }]);
  eq('🔴 가로 그림은 크더라도 포스터가 아니다(사이트 머리 바탕 3840×2160 · 보도 사진 1202×780 · 슬라이드 1920×1080 — 첫 수확에서 실제로 붙었다) · 작은 배너·띠·작은 그림·크기 모름도',
    [P.posterPlan(3840, 2160), P.posterPlan(1202, 780), P.posterPlan(1920, 1080), P.posterPlan(846, 510), P.posterPlan(2154, 340), P.posterPlan(200, 280), P.posterPlan(0, 0), P.posterPlan(undefined, 5)], [null, null, null, null, null, null, null, null]);

  /* 후보 — 제목 뒤 본문 그림과 그림 첨부만 · 꾸밈 그림·서식·javascript: 첨부는 뺀다(고르는 눈은 activity-docs candidateFiles) */
  const n1 = { id: 'act-a', title: '2026 겨울 해커톤 참가자 모집', url: 'https://x.ac.kr/b/1', attachments: [{ name: '포스터.png', url: 'javascript:down(1)' }, { name: '참가신청서.hwp', url: 'https://x.ac.kr/f/2' }, { name: '행사 포스터.jpg', url: 'https://x.ac.kr/f/3.jpg' }] };
  const html = '<html><head><title>2026 겨울 해커톤 참가자 모집</title></head><body><img src="/img/top_logo.png"><h3>2026 겨울 해커톤 참가자 모집</h3><div><img src="/up/poster1.png"><img src="/img/btn_list.gif"></div></body></html>';
  eq('후보는 그림 첨부(http)와 제목 뒤 본문 그림 — 사이트 머리 그림·단추·서식·javascript: 첨부는 없다',
    P.posterCandidates(n1, html, 'https://x.ac.kr/b/1').map((c) => c.url), ['https://x.ac.kr/f/3.jpg', 'https://x.ac.kr/up/poster1.png']);

  const robotSrc = fs.readFileSync(new URL('../collector/act-posters.mjs', import.meta.url), 'utf8');
  /* robots.txt (2026-12-02 학교 · 12-03 공공·재단 개발자 결정) — 기본(own-host)은 글 하나의 그 주소를 묻지 않는다 · school-own 은 학교 게시판 글의 그 학교 사이트만 · all(과 모르는 값)은 다 묻는다 */
  eq('사이트(등록 도메인) — 학교 하위 주소는 한 사이트 · ac.kr·go.kr 은 셋째 칸까지 · .edu 는 둘째 칸까지 · 포트·대문자는 맞춘다',
    [P.siteOf('dep.hufs.ac.kr'), P.siteOf('www.hufs.ac.kr'), P.siteOf('www.skku.edu'), P.siteOf('youth.gg.go.kr'), P.siteOf('Kangwon.ac.kr:443'), P.siteOf('')], ['hufs.ac.kr', 'hufs.ac.kr', 'skku.edu', 'gg.go.kr', 'kangwon.ac.kr', '']);
  const SITES = P.schoolSitesFrom({ schools: { schools: [{ school: '성균관대학교', boardUrl: 'https://www.skku.edu/skku/n.do' }], parked: [] },
    sources: { sources: [{ school: '한국외국어대학교', boardUrl: 'https://dep.hufs.ac.kr/student/12767/subview.do' }, { school: '', boardUrl: 'https://youth.gg.go.kr/x' }] },
    targets: { targets: [{ school: '가톨릭대학교', candidates: ['https://www.catholic.ac.kr/ko/campuslife/notice_outside.do'] }], parked: [{ school: '강원대학교', candidates: ['https://kangwon.ac.kr/ko/bbs/719/list.do'] }] } });
  eq('학교마다 그 학교 게시판이 있는 사이트 — 수집 설정 셋(쉬는 게시판 포함)에서 · 학교 없는 출처는 넣지 않는다',
    [[...SITES.keys()].sort(), [...(SITES.get('한국외국어대학교') || [])]], [['가톨릭대학교', '강원대학교', '성균관대학교', '한국외국어대학교'], ['hufs.ac.kr']]);
  const SK = { school: '한국외국어대학교', url: 'https://dep.hufs.ac.kr/bbs/student/2436/1/artclView.do' };
  const ask = (n, u, mode = 'school-own', sites = SITES) => P.askRobots(n, u, mode, sites);
  eq('robots.txt 를 묻는가(school-own) — 학교 글의 같은 주소(글 화면·본문 그림)는 안 묻는다 · 학교 글에 붙은 바깥 그림·같은 학교의 다른 하위 주소·공공·재단 글·이상한 주소는 묻는다',
    [ask(SK, SK.url), ask(SK, 'https://dep.hufs.ac.kr/_attach/a.png'), ask(SK, 'https://cdn.example.com/a.png'), ask(SK, 'https://www.hufs.ac.kr/a.png'),
      ask({ school: '', url: 'https://youth.gg.go.kr/x' }, 'https://youth.gg.go.kr/x'), ask({ host: '청년재단', url: 'https://a.or.kr/1' }, 'https://a.or.kr/1'), ask(SK, 'javascript:x')],
    [false, false, true, true, true, true, true]);
  eq('  🔴 (school-own) 학교 글이어도 그 학교 게시판 사이트가 아닌 곳(학교 게시판에 걸린 바깥 공모전 주소 · 다른 학교 사이트)은 묻는다 · 학교 사이트 표가 없으면 묻는다',
    [ask({ school: '한국외국어대학교', url: 'https://contest.or.kr/a' }, 'https://contest.or.kr/a'), ask({ school: '한국외국어대학교', url: 'https://www.skku.edu/x' }, 'https://www.skku.edu/x'), ask({ school: '모르는대학교', url: 'https://x.ac.kr/1' }, 'https://x.ac.kr/1'), P.askRobots(SK, SK.url, 'school-own')],
    [true, true, true, true]);
  /* own-host(기본 · 2026-12-03 개발자 결정 "얘네도 똑같은 워크플로를 가지길 원해") — 어느 글이든 그 글의 주소는 묻지 않는다 */
  const PUB = { school: '', url: 'https://youth.gg.go.kr/gg/intro/youth-policy-law-test.do?mode=view&articleNo=9015' };
  const FORM = { host: '보건복지부', url: 'https://form.naver.com/response/JsbhhcPWUcK' };
  eq('robots.txt 를 묻는가(own-host · 기본) — 어느 글이든(학교·공공·재단·네이버 폼) 그 글의 주소(글 화면·같은 주소 그림)는 안 묻는다 · 다른 주소(바깥 그림·같은 학교의 다른 하위 주소)·이상한 주소·글 없는 호출은 묻는다',
    [P.askRobots(PUB, PUB.url, 'own-host'), P.askRobots(PUB, 'https://youth.gg.go.kr/upload/poster.png', 'own-host'), P.askRobots(FORM, FORM.url, 'own-host'), P.askRobots(SK, SK.url, 'own-host'),
      P.askRobots(PUB, 'https://cdn.example.com/a.png', 'own-host'), P.askRobots(SK, 'https://www.hufs.ac.kr/a.png', 'own-host'), P.askRobots(PUB, 'javascript:x', 'own-host'), P.askRobots(null, PUB.url, 'own-host')],
    [false, false, false, false, true, true, true, true]);
  eq('  스위치 — posterRobots 가 없거나 own-host 면 어느 글이든 그 글의 주소는 안 묻기(기본 · 12-03) · school-own 은 학교 글만 · all 은 물론 잘못 적은 값(ALL·true)도 모두 묻는다(안전한 쪽) · 모드를 안 준 호출도 묻는다',
    [P.robotsMode({}), P.robotsMode({ posterRobots: 'own-host' }), P.robotsMode({ posterRobots: 'school-own' }), P.robotsMode({ posterRobots: 'all' }), P.robotsMode({ posterRobots: 'ALL' }), P.robotsMode({ posterRobots: true }),
      ask(SK, SK.url, 'all'), ask(SK, SK.url, 'ALL'), P.askRobots(SK, SK.url)],
    ['own-host', 'own-host', 'school-own', 'all', 'all', 'all', true, true, true]);
  const T0 = await import('../collector/news-thumb.mjs'); const F0 = `data/act-posters/${'5'.repeat(16)}.webp`;
  {
    const L = { posts: { a: { at: '2026-12-02', school: 'youth.gg.go.kr', none: 'robots.txt 가 막은 주소', v: P.RULES_V }, b: { at: '2026-12-02', school: 'x', none: '포스터로 쓸 그림 없음 (robots.txt 가 막은 그림)', v: P.RULES_V }, c: { at: '2026-12-02', school: 'x', none: '글에 그림이 없음', v: P.RULES_V } }, robotsMode: 'school-own' };
    const r1 = P.retryRobotsBlocked(L, 'own-host'); const r2 = P.retryRobotsBlocked(L, 'own-host');
    eq('  스위치가 바뀌면 robots.txt 로 막혔던 글(글 화면·그림)을 한 번 다시 본다 — 🔴 지우지 않고 옛 판(v 0)으로 적는다(마감된 글의 결과는 공통 그림 셈에 남는다) · 같은 스위치로는 다시 안 본다 · 다른 「없음」은 그대로',
      [r1, Object.keys(L.posts), [L.posts.a.v, L.posts.b.v, L.posts.c.v], L.robotsMode, r2], [2, ['a', 'b', 'c'], [0, 0, P.RULES_V], 'own-host', 0]);
    /* 처음 도는 장부(robotsMode 없음)도 한 번 · 포스터를 받은 글은 건드리지 않는다 · 잘린 글자 대신 robots 표시로 찾는다(실패 글도) */
    const L5 = { posts: { f: { at: '2026-12-02', school: 'x', file: F0, noRobots: true, v: P.RULES_V }, t: { at: '2026-12-02', school: 'x', none: '포스터로 쓸 그림 없음 (포스터 꼴이 아님 (500×300) · 그림이 너무 작음(아이콘·버튼) · 여러 글에 같은 그림(공통 그림))', robots: true, v: P.RULES_V }, e: { at: '2026-12-02', school: 'x', err: '잠깐의 실패로 못 받음 (받기 실패)', tries: 3, robots: true, v: P.RULES_V } } };
    const r5 = P.retryRobotsBlocked(L5, 'own-host');
    eq('  처음 도는 장부(robotsMode 없음)도 한 번 다시 본다 · 받은 포스터(파일)는 그대로 · 글자가 잘려 robots.txt 가 안 보여도 robots 표시로 찾는다(실패 글도)',
      [r5, L5.posts.f.v, L5.posts.t.v, L5.posts.e.v, L5.robotsMode, P.planQueue([{ id: 't', url: 'https://x.ac.kr/t', title: 't' }, { id: 'e', url: 'https://x.ac.kr/e', title: 'e' }], L5, { today: '2026-12-03' }).map((n) => n.id).sort()],
      [2, P.RULES_V, 0, 0, 'own-host', ['e', 't']]);
    const L6 = T0.emptyLedger();
    P.recordResult(L6, { id: 'q', url: 'https://x.ac.kr/q' }, { none: '포스터로 쓸 그림 없음 (…)', robots: true }, '2026-12-03');
    P.recordResult(L6, { id: 'w', url: 'https://x.ac.kr/w' }, { err: '잠깐의 실패', robots: true }, '2026-12-03');
    P.recordResult(L6, { id: 'z', url: 'https://x.ac.kr/z' }, { none: '글에 그림이 없음', robots: false }, '2026-12-03');
    eq('  막힌 까닭은 장부에 robots 표시로 남는다(없음·실패 둘 다 · 안 막힌 글엔 없다)', [L6.posts.q.robots, L6.posts.w.robots, 'robots' in L6.posts.z], [true, true, false]);
  }
  {
    /* 넘어가기(리다이렉트) — 한 칸씩 직접 따라가며 넘어가기 **전에** 묻는다(리뷰 12-03 · 예전엔 받은 뒤에 물었다) */
    const resp = (status, location) => ({ status, ok: status < 300, headers: { get: (h) => (h.toLowerCase() === 'location' ? location || null : null) } });
    const site = { 'https://a.go.kr/1': resp(302, '/2'), 'https://a.go.kr/2': resp(301, 'https://b.or.kr/x'), 'https://b.or.kr/x': resp(200), 'https://a.go.kr/3': resp(302), 'https://a.go.kr/loop': resp(302, '/loop') };
    const run = async (start, allowB) => { const fetched = []; const asked = []; const r = await P.followRedirects(start, async (u) => { fetched.push(u); return site[u]; }, async (u) => { asked.push(u); return allowB || !/b\.or\.kr/.test(u); }); return [r.blocked || (r.tooMany ? 'tooMany' : r.url), fetched, asked]; };
    eq('넘어가기를 한 칸씩 따라간다 — 같은 사이트 칸(/1→/2)·다른 사이트 칸(→b.or.kr) 모두 넘어가기 전에 묻고 · 🔴 막히면 그 주소는 아예 받지 않는다 · 주소 없는 넘어가기는 그 자리 · 끝없는 넘어가기는 멈춘다',
      [await run('https://a.go.kr/1', true), await run('https://a.go.kr/1', false), await run('https://a.go.kr/3', true), (await run('https://a.go.kr/loop', true))[0]],
      [['https://b.or.kr/x', ['https://a.go.kr/1', 'https://a.go.kr/2', 'https://b.or.kr/x'], ['https://a.go.kr/2', 'https://b.or.kr/x']],
        ['https://b.or.kr/x', ['https://a.go.kr/1', 'https://a.go.kr/2'], ['https://a.go.kr/2', 'https://b.or.kr/x']],
        ['https://a.go.kr/3', ['https://a.go.kr/3'], []], 'tooMany']);
  }
  eq('  로봇이 그 판정을 쓴다 — 글 화면을 열기 앞 · 넘어가기 전(글 화면·그림 둘 다 한 칸씩 직접 · redirect manual) · 그림을 받기 앞 · 묻지 않고 받은 포스터는 noRobots 로 적는다 · 스위치·학교 사이트 표는 설정에서',
    [/const pageExempt = !askRobots\(n, n\.url, ROBOTS_MODE, SCHOOL_SITES\);\s+if \(!pageExempt && !\(await robotsAllows\(n\.url\)\)\) return \{ none: [^}]+\};\s+let page;\s+try \{ page = await pageText\(n\.url, mayGo\)/.test(robotSrc),
      /const mayGo = async \(next\) => \{\s+if \(!askRobots\(n, next, ROBOTS_MODE, SCHOOL_SITES\)\) \{ hopExempt = true; return true; \}\s+const ok = await robotsAllows\(next\);/.test(robotSrc)
        && /followRedirects\(url, \(u\) => fetchBoard\(u, \{ tries: 1, firstMs: 12000, redirect: 'manual' \}\), mayGo\)/.test(robotSrc) && /followRedirects\(src, \(u\) => fetch\(u, \{ redirect: 'manual'/.test(robotSrc)
        && /page = await pageText\(n\.url, mayGo\)/.test(robotSrc) && !/redirect: 'follow'/.test(robotSrc),
      /const imgExempt = !askRobots\(n, c\.url, ROBOTS_MODE, SCHOOL_SITES\);\s+if \(!imgExempt && !\(await robotsAllows\(c\.url\)\)\) \{[^}]+continue; \}\s+fetched \+= 1;\s+hopExempt = false;[^\n]*\n\s+let got;\s+try \{ got = await getImage\(c\.url, page\.url, mayGo\)/.test(robotSrc),
      /redirect: opts\.redirect \|\| 'follow'/.test(fs.readFileSync(new URL('../collector/fetch-board.mjs', import.meta.url), 'utf8'))
        && /const lastTry = !!\(prevE && prevE\.err && \(prevE\.tries \|\| 0\) >= T\.MAX_TRIES - 1\);/.test(robotSrc) && (robotSrc.match(/const h = holdBack\(/g) || []).length === 2,
      /noRobots: pageNoRobots \|\| imgExempt \|\| hopExempt/.test(robotSrc),
      /const ROBOTS_MODE = robotsMode\(cfg\);\s+const SCHOOL_SITES = schoolSitesFrom\(/.test(robotSrc), /T\.retryTitleMisses\(ledger\);/.test(robotSrc),
      /if \(e && e\.noRobots && n && askRobots\(n, n\.url, ROBOTS_MODE, SCHOOL_SITES\)\) \{ delete ledger\.posts\[k\]; unexempted \+= 1; \}/.test(robotSrc), /const reblocked = retryRobotsBlocked\(ledger, ROBOTS_MODE\);/.test(robotSrc)],
    [true, true, true, true, true, true, true, true, true]);

  /* 틀린 포스터를 막는 세 겹 — 주소(세션 꼬리 떼고) · 같은 파일 · 드러난 뒤 되돌리기 */
  const T = await import('../collector/news-thumb.mjs');
  eq('그림 주소 열쇠는 세션 꼬리(;jsessionid)를 뗀다 — 요청마다 꼬리가 바뀌어도 같은 그림은 같은 열쇠 · 상대 주소는 글 화면 기준으로 편다',
    [P.srcKey('https://1365.go.kr/img/a.png;jsessionid=AAA?sn=1', 'https://1365.go.kr/x') === P.srcKey('https://1365.go.kr/img/a.png;jsessionid=BBB?sn=1', 'https://1365.go.kr/x'), P.srcKey('/up/p.png', 'https://x.ac.kr/b/1')], [true, 'https://x.ac.kr/up/p.png']);
  {
    const L = T.emptyLedger(); const A = { id: 'pa', url: 'https://x.ac.kr/1', title: 'a' }; const B = { id: 'pb', url: 'https://x.ac.kr/2', title: 'b' }; const O = { id: 'po', url: 'https://y.or.kr/9', title: 'o' };
    const file = `data/act-posters/${'9'.repeat(16)}.webp`;
    T.recordPage(L, 'x.ac.kr', 'pa', [P.srcKey('https://x.ac.kr/common/big.png;jsessionid=A1', A.url)]);
    eq('한 글만 본 그림은 아직 막지 않는다 · 그 글이 그 그림을 포스터로 받는다', [T.blockedFor(L, 'x.ac.kr').size, P.recordResult(L, A, { file, src: 'https://x.ac.kr/common/big.png' }, '2026-12-02'), !!L.posts.pa.file], [0, [], true]);
    T.recordPage(L, 'x.ac.kr', 'pb', [P.srcKey('https://x.ac.kr/common/big.png;jsessionid=B2', B.url)]);
    eq('🔴 같은 사이트의 둘째 글이 같은 그림(꼬리만 다른 주소)을 보면 공통 그림 — 둘째 글은 못 받고, 첫 글이 받아 둔 포스터도 되돌린다(장부에서 지운다)',
      [T.blockedFor(L, 'x.ac.kr').has('https://x.ac.kr/common/big.png'), P.recordResult(L, B, { none: '공통 그림' }, '2026-12-02'), 'pa' in L.posts, P.buildIndex([A, B], L, { today: '2026-12-02' })], [true, ['pa'], false, {}]);
    const L2 = T.emptyLedger(); P.recordResult(L2, A, { file, src: 'https://cdn1.example/a.png' }, '2026-12-02');
    eq('🔴 주소가 달라도 줄인 파일이 같으면 공통 그림으로 적고 막는다(같은 사이트) · 다른 사이트의 같은 포스터는 괜찮다(같은 공모전을 여러 학교가 올린다)',
      [P.fileVerdict(L2, 'x.ac.kr', 'pb', file), T.isCommonFile(L2, 'x.ac.kr', file), P.fileVerdict(L2, 'x.ac.kr', 'pc', file), P.fileVerdict(L2, 'y.or.kr', 'po', file), P.fileVerdict(L2, 'x.ac.kr', 'pa', `data/act-posters/${'8'.repeat(16)}.webp`)], ['common', true, 'common', 'ok', 'ok']);
    eq('  실패는 횟수를 센다(세 번까지 다시) · 통째로 보일 그림은 whole', [(P.recordResult(L2, O, { err: 'x' }, '2026-12-02'), P.recordResult(L2, O, { err: 'x' }, '2026-12-03'), L2.posts.po.tries), (P.recordResult(L2, O, { file, src: 's', whole: true }, '2026-12-04'), L2.posts.po.whole)], [2, true]);
    const L4 = T.emptyLedger(); P.recordResult(L4, A, { file, src: 's', noRobots: true }, '2026-12-01');
    P.recordResult(L4, A, { err: '받기 실패 (TimeoutError)' }, '2026-12-02');
    const kept = { ...L4.posts.pa };
    P.recordResult(L4, A, { none: '포스터로 쓸 그림 없음' }, '2026-12-03');
    eq('🔴 받아 둔 포스터의 다시 보기가 잠깐 실패하면 포스터를 지우지 않는다(다시 보기 날·횟수만 적는다) · 다시 본 결과가 「없음」이면 그때 내린다 · 묻지 않고 받은 포스터는 noRobots',
      [kept.file, kept.noRobots, kept.recheckAt, kept.recheckTries, P.buildIndex([A], { posts: { pa: kept }, srcSeen: {}, commonFiles: {} }, { today: '2026-12-02' }), L4.posts.pa.file, L4.posts.pa.none],
      [file, true, '2026-12-02', 1, { pa: { f: file } }, undefined, '포스터로 쓸 그림 없음']);
    /* 장부 다듬기 — 마감된 글이 본 그림도 장부에 남은 동안(60일)은 센다 */
    const L3 = T.emptyLedger(); L3.posts = { old: { at: '2026-11-20', school: 'x.ac.kr', none: '없음' }, gone: { at: '2026-09-01', school: 'x.ac.kr', none: '없음' }, now: { at: '2026-12-02', school: 'x.ac.kr', none: '없음' } };
    L3.srcSeen = { 'x.ac.kr': { 'https://x.ac.kr/common/big.png': ['old'], 'https://x.ac.kr/gone.png': ['gone'], 'https://x.ac.kr/now.png': ['now'] } };
    P.prunePosterLedger(L3, new Set(['now']), '2026-12-02');
    eq('🔴 마감된 글이 본 그림 주소도 그 글의 장부가 남은 동안(60일)은 센다 — 한 번에 글 하나만 여는 사이트의 공통 그림을 다음 글이 드러낼 수 있다 · 60일 넘은 마감 글은 장부·셈 모두 지운다',
      [Object.keys(L3.posts).sort(), Object.keys(L3.srcSeen['x.ac.kr']).sort()], [['now', 'old'], ['https://x.ac.kr/common/big.png', 'https://x.ac.kr/now.png']]);
  }
  eq('글 주소가 다른 화면으로 넘어갔나 — 길(pathname)이 달라졌을 때만(http→https·끝 빗금·주소 꼬리는 같은 화면)',
    [P.wentElsewhere('http://x.ac.kr/b/view.do?no=1', 'https://x.ac.kr/b/view.do?no=1&page=2'), P.wentElsewhere('https://x.ac.kr/b/1', 'https://x.ac.kr/b/1/'), P.wentElsewhere('https://x.ac.kr/b/view.do?no=1', 'https://x.ac.kr/login.do'), P.wentElsewhere('https://x.ac.kr/b/view.do?no=1', 'https://x.ac.kr/b/list.do')], [false, false, true, true]);
  eq('  로봇이 그 판정들을 실제로 쓴다 — 넘어간 화면은 실패(다음에 다시) · 글자뿐인 문서 그림·QR 은 포스터가 아니다 · 크기가 되는 그림만 센다(MAX_CANDS) · 받는 수 상한(MAX_FETCH)',
    [/if \(wentElsewhere\(url, hop\.url\)\) return \{ err:/.test(robotSrc), /T\.looksLikeTextPage\(mono\)/.test(robotSrc) && /T\.looksLikeQr\(mono\)/.test(robotSrc), /if \(got\.problem\) \{[^\n]+continue; \}\s+tried \+= 1;/.test(robotSrc), /tried >= MAX_CANDS \|\| fetched >= MAX_FETCH \|\| ctx\.dead/.test(robotSrc), /fileVerdict\(ledger, host, n\.id, rel\) !== 'ok'/.test(robotSrc), /const revoked = recordResult\(ledger, n, out, today\);/.test(robotSrc), /prunePosterLedger\(ledger, new Set\(items\.filter/.test(robotSrc)],
    [true, true, true, true, true, true, true]);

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
  eq('  🔴 옛 판의 받은 포스터도 다시 볼 차례에 넣되 지우지 않는다 — 다시 볼 때까지 색인에 그대로 나간다(한 실행 상한에 못 든 글의 포스터가 빠지지 않게 · 리뷰 12-02)',
    [P.planQueue(items, { posts: { e: { ...led.posts.e, v: P.RULES_V - 1 } } }, { today }).some((n) => n.id === 'e'),
      P.buildIndex(items, { posts: { e: { ...led.posts.e, v: P.RULES_V - 1 } }, srcSeen: {}, commonFiles: {} }, { today }), /if \(\(e\.v \?\? 1\) < RULES_V\) delete/.test(robotSrc)],
    [true, { e: { f: F('e') } }, false]);
  eq('  받아 둔 포스터의 다시 보기가 실패했으면 하루 쉬고 · 세 번 실패하면 더 안 본다(받아 둔 포스터는 그대로)',
    ['2026-12-02', '2026-11-30'].map((at) => P.planQueue(items, { posts: { e: { ...led.posts.e, v: P.RULES_V - 1, recheckAt: at, recheckTries: 1 } } }, { today }).some((n) => n.id === 'e'))
      .concat(P.planQueue(items, { posts: { e: { ...led.posts.e, v: P.RULES_V - 1, recheckAt: '2026-11-20', recheckTries: 3 } } }, { today }).some((n) => n.id === 'e')),
    [false, true, false]);

  /* 앱이 받는 색인 */
  const led2 = { posts: {
    a: { at: today, school: 'x.ac.kr', file: F('a'), v: P.RULES_V },
    b: { at: today, school: 'x.ac.kr', file: F('b'), v: P.RULES_V },                    // 마감 지난 글
    c: { at: today, school: 'x.ac.kr', file: F('c'), v: P.RULES_V },                    // 숨긴 글
    d: { at: today, school: 'x.ac.kr', file: F('d'), whole: true, v: P.RULES_V },
    e: { at: today, school: 'x.ac.kr', file: 'https://evil.example/x.webp', v: P.RULES_V },   // 로봇 꼴이 아닌 값
    f: { at: today, school: 'x.ac.kr', file: F('f'), v: P.RULES_V },                    // 공통 그림으로 드러난 파일
    g: { at: today, school: 'x.ac.kr', none: '없음', v: P.RULES_V },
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
    /* 🔴 활동 파일을 못 읽거나 글이 없으면 아무것도 건드리지 않는다(빈 목록으로 이어 가면 색인이 비고 그림이 전부 지워진다) */
    const keepIdx = fs.readFileSync(path.join(dir, 'data/act-posters.json'), 'utf8');
    fs.writeFileSync(path.join(dir, 'data/activities.json'), '{"items": [');
    const codeBroken = run();
    fs.writeFileSync(path.join(dir, 'data/activities.json'), JSON.stringify({ items: [] }));
    const codeEmpty = run();
    eq('  🔴 활동 파일이 깨졌거나 비었으면 빨갛게 끝나고(경보) 색인·그림은 그대로다',
      [codeBroken, codeEmpty, fs.readFileSync(path.join(dir, 'data/act-posters.json'), 'utf8') === keepIdx, fs.readdirSync(path.join(dir, 'data/act-posters'))], [1, 1, true, [path.basename(F('a'))]]);
    fs.writeFileSync(path.join(dir, 'data/activities.json'), actRaw);
    /* 스위치 — 지금 규칙으로는 물어야 하는 주소(all · 잘못 적은 값이면 모든 주소)에서 robots.txt 를 묻지 않고 받았던 포스터(noRobots)는 그 실행에서 내린다 · 리포트에 스위치 상태 */
    const ledNow = JSON.parse(fs.readFileSync(path.join(dir, 'collector/act-posters.json'), 'utf8'));
    ledNow.posts.a = { ...ledNow.posts.a, noRobots: true };
    fs.writeFileSync(path.join(dir, 'collector/act-posters.json'), JSON.stringify(ledNow));
    const reportNow = () => fs.readFileSync(path.join(dir, 'collector/act-posters-report.md'), 'utf8');
    run();
    const keptSchool = [JSON.parse(fs.readFileSync(path.join(dir, 'data/act-posters.json'), 'utf8')).posters, /robots\.txt: 글 하나의 그 주소\(글 화면·같은 주소 그림\)는 묻지 않음/.test(reportNow()), JSON.parse(fs.readFileSync(path.join(dir, 'collector/act-posters.json'), 'utf8')).robotsMode];
    fs.writeFileSync(path.join(dir, 'collector/activity-config.json'), JSON.stringify({ posterRobots: 'ALL' }));
    run();
    eq('  스위치 — 기본(own-host)에선 묻지 않고 받은 포스터도 그대로(장부에 스위치를 적는다) · posterRobots 를 잘못 적은 값(ALL)이라도 「모두 묻기」로 보고 그 포스터를 그 실행에서 내린다 · 리포트에 스위치 상태',
      [keptSchool, JSON.parse(fs.readFileSync(path.join(dir, 'data/act-posters.json'), 'utf8')).posters, 'a' in JSON.parse(fs.readFileSync(path.join(dir, 'collector/act-posters.json'), 'utf8')).posts, /robots\.txt: 모든 주소에서 묻는다/.test(reportNow()), /묻지 않고 받았던 포스터 1건을 내리고 다시 봄/.test(reportNow())],
      [[{ a: { f: F('a') } }, true, 'own-host'], {}, false, true, true]);
    fs.writeFileSync(path.join(dir, 'collector/activity-config.json'), JSON.stringify({ posters: 'off' }));
    run();
    eq('  전체 끄기(activity-config posters: "off") — 색인을 비우고 그림을 전부 지운다',
      [JSON.parse(fs.readFileSync(path.join(dir, 'data/act-posters.json'), 'utf8')).posters, fs.readdirSync(path.join(dir, 'data/act-posters'))], [{}, []]);
    fs.rmSync(dir, { recursive: true, force: true });
  }
  /* 실제 실행 둘 — school-own 으로 돌리면 공공 글의 묻지 않고 받은 포스터만 내리고 학교 글(그 학교 게시판 사이트)은 그대로 · 설정 파일이 깨졌으면 아무것도 안 건드린다 */
  {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hdj-actposter-mode-'));
    fs.mkdirSync(path.join(dir, 'data/act-posters'), { recursive: true }); fs.mkdirSync(path.join(dir, 'collector'), { recursive: true });
    const S1 = { id: 's1', title: '학교 글', url: 'https://www.ga.ac.kr/bbs/1', school: '가나대학교', foundAt: '2026-12-01' };
    const P1 = { id: 'p1', title: '공공 글', url: 'https://youth.da.go.kr/v/1', school: '', foundAt: '2026-12-01' };
    fs.writeFileSync(path.join(dir, 'data/activities.json'), JSON.stringify({ items: [S1, P1] }));
    for (const k of ['1', '2']) fs.writeFileSync(path.join(dir, F(k)), 'x');   // 그림 이름은 로봇 꼴(16진수 해시)이어야 색인에 든다
    fs.writeFileSync(path.join(dir, 'collector/act-posters.json'), JSON.stringify({ posts: { s1: { at: '2026-12-01', school: 'www.ga.ac.kr', file: F('1'), v: P.RULES_V, noRobots: true }, p1: { at: '2026-12-01', school: 'youth.da.go.kr', file: F('2'), v: P.RULES_V, noRobots: true } }, srcSeen: {}, commonFiles: {}, robotsMode: 'own-host' }));
    fs.writeFileSync(path.join(dir, 'collector/activity-sources.json'), JSON.stringify({ sources: [{ school: '가나대학교', boardUrl: 'https://www.ga.ac.kr/bbs/list' }] }));
    fs.writeFileSync(path.join(dir, 'collector/activity-config.json'), JSON.stringify({ posterRobots: 'school-own' }));
    const run = () => { try { execFileSync(process.execPath, [fileURLToPath(new URL('../collector/act-posters.mjs', import.meta.url))], { env: { ...process.env, ACT_POSTER_ROOT: dir, ACT_POSTER_OFFLINE: '1' }, stdio: 'pipe' }); return 0; } catch (e) { return e.status || 1; } };
    const idxOf = () => JSON.parse(fs.readFileSync(path.join(dir, 'data/act-posters.json'), 'utf8')).posters;
    const c1 = run();
    eq('  🔴 school-own 으로 돌리면 공공 글의 묻지 않고 받은 포스터는 내리고(다시 본다) · 그 학교 게시판 사이트의 학교 글 포스터는 그대로 · 리포트에 학교만',
      [c1, idxOf(), fs.readdirSync(path.join(dir, 'data/act-posters')), /학교 게시판 글의 그 학교 사이트만 묻지 않음/.test(fs.readFileSync(path.join(dir, 'collector/act-posters-report.md'), 'utf8'))],
      [0, { s1: { f: F('1') } }, [path.basename(F('1'))], true]);
    const keep = fs.readFileSync(path.join(dir, 'data/act-posters.json'), 'utf8'); const keepLed = fs.readFileSync(path.join(dir, 'collector/act-posters.json'), 'utf8');
    fs.writeFileSync(path.join(dir, 'collector/activity-config.json'), '{"posterRobots": "all",');   // 깨진 설정
    const c2 = run();
    eq('  🔴 설정 파일이 있는데 깨졌으면 빨갛게 끝나고 색인·그림·장부를 그대로 둔다(빈 설정으로 이어 가면 스위치·빼 달라는 목록을 모르고 넓은 쪽으로 돈다)',
      [c2, fs.readFileSync(path.join(dir, 'data/act-posters.json'), 'utf8') === keep, fs.readFileSync(path.join(dir, 'collector/act-posters.json'), 'utf8') === keepLed, fs.readdirSync(path.join(dir, 'data/act-posters'))],
      [1, true, true, [path.basename(F('1'))]]);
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
  eq('  포스터 그림을 못 받으면 그 칸을 뺀다(빈 회색 칸을 두지 않는다) — 소식 띠의 그림 갈아 끼우기보다 먼저 본다',
    /const posterTile = img && img\.closest \? img\.closest\('\.act-poster-tile'\) : null;\s+if \(posterTile\) \{[\s\S]{0,260}posterTile\.remove\(\);[\s\S]{0,220}return;\s+\}\s+if \(img && img\.classList && img\.classList\.contains\('news-tile-img'\)\)/.test(app), true);
  eq('  칸 치수는 124×174(5:7) · 통째로 보일 그림(is-whole)은 자르지 않는다',
    [/\.act-poster-photo \{ width: 124px; height: 174px; \}/.test(css), /\.act-poster-photo\.is-whole \.news-tile-img \{ object-fit: contain;/.test(css)], [true, true]);

  console.log('\n■ 활동 포스터 사본 — 워크플로·배포·라이브 점검');
  const wf = text('.github/workflows/act-posters.yml');
  const robot = text('collector/act-posters.mjs');
  eq('워크플로가 제 파일 넷(그림 폴더·색인·장부·리포트)만 저장한다 — 활동 파일은 git add 하지 않는다',
    [[/git add data\/act-posters$/m, /git add data\/act-posters\.json$/m, /git add collector\/act-posters\.json$/m, /git add collector\/act-posters-report\.md$/m].map((re) => re.test(wf)), /git add[^\n]*activities\.json/.test(wf)], [[true, true, true, true], false]);
  eq('  단계 상한 > 로봇 예산(2.5분) · 작업 상한 > 단계 합 · 그림 도구는 판을 고정해 이 단계에서만 설치 · 저장은 관문이 초록일 때만',
    [Number((wf.match(/name: 포스터 받기\n\s+timeout-minutes: (\d+)/) || [])[1]) * 60000 > Number((wf.match(/ACT_POSTER_BUDGET_MS: '(\d+)'/) || [])[1]),
      Number((wf.match(/\n    timeout-minutes: (\d+)/) || [])[1]) > [...wf.matchAll(/\n        timeout-minutes: (\d+)/g)].reduce((a, m) => a + Number(m[1]), 0) + 2,   // 단계 상한 전부(경보 넷 포함) + 준비 2
      /npm i sharp@0\.35 /.test(wf), /id: save\n\s+if: always\(\) && steps\.audit\.outcome == 'success'/.test(wf)], [true, true, true, true]);
  eq('  기본 브랜치에서만 돈다 · 다시 얹기 충돌 때 rebase --abort(없으면 다음 push 가 「보낼 것 없음」으로 성공해 결과가 사라진다)',
    [/if: github\.ref_name == 'claude\/nice-heisenberg-WESq5'/.test(wf), /git pull --rebase --autostash origin "\$\{\{ github\.ref_name \}\}" \|\| git rebase --abort \|\| true/.test(wf)], [true, true]);
  eq('  경보 짝 — 여는 단계와 닫는 단계의 제목이 같다(받기 단계 · 데이터 관문)',
    ['🚨 활동 포스터 사본 — 받기 단계가 끝까지 못 갔어요', '🚨 활동 포스터 사본 — 데이터 관문 실패'].map((t) => wf.split(`title: ${t}`).length - 1), [2, 2]);
  eq('  배포 감시 목록(deploy-sync)에 이 로봇 이름이 있다(없으면 포스터가 최대 12시간 앱에 안 나간다)', [/^name: 활동 포스터 사본$/m.test(wf), text('.github/workflows/deploy-sync.yml').includes("'활동 포스터 사본'")], [true, true]);
  const live = text('.github/workflows/check-live.yml');
  eq('  라이브 점검이 색인과 그림 하나를 본다 — 이름은 엔진에서(ACT_POSTERS_FILE · 박아 두지 않는다)', [/out\.push\(M\.ACT_POSTERS_FILE\)/.test(live), /M\.ACT_POSTER_RE\.test\(first\.f\)/.test(live)], [true, true]);
  const attrs = text('.gitattributes');
  eq('  병합 설정(.gitattributes) — 리포트·색인·장부는 내 쪽을 남기고(다음 실행이 다시 맞춘다) 그림은 이진(없으면 로컬 수확과 예약 실행이 엇갈릴 때 배포 동기화가 충돌로 멈춘다)',
    [/^collector\/act-posters-report\.md\s+merge=ours$/m, /^data\/act-posters\.json\s+merge=ours$/m, /^collector\/act-posters\.json\s+merge=ours$/m, /^data\/act-posters\/\*\*\s+-diff$/m].map((re) => re.test(attrs)), [true, true, true, true]);
  const audit = text('verify/audit-data.js');
  eq('  데이터 감사 — 포스터 절은 제 try 안에서 돈다 · 파일이 없는 포스터는 경고(warns)다(오류면 그 사이 로봇 저장이 전부 막힌다)',
    [/\ntry \{\n  \/\* 활동 포스터 사본/.test(audit), /if \(miss\) warns\.push\(`act-posters/.test(audit), /warnings\.push/.test(audit)], [true, true, false]);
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
