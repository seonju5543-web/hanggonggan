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
    A.aiDocOf({ sections: [{ title: '수학 계획', guide: '…', quote: '직전 학기 12학점 이상', blanks: [{ label: '학번', fill: 'profile:studentId' }, { label: 'x', fill: 'profile:nope' }, { label: 'y', fill: 'ask:5' }, { label: 'z', fill: 'ask:0' }] }] }, { source: src, asks: [{ src: 0 }], profileKeys: ['studentId'] }).sections[0].blanks.map((b) => b.fill),
    A.aiDocOf({ sections: [{ title: 't', guide: 'g', quote: '원문에 없음', blanks: [] }] }, { source: src, asks: [{ src: 0 }], profileKeys: [] }),
    A.aiDocOf({ sections: [] }, { source: src }), A.aiDocOf(null, { source: src }),
  ], [['profile:studentId', null, null, 'ask:0'], null, null, null]);
  eq('aiDoc — 긴 글 칸(fill 「write」)은 그대로 남긴다(앱이 글 칸으로 그린다 · 2026-12-01 승인 시안 「지원 동기」)',
    A.aiDocOf({ sections: [{ title: '지원 동기', guide: '500자 이내', quote: '직전 학기 12학점 이상', blanks: [{ label: '지원 동기', fill: 'write' }] }] }, { source: src }).sections[0].blanks, [{ label: '지원 동기', fill: 'write' }]);
  eq('  지시문이 긴 글 칸(write)을 말한다', /「write」/.test(A.askRules({ dorm: '기숙사 입사' })), true);
  /* 학생 화면에 '모름'류 글자가 없다(2026-11-02 개발자 결정 · 관문 「학생 화면에 '모름'류 글자가 없다」) — AI 가 쓴 질문·안내도 학생 화면에 그대로 나오므로 받는 쪽에서 거른다.
     낱말 표는 앱의 SAYS_UNKNOWN 과 같은 글자여야 한다(로봇은 app.js 를 못 불러와 사본을 둔다 — 여기서 견준다) */
  const { createRequire: crU } = await import('node:module');
  const appSrcU = crU(import.meta.url)('./app-source.cjs').appSource(new URL('../', import.meta.url));   // app.js 는 떼어 낸 화면을 끼운 글자로 읽는다(appSource)
  const appPat = (appSrcU.match(/const SAYS_UNKNOWN = \/(.+)\/;/) || [])[1];
  eq('unknown-words — 낱말 표가 앱의 SAYS_UNKNOWN 과 글자까지 같다', A.SAYS_UNKNOWN && A.SAYS_UNKNOWN.source, appPat);
  eq('  질문 글에 그 낱말·「다른 공고에도」가 들면 그 질문은 버린다(멀쩡한 질문은 남는다)',
    [{ ...raw[0], q: '자격은 원문에서 확인 필요한가요?' }, { ...raw[0], q: '답하면 다른 공고에도 적용되는 수료 여부인가요?' }, raw[0]].map((x) => A.asksOf([x], { lines, source: src, traitKeys: [] }).length), [0, 0, 1]);
  const dw = A.aiDocOf({ sections: [{ title: '수학 계획', guide: '분량은 원문에서 확인', quote: '직전 학기 12학점 이상', blanks: [{ label: '미확인 항목', fill: '' }, { label: '학번', fill: 'profile:studentId' }] }] }, { source: src });
  eq('  문서 — 그 낱말이 든 안내는 비우고(절은 남긴다) · 그 낱말이 든 칸은 버린다', [dw.sections[0].guide, dw.sections[0].blanks.map((b) => b.label)], ['', ['학번']]);
  eq('  normLine — 공백만 접는다', A.normLine('  가 \n 나\t다 '), '가 나 다');

  /* applyReview 배선 — 카드 항목에 asks·aiDoc 이 실린다 */
  const FR = await import('../collector/final-review.mjs');
  const it = { id: 'a', name: '시험 장학금', amountValue: 0 };
  const parts = [{ label: '게시판 본문', text: src }];
  const entry = { title: '시험 장학금', host: '재단', eligibility: lines, excludes: [], priority: [], amount: [], apply: [], documents: [], notes: [], multi: false, head: 0, deadline: null, hash: 'h4', readAt: '2026-11-20', asks: [{ line: 'x' }], aiDoc: { sections: [] } };
  const out = { title: '시험 장학금', host: '재단', eligibility: lines, excludes: [], priority: [], amount: [], apply: [], documents: [], notes: [], multi: false, unreadable: false,
    deadline: { date: '', quote: '' }, attachments: [], pdfs: [], summary: '고친 것 없음' };
  /* 🔴 6번 답에 더하는 것은 **글자 목록 한 칸(extras)** 뿐이다 (2026-12-01 사고 · 리뷰).
     겹친 배열을 더했더니 형식 검사기가 「The compiled grammar is too large」로 검토 요청을 전부 거절했다(돈은 안 나갔지만 6번이 18시간 멈췄다).
     객체 목록 셋으로 편 꼴도 규칙 수가 거의 같아 통과를 장담할 수 없다 — 그래서 잘 돌던 꼴(BASE_SCHEMA)에 글자 목록 하나만 더하고, 줄의 뜻은 받는 쪽(parseExtras)이 푼다:
       Q || 자격 줄 || 질문 || 예이면 || 아니요이면 || 처지 || 근거      S || 절 이름 || 안내 || 근거      B || 칸 이름 || 채울 곳   (B 는 바로 앞 S 절의 칸) */
  const EX = [
    `Q || ${raw[0].line} || ${raw[0].q} || yes || no || - || ${raw[0].quote}`,
    'S || 수학 계획 || 쓸 것 || 직전 학기 12학점 이상',
    'B || 학번 || profile:studentId',
    'B || 수료 여부 || ask:0',
  ];
  const withAsks = FR.applyReview({ it, parts, entry, out: { ...out, extras: EX }, today: '2026-11-30' }).entry;
  eq('  글자 줄 → 앱이 쓰는 꼴: 질문의 보기는 예·아니요·잘 모르겠어요 · 빈칸은 바로 앞 절에(절 번호를 세지 않는다)',
    [((withAsks.asks || [])[0] || {}).options, withAsks.aiDoc && withAsks.aiDoc.sections.map((s) => s.blanks)],
    [[{ label: '예', verdict: 'yes' }, { label: '아니요', verdict: 'no' }, { label: '잘 모르겠어요', verdict: 'unknown' }], [[{ label: '학번', fill: 'profile:studentId' }, { label: '수료 여부', fill: 'ask:0' }]]]);
  const px = A.parseExtras ? A.parseExtras([
    'q || 줄1 || 질문1 || Yes(충족) || NO || trait:dorm || 근거 || 안에 || 가 있어도 한 덩어리',
    'Q || 줄2 || 질문2 || 글쎄 || 몰라 || - || 근거2',
    'Q || 줄3 || 질문3 || unknown || yes || || 근거3',
    'B || 절보다 앞선 칸 || write', 'S || 절1 || 안내1 || 근거s', 'B || 칸1 || -', '모르는 줄', 42, 'S || 절2 || || 근거t',
  ]) : { asks: [], doc: null };
  eq('  parseExtras — 판정 글자는 대소문자·괄호 꼬리를 봐준다 · 알아볼 수 없는 판정은 unknown(틀린 미달을 만들지 않는다) · 둘 다 unknown 인 질문은 버린다 · 근거 안의 || 는 한 덩어리',
    px.asks.map((a) => [a.line, a.options.map((o) => o.verdict), a.fact, a.quote]),
    [['줄1', ['yes', 'no'], 'trait:dorm', '근거 || 안에 || 가 있어도 한 덩어리'], ['줄3', ['unknown', 'yes'], '', '근거3']]);
  eq('  절보다 앞선 칸·모르는 줄·글자가 아닌 것은 버린다 · 「-」 는 빈 채울 곳 · 질문 번호(ask:n)는 Q 줄의 차례 그대로(버린 Q 도 센다 — asksOf 가 src 로 잇는다)',
    [px.doc && px.doc.sections.map((s) => [s.title, s.blanks]), px.asks.map((a) => a.src)], [[['절1', [{ label: '칸1', fill: '' }]], ['절2', []]], [0, 2]]);
  eq('  🔴 꼴에 더한 것은 글자 목록 한 칸(extras)뿐 — 겹친 배열·객체 목록을 더하지 않는다 · 물러설 꼴(BASE_SCHEMA)과 그 한 칸만 다르다',
    [JSON.stringify((FR.SCHEMA.properties || {}).extras), FR.SCHEMA.required.includes('extras'), !!FR.BASE_SCHEMA && Object.keys(FR.SCHEMA.properties).filter((k) => !(k in FR.BASE_SCHEMA.properties)),
      ['asks', 'aiDoc', 'docSections', 'docBlanks'].some((k) => k in (FR.SCHEMA.properties || {}))],
    ['{"type":"array","items":{"type":"string"}}', true, ['extras'], false]);
  if (typeof FR.askWithFallback === 'function') {
    const calls = [];
    const tooLarge = Object.assign(new Error('400 {"type":"error","error":{"type":"invalid_request_error","message":"The compiled grammar is too large, which would cause performance issues."}}'), { status: 400 });
    const fakeAsk = async (schema) => { calls.push(schema === FR.SCHEMA ? 'full' : schema === FR.BASE_SCHEMA ? 'base' : '?'); if (schema === FR.SCHEMA) throw tooLarge; return { out: { ok: 1 }, usd: 0.1 }; };
    const st = {};
    const r1 = await FR.askWithFallback(fakeAsk, st), r2 = await FR.askWithFallback(fakeAsk, st);
    const other = await FR.askWithFallback(async () => { throw new Error('529 overloaded'); }, {}).catch((e) => String(e.message));
    eq('  형식 거절(grammar too large)이면 물러선 꼴로 다시 묻고 · 그 실행의 다음 공고는 처음부터 물러선 꼴로 · 다른 오류는 그대로 던진다',
      [calls, r1.out, r1.noAsks, r2.noAsks, st.baseOnly, other], [['full', 'base', 'base'], { ok: 1 }, true, true, true, '529 overloaded']);
    /* 🔴 물러선 꼴로는 질문을 못 받는다 — 이미 검토했던 공고를 그 꼴로 다시 보면 돈만 나간다(리뷰 12-01). 그런 공고는 묻지 않고 건너뛴다(allowBase: false) */
    const calls2 = [], st2 = {};
    const ask2 = async (schema) => { calls2.push(schema === FR.SCHEMA ? 'full' : 'base'); if (schema === FR.SCHEMA) throw tooLarge; return { out: {}, usd: 0.1 }; };
    const s1 = await FR.askWithFallback(ask2, st2, { allowBase: false }), s2 = await FR.askWithFallback(ask2, st2, { allowBase: false }), s3 = await FR.askWithFallback(ask2, st2, { allowBase: true });
    eq('  🔴 이미 검토했던 공고(allowBase: false)는 형식이 거절되면 물러선 꼴로 묻지 않고 건너뛴다(돈 0) · 처음 보는 공고는 물러선 꼴로 검토',
      [calls2, s1.skipped, s2.skipped, !!s3.skipped, s3.noAsks], [['full', 'base'], true, true, false, true]);
  } else eq('  askWithFallback 이 있다', false, true);
  /* 물러선 꼴로 검토한 답(질문·문서 칸 없음)이 카드에 있던 질문·문서를 지우지 않는다 — 줄이 그대로인 질문과 문서는 남긴다 */
  const had = { ...entry, asks: [{ line: lines[0], q: '있던 질문', options: [], fact: null, quote: lines[0], src: 0 }, { line: '사라진 줄', q: 'x', options: [], fact: null, quote: 'x', src: 1 }], aiDoc: { sections: [{ title: '있던 절', guide: '', quote: 'q', blanks: [] }] } };
  const kept = FR.applyReview({ it, parts, entry: had, out, today: '2026-11-30', keepAsks: true }).entry;
  eq('  🔴 물러선 검토(keepAsks)는 카드에 있던 질문(줄이 남은 것)과 문서를 지우지 않는다', [(kept.asks || []).map((a) => a.q), kept.aiDoc && kept.aiDoc.sections[0].title], [['있던 질문'], '있던 절']);
  const none = FR.applyReview({ it, parts, entry, out, today: '2026-11-30' }).entry;
  const unread = FR.applyReview({ it, parts, entry, out: { ...out, unreadable: true }, today: '2026-11-30' }).entry;
  eq('applyReview — 6번 답의 asks·aiDoc 이 카드에 실린다 · 답에 없으면 빈 목록·null · 카드를 못 읽었으면(unreadable) 옛 카드의 것 그대로',
    [(withAsks.asks || []).map((a) => a.line), (withAsks.aiDoc && withAsks.aiDoc.sections.map((s) => s.title)), none.asks, none.aiDoc, unread.asks],
    [['직전 학기 12학점 이상 이수한 자'], ['수학 계획'], [], null, [{ line: 'x' }]]);
  eq('  지시문(SYSTEM)이 extras 줄 셋(Q·S·B)을 시키고 처지 열쇠 목록을 박아 준다(dorm)', [/extras/.test(FR.SYSTEM), /Q \|\| /.test(FR.SYSTEM) && /S \|\| /.test(FR.SYSTEM) && /B \|\| /.test(FR.SYSTEM), /\bdorm\b/.test(FR.SYSTEM)], [true, true, true]);
  const AC = await import('../collector/act-card.mjs');
  eq('  활동 지시문(ACT_REVIEW_SYSTEM)도 같다', [/extras/.test(AC.ACT_REVIEW_SYSTEM), /Q \|\| /.test(AC.ACT_REVIEW_SYSTEM)], [true, true]);
}

