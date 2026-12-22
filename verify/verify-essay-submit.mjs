/* ============================================================
   제출 전 점검표 검사 — '제출 가능'의 선이 실제로 그어지는가

   실행:  node verify/verify-essay-submit.mjs        (브라우저·서버·돈 불필요)

   설계: docs/designs/essay-submit-ready.md 1순위.
   판정 원본은 essay-submit-check.js 한 곳 — 이 검사가 그 함수를 그대로 돌려 본다.

   🔴 이 검사가 지키는 것
   ① 막을 것을 실제로 막는가 — 빈칸 `[ ]`·블라인드 공고의 학교명이 있으면
      submittable=false 여야 한다(그대로 내면 학생이 손해 본다).
   ② 제안(warn)은 막지 않는가 — 분량·문체·재단정렬·직접이야기는 submittable 을 안 내린다.
   ③ 지어내지 않는가 — 공고가 안 밝힌 것(focus 없음)·블라인드 아님이면 그 줄이 아예 없다.
   ============================================================ */
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const {
  essaySubmitChecklist, essayCountBlanks, essayStyleMixed,
  essaySchoolLeak, essayFocusMissing, essayParticle, essayMaybeBlankTokens,
} = require('../essay-submit-check.js');

let pass = 0, fail = 0;
const ok = (cond, name, extra) => {
  if (cond) { pass++; console.log(`  ✓ ${name}`); }
  else { fail++; console.log(`  ✗ ${name}${extra ? '\n      ' + extra : ''}`); }
};
const head = (s) => console.log(`\n[${s}]`);

/* 한 칸 재료의 기본형 — 필요한 것만 덮어쓴다 */
const field = (over = {}) => Object.assign({
  label: '지원 동기', text: '', blind: false, schoolTerms: [],
  focus: [], lengthWarn: false, ownWarn: false,
}, over);

head('1) 빈칸 [ ] 세기');
ok(essayCountBlanks('앞 [ ] 뒤') === 1, '[ ] 하나를 센다');
ok(essayCountBlanks('[]와 [   ]') === 2, '[] 와 [   ] 를 모두 센다');
/* 🔴 이름 붙은 자리 표시도 빈칸이다 (2026-08-29 · 되돌리지 말 것).
   첫 판은 `[]`·`[ ]` 만 셌는데, **초안 서버가 실제로 만드는 것은 이름 붙은 자리**다:
     · server/essay/worker.js:60 프롬프트의 예시 자체가 `"[봉사 기관명]에서 활동하며"`
     · verify/verify-essay-guard.mjs:95 의 통과 예시도 `[봉사 기관명]`
   그래서 빈 대괄호만 세면 **관문이 가장 흔한 진짜 경우를 그냥 통과시킨다** —
   학생이 `[봉사 기관명]` 이 박힌 문서를 그대로 제출하게 된다. 1순위가 막으려던 사고가
   바로 이것이라 관문이 무의미해진다. */
ok(essayCountBlanks('[봉사 기관명]에서 활동하며') === 1, '🔴 이름 붙은 자리 표시 [봉사 기관명] 도 빈칸이다');
ok(essayCountBlanks('[기관명]과 [활동 시간]') === 2, '이름 붙은 자리 표시를 여러 개 센다');
/* 숫자가 든 대괄호는 인용·붙임 표기다 — 자리 표시가 아니다(멀쩡한 글을 막으면 안 된다) */
ok(essayCountBlanks('붙임 문서[붙임2]를 참고') === 0, '숫자가 든 대괄호는 빈칸이 아니다 (붙임2)');
ok(essayCountBlanks('영문 [note] 표기') === 0, '한글이 없는 대괄호는 빈칸이 아니다');
ok(essayCountBlanks('[열두 자가 넘는 아주 긴 대괄호 내용입니다]') === 0, '너무 긴 대괄호는 자리 표시가 아니다');
/* 🔴 소제목을 자리 표시로 오해하면 멀쩡한 자소서가 막힌다 (2026-08-29 코드 리뷰 지적).
   자소서는 `[성장 과정]` 처럼 대괄호 소제목을 쓰는 것이 흔하다. 가르는 잣대는
   '빠진 정보를 가리키는 낱말로 끝나는가'다(기관명·시간·날짜 …). */
ok(essayCountBlanks('[성장 과정] 저는 어려서부터 성실했습니다') === 0, '🔴 소제목 [성장 과정] 은 막지 않는다');
ok(essayCountBlanks('[지원 동기]') === 0, '소제목 [지원 동기] 는 막지 않는다');
ok(essayCountBlanks('[학업 계획]') === 0, '소제목 [학업 계획] 은 막지 않는다');
ok(essayCountBlanks('[활동 시간]을 채워 주세요') === 1, '[활동 시간] 은 자리 표시다');
ok(essayMaybeBlankTokens('[성장 과정] 저는')[0] === '[성장 과정]', '소제목은 짚어는 준다(warn)');
{
  const r = essaySubmitChecklist({ fields: [field({ text: '[성장 과정] 저는 어려서부터 성실하게 살아 왔습니다.' })] });
  const b = r.items.find((i) => i.id === 'blank');
  ok(b && b.status === 'warn', '소제목만 있으면 block 이 아니라 warn');
  ok(r.submittable === true, '🔴 소제목이 있다고 제출을 막지 않는다');
}

