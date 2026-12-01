/* ============================================================
   6-2 · AI 클릭 질문 + 자체 제작 문서 — 6번 답 받기 한 곳 (2026-11-30 개발자 지시 · 설계 docs/designs/ai-click-questions.md)
   ------------------------------------------------------------
   6번 최종 검토(final-review.mjs)의 같은 호출이 내는 두 칸을 다듬는다. 순수 함수 — 파일·인터넷·돈 없음.
     asks  — 카드 자격 줄마다 학생에게 물을 클릭 질문 { line, q, options: [{ label, verdict }], fact, quote }
     aiDoc — 신청 양식 원본이 없을 때의 자체 제작 문서 뼈대 { sections: [{ title, guide, quote, blanks: [{ label, fill }] }] }
   🔴 고쳐 쓰지 않고 버린다: 카드에 없는 줄 · 원문에 없는 근거 · 보기 2개 미만 · 모르는 판정 값·처지 열쇠·프로필 칸.
   🔴 「잘 모르겠어요」(unknown)는 늘 붙고 늘 unknown 이다 — 틀린 미달은 못 받는 것보다 나쁘다(운영 원칙).
   앱은 줄 열쇠를 match-engine aiLineKey 로 짓는다 — normLine 과 같은 규칙(관문 verify/ai-asks-gate.mjs 가 둘을 견준다).
   ============================================================ */
export const ASK_VERDICTS = ['yes', 'no', 'unknown'];
export const UNKNOWN_LABEL = '잘 모르겠어요';
export const PROFILE_KEYS = ['name', 'school', 'major', 'studentId', 'phone', 'email', 'year', 'campus'];   // forms.js 자동 채움 열쇠(form-plan FORM_AUTO_KEYS_ALL)의 민감하지 않은 것
const QUOTE_MIN = 8;
/* 학생 화면에 '모름'류 글자가 없다(2026-11-02 개발자 결정) — AI 가 쓴 질문·안내는 학생 화면에 그대로 나온다. 낱말 표는 앱(app.js SAYS_UNKNOWN)과 같은 글자
   (로봇은 app.js 를 못 불러와 사본 — 관문 verify/ai-asks-gate.mjs 가 견준다). 「다른 공고에도」는 재사용을 화면이 말하지 않는다는 결정(2026-09-17) */
export const SAYS_UNKNOWN = /모름|미확인|원문(?:에서)? 확인|확인\s?필요|기한 확인 중|정보 입력 필요/;
const badWords = (t) => SAYS_UNKNOWN.test(String(t || '')) || /다른 공고에도/.test(String(t || ''));

export const normLine = (s) => String(s == null ? '' : s).replace(/\s+/g, ' ').trim();
const cut = (s, n) => normLine(s).slice(0, n);
const inSource = (source, quote) => { const q = normLine(quote); return q.length >= QUOTE_MIN && normLine(source).includes(q); };

/** asks 다듬기 — lines = 카드 자격 줄(글자 그대로 돌려준다) · source = 원문 글자 · traitKeys = 앱 처지 열쇠(elig-ask TRAIT_LABEL) */
export function asksOf(raw, { lines = [], source = '', traitKeys = [] } = {}) {
  if (!Array.isArray(raw)) return [];
  const byKey = new Map((lines || []).map((l) => [normLine(l), l]));
  const out = [];
  for (const [src, a] of raw.entries()) {
    if (!a || typeof a !== 'object') continue;
    const line = byKey.get(normLine(a.line));
    if (!line || out.some((x) => x.line === line) || !inSource(source, a.quote) || badWords(a.q)) continue;
    const m = /^trait:(.+)$/.exec(String(a.fact || '').trim());
    const fact = m && traitKeys.includes(m[1]) ? `trait:${m[1]}` : null;
    const opts = (Array.isArray(a.options) ? a.options : [])
      .filter((o) => o && ASK_VERDICTS.includes(o.verdict) && normLine(o.label) && normLine(o.label) !== UNKNOWN_LABEL)
      .map((o) => ({ label: cut(o.label, 30), verdict: o.verdict }));
    let options;
    if (fact) {
      /* 처지 질문 — 학생은 앱 표준 질문(예/아니요)에 답한다. AI 가 정한 것은 그 답이 이 줄에서 뜻하는 판정뿐 */
      const yes = opts.find((o) => o.label === '예'), no = opts.find((o) => o.label === '아니요');
      if (!yes || !no) continue;
      options = [{ label: '예', verdict: yes.verdict }, { label: '아니요', verdict: no.verdict }];
    } else options = opts.slice(0, 4);
    if (options.length < 2) continue;
    out.push({ line, q: cut(a.q, 120), options: [...options, { label: UNKNOWN_LABEL, verdict: 'unknown' }], fact, quote: cut(a.quote, 300), src });   // src = AI 목록의 번호(aiDoc 의 ask:<n> 이 가리킨다)
  }
  return out;
}

