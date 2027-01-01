/* 「로봇·도구 점검 관문」 — servers 묶음: 서버(푸시·접수·로그인)가 제 일을 하고, 멈추면 사람이 아는가 (2026-10-04)
   찾은 것:
     ① 접수 대행 워커가 `createRequire(node:module)` 로 엔진을 불러 Workers 에 올리는 순간 넘어진다(꺼져 있어 아직 영향 없음).
     ② server/README.md 가 폐기된 mail-worker 기준이었다 · apply/wrangler.toml 이 '증빙은 KV 로'라고 틀리게 적었다.
     ③④ 푸시 서버 /health 로는 '예약 회차가 돌았는지' 알 수 없었고(결과를 버렸다) · 한 번 포기하면 lastError 를 지우는 길이 없었다.
     ⑥ 주소만 바뀐 같은 공고로 학교를 깨웠다(10-04 08:10 회차: 깨운 9개교 전부) — 폰은 학교+제목 열쇠로 안 알려 빈 알림 · 장부를 넣은 순서로 잘랐다.
     ⑦ 마감 사유로 같은 날 두 번 깨웠다(20:10 은 빈 알림) · 여러 학교만 받는 공고(schoolsAny)로 전원을 깨웠다.
     ⑧ 게시판을 같이 쓰는 분교(한양 ERICA·건국 글로컬·홍익 세종) 학생은 제 학교 새 글로 안 깨워졌다.
     ⑨ 로그인 서버(Supabase)를 보는 로봇이 없었다.
     ⑩ 공용 파일 하나가 안 실리면 서비스워커가 `NOTIFY_RULES` 에서 던져 푸시를 받고도 알림 0건이었다.
   리뷰(2026-10-05)에서 더한 것:
     ③④ 매일 확인이 lastRun 하나만 봐서 08:10 발송 회차의 '한 대도 안 받음'이 20:10 '없음' 회차에 가려졌다 → lastSentRun.
     ⑥(c) 위 ⑥ 수리로 plan 걸음(새로 뜬 실행 환경의 첫 부르기)이 Node 실측 약 9ms 로 10ms 한도에 닿았다 → 글자 일은 notices 걸음으로 ·
          싼 열쇠(titleSeenKeyFast)가 사본·폰과 같은 답인지 \s 의 모든 글자로 잰다 · 계산 시간 자체는 흔들려 관문으로 두지 않고 꼴만 잠근다.
     ⑥(d) 장부를 줄 단위로(state:seenLines) — 옛 열쇠(state:seen)는 고치지 않는다(옛 코드로 되돌려도 넘어지지 않게).
     ⑥(e) 수집일 규칙의 '이틀'이 폰과 대조되지 않았다(하루·이틀 반으로 바꿔도 초록) → 경계 표본을 양쪽에 돌린다.
     ⑥(f)(g) 배포 직후 첫 회차(옛 장부) · 회차 한가운데 배포(옛 꼴 요약).
   점검(2026-10-11 · SIT-1)에서 더한 것:
     ⑤ 발송(send) 걸음 포기가 다음 '알릴 거리 없음' 회차로 회복돼 lastError 가 지워졌다(발송이 끊겨도 06:17 확인·관리자 카드가 초록)
        → 포기한 걸음을 지나간 회차만 회복(worker.js errorRecovered 한 곳 · 발송 걸음은 lastSentRun) · 매일 확인 도구도 그 함수를 불러
          pastError 를 다시 본다(push-health.yml 이 server/push 를 받고 · server/push/package.json type module).
   리뷰(2026-10-11)에서 더한 것:
     ③④⑤ 구독자 없는 학교에만 새 글이 있는 회차가 {sent:0} 으로 lastSentRun 을 덮어 08:10 의 '한 대도 안 받음'과 발송 포기 기록을 지웠다
        → 구독에 한 건 이상 보낸 회차(sent > 0)만 lastSentRun · 발송 회복 증거로.
     ⑤ 포기 기록 칸이 하나라 회복 전 발송 포기를 reg·plan 포기가 덮으면 '끝까지 돈 회차'로 같이 회복됐다 → unsent 표식을 이어 적는다.
   알림 재발 수리(2026-10-12 — "앱을 켜야만 알림이 온다"가 되풀이됨)에서 더한 것:
     ⑪ 저장소에서 고친 서버 코드가 **운영에 안 올라가도 아무도 몰랐다** — Cloudflare 의 GitHub 연결 빌드가 성공하고도 운영은 옛 판이었고(10-12 실측),
        매일 확인은 /health 칸만 봐서 42회 연속 초록. → 판 도장(tools/push-build-stamp.mjs · 묶음 파일 내용의 해시)을 배포 워크플로
        (push-deploy.yml)가 BUILD 변수로 올리고 서버가 /health build 로 내보이며, 매일 확인·배포 확인이 저장소 도장과 대조한다(outdated).
   🔴 표본(고정 예시)만 잰다 — data/·collector/ 장부는 읽지 않는다. 코드 파일(server/·sw.js·엔진)은 코드라 읽는다.
   🔴 Date.now·fetch 는 바꿔 끼운 뒤 finally 로 되돌린다.
   🔴 **문서 글자**(server/README.md · apply/wrangler.toml 주석 · 설계 문서 data-flow.md)를 재는 줄은 로봇 워크플로에서 어긋나도
      경고만 한다(2026-10-05 리뷰 — test-collector 는 수집 로봇의 데이터 관문이라 빨간불이면 그 실행의 자동 등록분이 되돌려진다 ·
      CLAUDE.md 문서 관문·alerts 묶음과 같은 잣대 softEq). 로컬과 화면 검사(verify-ui.yml · DOC_GATES=1)에서는 그대로 실패한다.
      코드(가져오기·판정 함수·워크플로 구조)는 어디서나 실패한다. */
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import os from 'node:os';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { stepsOf } from './ci.mjs';
import { actionBeforeCheckout, codeOf, softEq } from './alerts.mjs';
import { verdict as pushVerdict, slotTime } from '../../tools/push-health-verdict.mjs';
import { stamp as buildStamp, bundleFiles } from '../../tools/push-build-stamp.mjs';
import { readSupabaseConfig, verdict as sbVerdict, probe as sbProbe, run as sbRun, readErrorReport as sbErrOn, tableVerdict as sbTable } from '../../tools/supabase-health.mjs';

const require = createRequire(import.meta.url);

