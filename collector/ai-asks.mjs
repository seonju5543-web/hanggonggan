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
    out.push({ line, q: cut(a.q, 120), options: [...options, { label: UNKNOWN_LABEL, verdict: 'unknown' }], fact, quote: cut(a.quote, 300), src: Number.isInteger(a.src) ? a.src : src });   // src = AI 목록의 번호(aiDoc 의 ask:<n> 이 가리킨다)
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

/* ── 6번 답에 더하는 것은 글자 목록 한 칸(extras)뿐이다 (2026-12-01 사고 · 리뷰) ──
   보기 배열·절 안의 빈칸 배열처럼 겹친 배열을 응답 꼴에 더했더니 형식 검사기가 「The compiled grammar is too large」로 검토 요청을 전부 거절했다
   (돈은 안 나갔지만 6번이 18시간 멈췄다). 객체 목록 셋으로 편 꼴도 규칙 수가 거의 같아 통과를 장담할 수 없다(리뷰의 셈 — 거절된 꼴 54칸·잘 돌던 꼴 38칸).
   그래서 잘 돌던 꼴(final-review BASE_SCHEMA)에 **글자 목록 하나**만 더하고 줄의 뜻은 여기서 푼다. 🔴 꼴에 객체·배열·enum 을 더하지 말 것.
     Q || 자격 줄 || 질문 || 예이면(yes·no·unknown) || 아니요이면 || 처지(trait:열쇠 또는 -) || 원문 근거
     S || 절 이름 || 안내 || 원문 근거
     B || 칸 이름 || 채울 곳(profile:칸 · ask:번호 · write · -)        ← 바로 앞 S 절의 칸(절 번호를 세게 하지 않는다 — 1부터 세는 실수를 없앤다) */
export const ASK_SCHEMA = { extras: { type: 'array', items: { type: 'string' } } };
const SEP = /\s*\|\|\s*/;
const dash = (v) => { const t = String(v == null ? '' : v).trim(); return t === '-' ? '' : t; };
/* 판정 글자 — 대소문자·괄호 꼬리(「yes(충족)」)를 봐준다. 알아볼 수 없으면 unknown(틀린 미달을 만들지 않는다) */
const verdictOf = (v) => { const m = /^(yes|no|unknown)\b/.exec(String(v || '').trim().toLowerCase()); return m ? m[1] : 'unknown'; };
/** extras 줄 → { asks: asksOf 가 받는 꼴(src = Q 줄의 차례), doc: aiDocOf 가 받는 꼴 | null } */
export function parseExtras(lines) {
  const asks = [], sections = [];
  let qn = -1;
  for (const raw of Array.isArray(lines) ? lines : []) {
    if (typeof raw !== 'string') continue;
    const part = raw.split(SEP);
    const tag = String(part[0] || '').trim().toUpperCase();
    if (tag === 'Q') {
      qn += 1;
      if (part.length < 7) continue;
      const ifYes = verdictOf(part[3]), ifNo = verdictOf(part[4]);
      if (ifYes === 'unknown' && ifNo === 'unknown') continue;   // 어느 답도 줄을 풀지 못하는 질문은 묻지 않는다
      asks.push({ line: part[1], q: part[2], fact: dash(part[5]), quote: part.slice(6).join(' || '), src: qn,
        options: [{ label: '예', verdict: ifYes }, { label: '아니요', verdict: ifNo }] });
    } else if (tag === 'S') {
      if (part.length < 4) continue;
      sections.push({ title: part[1], guide: dash(part[2]), quote: part.slice(3).join(' || '), blanks: [] });
    } else if (tag === 'B') {
      if (part.length < 3 || !sections.length) continue;   // 절보다 앞선 칸은 주인이 없다
      sections[sections.length - 1].blanks.push({ label: part[1], fill: dash(part[2]) });
    }
  }
  return { asks, doc: sections.length ? { sections } : null };
}

/** 6번 지시문에 붙는 할 일 5 — 장학금·활동 두 지시문이 같은 글을 쓴다(베끼면 갈라진다). traitLabel = elig-ask TRAIT_LABEL(열쇠 → 앱 질문) · who = 「지원 자격」/「참가 자격」 */
export function askRules(traitLabel = {}, who = '지원 자격') {
  const traits = Object.entries(traitLabel || {}).map(([k, v]) => `${k}=${v}`).join(' · ');
  return `5. extras — 글자 줄의 목록. 줄 하나가 항목 하나이고, 칸은 「 || 」(세로줄 둘)로 나눕니다. 줄의 첫 칸이 종류입니다(Q·S·B). 낼 것이 없으면 빈 목록.
   (가) 질문 줄 — 학생에게 보일 예/아니요 질문. 완성본 카드의 「${who}」(eligibility) 줄 가운데, 학생 본인만 아는 사실(이수 학점·수료한 프로그램·소속·활동 이력·처지 등)을 물어야 맞는지 알 수 있는 줄마다 하나씩(앱이 학년·성적·소득 구간·학과·지역은 이미 압니다 — 그것만 묻는 줄에는 내지 않습니다).
       Q || 자격 줄 || 질문 || 예이면 || 아니요이면 || 처지 || 근거
       - 자격 줄: 완성본 eligibility 의 한 줄, 글자 그대로
       - 질문: 「…인가요?」「…했나요?」 꼴의 쉬운 말로, 예/아니요로 답할 수 있게
       - 예이면 · 아니요이면: 학생이 그렇게 답하면 이 줄이 yes(충족) · no(미충족) · unknown(알 수 없음) 가운데 무엇인지 — 영어 낱말 하나로
         🔴 그 답만으로 미충족이 확실할 때만 no — 예외·대체 조건·「등」으로 열린 목록이면 unknown 으로 둡니다(틀린 미충족은 학생이 받을 장학금을 놓치게 합니다).
       - 처지: 그 줄이 아래 처지 하나를 묻는 것이면 「trait:열쇠」, 아니면 「-」. 처지에 이으면 앱은 제 질문(예/아니요)으로 묻고 그 답을 다른 공고에도 씁니다. 처지: ${traits}
       - 근거: 그 조건을 적은 원문 문장 그대로(원문에 없으면 그 질문은 버려집니다)
   (나) 문서 줄 — 첨부 가운데 신청 양식(form·mixed)이 **없을 때만** 학생이 제출할 자체 제작 문서의 뼈대. 있으면 S·B 줄을 내지 않습니다.
       S || 절 이름 || 안내 || 근거          ← 절 하나. 안내 = 무엇을 쓰라는지 원문에 근거한 한두 문장 · 근거 = 그 원문 문장 그대로
       B || 칸 이름 || 채울 곳              ← 바로 앞 S 절에 든 칸 하나
       - 채울 곳: 학적정보면 「profile:칸」(칸 = ${PROFILE_KEYS.join('·')}) · 질문 줄의 답으로 채울 칸이면 「ask:번호」(Q 줄의 차례, 0부터) · 학생이 긴 글을 쓰는 칸(지원 동기·자기소개·활동 계획 등)이면 「write」 · 짧게 적는 칸이면 「-」
       - 🔴 원문에 없는 서류·항목·분량을 지어내지 않습니다. 글을 쓰는 서류(자기소개서·지원 동기 등)는 그 절에 「write」 칸 하나를 두고(칸 이름 = 쓸 글의 이름), 분량·쓸 내용은 안내에 원문대로 적습니다.`;
}