/** aiDoc 다듬기 — 근거가 원문에 있는 절만 · 빈칸의 채울 곳은 아는 프로필 칸·남은 질문만(아니면 null) · 절이 없으면 null.
 *  🔴 AI 의 ask:<n> 은 **AI 목록**의 번호다 — asksOf 가 버린 질문 때문에 밀리므로 src 로 찾아 남은 목록(asks)의 번호로 바꾼다 */
export function aiDocOf(raw, { source = '', asks = [], profileKeys = PROFILE_KEYS } = {}) {
  const secs = raw && Array.isArray(raw.sections) ? raw.sections : [];
  const fillOf = (f) => {
    const s = String(f || '').trim();
    if (s === 'write') return 'write';   // 긴 글 칸(지원 동기·자기소개 등) — 앱이 글 칸으로 그린다(forms.js aiDocSections · 2026-12-01 승인 시안)
    const p = /^profile:(\w+)$/.exec(s);
    if (p) return profileKeys.includes(p[1]) ? s : null;
    const q = /^ask:(\d+)$/.exec(s);
    const i = q ? (asks || []).findIndex((a) => a && a.src === Number(q[1])) : -1;
    return i >= 0 ? `ask:${i}` : null;
  };
  const sections = secs.filter((s) => s && normLine(s.title) && !badWords(s.title) && inSource(source, s.quote)).map((s) => ({
    title: cut(s.title, 60), guide: badWords(s.guide) ? '' : cut(s.guide, 400), quote: cut(s.quote, 300),
    blanks: (Array.isArray(s.blanks) ? s.blanks : []).filter((b) => b && normLine(b.label) && !badWords(b.label)).slice(0, 12).map((b) => ({ label: cut(b.label, 40), fill: fillOf(b.fill) })),
  }));
  return sections.length ? { sections: sections.slice(0, 8) } : null;
}

/* ── 6번 답의 꼴은 납작하다 (2026-12-01 사고) ──
   보기 배열·절 안의 빈칸 배열처럼 **겹친 배열**을 응답 꼴에 더했더니 형식 검사기가 「The compiled grammar is too large」로 검토 요청을 전부 거절했다
   (돈은 안 나갔지만 6번이 18시간 멈췄다). 그래서 모델에게 받는 꼴은 글자 칸만 든 목록 셋이고, 앱이 쓰는 겹친 꼴은 여기서 짓는다:
     asks        [{ line, q, ifYes, ifNo, fact, quote }]   — 예/아니요 질문. ifYes·ifNo = 그 답이면 이 줄이 yes·no·unknown
     docSections [{ title, guide, quote }]
     docBlanks   [{ section, label, fill }]                — section = docSections 의 번호(0부터 · 글자) */
const STR = { type: 'string' };
const flatList = (keys) => ({ type: 'array', items: { type: 'object', additionalProperties: false, required: keys, properties: Object.fromEntries(keys.map((k) => [k, STR])) } });
export const ASK_SCHEMA = {
  asks: flatList(['line', 'q', 'ifYes', 'ifNo', 'fact', 'quote']),
  docSections: flatList(['title', 'guide', 'quote']),
  docBlanks: flatList(['section', 'label', 'fill']),
};
/** 납작한 질문 → asksOf 가 받는 꼴(보기 예·아니요) */
export function unflattenAsks(raw) {
  if (!Array.isArray(raw)) return [];
  return raw.filter((a) => a && typeof a === 'object').map((a) => ({ line: a.line, q: a.q, fact: a.fact, quote: a.quote,
    options: Array.isArray(a.options) ? a.options : [{ label: '예', verdict: String(a.ifYes || '').trim() }, { label: '아니요', verdict: String(a.ifNo || '').trim() }] }));
}
/** 납작한 문서(절 목록 + 빈칸 목록) → aiDocOf 가 받는 꼴(절 안에 빈칸) · 없는 절 번호의 빈칸은 버린다 */
export function unflattenDoc(sections, blanks) {
  if (!Array.isArray(sections) || !sections.length) return null;
  const secs = sections.filter((x) => x && typeof x === 'object').map((x) => ({ title: x.title, guide: x.guide, quote: x.quote, blanks: [] }));
  for (const b of Array.isArray(blanks) ? blanks : []) {
    const i = /^\d+$/.test(String((b && b.section) ?? '').trim()) ? Number(String(b.section).trim()) : -1;
    if (b && secs[i]) secs[i].blanks.push({ label: b.label, fill: b.fill });
  }
  return { sections: secs };
}

