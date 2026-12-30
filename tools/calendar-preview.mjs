/* ============================================================
   달력 미리 보기 — 규칙 관문(verify/test-collector.mjs)을 **미래 날짜로** 미리 돌려, 그날이 오면 깨질 검사를 먼저 찾는다
   (2026-12-31 · 표본 속 `12. 30.` 마감 하나 때문에 12월 31일(KST) 하루 동안 로봇 여섯이 규칙 관문에 걸렸고 층2 사냥꾼은 결과를 버렸다.
    같은 날 미래 날짜로 돌려 보니 2027-03-01 부터 깨질 검사 일곱이 더 나왔다 — 관문이 달력을 타는지는 그날이 와야만 보였다)
   ------------------------------------------------------------
   하는 일:
     node tools/calendar-preview.mjs                          오늘에서 21일 뒤·60일 뒤 날짜로 규칙 관문을 돌려 결과를 출력
     node tools/calendar-preview.mjs --days 1,30              며칠 뒤를 볼지 고른다
     node tools/calendar-preview.mjs --check --body <파일>    깨지는 날이 있으면 경보 본문을 파일에 쓰고 GITHUB_OUTPUT 에 bad=<날 수>
   왜 매일 · 왜 두 날짜인가: 하루만 틀리는 고장(12-31 사고)은 **바로 그 날짜**로 돌려야 보인다 → 매일 돌면 모든 날짜를 21일 앞서 한 번씩 밟는다.
     그날부터 쭉 틀리는 고장(3-1 꼴)은 60일 뒤 날짜가 두 달 앞서 잡는다.
   시계: verify/fake-clock.cjs 를 NODE_OPTIONS 로 먼저 실어 관문과 관문이 띄우는 자식 로봇 전부의 '지금'을 옮긴다.
   🔴 조용하면 통과가 아니다 — 가짜 시계가 실제로 먹었는지 먼저 확인하고(안 먹으면 '오늘'로 돌아 틀린 초록불), 끝까지 못 간 실행(시한·오류)과
      아무것도 재지 않은 실행(✓ 줄 없음)은 깨진 것으로 센다.
   🔴 원인을 단정하지 않는다 — 걸린 검사 이름과 재현 명령만 적는다(표본의 날짜일 수도, 로봇의 날짜 읽기일 수도 있다).
   워크플로: .github/workflows/calendar-preview.yml(매일) · 관문: verify/health-gates/ops.mjs 「⑮ 달력 미리 보기」
   ============================================================ */
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const OFFSETS = [21, 60];
export const GATE = 'verify/test-collector.mjs';
const ROOT = fileURLToPath(new URL('../', import.meta.url));
export const CLOCK = fileURLToPath(new URL('../verify/fake-clock.cjs', import.meta.url));
const DAY = 86400000;
const kstToday = () => new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
const shift = (day, n) => new Date(Date.parse(`${day}T00:00:00Z`) + n * DAY).toISOString().slice(0, 10);

/** `--days 21,60` → [21, 60] — 양의 정수만 · 같은 값은 한 번 · 하나도 없으면 던진다(빈 목록으로 조용히 통과하지 않게) */
export function parseOffsets(text) {
  const ns = [...new Set(String(text || '').split(',').map((s) => s.trim()).filter(Boolean).map(Number))];
  if (!ns.length || ns.some((n) => !Number.isInteger(n) || n < 1 || n > 3660)) throw new Error(`--days 는 1 이상의 날 수를 쉼표로(예 21,60) — 받은 값: ${text}`);
  return ns.sort((a, b) => a - b);
}

/** 볼 날짜들 — [{ offset, day }] */
export const previewDays = (today, offsets = OFFSETS) => offsets.map((offset) => ({ offset, day: shift(today, offset) }));

/** 자식 프로세스 환경 — 가짜 시계를 먼저 싣고 그날 정오(KST)로. 이미 있던 NODE_OPTIONS 는 뒤에 둔다 */
export function clockEnv(day, base = process.env) {
  const e = { ...base, HDJ_FAKE_NOW: `${day}T03:00:00Z`, NODE_OPTIONS: `-r "${CLOCK}"${base.NODE_OPTIONS ? ` ${base.NODE_OPTIONS}` : ''}` };
  delete e.DOC_GATES;   // 문서 관문은 로컬·verify-ui 몫 — 로봇이 돌리는 꼴(데이터 관문)로 잰다
  return e;
}

/** 가짜 시계가 실제로 먹는가 — 자식이 보는 오늘(KST)을 돌려준다 */
export function clockSeenBy(day) {
  const r = spawnSync(process.execPath, ['-e', 'process.stdout.write(new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10))'], { encoding: 'utf8', env: clockEnv(day), timeout: 20000 });
  return r.status === 0 ? String(r.stdout || '').trim() : null;
}

/** 관문 출력에서 걸린 검사 이름들 — `✕ 이름` 줄(맨 끝 `✕ 실패 N건` 요약은 뺀다) */
export function failedChecks(out) {
  return String(out || '').split('\n').map((l) => l.match(/^\s*✕\s+(.+?)\s*$/)).filter(Boolean).map((m) => m[1]).filter((t) => !/^실패 \d+건/.test(t));
}

