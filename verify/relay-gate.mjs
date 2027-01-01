/* ■ 막힌 게시판 중계 (2027-01-01 개발자 결정 — GitHub 서버에서만 연결이 안 되는 게시판을 Cloudflare 중계로 받는다)
   서버 server/relay/worker.js · 목록 server/relay/hosts.json · 로봇 쪽 연결부 collector/relay.mjs · 배포 .github/workflows/relay-deploy.yml
   🔴 지키는 것: 아무 주소나 받아 주는 서버(열린 프록시)가 되지 않는다 · 열쇠가 학교로 새지 않는다 · 중계의 답을 학교의 답으로 적지 않는다.
   test-collector 가 부르고(relayGate(eq)), 따로도 돈다: node verify/relay-gate.mjs (인터넷 없음 — 가짜 fetch 로 잰다) */
import fs from 'node:fs';

export async function relayGate(eq) {
  const root = new URL('../', import.meta.url);
  const text = (rel) => fs.readFileSync(new URL(rel, root), 'utf8');
  const cfg = JSON.parse(text('server/relay/hosts.json'));
  const W = await import('../server/relay/worker.js').catch((e) => ({ loadError: e.message }));
  const R = await import('../collector/relay.mjs').catch((e) => ({ loadError: e.message }));
  eq('서버와 로봇 쪽 연결부를 불러온다', [W.loadError || 'ok', R.loadError || 'ok'], ['ok', 'ok']);
  if (W.loadError || R.loadError) return;
  const listed = cfg.hosts[0].host;
  const KEY = 'gate-key-not-real';

  /* ── 목록 ── */
  const boardHosts = new Set([...JSON.parse(text('collector/schools.json')).schools, ...JSON.parse(text('collector/external-sources.json')).sources]
    .map((s) => { try { return new URL(s.boardUrl).hostname; } catch { return ''; } }));
  eq('목록의 사이트는 전부 우리가 수집하는 게시판의 사이트다(아무 사이트나 넣으면 남의 주소를 받아 주는 서버가 된다) · 까닭(why)이 적혀 있다',
    cfg.hosts.filter((h) => !boardHosts.has(h.host) || !h.why).map((h) => h.host), []);
  eq('🔴 봇 확인 화면을 켠 사이트(한양대 전체공지)는 목록에 없다 — 중계는 봇 확인을 넘는 데 쓰지 않는다',
    cfg.hosts.some((h) => /(^|\.)hanyang\.ac\.kr$/.test(h.host)), false);
  eq('중계 주소는 https · 로봇이 읽는 목록과 서버가 읽는 목록이 같은 파일이다',
    [/^https:\/\/[a-z0-9.-]+\/$/.test(cfg.url), R.relayHosts(), /import cfg from '\.\/hosts\.json'/.test(text('server/relay/worker.js'))], [true, cfg.hosts.map((h) => h.host), true]);

  /* ── 서버: 받아 줄 주소 ── */
  eq('받아 주는 주소 — 목록의 사이트 · https 만. 비슷한 이름·아이디 끼우기·포트·http·목록 밖은 전부 거절',
    [`https://${listed}/a?b=1`, `https://${listed}.evil.com/`, `https://${listed}@evil.com/`, `https://evil.com/${listed}`, `https://${listed}:8443/`, `http://${listed}/`, 'https://example.com/', 'file:///etc/passwd', '', null]
      .map((u) => !!W.allowed(u)), [true, false, false, false, false, false, false, false, false, false]);

  /* ── 서버: 요청 한 건 (학교 쪽은 가짜 fetch) ── */
  const realFetch = globalThis.fetch;
  const ask = async ({ key, u, method = 'GET', env = { RELAY_KEY: KEY }, upstream, extra = {} }) => {
    const sent = [];
    globalThis.fetch = async (url, init) => { sent.push({ url: String(url), headers: { ...(init && init.headers) }, redirect: init && init.redirect }); return upstream(String(url), sent.length); };
    try {
      const headers = { 'user-agent': 'UA', from: 'a@b.c', cookie: 'sid=1', ...extra };
      if (key !== undefined) headers['x-relay-key'] = key;
      const res = await W.default.fetch(new Request(`https://relay.test/?u=${encodeURIComponent(u)}`, { method, headers }), env);
      return { status: res.status, relay: res.headers.get('x-relay'), body: await res.text(), sent };
    } finally { globalThis.fetch = realFetch; }
  };
  const page = () => new Response('<html>목록</html>', { status: 200, headers: { 'content-type': 'text/html; charset=UTF-8', 'set-cookie': 'x=1' } });
  const good = `https://${listed}/board.do`;

  let r = await ask({ key: KEY, u: good, upstream: page });
  eq('열쇠가 맞고 목록의 주소면 학교의 답을 그대로 돌려준다(학교의 답이라는 표식 x-relay: upstream)',
    [r.status, r.relay, r.body, r.sent.map((s) => s.url)], [200, 'upstream', '<html>목록</html>', [good]]);
  eq('🔴 학교로는 로봇의 머리말(UA·연락처)만 넘긴다 — 열쇠·쿠키는 넘기지 않는다 · 넘겨 보내기는 서버가 손으로 따라간다(manual)',
    [Object.keys(r.sent[0].headers).sort(), r.sent[0].redirect], [['from', 'user-agent'], 'manual']);
  const denied = [];
  for (const c of [{ u: good }, { key: '', u: good }, { key: 'wrong', u: good }, { key: '', u: good, env: {} }, { key: 'undefined', u: good, env: {} }]) {
    r = await ask({ ...c, upstream: page }); denied.push([r.status, r.relay, r.sent.length]);
  }
  eq('🔴 열쇠가 없거나 틀리면 401 — 학교를 두드리지도 않는다 · 서버에 열쇠가 안 들어 있는 날(빈 열쇠끼리)도 통과가 아니다',
    denied, Array(5).fill([401, 'error', 0]));
  r = await ask({ key: KEY, u: 'https://example.com/', upstream: page });
  eq('🔴 열쇠가 맞아도 목록 밖 주소는 403 — 두드리지 않는다', [r.status, r.relay, r.sent.length], [403, 'error', 0]);
  r = await ask({ key: KEY, u: good, method: 'POST', upstream: page });
  eq('읽기(GET)만 받는다', [r.status, r.sent.length], [405, 0]);
  r = await ask({ key: KEY, u: good, upstream: (url, n) => (n === 1 ? new Response(null, { status: 302, headers: { location: 'https://evil.example/steal' } }) : page()) });
  eq('🔴 목록 밖으로 넘겨 보내면 따라가지 않는다(403)', [r.status, r.relay, r.sent.length], [403, 'error', 1]);
  r = await ask({ key: KEY, u: good, upstream: (url, n) => (n === 1 ? new Response(null, { status: 301, headers: { location: '/board2.do' } }) : page()) });
  eq('같은 사이트 안에서 넘겨 보내면 따라간다', [r.status, r.sent.map((s) => s.url)], [200, [good, `https://${listed}/board2.do`]]);
  r = await ask({ key: KEY, u: good, upstream: () => { const e = new Error('t'); e.name = 'TimeoutError'; throw e; } });
  eq('여기서도 못 닿으면 504 + 중계의 답이라는 표식(학교의 답으로 읽히지 않게)', [r.status, r.relay, r.body], [504, 'error', 'upstream: TimeoutError']);
  r = await ask({ key: KEY, u: good, upstream: () => new Response('없음', { status: 404 }) });
  eq('학교가 404 를 주면 404 그대로(학교의 답)', [r.status, r.relay], [404, 'upstream']);

  /* ── 로봇 쪽 연결부 ── */
  const env = { RELAY_KEY: KEY };
  eq('중계로 돌리는 것은 열쇠가 있고 · 목록의 사이트이고 · https 읽기일 때만 — 그 밖은 예전대로 직접(null)',
    [R.viaRelay(good, {}, env), R.viaRelay(good, {}, {}), R.viaRelay('https://www.khu.ac.kr/x', {}, env), R.viaRelay(good, { method: 'POST', body: 'a=1' }, env), R.viaRelay(`http://${listed}/x`, {}, env), R.viaRelay('주소아님', {}, env)],
    [`${cfg.url}?u=${encodeURIComponent(good)}`, null, null, null, null, null]);
  const calls = [];
  const fake = (res) => async (url, init) => { calls.push({ url: String(url), key: (init.headers || {})['X-Relay-Key'] || null }); return res(); };
  const direct = await R.relayFetch('https://www.khu.ac.kr/x', { headers: { From: 'a@b.c' } }, env, fake(() => new Response('ok')));
  eq('🔴 목록 밖 사이트에는 직접 간다 — 열쇠를 실어 보내지 않는다', [await direct.text(), calls.pop()], ['ok', { url: 'https://www.khu.ac.kr/x', key: null }]);
  const via = await R.relayFetch(good, { headers: { From: 'a@b.c' } }, env, fake(() => new Response('목록', { headers: { 'x-relay': 'upstream' } })));
  eq('목록의 사이트는 중계 주소로 · 열쇠를 실어 간다', [await via.text(), calls.pop()], ['목록', { url: `${cfg.url}?u=${encodeURIComponent(good)}`, key: KEY }]);
  const thrown = await R.relayFetch(good, {}, env, fake(() => new Response('key', { status: 401, headers: { 'x-relay': 'error' } }))).then(() => '안 던짐', (e) => e.message);
  const bare = await R.relayFetch(good, {}, env, fake(() => new Response('<html>Cloudflare 오류 화면</html>', { status: 200 }))).then(() => '안 던짐', (e) => e.message.slice(0, 18));
  eq('🔴 중계가 스스로 한 답(열쇠 틀림 등)·표식 없는 답은 학교의 답으로 돌려주지 않고 오류로 던진다(리포트에 「중계 서버 오류」로 남는다)',
    [thrown, bare], ['중계 서버 오류 (HTTP 401 · key)', '중계 서버 오류 (HTTP 200']);

  /* ── 배선 ── */
  const fb = text('collector/fetch-board.mjs'); const co = text('collector/collect.mjs');
  eq('게시판 받기(fetchBoard)와 상세 글 받기(fetchDetail)가 연결부를 거친다 — 맨 fetch 로 되돌아가면 막힌 사이트가 다시 0건',
    [/return await relayFetch\(url, init\)/.test(fb), /return await fetch\(url, init\)/.test(fb), /const res = await relayFetch\(item\.url,/.test(co)], [true, false, true]);
  const stepOf = (yml, run) => { const i = yml.indexOf(run); return i < 0 ? '' : yml.slice(yml.lastIndexOf('\n      - ', i), i + run.length); };
  eq('수집·소식 워크플로가 로봇 단계에 열쇠를 넘긴다(안 넘기면 로봇은 조용히 직접 받다가 시간 초과)',
    [stepOf(text('.github/workflows/collect-scholarships.yml'), 'run: node collector/collect.mjs'), stepOf(text('.github/workflows/collect-news.yml'), 'run: node collector/collect-news.mjs')]
      .map((s) => /RELAY_KEY: \$\{\{ secrets\.RELAY_KEY \}\}/.test(s)), [true, true]);
  const dep = text('.github/workflows/relay-deploy.yml');
  eq('배포 워크플로 — 기본 브랜치에서만 · 시한 · 열쇠를 로그에 찍지 않는다(표준 입력으로만) · 올린 뒤 실제로 받아 본다 · 경보는 여는 제목과 닫는 제목이 같다',
    [/branches: \[claude\/nice-heisenberg-WESq5\]/.test(dep), /timeout-minutes: \d+/.test(dep), /echo[^\n]*\$\{?RELAY_KEY/.test(dep), /printf '%s' "\$RELAY_KEY" \| npx wrangler secret put RELAY_KEY/.test(dep),
      /node collector\/relay\.mjs --check/.test(dep), new Set([...dep.matchAll(/title: "(🚨 막힌 게시판 중계[^"]*)"/g)].map((m) => m[1])).size, (dep.match(/title: "🚨 막힌 게시판 중계/g) || []).length],
    [true, true, false, true, true, 1, 2]);
  eq('열쇠가 저장소 파일에 적혀 있지 않다(wrangler.toml 에 [vars] RELAY_KEY 금지)', /RELAY_KEY\s*=/.test(text('server/relay/wrangler.toml')), false);
}

if (process.argv[1] && import.meta.url === new URL(`file://${process.argv[1]}`).href) {
  let fail = 0;
  const eq = (label, got, want) => { const ok = JSON.stringify(got) === JSON.stringify(want); if (!ok) fail += 1; console.log(`  ${ok ? '✓' : '✕'} ${label}${ok ? '' : `\n      받은 값: ${JSON.stringify(got)}\n      기대 값: ${JSON.stringify(want)}`}`); };
  await relayGate(eq);
  console.log(fail ? `\n✕ 실패 ${fail}건` : '\n✓ 막힌 게시판 중계 관문 통과');
  process.exit(fail ? 1 : 0);
}
