/* 커뮤니티 서버 표 파일 목록 — 손으로 적지 않고 폴더에서 읽는다 (2026-12-07 · 커뮤니티 재설계 R0)
   ─────────────────────────────────────────────────────────────────────
   🔴 예전에는 두 검사가 목록을 손으로 적었다 — verify/verify-social-sql.mjs(진짜 Postgres)와
      verify/test-collector.mjs 「커뮤니티」 ⑥(글자로 보는 뼈대). 재설계가 0014 를 더하는데
      목록을 안 고치면 0014 의 새 함수가 「함수가 전부 권한 목록에」 검사에서 **조용히 빠진다**
      (그 함수에 Supabase 기본값 '모두 실행'이 남아도 초록불이다 — CLAUDE.md 「검사가 조용하면 무력해진 것부터 의심」).
      그래서 두 검사가 이 한 곳을 부른다(베끼지 말 것). 경위: docs/designs/community-research/synthesis.md 5절 「관문 고치기」.

   규칙: supabase/migrations 의 `NNNN_social_*.sql` 중 0009 이후 전부 · 번호 차례.
   ⚠️ 커뮤니티 서버 파일은 이름에 `_social_` 을 넣는다 — 안 넣으면 두 검사가 그 파일을 못 본다. */
import { readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const SOCIAL_MIG_RE = /^(\d{4})_social_[a-z0-9_]+\.sql$/;
export const SOCIAL_MIG_FIRST = 9;
const DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'supabase', 'migrations');

/** 커뮤니티 서버 표 파일 이름들(번호 차례). dir 을 주면 그 폴더를 읽는다(검사가 가짜 폴더로 자기를 재 볼 때). */
export function socialMigrations(dir = DIR) {
  return readdirSync(dir)
    .filter((f) => { const m = f.match(SOCIAL_MIG_RE); return !!m && Number(m[1]) >= SOCIAL_MIG_FIRST; })
    .sort();
}

/** 파일 글자들(주석을 걷은 것)에서 권한 목록(학생용 · 창용 · 서버용) 밖에 남은 함수 이름 — 두 검사가 같은 잣대로 센다. */
export function unlistedFunctions(texts) {
  const noCmt = texts.map((x) => x.replace(/--[^\n]*/g, ''));
  const lists = (re) => noCmt.flatMap((x) => { const m = x.match(re); return m ? [...m[1].matchAll(/'([a-z_0-9]+)'/g)].map((y) => y[1]) : []; });
  const listed = new Set([...lists(/client_fns text\[\] := array\[([^\]]+)\]/), ...lists(/view_fns text\[\] := array\[([^\]]*)\]/), ...lists(/server_fns text\[\] := array\[([^\]]+)\]/)]);
  const fns = [...new Set(noCmt.flatMap((x) => [...x.matchAll(/create or replace function public\.([a-z_0-9]+)\(/g)].map((m) => m[1])))];
  return { fns, unlisted: fns.filter((f) => !listed.has(f)) };
}