/** 한 날짜의 판정 — { ok, checks, why }. ok 는 '끝까지 갔고(종료 0) · 실제로 쟀고(✓ 줄) · 걸린 검사 없음'일 때만 */
export function judge({ status, signal, out, seen, day }) {
  const checks = failedChecks(out);
  if (seen !== day) return { ok: false, checks: [], why: `가짜 시계가 안 먹었다(자식이 본 오늘: ${seen ?? '못 읽음'}) — 이 날짜로는 재지 못했다` };
  if (status === 0 && !checks.length) {
    if (!/^\s*✓ /m.test(String(out || ''))) return { ok: false, checks: [], why: '관문이 아무것도 재지 않았다(✓ 줄 없음)' };
    return { ok: true, checks: [], why: '' };
  }
  if (checks.length) return { ok: false, checks, why: `걸린 검사 ${checks.length}건` };
  return { ok: false, checks: [], why: `관문이 끝까지 못 갔다(${signal ? `신호 ${signal} — 시한 초과일 수 있음` : `종료 ${status}`} · 걸린 검사 줄 없음)` };
}

/** 그 날짜로 관문을 돌린다 — script 는 관문에서 가짜 관문으로 바꿔 잰다 */
export function runAt(day, { script = GATE, cwd = ROOT, timeoutMs = 9 * 60000 } = {}) {
  const seen = clockSeenBy(day);
  if (seen !== day) return { day, ...judge({ status: null, signal: null, out: '', seen, day }) };
  const r = spawnSync(process.execPath, [script], { cwd, encoding: 'utf8', env: clockEnv(day), timeout: timeoutMs, maxBuffer: 64 * 1024 * 1024 });
  return { day, ...judge({ status: r.status, signal: r.signal, out: `${r.stdout || ''}${r.stderr || ''}`, seen, day }) };
}

/** 경보 본문 — 깨지는 날마다 날짜·며칠 뒤·걸린 검사(최대 8줄)·재현 명령 */
export function alertBody(results, today) {
  const bad = results.filter((r) => !r.ok);
  const lines = [`🗓 **달력 미리 보기** — 오늘(${today})에서 날짜만 앞으로 돌려 규칙 관문(test-collector)을 미리 돌렸더니, **그날이 오면 깨지는 검사**가 있습니다.`, ''];
  for (const r of bad) {
    lines.push(`- **${r.day}** (${r.offset}일 뒤) — ${r.why}`);
    for (const c of r.checks.slice(0, 8)) lines.push(`  - 「${c.length > 140 ? `${c.slice(0, 140)}…` : c}」`);
    if (r.checks.length > 8) lines.push(`  - … 외 ${r.checks.length - 8}건`);
  }
  const first = bad[0];
  lines.push('', '그날이 오면 이 관문을 저장 앞에 두는 로봇(수집·자동 등록·원문 링크 확인·유료 카드 읽기 …)의 저장이 막힙니다(2026-12-31 사고).',
    '원인은 여기서 단정하지 않습니다 — 검사 표본에 날짜·연도가 박힌 것일 수도, 로봇의 날짜 읽기가 그날 틀리는 것일 수도 있습니다.', '');
  if (first) lines.push('재현:', '```', `HDJ_FAKE_NOW=${first.day}T03:00:00Z NODE_OPTIONS="-r ./verify/fake-clock.cjs" node verify/test-collector.mjs`, '```', '');
  lines.push('Claude 세션에 "달력 미리 보기 경보 확인해줘"라고 지시하세요. 고치면 다음 실행이 이 경보를 닫습니다.');
  return `${lines.join('\n')}\n`;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const arg = (name) => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : null; };
  const offsets = arg('--days') ? parseOffsets(arg('--days')) : OFFSETS;
  const today = kstToday();
  const results = [];
  for (const { offset, day } of previewDays(today, offsets)) {
    const t0 = Date.now();
    const r = { offset, ...runAt(day) };
    results.push(r);
    console.log(`${r.ok ? '✓' : '✕'} ${day} (${offset}일 뒤) — ${r.ok ? '규칙 관문 통과' : r.why} · ${Math.round((Date.now() - t0) / 1000)}초`);
    for (const c of r.checks) console.log(`    ✕ ${c}`);
  }
  const bad = results.filter((r) => !r.ok).length;
  if (process.argv.includes('--check')) {
    if (bad && arg('--body')) fs.writeFileSync(arg('--body'), alertBody(results, today));
    if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, `bad=${bad}\n`);
  } else if (bad) {
    console.log(`\n${alertBody(results, today)}`);
  }
  console.log(bad ? `\n✕ 깨지는 날 ${bad}개 (본 날짜 ${results.length}개)` : `\n✓ 본 날짜 ${results.length}개 모두 통과`);
  /* --check 는 결과를 GITHUB_OUTPUT 으로 넘기고 0 으로 끝난다(경보 단계가 연다 · 여기서 빨개지면 '로봇이 넘어졌다'와 섞인다) */
  process.exit(process.argv.includes('--check') ? 0 : (bad ? 1 : 0));
}
