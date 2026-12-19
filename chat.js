/* ============================================================
   한대장 — 장학금 도우미 '대장님' (안내봇)
   ------------------------------------------------------------
   ⚠️ 이 파일의 단 하나의 규칙: **앱이 이미 아는 것만 말한다.**

   답은 전부 아래 네 곳에서만 나온다.
     · 정식 등록 공고(data/registered.json) — 매칭 엔진이 내 프로필로 판정한 결과
     · 실시간 공고 피드(data/notices.json) — 제목과 링크만 아는 것이라 그렇게만 말한다
     · 내 신청 내역(state.applications)과 서류 보관함
     · 공고 원문 발췌(excerpts) — 원문 문장 그대로
     · 자주 묻는 질문(app.js FAQ_ITEMS) — 고객센터와 **같은 원본**, 답 문장 그대로
       (2026-09-15 · 노션 UI-11 "도움말·자주 묻는 질문을 챗봇으로")

   못 찾으면 **지어내지 않고 "못 찾았다"고 말한다.** 이것이 운영 원칙 6·8-1
   (가짜 공지 금지 · 추론 금지)을 챗봇에서 지키는 방법이다. 금액을 모르는 공고에
   그럴듯한 숫자를 붙이거나, 마감을 짐작해서 말하는 것은 '없는 것보다 나쁘다'.

   판정은 절대 여기서 새로 만들지 않는다 — 자격은 match-engine.js의 evaluate,
   마감은 app.js의 dday를 그대로 쓴다. 여기에 판정 규칙을 한 벌 더 만들면
   **화면과 챗봇이 서로 다른 말을 하게 된다**(알림을 match-engine으로 합친 것과 같은 이유).
   ============================================================ */

/* ---------------- 도우미가 쓰는 재료 (없으면 조용히 비운다) ----------------
   app.js·data.js가 아직 안 읽혔거나 검사 환경에서 일부가 없어도
   도우미 때문에 앱이 죽으면 안 된다. */
function chatSafe(fn, fallback) {
  try {
    const v = fn();
    return v === undefined || v === null ? fallback : v;
  } catch (e) {
    return fallback;
  }
}

function chatMatches() {
  /* 내 프로필로 판정된 전체 공고 — 화면(탐색 탭)이 쓰는 것과 같은 함수 */
  /* 🔴 한국장학재단 등록분은 도우미가 다루지 않는다 (2026-08-30).
     이 파일의 전제는 **우리가 읽은 공고 원문을 그대로 인용한다**는 것인데, KOSAF 는
     재단이 적어 둔 칸이지 원문이 아니라 인용할 문장이 없다. 그대로 넣었더니
     인용 없이 "등록 공고 4건을 찾았어요"라고 답해 버렸다(verify-chat 이 잡았다).
     못 찾으면 지어내지 않고 '못 찾았다'고 말하는 것이 이 파일의 존재 이유다. */
  return chatSafe(() => getMatches().filter((m) => m.sch.sourceKind !== 'kosaf'), []);
}

/* '지금 지원할 수 있는 것' — 홈 히어로와 **같은 기준**을 쓴다.
   자격이 되고, 마감이 안 지났고, 오래되어 숨긴 공고가 아닌 것. */
function chatApplyable() {
  return chatMatches().filter((m) =>
    ['eligible', 'selective'].includes(m.result.status) &&
    chatSafe(() => dday(m.sch.deadline).days, 0) >= 0 &&
    chatSafe(() => notStale(m.sch), true));
}

/* 우리 학교 실시간 공고 — 제목과 링크만 아는 목록.
   ⚠️ liveNotices는 배열이 아니라 `{ updatedAt, items }` 꼴이다(app.js loadNotices).
   배열로 착각하면 여기서 통째로 넘어져 도우미가 답을 못 한다 — 실제로 겪었다. */
function chatNotices() {
  const doc = chatSafe(() => (typeof liveNotices !== 'undefined' && liveNotices) || null, null);
  const p = chatSafe(() => state.profile, null);
  if (!doc || !p) return [];
  const list = Array.isArray(doc) ? doc : (doc.items || []);
  return list.filter((n) => chatSafe(() => noticeForProfile(n, p), false));
}

/* ---------------- 말에서 낱말 뽑기 ----------------
   한국어는 낱말 뒤에 조사가 붙어서 '기숙사비를'과 '기숙사비'가 달라진다.
   그대로 비교하면 못 찾으므로 꼬리를 떼고 본다. 어렵게 만들 필요는 없다 —
   못 찾으면 정직하게 '못 찾았다'고 말하면 되기 때문이다. */
const CHAT_STOP = new Set([
  '장학금', '장학', '공고', '신청', '알려줘', '알려', '있어', '있나', '있나요', '뭐가', '뭐',
  '어떤', '어떻게', '언제', '얼마', '해줘', '주세요', '싶어', '하고', '그리고', '지금', '내가',
  '나는', '저는', '제가', '우리', '학교', '것', '거', '좀', '요', '까지', '부터', '관련', '대해',
  /* 🔴 **거의 모든 공고에 들어 있는 낱말**은 찾은 것이 아니다 (2026-08-30).
     `쿼카 사육 지원금 있어?` 에 `지원금` 하나로 3건이 걸려 도우미가
     "등록 공고 3건을 찾았어요"라고 답했다 — 모르면서 아는 척한 것이다(이 파일의 존재 이유가
     정확히 그 반대다). `장학금`·`장학`이 이미 빠져 있었는데 같은 갈래를 빠뜨렸다.
     ⚠️ 넣어도 진짜 검색은 안 죽는다 — `기숙사비 지원금` 은 `기숙사비` 로 찾는다. */
  '지원금', '지원', '장학생', '모집', '선발', '대상', '안내', '혜택', '사업', '제도', '정보',
]);
const CHAT_TAIL = /(으로|에서|에게|에는|이나|이란|라는|보다|처럼|까지|부터|한테|들이|들을|들은|은|는|이|가|을|를|의|에|도|만|와|과|랑|로|나)$/;

function chatTokens(q) {
  return String(q || '')
    .toLowerCase()
    .replace(/[^0-9a-zㄱ-ㅎ가-힣\s]/g, ' ')
    .split(/\s+/)
    .map((w) => {
      const cut = w.replace(CHAT_TAIL, '');
      return cut.length >= 2 ? cut : w;   // 꼬리를 떼서 한 글자가 되면 원래 낱말을 쓴다
    })
    .filter((w) => w.length >= 2 && !CHAT_STOP.has(w));
}

/* ---------------- ① 같은 뜻 다른 말 ----------------
   못 찾는 질문의 가장 큰 몫은 **낱말이 달라서**다. 학생은 '기숙사비'라고 하는데
   공고는 '생활관'이라고 쓴다. AI 없이 말귀의 절반을 사는 가장 싼 방법이라 여기부터 채운다.
   한 줄이 한 무리 — 그 안의 낱말은 서로 바꿔 찾는다. 새 낱말은 이 표에만 추가하면 된다. */
const CHAT_SYNONYMS = [
  ['기숙사', '생활관', '기숙', '주거', '거주', '숙소', '사생'],
  ['등록금', '학비', '수업료', '납입금'],
  ['성적우수', '면학', '학업우수', '우수장학', '성적'],
  ['근로', '근로장학', '알바', '아르바이트', '교내근로'],
  ['생활비', '생활지원', '학업장려', '생활안정'],
  ['국가장학금', '국장', '한국장학재단', '재단'],
  ['교환학생', '해외', '유학', '어학연수', '파견'],
  ['기초생활', '수급', '차상위', '저소득'],
  ['다자녀', '다둥이', '세자녀'],
  ['보훈', '국가유공자', '유공자'],
  ['장애', '장애인', '장애학생'],
  ['다문화', '탈북', '새터민', '북한이탈'],
  ['자기소개서', '자소서'],
  ['추천서', '추천'],
  ['증명서', '서류', '제출서류'],
  ['마감', '기한', '접수기간', '신청기간'],
  ['이공계', '이공', '과학기술', '공학'],
  ['취업', '진로', '인턴', '현장실습'],
  ['봉사', '봉사활동', '사회공헌'],
];

/* 초성만 쳐도 찾게 — '한국장학재단'을 'ㅎㄱㅈㅎㅈㄷ'으로 치는 학생이 있다 */
const CHO = ['ㄱ','ㄲ','ㄴ','ㄷ','ㄸ','ㄹ','ㅁ','ㅂ','ㅃ','ㅅ','ㅆ','ㅇ','ㅈ','ㅉ','ㅊ','ㅋ','ㅌ','ㅍ','ㅎ'];
function chatChosung(s) {
  return String(s || '').split('').map((ch) => {
    const code = ch.charCodeAt(0) - 0xac00;
    return code >= 0 && code <= 11171 ? CHO[Math.floor(code / 588)] : ch;
  }).join('');
}
const chatIsChosung = (w) => /^[ㄱ-ㅎ]{2,}$/.test(w);

/* 오타 하나까지는 봐준다 — 편집거리 1 (폰 입력은 오타가 기본이다).
   너무 짧은 낱말에 쓰면 엉뚱한 것이 걸리므로 3글자 이상에서만. */
function chatNear(a, b) {
  if (a === b) return true;
  if (a.length < 3 || Math.abs(a.length - b.length) > 1) return false;
  let i = 0, j = 0, diff = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) { i++; j++; continue; }
    if (++diff > 1) return false;
    if (a.length === b.length) { i++; j++; }
    else if (a.length > b.length) i++;
    else j++;
  }
  return diff + (a.length - i) + (b.length - j) <= 1;
}

/* 낱말을 같은 뜻 무리로 넓힌다 */
function chatExpandWords(words) {
  const out = new Set(words);
  words.forEach((w) => CHAT_SYNONYMS.forEach((group) => {
    if (group.some((g) => g === w || w.includes(g) || g.includes(w))) group.forEach((g) => out.add(g));
  }));
  return Array.from(out);
}

/* ---------------- 공고 찾기 (키워드) ----------------
   이름 > 주관기관 > 요약·원문 발췌 순으로 점수를 준다. */
function chatSearch(q, limit = 4) {
  const raw = chatTokens(q);
  if (!raw.length) return [];
  const words = chatExpandWords(raw);                       // ① 같은 뜻 다른 말
  const chosung = raw.filter(chatIsChosung);                // ③ 초성만 친 경우

  const rank = (fuzzy) => chatMatches().map((m) => {
    const s = m.sch;
    const name = String(s.name || '').toLowerCase();
    /* 🔴 **"모른다"고 적어 둔 주관 기관으로는 점수를 주지 않는다** (2026-09-18 코드 리뷰).
       수집 로봇이 못 읽은 공고는 전부 `주관 기관 원문 확인` 이라 글자가 똑같다. 그대로 두면
       '원문'·'확인' 같은 흔한 두 글자만으로 **서로 무관한 수십 건이 한꺼번에 +2** 를 받아,
       "원문 확인은 어디서 해?" 같은 질문에 엉뚱한 공고를 "찾았어요"로 내민다.
       못 찾으면 지어내지 않고 못 찾았다고 말하는 것이 이 파일의 존재 이유다(운영 원칙 6·8-1). */
    const rawProv = String(s.provider || '');
    const provider = /원문 확인|미확인/.test(rawProv) ? '' : rawProv.toLowerCase();
    /* `amountNote` — 금액을 숫자로 못 읽은 층2 공고에서 재단이 적어 둔 원문(app.js).
       카드에는 안 뜨지만 상세에는 뜨므로, 도우미도 같은 재료를 봐야 화면과 말이 갈라지지 않는다. */
    const body = [s.summary, s.amount, s.amountNote, s.note, ...(s.excerpts || []), ...(s.eligibilityLines || [])]
      .join(' ').toLowerCase();
    /* 원문 전문은 앱이 통째로 갖고 있기엔 너무 크다 — 로봇이 만들어 둔 검색용 요약만 본다 */
    const deep = chatDeepText(s.id);
    let score = 0;
    words.forEach((w) => {
      if (name.includes(w)) score += 3;
      if (provider.includes(w)) score += 2;
      if (body.includes(w)) score += 1;
      if (deep && deep.includes(w)) score += 1;             // ⑤ 원문 전문
    });
    chosung.forEach((w) => {
      if (chatChosung(name).includes(w)) score += 3;
      if (chatChosung(provider).includes(w)) score += 2;
    });
    if (fuzzy && !score) {
      /* ③ 오타 — 엄밀히 찾아 아무것도 없을 때만 본다(넓게 쓰면 엉뚱한 게 걸린다) */
      const nameWords = (name + ' ' + provider).split(/[\s()·,]+/).filter((w) => w.length >= 3);
      if (raw.some((w) => w.length >= 3 && nameWords.some((n) => chatNear(w, n)))) score += 2;
    }
    /* 마감된 공고·오래된 공고는 뒤로 (아예 빼지는 않는다 —
       "내가 신청했던 그거" 를 찾는 경우가 있다) */
    if (score && chatSafe(() => dday(s.deadline).days, 0) < 0) score -= 2;
    return { ...m, score };
  }).filter((m) => m.score > 0).sort((a, b) => b.score - a.score || b.fit - a.fit);

  const strict = rank(false);
  return (strict.length ? strict : rank(true)).slice(0, limit);
}

/* ---------------- ⑤ 원문 전문 검색 ----------------
   공고 원문은 통째로 받으면 무겁다(수백 KB). 그래서 로봇이 **검색용 요약**만 따로 만들어 두고
   (collector/build-search-index.mjs → data/search-index.json) 앱은 그것만 읽는다.
   푸시 서버가 요약 파일만 읽게 한 것과 같은 발상이다. 파일이 없으면 그냥 없는 대로 동작한다. */
let chatIndex = null;
function chatLoadIndex() {
  if (typeof fetch !== 'function') return;
  fetch('data/search-index.json', { cache: 'no-store' })
    .then((r) => (r.ok ? r.json() : null))
    .then((d) => { if (d && d.items) chatIndex = d.items; })
    .catch(() => { /* 없으면 없는 대로 — 등록 공고 정보만으로 찾는다 */ });
}
function chatDeepText(id) {
  return chatIndex && chatIndex[id] ? chatIndex[id] : '';
}

/* ---------------- ② 되묻기 ----------------
   못 찾았을 때 그냥 "없어요"로 끝내지 않고 **비슷한 것 3개**를 되묻는다.
   대화형의 진짜 이점이고 규칙만으로 된다. 여기서도 지어내지 않는다 — 실제 등록 공고만 고른다. */