head('2) 문체 혼용');
ok(essayStyleMixed('열심히 했습니다. 앞으로도 잘할게요.') === true, '합니다체+해요체가 섞이면 잡는다');
ok(essayStyleMixed('열심히 했습니다. 앞으로도 잘하겠습니다.') === false, '합니다체만이면 안 잡는다');
ok(essayStyleMixed('열심히 했어요. 앞으로도 잘할게요.') === false, '해요체만이면 안 잡는다');
ok(essayStyleMixed('') === false, '빈 글은 혼용이 아니다');
/* 🔴 요-끝 명사(중요/필요…)가 문장 끝에 와도 해요체로 오해하지 않는다(코드 리뷰 지적).
   '중요.'·'필요.'는 형식체 글에도 나오는데, 빼지 않으면 문체 혼용 경고가 잘못 뜬다. */
ok(essayStyleMixed('저는 끝까지 해냈습니다. 무엇보다 꾸준함이 중요.') === false,
  '형식체 + 요-끝 명사(중요)는 혼용이 아니다');
ok(essayStyleMixed('열심히 준비했습니다. 그래서 자신 있게 지원해요.') === true,
  '형식체 + 진짜 해요체(지원해요)는 혼용으로 잡는다');

head('3) 블라인드 유출 — 학교명·별칭');
/* 🔴 확신할 수 있는 것만 막는다 (2026-08-29 코드 리뷰로 전면 수정).
   짧은 별칭을 열거해 빼는 방식은 실제 별칭표에서 7개를 놓쳐 **멀쩡한 문장을 막고 있었다**
   ('아주 오랜'·'중대한'·'이대로'·'숙명처럼'·'한동안'·'부대끼며'·'성대하게'). */
ok(essaySchoolLeak('저는 한국외국어대학교에서 공부했습니다', ['한국외국어대학교', '외대']).sure[0] === '한국외국어대학교',
  '정식 명칭은 막는다(block)');
ok(essaySchoolLeak('저는 외대에서 공부했습니다', ['한국외국어대학교', '외대']).unsure[0] === '외대',
  '짧은 별칭 "외대"는 짚어만 준다(warn) — "해외대학"과 겹친다');
ok(essaySchoolLeak('저는 외대에서 공부했습니다', ['한국외국어대학교', '외대']).sure.length === 0,
  '짧은 별칭으로는 막지 않는다');
{
  const r = essaySchoolLeak('전공 수업을 열심히 들었습니다', ['한국외국어대학교', '외대']);
  ok(r.sure.length === 0 && r.unsure.length === 0, '학교 이름이 없으면 둘 다 빈 배열');
}
/* 🔴 실제 별칭표에서 나온 오탐 — block 으로 가면 안 되는 흔한 낱말들 */
for (const [txt, alias] of [['아주 오랜 시간 준비했습니다', '아주'], ['중대한 결정을 내렸습니다', '중대'],
  ['이대로 포기할 수 없었습니다', '이대'], ['숙명처럼 느껴졌습니다', '숙명'],
  ['한동안 힘들었습니다', '한동'], ['부대끼며 배웠습니다', '부대'], ['성대하게 치러졌습니다', '성대']]) {
  ok(essaySchoolLeak(txt, [alias]).sure.length === 0, `'${txt}' 를 막지 않는다 (${alias})`);
}
ok(essaySchoolLeak('오래도록 고대하던 꿈을 이뤘습니다', ['고려대학교', '고대']).sure.length === 0,
  "'고대하던'을 학교(고대)로 오해해 막지 않는다");

head('4) 재단 정렬 — foundationFocus 반영');
{
  const focus = [{ say: '나눔과 사회 기여', re: /나눔|봉사|사회\s*공헌/ }];
  ok(JSON.stringify(essayFocusMissing('평소 봉사를 이어 왔습니다', focus)) === '[]',
    '재단이 보는 것이 글에 있으면 빠진 것 없음([])');
  ok(essayFocusMissing('성적을 관리했습니다', focus)[0] === '나눔과 사회 기여',
    '없으면 빠진 항목을 돌려준다');
  ok(essayFocusMissing('아무 글', []) === null, '공고가 밝힌 것이 없으면 판정 안 함(null)');
}