/** 6번 지시문에 붙는 할 일 5·6 — 장학금·활동 두 지시문이 같은 글을 쓴다(베끼면 갈라진다). traitLabel = elig-ask TRAIT_LABEL(열쇠 → 앱 질문) · who = 「지원 자격」/「참가 자격」 */
export function askRules(traitLabel = {}, who = '지원 자격') {
  const traits = Object.entries(traitLabel || {}).map(([k, v]) => `${k}=${v}`).join(' · ');
  return `5. asks — 학생에게 보일 예/아니요 질문. 완성본 카드의 「${who}」(eligibility) 줄 가운데, 학생 본인만 아는 사실(이수 학점·수료한 프로그램·소속·활동 이력·처지 등)을 물어야 맞는지 알 수 있는 줄마다 하나씩(앱이 학년·성적·소득 구간·학과·지역은 이미 압니다 — 그것만 묻는 줄에는 내지 않습니다).
   - line: 그 자격 줄의 글자 그대로(완성본 eligibility 의 한 줄)
   - q: 학생에게 묻는 한 줄 — 「…인가요?」「…했나요?」 꼴의 쉬운 말로, 예/아니요로 답할 수 있게
   - ifYes · ifNo: 학생이 「예」/「아니요」라고 답하면 이 줄이 어떻게 되는가 — yes(충족) · no(미충족) · unknown(알 수 없음) 가운데 하나. 「잘 모르겠어요」는 앱이 붙입니다.
     🔴 그 답만으로 미충족이 확실할 때만 no — 예외·대체 조건·「등」으로 열린 목록이면 unknown 으로 둡니다(틀린 미충족은 학생이 받을 장학금을 놓치게 합니다).
   - fact: 그 줄이 아래 처지 하나를 묻는 것이면 「trait:열쇠」, 아니면 빈 글자. 처지에 이으면 앱은 q 대신 제 질문(예/아니요)으로 묻고 그 답을 다른 공고에도 씁니다. 처지: ${traits}
   - quote: 그 조건을 적은 원문 문장 그대로(원문에 없으면 그 질문은 버려집니다)
   물을 줄이 없으면 빈 목록.
6. docSections · docBlanks — 첨부 가운데 신청 양식(form·mixed)이 **없을 때만** 학생이 제출할 자체 제작 문서의 뼈대. 있으면 둘 다 빈 목록으로.
   - docSections: 절마다 title(절 이름) · guide(무엇을 쓰라는지 원문에 근거한 안내 한두 문장) · quote(그 근거가 된 원문 문장 그대로)
   - docBlanks: 채울 칸마다 section(그 칸이 든 절의 번호 — docSections 의 차례, 0부터) · label(칸 이름) · fill
   - fill: 학적정보면 「profile:칸」(칸 = ${PROFILE_KEYS.join('·')}) · 위 asks 의 답으로 채울 칸이면 「ask:번호」(asks 의 차례, 0부터) · 학생이 긴 글을 쓰는 칸(지원 동기·자기소개·활동 계획 등)이면 「write」 · 짧게 적는 칸이면 빈 글자
   - 🔴 원문에 없는 서류·항목·분량을 지어내지 않습니다. 글을 쓰는 서류(자기소개서·지원 동기 등)는 그 절에 「write」 칸 하나를 두고(label = 쓸 글의 이름), 분량·쓸 내용은 guide 에 원문대로 적습니다.`;
}