function chatClarify(q, limit = 3) {
  const raw = chatTokens(q);
  if (!raw.length) return [];
  const grams = new Set();
  raw.forEach((w) => { for (let i = 0; i + 2 <= w.length; i++) grams.add(w.slice(i, i + 2)); });
  if (!grams.size) return [];
  return chatMatches().map((m) => {
    const hay = (String(m.sch.name || '') + ' ' + String(m.sch.provider || '')).toLowerCase();
    let hit = 0;
    grams.forEach((g) => { if (hay.includes(g)) hit++; });
    return { ...m, hit };
  }).filter((m) => m.hit > 0)
    .sort((a, b) => b.hit - a.hit || b.fit - a.fit)
    .slice(0, limit);
}

/* 실시간 공고에서 찾기 — 제목만 있으므로 제목만 본다 */
function chatSearchNotices(q, limit = 3) {
  const words = chatTokens(q);
  if (!words.length) return [];
  return chatNotices()
    .filter((n) => words.some((w) => String(n.title || '').toLowerCase().includes(w)))
    .slice(0, limit);
}

/* ---------------- ④ 앞 대화 기억 (한 턴) ----------------
   "그거 서류 뭐야?" 처럼 앞에서 말한 공고를 가리키는 질문을 받는다. 이게 없으면
   대화창이 아니라 검색창이다. 다만 **한 턴만** 기억한다 — 오래 들고 있으면
   엉뚱한 공고 이야기를 계속하게 되고, 그게 곧 지어내는 답이 된다. */
let chatFocusId = null;
const CHAT_PRONOUN = /(그거|그건|그것|이거|이건|저거|아까|방금|위에|그 장학금|해당|거기)/;

function chatRemember(sch) { if (sch && sch.id) chatFocusId = sch.id; }
function chatFocusSch() {
  if (!chatFocusId) return null;
  const hit = chatMatches().find((m) => m.sch.id === chatFocusId);
  return hit || null;
}

/* 질문이 가리키는 공고 하나를 고른다 — 이름으로 못 찾으면 앞에서 말한 그 공고 */
/* 찾은 공고의 **이름·기관**에 물은 낱말(같은 뜻 무리 포함)이 들어 있는가 — 본문에서만 걸린 것은 '그 공고'가 아니다 */
function chatNameHit(m, q) {
  const hay = `${m.sch.name || ''} ${/원문 확인|미확인/.test(String(m.sch.provider || '')) ? '' : m.sch.provider || ''}`.toLowerCase();
  const raw = chatTokens(q);
  return chatExpandWords(raw).some((w) => w.length >= 2 && hay.includes(w))
    || raw.filter(chatIsChosung).some((w) => chatChosung(hay).includes(w));
}

function chatPickTarget(q) {
  /* 🔴 **이름에서 찾은 것만** 그 공고로 본다 (2026-11-20). 본문 낱말만으로 고르면 `서류 뭐 준비해?` 가
     본문에 '서류'가 든 아무 공고 하나의 서류를 답했다 — 일반 질문에는 일반 답(자주 요구하는 서류)이 맞다. */
  const hit = chatSearch(q, 1)[0];
  if (hit && chatNameHit(hit, q)) { chatRemember(hit.sch); return hit; }
  const words = chatTokens(q);
  /* 가리키는 말이 있거나, 찾을 낱말이 아예 없으면(= "서류 뭐야?") 앞 공고를 뜻한다 */
  if (CHAT_PRONOUN.test(String(q)) || !words.length) return chatFocusSch();
  return null;
}

/* ---------------- ⑦ 못 알아들은 질문 세기 (기기 안에서만) ----------------
   무엇을 못 알아듣는지 세어야 다음에 뭘 고칠지 알 수 있다. 지금은 깜깜하다.
   🔴 기기 밖으로 보내지 않는다 — 질문에는 학교·전공이 드러날 수 있다.
   나중에 보내기로 하면 그때 사용자에게 물어보고 보내면 된다. */
const CHAT_MISS_KEY = 'handaejang.chatMiss';
function chatMissLog(q) {
  try {
    const box = JSON.parse(localStorage.getItem(CHAT_MISS_KEY) || '{}');
    const key = String(q).trim().slice(0, 40);
    box[key] = (box[key] || 0) + 1;
    const keys = Object.keys(box);
    if (keys.length > 50) delete box[keys[0]];       // 무한정 쌓이지 않게
    localStorage.setItem(CHAT_MISS_KEY, JSON.stringify(box));
  } catch (e) { /* 저장 못 해도 답하는 데는 지장 없다 */ }
}
function chatMissReport() {
  try { return JSON.parse(localStorage.getItem(CHAT_MISS_KEY) || '{}'); } catch (e) { return {}; }
}

/* ---------------- 답 만들기 ----------------
   { text, cards, notices, note, actions } 를 돌려준다.
   text  = 도우미가 하는 말 (반드시 앱이 아는 사실만)
   cards = 보여 줄 공고 (누르면 기존 상세 화면이 열린다)
   note  = 한계·주의 (모르는 것은 모른다고 적는 자리)
   🔴 정보 답에는 권유 꼬리·카드·단추가 이미 말하는 것의 되풀이를 붙이지 않는다 —
      빈 답의 다음 행동은 문장 대신 actions 단추로(2026-12-07 해피토크 정리 · chat-kb.js 머리말과 같은 규칙).
   🔴 대장님 말투(해요·주세요·드려요·드릴게요·느낌표·이모지)와 인사·잡담은 줄이지 않는다 — 2026-08-29 개발자 지시
      "대장님은 사용자가 직접 대화하는 창구이므로 그대로 변경사항 없이 놔둬"(verify/ui-tone.mjs 머리말 · 그래서 말투 관문이 chat*.js 를 안 본다).
      12-07 정리가 말투까지 걷은 자리는 2026-12-19 되살렸다(첫 인사·잡담·되묻기·오류 답 · 정보 답의 말투) — 사실 바로잡기는 그대로 둔다. */

/* 🔴 차례는 **화면과 같은 함수로** 정한다 (2026-09-21 코드 리뷰).
   예전엔 `b.fit - a.fit` 로 raw 점수만 봤다. 점수는 순서를 정할 뿐 뜻은 배지가 전하는데,
   도우미에는 배지가 없어서 **'자격 미확인'(FIT_UNREAD 35)이 우리가 실제로 확인한
   부분 충족(예: 33%)보다 위로** 올라갔다 — 확인 안 한 것을 먼저 권하는 꼴이다.
   화면은 `fitRank` 로 그 갈래를 먼저 가른다(적합 0 · 미확인 1 · 미달 2). 같은 것을 쓴다.
   ⚠️ app.js 의 전역이라 없을 수도 있다고 보고 못 찾으면 예전 방식으로 떨어진다. */
function chatByFit(list) {
  const rank = (m) => chatSafe(() => (typeof fitRank === 'function' ? fitRank(m) : 0), 0);
  return list.slice().sort((a, b) => rank(a) - rank(b) || b.fit - a.fit);
}

function chatAnswerApplyable() {
  const list = chatByFit(chatApplyable());
  if (!list.length) {
    return {
      text: '지금 조건에 맞는 공고를 찾지 못했어요.',
      note: '성적·소득구간·특별자격을 채우면 판정되는 공고가 늘어요.',
      /* 도우미 시트가 하단 탭을 덮고 있어 빈 답의 다음 행동은 단추로 준다(2026-12-07 해피토크 정리 — 문장 대신 단추) */
      actions: [{ act: 'explore', label: '장학금 탭에서 전체 보기' }],
    };
  }
  const now = list.filter((m) => m.result.status === 'eligible').length;
  const sel = list.filter((m) => m.result.status === 'selective').length;
  return {
    text: `지원할 수 있는 공고 ${list.length}건(바로 신청 ${now} · 선발 심사형 ${sel})이에요.`,
    cards: list.slice(0, 4),
    actions: [{ act: 'explore', label: '장학금 탭에서 전체 보기' }],
    /* 2026-11-21 개발자 지시로 지움(학생이 읽지 않는 안내) */
  };
}

function chatAnswerDeadline() {
  const withDate = chatApplyable()
    .filter((m) => m.sch.deadline)
    .sort((a, b) => chatSafe(() => deadlineTs(a.sch), 0) - chatSafe(() => deadlineTs(b.sch), 0));
  const noDate = chatApplyable().filter((m) => !m.sch.deadline).length;

  if (!withDate.length) {
    return {
      text: '마감일이 확인된 공고가 지금은 없어요.',
      note: noDate
        /* 링크 이름은 공고마다 다르다(원문 공고·게시판 목록·재단 홈페이지 — source-link.js · 2026-10-03) — 한 이름으로 부르지 않는다 */
        ? `지원할 수 있는 ${noDate}건의 마감일은 공고 맨 아래 링크에서 확인해 주세요.`
        : '',
    };
  }
  const soon = withDate[0];
  const d = chatSafe(() => dday(soon.sch.deadline), { label: '' });
  return {
    /* 대장님 말투(「보여 드릴게요」)는 원래 글자 그대로(2026-08-29 지시 · 12-19 되살림) — dday 가 넘어져 label 이 비면 「이고 D-n」만 뺀다(12-07 정리의 넘어짐 막이는 남긴다) */
    text: `가장 급한 건 '${soon.sch.name}'${d.label ? `이고 ${d.label}` : ''}이에요. 마감이 확인된 공고 ${withDate.length}건을 가까운 순서로 보여 드릴게요.`,
    cards: withDate.slice(0, 4),
    actions: [{ act: 'notify', label: '마감 알림 켜기' }],
    /* 앞 문장의 '나머지'가 아니라 마감일이 없는 다른 공고다 — 앱이 같은 대상을 부르는 말 「날짜 없는 공고」(공고 보관함) */
    note: noDate ? `날짜 없는 ${noDate}건은 공고 맨 아래 링크에서 마감일을 봐 주세요.` : '',
  };
}

function chatAnswerAmount() {
  const list = chatApplyable();
  const known = list.filter((m) => m.sch.amountValue);
  const total = known.reduce((sum, m) => sum + (m.sch.amountValue || 0), 0);
  const unknown = list.length - known.length;

  if (!known.length) {
    return {
      text: '금액을 숫자로 확인한 공고가 아직 없어요.',
      /* 지원할 수 있는 공고가 0건이면 「0건의 금액은…」이 되므로 그때는 비운다 */
      note: list.length ? `지원할 수 있는 ${list.length}건의 금액은 공고 맨 아래 링크에서 확인해 주세요.` : '',
    };
  }
  return {
    text: `금액이 확인된 ${known.length}건을 더하면 최대 ${chatSafe(() => won(total), total + '원')}이에요.`,
    cards: known.sort((a, b) => (b.sch.amountValue || 0) - (a.sch.amountValue || 0)).slice(0, 4),
    actions: [{ act: 'explore', label: '장학금 탭에서 전체 보기' }],
    note: unknown ? `금액이 안 적힌 ${unknown}건은 공고 맨 아래 링크에서 봐 주세요.` : '',
  };
}

function chatAnswerDocuments(q) {
  /* 특정 공고를 물었으면 그 공고의 서류를, 아니면 자주 필요한 서류를 모아서.
     "그거 서류 뭐야?"처럼 앞에서 말한 공고를 가리키는 경우도 chatPickTarget이 받는다. */
  const hit = chatPickTarget(q);
  /* 자리표시 줄(「지원 자격·제출 서류는 원문 공고에서 확인」)은 서류가 아니다 — 앱 화면과 같은 꼴(app.js DOC_PLACEHOLDER · 2026-11-15 리뷰) */
  /* 자리표시뿐인 공고는 서류가 없는 공고와 같이 아래 일반 답으로 간다(학생 화면에 '원문에서 확인'류 말은 쓰지 않는다 · 11-15 결정) */
  const realDocs = (sch) => (sch.documents || []).filter((doc) => !DOC_PLACEHOLDER.test(String(doc || '')));
  if (hit && realDocs(hit.sch).length) {
    const rows = realDocs(hit.sch).map((doc) => {
      const st = chatSafe(() => docWalletStatus(doc), null);
      const name = docShortName(doc);   // 끝 괄호만 뗀다 — data.js 한 곳(리뷰 10·11차 · 앱 체크리스트와 같은 함수)
      if (st && st.ok) return `✓ ${name} — 보관함에 있어요`;
      return `□ ${name}`;
    });
    return {
      text: `'${hit.sch.name}'에 필요한 서류예요.`,
      list: rows,
      cards: [hit],
      actions: [{ act: 'detail:' + hit.sch.id, label: '신청 준비하기' }, { act: 'wallet', label: '서류 보관함 열기' }],
      /* 2026-11-21 개발자 지시로 지움(학생이 읽지 않는 안내) */
    };
  }

  const count = {};
  chatApplyable().forEach((m) => realDocs(m.sch).forEach((doc) => {
    const name = docShortName(doc);
    count[name] = (count[name] || 0) + 1;
  }));
  const top = Object.entries(count).sort((a, b) => b[1] - a[1]).slice(0, 6);
  if (!top.length) {
    return {
      text: '지원 가능한 공고에서 서류 정보를 찾지 못했어요.',
      /* 이 갈래는 서류 목록(documents)이 어디에도 없을 때만 온다 — 열어도 목록이 없으니 서류가 실제로 있는 자리를 가리킨다 */
      note: '서류는 공고 상세의 첨부·원문에서 봐 주세요.',
    };
  }
  const rows = top.map(([name, n]) => {
    const st = chatSafe(() => docWalletStatus(name), null);
    const slot = chatSafe(() => slotForDoc(name), null);
    const where = slot ? ` — ${slot.issue}` : '';
    return `${st && st.ok ? '✓' : '□'} ${name} (${n}건에서 필요)${st && st.ok ? ' — 보관함에 있어요' : where}`;
  });
  return {
    text: '지금 지원 가능한 공고에서 자주 요구하는 서류예요.',
    list: rows,
    actions: [{ act: 'wallet', label: '서류 보관함 열기' }],
    /* 2026-11-21 개발자 지시로 지움(학생이 읽지 않는 안내) */
  };
}

function chatAnswerHowTo(q) {
  const hit = chatPickTarget(q);
  if (hit) {
    const label = chatSafe(() => submitChannelLabel(hit.sch), '');
    return {
      text: `'${hit.sch.name}'의 접수 방법이에요. ${label}`,
      cards: [hit],
      actions: [{ act: 'detail:' + hit.sch.id, label: '신청 준비하기' }],
      note: '최종 제출은 학교·재단 시스템에서 해요. 원문 공고에서 한 번 더 확인해 주세요.',
    };
  }
  /* 🔴 갈래를 **손으로 적지 않는다** (2026-09-21 코드 리뷰에서 잡힘).
     예전엔 네 줄을 여기 베껴 두고 "네 가지로 나눠 안내해요"라고 말했는데, data.js 에
     '접수 방법 미확인' 갈래가 생기자 **등록 68건 중 43건이 목록에 없는 답**을 받게 됐다.
     이제 라벨 원본(`SUBMIT_CHANNEL_LABEL`)에서 끌어오므로 갈래가 늘어도 어긋나지 않고,
     학생이 카드에서 보는 문구와 도우미가 말하는 문구가 **글자까지 같다**. */
  const kinds = chatSafe(() => Object.values(SUBMIT_CHANNEL_LABEL), []) || [];
  if (!kinds.length) {
    return { text: '접수 방법은 공고마다 달라요. 공고 이름을 함께 물어봐 주세요.' };
  }
  return {
    text: '접수 방법은 공고마다 달라요.',
    list: kinds,
    note: '공고 이름을 함께 물어보시면 그 공고가 어디에 해당하는지 알려 드릴게요. (예: "○○장학금 어떻게 신청해?")',
  };
}