head('5) 점검표 조립 — 막을 것을 막는가');
{
  const r = essaySubmitChecklist({ fields: [field({ text: '가정 형편이 [ ] 어려워' })] });
  const blank = r.items.find((i) => i.id === 'blank');
  ok(blank && blank.status === 'block', '빈칸 [ ] 이 있으면 block');
  /* 🔴 무엇을 찾아야 할지 알려 준다 — 이름 붙은 자리라 '[ ]가 있어요'로는 못 찾는다 */
  {
    const r2 = essaySubmitChecklist({ fields: [field({ text: '[봉사 기관명]에서 활동했습니다.' })] });
    const b2 = r2.items.find((i) => i.id === 'blank');
    ok(b2 && b2.status === 'block', '이름 붙은 자리도 block 이다');
    ok(b2 && b2.detail.includes('[봉사 기관명]'), '찾은 자리를 그대로 보여 준다');
    ok(r2.submittable === false, '이름 붙은 자리가 있으면 제출 불가');
  }
  ok(r.submittable === false, '① 빈칸이 있으면 제출 불가(submittable=false)');
}
{
  const r = essaySubmitChecklist({ fields: [
    field({ blind: true, schoolTerms: ['한국외국어대학교', '외대'],
      text: '저는 한국외국어대학교 학생으로서 열심히 했습니다' }),
  ] });
  const b = r.items.find((i) => i.id === 'blind');
  ok(b && b.status === 'block', '블라인드 공고에 정식 명칭이 남으면 block');
  ok(r.submittable === false, '① 블라인드 유출이면 제출 불가');
}
{
  /* 짧은 별칭은 흔한 낱말과 겹치므로 막지 않고 짚어만 준다 — 제출은 된다 */
  const r = essaySubmitChecklist({ fields: [
    field({ blind: true, schoolTerms: ['한국외국어대학교', '외대'], text: '저는 외대에서 열심히 했습니다' }),
  ] });
  const b = r.items.find((i) => i.id === 'blind');
  ok(b && b.status === 'warn', '짧은 별칭은 warn 이다 (block 아님)');
  ok(r.submittable === true, '짧은 별칭만으로는 제출을 막지 않는다');
}
{
  /* 🔴 확인하지 않은 것을 확인했다고 말하지 않는다 (코드 리뷰 지적) */
  const r = essaySubmitChecklist({ fields: [field({ blind: true, schoolTerms: ['한국외국어대학교'], text: '' })] });
  const rows = ['blind', 'style', 'own'].map((id) => r.items.find((i) => i.id === id));
  ok(rows.every((x) => x && x.status === 'warn' && /확인하지 못했어요/.test(x.detail)),
    '빈 글에는 "담겨 있어요/통일돼 있어요"라고 말하지 않는다');
  ok(r.allPass === false, '빈 글은 제출 가능 ✅ 이 아니다');
}
{
  /* 블라인드 아님 → 블라인드 줄이 아예 없다(지어내지 않는다) */
  const r = essaySubmitChecklist({ fields: [field({ text: '깨끗한 글입니다' })] });
  ok(!r.items.some((i) => i.id === 'blind'), '③ 블라인드 공고가 아니면 블라인드 줄이 없다');
}

head('6) 제안(warn)은 제출을 막지 않는가');
{
  const r = essaySubmitChecklist({ fields: [field({
    lengthWarn: true, ownWarn: true,
    text: '봉사도 했고 잘했습니다',
    focus: [{ say: '이공계 전공 역량', re: /이공|공학|과학/ }],   // 글에 없음 → focus warn
  })] });
  ok(r.submittable === true, '② 분량·직접이야기·재단정렬은 제출을 막지 않는다');
  ok(r.items.find((i) => i.id === 'length').status === 'warn', '분량이 warn 으로 뜬다');
  ok(r.items.find((i) => i.id === 'own').status === 'warn', '직접 이야기 없음이 warn');
  ok(r.items.find((i) => i.id === 'focus').status === 'warn', '재단 정렬 빠짐이 warn');
  ok(r.allPass === false, 'warn 이 있으면 allPass=false');
}

