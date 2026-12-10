/* 7번 화면 점검 기록 (2026-12-11 개발자 지시 — *"점검에서 고친건 메인에 반영하고 관리자 페이지에 이를 기록해두는걸로"*)
   예약 세션(hdj-screen-review)이 하루 점검을 마치면 한 번 부른다 → collector/screen-review.json → 관리자 「로봇」 탭 「화면 점검 기록」.
     node tools/screen-review-log.mjs <기록.json>      (파일 하나 = 하루 기록 하나 · 같은 날짜가 있으면 새것으로 바꾼다)
   꼴: { "at": "2026-12-11", "seen": ["공고 이름", …], "fixed": [{ "t": "화면에 어떻게 보였나", "why": "확인한 원인", "how": "어떻게 고쳤나" }],
         "ask": ["개발자가 정할 것"], "missed": ["못 본 것"] }
   🔴 여기 실린 글은 사람이 읽는 보고다 — 꼴이 틀리면 적지 않고 멈춘다(반쪽 기록이 '문제 없음'으로 읽힌다). 학생 앱은 이 파일을 받지 않는다. */
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';

const FILE = 'collector/screen-review.json';
const KEEP = 120;   // 넉 달치 — 더 옛것은 git 에 있다

const text = (v) => typeof v === 'string' && v.trim().length > 0;
export function problemsOf(r) {
  const p = [];
  if (!r || typeof r !== 'object' || Array.isArray(r)) return ['기록이 한 덩어리가 아님'];
  if (!/^\d{4}-\d{2}-\d{2}$/.test(r.at || '') || Number.isNaN(Date.parse(r.at))) p.push('at 은 2026-12-11 꼴');
  for (const k of ['seen', 'ask', 'missed']) if (!Array.isArray(r[k]) || !r[k].every(text)) p.push(`${k} 는 글 목록(없으면 빈 목록)`);
  if (!Array.isArray(r.fixed) || !r.fixed.every((f) => f && text(f.t) && text(f.why) && text(f.how))) p.push('fixed 는 { t, why, how } 목록 — 셋 다 적는다');
  return p;
}
export function addRecord(doc, r) {
  const { at, seen, fixed, ask, missed } = r;
  const items = ((doc && doc.items) || []).filter((x) => x.at !== at).concat({ at, seen, fixed, ask, missed });
  return { v: 1, items: items.sort((a, b) => a.at.localeCompare(b.at)).slice(-KEEP) };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const add = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
  if (![].concat(add).length) { console.error('✕ 적을 기록이 없습니다'); process.exit(1); }
  let doc = { v: 1, items: [] };
  if (fs.existsSync(FILE)) doc = JSON.parse(fs.readFileSync(FILE, 'utf8'));   // 못 읽으면 던진다 — 빈 것으로 덮어쓰면 지난 기록이 사라진다
  for (const r of [].concat(add)) {
    const p = problemsOf(r);
    if (p.length) { console.error(`✕ 적지 않았습니다 (${(r && r.at) || '날짜 없음'}) — ${p.join(' · ')}`); process.exit(1); }
    if (doc.items.some((x) => x.at === r.at)) console.log(`↻ ${r.at} 기록이 이미 있어 새것으로 바꿉니다 — 앞서 적은 것도 함께 들어 있는지 보세요`);
    doc = addRecord(doc, r);
  }
  fs.writeFileSync(FILE, `${JSON.stringify(doc, null, 1)}\n`);
  console.log(`✅ 화면 점검 기록 ${doc.items.length}일치 — ${FILE}`);
}