/* 판정 — 공용 lineVerdict 한 곳이 엔진이 「모름」으로 둔 줄만 AI 답으로 덮는다(match-engine · 화면·알림·적합도가 같은 판정) */
export async function aiVerdictGate(eq) {
  console.log('\n■ AI 클릭 질문 — 판정 (match-engine lineVerdict · 엔진이 모름으로 둔 줄만)');
  const { createRequire } = await import('node:module');
  const req = createRequire(import.meta.url);
  const M = req('../match-engine.js');
  const SC = req('../supabase-client.js');
  const A = await import('../collector/ai-asks.mjs');
  eq('aiAskFor·aiLineKey 가 있다', [typeof M.aiAskFor, typeof M.aiLineKey], ['function', 'function']);
  if (typeof M.aiAskFor !== 'function') return;
  const L1 = '본교 미래설계 프로그램 수료자', L2 = '평점 3.0 이상', L3 = '본교 행복관 입주 학생'   // 엔진이 처지를 못 알아보는 줄(행복관 = 그 학교 기숙사 이름);
  const ask1 = { line: L1, q: '미래설계 프로그램을 수료했나요?', options: [{ label: '예', verdict: 'yes' }, { label: '아니요', verdict: 'no' }, { label: '잘 모르겠어요', verdict: 'unknown' }], fact: null, quote: L1 };
  const askFact = { line: L3, q: '기숙사에 사나요?', options: [{ label: '예', verdict: 'yes' }, { label: '아니요', verdict: 'unknown' }, { label: '잘 모르겠어요', verdict: 'unknown' }], fact: 'trait:dorm', quote: L3 };
  const ask2 = { ...ask1, line: L2, quote: L2 };
  const sch = (lines, asks, extra = {}) => ({ id: 's1', name: '시험 장학', eligibilityLines: lines, cardRead: { eligibility: lines, asks }, ...extra });
  const s1 = sch([L1, L2], [ask1, ask2]);
  const LBL = ['예', '아니요', '잘 모르겠어요'];   // 🔴 답은 보기 번호가 아니라 보기 글자로 남는다(리뷰 I1 — 6번이 다시 돌아 보기 차례가 바뀌어도 학생이 고른 뜻 그대로)
  const p = (ans, more = {}) => ({ school: '시험대학교', year: 3, ...(ans == null ? {} : { lineAnswers: { s1: { [M.aiLineKey(L1)]: LBL[ans], [M.aiLineKey(L2)]: LBL[ans] } } }), ...more });
  eq('ask-basic — 엔진이 모름으로 둔 줄: 답 없음 모름 · 예 ✓ · 아니요 ✕ · 잘 모르겠어요 모름', [null, 0, 1, 2].map((a) => M.requirementMatch(L1, p(a), s1)), [null, 'ok', 'no', null]);
  const reord = sch([L1, L2], [{ ...ask1, options: [ask1.options[1], ask1.options[0], ask1.options[2]] }, ask2]);
  eq('  🔴 보기 차례가 바뀐 재검토 뒤에도 「예」는 ✓ · 보기 글자가 사라졌으면 그 답은 안 쓴다(모름)',
    [M.requirementMatch(L1, p(0), reord), M.requirementMatch(L1, p(0), sch([L1], [{ ...ask1, options: [{ label: '수료함', verdict: 'yes' }, { label: '안 함', verdict: 'no' }, ask1.options[2]] }]))], ['ok', null]);
  eq('ask-engine-wins — 엔진이 판정한 줄은 AI 답이 못 덮는다(평점 2.5 → ✕ · 답이 예여도)', [M.requirementMatch(L2, p(0, { gpa: 2.5 }), s1), M.requirementMatch(L2, p(1, { gpa: 3.5 }), s1)], ['no', 'ok']);
  const sf = sch([L3], [askFact]);
  eq('ask-fact — 처지 사실(traits.dorm)로 그 공고의 보기 표를 따른다: 예 ✓ · 아니요 → 이 공고는 모름(✕ 아님) · 답 없음 모름',
    [true, false, undefined].map((v) => M.requirementMatch(L3, { school: '시험대학교', traits: v === undefined ? {} : { dorm: v } }, sf)), ['ok', null, null]);
  const sTrait = sch(['기숙사 재사생 등'], [{ ...askFact, line: '기숙사 재사생 등', quote: '기숙사 재사생 등' }]);
  eq('  엔진이 처지를 알아본 줄(「기숙사 재사생 등」 — 열린 목록이라 확신 낮음)은 처지 사실로 덮지 않는다(엔진이 일부러 모름으로 둔 줄 · 보기 표가 아니요=✕ 여도)',
    M.requirementMatch('기숙사 재사생 등', { school: '시험대학교', traits: { dorm: false } }, { ...sTrait, cardRead: { ...sTrait.cardRead, asks: [{ ...sTrait.cardRead.asks[0], options: [{ label: '예', verdict: 'yes' }, { label: '아니요', verdict: 'no' }, { label: '잘 모르겠어요', verdict: 'unknown' }] }] } }), null);
  eq('ask-exclude — 제외 칸 판정(fitDetail 의 제외 줄)은 덮지 않는다', M.aiAskVerdict(L1, p(1), { asks: [ask1], id: 's1' }, true), null);
  eq('ask-line-mismatch — 관리자가 자격을 고친 공고(카드 자격 null)는 답이 있어도 모름',
    M.requirementMatch(L1, p(0), { ...s1, cardRead: { eligibility: null, asks: [ask1] } }), null);
  eq('no-asks-no-override — 카드에 질문이 없으면 저장된 답도 안 쓴다', M.requirementMatch(L1, p(0), { ...s1, cardRead: { eligibility: [L1, L2] } }), null);
  const sw = sch(['본교  미래설계\n프로그램 수료자'], [{ ...ask1, line: '본교  미래설계\n프로그램 수료자' }]);
  eq('line-key-whitespace — 띄어쓰기·줄바꿈만 다른 줄도 같은 답', M.requirementMatch('본교  미래설계\n프로그램 수료자', p(0), sw), 'ok');
  const samples = ['  가 \n 나', '본교  미래설계\n프로그램 수료자', '평점\t3.0 이상', 'a', ''];
  eq('  로봇(normLine)과 앱(aiLineKey)의 줄 열쇠가 같다', samples.map((x) => M.aiLineKey(x) === A.normLine(x)), samples.map(() => true));
  const one = sch([L1], [ask1]);
  const fdNo = M.fitDetail(one, p(null)), fdYes = M.fitDetail(one, p(0)), fdBad = M.fitDetail(one, p(1));
  /* 🔴 리뷰 C1 — 엔진이 **일부러** 판정하지 않는 줄(우대·남의 갈래·「단, 편입생은」 예외·참고 줄·낮은 확신 어긋남)은 AI 「아니요」로도 ✕ 가 되면 안 된다.
        AI 답은 엔진의 본 판정이 조건을 다 보고도 「모름」에 그친 줄에만 쓴다 */
  const PROBES = ['우대사항: 봉사활동 경험자', '신입생: 입학성적 우수자', '단, 편입생은 직전 학기 15학점 이상 이수한 자', '1학년 재학생은 성적 기준을 적용하지 않음'];
  const MAIN = '본 재단 멘토링 프로그램 수료자';
  const sp = sch([...PROBES, MAIN], [...PROBES, MAIN].map((l) => ({ ...ask1, line: l, quote: l })));
  const noAll = { school: '시험대학교', year: 3, status: '재학', lineAnswers: { s1: Object.fromEntries([...PROBES, MAIN].map((l) => [M.aiLineKey(l), '아니요'])) } };
  eq('ask-deliberate-null — 엔진이 일부러 판정 안 하는 줄 넷은 AI 「아니요」에도 모름 · 본 판정이 모름에 그친 줄만 ✕',
    [...PROBES, MAIN].map((l) => M.requirementMatch(l, noAll, sp)), [null, null, null, null, 'no']);
  const LOWL = '국제학부 재학생(외국인 포함)';
  const sl = sch([LOWL], [{ ...ask1, line: LOWL, quote: LOWL }]);
  const lowP = { school: '시험대학교', year: 3, status: '재학', major: '영어학과', lineAnswers: { s1: { [M.aiLineKey(LOWL)]: '아니요' } } };
  eq('  엔진이 어긋남을 봤지만 확신이 낮아 모름으로 둔 줄(외국인 포함)은 AI 「아니요」로 ✕ 가 되지 않는다', [M.requirementMatch(LOWL, { ...lowP, lineAnswers: {} }, sl), M.requirementMatch(LOWL, lowP, sl)], [null, null]);
  eq('fit-moves — 적합도: 답 없음 모름 · 예 → 맞힌 수 +1 · 아니요 → 미달 사유에 그 줄', [fdNo.met, fdYes.met, fdBad.fails.length > 0], [0, 1, true]);
  const FC = req('./fit-consistency.cjs');
  eq('  화면 ✓✕ 와 적합도가 같은 말(fit-consistency)', [p(0), p(1), p(2)].map((pp) => FC.fitInconsistency(M, one, pp)), [null, null, null]);
  const { createRequire: cr2 } = await import('node:module');
  const appSrc = cr2(import.meta.url)('./app-source.cjs').appSource(new URL('../', import.meta.url));
  eq('sync-keeps — 🔴 로그인·동기화로 서버 프로필을 받아도 이 기기의 공고별 답(lineAnswers)은 남긴다(서버엔 없으니 · 리뷰 I2)',
    /if \(localP\.lineAnswers && !p\.lineAnswers\) p\.lineAnswers = localP\.lineAnswers;/.test(appSrc), true);
  /* 마감 지나 목록에서 빠진 공고의 답은 기기에서 지운다(2026-12-01 개발자 지시 — 안 지우면 폰에 끝없이 쌓인다).
     🔴 방금 받은 목록이 맡는 공고만(장학 목록은 act: 아닌 것 · 활동 목록은 act:) · 담아 둔 공고·신청 내역의 공고는 남긴다 · 지울 것이 없으면 같은 물건(저장 안 함) */
  eq('prune — pruneLineAnswers 가 있다', typeof M.pruneLineAnswers, 'function');
  if (typeof M.pruneLineAnswers === 'function') {
    const ans = { a: { x: '예' }, b: { x: '예' }, c: { x: '아니요' }, 'act:u': { y: '예' } };
    const sch = (id) => !String(id).startsWith('act:');
    const r1 = M.pruneLineAnswers(ans, { live: ['a'], keep: ['b'], mine: sch });
    eq('  목록에 없는 공고(c)만 지운다 · 목록에 있는 것(a)·담아 둔 것(b)·다른 목록의 것(act:u)은 남긴다', Object.keys(r1).sort(), ['a', 'act:u', 'b']);
    eq('  지울 것이 없으면 같은 물건을 돌려준다(저장하지 않게) · 빈 답이면 그대로', [M.pruneLineAnswers(r1, { live: ['a'], keep: ['b'], mine: sch }) === r1, M.pruneLineAnswers(undefined, { live: [], keep: [], mine: sch })], [true, undefined]);
    eq('  활동 목록은 act: 답만 맡는다', Object.keys(M.pruneLineAnswers(ans, { live: ['act:other'], keep: [], mine: (id) => String(id).startsWith('act:') })).sort(), ['a', 'b', 'c']);
    eq('  🔴 받은 목록이 비었으면(빈 파일·items 없음) 아무것도 지우지 않는다 — 답은 기기에만 있어 되살릴 수 없다(리뷰 12-01)', M.pruneLineAnswers(ans, { live: [], keep: [], mine: sch }) === ans, true);
    const liveSrc = (await import('node:fs')).readFileSync(new URL('../app-live.js', import.meta.url), 'utf8');
    eq('  남기는 공고 = 담아 둔 것·신청 내역·휴지통(30일 안에 되살리면 답도 돌아와야 한다)', /state\.trash \|\| \[\]\)\.map\(\(t\) => t && t\.app && t\.app\.id\)/.test(liveSrc), true);
  }
  eq('sync-strips — 서버 사본에는 공고별 답을 안 싣는다(처지 답은 그대로)', (() => { const o = SC.syncSafeProfile({ lineAnswers: { a: { x: 0 } }, traits: { dorm: true } }, true); return ['lineAnswers' in o, o.traits]; })(), [false, { dorm: true }]);
}