function chatAnswerMyApps() {
  const apps = chatSafe(() => state.applications, []) || [];
  if (!apps.length) {
    /* 신청내역 화면의 같은 빈 화면(app-my.js renderApplications)과 한 모양 — 한 줄 + 단추 하나(2026-12-07 해피토크 정리) */
    return {
      text: '아직 준비한 장학금이 없어요.',
      actions: [{ act: 'explore', label: '장학금 둘러보기' }],
    };
  }
  const rows = apps.map((a) => {
    if (String(a.id).startsWith('act:')) return null;   // 활동 신청(6-2)은 「준비한 장학금」에 세지 않는다
    const sch = chatSafe(() => findSch(a.id), null);
    if (!sch) return null;
    const step = chatSafe(() => APP_STEPS[effectiveStep(a, sch)], '준비 완료');
    return `· ${sch.name} — ${step}`;
  }).filter(Boolean);
  return {
    text: `준비한 장학금이 ${rows.length}건 있어요.`,
    list: rows,
    actions: [{ act: 'applications', label: '신청내역 열기' }],
    note: '제출·발표 결과는 신청내역 탭에서 직접 기록해 주세요.',
  };
}

function chatAnswerHelp() {
  return {
    text: '이렇게 물어보세요.',
    /* 예시 질문만 — 꼬리 설명은 답을 미리 읽어 주는 말이라 뗐다(2026-12-07 해피토크 정리) */
    list: [
      '"○○장학금 지원 자격 알려줘"',
      '"○○장학금 원문 링크" · "마감 언제야" · "서류" · "신청 방법" · "문의처"',
      '"지금 뭐 신청할 수 있어?"',
      '"마감 임박한 거 알려줘"',
      '"서류 뭐 준비해?"',
      '"기숙사"처럼 낱말로 찾기',
      '"내 신청 현황"',
      '"서류함 어떻게 써?" · "알림 끄는 법"',
    ],
    /* 2026-11-21 개발자 지시로 지움(학생이 읽지 않는 안내) */
  };
}

/* ============================================================
   공고 한 건의 칸 묻기 · 지식(chat-kb.js) 답 (2026-11-20 개발자 지시)
   ------------------------------------------------------------
   *"공고의 세부적인 사항들에 대해 사용자가 요청했을때, 그에 대한 정확한 정보나 지침사항을
   제시할 수 있어야함 ex) ~공고의 지원자격을 알려줘 / ~공고의 원문 링크는 뭐야?"*

   🔴 칸마다 **앱이 이미 가진 값**만 쓴다 — 상세 시트와 같은 함수(requirementLines·sourceLink·dday·
      submitChannelLabel)를 부른다. 문장은 원문 그대로(quotes)이고, 없으면 지어내지 않고 원문 링크를 준다.
   🔴 어느 공고인지는 이름으로만 고른다(chat-nlu nluFindByName). 이름이 둘 이상에 걸리면 **고르지 않고
      되묻는다** — 엉뚱한 공고의 마감을 말하는 것이 가장 해롭다.
   ============================================================ */
/* 토씨 — 받침이 있으면 앞 것(은·이·을), 없으면 뒤 것(는·가·를). 이름 끝의 괄호·기호는 건너뛰고 마지막 한글로 본다 */
function chatJosa(word, withBatchim, without) {
  const hs = String(word || '').match(/[가-힣]/g);
  if (!hs) return `${withBatchim}(${without})`;
  const c = hs[hs.length - 1].charCodeAt(0) - 0xac00;
  return c % 28 ? withBatchim : without;
}
const chatEun = (w) => `'${w}'${chatJosa(w, '은', '는')}`;
const chatEul = (w) => `${w}${chatJosa(w, '을', '를')}`;

const CHAT_FIELD_WORD = {
  elig: '지원 자격', link: '원문 링크', deadline: '마감', announce: '발표', amount: '금액', documents: '제출 서류',
  attach: '첨부 파일', how: '신청 방법', contact: '문의처', count: '선발 인원', dup: '중복 수혜', provider: '주관 기관', summary: '정보',
};

/* 이름으로 고를 수 있는 것 전부 — 정식 등록(층2 포함) · 대외활동 · 우리 학교 게시판 글 */
function chatFieldEntries() {
  const regs = chatSafe(() => getMatches(), []).map((m) => ({
    key: 'r:' + m.sch.id, m,
    names: [m.sch.name, chatSafe(() => cardTitle(m.sch), ''), m.sch.boardTitle, `${m.sch.provider || ''} ${m.sch.name}`],
  }));
  const acts = chatSafe(() => (typeof activitiesForMe === 'function' ? activitiesForMe() : []), []).map((a) => ({
    key: 'a:' + a.url, act: a, names: [a.title, `${a.host || ''} ${a.title}`],
  }));
  const notes = chatNotices().map((n) => ({ key: 'n:' + (n.url || n.title), notice: n, names: [n.title] }));
  return regs.concat(acts, notes);
}
function chatEntryName(e) {
  return e.m ? e.m.sch.name : e.act ? e.act.title : e.notice ? e.notice.title : '';
}

let chatFocusKey = null;      // 칸 묻기에서 마지막으로 말한 것(정식 등록·활동·게시판 글 모두) — "그거 링크는?"
function chatFocusEntry() {
  if (!chatFocusKey) return null;
  return chatFieldEntries().find((e) => e.key === chatFocusKey) || null;
}

/* 질문이 가리키는 것 하나 — { entry } · 여럿이면 { ambiguous: [entry…] } · 없으면 null */
function chatPickEntry(q) {
  const entries = chatFieldEntries();
  const found = chatSafe(() => nluFindByName(q, entries.map((e) => ({ key: e.key, names: e.names })), 6), []);
  const top = found[0];
  if (top && top.score >= 0.8) {
    const byKey = (k) => entries.find((e) => e.key === k);
    const close = found.filter((f) => f.score >= 0.8 && top.score - f.score < 0.035).map((f) => byKey(f.key)).filter(Boolean);
    if (close.length > 1 && top.score < 0.999) {
      /* 같은 공고가 여러 자리에 있다 — 정식 등록과 그 학교 게시판 글, 두 캠퍼스에 같은 제목으로 실린 등록.
         🔴 이름이 같은 후보를 되묻기 칩으로 늘어놓으면 눌러도 또 같은 질문이 돌아온다(실측: 같은 제목 칩 둘).
         정식 등록이 **한 이름**뿐이면 그것을 고른다(원문을 읽어 칸이 채워진 쪽) · 아니면 이름이 하나뿐일 때 그것. */
      const nm = (e) => nluNorm(chatEntryName(e));
      const regNames = [...new Set(close.filter((e) => e.m).map(nm))];
      if (regNames.length === 1) return { entry: close.find((e) => e.m) };
      const names = [...new Set(close.map(nm))];
      if (names.length === 1) return { entry: close[0] };
      const uniq = names.map((n) => close.find((e) => nm(e) === n));
      return { ambiguous: uniq };
    }
    return { entry: byKey(top.key) };
  }
  /* 이름이 아니라 **뜻**으로 가리킨 것 — `기숙사 장학금 마감`(공고 이름엔 '생활관'·'Dorm').
     낱말 검색(chatSearch · 같은 뜻 무리)이 **이름에서** 찾은 것만 쓴다(chatNameHit) — 본문에서만 걸린 것으로
     칸을 답하면 엉뚱한 공고의 마감을 말하게 된다. 하나면 그것, 여럿이면 되묻는다. */
  const rest = chatSafe(() => nluStripAsk(q), '');
  if (rest && chatTokens(rest).length) {
    const hits = chatSafe(() => chatSearch(rest, 4), []).filter((m) => chatNameHit(m, rest));
    const ents = hits.map((m) => entries.find((e) => e.key === 'r:' + m.sch.id)).filter(Boolean);
    if (ents.length === 1) return { entry: ents[0] };
    if (ents.length > 1) return { ambiguous: ents };
  }
  /* 앞에서 말한 그것 — 가리키는 말이 있을 때만(chat.js ④ 와 같은 규칙: 한 턴만 · 엉뚱한 공고를 붙들지 않는다) */
  if (CHAT_PRONOUN.test(String(q))) {
    const f = chatFocusEntry();
    if (f) return { entry: f };
    const old = chatFocusSch();                          // 예전 기억(정식 등록 카드)
    if (old) return { entry: entries.find((e) => e.key === 'r:' + old.sch.id) || null };
  }
  return null;
}

/* 원문 문장 중 꼴에 맞는 것 — 그대로 인용한다(지어내지 않는다) */
function chatQuoteLines(lines, re, max = 4) {
  const seen = new Set();
  return (lines || []).map((t) => String(t && t.text != null ? `${t.label ? t.label + ' : ' : ''}${t.text}` : t || '').replace(/\s+/g, ' ').trim())
    .filter((t) => t.length >= 4 && re.test(t) && !seen.has(t) && seen.add(t)).slice(0, max);
}

function chatLinkOf(item, surface) {
  const link = chatSafe(() => sourceLink(item, surface), null);
  const href = link ? chatSafe(() => safeUrl(link.href), '') : '';
  /* 이름표에 이미 '↗' 가 붙어 오는 자리(source-link SURFACE_LABELS)가 있다 — 그리는 쪽이 하나 붙이므로 뗀다 */
  const label = String(link.label || '원문 공고').replace(/\s*↗\s*$/, '');
  return href ? { href, label, hint: link.hint || '', caution: link.caution || '' } : null;
}

function chatAnswerField(q) {
  const field = chatSafe(() => nluField(q), null);
  if (!field) return null;
  const pick = chatPickEntry(q);
  if (!pick) return null;
  if (pick.ambiguous) {
    return {
      text: `이름이 비슷한 공고가 ${pick.ambiguous.length}건 있어요. 어느 것의 ${chatEul(CHAT_FIELD_WORD[field])} 알려 드릴까요?`,
      asks: pick.ambiguous.slice(0, 4).map((e) => `${chatEntryName(e)} ${CHAT_FIELD_WORD[field]}`),
      ambiguous: true,
    };
  }
  const e = pick.entry;
  if (!e) return null;
  chatFocusKey = e.key;
  if (e.m) return chatFieldRegistered(e.m, field);
  if (e.act) return chatFieldActivity(e.act, field);
  return chatFieldNotice(e.notice, field);
}