/* ── ① Workers 에서 못 싣는 모듈 찾기 (순수 함수 · readFile 을 받아 표본과 실제 코드를 같은 함수로 잰다) ── */
const IMPORT_RE = /(?:^|[\s;])import\s+(?:[^'"]*?\s+from\s+)?['"]([^'"]+)['"]|(?:^|[^\w.])require\(\s*['"]([^'"]+)['"]\s*\)|import\(\s*['"]([^'"]+)['"]\s*\)/g;
/** 주석을 걷는다 — 주석 속 낱말(머리말의 'createRequire 금지' 같은)로 잡히지 않게 */
export const stripComments = (src) => String(src).replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:\\'"])\/\/.*$/gm, '$1');
/** entry(경로)에서 상대 경로 import·require·import() 를 따라가며 문제를 모은다 → [ '파일: 문제' … ]
    readFile(경로) 는 글자 또는 null(없는 파일). JSON 등 스크립트가 아닌 파일은 따라가지 않는다. */
export function workerImportProblems(readFile, entry) {
  const bad = [];
  const seen = new Set();
  const walk = (file) => {
    if (seen.has(file)) return;
    seen.add(file);
    if (!/\.(?:m?js|cjs)$/.test(file)) return;          // JSON 등은 스크립트가 아니다 — 읽지 않는다(data/ 를 재지 않는다)
    const raw = readFile(file);
    if (raw == null) { bad.push(`${file}: 없는 파일`); return; }
    const src = stripComments(raw);
    if (/\bcreateRequire\b/.test(src)) bad.push(`${file}: createRequire`);
    for (const m of src.matchAll(IMPORT_RE)) {
      const spec = m[1] || m[2] || m[3];
      if (/^node:/.test(spec)) { bad.push(`${file}: ${spec}`); continue; }
      if (!spec.startsWith('.')) continue;
      walk(path.posix.normalize(path.posix.join(path.posix.dirname(file), spec)));
    }
  };
  walk(path.posix.normalize(entry));
  return bad;
}

/* 워커 모듈을 매번 새로 싣는다(되돌려 본 판이 섞이지 않게) — 파일 주소 대신 글자로 실어 경고 없이 */
async function loadPushWorker(root) {
  /* 글자로 실으면 상대 경로(import '../shared/guard.mjs' · 2026-10-12)를 풀 기준이 없다 — 파일 주소로 바꿔 둔다 */
  const base = new URL('server/push/', root);
  const src = fs.readFileSync(new URL('server/push/worker.js', root), 'utf8')
    .replace(/(from\s+['"])(\.\.?\/[^'"]+)(['"])/g, (m, a, spec, b) => a + new URL(spec, base).href + b);
  return import(`data:text/javascript;charset=utf-8,${encodeURIComponent(`${src}\n//# ${Date.now()}-${Math.random()}`)}`);
}

/* 가짜 KV (Workers KV 의 get·put·delete·list 만) */
function fakeKV() {
  const m = new Map();
  return {
    _m: m,
    get: async (k) => (m.has(k) ? m.get(k) : null),
    put: async (k, v) => { m.set(k, String(v)); },
    delete: async (k) => { m.delete(k); },
    list: async ({ prefix = '', limit } = {}) => {
      const keys = [...m.keys()].filter((k) => k.startsWith(prefix)).sort().slice(0, limit || 1000).map((name) => ({ name }));
      return { keys, list_complete: true, cursor: null };
    },
  };
}
const KST = (s) => Date.parse(`${s}+09:00`);

export default async function gate(eq, ctx) {
  const root = ctx.root;
  const rootDir = fileURLToPath(root);
  const read = (rel) => fs.readFileSync(new URL(rel, root), 'utf8').replace(/\r/g, '');
  const readOpt = (rel) => { try { return read(rel); } catch (e) { return ''; } };
  const realNow = Date.now;
  const realFetch = globalThis.fetch;
  const at = (ms) => { Date.now = () => ms; };
  /* 문서 글자 관문의 엄격함 — test-collector 문서 관문(DOC_GATES)·alerts 묶음과 같은 잣대(로컬이거나 DOC_GATES=1 이면 엄격) */
  const DOC_GATES = ctx.docGates ?? (!process.env.GITHUB_ACTIONS || process.env.DOC_GATES === '1');
  const eqDoc = softEq(eq, DOC_GATES);
  if (!DOC_GATES) console.log('  (로봇 워크플로 — 문서 글자 관문(②·⑨ 설계 문서)은 어긋나도 경고만 · verify-ui.yml 과 로컬에서는 실패)');

  try {
    /* ── ① 서버 워커가 Workers 에서 못 싣는 모듈을 부르지 않는다 ── */
    const sample = (guard) => (f) => ({
      'w/worker.js': "import { v } from './guard.mjs';",
      'w/guard.mjs': guard,
      'engine.js': "if (typeof module !== 'undefined') module.exports = {};",
    })[f] ?? null;
    eq('① 표본 — createRequire 꼴은 문제 둘(createRequire · node:module) · 기본 가져오기 꼴은 없음 · 없는 상대 경로는 잡는다',
      [workerImportProblems(sample("import { createRequire as _cr } from 'node:module';\nconst ME = _cr(import.meta.url)('../engine.js');"), 'w/worker.js'),
        workerImportProblems(sample("/* createRequire 금지 — node:module 없음 */\nimport ME from '../engine.js';"), 'w/worker.js'),
        workerImportProblems(sample("import X from './nope.js';"), 'w/worker.js')],
      [['w/guard.mjs: createRequire', 'w/guard.mjs: node:module'], [], ['w/nope.js: 없는 파일']]);
    const readRepo = (f) => { try { return fs.readFileSync(path.join(rootDir, f), 'utf8'); } catch (e) { return null; } };
    const workers = fs.readdirSync(path.join(rootDir, 'server')).filter((d) => fs.existsSync(path.join(rootDir, 'server', d, 'wrangler.toml'))).sort();
    const mains = workers.map((d) => [d, (/^main\s*=\s*"([^"]+)"/m.exec(readRepo(`server/${d}/wrangler.toml`)) || [])[1]]);
    eq('  서버 워커 여섯(apply·chat·essay·push·relay·social — social 은 2026-11-28 커뮤니티 · relay 는 2027-01-01 막힌 게시판 중계)의 진입점을 wrangler.toml 에서 읽는다(헛도는 검사가 아니다)', mains, [['apply', 'worker.js'], ['chat', 'worker.js'], ['essay', 'worker.js'], ['push', 'worker.js'], ['relay', 'worker.js'], ['social', 'worker.js']]);
    eq('  실제 서버 코드 — 진입점부터 따라간 모든 파일에 node: 모듈·createRequire·없는 경로가 없다(접수 대행은 엔진을 기본 가져오기로)',
      mains.map(([d, m]) => [d, workerImportProblems(readRepo, `server/${d}/${m}`)]), mains.map(([d]) => [d, []]));
    eq('  접수 대행 판정 파일이 엔진(match-engine.js)을 실제로 따라간다(불러 쓰기 · 사본 아님)',
      /^import ME from '\.\.\/\.\.\/match-engine\.js';$/m.test(stripComments(readRepo('server/apply/apply-guard.mjs') || '')), true);

    /* ── ② 서버 폴더 안내가 지금 모습이다 ── */
    const sreadme = readOpt('server/README.md');
    eqDoc('② server/README.md 에 워커 폴더가 모두 나오고 · 폐기된 HANDAEJANG_CONFIG 안내가 없다 · mail-worker 는 쓰지 않음으로',
      [workers.filter((d) => !sreadme.includes(`\`${d}/\``)), /HANDAEJANG_CONFIG/.test(sreadme), /mail-worker\.js[^\n]*쓰지 않음/.test(sreadme)],
      [[], false, true]);
    const cfgNamed = [...sreadme.matchAll(/`([a-z]+-config\.js)`/g)].map((m) => m[1]);
    eqDoc('  안내가 적은 앱 쪽 설정 파일이 실제로 있다(apply 처럼 없는 스위치를 있다고 적지 않는다) · 사본 대조 관문을 실제로 대조하는 번호로만(옛 「⑥⑦⑧」 없음 · ⑧ 에 TITLE_CAMPUS)',
      [cfgNamed.length >= 3, cfgNamed.filter((f) => !fs.existsSync(path.join(rootDir, f))), /⑥⑦⑧/.test(sreadme), /⑧[^\n]*TITLE_CAMPUS/.test(sreadme)],
      [true, [], false, true]);
    eqDoc('  server/apply/wrangler.toml — 발송 증빙이 Supabase apply_sends 에 남는다고 적는다(\'KV 를 붙인다\' 옛 안내 없음)',
      [/apply_sends/.test(readOpt('server/apply/wrangler.toml')), /KV 를 붙인다/.test(readOpt('server/apply/wrangler.toml'))], [true, false]);

    /* ── 푸시 워커 (③~⑧) ── */
    const W = await loadPushWorker(root);
    const worker = W.default;

    /* ③ 예약 회차가 돌았는지 /health 가 보인다 */
    const env3 = { SUBS: fakeKV(), VAPID_JWK: 'x', VAPID_PUBLIC: 'y' };
    globalThis.fetch = async (u) => {
      u = String(u);
      if (u.endsWith('data/registered.json')) return new Response(JSON.stringify({ items: [{ id: 'a', eligibility: { schoolOnly: 'A대학교' }, deadline: '2026-12-01' }] }));
      if (u.endsWith('data/notices.json')) return new Response(JSON.stringify({ items: [] }));
      return new Response('', { status: 201 });
    };
    const health = async (env) => (await worker.fetch(new Request('https://w/health'), env)).json();
    const runSlot = async (env, startMs) => {
      let t = startMs;
      for (let i = 0; i < 10; i += 1) { at(t); const r = await W.tick(env); t += 120000; if (r && r.idle) break; }
    };
    await env3.SUBS.put('state:lastError', JSON.stringify({ at: KST('2026-10-03T20:20:00'), step: 'reg', note: '표본' }));
    const h0 = await health(env3);
    eq('⑤ 포기 기록이 회차 전 것이면 회복 전까지는 lastError 로 보인다', [!!h0.lastError, h0.pastError || null], [true, null]);
    await runSlot(env3, KST('2026-10-04T08:10:30'));
    const h1 = await health(env3);
    eq('③ 예약 회차를 끝까지 돌리면 /health 에 마지막으로 시작한 회차(lastSlot)와 결과(lastRun)가 보인다',
      [h1.lastSlot, h1.lastRun && h1.lastRun.outcome, h1.lastRun && h1.lastRun.slot, h1.step], ['2026-10-04#08:10', 'nothing', '2026-10-04#08:10', 'idle']);
    eq('⑤ 그 뒤 회차가 끝까지 돌면 lastError 는 비고 같은 기록이 pastError 로 내려간다(KV 에서 지우지는 않는다)',
      [h1.lastError, h1.pastError && h1.pastError.at, env3.SUBS._m.has('state:lastError')], [null, KST('2026-10-03T20:20:00'), true]);
    await env3.SUBS.put('state:lastError', JSON.stringify({ at: Date.now() + 3600e3, step: 'plan', note: '표본' }));
    const h2 = await health(env3);
    eq('  마지막 회차보다 뒤의 포기 기록은 계속 lastError 로 보인다', [!!h2.lastError, h2.pastError || null], [true, null]);

    /* ③ 발송 회차도 끝까지 돌면 결과가 남는다 (2026-10-04 리뷰 — 위 표본은 '알릴 거리 없음' 회차뿐이라
       send 단계 끝의 finishRun 'sent' 를 옛 clearRun 으로 되돌려도 초록이었다) */
    {
      const pair = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
      const jwk = await crypto.subtle.exportKey('jwk', pair.privateKey);
      const pub = Buffer.from(await crypto.subtle.exportKey('raw', pair.publicKey)).toString('base64url');
      const env4 = { SUBS: fakeKV(), VAPID_JWK: JSON.stringify(jwk), VAPID_PUBLIC: pub };
      await env4.SUBS.put('state:seen', JSON.stringify(['n:https://seed/0']));   // 첫 실행이 아니게(첫 실행은 새 글로 안 깨운다)
      await env4.SUBS.put('state:planAt', String(KST('2026-10-03T20:10:00')));   // 지난 판정 시각도 있게(없으면 옛 장부 회차라 새 글로 안 깨운다)
      const ep = 'https://fcm.googleapis.com/fcm/send/sample';
      await env4.SUBS.put(W.subKey(ep), JSON.stringify({ endpoint: ep, school: 'A대학교', campus: '' }));
      let feed = [{ url: 'https://n/1', school: 'A대학교', title: '새 장학 안내' }];
      let pushStatus = 201;
      let regDown = false;                                                       // 정식 등록 데이터를 못 받음(reg 걸음 넘어짐 흉내)
      const pushes = [];
      globalThis.fetch = async (u) => {
        u = String(u);
        if (u.endsWith('data/registered.json')) return regDown ? new Response('', { status: 503 }) : new Response(JSON.stringify({ items: [] }));
        if (u.endsWith('data/notices.json')) return new Response(JSON.stringify({ items: feed }));
        if (u.endsWith('data/card-read.json')) return new Response('', { status: 404 });   // 유료 카드 읽기 결과 파일(2026-11-15) — 데이터 주소다(없으면 예전 마감 그대로)
        pushes.push(u);                                                          // 데이터 주소가 아니면 푸시 서비스
        return new Response('', { status: pushStatus });
      };
      const pick = (r) => r && { outcome: r.outcome, sent: r.sent, woke: r.woke, dropped: r.dropped, slot: r.slot };
      await runSlot(env4, KST('2026-10-04T08:10:30'));
      const s1 = await health(env4);
      eq('③ 발송 회차(새 글 1 · 그 학교 구독 1)를 끝까지 돌리면 /health.lastRun 이 그 회차다 — 깨우기 1건 · 받아 줌 1건',
        [pick(s1.lastRun), pushes, s1.step], [{ outcome: 'sent', sent: 1, woke: 1, dropped: 0, slot: '2026-10-04#08:10' }, [ep], 'idle']);
      feed = [...feed, { url: 'https://n/2', school: 'A대학교', title: '또 새 장학' }];
      pushStatus = 410;
      await runSlot(env4, KST('2026-10-04T20:10:30'));
      const s2 = await health(env4);
      eq('  그 폰이 없어진 다음 회차(푸시 서비스 410) — lastRun {sent:1 · woke:0 · dropped:1} · 구독 기록은 지운다',
        [pick(s2.lastRun), s2.subs], [{ outcome: 'sent', sent: 1, woke: 0, dropped: 1, slot: '2026-10-04#20:10' }, 0]);
      const v2 = pushVerdict({ curlOk: true, code: 200, json: s2, now: KST('2026-10-05T06:17:00') });
      eq('④ 그 /health 로 다음 날 06:17 매일 확인 — 없어진 구독만 있던 회차는 경보가 아니다(ok · 등록 0대 경고만)',
        [v2.verdict, v2.warnings.length], ['ok', 1]);
      /* 발송 회차 뒤에 '알릴 거리 없음' 회차가 와도 발송 결과가 남는다 (2026-10-05 리뷰 — 06:17 확인이 보던 lastRun 은 대개 전날 20:10
         회차라, 그 회차가 '없음'이면 08:10 회차의 '보냈는데 한 대도 안 받음'이 덮여 그날 놓쳤다) */
      await env4.SUBS.put(W.subKey(ep), JSON.stringify({ endpoint: ep, school: 'A대학교', campus: '' }));
      feed = [...feed, { url: 'https://n/3', school: 'A대학교', title: '세 번째 장학' }];
      pushStatus = 400;                                                          // 받아 주지도 · 없어진 구독이라 하지도 않음
      await runSlot(env4, KST('2026-10-05T08:10:30'));
      await runSlot(env4, KST('2026-10-05T20:10:30'));                          // 새 글 없음 → '알릴 거리 없음'
      const s3 = await health(env4);
      eq('③ 발송 회차(받아 준 수 0) 다음 회차가 \'알릴 거리 없음\'이어도 /health.lastSentRun 에 발송 회차가 남는다(lastRun 은 없음 회차)',
        [s3.lastRun && s3.lastRun.outcome, pick(s3.lastSentRun)], ['nothing', { outcome: 'sent', sent: 1, woke: 0, dropped: 0, slot: '2026-10-05#08:10' }]);
      eq('④ 그 /health 로 다음 날 06:17 매일 확인 — 깨우기를 보낸 마지막 회차로 보아 error(가려지지 않는다)',
        pushVerdict({ curlOk: true, code: 200, json: s3, now: KST('2026-10-06T06:17:00') }).verdict, 'error');
      /* 구독자 없는 학교에만 새 글이 있는 회차도 발송 기록을 덮지 않는다 (2026-10-11 리뷰) — plan 은 그 학교를 깨울 대상으로 고르지만
         send 는 맞는 구독이 없어 {sent:0} 으로 끝난다. 예전엔 그 회차가 lastSentRun 을 덮어 08:10 의 '한 대도 안 받음'이 지워졌다 */
      feed = [...feed, { url: 'https://n/4', school: 'A대학교', title: '네 번째 장학' }];
      await runSlot(env4, KST('2026-10-06T08:10:30'));                          // 받아 준 수 0 (푸시 서비스 400 그대로)
      feed = [...feed, { url: 'https://n/5', school: 'B대학교', title: '구독 없는 학교 장학' }];
      await runSlot(env4, KST('2026-10-06T20:10:30'));                          // B대학교만 새 글 · B 구독 없음
      const s4 = await health(env4);
      eq('③ 발송 회차(받아 준 수 0) 다음 회차가 구독 없는 학교에만 새 글이어도(sent 0) /health.lastSentRun 은 08:10 발송 회차 그대로(lastRun 은 sent 0 회차)',
        [pick(s4.lastRun), pick(s4.lastSentRun)],
        [{ outcome: 'sent', sent: 0, woke: 0, dropped: 0, slot: '2026-10-06#20:10' }, { outcome: 'sent', sent: 1, woke: 0, dropped: 0, slot: '2026-10-06#08:10' }]);
      eq('④ 그 /health 로 다음 날 06:17 매일 확인 — error(구독 없는 학교만 깨운 회차에 가려지지 않는다)',
        pushVerdict({ curlOk: true, code: 200, json: s4, now: KST('2026-10-07T06:17:00') }).verdict, 'error');

      /* ⑤ 발송(send) 걸음 포기는 '알릴 거리 없음' 회차로 회복되지 않는다 (2026-10-11 점검 SIT-1) — 예전 회복 규칙은 포기한 걸음을
         보지 않고 '그 뒤 끝까지 돈 회차'면 지웠다. 포기한 회차의 plan 이 공고를 이미 '본 것'으로 적어 다음 회차는 대개 '없음'이라,
         발송이 끊겨도 06:17 확인·관리자 카드가 초록이었다. 새 가짜 KV(앞 표본의 받아 준 수 0 기록이 섞이지 않게) */
      const kv5 = fakeKV();
      let failSend = false;                                                      // 구독 기록 읽기에서 넘어짐 = 발송 걸음의 계산 시간 초과 흉내
      const env5 = { SUBS: { ...kv5, get: async (k) => { if (failSend && k.startsWith('sub:')) throw new Error('표본 — 발송 걸음 넘어짐'); return kv5.get(k); } },
        VAPID_JWK: JSON.stringify(jwk), VAPID_PUBLIC: pub };
      await kv5.put('state:seen', JSON.stringify(['n:https://seed/0']));
      await kv5.put('state:planAt', String(KST('2026-10-03T20:10:00')));
      await kv5.put(W.subKey(ep), JSON.stringify({ endpoint: ep, school: 'A대학교', campus: '' }));
      /* 넘어진 걸음은 다음 2분 걸음에서 이어진다(Workers 의 예약 실행과 같다) — 넘어짐·포기를 차례로 적는다 */
      const runSlotTrace = async (env, startMs) => {
        const trace = [];
        let t = startMs;
        for (let i = 0; i < 20; i += 1) {
          at(t); t += 120000;
          let r;
          try { r = await W.tick(env); } catch (e) { trace.push('throw'); continue; }
          if (r && r.aborted) trace.push(`aborted:${r.step}`);
          if (r && r.idle) break;
        }
        return trace;
      };
      pushStatus = 201;
      feed = [{ url: 'https://p/1', school: 'A대학교', title: '첫 장학' }];
      await runSlotTrace(env5, KST('2026-10-04T08:10:30'));                    // 예전의 정상 발송(받아 줌 1)
      feed = [...feed, { url: 'https://p/2', school: 'A대학교', title: '둘째 장학' }];
      failSend = true;
      const tr5 = await runSlotTrace(env5, KST('2026-10-05T08:10:30'));        // 새 글 있음 → 발송 걸음 다섯 번 넘어져 포기
      const f1 = await health(env5);
      eq('⑤ 표본 — 발송 걸음이 다섯 번 넘어지면 그 회차를 포기하고 /health.lastError 의 걸음은 send',
        [tr5, f1.lastError && f1.lastError.step, f1.pastError, f1.lastSentRun && f1.lastSentRun.slot],
        [['throw', 'throw', 'throw', 'throw', 'throw', 'aborted:send'], 'send', null, '2026-10-04#08:10']);
      failSend = false;
      await runSlotTrace(env5, KST('2026-10-05T20:10:30'));                    // 새 글 없음(둘째 장학은 포기한 회차가 이미 '본 것'으로 적음)
      const f2 = await health(env5);
      eq('⑤ 발송 걸음 포기 뒤 회차가 \'알릴 거리 없음\'으로 끝나도 lastError(send)는 그대로 보인다(pastError 로 내려가지 않는다)',
        [f2.lastRun && f2.lastRun.outcome, f2.lastRun && f2.lastRun.slot, f2.lastError && f2.lastError.step, f2.pastError],
        ['nothing', '2026-10-05#20:10', 'send', null]);
      eq('④ 그 /health 로 다음 날 06:17 매일 확인 — error(예전 정상 발송 기록 lastSentRun 에 가려지지 않는다)',
        pushVerdict({ curlOk: true, code: 200, json: f2, now: KST('2026-10-06T06:17:00') }).verdict, 'error');
      /* 구독자 없는 학교에만 새 글이 있는 회차는 발송 걸음을 지나도 아무에게도 안 보낸다({sent:0}) — 회복 증거가 아니다 (2026-10-11 리뷰) */
      feed = [...feed, { url: 'https://p/b1', school: 'B대학교', title: '구독 없는 학교 장학' }];
      await runSlotTrace(env5, KST('2026-10-06T08:10:30'));
      const f2b = await health(env5);
      eq('⑤ 발송 걸음 포기 뒤 회차가 구독 없는 학교에만 새 글(sent 0)이어도 lastError(send) 그대로 · lastSentRun 은 옛 회차 · 06:17 error',
        [pick(f2b.lastRun), f2b.lastError && f2b.lastError.step, f2b.pastError, f2b.lastSentRun && f2b.lastSentRun.slot,
          pushVerdict({ curlOk: true, code: 200, json: f2b, now: KST('2026-10-07T06:17:00') }).verdict],
        [{ outcome: 'sent', sent: 0, woke: 0, dropped: 0, slot: '2026-10-06#08:10' }, 'send', null, '2026-10-04#08:10', 'error']);
      /* 포기 기록 칸은 하나다 — 아직 회복 전인 발송 포기 위에 다른 걸음(reg) 포기가 덮여도, 그 기록이 '끝까지 돈 회차'로 회복돼
         발송 실패까지 사라지지 않는다(unsent 표식 · 2026-10-11 리뷰) */
      regDown = true;
      const tr5c = await runSlotTrace(env5, KST('2026-10-06T20:10:30'));       // 정식 등록 데이터 다섯 번 못 받음 → reg 걸음 포기
      regDown = false;
      const f2c = await health(env5);
      eq('⑤ 표본 — 회복 전 발송 포기 위에 reg 걸음 포기가 덮이면 그 기록에 unsent 표식이 이어진다',
        [tr5c, f2c.lastError && f2c.lastError.step, f2c.lastError && f2c.lastError.unsent], [['aborted:reg'], 'reg', true]);
      await runSlotTrace(env5, KST('2026-10-07T08:10:30'));                    // 새 글 없음 → '알릴 거리 없음'(reg 는 지나감)
      const f2d = await health(env5);
      eq('⑤ 그 뒤 \'알릴 거리 없음\' 회차가 reg 를 지나가도 lastError(reg · unsent)는 그대로 · 06:17 error(앞의 발송 실패가 가려지지 않는다)',
        [f2d.lastRun && f2d.lastRun.outcome, f2d.lastError && f2d.lastError.step, f2d.pastError,
          pushVerdict({ curlOk: true, code: 200, json: f2d, now: KST('2026-10-08T06:17:00') }).verdict],
        ['nothing', 'reg', null, 'error']);
      feed = [...feed, { url: 'https://p/3', school: 'A대학교', title: '셋째 장학' }];
      await runSlotTrace(env5, KST('2026-10-07T20:10:30'));                    // 새 글 → 구독에 보냄(발송 걸음을 끝까지 지남)
      const f3 = await health(env5);
      eq('⑤ 그 뒤 구독에 한 건 이상 보낸 회차가 오면 회복 — lastError 는 비고 그 기록이 pastError 로 · 매일 확인 ok',
        [f3.lastError, f3.pastError && f3.pastError.step, f3.pastError && f3.pastError.unsent, pick(f3.lastSentRun),
          pushVerdict({ curlOk: true, code: 200, json: f3, now: KST('2026-10-08T06:17:00') }).verdict],
        [null, 'reg', true, { outcome: 'sent', sent: 1, woke: 1, dropped: 0, slot: '2026-10-07#20:10' }, 'ok']);
      /* 포기 때 앞 기록을 못 읽으면 표식을 단다(경보 쪽 — 다음 발송 회차가 오면 풀린다) · 포기 기록 쓰기는 멈추지 않는다 */
      const kv6 = fakeKV();
      await kv6.put('state:lastError', '{깨진 기록');
      await kv6.put('state:run', JSON.stringify({ step: 'plan', tries: 5, startedAt: 1, slot: null, woke: 0, dropped: 0, sent: 0 }));
      const r6 = await W.tick({ SUBS: kv6 });
      const le6 = JSON.parse(kv6._m.get('state:lastError') || 'null') || {};
      eq('  포기 때 앞 포기 기록을 못 읽으면 unsent 표식을 달고 그래도 포기 기록을 쓴다',
        [r6 && r6.aborted, le6.step, le6.unsent], [true, 'plan', true]);
    }

    /* ④ 매일 확인의 판정 — 표본 */
    const NOW = KST('2026-10-04T06:17:00');
    const okJ = { ok: true, configured: true, step: 'idle', sent: 0, subs: 4, lastError: null, lastSlot: '2026-10-03#20:10', lastRun: { outcome: 'nothing', sent: 0, woke: 0 } };
    const pv = (o, extra = {}) => pushVerdict({ curlOk: true, code: 200, json: { ...okJ, ...o }, now: NOW, ...extra }).verdict;
    eq('④ 판정 — 정상 ok · 한 회차만 빠짐(10-03 08:10 · 22시간) ok · 두 회차 연속 빠짐(10-02 20:10 · 34시간) stale · lastSlot 칸 없음 outdated',
      [pv({}), pv({ lastSlot: '2026-10-03#08:10' }), pv({ lastSlot: '2026-10-02#20:10' }), pushVerdict({ curlOk: true, code: 200, json: (({ lastSlot, ...r }) => r)(okJ), now: NOW }).verdict],
      ['ok', 'ok', 'stale', 'outdated']);
    eq('  판정 — 깨우기를 보냈는데 한 건도 안 받음 error · HTTP 503 down · 연결 실패 down · 열쇠 없음 misconfig · 포기 기록 error · 저장소 못 읽음 error',
      [pv({ lastRun: { outcome: 'sent', sent: 3, woke: 0 } }), pv({}, { code: 503 }), pv({}, { curlOk: false, code: '000' }), pv({ configured: false }), pv({ lastError: { at: 1 } }), pv({ subs: -1 })],
      ['error', 'down', 'down', 'misconfig', 'error', 'error']);
    eq('  판정 — 없어진 구독만 있던 회차 {sent:1 · dropped:1 · woke:0} ok · 살아 있는 구독이 남았는데 0건 {sent:3 · dropped:1 · woke:0} error',
      [pv({ lastRun: { outcome: 'sent', sent: 1, dropped: 1, woke: 0 } }), pv({ lastRun: { outcome: 'sent', sent: 3, dropped: 1, woke: 0 } })],
      ['ok', 'error']);
    eq('  판정 — 발송 회차(lastSentRun)를 본다: 그 뒤 \'없음\' 회차가 와도 받아 준 수 0 이면 error · 받아 줬으면 ok · 칸이 없는 옛 서버는 lastRun 으로',
      [pv({ lastRun: { outcome: 'nothing', sent: 0, woke: 0 }, lastSentRun: { outcome: 'sent', sent: 3, woke: 0 } }),
        pv({ lastRun: { outcome: 'nothing', sent: 0, woke: 0 }, lastSentRun: { outcome: 'sent', sent: 3, woke: 2 } }),
        pv({ lastRun: { outcome: 'sent', sent: 3, woke: 0 }, lastSentRun: null })],
      ['error', 'ok', 'error']);
    /* ⑤ 매일 확인도 서버가 내린 회복(pastError)을 같은 규칙으로 다시 본다 — 옛 서버 코드가 배포돼 있으면 '없음' 회차로 회복을 친다 */
    const sentAt = (finishedAt, woke = 1) => ({ outcome: 'sent', sent: 1, woke, finishedAt });
    const noneAt = (finishedAt) => ({ outcome: 'nothing', sent: 0, woke: 0, finishedAt });
    eq('⑤ 판정 — pastError(send) 뒤 \'없음\' 회차뿐(발송 회차는 그 전) error · 발송 회차 없음 error · 그 뒤 발송 회차 ok · pastError(reg) 뒤 끝까지 돈 회차 ok · 그 전 회차뿐 error',
      [pv({ pastError: { at: 100, step: 'send' }, lastRun: noneAt(200), lastSentRun: sentAt(50) }),
        pv({ pastError: { at: 100, step: 'send' }, lastRun: noneAt(200), lastSentRun: null }),
        pv({ pastError: { at: 100, step: 'send' }, lastRun: noneAt(200), lastSentRun: sentAt(150) }),
        pv({ pastError: { at: 100, step: 'reg' }, lastRun: noneAt(200), lastSentRun: null }),
        pv({ pastError: { at: 100, step: 'reg' }, lastRun: noneAt(50), lastSentRun: null })],
      ['error', 'error', 'ok', 'ok', 'error']);
    eq('  판정 — pastError(send) 뒤 발송 회차가 구독에 안 보낸 것(sent 0 · 옛 서버가 적은 꼴) error · pastError(reg · unsent) 뒤 \'없음\' 회차뿐 error · 그 뒤 구독에 보낸 회차 ok',
      [pv({ pastError: { at: 100, step: 'send' }, lastRun: noneAt(200), lastSentRun: { outcome: 'sent', sent: 0, woke: 0, finishedAt: 150 } }),
        pv({ pastError: { at: 100, step: 'reg', unsent: true }, lastRun: noneAt(200), lastSentRun: sentAt(50) }),
        pv({ pastError: { at: 100, step: 'reg', unsent: true }, lastRun: noneAt(200), lastSentRun: sentAt(150) })],
      ['error', 'error', 'ok']);
    const vSrc = stripComments(read('tools/push-health-verdict.mjs'));
    eq('  회복 규칙은 서버 한 곳(worker.js errorRecovered)을 불러 쓴다 — 판정 도구에 사본이 없고 · 서버 /health 도 같은 함수를 부른다',
      [/^import \{ errorRecovered \} from '\.\.\/server\/push\/worker\.js';$/m.test(vSrc), /function\s+errorRecovered|errorRecovered\s*=|step\s*===\s*'send'/.test(vSrc),
        /const recovered = errorRecovered\(lastError, lastRun, lastSentRun\);/.test(stripComments(read('server/push/worker.js'))), typeof W.errorRecovered],
      [true, false, true, 'function']);
    const w0 = pushVerdict({ curlOk: true, code: 200, json: { ...okJ, lastSlot: null, subs: 0 }, now: NOW });
    eq('  새 저장소(lastSlot null)·등록 0대는 경고만 하고 ok', [w0.verdict, w0.warnings.length], ['ok', 2]);
    eq('  깨우기 실패 문구는 원인을 단정하지 않고 woke 가 도착 수가 아님을 적는다',
      (() => { const w = pushVerdict({ curlOk: true, code: 200, json: { ...okJ, lastRun: { sent: 3, woke: 0 } }, now: NOW }).why; return [/수 있/.test(w), /도착 수가 아니/.test(w)]; })(), [true, true]);
    eq('  회차 표기 읽기 — KST', [slotTime('2026-10-04#08:10') === KST('2026-10-04T08:10:00'), Number.isNaN(slotTime('엉뚱'))], [true, true]);
    const ph = readOpt('.github/workflows/push-health.yml');
    const phProbe = stepsOf(ph).find((s) => s.id === 'probe') || {};
    eq('  push-health.yml 이 판정 도구 한 곳을 부르고(셸 판정 없음) · 도구 폴더를 받는다',
      [/node tools\/push-health-verdict\.mjs/.test(phProbe.run || ''), /jq -r '\.lastError/.test(phProbe.run || ''), /sparse-checkout: \|\n\s+\.github\/actions\n\s+tools/.test(ph)], [true, false, true]);
    {
      /* 워크플로가 받는 폴더(sparse-checkout)만으로 판정 도구가 실제로 돈다 — 서버 규칙을 불러 쓰게 되면서 server/push 가 없으면
         그날 확인이 넘어진다 · package.json 의 type module 이 없으면 Node 가 worker.js 를 CommonJS 로 먼저 읽는다(22 판은 경고 · 문법 짐작이 없는 판은 넘어질 수 있다) */
      const sparse = (/sparse-checkout: \|\n((?:[ \t]+\S[^\n]*\n)+)/.exec(ph) || [])[1] || '';
      const dirs = sparse.split('\n').map((s) => s.trim()).filter(Boolean);
      const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'push-health-sparse-'));
      let res = null;
      try {
        // git 에 없는 node_modules(server/push 에서 npm install 한 개발 기기 — wrangler·workerd 수백 MB)는 옮기지 않는다(CI 에는 없다)
        const noModules = (src) => !path.relative(rootDir, src).split(path.sep).includes('node_modules');
        for (const d of dirs) if (fs.existsSync(path.join(rootDir, d))) fs.cpSync(path.join(rootDir, d), path.join(tmp, d), { recursive: true, filter: noModules });
        const body = { ...okJ, lastSlot: '2026-10-05#20:10', pastError: { at: 100, step: 'send' }, lastRun: noneAt(200), lastSentRun: sentAt(50) };
        const env = { ...process.env, HEALTH_RC: '0', HEALTH_CODE: '200', HEALTH_BODY: JSON.stringify(body) };
        delete env.GITHUB_OUTPUT;                                                // 이 검사가 바깥 워크플로의 출력 파일에 쓰지 않게
        res = spawnSync(process.execPath, ['tools/push-health-verdict.mjs'], { cwd: tmp, env, encoding: 'utf8', timeout: 20000 });
      } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
      eq('  push-health.yml 이 받는 폴더(sparse-checkout)만으로 판정 도구가 돈다 — server/push 를 받고 · 모듈 경고 없이 · 숨은 발송 포기를 error 로',
        [dirs.includes('server/push'), res && res.status, res && /판정: error/.test(res.stdout), res && /MODULE_TYPELESS|SyntaxError|ERR_MODULE/.test(res.stderr)],
        [true, 0, true, false]);
    }

    /* ⑥ 본 공고 — 주소 · 학교+제목 · 수집일 (폰과 같은 셋) · 장부 자르기 */
    const sum = (items) => W.summarize(null, { items });
    const wake = async (env, notices, reg = []) => {
      const r = await W.schoolsToWake(env, { reg: W.summarize({ items: reg }, null).reg, notices: sum(notices).notices });
      return { schools: [...r.schools].sort(), wakeAll: r.wakeAll };
    };
    {
      const env = { SUBS: fakeKV() };
      at(KST('2026-10-03T08:10:00'));
      await wake(env, [{ url: 'https://a/#n-1', school: '가천대학교', title: '2026 장학 안내' }]);
      at(KST('2026-10-03T20:10:00'));
      const r1 = await wake(env, [{ url: 'https://a/view?id=1', school: '가천대학교', title: '2026  장학 안내' }]);
      const r2 = await wake(env, [{ url: 'https://a/view?id=1', school: '가천대학교', title: '2026  장학 안내' }, { url: 'https://a/view?id=2', school: '가천대학교', title: '새 장학' }]);
      eq('⑥ (a) 주소만 바뀌고 제목은 빈칸만 다른 같은 공고 → 깨우지 않는다 · 제목이 다른 새 글 → 그 학교', [r1.schools, r2.schools], [[], ['가천대학교']]);
    }
    {
      const env = { SUBS: fakeKV() };
      at(KST('2026-10-04T08:10:00'));
      await wake(env, [{ url: 'https://b/1', school: '고려대학교', title: '첫 글', foundAt: '2026-10-04' }]);
      at(KST('2026-10-04T20:10:00'));
      const rOld = await wake(env, [{ url: 'https://b/2', school: '고려대학교', title: '되살아난 옛 글', foundAt: '2026-10-01' }]);
      const rNew = await wake(env, [{ url: 'https://b/3', school: '고려대학교', title: '오늘 새 글', foundAt: '2026-10-04' }]);
      eq('  (b) 새 주소·새 제목이라도 지난 판정보다 이틀 넘게 앞서 수집된 글 → 깨우지 않는다 · 오늘 수집된 글 → 깨운다', [rOld.schools, rNew.schools], [[], ['고려대학교']]);
    }
    const NR = require('../../notify-rules.js');
    {
      /* \s 가 맞추는 모든 글자(ES 명세의 WhiteSpace·LineTerminator) + 빈칸처럼 보이지만 \s 가 아닌 글자(폭 없는 빈칸 U+200B·U+180E)
         — 서버는 notices 걸음에서 싼 길(titleSeenKeyFast · 보통 빈칸만 지움)로 열쇠를 만들므로, 그 길이 사본·폰과 같은 답인지 글자마다 잰다 */
      const WS = ['\t', '\n', '\v', '\f', '\r', ' ', ' ', ' ', ' ', ' ', ' ', ' ', ' ', ' ', ' ', ' ',
        ' ', ' ', ' ', ' ', ' ', ' ', ' ', '　', '﻿', '​', '᠎'];
      const titles = ['2026 장학 안내', '2026\t장학  안내', '2026 장학 안내 ', ' [공지] 장학　안내', '2026장학안내', '',
        ...WS.map((c) => `2026${c}장학 ${c}${c}안내${c}`)];
      const got = titles.map((title) => {
        const n = { url: `https://a/${encodeURIComponent(title)}`, school: '가천대학교', title };
        const out = NR.evaluate({ now: KST('2026-10-04T08:10:00'), profile: { school: '가천대학교' }, notices: [n], noticeForProfile: () => true });
        const phone = (out.ledger.seenNotice || []).filter((k) => k.startsWith('t:'));
        const fn = (f) => (typeof f === 'function' ? [f(n)] : null);
        return [JSON.stringify(title), phone, fn(W.titleSeenKey), fn(W.titleSeenKeyFast), [sum([n]).notices[0].tk]];
      });
      eq('  (c) 학교+제목 열쇠가 폰(notify-rules 장부)과 글자까지 같다 — 사본(titleSeenKey)·싼 길(titleSeenKeyFast)·notices 걸음의 tk 모두 · \\s 의 모든 글자와 비슷한 글자 표본',
        got.filter(([, a, ...rest]) => rest.some((b) => JSON.stringify(a) !== JSON.stringify(b))).map(([t]) => t), []);
      eq(`  (c) 대조가 실제로 열쇠를 읽었다(헛도는 검사가 아니다 · 제목 ${titles.length}개)`, got.every(([, a]) => a.length === 1), true);
      /* plan 걸음은 장부만 다룬다 — 제목이 실려 오면 그 걸음에서 글자 일을 하게 된다(2026-10-05 리뷰: 새로 뜬 실행 환경의 첫 부르기가
         Node 실측 약 9ms 로 10ms 한도에 닿았다). 계산 시간 자체는 흔들려 관문으로 두지 않는다 — 꼴만 잠근다 */
      const m = sum([{ url: 'https://a/1', school: '한양대학교', title: '학자금 대출 안내', campus: '', foundAt: '2026-10-01T09:00:00+09:00' }]).notices[0];
      eq('  (c) notices 걸음이 넘기는 꼴에 제목이 없다(글자 일은 그 걸음에서 끝) — 열쇠·수집일(날짜)·대출 표시·분교까지 깨울 학교',
        [Object.keys(m).sort(), m.found, m.loan, m.wake], [['found', 'loan', 'school', 'tk', 'url', 'wake'], Date.parse('2026-10-01'), 1, ['한양대학교', '한양대학교 ERICA캠퍼스']]);
    }
    {
      const env = { SUBS: fakeKV() };
      const cur = { url: 'https://a/cur', school: '가천대학교', title: '오래 실린 공고' };
      const old = Array.from({ length: 4000 }, (_, i) => `n:https://old/${i}`);
      const legacyLedger = JSON.stringify(['n:https://a/cur', 't:가천대학교|오래실린공고', ...old]);
      await env.SUBS.put('state:seen', legacyLedger);                     // 옛 꼴(JSON 배열 · 옛 열쇠 이름)
      await env.SUBS.put('state:planAt', String(KST('2026-10-03T20:10:00')));
      at(KST('2026-10-04T08:10:00'));
      await wake(env, [cur]);
      const kept = typeof W.readSeen === 'function' ? await W.readSeen(env) : JSON.parse(await env.SUBS.get('state:seen'));
      at(KST('2026-10-04T20:10:00'));
      const again = await wake(env, [cur]);
      eq('  (d) 옛 열쇠 4000개 + 지금 실린 공고 → 장부를 자를 때 지금 공고의 열쇠가 남고(상한 4000) 다음 회차에 다시 깨우지 않는다',
        [kept.includes('n:https://a/cur'), kept.includes('t:가천대학교|오래실린공고'), kept.length, again.schools], [true, true, 4000, []]);
      eq('  (d) 장부는 새 열쇠에 줄 단위로 쓰고 · 옛 열쇠(state:seen · JSON)는 건드리지 않는다(옛 코드로 되돌려도 넘어지지 않게)',
        [await env.SUBS.get('state:seen') === legacyLedger, /^n:https:\/\/old\/\d+\n/.test((await env.SUBS.get('state:seenLines')) || '')], [true, true]);
    }

    /* ⑥(e) 수집일 규칙(지난 판정보다 이틀 넘게 앞선 글 = 본 것)이 폰(foundBeforeLastCheck)과 같은 답이다 — 경계 표본을 양쪽에 함께 돌린다
       (2026-10-05 리뷰 — 이틀을 하루·이틀 반으로 바꿔도 초록이던 것) */
    {
      const L = (iso) => Date.parse(iso);
      const cases = [
        ['2026-10-02', L('2026-10-04T00:00:00Z')],              // 정확히 이틀 → 본 것
        ['2026-10-02', L('2026-10-03T23:00:00Z')],              // 이틀에서 한 시간 모자람 → 새 글
        ['2026-10-02', L('2026-10-04T01:00:00Z')],              // 이틀 하고 한 시간 → 본 것
        ['2026-10-02', L('2026-10-03T12:00:00Z')],              // 하루 반 → 새 글 (하루로 줄이면 여기가 갈린다)
        ['2026-10-02', L('2026-10-04T11:00:00Z')],              // 이틀 반에서 한 시간 모자람 → 본 것 (이틀 반으로 늘리면 여기가 갈린다)
        ['2026-10-02T23:30:00+09:00', L('2026-10-04T00:00:00Z')], // 시각이 붙은 수집일 — 날짜 10글자만 읽는다
        ['', L('2026-10-04T00:00:00Z')],                         // 수집일 없음 → 새 글
        ['엉뚱', L('2026-10-04T00:00:00Z')],                     // 못 읽는 수집일 → 새 글
      ];
      const rows = [];
      for (const [foundAt, last] of cases) {
        const n = { url: `https://e/${rows.length}`, school: '가천대학교', title: `경계 표본 ${rows.length}`, foundAt };
        const out = NR.evaluate({ now: last + 12 * 3600e3, profile: { school: '가천대학교' }, notices: [n], noticeForProfile: () => true,
          ledger: { baseline: true, enabled: true, lastCheck: last, seenNotice: ['https://seed/0'] } });
        const phoneNew = out.events.some((e) => e.type === 'feed');
        const env = { SUBS: fakeKV() };
        await env.SUBS.put('state:seen', JSON.stringify(['n:https://seed/0']));
        await env.SUBS.put('state:planAt', String(last));
        at(last + 12 * 3600e3);
        const serverNew = (await wake(env, [n])).schools.length > 0;
        rows.push([foundAt, new Date(last).toISOString(), phoneNew, serverNew]);
      }
      eq('  (e) 수집일 경계 표본 — 서버(깨울지)와 폰(새 공고 알림)이 같은 답', rows.filter(([, , p, sv]) => p !== sv), []);
      eq('  (e) 경계 표본이 양쪽 답(본 것·새 글)을 모두 낸다(헛도는 검사가 아니다)', rows.map(([, , p]) => p), [false, true, false, true, false, false, true, true]);
    }

    /* ⑥(f) 이 판이 올라간 뒤 첫 회차(옛 장부 = 주소 열쇠만 · 지난 판정 시각 없음) — 주소만 바뀐 글로 깨우지 않는다 (2026-10-05 리뷰) */
    {
      const env = { SUBS: fakeKV() };
      await env.SUBS.put('state:seen', JSON.stringify(['n:https://a/#n-1', 'old-reg']));   // 옛 코드가 남긴 꼴
      at(KST('2026-10-04T08:10:00'));
      const regToday = [{ id: 'nat', eligibility: {}, deadline: '2026-10-04' }, { id: 'old-reg', eligibility: { schoolOnly: 'B대학교' }, deadline: '2026-12-01' },
        { id: 'new-reg', eligibility: { schoolOnly: 'C대학교' }, deadline: '2026-12-01' }];
      const r1 = await wake(env, [{ url: 'https://a/view?id=1', school: '가천대학교', title: '2026 장학 안내' }], regToday);
      at(KST('2026-10-04T20:10:00'));
      const r2 = await wake(env, [{ url: 'https://a/view?id=1', school: '가천대학교', title: '2026 장학 안내' }, { url: 'https://a/view?id=2', school: '가천대학교', title: '진짜 새 글' }], regToday);
      eq('  (f) 옛 장부 첫 회차 — 주소만 바뀐 글은 안 깨우고(새 글 사유를 세지 않음) · 마감·정식 등록 새 공고는 깨운다 → 다음 회차부터 새 글은 깨운다',
        [r1.schools, r1.wakeAll, r2.schools, r2.wakeAll], [['C대학교'], true, ['가천대학교'], false]);
    }
    /* ⑥(g) 배포가 회차 한가운데 떨어진 경우 — 옛 코드가 notices 걸음에서 남긴 꼴({url, school, title})을 새 plan 이 받아도 같은 판정 */
    {
      const env = { SUBS: fakeKV() };
      await env.SUBS.put('state:seen', JSON.stringify(['n:https://seed/0']));
      await env.SUBS.put('state:planAt', String(KST('2026-10-03T20:10:00')));
      at(KST('2026-10-04T08:10:00'));
      const r = await W.schoolsToWake(env, { reg: [], notices: [
        { url: 'https://g/1', school: '건국대학교', title: '새 장학 안내' }, { url: 'https://g/2', school: '가천대학교', title: '학자금 대출 안내' }] });
      const led = typeof W.readSeen === 'function' ? await W.readSeen(env) : [];
      eq('  (g) 옛 꼴(제목이 실린 요약)도 그 자리에서 새 꼴로 — 분교까지 깨우고 · 대출은 안 깨우고 · 학교+제목 열쇠를 장부에 적는다',
        [[...r.schools].sort(), led.includes('t:건국대학교|새장학안내')], [['건국대학교', '건국대학교 글로컬캠퍼스'], true]);
    }

    /* ⑦ 마감 사유는 공고마다 하루 한 번 · 여러 학교만 받는 공고는 그 학교만 */
    {
      const env = { SUBS: fakeKV() };
      const reg = [{ id: 'nat', eligibility: {}, deadline: '2026-10-05' }, { id: 'later', eligibility: { schoolOnly: 'A대학교' }, deadline: '2026-12-01' }];
      const seq = [];
      for (const t of ['2026-10-04T08:10:00', '2026-10-04T20:10:00', '2026-10-05T08:10:00', '2026-10-05T20:10:00']) {
        at(KST(t));
        seq.push((await wake(env, [], reg)).wakeAll);
      }
      eq('⑦ 전국 공고(10-05 마감) — 10-04 08:10 깨움(장부가 빈 첫 실행에도) → 같은 날 20:10 안 깨움 → 10-05 08:10 깨움 → 20:10 안 깨움', seq, [true, false, true, false]);
      const env2 = { SUBS: fakeKV() };
      at(KST('2026-10-04T08:10:00'));
      const any = await wake(env2, [], [{ id: 'm', eligibility: { schoolsAny: ['경희대학교', '한국외국어대학교|서울'] }, deadline: '2026-10-05' }]);
      eq('  여러 학교만 받는 공고(schoolsAny · 캠퍼스 꼬리는 뗀다) → 전원이 아니라 그 학교만', [any.wakeAll, any.schools], [false, ['경희대학교', '한국외국어대학교']]);
    }

    /* ⑧ 게시판을 같이 쓰는 분교 — 화면(noticeForProfile)이 보여 주는 학교는 반드시 깨운다 */
    {
      const ME = require('../../match-engine.js');
      eq('⑧ 분교 표(SHARED_BOARD_BRANCH)가 match-engine 과 같다(사본 대조 — 원본을 바꾸면 여기가 빨개진다)', W.SHARED_BOARD_BRANCH || null, ME.SHARED_BOARD_BRANCH);
      /* 제목 캠퍼스 표(TITLE_CAMPUS)는 내보내지 않는 이름이라 **소스 글자로** 대조한다 (2026-10-04 리뷰 —
         한양·건국 제목 표본만 재던 때는 match-engine 에 홍익 [세종] 표식을 더해도 초록이었다 → 서버는 홍익 본교까지 깨운다) */
      const block = (src, name) => {
        const m = new RegExp(`\\bconst ${name} = \\{[\\s\\S]*?\\n\\};`).exec(stripComments(src));
        return m ? m[0].replace(/\s+/g, ' ') : null;
      };
      const meSrc = read('match-engine.js');
      const wSrc = read('server/push/worker.js');
      const fnText = (f) => (typeof f === 'function' ? stripComments(f.toString()).replace(/\s+/g, ' ') : null);
      eq('  제목 캠퍼스 표(TITLE_CAMPUS)와 taggedSchool 함수가 match-engine 과 글자까지 같다(소스 대조 — 표식 하나를 더해도 빨개진다)',
        [!!block(meSrc, 'TITLE_CAMPUS'), block(wSrc, 'TITLE_CAMPUS') === block(meSrc, 'TITLE_CAMPUS'), !!fnText(ME.taggedSchool), fnText(W.taggedSchool) === fnText(ME.taggedSchool)],
        [true, true, true, true]);
      const mains = [...new Set(Object.values(ME.SHARED_BOARD_BRANCH))];
      const tagTitles = ['[ERICA] 장학', '(에리카) 장학', ' [ erica ] 장학', '[서울] 장학', '( 서울 ) 장학', '[서울캠퍼스] 장학', '장학 [ERICA]', 'ERICA 장학',
        '[세종] 장학', '(세종) 장학', '[글로컬] 장학', '[교외] 장학'];
      const tagDiff = mains.flatMap((school) => tagTitles.map((title) => {
        const n = { school, title };
        return [school, title, typeof W.taggedSchool === 'function' ? W.taggedSchool(n) : '(없음)', ME.taggedSchool(n)];
      })).filter((r) => r[2] !== r[3]);
      eq(`  제목 캠퍼스 표식(taggedSchool)이 match-engine 과 같은 답을 낸다(본교 ${mains.length}곳 × 제목 ${tagTitles.length}개)`, tagDiff, []);
      const notices = [
        { url: 'u1', school: '한양대학교', title: '[ERICA] 장학 안내' },
        { url: 'u2', school: '한양대학교', title: '[서울] 장학 안내' },
        { url: 'u3', school: '한양대학교', title: '장학 안내' },
        { url: 'u4', school: '건국대학교', title: '[교외] 재단 장학' },
        { url: 'u5', school: '홍익대학교', title: '장학' },
        { url: 'u6', school: '한양대학교', title: '캠퍼스를 적은 글', campus: '서울' },
      ];
      const profiles = ['한양대학교', '한양대학교 ERICA캠퍼스', '건국대학교', '건국대학교 글로컬캠퍼스', '홍익대학교', '홍익대학교 세종캠퍼스'];
      const rows = [];
      for (const n of notices) {
        const env = { SUBS: fakeKV() };
        await env.SUBS.put('state:seen', JSON.stringify(['n:https://seed/0']));    // 첫 실행이 아니게
        await env.SUBS.put('state:planAt', String(KST('2026-10-03T20:10:00')));   // 옛 장부 회차가 아니게
        at(KST('2026-10-04T08:10:00'));
        const got = (await wake(env, [n])).schools;
        const want = profiles.filter((p) => ME.noticeForProfile(n, { school: p }));
        const allow = new Set([...want, ME.taggedSchool(n) || n.school]);
        rows.push({ title: n.title, missed: want.filter((p) => !got.includes(p)), extra: got.filter((p) => !allow.has(p)) });
      }
      eq('  화면에 보이는 학교는 하나도 안 놓치고(놓침 0) · 화면 밖 학교는 제목이 밝힌 캠퍼스 말고는 안 깨운다 — 표본 6글 × 학교 6곳',
        rows.filter((r) => r.missed.length || r.extra.length), []);
      eq('  잰 표본에 분교가 실제로 보이는 글이 있다(헛도는 검사가 아니다)',
        notices.filter((n) => ['한양대학교 ERICA캠퍼스', '건국대학교 글로컬캠퍼스', '홍익대학교 세종캠퍼스'].some((p) => ME.noticeForProfile(n, { school: p }))).length, 3);
    }

    /* ── ⑨ 로그인 서버(Supabase) 매일 확인 ── */
    const SB_GOOD = "const SUPABASE_CONFIG = { url: 'https://abc.supabase.co/', anonKey: 'sb_publishable_x', providers: [] };\nfunction supabaseConfigured() {}\nif (typeof module !== 'undefined' && module.exports) module.exports = { SUPABASE_CONFIG };";
    const SB_EMPTY = "const SUPABASE_CONFIG = { url: '', anonKey: '' };";
    const SB_BROKEN = ['const SUPABASE_CONFIG = {', "<<<<<<< HEAD\nconst SUPABASE_CONFIG = { url: 'https://a.supabase.co', anonKey: 'k' };\n=======\n>>>>>>> x",
      "window.HANDAEJANG = 1;\nconst SUPABASE_CONFIG = { url: 'https://a.supabase.co', anonKey: 'k' };", "const OTHER = { url: 'https://a.supabase.co', anonKey: 'k' };"];
    const throws = (src) => { try { readSupabaseConfig(src); return '안 던짐'; } catch (e) { return '던짐'; } };
    eq('⑨ 설정 읽기 — 주소·열쇠가 있으면 그 값(끝 / 는 뗀다) · 비었으면 null(= 꺼짐) · 못 읽으면(문법 오류·충돌 표식·맨 위 window·이름 없음) 던진다(꺼짐과 가른다)',
      [readSupabaseConfig(SB_GOOD), readSupabaseConfig(SB_EMPTY), SB_BROKEN.map(throws)],
      [{ url: 'https://abc.supabase.co', anonKey: 'sb_publishable_x' }, null, ['던짐', '던짐', '던짐', '던짐']]);
    {
      const stub = async () => ({ verdict: 'ok', why: '' });
      eq('  명령줄 본체 — 정상 설정은 묻고(ok · 0) · 빈 설정은 off(0) · 못 읽는 설정은 판정 없이 실패(1 — off 로 두면 워크플로가 경보를 닫는다)',
        await Promise.all([SB_GOOD, SB_EMPTY, SB_BROKEN[0]].map(async (src) => (({ verdict, exit }) => [verdict, exit])(await sbRun(src, { probeImpl: stub })))),
        [['ok', 0], ['off', 0], [null, 1]]);
      /* 앱 오류 수집 창구(2026-11-10) — 스위치를 켰으면 표가 있는지도 본다 · 끈 설정은 표를 묻지 않는다 */
      const SB_ERR = SB_GOOD.replace("providers: []", "providers: [], errorReport: true");
      const tbl = (code) => async () => ({ ok: true, code });
      eq('  ⑨ 오류 수집 표 — 켠 설정에서 표가 없으면(404) misconfig + 0005 실행 안내 · 있으면(200) ok · 끈 설정은 표를 안 묻는다(표 없어도 ok) · 스위치 읽기',
        [(await sbRun(SB_ERR, { probeImpl: stub, tableImpl: tbl(404) })).verdict, /0005_client_errors\.sql/.test((await sbRun(SB_ERR, { probeImpl: stub, tableImpl: tbl(404) })).why),
          (await sbRun(SB_ERR, { probeImpl: stub, tableImpl: tbl(200) })).verdict, (await sbRun(SB_GOOD, { probeImpl: stub, tableImpl: tbl(404) })).verdict,
          sbErrOn(SB_ERR), sbErrOn(SB_GOOD), sbErrOn('const SUPABASE_CONFIG = {'), sbTable({ ok: false }).verdict],
        ['misconfig', true, 'ok', 'ok', true, false, false, 'down']);
      const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'sb-health-'));
      try {
        const cli = (text) => {
          const f = path.join(tmp, 'cfg.js'); const out = path.join(tmp, 'out.txt');
          fs.writeFileSync(f, text); fs.writeFileSync(out, '');
          const r = spawnSync(process.execPath, [path.join(rootDir, 'tools/supabase-health.mjs')], {
            env: { ...process.env, SUPABASE_CONFIG_FILE: f, GITHUB_OUTPUT: out }, encoding: 'utf8', timeout: 20000,
          });
          return [r.status, fs.readFileSync(out, 'utf8')];
        };
        eq('  명령줄 전체(표본 파일 · 인터넷 없음) — 빈 설정은 종료 0 · verdict=off · 깨진 설정은 종료 1 · 판정을 적지 않는다',
          [cli(SB_EMPTY), cli(SB_BROKEN[1])], [[0, 'verdict=off\nwhy=\n'], [1, '']]);
      } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
    }
    eq('  판정 — 200 ok · 401 misconfig · 403 misconfig · 540 down · 연결 실패 down',
      [sbVerdict({ ok: true, code: 200 }), sbVerdict({ ok: true, code: 401 }), sbVerdict({ ok: true, code: 403 }), sbVerdict({ ok: true, code: 540 }), sbVerdict({ ok: false, code: 0 })].map((v) => v.verdict),
      ['ok', 'misconfig', 'misconfig', 'down', 'down']);
    {
      const calls = [];
      const flaky = (codes) => async (u, o) => { calls.push([u, o.headers.apikey]); const c = codes.shift(); if (c === 'x') throw new Error('연결 끊김'); return { status: c }; };
      const cfg = { url: 'https://abc.supabase.co', anonKey: 'k' };
      const quiet = { sleep: async () => {}, log: () => {} };
      const a = await sbProbe(cfg, { fetchImpl: flaky(['x', 503, 200]), ...quiet });
      const n1 = calls.length;
      const b = await sbProbe(cfg, { fetchImpl: flaky([540, 540, 540]), ...quiet });
      eq('  묻기 — 일시 장애는 다시 묻는다(연결 끊김·503 뒤 200 → ok · 세 번) · 세 번 다 540 → down · /auth/v1/health 에 공개 열쇠를 싣는다',
        [a.verdict, n1, b.verdict, calls.length, calls[0]], ['ok', 3, 'down', 6, ['https://abc.supabase.co/auth/v1/health', 'k']]);
    }
    const sbw = readOpt('.github/workflows/supabase-health.yml');
    const sbSteps = stepsOf(sbw);
    const cronMin = Number(((/cron:\s*'(\d+)\s/.exec(codeOf(sbw)) || [])[1]) ?? NaN);
    const withOf = (s, k) => ((new RegExp(`^ {10}${k}:\\s*(.+)$`, 'm').exec((s && s.raw) || '') || [])[1] || '').trim();
    const openStep = sbSteps.find((s) => /alert-issue/.test(s.uses || '') && withOf(s, 'mode') === 'open') || {};
    const closeStep = sbSteps.find((s) => /alert-issue/.test(s.uses || '') && withOf(s, 'mode') === 'resolve') || {};
    eq('  supabase-health.yml — 예약은 홀수 분(0 아님) · 작업 시한 · 로컬 액션보다 체크아웃이 앞 · 판정 도구를 부른다',
      [!!sbw, cronMin % 2 === 1, /^ {4}timeout-minutes: \d+/m.test(sbw), actionBeforeCheckout(sbw), sbSteps.some((s) => /node tools\/supabase-health\.mjs/.test(s.run || ''))],
      [true, true, true, [], true]);
    eq('  이상(down·misconfig)이면 경보 한 곳(open) · 정상·꺼짐이면 닫는다(resolve · 같은 제목) · 넘어지면(확인 단계 실패 포함) robot-down',
      [/'down'/.test(openStep.if || '') && /'misconfig'/.test(openStep.if || ''), withOf(openStep, 'title'), /'ok'/.test(closeStep.if || '') && /'off'/.test(closeStep.if || ''), withOf(closeStep, 'title'),
        sbSteps.some((s) => /cancelled\(\)/.test(s.if || '') && /steps\.probe\.outcome != 'success'/.test(s.if || '') && /robot-down/.test(s.uses || ''))],
      [true, '🚨 로그인 서버(Supabase) 이상', true, '🚨 로그인 서버(Supabase) 이상', true]);
    eqDoc('  설계 문서 「어디가 끊기면」 표에 로그인 줄이 있다', /\|\s*로그인\s*\|[^\n]*`supabase-health\.yml`/.test(readOpt('docs/designs/data-flow.md')), true);

    /* ── ⑩ 서비스워커 — 규칙 파일이 안 실려도 푸시를 받으면 알림 1건 ── */
    const swSrc = read('sw.js');
    const runSw = async (loadScripts) => {
      const handlers = {};
      const shown = [];
      const self = {
        addEventListener: (t, f) => { handlers[t] = f; },
        registration: { showNotification: async (t) => { shown.push(t); }, pushManager: { getSubscription: async () => null }, scope: 'https://x/' },
        clients: {}, skipWaiting() {}, location: { origin: 'https://x' },
      };
      const idb = {
        open() {
          const rq = {};
          setTimeout(() => {
            rq.result = {
              objectStoreNames: { contains: () => true },
              transaction() {
                const tx = { objectStore: () => ({ get() { const r = {}; setTimeout(() => { r.result = null; if (tx.oncomplete) tx.oncomplete(); }, 0); return r; } }) };
                return tx;
              },
            };
            if (rq.onsuccess) rq.onsuccess();
          }, 0);
          return rq;
        },
      };
      const box = {
        self, console: { log() {}, warn() {}, error() {} }, Promise, URL, Date, Math, JSON, setTimeout, clearTimeout,
        fetch: async () => ({ ok: false }), caches: { open: async () => ({}) }, indexedDB: idb,
        importScripts: (...files) => {
          if (!loadScripts) throw new Error('불러오기 실패(표본)');
          for (const f of files) vm.runInContext(read(f), box, { filename: f });
        },
      };
      box.globalThis = box;
      vm.createContext(box);
      vm.runInContext(swSrc, box, { filename: 'sw.js' });
      let p = null;
      if (handlers.push) handlers.push({ data: null, waitUntil: (x) => { p = x; } });
      const res = await Promise.resolve(p).then(() => 'resolved', (e) => `rejected: ${e && e.message}`);
      return { res, shown, box };
    };
    const sw1 = await runSw(false);
    eq('⑩ (a) importScripts 가 실패한 서비스워커가 빈 푸시를 받으면 — 거절 없이 알림 1건(기본 문구)', [sw1.res, sw1.shown], ['resolved', ['장학 공고 둘러보기']]);
    const list = ((/importScripts\(([^)]*)\)/.exec(stripComments(swSrc)) || [])[1] || '').match(/'[^']+'/g) || [];
    const sw2 = await runSw(true);
    eq('  (b) sw.js 의 importScripts 목록(순서 그대로)을 실제 파일로 실으면 알림 규칙·엔진이 선다(목록에서 하나 빠지면 빨간불)',
      [list.length >= 5, ['NOTIFY_RULES', 'evaluate', 'noticeFilesForProfile', 'noticeForProfile', 'scopedToProfile'].map((k) => vm.runInContext(`typeof ${k}`, sw2.box)),
        vm.runInContext("typeof NOTIFY_RULES === 'object' && typeof NOTIFY_RULES.shouldSelfUnsubscribe", sw2.box)],
      [true, ['object', 'function', 'function', 'function', 'function'], 'function']);
    eq('  (b) 규칙이 실린 서비스워커도 빈 푸시에 알림 1건(알릴 것 없으면 기본 문구)', [sw2.res, sw2.shown.length], ['resolved', 1]);

    /* ── ⑪ 운영 판 도장 — 저장소에서 고친 서버 코드가 운영에 올라갔는지를 매일 확인이 잡는다 (2026-10-12 알림 재발 수리) ── */
    {
      /* (a) 도장은 묶음 파일 **내용**으로 — import 를 따라가고 · 어느 파일이든 한 글자 바뀌면 다른 도장 · 문서(README)는 안 들어간다 · 줄끝은 무시 */
      const files = { 'w/worker.js': "import { a } from '../shared/g.mjs';\nexport default {};", 'shared/g.mjs': "export const a = 1;", 'w/wrangler.toml': 'name = "x"' };
      const rf = (over = {}) => (f) => { const v = { ...files, ...over }[f]; if (v == null) throw new Error('없는 파일 ' + f); return v; };
      const s0 = buildStamp('w/worker.js', rf(), ['w/wrangler.toml']);
      eq('⑪ (a) 도장 — import 를 따라 묶음 파일을 모은다(worker · 따라간 shared · toml)', bundleFiles('w/worker.js', rf(), ['w/wrangler.toml']), ['shared/g.mjs', 'w/worker.js', 'w/wrangler.toml']);
      eq('  (a) 같은 내용이면 같은 도장 · worker 한 글자 · 따라간 파일 한 글자 · toml 한 글자가 바뀌면 각각 다른 도장 · 줄끝(CR LF)만 다르면 같은 도장',
        [buildStamp('w/worker.js', rf(), ['w/wrangler.toml']) === s0,
          buildStamp('w/worker.js', rf({ 'w/worker.js': files['w/worker.js'] + ' ' }), ['w/wrangler.toml']) === s0,
          buildStamp('w/worker.js', rf({ 'shared/g.mjs': 'export const a = 2;' }), ['w/wrangler.toml']) === s0,
          buildStamp('w/worker.js', rf({ 'w/wrangler.toml': 'name = "y"' }), ['w/wrangler.toml']) === s0,
          buildStamp('w/worker.js', rf({ 'shared/g.mjs': 'export const a = 1;\r\n' }), ['w/wrangler.toml']) === buildStamp('w/worker.js', rf({ 'shared/g.mjs': 'export const a = 1;\n' }), ['w/wrangler.toml']),
          /^[0-9a-f]{12}$/.test(s0)],
        [true, false, false, false, true, true]);
      /* (a') 주석 속 import 예문은 따라가지 않는다(리뷰 — server/README.md 에 그런 글이 있어 worker 주석에 옮겨 적으면 없는 파일에서 넘어진다) ·
         여러 줄 중괄호 import 는 따라간다 · `export default {` 뒤 줄을 건너 아무 따옴표나 잡지 않는다 */
      const tricky = {
        'w/worker.js': "/* 예: import X from '../../nope.js' 꼴 */\n// import Y from './nope2.mjs'\nimport {\n  a,\n  b,\n} from '../shared/g.mjs';\nexport default {\n  x: 1,\n};\n// 뒤 주석 from './nope3.mjs'\nconst u = 'https://x/y';",
        'shared/g.mjs': 'export const a = 1, b = 2;', 'w/wrangler.toml': 'name = "x"',
      };
      eq("  (a') 주석 속 import 예문·주석 줄은 안 따라가고 · 여러 줄 중괄호 import 는 따라간다",
        bundleFiles('w/worker.js', rf(tricky), ['w/wrangler.toml']), ['shared/g.mjs', 'w/worker.js', 'w/wrangler.toml']);
      /* (b) 실제 저장소 — 도장에 worker.js·toml·문지기(guard.mjs)가 들어 있고 · 전부 배포 워크플로가 보는 경로(server/push/·server/shared/) 안이다
         (밖의 파일을 import 하면 그 파일을 고쳐도 배포가 안 걸려 매일 확인이 영영 '옛 판' — 리뷰) · 서버는 /health 에 env.BUILD 를 내보인다(코드 글자 · 어디서나 엄격) */
      const realFiles = bundleFiles();
      eq('  (b) 도장에 든 파일이 전부 push-deploy.yml 의 paths(server/push/ · server/shared/) 안이다',
        realFiles.filter((f) => !/^server\/(push|shared)\//.test(f)), []);
      eq('  (b) 실제 묶음 — worker.js · wrangler.toml · 문지기(server/shared/guard.mjs)가 도장에 든다 · 명령줄 도구가 12자리 도장을 찍는다',
        [realFiles.includes('server/push/worker.js'), realFiles.includes('server/push/wrangler.toml'), realFiles.includes('server/shared/guard.mjs'),
          (() => { const r = spawnSync(process.execPath, ['tools/push-build-stamp.mjs'], { cwd: rootDir, encoding: 'utf8', timeout: 20000 }); return r.status === 0 && /^[0-9a-f]{12}\n$/.test(r.stdout); })()],
        [true, true, true, true]);
      eq('  (b) 서버 /health 가 운영 판 도장(build: env.BUILD)을 내보인다 · wrangler.toml 에 BUILD 를 박아 두지 않는다(박으면 손으로 바꿔야 해 거짓 초록)',
        [/build:\s*env\.BUILD\s*\|\|\s*null/.test(stripComments(read('server/push/worker.js'))), /^\s*BUILD\s*=/m.test(read('server/push/wrangler.toml'))], [true, false]);
      /* (c) 판정 — 도장을 넘기면 운영 build 가 다르거나 없을 때 outdated · 같으면 ok · 안 넘기면(옛 호출) 건너뛴다 · 다른 경보(lastError)가 먼저다 */
      const okB = { ...okJ, build: 'abc123abc123' };
      const pvB = (o, expectBuild) => pushVerdict({ curlOk: true, code: 200, json: { ...okB, ...o }, now: NOW, expectBuild }).verdict;
      eq('  (c) 판정 — 도장 같음 ok · 다름 outdated · 운영에 도장 없음(대시보드로 올린 판) outdated · 도장 안 넘김 ok · 빈칸 넘김 ok · 포기 기록이 있으면 error 가 먼저',
        [pvB({}, 'abc123abc123'), pvB({}, 'ffffffffffff'), pvB({ build: null }, 'abc123abc123'), pvB({ build: null }), pvB({ build: null }, '  '), pvB({ lastError: { at: 1 } }, 'ffffffffffff')],
        ['ok', 'outdated', 'outdated', 'ok', 'ok', 'error']);
      eq('  (c) outdated 문구는 배포 워크플로(push-deploy.yml)로 안내하고 원인을 단정하지 않는다',
        (() => { const w = pushVerdict({ curlOk: true, code: 200, json: { ...okB, build: null }, now: NOW, expectBuild: 'abc123abc123' }).why; return [/push-deploy\.yml/.test(w), /없음/.test(w)]; })(), [true, true]);
      /* (d) 배선 — 매일 확인이 도장을 찍어 넘기고 · 배포 워크플로가 기본 브랜치에서만 · 도장을 --var BUILD 로 올리고 · 올린 뒤 /health 를 읽어 대조하며 · 열쇠가 없으면 경보한다 */
      const pd = readOpt('.github/workflows/push-deploy.yml');
      const pdSteps = stepsOf(pd);
      const pdRun = (id) => ((pdSteps.find((x) => x.id === id) || {}).run || '');
      eqDoc('  (d) 매일 확인(push-health.yml)이 저장소 도장(tools/push-build-stamp.mjs)을 HEALTH_EXPECT_BUILD 로 판정 도구에 넘긴다',
        [/EXPECT=\$\(node tools\/push-build-stamp\.mjs\)/.test(phProbe.run || ''), /HEALTH_EXPECT_BUILD="\$EXPECT" node tools\/push-health-verdict\.mjs/.test(phProbe.run || '')], [true, true]);
      eqDoc('  (d) 배포 경보 라벨은 push-deploy(매일 확인의 push-health 라벨과 다르다 — 같으면 운영이 멀쩡한 날의 매일 확인이 배포 실패 경보를 닫는다) · 넘어짐 알림은 경보 셋이 안 다룬 실패 전부',
        [pdSteps.filter((x) => /alert-issue/.test(x.uses || '') && !/mode: resolve/.test(x.raw || '')).every((x) => /label: push-deploy/.test(x.raw || '')) && pdSteps.some((x) => /label: push-deploy/.test(x.raw || '')),
          pdSteps.some((x) => /robot-down/.test(x.uses || '') && /steps\.deploy\.outcome != 'failure' && steps\.verify\.outcome != 'failure' && steps\.keys\.outputs\.missing != 'true'/.test(x.if || ''))],
        [true, true]);
      eqDoc('  (d) 배포 워크플로(push-deploy.yml) — 기본 브랜치 push(server/push·server/shared)와 버튼 · 체크아웃도 기본 브랜치 고정 · 도장을 --var BUILD 로 올린다 · 올린 뒤 /health build 를 읽어 대조한다 · 열쇠 없음은 경보 이슈 + 실패',
        [/on:\n\s+push:\n\s+branches: \[claude\/nice-heisenberg-WESq5\]\n\s+paths:\n(?:\s+- '[^']+'\n)+/.test(pd) && /- 'server\/push\/\*\*'/.test(pd) && /- 'server\/shared\/\*\*'/.test(pd) && /workflow_dispatch:/.test(pd),
          /ref: claude\/nice-heisenberg-WESq5/.test(pd),
          /npx wrangler deploy --var "BUILD:\$STAMP"/.test(pdRun('deploy')),
          /jq -r '\.build \/\/ empty'/.test(pdRun('verify')) && /if \[ "\$GOT" = "\$STAMP" \]/.test(pdRun('verify')) && /exit 1\s*$/.test(pdRun('verify')),
          /missing=true/.test(pdRun('keys')) && pdSteps.some((x) => /alert-issue/.test(x.uses || '') && /steps\.keys\.outputs\.missing == 'true'/.test(x.if || '')) && pdSteps.some((x) => /^exit 1$/m.test(x.run || '') && /steps\.keys\.outputs\.missing == 'true'/.test(x.if || '')),
          /timeout-minutes:/.test(pd), /concurrency:\n\s+group: push-deploy/.test(pd), /cancel-in-progress: false/.test(pd)],
        [true, true, true, true, true, true, true, true]);
      eqDoc('  (d) 배포 확인 버튼(push-limit-check.yml)도 운영을 두드리지 않고 도장으로 대조한다(틀린 등록 60번 길은 없다)',
        (() => { const t = readOpt('.github/workflows/push-limit-check.yml'); return [/node tools\/push-build-stamp\.mjs/.test(t), /jq -r '\.build \/\/ empty'/.test(t), /seq 1 60/.test(t), /not-a-push-service/.test(t)]; })(), [true, true, false, false]);
    }
  } finally {
    Date.now = realNow;
    globalThis.fetch = realFetch;
  }
}
