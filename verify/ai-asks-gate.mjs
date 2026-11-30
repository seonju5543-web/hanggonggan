/* ■ AI 클릭 질문 (6-2 · 2026-11-30 개발자 지시 · 설계 docs/designs/ai-click-questions.md)
   6번 최종 검토 AI 가 공고마다 자격 줄별 클릭 질문(asks)과 자체 제작 문서 뼈대(aiDoc)를 함께 낸다 — 받는 정리는 collector/ai-asks.mjs 한 곳.
   test-collector 가 부르고(aiAsksGate(eq)), 따로도 돈다: node verify/ai-asks-gate.mjs (인터넷·돈 없음) */
import { fileURLToPath } from 'node:url';

export async function aiAsksGate(eq) {
  console.log('\n■ AI 클릭 질문 — 받기 (6번 답의 asks·aiDoc · collector/ai-asks.mjs)');
  const A = await import('../collector/ai-asks.mjs').catch((e) => ({ loadError: e.message }));
  eq('ai-asks.mjs 를 불러온다', A.loadError || 'ok', 'ok');
  if (A.loadError) return;
  const src = '지원자격\n1. 직전 학기 12학점 이상 이수한 자\n2. 기숙사 재사생(본교 생활관 거주자)';
  const lines = ['직전 학기 12학점 이상 이수한 자', '기숙사 재사생(본교 생활관 거주자)'];
  const raw = [
    { line: '직전 학기  12학점 이상 이수한 자', q: '직전 학기에 12학점 이상 들었나요?', options: [{ label: '예', verdict: 'yes' }, { label: '아니요', verdict: 'no' }], fact: '', quote: '직전 학기 12학점 이상 이수한 자' },
    { line: '없는 줄', q: 'x', options: [{ label: '예', verdict: 'yes' }, { label: '아니요', verdict: 'no' }], fact: '', quote: '지원자격 1. 직전' },
    { line: '기숙사 재사생(본교 생활관 거주자)', q: '기숙사에 사나요?', options: [{ label: '예', verdict: 'yes' }, { label: '아니요', verdict: 'unknown' }], fact: 'trait:dorm', quote: '원문에 없는 문장입니다' },
    { line: '기숙사 재사생(본교 생활관 거주자)', q: '기숙사에 사나요?', options: [{ label: '예', verdict: 'yes' }], fact: '', quote: '기숙사 재사생(본교 생활관 거주자)' },
  ];
  const got = A.asksOf(raw, { lines, source: src, traitKeys: ['dorm'] });
  eq('카드 줄·원문 근거가 맞는 질문만 · 보기 2개 미만은 버린다 · 「잘 모르겠어요」(unknown)는 늘 끝에 · 줄 글자는 카드 줄 그대로',
    got.map((a) => [a.line, a.options.map((o) => o.verdict), a.fact]), [['직전 학기 12학점 이상 이수한 자', ['yes', 'no', 'unknown'], null]]);
  eq('  모르는 처지 열쇠는 처지 연결만 떼고 질문은 살린다',
    A.asksOf([{ ...raw[2], quote: '기숙사 재사생(본교 생활관 거주자)', fact: 'trait:nope' }], { lines, source: src, traitKeys: ['dorm'] }).map((a) => a.fact), [null]);
  const fact = A.asksOf([{ ...raw[2], quote: '기숙사 재사생(본교 생활관 거주자)' }], { lines, source: src, traitKeys: ['dorm'] })[0] || {};
  eq('  처지 질문은 보기를 예·아니요·잘 모르겠어요 셋으로 맞춘다(학생은 앱 표준 질문에 답한다) · AI 가 정한 이 줄의 판정은 그대로',
    [fact.fact, (fact.options || []).map((o) => [o.label, o.verdict])], ['trait:dorm', [['예', 'yes'], ['아니요', 'unknown'], ['잘 모르겠어요', 'unknown']]]);
  eq('  🔴 「잘 모르겠어요」 보기를 AI 가 yes·no 로 적어도 unknown 으로 · 모르는 판정 값의 보기는 버린다',
    A.asksOf([{ ...raw[0], options: [{ label: '예', verdict: 'yes' }, { label: '아니요', verdict: 'no' }, { label: '잘 모르겠어요', verdict: 'no' }, { label: '글쎄', verdict: 'maybe' }] }], { lines, source: src, traitKeys: [] })[0].options.map((o) => [o.label, o.verdict]),
    [['예', 'yes'], ['아니요', 'no'], ['잘 모르겠어요', 'unknown']]);
  eq('  근거 문장이 8자보다 짧으면 버린다(우연히 맞는 짧은 낱말)', A.asksOf([{ ...raw[0], quote: '12학점' }], { lines, source: src, traitKeys: [] }).length, 0);
  eq('  같은 줄의 질문은 하나만 · 배열이 아니면 빈 목록', [A.asksOf([raw[0], raw[0]], { lines, source: src, traitKeys: [] }).length, A.asksOf(null, { lines, source: src }).length], [1, 0]);
  eq('aiDoc — 근거 없는 절·모르는 profile 열쇠·범위 밖 ask 번호는 버린다(빈칸은 남고 채울 곳만 없앤다) · 절이 없으면 null', [
    A.aiDocOf({ sections: [{ title: '수학 계획', guide: '…', quote: '직전 학기 12학점 이상', blanks: [{ label: '학번', fill: 'profile:studentId' }, { label: 'x', fill: 'profile:nope' }, { label: 'y', fill: 'ask:5' }, { label: 'z', fill: 'ask:0' }] }] }, { source: src, asksLen: 1, profileKeys: ['studentId'] }).sections[0].blanks.map((b) => b.fill),
    A.aiDocOf({ sections: [{ title: 't', guide: 'g', quote: '원문에 없음', blanks: [] }] }, { source: src, asksLen: 1, profileKeys: [] }),
    A.aiDocOf({ sections: [] }, { source: src }), A.aiDocOf(null, { source: src }),
  ], [['profile:studentId', null, null, 'ask:0'], null, null, null]);
  eq('  normLine — 공백만 접는다', A.normLine('  가 \n 나\t다 '), '가 나 다');

  /* applyReview 배선 — 카드 항목에 asks·aiDoc 이 실린다 */
  const FR = await import('../collector/final-review.mjs');
  const it = { id: 'a', name: '시험 장학금', amountValue: 0 };
  const parts = [{ label: '게시판 본문', text: src }];
  const entry = { title: '시험 장학금', host: '재단', eligibility: lines, excludes: [], priority: [], amount: [], apply: [], documents: [], notes: [], multi: false, head: 0, deadline: null, hash: 'h4', readAt: '2026-11-20', asks: [{ line: 'x' }], aiDoc: { sections: [] } };
  const out = { title: '시험 장학금', host: '재단', eligibility: lines, excludes: [], priority: [], amount: [], apply: [], documents: [], notes: [], multi: false, unreadable: false,
    deadline: { date: '', quote: '' }, attachments: [], pdfs: [], summary: '고친 것 없음' };
  const withAsks = FR.applyReview({ it, parts, entry, out: { ...out, asks: [raw[0]], aiDoc: { sections: [{ title: '수학 계획', guide: '쓸 것', quote: '직전 학기 12학점 이상', blanks: [] }] } }, today: '2026-11-30' }).entry;
  const none = FR.applyReview({ it, parts, entry, out, today: '2026-11-30' }).entry;
  const unread = FR.applyReview({ it, parts, entry, out: { ...out, unreadable: true }, today: '2026-11-30' }).entry;
  eq('applyReview — 6번 답의 asks·aiDoc 이 카드에 실린다 · 답에 없으면 빈 목록·null · 카드를 못 읽었으면(unreadable) 옛 카드의 것 그대로',
    [(withAsks.asks || []).map((a) => a.line), (withAsks.aiDoc && withAsks.aiDoc.sections.map((s) => s.title)), none.asks, none.aiDoc, unread.asks],
    [['직전 학기 12학점 이상 이수한 자'], ['수학 계획'], [], null, [{ line: 'x' }]]);
  eq('  응답 꼴(SCHEMA)에 asks·aiDoc 이 필수 칸이다', ['asks', 'aiDoc'].map((k) => FR.SCHEMA.required.includes(k) && !!(FR.SCHEMA.properties || {})[k]), [true, true]);
  eq('  지시문(SYSTEM)이 질문·문서를 시키고 처지 열쇠 목록을 박아 준다(dorm)', [/asks/.test(FR.SYSTEM), /aiDoc/.test(FR.SYSTEM), /\bdorm\b/.test(FR.SYSTEM)], [true, true, true]);
  const AC = await import('../collector/act-card.mjs');
  eq('  활동 지시문(ACT_REVIEW_SYSTEM)도 같다', [/asks/.test(AC.ACT_REVIEW_SYSTEM), /aiDoc/.test(AC.ACT_REVIEW_SYSTEM)], [true, true]);
}

/* 따로 돌리기 */
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  let fail = 0;
  const eq = (label, got, want) => {
    const ok = JSON.stringify(got) === JSON.stringify(want);
    if (!ok) { fail++; console.log(`  ✕ ${label}\n      받은 값: ${JSON.stringify(got)}\n      기대 값: ${JSON.stringify(want)}`); } else console.log(`  ✓ ${label}`);
  };
  await aiAsksGate(eq);
  console.log(fail ? `\n✕ 실패 ${fail}건` : '\n✓ AI 클릭 질문 관문 통과');
  process.exit(fail ? 1 : 0);
}