/* 자체 제작 문서 — 원본 양식 없는 장학 공고의 「신청 준비」 문서에 AI 절(forms.js buildPrepTemplate · 진짜 forms.js 를 Node 에서 · form-engine-node.mjs) */
export async function aiDocGate(eq) {
  console.log('\n■ AI 클릭 질문 — 자체 제작 문서 (forms.js buildPrepTemplate · aiDoc 절)');
  const A = await import('../collector/ai-asks.mjs');
  /* 🔴 AI 가 매긴 질문 번호(ask:<n>)는 **AI 의 목록** 번호다 — asksOf 가 몇 개를 버리면 번호가 밀린다. 원래 번호로 남은 질문을 찾아야 한다 */
  const src = '지원자격\n1. 본교 미래설계 프로그램 수료자\n2. 교내 봉사단 3학기 이상 활동한 자';
  const lines = ['본교 미래설계 프로그램 수료자', '교내 봉사단 3학기 이상 활동한 자'];
  const opt = [{ label: '예', verdict: 'yes' }, { label: '아니요', verdict: 'no' }];
  const raw = [{ line: '없는 줄', q: '버려질 질문', options: opt, fact: '', quote: '본교 미래설계 프로그램 수료자' },
    { line: lines[1], q: '봉사단에서 3학기 이상 활동했나요?', options: opt, fact: '', quote: lines[1] }];
  const asks = A.asksOf(raw, { lines, source: src, traitKeys: [] });
  const doc = A.aiDocOf({ sections: [{ title: '활동 내역', guide: '봉사 활동을 적습니다', quote: '교내 봉사단 3학기', blanks: [{ label: '봉사단 활동', fill: 'ask:1' }, { label: '버려진 질문 칸', fill: 'ask:0' }] }] }, { source: src, asks });
  eq('ask 번호 — AI 목록의 번호(ask:1)는 남은 질문의 새 번호(0)로 · 버려진 질문을 가리키던 칸은 채울 곳 없음', doc && doc.sections[0].blanks.map((b) => b.fill), ['ask:0', null]);

  const { loadFormEngine, SAMPLE_PROFILE } = await import('./form-engine-node.mjs');
  const eng = loadFormEngine({ profile: SAMPLE_PROFILE });
  eq('aiDocFor 가 있다', typeof eng.aiDocFor, 'function');
  if (typeof eng.aiDocFor !== 'function') return;
  const aiDoc = { sections: [
    { title: '수학 계획', guide: '남은 학기 수강 계획을 씁니다', quote: '수학계획서를 제출', blanks: [{ label: '학번', fill: 'profile:studentId' }, { label: '봉사단 활동', fill: 'ask:0' }, { label: '희망 진로', fill: null }] },
    { title: '추천인', guide: '지도교수 추천을 받습니다', quote: '지도교수 추천', blanks: [] }] };
  const base = { id: 'x1', name: '테스트장학 2026-2', provider: '테스트재단', deadline: '2099-01-01', documents: [], attachments: [], eligibilityLines: lines,
    cardRead: { eligibility: lines, asks, aiDoc } };
  const heads = (t) => t.sections.map((x) => x.heading);
  const plain = eng.buildPrepTemplate({ ...base, cardRead: { eligibility: lines, asks } });
  const withAi = eng.buildPrepTemplate(base);
  eq('aidoc-sections — 「신청 개요」 다음에 AI 절이 들어가고 · 장학금용 기본 절 셋은 빠지고(12-01 승인 시안 — 아래 aidoc-drops-generic) · 나머지 절은 그대로',
    heads(withAi), [heads(plain)[0], '수학 계획', '추천인', ...heads(plain).slice(1).filter((h) => !['지원 동기 및 신청 사유', '학업 및 활동 요약', '봉사활동 내역', '향후 계획'].includes(h))]);   // 봉사활동 내역은 공고가 봉사를 말할 때 기본 절과 함께 붙는 절(2026-11-23) — 기본 절과 함께 빠진다
  const sec = withAi.sections[1];
  eq('  AI 절 — 안내는 절 설명 줄 · 학번은 학적정보로(auto) · 질문 칸은 그 질문의 보기로 고르기(잘 모르겠어요 빼고) · 나머지는 빈 글 칸',
    [sec.note, sec.fields.map((f) => [f.label, f.type, f.auto || null, f.options || null])],
    ['남은 학기 수강 계획을 씁니다', [['학번', 'text', 'studentId', null], ['봉사단 활동', 'choice', null, ['예', '아니요']], ['희망 진로', 'text', null, null]]]);
  eq('aidoc-not-free — AI 문서가 있어도 갈래·둘째 줄은 그대로(「그대로 제출」은 prepDoc: true 만 · 머리말은 2026-11-23 지시로 없다)', [withAi.prepKind, withAi.lead, withAi.tag], [plain.prepKind, plain.lead, undefined]);
  eq('aidoc-written-keeps — 그 공고에 쓰던 답(formAns)이 있으면 AI 절 없이(쓰던 문서는 바꾸지 않는다) · 다른 공고의 답은 상관없다',
    [eng.aiDocFor(base, [{ id: 'x1', formAns: { a: 1 } }]), !!eng.aiDocFor(base, [{ id: 'x2', formAns: { a: 1 } }]), !!eng.aiDocFor(base, [{ id: 'x1' }])], [null, true, true]);
  eq('  카드에 aiDoc 이 없거나 절이 비면 null', [eng.aiDocFor({ ...base, cardRead: { eligibility: lines } }, []), eng.aiDocFor({ ...base, cardRead: { aiDoc: { sections: [] } } }, []), eng.aiDocFor({ id: 'z' }, [])], [null, null, null]);
  /* 2026-12-01 승인 시안(docs/designs/mockups/ai-doc-activities.html · 개발자 「ㅇㅇ」) — AI 문서가 있으면 장학금용 기본 절 셋을 뺀다(장학·활동 둘 다 · AI 「지원 동기」와 겹친다) ·
     긴 글 칸(write)은 키워드 칩 없는 빈 글 칸 · 활동 문서의 둘째 줄은 활동 말투 */
  const GENERIC = ['지원 동기 및 신청 사유', '학업 및 활동 요약', '향후 계획'];
  eq('aidoc-drops-generic — AI 문서가 없으면 기본 절 셋이 있고 · 있으면 셋 다 없다(나머지 절은 그대로)',
    [GENERIC.filter((h) => heads(plain).includes(h)).length, GENERIC.filter((h) => heads(withAi).includes(h)).length, heads(withAi).slice(-2)], [3, 0, heads(plain).slice(-2)]);
  const wDoc = { sections: [{ title: '지원 동기', guide: 'ESG 서포터즈에 지원하는 이유를 500자 이내로 씁니다.', quote: 'x', blanks: [{ label: '지원 동기', fill: 'write' }] }] };
  const wSec = eng.buildPrepTemplate({ ...base, cardRead: { ...base.cardRead, aiDoc: wDoc } }).sections[1];
  eq('aidoc-write — 긴 글 칸은 글 칸(textarea) 하나 · 묻는 말은 그 절의 안내 · 키워드 칩이 붙는 갈래(kind)가 아니다',
    wSec.fields.map((f) => [f.type, f.q, f.kind || null]), [['textarea', 'ESG 서포터즈에 지원하는 이유를 500자 이내로 씁니다.', null]]);
  const actTpl = eng.buildPrepTemplate({ ...base, id: 'act:https://e.org/1', activity: true, cardRead: { ...base.cardRead, aiDoc: wDoc } });
  eq('aidoc-activity-lead — 활동 문서의 둘째 줄은 활동 말투(시안 ③) · 머리말은 장학과 같이 없다(2026-11-23)',
    [actTpl.lead, actTpl.tag === withAi.tag], ['활동에 낼 내용을 정리합니다 — 제출은 모집 글이 정한 방법으로', true]);
  /* 🔴 리뷰 2026-12-01 C1 — AI 문서가 생기기 전에 기본 절(지원 동기 및 신청 사유 등)에 글을 써 둔 학생: AI 문서(안내 절뿐)가 붙어도 그 절이 문서에 남아야 한다.
        빼면 「작성한 양식 문서」·PDF 에서 글이 빠지고, 다시 작성·자동 저장이 답을 다시 모으며 그 글을 영영 지운다 */
  const wroteOld = [{ id: 'x1', formAns: { grade: '3', reason: '등록금 부담을 덜고 싶습니다', study: '', activity: '', plan: '' } }];
  const notesDoc = { sections: [{ title: '추천인', guide: '지도교수 추천을 받습니다', quote: '지도교수 추천', blanks: [] }] };
  eq('aidoc-keeps-written-generic — 기본 절에 써 둔 답이 있으면 AI 문서가 붙어도 기본 절 셋이 남는다(안내 절은 더해진다) · 써 둔 답이 없는 학생은 빠진다',
    [GENERIC.filter((h) => heads(eng.buildPrepTemplate({ ...base, cardRead: { ...base.cardRead, aiDoc: notesDoc } }, wroteOld)).includes(h)).length,
      heads(eng.buildPrepTemplate({ ...base, cardRead: { ...base.cardRead, aiDoc: notesDoc } }, wroteOld)).includes('추천인'),
      GENERIC.filter((h) => heads(eng.buildPrepTemplate({ ...base, cardRead: { ...base.cardRead, aiDoc: notesDoc } }, [])).includes(h)).length,
      GENERIC.filter((h) => heads(eng.buildPrepTemplate(base, wroteOld)).includes(h)).length], [3, true, 0, 3]);
  const actBase = { ...base, id: 'act:https://e.org/1', activity: true, cardRead: { ...base.cardRead, aiDoc: wDoc } };
  eq('aidoc-activity-never-generic — 활동 글은 어떤 경우에도 장학금용 기본 절을 붙이지 않는다(쓰던 답에 AI 칸이 없어도 AI 문서 그대로)',
    [GENERIC.filter((h) => heads(eng.buildPrepTemplate(actBase, [{ id: actBase.id, formAns: { grade: '3' } }])).includes(h)).length, !!eng.aiDocFor(actBase, [{ id: actBase.id, formAns: { grade: '3' } }])], [0, true]);
  const notes = { sections: [{ title: '추천인', guide: '지도교수 추천을 받습니다', quote: '지도교수 추천', blanks: [] }] };
  eq('aidoc-notes-only — 안내 절만 있는 AI 문서(채울 칸 없음)는 쓰던 학생에게도 그대로(답이 안 바뀐다 · 개발자 지시 12-01)',
    !!eng.aiDocFor({ ...base, cardRead: { ...base.cardRead, aiDoc: notes } }, [{ id: 'x1', formAns: { grade: '3' } }]), true);
  eq('aidoc-ai-started-keeps — 🔴 AI 절로 쓰기 시작한 학생(답에 ai… 칸)은 다시 실어도 AI 절이 그대로(리뷰 I3) · AI 절 없이 시작한 학생만 빼고 그린다',
    [!!eng.aiDocFor(base, [{ id: 'x1', formAns: { ai1_1: '', grade: '3' } }]), eng.aiDocFor(base, [{ id: 'x1', formAns: { grade: '3' } }])], [true, null]);
  const html = eng.renderFormDoc ? eng.renderFormDoc(withAi, SAMPLE_PROFILE, Object.fromEntries(withAi.sections.flatMap((x) => x.fields || []).filter((f) => /checks|choice/.test(f.type)).map((f) => [f.id, { checks: [], text: '' }]))) : '';   // 답 꼴 맞추기는 앱에선 form-plan formAnswerFor 가 한다(이 시험대는 form-plan 을 안 싣는다)
  eq('  문서 그림에 AI 절 제목·안내가 보인다', [/수학 계획/.test(html), /남은 학기 수강 계획을 씁니다/.test(html)], [true, true]);
}

/* 따로 돌리기 */
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  let fail = 0;
  const eq = (label, got, want) => {
    const ok = JSON.stringify(got) === JSON.stringify(want);
    if (!ok) { fail++; console.log(`  ✕ ${label}\n      받은 값: ${JSON.stringify(got)}\n      기대 값: ${JSON.stringify(want)}`); } else console.log(`  ✓ ${label}`);
  };
  await aiAsksGate(eq);
  await aiVerdictGate(eq);
  await aiDocGate(eq);
  console.log(fail ? `\n✕ 실패 ${fail}건` : '\n✓ AI 클릭 질문 관문 통과');
  process.exit(fail ? 1 : 0);
}