/* ---- 정식 등록 공고 ---- */
function chatFieldRegistered(m, field) {
  const s = m.sch;
  const name = s.name;
  const link = chatLinkOf(s, 'detail');
  const linkActs = link ? { links: [link] } : {};
  const card = { cards: [m] };
  const ex = s.excerpts || [];
  const kosaf = s.sourceKind === 'kosaf';
  const fromKosaf = kosaf ? '한국장학재단에 재단이 적어 둔 내용이에요. ' : '';
  const lead = (txt) => ({ text: txt, ...card });
  const noneSay = (what) => ({
    text: `'${name}' 공고에서 ${chatEul(what)} 따로 정리해 두지 못했어요.`,
    /* 링크 줄이 바로 위에 그려지므로 이름을 다시 읽어 주지 않는다 — 게시판 목록(hint)이면 찾을 제목만 남긴다(링크 칸 답·상세 시트와 같은 할 일) */
    note: link ? (link.hint ? `목록에서 "${link.hint}" 제목을 찾아 주세요.` : '') : '공고 상세의 첨부·안내를 봐 주세요.',
    ...linkActs, ...card,
  });

  if (field === 'link') {
    if (!link) return { text: `${chatEun(name)} 연결할 원문 주소가 없어요.`, note: s.program ? '한국장학재단 공지에서 신청 기간을 확인해 주세요.' : '', ...card };
    const notes = [];
    if (link.hint) notes.push(`목록에서 "${link.hint}" 제목을 찾아 주세요.`);   // 링크 이름이 이미 「게시판 목록」(source-link detail)
    if (link.caution) notes.push(link.caution);
    return { text: `'${name}'의 링크예요.`, links: [link], note: notes.join(' '), ...card };
  }

  if (field === 'elig') {
    const p = chatSafe(() => state.profile, null);
    const lines = chatSafe(() => requirementLines(s, null, { all: true }), null) || (s.eligibilityLines || []);
    const rows = lines.map((t) => {
      const v = chatSafe(() => requirementMatch(t, p, s), null);
      return `${v === 'ok' ? '✓' : v === 'no' ? '✕' : '·'} ${t}`;
    });
    const scope = [];
    const el = s.eligibility || {};
    if (el.schoolOnly) scope.push(`${el.schoolOnly}${el.campusOnly ? ' ' + el.campusOnly : ''} 학생 대상`);
    if (el.minGpa != null) scope.push(`직전학기 평점 ${el.minGpa} 이상`);
    if (el.maxBracket != null) scope.push(`학자금 지원구간 ${el.maxBracket}구간 이내`);
    const all = [...scope.map((t) => `· ${t}`), ...rows];
    if (!all.length) return noneSay('지원 자격');
    const st = m.result && m.result.status;
    const say = st === 'ineligible' ? '내 정보로 맞춰 보면 미달인 요건이 있어요(✕).'
      : st === 'eligible' ? '내 정보로 맞춰 본 요건은 맞아요(✓).' : '';
    return {
      text: `'${name}'의 지원 자격이에요. ${say}`.trim(),
      list: all.slice(0, 14),
      /* 2026-11-21 개발자 지시로 기호 설명 줄 지움(학생이 읽지 않는 안내) */
      note: `${fromKosaf}${all.length > 14 ? '나머지는 공고 상세에 있어요.' : ''}`.trim(),
      ...card,
    };
  }

  if (field === 'deadline' || field === 'announce') {
    if (field === 'announce') {
      const q = chatQuoteLines(ex, /발표|결과|선정/);
      if (s.announceDate) return { text: `'${name}'의 발표일은 ${s.announceDate}이에요.`, quotes: q.length ? [{ name, lines: q }] : [], ...linkActs, ...card };
      if (q.length) return { text: `'${name}'의 발표 관련 원문이에요.`, quotes: [{ name, lines: q }], ...linkActs, ...card };
      return noneSay('발표일');
    }
    const q = chatQuoteLines(ex, /기간|마감|까지|접수|신청일|일시/);
    if (s.deadline) {
      const d = chatSafe(() => dday(s.deadline), { label: '', days: 0 });
      const past = d.days < 0;
      return {
        text: `'${name}'의 마감은 ${s.deadline}${d.label ? `(${d.label})` : ''}이에요.${past ? ' 이미 지났어요.' : ''}${s.openDate ? ` 접수 시작은 ${s.openDate}이에요.` : ''}`,
        quotes: q.length ? [{ name, lines: q }] : [],
        /* 기간 줄은 정보를 더할 때만 — 「접수 ~마감일」 꼴은 바로 위 '마감은 …'의 되풀이고, 「…원문 확인」은 '모름'류 글자라 학생 화면에 내지 않는다
           (2026-11-02 결정 · '모름'류 관문은 데이터에서 오는 이 글자를 못 본다) · 시각·우편 도착분·발표일 같은 꼴만 남는다(2026-12-07 해피토크 정리) */
        note: s.period && !q.length && !/원문 확인/.test(s.period) && !/^접수( 기간)? ~\d{4}-\d{2}-\d{2}$/.test(s.period) ? `공고 기간: ${s.period}` : '',
        actions: past ? [] : [{ act: 'notify', label: '마감 알림 켜기' }],
        ...card,
      };
    }
    /* 기간은 data.js 가 제도마다 적은 period 한 줄에 맡긴다 — 「매 학기」는 선발 공고별로 뽑는 제도(인문100년 등)에는 사실이 아니다 */
    if (s.program) return { text: `${chatEun(name)} 상시 제도라 정해진 마감일이 없어요.`, note: s.period || '신청 기간은 한국장학재단이 공지해요.', ...linkActs, ...card };
    if (q.length) return { text: `'${name}'의 접수 기간 관련 원문이에요.`, quotes: [{ name, lines: q }], ...linkActs, ...card };
    return noneSay('마감일');
  }

  if (field === 'amount') {
    const q = chatQuoteLines([...(s.amountLines || []), ...ex], /금액|만\s?원|원\b|지급|등록금|생활비/);
    if (s.amountValue || s.amountNote) {
      return {
        text: `'${name}'의 금액은 ${s.amount || s.amountNote}이에요.`,
        quotes: q.length ? [{ name, lines: q }] : [],
        note: `${fromKosaf}실제 지급액은 선발 심사로 정해져요.`,
        ...card,
      };
    }
    if (q.length) return { text: `'${name}'의 금액 관련 원문이에요.`, quotes: [{ name, lines: q }], ...linkActs, ...card };
    return noneSay('금액');
  }

  if (field === 'documents') {
    const docs = (s.documents || []).filter((d) => !(typeof DOC_PLACEHOLDER !== 'undefined' && DOC_PLACEHOLDER.test(String(d || ''))));
    if (!docs.length) {
      const q = chatQuoteLines([...(s.eligibilityLines || []), ...ex], /서류|증명서|사본|확인서|신청서/);
      return q.length ? { text: `'${name}'의 서류 관련 원문이에요.`, quotes: [{ name, lines: q }], ...linkActs, ...card } : noneSay('제출 서류');
    }
    const rows = docs.map((doc) => {
      const st = chatSafe(() => docWalletStatus(doc), null);
      return `${st && st.ok ? '✓' : '□'} ${docShortName(doc)}${st && st.ok ? ' — 서류함에 있어요' : ''}`;
    });
    return {
      text: `'${name}'에 필요한 서류예요.`, list: rows, ...card,
      actions: [{ act: 'detail:' + s.id, label: '신청 준비하기' }, { act: 'mydocs', label: '서류함 열기' }],
    };
  }

  if (field === 'attach') {
    const atts = (s.attachments || []).filter((a) => a && !a.bodyImage && a.name).slice(0, 6);
    if (!atts.length) return noneSay('첨부 파일');
    const links = atts.map((a) => ({ href: chatSafe(() => safeUrl(a.url), ''), label: a.name })).filter((l) => l.href);
    return {
      text: `'${name}'의 첨부 파일이에요.`,
      links: links.length ? links : undefined,
      list: links.length ? [] : atts.map((a) => a.name),
      /* 2026-11-21 개발자 지시로 지움(학생이 읽지 않는 안내) */
      actions: [{ act: 'detail:' + s.id, label: '공고 상세 열기' }],
      ...card,
    };
  }

  if (field === 'how') {
    const bits = [];
    const quotes = [];
    if (s.applyPortal) { bits.push(`${s.applyPortal}에서 온라인으로 신청해요.`); if (s.applyPortalSource) quotes.push(s.applyPortalSource); }
    if (s.applyEmail) { bits.push(`메일(${s.applyEmail})로 접수해요.`); if (s.applyEmailSource) quotes.push(s.applyEmailSource); }
    const label = chatSafe(() => submitChannelLabel(s), '');
    if (!bits.length && label) bits.push(label);
    quotes.push(...chatQuoteLines(ex, /신청\s?방법|접수\s?방법|지원\s?방법|제출\s?방법|방문|우편|온라인|홈페이지|이메일|접수처|제출처/, 3));
    const qs = [...new Set(quotes.map((t) => String(t).replace(/\s+/g, ' ').trim()))].slice(0, 4);
    if (!bits.length && !qs.length) return noneSay('신청 방법');
    return {
      text: `'${name}'의 신청 방법이에요. ${bits.join(' ')}`.trim(),
      quotes: qs.length ? [{ name, lines: qs }] : [],
      note: '최종 접수는 학교·재단의 공식 접수처에서 직접 해요.',
      actions: [{ act: 'detail:' + s.id, label: '신청 준비하기' }],
      ...linkActs, ...card,
    };
  }

  if (field === 'contact') {
    const q = chatQuoteLines(ex, /문의|연락|전화|☎|tel|이메일|메일/i);
    if (kosaf && s.contact) q.unshift(`문의 ${s.contact}`);
    return q.length ? { text: `'${name}'의 문의처예요.`, quotes: [{ name, lines: q }], ...card } : noneSay('문의처');
  }

  if (field === 'count') {
    const q = chatQuoteLines([...(s.eligibilityLines || []), ...ex], /인원|\d+\s?명|명\s?내외|명\s?이내/);
    return q.length ? { text: `'${name}'의 선발 인원 관련 원문이에요.`, quotes: [{ name, lines: q }], ...card } : noneSay('선발 인원');
  }

  if (field === 'dup') {
    const raw = s.exclusivity && s.exclusivity.raw ? String(s.exclusivity.raw).replace(/\s+/g, ' ').trim() : '';
    const q = raw ? [raw] : chatQuoteLines([...(s.eligibilityLines || []), ...ex], /중복|타\s?장학|이중\s?수혜/);
    if (q.length) return { text: `'${name}'의 중복 수혜 관련 원문이에요.`, quotes: [{ name, lines: q.slice(0, 3) }], ...card };
    return noneSay('중복 수혜 조건');
  }

  if (field === 'provider') {
    const prov = /원문 확인|미확인/.test(String(s.provider || '')) ? '' : s.provider;
    if (!prov) return noneSay('주관 기관');
    return lead(`${chatEun(name)} ${prov}에서 주는 ${s.type === '교내' ? '교내' : '교외'} 장학금이에요.`);
  }

  /* summary — 한눈에 */
  const facts = [];
  const prov = /원문 확인|미확인/.test(String(s.provider || '')) ? '' : s.provider;
  if (prov) facts.push(`주관: ${prov} (${s.type === '교내' ? '교내' : '교외'})`);
  if (s.amountValue) facts.push(`금액: ${s.amount}`);
  if (s.deadline) facts.push(`마감: ${s.deadline} (${chatSafe(() => dday(s.deadline).label, '')})`);
  else if (s.program) facts.push('마감: 상시 제도(재단 공지)');
  const ch = chatSafe(() => submitChannelLabel(s), '');
  if (ch) facts.push(`접수: ${ch}`);
  return {
    text: s.summary ? `${s.summary}` : `'${name}' 공고예요.`,
    list: facts,
    /* 권유 꼬리(「자격·서류·링크도 물어보실 수 있어요」)는 2026-12-07 해피토크 정리로 지움 — 카드를 누르면 같은 내용이 다 나온다 */
    ...linkActs, ...card,
  };
}

/* ---- 대외활동·공모전 ---- */
function chatFieldActivity(a, field) {
  const name = a.title;
  const link = chatLinkOf(a, 'activity');
  const base = { links: link ? [link] : undefined, actions: [{ act: 'activity:' + a.url, label: '글 열기' }] };
  const ex = a.excerpts || [];
  const q = (re) => chatQuoteLines(ex, re);
  const none = (what) => ({ text: `'${name}' 글에서 ${chatEul(what)} 따로 정리해 두지 못했어요.`, note: '주최 측 페이지에서 봐 주세요.', ...base });
  if (field === 'link') return link ? { text: `'${name}'의 링크예요.`, note: link.hint ? `목록에서 "${link.hint}" 제목을 찾아 주세요.` : '', ...base } : none('링크');
  if (field === 'deadline' || field === 'announce') {
    const lines = q(/기간|마감|접수|일정|발표/);
    if (a.deadline && field === 'deadline') {
      const d = chatSafe(() => dday(a.deadline), { label: '' });
      return { text: `'${name}'의 마감은 ${a.deadline}${d.label ? `(${d.label})` : ''}이에요.`, quotes: lines.length ? [{ name, lines }] : [], ...base };
    }
    return lines.length ? { text: `'${name}'의 일정 관련 원문이에요.`, quotes: [{ name, lines }], ...base } : none(field === 'deadline' ? '마감일' : '발표일');
  }
  if (field === 'elig') {
    const lines = (a.eligibilityLines || []).concat(q(/대상|자격|조건/)).filter((v, i, arr) => arr.indexOf(v) === i).slice(0, 8);
    return lines.length ? { text: `'${name}'의 참가 대상이에요.`, quotes: [{ name, lines }], ...base } : none('참가 대상');
  }
  if (field === 'provider') return a.host ? { text: `${chatEun(name)} ${a.host}에서 여는 ${a.kind || '활동'}이에요.`, ...base } : none('주최');
  const pat = { amount: /혜택|상금|시상|활동비|지원/, how: /신청|접수|방법|제출/, contact: /문의|연락|전화|메일/, count: /인원|명/, documents: /서류|제출/, attach: /첨부|양식|신청서/ }[field];
  const lines = pat ? q(pat).concat(chatQuoteLines(a.noticeLines || [], pat, 3)) : [];
  if (lines.length) return { text: `'${name}'의 ${CHAT_FIELD_WORD[field] || '관련'} 원문이에요.`, quotes: [{ name, lines: lines.slice(0, 5) }], ...base };
  if (field === 'summary') {
    const facts = [a.kind, a.host, a.deadline ? `마감 ${a.deadline}` : ''].filter(Boolean);
    return { text: `'${name}' — ${facts.join(' · ')}`, ...base };
  }
  return none(CHAT_FIELD_WORD[field] || '그 내용');
}

/* ---- 우리 학교 게시판 글 (제목·링크만 아는 글) ---- */
function chatFieldNotice(n, field) {
  const link = chatLinkOf(n, 'chat');
  const links = link ? [link] : undefined;
  if (field === 'link') return link ? { text: `'${n.title}'의 링크예요.`, links } : { text: `${chatEun(n.title)} 연결할 주소가 없어요.` };
  return {
    text: `'${n.title}'의 ${CHAT_FIELD_WORD[field] || '자세한 내용'}${chatJosa(CHAT_FIELD_WORD[field] || '내용', '은', '는')} 글을 열어 봐 주세요.`,
    links,
  };
}

/* ---------------- 지식(chat-kb.js) 답 ---------------- */
let chatKbIndex = null;
function chatKb() {
  if (chatKbIndex) return chatKbIndex;
  if (typeof kbIntents !== 'function' || typeof nluBuildIndex !== 'function') return null;
  chatKbIndex = nluBuildIndex(kbIntents());
  return chatKbIndex;
}
function chatKbClassify(q) {
  const idx = chatKb();
  return idx ? chatSafe(() => nluClassify(idx, q), null) : null;
}
let chatKbTurn = 0;
function chatKbReply(id, q) {
  const it = chatSafe(() => kbById(id), null);
  if (!it) return null;
  if (it.dyn) {
    const fn = CHAT_DYN[it.dyn];
    return fn ? chatSafe(() => fn(q), null) : null;
  }
  const r = it.reply || {};
  const text = Array.isArray(r.text) ? r.text[(chatKbTurn++) % r.text.length] : r.text;
  return { ...r, text };
}

