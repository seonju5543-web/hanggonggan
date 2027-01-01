/* ============================================================
   막힌 게시판 중계 — 로봇 쪽 연결부 **한 곳** (2027-01-01 · 서버는 server/relay/worker.js)

   GitHub 서버에서만 연결이 안 되는 사이트(server/relay/hosts.json)는 우리 Cloudflare 서버를 거쳐 받는다.
   열쇠(RELAY_KEY)가 없으면 — 한국의 개발자 컴퓨터처럼 — 예전대로 직접 받는다. 목록 밖 사이트·POST 는 늘 직접.
   🔴 중계가 스스로 한 답(열쇠 틀림·목록 밖·거기서도 못 닿음)을 학교의 답으로 적지 않는다 — 'x-relay: upstream' 이 없으면 오류로 던진다.

   확인: RELAY_KEY=… node collector/relay.mjs --check   (목록의 사이트마다 우리가 수집하는 게시판 하나를 중계로 한 번 받아 본다)
   ============================================================ */
import fs from 'node:fs';
import { FETCH_HEADERS } from './http-headers.mjs';

/* 목록은 처음 쓸 때 읽는다 — 불러오는 순간 읽으면, collector/ 만 복사해 로봇을 돌리는 관문의 임시 폴더(server/ 가 없다)에서
   이 파일을 거치는 로봇이 전부 넘어진다(2027-01-01 첫 관문 실행에서 실제로 넘어졌다). 목록이 없으면 중계 없이 직접 받는다
   (진짜 저장소에서 목록이 사라지면 관문 「막힌 게시판 중계」가 잡는다). */
let CFG = null;
function cfg() {
  if (!CFG) {
    try { CFG = JSON.parse(fs.readFileSync(new URL('../server/relay/hosts.json', import.meta.url), 'utf8')); } catch { CFG = { url: '', hosts: [] }; }
  }
  return CFG;
}
export const relayHosts = () => cfg().hosts.map((h) => h.host);

/* 이 주소를 중계로 받을 때의 요청 주소 — 중계를 안 쓰는 경우는 null */
export function viaRelay(url, init = {}, env = process.env) {
  if (!env.RELAY_KEY || init.body || (init.method && init.method !== 'GET')) return null;
  let u;
  try { u = new URL(url); } catch { return null; }
  if (u.protocol !== 'https:' || !relayHosts().includes(u.hostname)) return null;
  return `${cfg().url}?u=${encodeURIComponent(u.href)}`;
}

/* fetch 와 같은 꼴 — 목록의 사이트만 중계로 돌린다 */
export async function relayFetch(url, init = {}, env = process.env, fetchImpl = fetch) {
  const via = viaRelay(url, init, env);
  if (!via) return fetchImpl(url, init);
  const res = await fetchImpl(via, { ...init, redirect: 'follow', headers: { ...(init.headers || {}), 'X-Relay-Key': env.RELAY_KEY } });
  if (res.headers.get('x-relay') !== 'upstream') {
    const why = (await res.text().catch(() => '')).slice(0, 60);
    throw new Error(`중계 서버 오류 (HTTP ${res.status}${why ? ` · ${why}` : ''})`);
  }
  return res;
}

/* --check: 목록의 사이트마다 게시판 하나를 중계로 받아 본다(배포 뒤 시험 · 사이트마다 한 번만 두드린다) */
if (process.argv[1] && import.meta.url === new URL(`file://${process.argv[1]}`).href && process.argv.includes('--check')) {
  const read = (f) => JSON.parse(fs.readFileSync(new URL(f, import.meta.url), 'utf8'));
  const boards = [...read('./schools.json').schools, ...read('./external-sources.json').sources].map((s) => s.boardUrl).filter(Boolean);
  if (!process.env.RELAY_KEY) { console.log('✕ RELAY_KEY 가 없습니다 — 중계를 거치지 않으면 시험이 아닙니다'); process.exit(1); }
  let bad = 0;
  for (const host of relayHosts()) {
    const board = boards.find((b) => { try { return new URL(b).hostname === host; } catch { return false; } });
    if (!board) { console.log(`✕ ${host} — 이 사이트의 게시판이 수집 목록에 없습니다`); bad += 1; continue; }
    try {
      const res = await relayFetch(board, { headers: FETCH_HEADERS, signal: AbortSignal.timeout(20000) });
      const html = await res.text();
      const title = ((html.match(/<title[^>]*>([^<]*)/i) || [])[1] || '').replace(/\s+/g, ' ').trim().slice(0, 60);
      const ok = res.ok && html.length > 2000;
      if (!ok) bad += 1;
      console.log(`${ok ? '✓' : '✕'} ${host} — HTTP ${res.status} · ${html.length}자 · 화면 제목: ${title || '(없음)'} · 중계가 돈 곳(cf-placement): ${res.headers.get('cf-placement') || '표시 없음'}`);
    } catch (e) { bad += 1; console.log(`✕ ${host} — ${e.message || e.name}`); }
  }
  console.log(bad ? `\n✕ ${bad}곳을 중계로도 받지 못했습니다` : '\n✓ 목록의 사이트를 전부 중계로 받았습니다');
  process.exit(bad ? 1 : 0);
}