head('6-1) 직접 친 한 줄이 아예 없으면 ✓ 를 내지 않는다 (2026-12-22)');
{
  /* 🔴 확인하지 않은 것을 확인했다고 말하지 않는다(함정 ③과 같은 뿌리). essay-quality 의 usesOwnMaterial 은 학생이 친 낱말이
     0개면 대 볼 것이 없어 경고를 안 낸다 → 키워드만 고른 초안에도 「✓ 직접 쓴 이야기」가 떴다(89b149a81 판은 「담겨 있어요」까지).
     칸 재료 ownNone(essay.js essaySubmitFields 가 채운다)을 받아 warn 으로 — 없다고 단정하지는 않는다(손으로 다 썼을 수도 있다). */
  const text = '봉사를 2년 넘게 이어 오며 배운 것을 앞으로도 이어 가겠습니다';
  const focus = [{ say: '나눔과 사회 기여', re: /나눔|봉사/ }];
  const none = essaySubmitChecklist({ fields: [field({ text, focus, ownNone: true })] });
  const own = none.items.find((i) => i.id === 'own');
  ok(own && own.status === 'warn', '직접 친 한 줄이 없는 칸 → 「직접 쓴 이야기 담기」가 ✓ 가 아니라 △', JSON.stringify(own));
  ok(own && /확인하지 못했어요/.test(own.detail) && !/담겨 있어요/.test(own.detail), '  없다고 단정하지 않고 확인하지 못했다고만 말한다', own && own.detail);
  ok(none.allPass === false && none.submittable === true, '  「제출 가능」 배지가 아니다 · 막지는 않는다(warn)');
  const some = essaySubmitChecklist({ fields: [field({ text, focus, ownNone: false })] });
  ok(some.allPass === true, '  직접 친 한 줄이 있고 반영도 됐으면(ownWarn 없음) 그대로 ✓ — 아래 7) 과 같다');
  const both = essaySubmitChecklist({ fields: [field({ label: '지원 동기', text, ownWarn: true }), field({ label: '학업 계획', text, ownNone: true })] });
  ok(/지원 동기 칸에 직접 쓴 한 줄을 넣어 주세요/.test(both.items.find((i) => i.id === 'own').detail),
    '  반영 안 된 칸(ownWarn)이 있으면 그 말이 먼저다(할 일이 분명한 쪽)');
  /* 화면이 이 재료를 실제로 채우는가 — 붙이는 것을 빠뜨리면 위 순수 검사는 조용히 통과한다 */
  const essaySrc = (await import('node:fs')).readFileSync(new URL('../essay.js', import.meta.url), 'utf8');
  const fieldsFn = (essaySrc.match(/^function essaySubmitFields\([\s\S]*?^\}/m) || [''])[0];
  ok(/ownNone:\s*!essayAskAnswers\(f\.id\)\.some\(\(a\) => a\.own\)/.test(fieldsFn),
    '  essay.js essaySubmitFields 가 칸마다 ownNone(직접 친 한 줄 없음)을 채운다');
}

head('7) 전부 통과 — 제출 가능');
{
  const r = essaySubmitChecklist({ fields: [field({
    text: '봉사를 2년 넘게 이어 오며 배운 것을 앞으로도 이어 가겠습니다',
    focus: [{ say: '나눔과 사회 기여', re: /나눔|봉사/ }],
  })] });
  ok(r.allPass === true, '막을 것·제안 모두 없으면 allPass=true (제출 가능 ✅)');
  ok(r.submittable === true, 'submittable=true');
}

head('8) 빈 자소서는 제출 가능이 아니다 (분량 줄이 잡는다)');
{
  const r = essaySubmitChecklist({ fields: [field({ text: '' })] });
  const len = r.items.find((i) => i.id === 'length');
  ok(len && len.status === 'warn', '빈 칸이면 분량 줄이 warn (essay-quality 가 빈 글을 통과시켜도)');
  ok(r.allPass === false, '빈 자소서는 allPass=false — "제출 가능 ✅"이 안 뜬다');
  ok(r.submittable === true, '다만 막지는 않는다 — 손으로 채울 수도 있으니(warn)');
}

head('9) 빈 입력에도 안 죽는다');
{
  const r = essaySubmitChecklist({ fields: [] });
  ok(r && Array.isArray(r.items), '필드가 없어도 결과 객체를 돌려준다');
}

head('10) 조사 — 문장이 어색하지 않은가');
/* '국제 역량를 봐요' 처럼 나오던 것 (2026-08-29). 받침을 보고 고른다. */
ok(essayParticle('국제 역량', '을', '를') === '을', '받침 있는 낱말에는 을');
ok(essayParticle('나눔과 사회 기여', '을', '를') === '를', '받침 없는 낱말에는 를');
ok(essayParticle('[봉사 기관명]', '을', '를') === '을', '대괄호로 끝나도 마지막 한글로 고른다');
ok(essayParticle('note', '을', '를') === '를', '한글이 없으면 받침 없는 쪽');
{
  const r = essaySubmitChecklist({ fields: [field({
    focus: [{ say: '국제 역량', re: /글로벌|해외|국제/ }], text: '가정 형편이 어려워 학업을 이어 왔습니다.' })] });
  const f = r.items.find((i) => i.id === 'focus');
  ok(f && f.detail.includes("'국제 역량'을 봐요"), '재단 정렬 문구의 조사가 맞다');
}

console.log(`\n${fail ? '✗' : '✓'} 통과 ${pass} · 실패 ${fail}`);
process.exit(fail ? 1 : 0);