/* 앱 데이터로 그때그때 만드는 답 — 이름은 chat-kb.js 의 dyn */
const CHAT_DYN = {
  applyable: () => chatAnswerApplyable(),
  deadline: () => chatAnswerDeadline(),
  amount: () => chatAnswerAmount(),
  documents: (q) => chatAnswerDocuments(q),
  howto: (q) => chatAnswerHowTo(q),
  myapps: () => chatAnswerMyApps(),
  help: () => chatAnswerHelp(),
  today: () => {
    const d = new Date();
    const wd = '일월화수목금토'[d.getDay()];
    return { text: `오늘은 ${d.getFullYear()}년 ${d.getMonth() + 1}월 ${d.getDate()}일 ${wd}요일이에요.`, list: ['"오늘 마감"', '"이번 주 마감"'] };
  },
  dueToday: (q) => {
    const week = /주|주말|7일/.test(String(q));
    const tomorrow = /내일/.test(String(q));
    const max = week ? 7 : tomorrow ? 1 : 0;
    const list = chatApplyable().filter((m) => m.sch.deadline)
      .map((m) => ({ m, d: chatSafe(() => dday(m.sch.deadline).days, -1) }))
      .filter((x) => x.d >= 0 && x.d <= max)
      .sort((a, b) => a.d - b.d).map((x) => x.m);
    const span = week ? '이번 주(7일 안)' : tomorrow ? '내일까지' : '오늘';
    if (!list.length) return { text: `${span} 마감인 공고는 지금 내 조건에서는 없어요.`, actions: [{ act: 'ask:마감 임박', label: '마감 가까운 순으로 보기' }] };
    return { text: `${span} 마감인 공고가 ${list.length}건 있어요.`, cards: list.slice(0, 4), actions: [{ act: 'notify', label: '마감 알림 켜기' }] };
  },
  oncampus: () => chatKindList('교내'),
  offcampus: () => chatKindList('교외'),
  board: () => {
    const list = chatNotices().slice().sort((a, b) => String(b.date || b.foundAt || '').localeCompare(String(a.date || a.foundAt || ''))).slice(0, 6);
    /* 빈 답의 다음 행동은 단추 하나로(홈의 소식 띠는 장학 공고가 아니라 교내 소식이라 가리키지 않는다 · 2026-12-07 해피토크 정리) */
    if (!list.length) return { text: '우리 학교 게시판에서 모은 글이 지금은 없어요.', actions: [{ act: 'explore', label: '장학금 탭에서 전체 보기' }] };
    return { text: `우리 학교 게시판의 최근 장학 공고예요.`, notices: list, note: '자격·금액은 글을 열어 봐 주세요.' };
  },
  activities: (q) => {
    const all = chatSafe(() => (typeof activitiesForMe === 'function' ? activitiesForMe() : []), []);
    const want = /공모전/.test(String(q)) ? '공모전' : /대외\s?활동|서포터즈|기자단|봉사|인턴/.test(String(q)) ? '대외활동' : '';
    const list = all.filter((a) => !want || a.kind === want)
      .filter((a) => !a.deadline || chatSafe(() => dday(a.deadline).days, 0) >= 0)
      .sort((a, b) => String(a.deadline || '9999').localeCompare(String(b.deadline || '9999'))).slice(0, 5);
    if (!list.length) return { text: `지금 볼 수 있는 ${want || '대외활동·공모전'} 글이 없어요.`, actions: [{ act: 'activities', label: '대외활동 탭 열기' }] };
    return {
      text: `마감이 가까운 ${want || '대외활동·공모전'} ${list.length}건이에요.`,
      notices: list.map((a) => ({ ...a, title: `${a.title}${a.deadline ? ` (마감 ${a.deadline})` : ''}` })),
      note: '참가 자격·혜택은 주최 측 페이지에서 봐 주세요.',
      actions: [{ act: 'activities', label: '대외활동 탭 열기' }],
    };
  },
  profile: () => {
    const p = chatSafe(() => state.profile, null);
    if (!p) return { text: '아직 입력된 정보가 없어요.' };
    const rows = [];
    if (p.school) rows.push(`학교: ${p.school}${p.campus ? ' ' + p.campus : ''}`);
    if (p.major) rows.push(`학과: ${p.major}`);
    if (p.year) rows.push(`학년: ${p.year}학년${p.status ? ` (${p.status})` : ''}`);
    if (p.gpa != null && p.gpa !== '') rows.push(`직전학기 평점: ${p.gpa}`);
    if (p.bracket != null && p.bracket !== '') rows.push(`학자금 지원구간: ${p.bracket}구간`);
    return { text: '지금 입력된 내 정보예요.', list: rows, actions: [{ act: 'myinfo', label: '내 정보 고치기' }] };
  },
  saved: () => {
    const ids = (chatSafe(() => state.saved, []) || []).map((x) => x.id);
    const list = chatMatches().filter((m) => ids.includes(m.sch.id));
    if (!ids.length) return { text: '아직 저장한 공고가 없어요.', note: '저장 단추를 누르면 MY → 공고 보관함에 모여요.' };
    return { text: `저장한 공고가 ${ids.length}건 있어요.`, cards: list.slice(0, 4), actions: [{ act: 'saved', label: '공고 보관함 열기' }] };
  },
  docissue: (q) => {
    const slots = chatSafe(() => DOC_SLOTS, []) || [];
    const t = chatSafe(() => nluFix(q), String(q));
    const hit = slots.filter((s) => s.match.test(t) || t.includes(s.label.replace(/\s/g, '')) || t.includes(s.label));
    const pick = hit.length ? hit : slots;
    return {
      text: hit.length ? `${hit.map((s) => s.label).join('·')} 발급처예요.` : '자주 내는 서류의 발급처예요.',
      list: pick.map((s) => `${s.label} — ${s.issue}`),
      /* 2026-11-21 개발자 지시로 지움(학생이 읽지 않는 안내) */
      actions: [{ act: 'mydocs', label: '서류함 열기' }],
    };
  },
  kosaf: () => {
    const list = chatSafe(() => getMatches(), []).filter((m) => m.sch.program);
    return {
      /* 주어 「국가장학금은」은 남긴다 — '한국장학재단 뭐야'에도 이 답이 나가서, 빼면 재단 자체를 설명하는 말로 읽힌다 */
      text: '국가장학금은 한국장학재단의 상시 제도예요. 매 학기 재단이 공지하는 기간에 홈페이지·앱에서 신청해요.',
      cards: list.slice(0, 4),
      links: [{ href: 'https://www.kosaf.go.kr', label: '한국장학재단 홈페이지' }],
      note: '기간·금액은 재단 공지가 기준이에요. 문의: 1599-2000',
    };
  },
};

function chatKindList(kind) {
  const list = chatByFit(chatApplyable().filter((m) => (kind === '교내' ? m.sch.type === '교내' : m.sch.type !== '교내')));
  if (!list.length) return { text: `지금 내 조건으로 신청할 수 있는 ${kind} 장학금을 찾지 못했어요.`, actions: [{ act: 'explore', label: '장학금 탭에서 전체 보기' }] };
  return {
    text: `지금 신청할 수 있는 ${kind} 장학금이 ${list.length}건 있어요.`,
    cards: list.slice(0, 4),
    /* 「전체 보기」 단추로 가면 그 화면 위에 전체·교내·교외 칸이 보인다 — 칸을 풀어 쓰던 안내 줄은 2026-12-07 해피토크 정리로 지움 */
    actions: [{ act: 'explore', label: '장학금 탭에서 전체 보기' }],
  };
}

/* 위기의 말 — 장학금 이야기보다 먼저(chat-nlu NLU_CRISIS) */
function chatAnswerCrisis() {
  return {
    text: '많이 힘드시군요. 지금 마음을 이야기할 수 있는 곳이 있어요. 혼자 견디지 않으셔도 돼요.',
    list: ['자살예방 상담전화 109 (24시간)', '정신건강 위기상담전화 1577-0199', '청소년상담전화 1388 (24세까지)', '긴급한 위험이 있으면 112·119'],
    note: '학교 학생상담센터에서도 무료로 상담받을 수 있어요.',
  };
}

/* ---------------- 어떤 질문인지 가르기 ----------------
   순서가 중요하다 — 위쪽이 먼저 걸린다. */
function chatRoute(q) {
  const s = String(q || '').trim();
  if (!s) return null;

  /* ⓪ 위기의 말 — 무엇보다 먼저 */
  if (chatSafe(() => typeof nluCrisis === 'function' && nluCrisis(s), false)) return chatAnswerCrisis();

  /* ① 공고 한 건의 칸 — "○○장학금 지원 자격"·"○○ 원문 링크"·"그거 마감" (2026-11-20).
     이름으로 공고를 **확실히** 고른 때만 답한다 — 못 고르면 아래 일반 답으로 간다. */
  const field = chatAnswerField(s);
  /* ② 지식(chat-kb.js) — 학습 문장과 거의 같은 말이면 먼저(오타·띄어쓰기·말끝 변형까지) */
  const kb = chatKbClassify(s);
  /* 이름이 여럿에 걸려 되묻는 답보다는, 학습 문장과 거의 같은 지식 답이 낫다(`국장 언제 신청해`) */
  if (field && !(field.ambiguous && kb && kb.score >= 0.86)) return field;
  if (kb && (kb.score >= 0.86 || (kb.score >= 0.8 && kb.margin >= 0.1))) { const r = chatKbReply(kb.id, s); if (r) return r; }

  if (/^(도움|도움말|help|뭐할|뭘 할|어떻게 써|사용법)/.test(s)) return chatAnswerHelp();
  if (/(안녕|하이|hello|hi)$/.test(s.replace(/[?!.\s]/g, ''))) {
    return { text: '안녕하세요! 장학금에 대해 궁금한 걸 물어보세요.', ...chatAnswerHelp(), text2: true };
  }
  if (/(내 신청|신청 ?현황|진행 ?상황|어디까지|준비한)/.test(s)) return chatAnswerMyApps();
  if (/(마감|언제까지|기한|임박|급한|D-)/i.test(s)) return chatAnswerDeadline();
  if (/(얼마|금액|액수|최대|받을 수 있는 돈|얼만)/.test(s)) return chatAnswerAmount();
  if (/(서류|증명서|준비물|뭐 ?떼|무엇을 ?준비|제출 ?서류)/.test(s)) return chatAnswerDocuments(s);
  if (/(어떻게 ?신청|신청 ?방법|접수 ?방법|어디에 ?내|제출 ?방법|어디서 ?신청)/.test(s)) return chatAnswerHowTo(s);
  if (/(신청할 수 있|지원할 수 있|가능한|받을 수 있|추천|맞는|자격|될까|되나)/.test(s)) return chatAnswerApplyable();

  /* 자주 묻는 질문을 **그대로** 물었으면 그 답이다 (앱 사용법 질문은 공고가 아니다) */
  const faqExact = chatAnswerFaq(s, { exactOnly: true });
  if (faqExact) return faqExact;

  /* ③ 지식 — 꽤 닮았고 두 번째 후보와 갈리면 답한다 */
  if (kb && kb.score >= 0.74 && kb.margin >= 0.04) { const r = chatKbReply(kb.id, s); if (r) return r; }

  /* 위에 안 걸리면 낱말로 찾아본다 */
  const cards = chatSearch(s);
  const notices = chatSearchNotices(s);
  if (cards.length || notices.length) {
    const bits = [];
    if (cards.length) bits.push(`등록 공고 ${cards.length}건`);
    if (notices.length) bits.push(`우리 학교 게시판 ${notices.length}건`);
    return {
      text: `${bits.join(' · ')}을 찾았어요.`,
      cards,
      notices,
      /* 게시판 글이 섞였을 때만 — 등록 공고는 카드가 같은 내용을 준다(권유 꼬리는 2026-12-07 해피토크 정리로 지움) */
      note: notices.length ? '자격·금액은 원문 글을 열어 봐 주세요.' : '',
    };
  }
  /* 공고에서 못 찾았으면 자주 묻는 질문에서 찾아본다 — 공고가 먼저다(이 앱의 본업) */
  const faq = chatAnswerFaq(s);
  if (faq) return faq;

  /* ④ 지식 — 덜 닮았지만 한 후보가 뚜렷하면 **답하지 않고 되묻는다**(누르면 그 문장으로 다시 묻는다) */
  if (kb && kb.score >= 0.62 && kb.margin >= 0.15) {
    return { text: '혹시 이걸 물어보신 건가요?', asks: [kb.utter] };
  }
  return null;  // 못 알아들음 — AI 자리로 넘어간다
}

/* ---------------- 자주 묻는 질문 (2026-09-15 · 노션 UI-11) ----------------
   고객센터 화면과 **같은 원본**(app.js FAQ_ITEMS)을 읽는다 — 여기 사본을 두면 한쪽만
   고쳐져 갈라진다. 답 문장은 그 원본 그대로이고(태그만 벗긴다) 지어내는 자리가 없다.
   🔴 공고 검색보다 **뒤**에 온다 — '기숙사 알림' 처럼 공고 낱말이 든 질문이 FAQ 로
      새면 안 된다. 질문을 그대로 물었을 때(`exactOnly`)만 앞에서 먼저 답한다.
   🔴 문턱: 질문 낱말 둘 이상이 FAQ 질문·답에 있어야 한다. 낱말 하나로 답하면
      '지원금 있어?' 에 3건을 찾았다던 사고(CHAT_STOP 주석)를 FAQ 에서 되풀이한다. */
function chatFaqItems() {
  return chatSafe(() => (typeof FAQ_ITEMS !== 'undefined' && Array.isArray(FAQ_ITEMS) ? FAQ_ITEMS : []), []);
}
const chatStripTags = (s) => String(s || '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
const chatFaqNorm = (s) => String(s || '').toLowerCase().replace(/[^0-9a-zㄱ-ㅎ가-힣]/g, '');
function chatAnswerFaq(q, opts) {
  const items = chatFaqItems();
  if (!items.length) return null;
  const s = String(q || '');
  const nq = chatFaqNorm(s);
  /* 그대로 물었는가 — `유료인가요?` 처럼 짧은 질문도 있어 5글자부터 보되, 물은 글자가
     FAQ 질문의 **60% 이상**을 덮어야 한다. 🔴 4글자 부분일치로 두었더니 `학교 공고` 가
     '우리 학교 공고가 안 보여요' 에 삼켜져 우리 학교 공고를 찾는 학생이 FAQ 를 받았다(코드 리뷰). */
  const exact = nq.length >= 5 && items.find(([, question]) => {
    const nf = chatFaqNorm(question);
    if (nf.length < 5) return false;
    if (nf.includes(nq)) return nq.length >= nf.length * 0.6;
    return nq.includes(nf);
  });
  if (opts && opts.exactOnly) return exact ? chatFaqReply(exact) : null;
  if (exact) return chatFaqReply(exact);

  const toks = chatTokens(s);
  /* 🔴 낱말 하나로는 답하지 않는다 — 그대로 물은 것(`유료인가요?`)은 위에서 이미 잡혔다.
     낱말 하나·뚜렷한 낱말 하나에도 답하게 두었더니 `공고 없어` 가 '인터넷이 없어도 열리나요' 로,
     `이름 바꾸기` 가 '기기를 바꾸면' 으로 갔다(코드 리뷰 실측). 모르면 모른다고 한다. */
  if (toks.length < 2) return null;
  /* 어미 하나까지는 봐준다 — `저장돼`·`저장한` 은 `저장` 이다(chatTail 은 조사만 뗀다).
     세 글자 이상에서만 마지막 글자를 뗀 줄기도 같이 본다. */
  const stems = (t) => (t.length >= 3 ? [t, t.slice(0, -1)] : [t]);
  /* 동점이면 **물은 글자와 가장 길게 이어지는** 질문이 이긴다 — `내 정보는 어디에 저장돼?` 가
     `저장`·`어디` 두 낱말로는 '저장한 공고는 어디에' 와 동점이라 엉뚱한 답을 했다(실측). */
  const longestRun = (a, b) => {
    let best = 0;
    for (let i = 0; i < a.length; i++) {
      for (let j = 0; j < b.length; j++) {
        let k = 0;
        while (i + k < a.length && j + k < b.length && a[i + k] === b[j + k]) k += 1;
        if (k > best) best = k;
      }
    }
    return best;
  };
  let best = null, bestScore = 0, bestRun = 0;
  for (const item of items) {
    const [, question, answer] = item;
    const qText = chatFaqNorm(question), aText = chatFaqNorm(chatStripTags(answer));
    let score = 0;
    for (const t of toks) {
      if (stems(t).some((x) => qText.includes(x))) score += 2;
      else if (stems(t).some((x) => aText.includes(x))) score += 1;
    }
    const run = longestRun(nq, qText);
    if (score > bestScore || (score === bestScore && score > 0 && run > bestRun)) {
      best = item; bestScore = score; bestRun = run;
    }
  }
  /* 문턱 — FAQ **질문** 쪽 낱말 둘(4점) 이상. 그보다 약하면 모른다고 한다.
     `기숙사 알림` 은 `알림` 하나뿐이라 FAQ 로 새지 않고, `로그인 안 해도 돼` 도 `로그인`
     하나뿐이라 모른다고 한다(그대로 물으면 위 exact 가 답한다). 축소가 안전하다. */
  return best && bestScore >= 4 ? chatFaqReply(best) : null;
}
function chatFaqReply([cat, question, answer]) {
  return {
    text: chatStripTags(answer),
    note: `자주 묻는 질문 「${chatStripTags(question)}」의 답이에요.`,
    actions: [{ act: 'faq', label: '자주 묻는 질문 열기' }],
  };
}

/* ---------------- 못 알아들었을 때 ----------------
   ② 되묻기 — 그냥 "없어요"로 끝내지 않고 비슷한 공고 3개를 되묻는다.
   ⑦ 무엇을 못 알아들었는지 기기 안에 세어 둔다. */
function chatAnswerUnknown(q) {
  chatMissLog(q);
  const maybe = chatClarify(q);
  if (maybe.length) {
    /* 후보 칩(asks)이 그 자리에서 되살리는 길이라 예시 권유 줄은 겹친다 — 2026-12-07 해피토크 정리로 지움(후보가 없는 아래 갈래는 남긴다) */
    return {
      text: '딱 맞는 답을 못 찾았어요. 혹시 이 중 하나인가요?',
      asks: maybe.map((m) => m.sch.name),
    };
  }
  return {
    text: '그 질문은 제가 아직 못 알아들었어요.',
    actions: [{ act: 'explore', label: '장학금 탭에서 직접 찾기' }],
    note: '"지금 뭐 신청할 수 있어?", "마감 임박", "서류" 처럼 물어보세요.',
  };
}

/* ---------------- AI 답변 (지금은 꺼져 있음) ----------------
   안내봇이 못 알아들은 질문에만 부른다. chat-config.js의 endpoint가 비어 있으면
   이 함수는 아무것도 하지 않고 곧바로 null을 돌려준다(= 앱은 지금과 똑같이 동작한다).

   🔴 보내는 것의 한계선 — 되돌리지 말 것
      질문 글자와, **앱이 먼저 골라 낸 공고의 공개 정보**만 보낸다.
      이름·학교·성적·소득구간·특별자격·계좌는 보내지 않는다. 판정은 기기 안에서 끝난다. */

/* 이 질문에 대해 AI에게 보여 줄 후보와, 그 공고의 **인용 가능한 원문 문장**을 만든다.
   인용문은 앱이 이미 갖고 있는 것(원문 발췌·자격 줄)뿐이다 — 여기 없는 문장은
   화면에 나갈 수 없다. 이것이 '지어냄'을 구조적으로 막는 첫 번째 벽이다. */
function chatAiCandidates(q) {
  const cap = (CHAT_CONFIG && CHAT_CONFIG.maxItems) || 6;
  /* 🔴 AI는 **안내봇이 못 찾았을 때만** 불린다. 그러니 후보를 같은 검색으로 뽑으면
     언제나 빈손이라 AI가 할 일이 없다(만들면서 실제로 이 상태였다).
     그래서 후보는 **한 겹 느슨하게** 모은다 — 비슷한 이름(되묻기 후보) + 지금 지원 가능한 것.
     AI가 할 일은 정확히 "이 중에 맞는 게 있나, 없으면 없다고 하기"다. */
  const seen = new Set();
  const pool = [];
  const add = (list) => list.forEach((m) => {
    if (pool.length >= cap || seen.has(m.sch.id)) return;
    seen.add(m.sch.id);
    pool.push(m);
  });
  add(chatSearch(q, cap));
  add(chatClarify(q, cap));
  add(chatByFit(chatApplyable()));

  return pool.map((m) => {
    const s = m.sch;
    const quotes = [...(s.excerpts || []), ...(s.eligibilityLines || [])]
      .map((t) => String(t).trim()).filter((t) => t.length >= 6).slice(0, 6);
    return { m, payload: {
      id: s.id, name: s.name, provider: s.provider, amount: s.amount,
      ...(s.amountNote ? { amountNote: s.amountNote } : {}),
      period: s.period, summary: s.summary, deadline: s.deadline || null,
      sourceUrl: (typeof effectiveLinkUrl === 'function' ? effectiveLinkUrl(s) : s.sourceUrl) || null, quotes,   // 바로잡은 원문이 있으면 그것(source-link.js ⑥)
    } };
  })
    /* 🔴 **인용할 원문이 있는 공고를 앞에 둔다.** 이 구조에서 AI가 하는 일은 '어느 공고의 어느
       원문 문장인지 고르는 것' 하나뿐이라, 원문이 없는 공고를 아무리 많이 보내도 **고를 것이 없다**
       — AI에게 남는 길은 근거 없이 한 줄 지어내는 것뿐이고, 그게 이 앱이 막으려는 실패다.
       실측(2026-08-21): 후보 6건 중 원문이 있는 것은 1건인데 그게 맨 뒤에 있었다.
       23차 세션의 '후보를 같은 검색으로 뽑아 AI가 언제나 빈손이던' 결함과 같은 계열이다.
       ⚠️ 원문 없는 공고를 **버리지는 않는다** — 카드로 보여 줄 값은 있고, 하나도 없으면
       AI를 아예 못 부른다. 순서만 바꾼다(같은 무리 안에서는 적합도 순서가 그대로 유지된다). */
    .sort((a, b) => (b.payload.quotes.length ? 1 : 0) - (a.payload.quotes.length ? 1 : 0));
}

/* ---------------- 🥉 3순위 안전장치 — 나온 답을 앱이 다시 검사한다 ----------------
   AI가 무엇을 뱉든, 화면에 나가기 전에 앱이 제 데이터와 대조한다.
   `form-quality.mjs`가 '만들어진 양식'을 검사하는 것과 같은 자리다 —
   **입력을 아무리 조여도 결과를 안 보면 조용한 실패를 못 잡는다.**

   돌려주는 것: { picks, lead } — 통과한 것만. 통과한 게 없으면 null. */
function chatVerifyAI(data, cand) {
  if (!data || data.needSource) return null;          // 서버가 '근거 없다'고 하면 그대로 접는다
  const byId = new Map(cand.map((c) => [c.payload.id, c]));

  /* ① 고른 공고가 앱에 실제로 있는가 · ② 인용 번호가 우리가 보낸 범위 안인가 */
  const picks = (Array.isArray(data.picks) ? data.picks : [])
    .map((p) => {
      const c = p && byId.get(p.id);
      if (!c) return null;                            // 앱에 없는 공고 = 지어낸 것
      const nums = Array.isArray(p.quotes) ? p.quotes : [];
      const quotes = nums
        .filter((n) => Number.isInteger(n) && n >= 0 && n < c.payload.quotes.length)
        .slice(0, 3)
        .map((n) => c.payload.quotes[n]);             // 🔴 서버가 보낸 글자가 아니라 **앱의 원문**을 쓴다
      return { m: c.m, quotes };
    })
    .filter(Boolean)
    .slice(0, 3);

  /* ③ 근거가 하나도 없으면 답 자체를 버린다 — 근거 없는 AI 문장은 내보내지 않는다 */
  if (!picks.length) return null;

  /* ④ 한 줄 요약에 **앱이 모르는 숫자**가 있으면 그 줄을 버린다.
     금액·날짜를 지어내는 것이 가장 흔하고 가장 해로운 실패라, 숫자는 전부 대조한다. */
  let lead = typeof data.lead === 'string' ? data.lead.trim().slice(0, 200) : '';
  if (lead) {
    const known = picks.map(({ m }) => [
      m.sch.name, m.sch.provider, m.sch.amount, m.sch.amountNote, m.sch.period, m.sch.summary,
      m.sch.deadline, m.sch.amountValue, ...(m.sch.excerpts || []), ...(m.sch.eligibilityLines || []),
    ].join(' ')).join(' ').replace(/[,\s]/g, '');
    const nums = lead.replace(/[,\s]/g, '').match(/\d+/g) || [];
    if (nums.some((n) => n.length >= 2 && !known.includes(n))) lead = '';
  }
  return { picks, lead };
}

async function chatAskAI(q) {
  if (typeof chatAiConfigured !== 'function' || !chatAiConfigured()) return null;

  const cand = chatAiCandidates(q);
  if (!cand.length) return null;                      // 보여 줄 근거가 없으면 AI를 부르지도 않는다

  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), (CHAT_CONFIG && CHAT_CONFIG.timeoutMs) || 8000);
  let data = null;
  try {
    const res = await fetch(CHAT_CONFIG.endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ q: String(q).slice(0, 300), items: cand.map((c) => c.payload) }),
      signal: ctl.signal,
    });
    if (!res.ok) return null;
    data = await res.json();
  } catch (e) {
    return null;   // 서버가 없거나 느리면 안내봇 답으로 되돌아간다
  } finally {
    clearTimeout(timer);
  }

  const ok = chatVerifyAI(data, cand);
  if (!ok) return null;                               // 검사에 걸리면 없던 일로 — 안내봇 답이 나간다

  return {
    /* 원문 그대로라는 말은 인용 머리(「— 공고 원문 그대로」)가, AI를 썼다는 말은 꼬리표(.chat-ai-tag)가 한다 — 여기선 되풀이하지 않는다 */
    text: ok.lead || '질문에 가장 가까운 공고를 찾았어요.',
    quotes: ok.picks.filter((p) => p.quotes.length).map((p) => ({ name: p.m.sch.name, lines: p.quotes })),
    cards: ok.picks.map((p) => p.m),
    ai: true,
    note: '금액·마감·자격은 원문에서 한 번 더 확인해 주세요.',
  };
}

/* ============================================================
   화면
   ============================================================ */
let chatHistory = [];     // { who: 'me' | 'bot', html }
let chatBusy = false;

const CHAT_SUGGESTIONS = ['지금 뭐 신청할 수 있어?', '마감 임박', '서류 뭐 준비해?', '내 신청 현황'];

function chatEsc(s) {
  return chatSafe(() => esc(s), String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'));
}

/* 답 한 덩어리를 화면 조각으로 */
function chatAnswerHtml(a) {
  const parts = [`<p class="chat-text">${chatEsc(a.text)}</p>`];

  if (a.ai) parts.push('<p class="chat-ai-tag">🤖 AI가 정리한 답</p>');

  if (a.list && a.list.length) {
    parts.push(`<ul class="chat-list">${a.list.map((r) => `<li>${chatEsc(r)}</li>`).join('')}</ul>`);
  }

  /* AI가 고른 공고의 **원문 문장 그대로** — 앱이 갖고 있는 발췌에서 꺼낸 것이지
     서버가 써 보낸 글자가 아니다(chatVerifyAI가 번호로만 받는다). */
  if (a.quotes && a.quotes.length) {
    parts.push(a.quotes.map((qb) => `<div class="chat-quote">
      <p class="chat-quote-head">${chatEsc(qb.name)} — 공고 원문 그대로</p>
      ${qb.lines.map((l) => `<p class="chat-quote-line">${chatEsc(l)}</p>`).join('')}
    </div>`).join(''));
  }

  if (a.cards && a.cards.length) {
    parts.push(`<div class="chat-cards">${a.cards.map((m) =>
      chatSafe(() => schCard(m.sch, m.result, { compact: true, fit: m.fit }), '')).join('')}</div>`);
  }

  if (a.notices && a.notices.length) {
    parts.push(`<ul class="chat-notices">${a.notices.map((n) => {
      /* 링크 꼬리와 주소는 source-link.js 한 곳(chat · 2026-10-03) — 보통 주소는 예전처럼 '↗' 하나,
         게시판 목록·홈페이지·로봇이 문제를 확정한 주소는 무엇이 열리는지 괄호로 말한다 ·
         🔴 주소도 같은 link 에서(바로잡은 원문이 있으면 그 주소 — n.url 로 열면 꼬리는 '↗' 인데 목록이 열린다 · 리뷰 2026-10-04) */
      const link = chatSafe(() => sourceLink(n, 'chat'), null);
      const url = chatSafe(() => safeUrl((link && link.href) || n.url), '');
      const title = chatEsc(n.title);
      const tail = (link && link.label) || '↗';
      return url
        ? `<li><a href="${chatEsc(url)}" target="_blank" rel="noopener noreferrer">${title} ${chatEsc(tail)}</a></li>`
        : `<li>${title}</li>`;
    }).join('')}</ul>`);
  }

  /* 링크 — 공고 칸 묻기(원문 링크·첨부)의 답. 주소는 만들 때 이미 safeUrl 을 거쳤지만 그리는 자리에서 한 번 더 */
  if (a.links && a.links.length) {
    const rows = a.links.map((l) => {
      const url = chatSafe(() => safeUrl(l.href), '');
      return url ? `<li><a href="${chatEsc(url)}" target="_blank" rel="noopener noreferrer">${chatEsc(String(l.label).replace(/\s*↗\s*$/, ''))} ↗</a></li>` : '';
    }).join('');
    if (rows) parts.push(`<ul class="chat-notices chat-links">${rows}</ul>`);
  }

  /* ② 되묻기 — 후보를 눌러 바로 다시 물을 수 있게 */
  if (a.asks && a.asks.length) {
    parts.push(`<div class="chat-asks">${a.asks.map((t) =>
      `<button type="button" class="chat-chip" data-ask="${chatEsc(t)}">${chatEsc(t)}</button>`).join('')}</div>`);
  }

  /* ⑥ 답에서 바로 다음 행동으로 — 안내에서 끝나지 않게 */
  if (a.actions && a.actions.length) {
    parts.push(`<div class="chat-acts">${a.actions.map((x) =>
      `<button type="button" class="chat-act" data-act="${chatEsc(x.act)}">${chatEsc(x.label)}</button>`).join('')}</div>`);
  }

  if (a.note) parts.push(`<p class="chat-note">${chatEsc(a.note)}</p>`);
  return parts.join('');
}

const CHAT_FACE = '<span class="chat-avatar" aria-hidden="true"><svg class="mascot" viewBox="0 0 48 48"><use href="#mascot"/></svg></span>';
const CHAT_FACE_BLANK = '<span class="chat-avatar blank" aria-hidden="true"></span>';

function chatRender() {
  const box = document.querySelector('#chat-log');
  if (!box) return;
  /* 마스코트 얼굴은 **연달아 말하는 첫 줄에만** 붙인다. 줄마다 붙이면 같은 얼굴이
     세로로 늘어서 대화가 아니라 목록처럼 보인다. 뒷줄은 빈 자리로 채워 말풍선 왼쪽 끝을 맞춘다. */
  let prev = null;
  const rows = chatHistory.map((m) => {
    const first = prev !== 'bot';
    prev = m.who;
    return m.who === 'me'
      ? `<div class="chat-row me"><div class="chat-bubble me">${chatEsc(m.text)}</div></div>`
      : `<div class="chat-row bot">${first ? CHAT_FACE : CHAT_FACE_BLANK}<div class="chat-bubble bot">${m.html}</div></div>`;
  });
  box.innerHTML = rows.join('')
    + (chatBusy ? `<div class="chat-row bot">${prev === 'bot' ? CHAT_FACE_BLANK : CHAT_FACE}<div class="chat-bubble bot chat-typing">…</div></div>` : '');
  box.scrollTop = box.scrollHeight;
}

function chatPushBot(a) {
  /* 답이 공고 하나를 가리켰으면 기억해 둔다 — 다음 질문의 "그거"가 이것을 뜻한다(④) */
  if (a && a.cards && a.cards.length === 1) { chatRemember(a.cards[0].sch); chatFocusKey = 'r:' + a.cards[0].sch.id; }
  chatHistory.push({ who: 'bot', html: chatAnswerHtml(a) });
  chatRender();
}

/* ⑥ 답에서 바로 다음 행동 — 도우미를 닫고 그 화면으로 보낸다 */
function chatDoAction(act) {
  const go = (screen) => { chatClose(); setTimeout(() => chatSafe(() => showScreen(screen)), 180); };
  /* 🔴 '전체 보기'라고 적어 놓고 '교내'·'교외'로 걸린 목록을 띄우지 않는다 — app.js 가 칸을 되돌린다 */
  if (act === 'explore') {
    chatClose();
    setTimeout(() => chatSafe(() => (typeof exploreShowAll === 'function' ? exploreShowAll() : showScreen('explore'))), 180);
    return;
  }
  if (act.startsWith('ask:')) { chatSend(act.slice(4)); return; }   // 답 안의 '이걸 물어보세요' 단추
  if (act === 'applications') return go('applications');
  if (act === 'wallet') return go('my');
  if (act === 'saved') return go('mysaved');
  if (['home', 'my', 'myinfo', 'mydocs', 'settings', 'trash', 'logins', 'terms', 'support', 'activities'].includes(act)) return go(act);
  if (act.startsWith('activity:')) {
    const url = act.slice(9);
    chatClose();
    setTimeout(() => chatSafe(() => openActivityDetail(url)), 200);
    return;
  }
  if (act === 'faq') return go('faq');   // 설정 → 고객센터 → 자주 묻는 질문 화면 (app.js showScreen)
  if (act === 'notify') {
    chatClose();
    setTimeout(() => {
      chatSafe(() => showScreen('my'));
      setTimeout(() => {
        const el = document.querySelector('#my-notify');
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 160);
    }, 180);
    return;
  }
  if (act.startsWith('detail:')) {
    const id = act.slice(7);
    chatClose();
    setTimeout(() => chatSafe(() => openDetail(id)), 200);
  }
}

async function chatSend(q) {
  const text = String(q || '').trim();
  if (!text || chatBusy) return;

  chatHistory.push({ who: 'me', text });
  chatRender();

  /* 규칙 어디에서든 넘어져도 **질문이 답 없이 남는 일은 없어야 한다.**
     실제로 liveNotices를 배열로 착각한 실수 하나가 답을 통째로 삼켰다 —
     사용자 눈에는 '보냈는데 아무 반응이 없는' 상태로 보인다. */
  let local = null;
  try {
    local = chatRoute(text);
  } catch (e) {
    chatPushBot({
      text: '앗, 답을 찾다가 문제가 생겼어요.',
      note: '다시 물어보시거나 장학금 탭에서 직접 찾아보실 수 있어요.',
    });
    return;
  }
  if (local) { chatPushBot(local); return; }

  /* 안내봇이 못 알아들었을 때만 AI 자리로 — 꺼져 있으면 곧바로 정직한 답 */
  if (typeof chatAiConfigured === 'function' && chatAiConfigured()) {
    chatBusy = true;
    chatRender();
    const ai = await chatAskAI(text);
    chatBusy = false;
    chatPushBot(ai || chatAnswerUnknown(text));
    return;
  }
  chatPushBot(chatAnswerUnknown(text));
}

/* ---------------- 키보드 위에 시트 맞추기 (2026-11-20 개발자 제보 "입력 칸을 눌렀을 때 레이아웃이 어긋남") ----------------
   휴대폰은 키보드가 올라와도 **화면 높이(innerHeight·dvh)가 그대로**다(아이폰 사파리·안드로이드 크롬 기본값).
   그래서 바닥에 붙인 시트(78dvh)는 키보드 **뒤로** 들어가고, 브라우저가 입력 칸을 보이려고 화면을 통째로 밀어
   올려 머리말이 위로 잘리고 대화 목록이 엉뚱한 자리에 남았다. app.js 학교 검색 목록과 같은 해법 —
   visualViewport 가 알려 주는 **키보드를 뺀 실제 보이는 칸**에 시트 바닥과 높이를 맞춘다.
   ⚠️ 키보드가 화면을 줄여 주는 브라우저(가린 높이 0)에서는 아무것도 안 한다 — CSS 그대로.
   ⚠️ 닫을 때 반드시 되돌린다(chatClose) — 남기면 다음에 열 때 시트가 공중에 뜬다. */
const CHAT_KBD_MIN = 80;   // 이보다 적게 줄면 키보드가 아니다(주소창이 접히는 정도)
/* 🔴 키보드를 **'보이는 칸이 얼마나 줄었나'** 로 안다 (2026-11-20 개발자 화면 녹화로 다시 고침).
   첫 수리는 `innerHeight − 보이는 칸` 으로 쟀는데, 아이폰 홈 화면 앱에서는 키보드가 올라오면 **innerHeight 도 같이 줄어**
   그 차이가 0 이었다 → 아무것도 안 하고, 시트는 dvh(키보드와 무관) 78% 그대로라 추천 칩·입력 칸이 키보드 뒤로 들어가
   사파리가 화면을 통째로 밀어 올렸다(머리말이 위로 사라지고, 입력 칸과 키보드 사이에 빈 띠).
   그래서 **키보드가 없을 때 본 가장 큰 보이는 높이**(chatVvBase)를 기준으로 삼고, 시트는 바닥이 아니라 **위치(top)를
   보이는 칸 좌표로** 놓는다 — innerHeight 가 줄든 안 줄든, 화면이 밀렸든(offsetTop) 같은 식이 맞다. */
let chatVvBase = 0;
function chatNoteBase() {
  const vv = window.visualViewport;
  if (!vv) return;
  const a = document.activeElement;
  const typing = a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName);
  /* 입력 중이 아닐 때 본 높이만 기준이 된다 — 화면을 돌리면 작아질 수 있으니 그때는 새로 잰다 */
  if (!typing) chatVvBase = Math.round(vv.height);
  else chatVvBase = Math.max(chatVvBase, Math.round(vv.height));
}
function chatFitKeyboard() {
  const sheet = document.querySelector('#chat-sheet');
  const vv = window.visualViewport;
  if (!vv) return;
  chatNoteBase();
  if (!sheet || sheet.hidden) return;
  const base = Math.max(chatVvBase, Math.round(vv.height));
  const shrunk = base - Math.round(vv.height);
  if (shrunk > CHAT_KBD_MIN) {
    sheet.classList.add('kbd-open');
    /* 보이는 칸을 거의 다 쓴다 — 위로 8px 은 뒤 화면이 보여 '떠 있는 시트'로 읽히게 */
    const h = Math.max(220, Math.round(vv.height - 8));
    sheet.style.height = h + 'px';
    sheet.style.maxHeight = h + 'px';
    sheet.style.top = Math.round(vv.offsetTop + vv.height - h) + 'px';   // 보이는 칸 바닥에 시트 바닥을 붙인다
    sheet.style.bottom = 'auto';
  } else {
    chatUnfitKeyboard(sheet);
  }
  const log = document.querySelector('#chat-log');
  if (log) log.scrollTop = log.scrollHeight;     // 마지막 답이 입력 칸 바로 위에 보이게
}
function chatUnfitKeyboard(sheet) {
  const el = sheet || document.querySelector('#chat-sheet');
  if (!el) return;
  el.classList.remove('kbd-open');
  el.style.top = '';
  el.style.bottom = '';
  el.style.height = '';
  el.style.maxHeight = '';
}

/* ---------------- 시트 열고 닫기 ---------------- */
function chatOpen(prefill) {
  const sheet = document.querySelector('#chat-sheet');
  const back = document.querySelector('#chat-backdrop');
  if (!sheet || !back) return;

  if (!chatHistory.length) {
    chatHistory.push({
      who: 'bot',
      html: chatAnswerHtml({
        /* 개발자가 이 문구를 그대로 쓰기로 정했다 (2026-08-17) — 이름을 말하는 인사가
           캐릭터에 맞는다고 판단. 바꾸지 말 것(검사가 이 문구를 지킨다). */
        text: '안녕하세요, 저는 대장님이에요! 이 앱에 있는 공고와 서류 정보로 답해 드려요. 무엇이 궁금하세요?',
        /* 2026-11-21 개발자 지시로 지움(학생이 읽지 않는 안내) */
      }),
    });
  }
  chatRender();

  chatNoteBase();          // 키보드가 올라오기 전의 보이는 높이를 기준으로 적어 둔다(chatFitKeyboard)
  back.hidden = false;
  sheet.hidden = false;
  requestAnimationFrame(() => {
    back.classList.add('show');
    sheet.classList.add('show');
    const input = document.querySelector('#chat-input');
    if (input) {
      if (prefill) input.value = prefill;
      input.focus({ preventScroll: true });
    }
  });
}

function chatClose() {
  const sheet = document.querySelector('#chat-sheet');
  const back = document.querySelector('#chat-backdrop');
  if (!sheet || !back) return;
  back.classList.remove('show');
  sheet.classList.remove('show');
  const input = document.querySelector('#chat-input');
  if (input && document.activeElement === input) input.blur();   // 키보드를 먼저 내린다 — 남으면 뒤 화면이 밀린 채로 남는다
  setTimeout(() => { back.hidden = true; sheet.hidden = true; chatUnfitKeyboard(sheet); }, 250);
}

/* ============================================================
   마스코트 버튼 — 눌러서 열고, **손가락으로 바로 끌어서 옮긴다**
   ------------------------------------------------------------
   🔴 '누르기'와 '옮기기'를 반드시 갈라야 한다. 13차 세션의 학교 검색 사고가 이 구분을
   빠뜨려서 났다(손가락이 닿는 순간 선택돼 목록을 못 내렸다). 여기서는 반대 방향의 같은 실수가
   가능하다 — 손이 조금 흔들렸다고 열리지 않으면 버튼이 안 눌리는 것처럼 느껴진다.
   그래서 규칙을 둘로 못 박는다:
     · 짧게 누르고 뗀다(움직임 8px 미만)  → **연다**
     · 8px 넘게 끈다 → **그 순간부터** 손가락을 따라온다 → 떼면 가까운 쪽 가장자리에 붙는다
   🔴 기다리는 시간(옛 `CHAT_HOLD_MS` 360ms)은 2026-09-06 개발자 지시로 없앴다 —
      *"그냥 손가락으로 바로바로 이동시킬 수 있었으면 해."* 기다림이 있으면 끌기 시작이
      늘 한 박자 늦고, 그 사이 움직인 손가락은 '옮기려는 게 아니다'로 버려져 안 따라왔다.
      가르는 것은 이제 **시간이 아니라 거리(CHAT_MOVE_TOL)** 하나뿐이다.
      ⚠️ 이 거리를 0 으로 만들지 말 것 — 손 떨림이 곧 끌기가 되어 버튼이 안 눌린다.
   옮긴 자리는 기기에 기억되고, 화면을 돌리거나 창 크기가 바뀌면 다시 화면 안으로 넣는다.
   ============================================================ */
const CHAT_FAB_KEY = 'handaejang.chatFab';   // { side:'left'|'right', ratio: 0~1 }
const CHAT_MOVE_TOL = 8;                     // 이만큼 움직이기 전까지는 '누른 것'으로 본다
const CHAT_EDGE = 14;

function chatFabSaved() {
  try { return JSON.parse(localStorage.getItem(CHAT_FAB_KEY) || 'null'); } catch (e) { return null; }
}

/* 마스코트가 놓일 수 있는 세로 범위 — 위는 화면 머리, 아래는 하단 탭 위까지.
   하단 탭을 덮게 두면 학생이 탭을 못 눌러 앱을 못 옮겨 다닌다. */
function chatFabBand(size) {
  const nav = document.querySelector('#bottom-nav');
  const navTop = nav && !nav.hidden ? nav.getBoundingClientRect().top : window.innerHeight;
  return { min: CHAT_EDGE + 44, max: Math.max(CHAT_EDGE + 44, navTop - size - 10) };
}

/* 저장된 자리를 화면에 적용한다. 저장된 것이 없으면 CSS의 첫 자리를 그대로 둔다. */
function chatFabPlace(pos) {
  const fab = document.querySelector('#btn-chat-fab');
  if (!fab || !pos) return;
  const size = fab.offsetWidth || 56;
  const band = chatFabBand(size);
  const col = Math.min(480, window.innerWidth);           // 앱은 가운데 480px 칸에 그려진다
  const gutter = (window.innerWidth - col) / 2;
  const left = pos.side === 'left' ? gutter + CHAT_EDGE : gutter + col - size - CHAT_EDGE;
  const top = Math.round(band.min + (band.max - band.min) * Math.min(1, Math.max(0, pos.ratio)));
  fab.style.left = left + 'px';
  fab.style.top = top + 'px';
  fab.style.right = 'auto';
  fab.style.bottom = 'auto';
  return { left, top };   /* 놓을 때 FLIP 으로 미끄러뜨리려면 '최종 자리'의 숫자가 필요하다 */
}

function chatBindFab() {
  const fab = document.querySelector('#btn-chat-fab');
  if (!fab) return;

  const saved = chatFabSaved();
  if (saved) chatFabPlace(saved);
  window.addEventListener('resize', () => {
    const s = chatFabSaved();
    if (s) chatFabPlace(s);          // 화면을 돌려도 마스코트가 화면 밖으로 나가지 않게
  });

  let lifted = false, moved = false;
  /* 🔴 '지금 누르고 있는가'를 반드시 따로 들고 있어야 한다 (2026-09-06) — 옛 코드에서는
     기다림(360ms 타이머)이 그 구실을 겸했다. 기다림을 없애면서 이걸 안 두면, 마우스로
     그냥 지나가기만 해도(누르지 않은 pointermove) 8px 을 넘겨 마스코트가 커서를 따라온다. */
  let pressId = null;
  let startX = 0, startY = 0, offX = 0, offY = 0;
  /* 🔴 옮기는 동안 `left`/`top` 을 쓰지 않는다 (2026-09-06) — 그것은 배치 속성이라
     손가락이 움직일 때마다 브라우저가 화면을 다시 재고 다시 그린다. 지금은 **놓인 자리는
     그대로 두고 `transform` 으로만** 끌고, 놓을 때 최종 자리로 옮긴 뒤 그 차이만큼
     되돌려 놓고 0 으로 전환한다(FLIP). 눈에 보이는 미끄러짐은 같고, 배치 계산은 0이다. */
  let baseX = 0, baseY = 0;      // 들어올린 순간의 '놓인 자리'
  let lastX = 0, lastY = 0;      // 마지막으로 손가락이 가리킨 자리
  const LIFT_SCALE = 1.14;       // .chat-fab.lifted 의 확대율 — CSS 대신 여기서 준다
  const drag = (x, y, scaled) => {
    fab.style.transform = `translate3d(${Math.round(x - baseX)}px, ${Math.round(y - baseY)}px, 0)`
      + (scaled ? ` scale(${LIFT_SCALE})` : '');
  };

  const lift = () => {
    lifted = true;
    const r = fab.getBoundingClientRect();
    baseX = r.left; baseY = r.top;
    lastX = r.left; lastY = r.top;
    fab.classList.add('lifted');
    fab.classList.remove('dropping');
    drag(baseX, baseY, true);
    chatHintHide();
    if (navigator.vibrate) { try { navigator.vibrate(12); } catch (e) { /* 진동은 있으면 좋은 것 */ } }
  };

  fab.addEventListener('pointerdown', (e) => {
    if (e.button != null && e.button !== 0) return;
    moved = false;
    lifted = false;
    pressId = e.pointerId;
    startX = e.clientX; startY = e.clientY;
    const r = fab.getBoundingClientRect();
    offX = e.clientX - r.left;
    offY = e.clientY - r.top;
    fab.setPointerCapture(e.pointerId);
  });

  fab.addEventListener('pointermove', (e) => {
    if (pressId === null || e.pointerId !== pressId) return;   // 누르지 않고 지나가는 것은 끌기가 아니다
    const dx = e.clientX - startX, dy = e.clientY - startY;
    if (!lifted) {
      /* 손 떨림만큼은 아직 '누른 것'이다 — 그 선을 넘는 순간 바로 들어올린다(기다리지 않는다).
         🔴 여기서 `return` 하고 다음 이벤트를 기다리면 안 된다 — 끌기가 한 번 늦게 시작돼
            손가락과 마스코트가 벌어진 채로 따라온다. 들어올린 뒤 **같은 이벤트에서** 옮긴다. */
      if (Math.hypot(dx, dy) <= CHAT_MOVE_TOL) return;
      lift();
    }
    moved = true;
    const size = fab.offsetWidth || 56;
    const band = chatFabBand(size);
    const x = Math.min(window.innerWidth - size - CHAT_EDGE, Math.max(CHAT_EDGE, e.clientX - offX));
    const y = Math.min(band.max, Math.max(band.min, e.clientY - offY));
    lastX = x; lastY = y;
    drag(x, y, true);
  });

  const finish = (e) => {
    /* 내가 받던 그 손가락이 떨어진 것만 본다 — 누른 적 없는 떼기(오른쪽 버튼 등)로 열리면 안 된다 */
    if (pressId === null || (e && e.pointerId !== pressId)) return;
    pressId = null;
    if (lifted) {
      lifted = false;
      fab.classList.remove('lifted');
      fab.classList.add('dropping');
      /* 가까운 쪽 가장자리에 붙인다 — 가운데 떠 있으면 공고 카드를 가린다.
         ⚠️ 자리는 `getBoundingClientRect` 가 아니라 **손가락이 마지막으로 가리킨 값**으로 잰다 —
            들어올린 동안에는 1.14배로 커져 있어서 그 상자의 모서리는 실제 자리보다 밖에 있다. */
      const size = fab.offsetWidth || 56;
      const band = chatFabBand(size);
      const side = (lastX + size / 2) < window.innerWidth / 2 ? 'left' : 'right';
      const ratio = band.max > band.min ? (lastY - band.min) / (band.max - band.min) : 0;
      const pos = { side, ratio: Math.min(1, Math.max(0, ratio)) };
      const home = chatFabPlace(pos) || { left: lastX, top: lastY };
      /* FLIP — 최종 자리로 옮겨 놓고, 눈에는 아직 손끝에 있는 것처럼 되돌린 뒤 0 으로 민다 */
      fab.style.transition = 'none';
      drag(lastX + (baseX - home.left), lastY + (baseY - home.top), false);
      void fab.offsetHeight;
      fab.style.transition = '';
      fab.classList.add('dropping');
      fab.style.transform = '';
      try { localStorage.setItem(CHAT_FAB_KEY, JSON.stringify(pos)); } catch (err) { /* 저장 실패해도 이번 자리는 유지 */ }
      setTimeout(() => fab.classList.remove('dropping'), 260);
      return;
    }
    if (!moved) chatOpen();          // 짧게 눌렀다 = 열기
  };

  fab.addEventListener('pointerup', finish);
  fab.addEventListener('pointercancel', () => {
    pressId = null;
    lifted = false;
    fab.classList.remove('lifted');
    fab.style.transform = '';   /* 끌던 것을 지우지 않으면 마스코트가 옮겨진 채로 굳는다 */
  });

  /* 키보드로도 열 수 있어야 한다 — pointer 경로로만 열면 버튼이 아닌 것이 된다.
     (옮기기는 키보드로 못 하지만, 자리는 편의 기능이라 못 해도 쓸 수 있다) */
  fab.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    e.preventDefault();
    chatOpen();
  });
}

/* 끌어서 옮길 수 있다는 것을 처음 한 번만 알려 준다 — 숨은 동작은 알려 주지 않으면 없는 것과 같다 */
const CHAT_HINT_KEY = 'handaejang.chatHint';
function chatHintHide() {
  const hint = document.querySelector('#chat-hint');
  if (!hint) return;
  hint.classList.remove('show');
  setTimeout(() => { hint.hidden = true; }, 300);
}
function chatHintMaybeShow() {
  const hint = document.querySelector('#chat-hint');
  const fab = document.querySelector('#btn-chat-fab');
  if (!hint || !fab || fab.hidden) return;
  try { if (localStorage.getItem(CHAT_HINT_KEY)) return; } catch (e) { return; }
  const r = fab.getBoundingClientRect();
  hint.hidden = false;
  const w = hint.offsetWidth;
  /* 마스코트가 오른쪽에 있으면 왼쪽에, 왼쪽에 있으면 오른쪽에 띄운다 — 화면 밖으로 나가지 않게 */
  const left = r.left + r.width / 2 > window.innerWidth / 2 ? r.left - w - 10 : r.right + 10;
  hint.style.left = Math.max(8, left) + 'px';
  hint.style.top = Math.round(r.top + (r.height - hint.offsetHeight) / 2) + 'px';
  requestAnimationFrame(() => hint.classList.add('show'));
  try { localStorage.setItem(CHAT_HINT_KEY, '1'); } catch (e) { /* 못 저장하면 다음에 또 뜬다 — 무해 */ }
  setTimeout(chatHintHide, 4200);
}

function chatBind() {
  const form = document.querySelector('#chat-form');
  const input = document.querySelector('#chat-input');
  const sheet = document.querySelector('#chat-sheet');
  if (!form || !input || !sheet) return;

  /* 🔴 **대화 창 위에서 밀어도 뒤 화면은 움직이지 않는다** (2026-11-20 개발자 지시 — 아이폰 스크린샷:
     "아래에서 위로 스크롤할 때 화면이 위로 올라가 … 대장님과의 대화 창 확인 외에는 아예 못하게").
     키보드가 떠 있는 아이폰은 시트의 머리말·빈 자리·입력 줄에서 위로 밀면 **화면 전체(보이는 칸)** 를 밀어 올렸고,
     입력 칸 자리에 커서만 떠 남았다. 브라우저 기본 스크롤을 허용하는 손짓은 셋뿐이다.
       ① 대화 목록이 **그 방향으로 더 굴러갈 수 있을 때** — 끝에 닿으면 막는다(안 막으면 끝에서 뒤 화면으로 넘어간다)
       ② 추천 칩 줄·입력 칸의 **가로** 밀기(칩 넘기기·커서 옮기기)
       ③ 아래로 쓸어 닫기 — enableSheetSwipe 가 따로 받는다(여기서 기본 동작을 막아도 그 처리는 그대로 돈다)
     배경(어두운 막)은 무엇이든 막는다. */
  let swY = 0, swX = 0;
  sheet.addEventListener('touchstart', (e) => {
    if (e.touches.length !== 1) return;
    swY = e.touches[0].clientY; swX = e.touches[0].clientX;
  }, { passive: true });
  sheet.addEventListener('touchmove', (e) => {
    if (e.touches.length !== 1) return;
    const t = e.touches[0];
    const dy = t.clientY - swY, dx = t.clientX - swX;
    swY = t.clientY; swX = t.clientX;                               // 방향은 직전 움직임으로 본다
    const el = e.target && e.target.closest ? e.target : null;
    if (el && el.closest('.chat-chips, #chat-input') && Math.abs(dx) > Math.abs(dy)) return;   // ②
    const log = el && el.closest('#chat-log');
    if (log && dy !== 0) {
      const canShowBelow = log.scrollTop + log.clientHeight < log.scrollHeight - 1;   // 손가락이 위로(dy<0) = 아래 내용 보기
      const canShowAbove = log.scrollTop > 0;                                         // 손가락이 아래로(dy>0) = 위 내용 보기
      if ((dy < 0 && canShowBelow) || (dy > 0 && canShowAbove)) return;              // ①
    }
    if (e.cancelable) e.preventDefault();
  }, { passive: false });
  const backdrop = document.querySelector('#chat-backdrop');
  if (backdrop) backdrop.addEventListener('touchmove', (e) => { if (e.cancelable) e.preventDefault(); }, { passive: false });

  /* 키보드 자리 맞춤 — 보이는 칸이 바뀔 때마다(키보드 오르내림·사파리가 화면을 미는 것 모두) */
  if (window.visualViewport) {
    ['resize', 'scroll'].forEach((ev) => window.visualViewport.addEventListener(ev, chatFitKeyboard));
  }
  input.addEventListener('focus', () => { chatFitKeyboard(); setTimeout(chatFitKeyboard, 300); });   // 키보드는 조금 늦게 올라온다
  input.addEventListener('blur', () => setTimeout(chatFitKeyboard, 120));

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const q = input.value;
    input.value = '';
    chatSend(q);
  });

  /* 추천 질문 칩 */
  const chips = document.querySelector('#chat-chips');
  if (chips) {
    chips.innerHTML = CHAT_SUGGESTIONS.map((s) =>
      `<button type="button" class="chat-chip" data-ask="${chatEsc(s)}">${chatEsc(s)}</button>`).join('');
    chips.addEventListener('click', (e) => {
      const b = e.target.closest('[data-ask]');
      if (b) chatSend(b.dataset.ask);
    });
  }

  /* 공고 카드를 누르면 기존 상세 화면이 열린다(app.js의 문서 클릭 처리).
     두 시트가 겹치면 안 되니 도우미는 닫는다. */
  sheet.addEventListener('click', (e) => {
    const act = e.target.closest('[data-act]');
    if (act) { chatDoAction(act.dataset.act); return; }
    const ask = e.target.closest('.chat-log [data-ask]');   // 되묻기 후보를 눌렀을 때
    if (ask) { chatSend(ask.dataset.ask); return; }
    if (e.target.closest('[data-detail]')) chatClose();
    if (e.target.classList.contains('sheet-handle')) chatClose();
  });

  const back = document.querySelector('#chat-backdrop');
  if (back) back.addEventListener('click', chatClose);

  /* 도우미로 들어가는 길은 **마스코트 하나뿐이다** (2026-08-17 개발자 지시로 홈의
     진입줄을 없앴다). 두 군데로 두면 홈만 한 줄 더 길어지고, 마스코트는 어느 화면에서나
     같은 자리에 있어 학생이 한 번 익히면 계속 쓴다.
     ⚠️ 길이 하나뿐이므로 **이 줄을 지우면 도우미에 들어갈 방법이 아예 없어진다.** */
  chatBindFab();
  const closeBtn = document.querySelector('#btn-chat-close');
  if (closeBtn) closeBtn.addEventListener('click', chatClose);

  /* 쓸어내려 닫기 — 앱의 다른 시트와 같은 규칙(2026-08-21 개발자 지시로 도우미에도 붙였다).
     ⚠️ 예전에 이걸 안 붙였던 이유는 도우미가 시트 자체가 아니라 **안쪽 대화 목록**을 스크롤해서
     시트의 scrollTop이 늘 0이었기 때문이다(대화를 올려 보려 할 때마다 닫혔다). 지금은
     enableSheetSwipe가 손가락 아래 스크롤 영역까지 거슬러 올라가 확인하므로(scrollableAtTop)
     대화가 맨 위일 때만 닫힌다. **그 확인을 지우면 이 함정이 그대로 되살아난다.** */
  if (typeof enableSheetSwipe === 'function') enableSheetSwipe(sheet, chatClose);

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !sheet.hidden) chatClose();
  });
}

/* 온보딩 화면에서는 떠 있는 버튼을 감춘다 — 프로필이 없으면 답할 재료가 없다.
   화면 전환은 app.js showScreen이 #bottom-nav를 숨기는 것으로 알 수 있다. */
function chatSyncFab() {
  const fab = document.querySelector('#btn-chat-fab');
  const nav = document.querySelector('#bottom-nav');
  if (!fab || !nav) return;
  const was = fab.hidden;
  fab.hidden = nav.hidden;
  if (was && !fab.hidden) {
    const saved = chatFabSaved();
    if (saved) chatFabPlace(saved);
    /* 알림 동의 시트가 온보딩 2.9초 뒤에 뜨므로 그보다 늦게 — 두 안내가 겹치면 둘 다 안 읽힌다 */
    setTimeout(() => {
      const sheetOpen = ['#notify-sheet', '#detail-sheet', '#chat-sheet']
        .some((s) => { const el = document.querySelector(s); return el && !el.hidden; });
      if (!sheetOpen) chatHintMaybeShow();
    }, 6000);
  }
}

if (typeof document !== 'undefined' && document.querySelector('#chat-sheet')) {
  chatBind();
  chatSyncFab();
  chatLoadIndex();          // 원문 전문 검색용 요약 (없으면 없는 대로 동작)
  const nav = document.querySelector('#bottom-nav');
  if (nav && typeof MutationObserver !== 'undefined') {
    new MutationObserver(chatSyncFab).observe(nav, { attributes: true, attributeFilter: ['hidden'] });
  }
}

/* Node(검사 도구)에서도 규칙만 따로 불러 볼 수 있게 */
if (typeof module !== 'undefined' && module.exports) {
  module.exports = { chatTokens, chatRoute, chatSearch, chatAnswerUnknown, chatAnswerFaq, chatAnswerField, chatKbClassify, chatKbReply, CHAT_DYN, CHAT_SUGGESTIONS };
}
