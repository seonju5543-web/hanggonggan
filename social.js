/* ============================================================
   한대장 — 커뮤니티 뼈대 (2026-11-28 개발자 지시 — 커뮤니티 · 팀 모집 · 과팅/학팅 · 토큰 지갑)
   ------------------------------------------------------------
   이 파일은 **문턱과 공용 부품**이다: 서버와 말하기 · 학교 확인 · 지갑 · 대화방 · 신고·차단 ·
   공고 시트에 끼워 넣는 줄. 화면 셋은 따로 있다 —
     social-community.js(게시판) · social-team.js(팀 모집) · social-gating.js(과팅·학팅).

   다른 화면과 다른 원칙 넷
     ① `social-config.js` 의 endpoint 가 비면 **요청 0건 · 화면에 아무것도 안 나온다**
        (아래 탭도 이 파일이 그때 가서 만든다 — index.html 에는 단추가 없다).
     ② 무엇을 볼 수 있고 쓸 수 있는지는 **여기가 아니라 서버(Supabase)** 가 정한다
        (supabase/migrations/0009~0013 — 읽기는 창, 쓰기는 함수). 이 파일이 잘못돼도 남의 방·
        익명 글쓴이·남의 지갑은 안 열린다. 그래서 여기서는 서버가 준 것을 그리기만 한다.
     ③ 앱이 보내는 것은 **닉네임·학과·글·말·사진**뿐이다. 장학금 프로필(성적·소득구간·특별자격·
        주민번호·계좌)은 이 파일들이 읽지도 보내지도 않는다 — 관문 verify/verify-social.js 가 요청 본문을 센다.
     ④ 토큰 값은 서버 표가 정본이다(wallet_me 가 준 값표를 보여 줄 뿐 · 숫자를 여기 박지 않는다).
        지원·신청 값(티켓)은 **글을 올린 사람이 정한다**(2026-12-04 개발자 지시) — 고를 수 있는 위와 처음 골라 둘 값만 서버가 준다.

   되돌리지 말 것
   · 글·모집 글에 닉네임·학교·학과를 **보내지 않는다** — 서버가 회원 행에서 적는다(사칭 경로).
   · 대화는 폴링이다(4초 → 8 → 16 → 30초 · 숨으면 정지). 웹소켓은 SDK·CSP wss 가 필요해 안 쓴다(2026-09-21 결정).
   · 사진은 올리기 전에 기기에서 다시 그린다(scShrinkImage) — 위치 정보(EXIF)가 딸려 나가지 않게.
   · 화면 부품은 app.js 것을 쓴다 — `$`·`esc`·`toast`·`openSheetShell`·`closeSheet`·`openAuthSheet`.

   설계: docs/designs/social.md
   ============================================================ */

const SC_ROOM_POLL_MS = [4000, 8000, 16000, 30000];
const SC_ROOM_IDLE_STEP_MS = 60000;      // 이만큼 새 말이 없으면 한 단계 느리게
const SC_INBOX_POLL_MS = 30000;
const SC_NICK_RE = /^[가-힣a-zA-Z0-9]{2,10}$/;
/* 대화에서 연락처를 적으면 **한 번 멈춰 세운다**(막지는 않는다 — 공개 글은 서버가 막는다) */
const SC_CONTACT_RE = /01[016789][-.\s]?\d{3,4}[-.\s]?\d{4}|카톡|카카오|인스타|텔레그램|@[a-z0-9_.]{3,}/i;
const SC_REPORT_REASONS = ['욕설·비방', '광고·도배', '연락처·외부유도', '사칭·허위', '음란·불쾌', '기타'];
const SC_TABS = [['board', '게시판'], ['team', '팀 모집'], ['gating', '과팅'], ['chat', '대화'], ['wallet', '지갑']];
const SC_CLAIM_KINDS = [
  ['win_proof', '합격 인증', '합격·선정 화면이나 문서 사진을 올리면 운영자가 확인해요'],
  ['receipt', '방문 영수증', '가게 이름과 날짜가 보이는 영수증 사진 · 카드 번호는 가리고 찍어 주세요'],
  ['link_tip', '새 공고·게시판 제보', '앱에 없는 장학금·활동 게시판 주소를 알려 주세요'],
  ['fix_report', '틀린 정보 알리기', '마감일이 다르거나 링크가 안 열리는 공고를 알려 주세요'],
];
const SC_LEDGER_LABEL = {
  buy: '토큰 구매', refund: '환불', revoke: '적립 회수', bounty: '현상금', bounty_back: '현상금 돌려받음',
  'spend:bounty': '현상금 걸기', 'spend:nick.change': '닉네임 바꾸기', 'spend:post.bump': '글 끌어올리기',
  'spend:review.read': '합격 후기 열람', 'spend:profile.peek': '과팅 프로필 보기', 'spend:match.extra': '매칭 추가 신청',
  'spend:apply.prep': '공고 신청 준비', 'spend:essay.draft': 'AI 지원서 초안',
};

const sc = {
  armed: false,        // 커뮤니티 화면을 한 번이라도 열었는가 — 그전에는 서버에 아무것도 묻지 않는다
  user: '',            // 지금 사본이 누구 것인가(계정이 바뀌면 전부 잊는다)
  me: null,            // member_me 의 member
  doc: null,           // 가장 최근에 낸 서류
  meLoaded: false,
  wallet: null,        // wallet_me
  tab: 'board',
  rooms: null,
  room: null,          // { id, title, lastId, msgs, members, timer, idleSince, step, warned }
  inboxTimer: null,
  verify: { mode: 'mail', sent: '', err: '' },
  seq: 0,              // 시트 번호 — 서버에 다녀온 사이 닫힌 시트를 다시 채우지 않게
  reopen: null,        // 지금 뜬 시트를 다시 여는 법(신고 뒤 돌아갈 곳)
  back: null,
  drafts: {},          // 쓰다 만 글(이 기기의 메모리에만)
  hasNew: false,       // 안 읽은 말이 있는가
  roomsErr: null,
  nav: [],             // 안쪽 화면 쌓기 — 어디서 왔는지(화면 · 보던 자리 · 다시 열 시트) · scNav/scNavBack
  page: {},            // 안쪽 화면마다 지금 그려진 것 { key, draw, leave } — 같은 화면이 다른 것으로 덮였으면 돌아올 때 다시 그린다
  sheetHold: null,     // 다시 연 공고 시트의 보던 자리 — 뒤늦게 붙는 커뮤니티 줄이 자리를 밀어내도 되돌린다(scSheetHoldApply)
};

/* ---------------- 서버와 말하기 ---------------- */
function scMyId() { const u = typeof authUser === 'function' ? authUser() : null; return u ? u.userId : ''; }
function scOn() { return typeof socialConfigured === 'function' && socialConfigured() && typeof signedIn === 'function' && signedIn(); }
function scVerified() { return !!(sc.me && sc.me.nickname && !sc.me.expired && !sc.me.suspended); }

/* 서버 함수 부르기(쓰기는 전부 이 길) · 창 읽기 */
function scRpc(fn, args) {
  return sbAuthed('/rest/v1/rpc/' + fn, { method: 'POST', body: args || {} });
}
function scList(view, query) {
  return sbAuthed('/rest/v1/' + view + (query ? '?' + query : ''));
}
/* 커뮤니티 서버(워커) — 학교 메일 인증 · 결제·본인확인 확정. 학생 토큰을 붙여 부른다 */
async function scWorker(path, body) {
  const token = typeof freshAccessToken === 'function' ? await freshAccessToken() : null;
  if (!token) return { ok: false, status: 401, json: { error: 'login' } };
  try {
    const res = await fetch(String(SOCIAL_CONFIG.endpoint).replace(/\/+$/, '') + path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
      body: JSON.stringify(body || {}),
    });
    const json = await res.json().catch(() => null);
    return { ok: res.ok, status: res.status, json };
  } catch (e) {
    return { ok: false, status: 0, json: { error: 'network' } };
  }
}

/* 서버가 말한 까닭(영문 낱말)을 학생이 읽을 말로. 🔴 서버 응답의 details 는 화면에 옮기지 않는다(운영 원칙 10). */
const SC_ERR = [
  [/login/, '다시 로그인해 주세요'],
  [/not_verified/, '학교 확인을 먼저 마쳐 주세요'],
  [/reverify/, '학교 확인 기간이 지났어요. 다시 확인해 주세요'],
  [/need_nickname/, '닉네임을 먼저 정해 주세요'],
  [/suspended/, '이용이 잠시 멈춘 계정이에요'],
  [/need_adult/, '성인 확인을 먼저 마쳐 주세요'],
  [/need_gating_profile|not_ready/, '과팅 프로필을 먼저 만들어 주세요'],
  [/no_tokens/, '토큰이 모자라요'],
  [/bad_price/, '값을 다시 골라 주세요'],
  [/bad_nickname/, '닉네임은 2~10자의 한글·영문·숫자로 정해 주세요'],
  [/nickname_taken/, '이미 쓰는 닉네임이에요'],
  [/not_school/, '학교 메일(ac.kr)이 아니에요'],
  [/bad_email/, '이메일 주소를 다시 확인해 주세요'],
  [/wrong_code/, '번호가 맞지 않아요'],
  [/expired/, '기한이 지났어요. 다시 시도해 주세요'],
  [/too_many/, '여러 번 틀렸어요. 번호를 다시 받아 주세요'],
  [/no_code/, '먼저 인증 번호를 받아 주세요'],
  [/email_taken/, '이미 다른 계정에서 인증한 이메일이에요'],
  [/idv_taken/, '이미 다른 계정에서 확인한 사람이에요'],
  [/idv_failed/, '본인확인을 마치지 못했어요. 다시 시도해 주세요'],
  [/mail/, '메일을 보내지 못했어요. 잠시 후 다시 시도해 주세요'],
  [/doc_pending/, '확인을 기다리는 서류가 있어요'],
  [/claim_exists/, '이미 낸 인증이에요'],
  [/need_file/, '사진을 함께 올려 주세요'],
  [/contact/, '연락처·링크는 대화방에서만 적을 수 있어요'],
  [/board_pending/, '승인을 기다리는 게시판 신청이 있어요'],
  [/board_exists/, '같은 이름의 게시판이 이미 있어요'],
  [/bad_name/, '이름은 2~20자, 운영자·공지 같은 낱말 없이 정해 주세요'],   // 서버(board_request)는 글자 수와 예약 낱말 둘 다에 이 까닭을 낸다
  [/board_closed/, '글을 쓸 수 없는 게시판이에요'],
  [/anon_off/, '이 게시판은 익명으로 쓸 수 없어요'],
  [/need_badge/, '이 공고 합격 인증 뒤에 후기를 쓸 수 있어요'],
  [/review_exists/, '이 공고에는 이미 후기를 썼어요'],
  [/bounty_off/, '채택·현상금이 없는 게시판이에요'],
  [/has_comments/, '답이 달린 현상금 글은 지울 수 없어요'],
  [/accepted/, '채택된 답은 지울 수 없어요'],
  [/already_answered/, '이미 답한 것이에요'],
  [/not_author/, '글쓴이만 할 수 있어요'],
  [/own_target/, '내 글에는 할 수 없어요'],
  [/offer_exists|seat_exists/, '이미 신청했어요'],
  [/other_school/, '글쓴이와 같은 학교만 지원할 수 있어요'],
  [/post_closed/, '마감된 글이에요'],
  [/blocked/, '차단한 사이라 할 수 없어요'],
  [/room_closed|not_member/, '닫힌 대화방이에요'],
  [/side_full/, '자리가 다 찼어요'],
  [/side_gender/, '팀 성별이 달라 앉을 수 없어요'],
  [/side_school/, '같은 팀은 같은 학교여야 해요'],
  [/same_school/, '학팅은 다른 학교끼리 만나요'],
  [/same_dept/, '과팅은 다른 학과끼리 만나요'],
  [/mates_closed/, '같은 팀 합류를 받지 않는 글이에요'],
  [/cannot_invite/, '이 닉네임은 초대할 수 없어요'],
  [/has_readers/, '읽은 사람이 있는 후기는 지울 수 없어요'],
  [/host_cannot_leave/, '주선자는 글을 닫아 주세요'],
  [/gender_fixed/, '성별은 바꿀 수 없어요'],
  [/bad_pack|no_price/, '지금은 살 수 없어요'],
  [/invite_late/, '학교 확인 뒤 14일이 지났어요'],
  [/invite_used/, '초대한 사람은 한 번만 적을 수 있어요'],
  [/not_found/, '찾지 못했어요'],
  [/rate:requests/, '이미 짝을 찾는 중인 요청이 있어요'],
  [/rate:gating_posts/, '열어 둔 과팅 글이 이미 있어요'],
  [/rate:bump/, '끌어올리기는 한 글에 하루 한 번이에요'],
  [/rate/, '너무 자주 했어요. 잠시 후 다시 시도해 주세요'],
  [/23514|violates check/, '입력한 값이 규칙에 맞지 않아요'],
];
function scErrCode(res) {
  const j = (res && res.json) || {};
  return String(j.error || j.message || j.code || '');
}
function scErrText(res) {
  if (res && res.status === 0) return '인터넷 연결을 확인해 주세요';
  const code = scErrCode(res) || (res && res.status === 401 ? 'login' : '');
  for (const [re, text] of SC_ERR) if (re.test(code)) return text;
  return '문제가 생겼어요. 잠시 후 다시 시도해 주세요';
}
/* 까닭에 맞는 다음 걸음 — 학교 확인이 필요하면 확인 시트로, 토큰이 모자라면 지갑으로 */
function scFail(res) {
  const code = scErrCode(res);
  const text = scErrText(res);
  if (/not_verified|reverify|need_nickname/.test(code)) { toast(text); scVerifyOpen(); return; }
  if (/need_adult/.test(code)) { toast(text); scAdultOpen(); return; }
  if (/no_tokens/.test(code)) { toast(text, { label: '지갑', run: () => scGoTab('wallet') }); return; }
  toast(text);
}

async function scLoadMe() {
  if (!scOn()) { sc.me = null; sc.doc = null; sc.meLoaded = true; return null; }
  const res = await scRpc('member_me');
  if (res.ok && res.json) { sc.me = res.json.member || null; sc.doc = res.json.doc || null; sc.meLoaded = true; }
  else if (!sc.meLoaded) { sc.me = null; sc.doc = null; sc.meLoaded = true; }
  return sc.me;
}
async function scLoadWallet() {
  if (!scOn()) { sc.wallet = null; return null; }
  const res = await scRpc('wallet_me');
  if (res.ok && res.json) sc.wallet = res.json;
  scDrawPurse();
  return sc.wallet;
}
function scTokens() { return sc.wallet ? (sc.wallet.paid || 0) + (sc.wallet.free || 0) : 0; }
function scPrice(key) { return sc.wallet && sc.wallet.prices && sc.wallet.prices[key] != null ? Number(sc.wallet.prices[key]) : null; }
/* 지원·신청 값 — 올리는 사람이 정한다. 종류(팀 지원 · 영입 제안 · 과팅 열기 · 참가 신청)마다 이번 주 무료 횟수가 있고, 남아 있으면 값 대신 그것부터 쓴다 */
function scKind(kind) { return (sc.wallet && (sc.wallet.kinds || []).find((k) => k.kind === kind)) || null; }
function scFreeLeft(kind) { const k = scKind(kind); return k ? Number(k.free_left || 0) : 0; }
function scDefaultPrice(kind) { const k = scKind(kind); return k ? Number(k.default_price || 0) : 0; }
function scPriceMax() { const n = scPrice('price.max'); return n == null ? 0 : n; }
const SC_PRICE_STEPS = [0, 1, 2, 3, 5, 10, 15, 20];   // 고르기 쉬운 칸 — 위(price.max)는 서버가 정한다
/* 값을 고르는 칩 — 0(값 없음)부터 서버가 허락한 위까지. 처음 골라 둘 값도 서버 표에서 온다 */
function scPriceChips(group, kind, picked) {
  const max = scPriceMax();
  const first = Math.min(picked != null ? Number(picked) : scDefaultPrice(kind), max);
  const steps = SC_PRICE_STEPS.filter((n) => n <= max);
  if (!steps.includes(first)) { steps.push(first); steps.sort((a, b) => a - b); }
  return scChips(group, steps.map((n) => [n, n ? `토큰 ${n}` : '값 없음']), first);
}
function scPriceTag(price) { const p = Number(price) || 0; return `<span class="sc-tag">${p ? `토큰 ${p}` : '값 없음'}</span>`; }

/* ---------------- 디자인 부품 (2026-12-05 개선 — 설계 docs/designs/social.md 13절) ---------------- */
/* 값 꼬리표 — 글 줄의 오른쪽에 붙는 **티켓 반쪽**. 그 글에서 가장 먼저 봐야 할 것(올린 사람이 정한 값)을 회색 줄글에서 꺼냈다.
   눈으로는 「지원 값 / 3 / 토큰」 석 줄, 화면 낭독기에는 한 문장(aria-label)으로 읽힌다. */
function scStub(label, price) {
  const p = Number(price) || 0;
  return `<span class="sc-stub ${p ? '' : 'free'}" role="img" aria-label="${esc(label)} ${p ? `토큰 ${p}` : '없음'}">
    <small>${esc(label)}</small><b>${p || '없음'}</b>${p ? '<i>토큰</i>' : ''}</span>`;
}
/* 점 — 몇 중 몇(자리 · 이번 주 무료 횟수). 숫자 글자보다 한눈에 들어오고, 낭독기에는 글로 읽힌다 */
function scPips(total, filled, label) {
  const t = Math.max(0, Math.min(12, Number(total) || 0)), f = Math.max(0, Math.min(t, Number(filled) || 0));
  let dots = '';
  for (let i = 0; i < t; i++) dots += `<i class="${i < f ? 'on' : ''}"></i>`;
  return `<span class="sc-pips" role="img" aria-label="${esc(label)}">${dots}</span>`;
}
/* 기다리는 동안 — 글자 「불러오는 중」 대신 앱의 뼈대(interactions.js skeletonRows). 없으면 글자로 물러난다 */
function scSkel(n) {
  if (typeof skeletonRows !== 'function') return '<div class="empty">불러오는 중</div>';
  return skeletonRows(n || 3).replace('공고를 불러오는 중이에요', '불러오는 중이에요');   // 낭독기 글 — 여기는 공고가 아니라 글·대화다
}
/* 숫자가 바뀐 자리를 한 번 톡 — 내가 한 일의 답으로만 쓴다(목록이 그려질 때마다 움직이지 않는다) */
function scBump(el, dir) {
  if (!el || !el.classList) return;
  el.classList.remove('sc-bump', 'down', 'up');
  void el.offsetWidth;
  el.classList.add('sc-bump');
  if (dir) el.classList.add(dir);
  clearTimeout(el._scBump);
  el._scBump = setTimeout(() => el.classList.remove('sc-bump', 'down', 'up'), 420);
}
/* 이 값을 낼 때 무엇이 나가는가 — 한 줄 */
function scCostLine(kind, price) {
  if (price == null) return '값은 올린 사람이 정해요. 이번 주 무료 횟수부터 써요.';
  const p = Number(price) || 0;
  if (!p) return '값이 없어 맡기는 것이 없어요.';
  const left = scFreeLeft(kind);
  if (left > 0) return `토큰 ${p}개 대신 이번 주 무료 1번을 써요(지금 ${left}번 남음).`;
  return `토큰 ${p}개를 맡겨요(지금 ${scTokens()}개).`;
}
/* 보내는 단추가 **무엇이 나가는지** 말한다 — 여는 단추(「지원하기」)와 보내는 단추가 같은 글자면 어느 쪽에서 값이 나가는지 알 수 없었다(2026-12-05 디자인 검토 F20) */
function scCommitLabel(kind, price, verb) {
  const p = Number(price) || 0;
  if (price == null || !p) return `${verb}하기`;
  if (scFreeLeft(kind) > 0) return `무료 1번 쓰고 ${verb}`;
  return `토큰 ${p}개 맡기고 ${verb}`;
}
/* 되돌릴 수 없거나 토큰이 나가는 일은 **두 번** 눌러야 한다(F11·F12·F13) — 첫 번째에는 단추가 무슨 일이 일어나는지 말하고, 3초쯤 뒤 제자리로 돌아간다.
   확인 창을 하나 더 띄우지 않는 까닭: 시트 위에 시트를 못 얹고, 누른 자리에서 답하는 쪽이 손이 덜 간다. true 를 돌려주면 진짜로 한다. */
const SC_ARM_MS = 3200;
function scArm(b, text) {
  if (!b) return true;
  if (b._scArmed) {
    clearTimeout(b._scArmT);
    b._scArmed = false;
    b.textContent = b._scWas;
    b.classList.remove('sc-armed');
    return true;
  }
  b._scArmed = true;
  b._scWas = b.textContent;
  b.textContent = text;
  b.classList.add('sc-armed');
  b._scArmT = setTimeout(() => {
    b._scArmed = false;
    if (b.isConnected) { b.textContent = b._scWas; b.classList.remove('sc-armed'); }
  }, SC_ARM_MS);
  return false;
}
/* 서버에 다녀오는 동안 그 단추는 잠긴다(F2) — 두 번 눌러 두 번 나가지 않게 · 눌렸다는 것이 보이게. 글자를 주면 그동안 그 글자로 바뀐다 */
function scRun(b, fn, busyText) {
  if (!b || b._scBusy) return;
  b._scBusy = true;
  const was = b.textContent;
  b.setAttribute('aria-busy', 'true');
  if ('disabled' in b) b.disabled = true;
  if (busyText) b.textContent = busyText;
  const done = () => {
    b._scBusy = false;
    if (!b.isConnected) return;
    b.removeAttribute('aria-busy');
    if ('disabled' in b) b.disabled = false;
    if (busyText && b.textContent === busyText) b.textContent = was;
  };
  Promise.resolve().then(fn).then(done, (e) => { done(); throw e; });
}
/* 못 받아 왔을 때 — 「아직 글이 없어요」라고 하지 않는다(F1 · 없는 것과 못 받은 것은 다르다). 까닭 한 줄 + 다시 불러오기 */
function scLoadFail(res, noRetry) {
  return `<div class="empty" role="alert">${esc(scErrText(res))}${noRetry ? '' : '<button type="button" class="btn btn-outline btn-empty" data-sc="retry">다시 불러오기</button>'}</div>`;
}
/* 토큰이 나갔으면 알림이 그 수를 말한다(F5) — 머리줄의 토큰 단추는 시트에 가려 안 보인다. 지갑을 새로 받아 앞뒤를 견준다 */
function scSnap() { return { t: scTokens(), f: ((sc.wallet && sc.wallet.kinds) || []).reduce((n, k) => n + Number(k.free_left || 0), 0) }; }
async function scSpentNote(was, verb) {
  await scLoadWallet();
  const now = scSnap();
  if (now.t < was.t) return ` · 토큰 ${was.t - now.t}개를 ${verb || '썼어요'}(남은 ${now.t}개)`;
  if (now.f < was.f) return ' · 무료 1번을 썼어요';
  return '';
}

/* ---------------- 작은 부품 ---------------- */
function scWhen(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const diff = Date.now() - d.getTime();
  if (diff < 60000) return '방금';
  if (diff < 3600000) return `${Math.floor(diff / 60000)}분 전`;
  if (diff < 86400000) return `${Math.floor(diff / 3600000)}시간 전`;
  return `${d.getMonth() + 1}.${d.getDate()}`;
}
/* 대화방의 시각 — 오늘이면 「오후 3:05」, 아니면 날짜를 앞에(「3분 전」은 다시 그릴 때마다 바뀌어 대화에서는 못 믿는다 · F8) */
function scClock(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const h = d.getHours();
  const t = `${h < 12 ? '오전' : '오후'} ${h % 12 || 12}:${String(d.getMinutes()).padStart(2, '0')}`;
  return d.toDateString() === new Date().toDateString() ? t : `${d.getMonth() + 1}.${d.getDate()} ${t}`;
}
/* 시트 — 번호(seq)를 돌려준다. 서버에 다녀와 채우는 시트는 **뼈대로 먼저 열고**(F3) 그 번호가 아직 떠 있을 때만 채운다
   (그 사이 닫았거나 다른 시트를 열었으면 채우지 않는다 — 닫은 시트가 도로 열리지 않게).
   reopen 은 「이 시트를 다시 여는 법」 — 신고를 보낸 뒤 보던 글·방으로 돌아갈 때 쓴다(F17). */
function scSheet(html, reopen) {
  scRoomStop();
  openSheetShell();
  sc.seq = (sc.seq || 0) + 1;
  sc.reopen = typeof reopen === 'function' ? reopen : null;
  $('#detail-sheet').innerHTML = `<div class="sheet-handle"></div><div class="sheet-body sc-sheet" data-seq="${sc.seq}">${html}</div>`;
  return sc.seq;
}
function scSheetLive(seq) {
  const sheet = $('#detail-sheet');
  return sheet && sheet.classList.contains('show') ? sheet.querySelector(`.sc-sheet[data-seq="${Number(seq)}"]`) : null;
}
/* 떠 있는 시트의 속만 바꾼다 — **보던 자리가 그대로다**(F4). 전에는 댓글 하나 달아도 시트를 통째로 다시 열어 맨 위로 튀었다 */
function scSheetFill(seq, html) {
  const el = scSheetLive(seq);
  if (!el) return false;
  const sheet = $('#detail-sheet');
  const top = sheet.scrollTop;
  el.innerHTML = html;
  sheet.scrollTop = top;
  return true;
}
function scChips(group, options, picked) {
  return `<div class="chip-group" id="${group}">${options.map(([v, l]) =>
    `<button type="button" class="chip ${String(v) === String(picked) ? 'active' : ''}" aria-pressed="${String(v) === String(picked)}" data-sc="pick" data-group="${group}" data-v="${esc(v)}">${esc(l)}</button>`).join('')}</div>`;
}
/* 쓰다 만 글 — 시트를 실수로 내려도 다시 열면 그대로다(F16 · 이 기기의 메모리에만 · 올리면 지운다). 칸에 data-keep="열쇠" 를 달면 된다 */
function scDraft(key) { return (sc.drafts && sc.drafts[key]) || ''; }
function scDraftClear(prefix) { if (sc.drafts) Object.keys(sc.drafts).forEach((k) => { if (k.startsWith(prefix)) delete sc.drafts[k]; }); }
function scPicked(group) {
  const el = document.querySelector(`#${group} .chip.active`);
  return el ? el.dataset.v : '';
}
function scVal(id) { const el = document.getElementById(id); return el ? String(el.value || '').trim() : ''; }
function scErrShow(id, text) {
  const el = document.getElementById(id);
  if (el) { el.setAttribute('role', 'alert'); el.textContent = text || ''; el.hidden = !text; }
}

/* 사진 — 기기에서 다시 그려 올린다(긴 변 1600px · JPEG). 위치 정보(EXIF)가 여기서 떨어진다. */
function scShrinkImage(file, maxSide) {
  return new Promise((resolve) => {
    if (!file || !/^image\//.test(file.type || '')) { resolve(null); return; }
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const side = maxSide || 1600;
      const k = Math.min(1, side / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
      const cv = document.createElement('canvas');
      cv.width = Math.max(1, Math.round(img.naturalWidth * k));
      cv.height = Math.max(1, Math.round(img.naturalHeight * k));
      cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
      URL.revokeObjectURL(url);
      cv.toBlob((blob) => resolve(blob), 'image/jpeg', 0.86);
    };
    img.onerror = () => { URL.revokeObjectURL(url); resolve(null); };
    img.src = url;
  });
}
/* 내 폴더에 올린다 — social-private/<갈래>/<내 번호>/<때>.jpg (갈래: verify · claims · gating). 올린 주소를 돌려준다. */
async function scUpload(area, file) {
  const blob = await scShrinkImage(file);
  if (!blob) return { ok: false, error: '사진 파일을 읽을 수 없어요' };
  const token = typeof freshAccessToken === 'function' ? await freshAccessToken() : null;
  if (!token) return { ok: false, error: '다시 로그인해 주세요' };
  const path = `${area}/${scMyId()}/${Date.now()}.jpg`;
  try {
    const res = await fetch(sbUrl('/storage/v1/object/social-private/' + path), {
      method: 'POST',
      headers: { apikey: SUPABASE_CONFIG.anonKey, Authorization: 'Bearer ' + token, 'Content-Type': 'image/jpeg', 'x-upsert': 'false' },
      body: blob,
    });
    if (!res.ok) return { ok: false, error: '사진을 올리지 못했어요. 잠시 후 다시 시도해 주세요' };
    return { ok: true, path };
  } catch (e) {
    return { ok: false, error: '인터넷 연결을 확인해 주세요' };
  }
}
/* 쓰지 않게 된 내 사진 지우기 — 올렸는데 신청이 실패했거나, 과팅 사진을 바꿨거나, 탈퇴할 때(2026-11-30 독립 리뷰 8번 — 행만 지워지고 사진이 남았다).
   🔴 지금 쓰이는 사진(프로필에 걸린 것 · 심사 중인 서류)은 서버가 지우지 못하게 막는다(0009 social_file_locked) — 그래서 행을 먼저 지우거나 바꾼 **뒤에** 부른다.
   실패해도 조용히 지나간다(하던 일을 막지 않는다). ⚠️ 실제 Supabase Storage 와 맞춰 본 적은 없다. */
async function scDeleteFile(path) {
  const token = typeof freshAccessToken === 'function' ? await freshAccessToken() : null;
  if (!token || !path || path.split('/')[1] !== scMyId()) return false;
  try {
    const res = await fetch(sbUrl('/storage/v1/object/social-private/' + path), {
      method: 'DELETE', headers: { apikey: SUPABASE_CONFIG.anonKey, Authorization: 'Bearer ' + token },
    });
    return res.ok;
  } catch (e) { return false; }
}
/* 내 폴더 셋(verify · claims · gating)에 남은 사진을 전부 지운다 — 탈퇴할 때 */
async function scDeleteMyFiles() {
  const token = typeof freshAccessToken === 'function' ? await freshAccessToken() : null;
  const uid = scMyId();
  if (!token || !uid) return;
  for (const area of ['verify', 'claims', 'gating']) {
    try {
      const res = await fetch(sbUrl('/storage/v1/object/list/social-private'), {
        method: 'POST', headers: { apikey: SUPABASE_CONFIG.anonKey, Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
        body: JSON.stringify({ prefix: `${area}/${uid}`, limit: 100 }),
      });
      const rows = res.ok ? await res.json().catch(() => []) : [];
      for (const f of Array.isArray(rows) ? rows : []) if (f && f.name) await scDeleteFile(`${area}/${uid}/${f.name}`);
    } catch (e) { /* 못 지운 것은 남는다 — 운영자가 볼 수 있게 설계 문서에 적어 두었다 */ }
  }
}
/* 비공개 사진 보기 — 내 토큰으로 받아 기기 안 주소(blob)로 바꾼다. 볼 수 없는 사진이면 null. */
async function scPhotoUrl(path) {
  const token = typeof freshAccessToken === 'function' ? await freshAccessToken() : null;
  if (!token || !path) return null;
  try {
    const res = await fetch(sbUrl('/storage/v1/object/authenticated/social-private/' + path), {
      headers: { apikey: SUPABASE_CONFIG.anonKey, Authorization: 'Bearer ' + token },
    });
    if (!res.ok) return null;
    return URL.createObjectURL(await res.blob());
  } catch (e) { return null; }
}
/* 그려진 화면의 사진 자리(data-sc-photo)에 사진을 채운다 */
function scFillPhotos(root) {
  (root || document).querySelectorAll('img[data-sc-photo]').forEach(async (img) => {
    const path = img.dataset.scPhoto;
    img.removeAttribute('data-sc-photo');
    const url = await scPhotoUrl(path);
    if (url) { img.src = url; img.hidden = false; }
  });
}

/* ---------------- 아래 탭 · 화면 ---------------- */
/* 🔴 탭 단추는 **켜져 있을 때만** 만든다 — index.html 에는 없다(꺼진 앱의 화면·검사가 그대로다) */
function scEnsureNav() {
  const nav = document.getElementById('bottom-nav');
  if (!nav || typeof socialConfigured !== 'function' || !socialConfigured()) return;
  if (nav.querySelector('.nav-item[data-nav="community"]')) return;
  const btn = document.createElement('button');
  btn.className = 'nav-item';
  btn.dataset.nav = 'community';
  btn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 5.5h16v10.5H9.5L5.5 19.5V16H4z"/><path d="M8 9.5h8M8 12.5h5"/></svg>커뮤니티';
  const my = nav.querySelector('.nav-item[data-nav="my"]');
  nav.insertBefore(btn, my || null);
  nav.classList.add('nav-six');
  /* 앱의 탭 배선(app-events.js)은 시작할 때 있던 단추에만 걸린다 — 이 단추는 여기서 건다 */
  btn.addEventListener('click', () => showScreen('community'));
}
function scSetDot(on) {
  const btn = document.querySelector('.nav-item[data-nav="community"]');
  if (!btn) return;
  let dot = btn.querySelector('.nav-dot');
  if (on && !dot) { dot = document.createElement('span'); dot.className = 'nav-dot'; dot.setAttribute('role', 'img'); dot.setAttribute('aria-label', '새 소식'); btn.appendChild(dot); }
  if (!on && dot) dot.remove();
  /* 커뮤니티 안에서도 어느 탭인지 보여 준다 — 아래 탭의 점만으로는 「대화」에 있는 줄 몰랐다(F6) */
  sc.hasNew = !!on;
  const tab = document.querySelector('.sc-tab[data-v="chat"]');
  if (tab) { tab.classList.toggle('has-new', !!on); if (on) tab.setAttribute('aria-label', '대화 · 새 말 있음'); else tab.removeAttribute('aria-label'); }
}
function scDrawPurse() {
  const el = document.getElementById('sc-purse');
  if (!el) return;
  el.hidden = !sc.wallet;
  if (!sc.wallet) return;
  const now = scTokens(), was = el.dataset.n == null ? null : Number(el.dataset.n);
  el.textContent = `토큰 ${now}`;
  el.dataset.n = String(now);
  if (was != null && was !== now) scBump(el, now < was ? 'down' : 'up');
}
function scGoTab(tab) {
  if (typeof currentScreen !== 'undefined' && currentScreen !== 'community') { sc.tab = tab; showScreen('community'); return; }
  sc.tab = tab;
  if (typeof closeSheet === 'function' && $('#detail-sheet') && $('#detail-sheet').classList.contains('show')) closeSheet();
  renderCommunity();
}

/* ---------------- 안쪽 화면 — 어디서 왔는지 기억하고 그 자리로 돌아간다 (2026-12-22 · 커뮤니티 재설계 R1 · synthesis S4·S5·S13) ----------------
   글·모집 글·과팅 글·대화방 같은 '길게 읽고 아래에 입력 줄이 붙는 것'은 시트가 아니라 #app 안 새 화면이다(D2) — 시트일 때의
   '맨 위에서 끌면 닫힘'·'시트 위 시트'·'키보드 뒤 입력 줄'이 같이 풀린다. 화면 장치는 앱의 것(showScreen · 오른쪽으로 쓸어 뒤로)을 그대로 쓰고,
   새로 더한 것은 **'온 곳으로 돌아가기' 쌓기 하나**다.
     scNav(이름, { key, draw, leave }) — 지금 자리(화면 · #app 스크롤 · 떠 있던 시트를 다시 여는 법 · 누른 단추)를 쌓고 그 화면을 연다.
     scNavBack() — ‹ · 오른쪽으로 쓸기 · 「목록으로」가 부르는 하나. 쌓아 둔 화면을 **다시 그리지 않고**(showScreen keep) 보던 자리로 되돌린 뒤
                   시트에서 왔으면 그 시트를 보던 자리로 다시 연다.
   🔴 돌아갈 때 목록을 다시 받지 않는다 — 숨겼다 보이기만 한다(app.js showScreen 의 keep). 안쪽 화면에서 바뀐 숫자(추천·댓글)는 그 줄만 고친다.
   🔴 안드로이드 뒤로 단추(history)는 붙이지 않는다(D7 — 앱 어디도 history 를 쓰지 않는다 · 커뮤니티만 붙이면 MY 안쪽 화면과 다르게 움직인다).
   🔴 이어보기 장부에는 넣지 않는다(D8 — resume.js RESUME_TABS 밖이라 다시 켜면 홈 · 안전). */
function scPageOn(name) { return typeof SC_PAGES !== 'undefined' && SC_PAGES.includes(name); }
/* 머리 — 제목과 작은 둘째 줄(학교 · 상대). 글자는 남이 쓴 것일 수 있어 textContent 로만 */
function scPageHead(name, title, sub) {
  const h = document.getElementById(name + '-h'), s = document.getElementById(name + '-sub');
  if (h) h.textContent = title || '';
  if (s) { s.textContent = sub || ''; s.hidden = !sub; }
}
function scPageFocus(name) {
  const h = document.getElementById(name + '-h');
  if (h && typeof h.focus === 'function') h.focus({ preventScroll: true });
}
/* 떠 있던 시트를 다시 여는 법 — 돌아오면 그 시트가 **보던 자리**로 다시 뜬다(S13 「공고 시트에서 연 글 → ‹ = 그 공고 시트」) */
function scSheetReopen(sheet) {
  const top = sheet.scrollTop;
  /* 커뮤니티 시트(대화방 · 과팅 글 …)는 다시 여는 법을 이미 안다(scSheet 의 reopen) */
  if (scSheetLive(sc.seq) && typeof sc.reopen === 'function') { const f = sc.reopen; return () => f(); }
  /* 공고 시트 — 맨 아래 붙은 커뮤니티 줄(socialSheetAttach)이 무슨 공고인지 안다 */
  const att = sheet.querySelector('.sc-attach');
  if (!att) return null;
  const { refKind, refId, refUrl } = att.dataset;
  if (refKind === 'scholarship' && refId && typeof openDetail === 'function') return () => { openDetail(refId, { keepScroll: top }); scSheetHold(top); };
  if (refKind === 'activity' && refUrl && typeof openActivityDetail === 'function') return () => { openActivityDetail(refUrl); scSheetHold(top); };
  return null;
}
/* 다시 연 공고 시트의 보던 자리 — 커뮤니티 줄(이야기 · 팀원 모집)은 받아 온 뒤에 붙어 시트 길이가 바뀐다. 붙을 때마다 그 자리로 되돌리되
   학생이 그새 굴렸으면 끌어당기지 않는다(3초 안 · 우리가 둔 자리에서 움직였으면 놓는다) */
function scSheetHold(top) { sc.sheetHold = { top, at: Date.now(), set: null }; scSheetHoldApply(); }
function scSheetHoldApply() {
  const h = sc.sheetHold, sheet = $('#detail-sheet');
  if (!h || !sheet || !sheet.classList.contains('show')) return;
  /* 연 줄(이야기 …)이 이제 붙었으면 초점을 그리로 — 그동안은 시트 제목에 두었다(scFocusBack). 학생이 그새 다른 데로 옮겼으면 그대로 */
  if (h.focus) {
    const el = sheet.querySelector(h.focus);
    if (el && (document.activeElement === h.focusFrom || document.activeElement === document.body)) { el.focus({ preventScroll: true }); h.focus = null; }
  }
  if (Date.now() - h.at > 3000 || (h.set != null && Math.abs(sheet.scrollTop - h.set) > 2)) { sc.sheetHold = null; return; }
  sheet.scrollTop = h.top;
  h.set = sheet.scrollTop;
}
/* 누른 단추를 다시 찾는 법 — 돌아왔을 때 그 단추가 다시 그려졌어도(목록을 새로 그림 · 공고 시트를 다시 엶) 같은 줄을 찾는다.
   id 가 있으면 그것 · 없으면 태그 + data-* 전부(예: button[data-cm="open"][data-id="11"]) */
function scOpenerKey(el) {
  if (!el || !el.attributes || el === document.body || el === document.documentElement) return '';
  if (el.id) return '#' + CSS.escape(el.id);
  const data = Array.from(el.attributes).filter((a) => /^data-/.test(a.name)).map((a) => `[${a.name}="${CSS.escape(a.value)}"]`).join('');
  return data ? el.tagName.toLowerCase() + data : '';
}
/* 제목에 초점 — 누르는 것이 아니라 테두리는 그리지 않는다(.sc-page-head h2 와 같은 꾀 · social.css [data-sc-head]) */
function scFocusHead(h) {
  if (!h) return null;
  if (!h.hasAttribute('tabindex')) { h.setAttribute('tabindex', '-1'); h.setAttribute('data-sc-head', ''); }
  h.focus({ preventScroll: true });
  return h;
}
/* 돌아온 뒤 초점(S14 · 2026-12-22 R1 검토 — 전에는 ‹·쓸기로 돌아오면 초점이 문서 맨 앞 BODY 로 떨어졌다) —
   연 단추로 · 그 단추가 다시 그려졌으면 같은 줄을 다시 찾고 · 못 찾으면 그 화면의 머리로
   (안쪽 화면 = 제목 · 커뮤니티 목록 = 고른 탭 · 다시 연 공고 시트 = 시트 제목 — 커뮤니티 줄은 받아 온 뒤에 붙으니 그때 그 줄로 · scSheetHoldApply) */
function scFocusBack(prev) {
  const sheet = $('#detail-sheet');
  const inSheet = !!(prev.inSheet && sheet && sheet.classList.contains('show'));
  const root = inSheet ? sheet : document.getElementById('screen-' + prev.screen);
  if (!root) return;
  const live = prev.opener && prev.opener !== document.body && prev.opener.isConnected && root.contains(prev.opener) ? prev.opener : null;
  const el = live || (prev.openerKey ? root.querySelector(prev.openerKey) : null);
  if (el && typeof el.focus === 'function') {
    el.focus({ preventScroll: true });
    if (document.activeElement === el) return;
  }
  if (inSheet) {
    const head = scFocusHead(sheet.querySelector('.sheet-title'));
    if (sc.sheetHold && prev.openerKey) Object.assign(sc.sheetHold, { focus: prev.openerKey, focusFrom: head });
    return;
  }
  if (scPageOn(prev.screen)) { scPageFocus(prev.screen); return; }
  const tab = root.querySelector('.sc-tab[aria-selected="true"]');
  if (tab) tab.focus({ preventScroll: true });
  else scFocusHead(root.querySelector('h2'));
}
function scNav(name, page) {
  if (typeof showScreen !== 'function' || !scPageOn(name)) return;
  const from = typeof currentScreen !== 'undefined' ? currentScreen : '';
  if (!scPageOn(from)) sc.nav = [];   // 바깥(목록 · 공고) 화면에서 새로 들어왔다 — 지난 쌓기는 버린다(아래 탭으로 다른 데 다녀온 자국)
  const sheet = document.getElementById('detail-sheet');
  const sheetUp = !!(sheet && !sheet.hidden && sheet.classList.contains('show'));
  /* 연 단추 — 부른 쪽이 준 것(page.from · 누른 줄)이 먼저다. 아이폰은 누른 단추에 초점을 주지 않아 document.activeElement 는 엉뚱한 것일 수 있다 */
  const opener = (page && page.from) || document.activeElement;
  sc.nav.push({ screen: from, scroll: appScroller().scrollTop, page: sc.page[from] || null, reopen: sheetUp ? scSheetReopen(sheet) : null,
    opener, openerKey: scOpenerKey(opener), inSheet: !!(sheetUp && opener && sheet.contains(opener)) });
  if (sc.nav.length > 20) sc.nav.shift();
  /* 시트 위에 화면을 얹지 않는다 — 시트는 내리고(돌아오면 위에서 적어 둔 법으로 다시 연다) 화면으로 간다 */
  if (sheetUp) { scRoomStop(); closeSheet(); }
  const cur = sc.page[from];
  if (cur && cur.leave) cur.leave();
  sc.page[name] = page || null;
  showScreen(name);
  if (page && page.draw) page.draw({});
  scPageFocus(name);
}
function scNavBack() {
  const cur = sc.page[typeof currentScreen !== 'undefined' ? currentScreen : ''];
  if (cur && cur.leave) cur.leave();
  const prev = sc.nav.pop();
  if (!prev || !prev.screen || prev.screen === 'onboarding') { showScreen('community', { back: true }); scFocusBack({ screen: 'community' }); return; }
  const inner = scPageOn(prev.screen);
  /* 같은 화면(예: 글 화면)이 그 사이 다른 것으로 덮였으면 그때 것을 다시 그린다 — 덮이지 않았으면 숨겼다 보이기만 */
  const intact = !inner || sc.page[prev.screen] === prev.page;
  showScreen(prev.screen, { back: true, keep: true, scroll: intact ? prev.scroll : 0 });
  if (!intact && prev.page) { sc.page[prev.screen] = prev.page; if (prev.page.draw) prev.page.draw({ scroll: prev.scroll }); }
  sc.sheetHold = null;              // 지난번 시트의 붙잡기는 놓는다 — 아래에서 다시 연 시트만 붙잡는다(초점 되돌리기가 엉뚱한 시트에 걸리지 않게)
  if (prev.reopen) prev.reopen();   // 공고 시트에서 왔으면 그 시트를 보던 자리로
  /* 초점은 연 단추로 — 다시 그려졌으면 같은 줄을 찾고, 못 찾으면 그 화면의 머리로(scFocusBack) */
  scFocusBack(prev);
}

function renderCommunity() {
  const box = $('#community-body');
  if (!box) return;
  if (typeof socialConfigured !== 'function' || !socialConfigured()) {
    box.innerHTML = '<div class="sc-gate empty"><p class="sc-gate-title">커뮤니티는 준비 중이에요</p></div>';
    return;
  }
  sc.armed = true;
  /* 로그아웃했거나 다른 계정으로 바뀌었으면 앞사람의 사본을 잊는다 */
  if (sc.user !== scMyId()) {
    sc.user = scMyId(); sc.me = null; sc.doc = null; sc.meLoaded = false; sc.wallet = null; sc.rooms = null;
    sc.verify = { mode: 'mail', sent: '', err: '' };
    sc.drafts = {}; sc.back = null; sc.reopen = null; sc.roomsErr = null; sc.hasNew = false; sc.nav = []; sc.page = {}; sc.sheetHold = null;
    if (typeof cmReset === 'function') cmReset();
    if (typeof tmReset === 'function') tmReset();
    if (typeof gtReset === 'function') gtReset();
  }
  if (!signedIn()) {
    box.innerHTML = `
      <div class="sc-gate empty">
        <p class="sc-gate-title">로그인하면 커뮤니티를 볼 수 있어요</p>
        <button class="btn btn-primary" data-sc="login">로그인</button>
      </div>`;
    scDrawPurse();
    return;
  }
  if (!sc.meLoaded) {
    box.innerHTML = scSkel(4);
    Promise.all([scLoadMe(), scLoadWallet()]).then(() => renderCommunity());
    return;
  }
  const m = sc.me;
  const note = !m ? ['글쓰기·팀 지원은 학교 확인 뒤에 돼요', '학교 확인']
    : m.expired ? ['학교 확인 기간이 지났어요', '다시 확인']
    : !m.nickname ? ['닉네임이 아직 없어요', '닉네임 정하기'] : null;
  box.innerHTML = `
    ${note ? `<div class="sc-note"><span>${esc(note[0])}</span><button type="button" class="btn btn-primary" data-sc="verify">${esc(note[1])}</button></div>` : ''}
    ${m && m.nickname ? `<p class="sc-me">${esc(m.nickname)} · ${esc(m.school)}${m.dept ? ' · ' + esc(m.dept) : ''}
      <button type="button" class="btn-link" data-sc="edit-me">수정</button></p>` : ''}
    <div class="sc-tabs" role="tablist">
      ${SC_TABS.map(([k, l]) => `<button type="button" role="tab" id="sc-tab-${k}" aria-controls="sc-pane" aria-selected="${sc.tab === k}"${k === 'chat' && sc.hasNew ? ' aria-label="대화 · 새 말 있음"' : ''} class="sc-tab ${sc.tab === k ? 'active' : ''}${k === 'chat' && sc.hasNew ? ' has-new' : ''}" data-sc="tab" data-v="${k}">${l}</button>`).join('')}
    </div>
    <div id="sc-pane" role="tabpanel" aria-labelledby="sc-tab-${sc.tab}"></div>`;
  scDrawPurse();
  scRenderTab();
  scInboxStart();
}

function scRenderTab() {
  const pane = $('#sc-pane');
  if (!pane) return;
  const fn = { board: typeof cmRender === 'function' && cmRender, team: typeof tmRender === 'function' && tmRender,
    gating: typeof gtRender === 'function' && gtRender, chat: scRenderInbox, wallet: scRenderWallet }[sc.tab];
  if (fn) fn(pane);
  else pane.innerHTML = '<div class="empty">준비 중이에요</div>';
}

/* ---------------- 학교 확인 — ① 학교 메일 ② 학생증·재학증명서 · 닉네임 ---------------- */
function scVerifyOpen() {
  if (!scOn()) { if (typeof openAuthSheet === 'function') openAuthSheet('in'); return; }
  const m = sc.me;
  if (m && !m.expired && !m.nickname) { scProfileOpen(); return; }
  const v = sc.verify;
  const waiting = sc.doc && sc.doc.status === 'pending';
  const rejected = sc.doc && sc.doc.status === 'rejected' && !m;
  const schools = (typeof UNIVERSITIES !== 'undefined' && Array.isArray(UNIVERSITIES)) ? UNIVERSITIES : [];
  const mySchool = (typeof state !== 'undefined' && state.profile && state.profile.school) || '';
  scSheet(`
    <h3 class="sheet-title">학교 확인</h3>
    <p class="sc-lead">매년 3월에 다시 확인해요.</p>
    ${scChips('sc-vmode', [['mail', '학교 메일'], ['doc', '학생증·재학증명서']], v.mode)}
    <div id="sc-vbody">
    ${v.mode === 'mail' ? `
      <label class="field">
        <span class="field-label">학교 이메일</span>
        <input type="email" id="sc-email" placeholder="name@school.ac.kr" value="${esc(v.sent || '')}"
          autocomplete="email" inputmode="email" autocapitalize="none" spellcheck="false" ${v.sent ? 'readonly' : ''} />
        <span class="field-hint">이메일 주소는 저장하지 않아요.</span>
      </label>
      ${v.sent ? `
      <label class="field">
        <span class="field-label">인증 번호 6자리</span>
        <input type="text" id="sc-code" placeholder="000000" inputmode="numeric" maxlength="6" autocomplete="one-time-code" />
        <span class="field-hint">메일이 안 오면 스팸함을 봐 주세요. 번호는 10분간 유효해요.</span>
      </label>` : ''}
      <p class="auth-err" id="sc-verr" ${v.err ? '' : 'hidden'}>${esc(v.err)}</p>
      ${v.sent
        ? `<button class="btn btn-primary btn-lg" data-sc="mail-check">확인</button>
           <button class="btn btn-outline" data-sc="mail-reset">다른 이메일로 다시 받기</button>`
        : '<button class="btn btn-primary btn-lg" data-sc="mail-send">인증 번호 받기</button>'}
    ` : waiting ? `
      <div class="sc-card"><p class="sc-card-title">서류를 확인하고 있어요</p>
        <p class="sc-lead">${esc(sc.doc.school)} · ${esc(scWhen(sc.doc.created_at))} 제출</p></div>
    ` : `
      ${rejected ? `<div class="sc-card"><p class="sc-card-title">지난 서류는 확인되지 않았어요</p>${sc.doc.reason ? `<p class="sc-lead">${esc(sc.doc.reason)}</p>` : ''}</div>` : ''}
      <p class="sc-lead">주민등록번호·학번은 가리고 찍어 주세요. 운영자 확인 뒤 사진은 바로 지워요.</p>
      <div class="field"><span class="field-label">서류</span>
        ${scChips('sc-dkind', [['student_id', '학생증'], ['enrollment', '재학증명서']], 'student_id')}</div>
      <label class="field"><span class="field-label">학교</span>
        <input type="text" id="sc-dschool" list="sc-schools" maxlength="40" value="${esc(mySchool)}" placeholder="학교 이름" />
        <datalist id="sc-schools">${schools.map((s) => `<option value="${esc(s)}"></option>`).join('')}</datalist></label>
      <label class="field"><span class="field-label">학과</span>
        <input type="text" id="sc-ddept" maxlength="40" placeholder="예: 국어국문학과" /></label>
      <label class="field"><span class="field-label">사진</span>
        <input type="file" id="sc-dfile" accept="image/*" /></label>
      <p class="auth-err" id="sc-verr" hidden></p>
      <button class="btn btn-primary btn-lg" data-sc="doc-send">확인 요청</button>
    `}
    </div>`);
}
async function scMailSend() {
  const email = scVal('sc-email').toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { scErrShow('sc-verr', '이메일 주소를 다시 확인해 주세요'); return; }
  const res = await scWorker('/verify/send', { email });
  if (!res.ok) { sc.verify.err = scErrText(res); scErrShow('sc-verr', sc.verify.err); return; }
  sc.verify = { mode: 'mail', sent: email, err: '' };
  scVerifyOpen();
}
async function scMailCheck() {
  const code = scVal('sc-code');
  if (!/^\d{6}$/.test(code)) { scErrShow('sc-verr', '번호 6자리를 적어 주세요'); return; }
  const res = await scWorker('/verify/check', { code });
  if (!res.ok) {
    const left = res.json && typeof res.json.left === 'number' && res.json.left >= 0 ? ` (남은 횟수 ${res.json.left})` : '';
    scErrShow('sc-verr', scErrText(res) + left);
    return;
  }
  sc.verify = { mode: 'mail', sent: '', err: '' };
  await Promise.all([scLoadMe(), scLoadWallet()]);
  toast('학교 확인이 끝났어요');
  scProfileOpen();
}
async function scDocSend() {
  const school = scVal('sc-dschool'), dept = scVal('sc-ddept'), kind = scPicked('sc-dkind') || 'student_id';
  const file = (document.getElementById('sc-dfile') || {}).files;
  if (school.length < 2) { scErrShow('sc-verr', '학교 이름을 적어 주세요'); return; }
  if (!file || !file[0]) { scErrShow('sc-verr', '사진을 골라 주세요'); return; }
  const up = await scUpload('verify', file[0]);
  if (!up.ok) { scErrShow('sc-verr', up.error); return; }
  const res = await scRpc('verify_doc_submit', { p_kind: kind, p_school: school, p_dept: dept, p_path: up.path });
  if (!res.ok) { scDeleteFile(up.path); scErrShow('sc-verr', scErrText(res)); return; }   // 신청이 안 됐으면 올린 사진을 남기지 않는다
  await scLoadMe();
  scVerifyOpen();
}
/* 닉네임·학과 — 첫 닉네임은 그냥 정하고, 바꾸는 것은 토큰을 쓴다(값은 서버 표) */
function scProfileOpen() {
  const m = sc.me || {};
  const major = (typeof state !== 'undefined' && state.profile && state.profile.major) || '';
  const price = scPrice('nick.change');
  scSheet(`
    <h3 class="sheet-title">${m.nickname ? '내 이름 바꾸기' : '닉네임 정하기'}</h3>
    <p class="sc-lead">확인한 학교: <strong>${esc(m.school || '')}</strong>. 학교·닉네임·학과는 다른 학생에게 보여요. 실명·학번은 쓰지 않아요.</p>
    <label class="field"><span class="field-label">닉네임 (2~10자 · 한글·영문·숫자)</span>
      <input type="text" id="sc-nick" maxlength="10" value="${esc(m.nickname || '')}" autocomplete="off" />
      ${m.nickname && price ? `<span class="field-hint">닉네임을 바꾸면 토큰 ${price}개를 써요.</span>` : ''}</label>
    <label class="field"><span class="field-label">학과</span>
      <input type="text" id="sc-dept" maxlength="40" value="${esc(m.dept || major)}" placeholder="예: 국어국문학과" /></label>
    <p class="auth-err" id="sc-perr" hidden></p>
    <button class="btn btn-primary btn-lg" data-sc="profile-save">저장</button>`);
}
async function scProfileSave() {
  const nick = scVal('sc-nick'), dept = scVal('sc-dept');
  if (!SC_NICK_RE.test(nick)) { scErrShow('sc-perr', '닉네임은 2~10자의 한글·영문·숫자로 정해 주세요'); return; }
  const res = await scRpc('member_set_profile', { p_nickname: nick, p_dept: dept });
  if (!res.ok) { scErrShow('sc-perr', scErrText(res)); return; }
  await Promise.all([scLoadMe(), scLoadWallet()]);
  closeSheet();
  toast('저장했어요');
  renderCommunity();
}

/* ---------------- 성인 확인 — 휴대폰 본인확인(과팅 · 결제) ---------------- */
/* 결제·본인확인 창(social-pay.html)에서 **하던 탭으로** 돌아온다(2026-12-19 재설계 R0 · synthesis 9절 12 · GT-06) — 전에는 늘 지갑 탭이었다
   (과팅 문턱에서 성인 확인을 하고 와도 지갑이 열렸다). 결제는 지갑 · 본인확인은 시작한 탭 — 창이 back 으로 받아 #community/<탭> 으로 돌려준다.
   🔴 주소는 밖에서 온 글자다 — 탭 이름은 SC_TABS 에 있는 것만 · 맨 #community(옛 창)·모르는 이름은 예전처럼 지갑. 순수 함수(검사가 부른다) */
function scBackTab(hash) {
  const m = String(hash || '').match(/^#community(?:\/([a-z]+))?$/);
  if (!m) return '';
  return SC_TABS.some(([k]) => k === m[1]) ? m[1] : 'wallet';
}
/* 본인확인 창 주소 — 돌아올 탭을 싣는다(지갑에서 토큰을 사려다 왔으면 지갑, 아니면 과팅 · 창은 이 둘만 받는다) */
function scIdvUrl() { return 'social-pay.html?mode=idv&back=' + (sc.tab === 'wallet' ? 'wallet' : 'gating'); }
function scAdultOpen() {
  if (!sc.me) { scVerifyOpen(); return; }
  const can = typeof socialIdvConfigured === 'function' && socialIdvConfigured();
  scSheet(`
    <h3 class="sheet-title">성인 확인</h3>
    <p class="sc-lead">과팅·토큰 구매에는 휴대폰 본인확인이 필요해요. 이름·생년월일·전화번호는 저장하지 않고, 성인 여부와 1인 1계정만 확인해요.</p>
    ${can ? '<button class="btn btn-primary btn-lg" data-sc="idv-go">본인확인 하러 가기</button>'
          : '<div class="sc-card"><p class="sc-card-title">본인확인은 준비 중이에요</p></div>'}`);
}

/* ---------------- 지갑 ---------------- */
function scRenderWallet(pane) {
  if (!sc.wallet) {
    pane.innerHTML = scSkel(3);
    scLoadWallet().then(() => { if (sc.tab === 'wallet' && sc.wallet) scRenderWallet(pane); else if (sc.tab === 'wallet') pane.innerHTML = scLoadFail({ status: scOn() ? 500 : 401 }); });
    return;
  }
  const w = sc.wallet;
  const canPay = typeof socialPayConfigured === 'function' && socialPayConfigured() && (w.packs || []).length;
  pane.innerHTML = `
    <div class="sc-card sc-balance">
      <p class="sc-balance-num">${scTokens()}<small>토큰</small></p>
      ${/* 산 것이 없으면 「산 것 0 · 받은 것 30」은 위의 큰 숫자를 되풀이할 뿐이다(F50) — 나눠 볼 것이 있을 때만 */ ''}
      ${w.paid || w.held_tokens || w.held ? `<p class="sc-lead">${[w.paid ? `산 것 ${w.paid} · 받은 것 ${w.free || 0}` : '', w.held_tokens ? `맡겨 둔 토큰 ${w.held_tokens}` : '', w.held ? `답을 기다리는 신청 ${w.held}건` : ''].filter(Boolean).join(' · ')}</p>` : ''}
      ${canPay ? `<div class="sc-packs">${w.packs.map((p) =>
        `<button type="button" class="btn btn-outline" data-sc="buy-pack" data-key="${esc(p.key)}">${esc(p.label)} · ${Number(p.price_krw).toLocaleString('ko-KR')}원</button>`).join('')}</div>` : ''}
    </div>
    <h3 class="sc-h">이번 주 무료 신청</h3>
    <div class="sc-rows">${(w.kinds || []).filter((k) => k.weekly_free > 0).map((k) => `
      <div class="sc-row">
        <span class="sc-row-main"><b>${esc(k.label)}</b><small>매주 ${k.weekly_free}번</small></span>
        <span class="sc-free">${scPips(k.weekly_free, k.free_left, `${k.label} — 이번 주 ${k.weekly_free}번 중 ${Number(k.free_left || 0)}번 남음`)}<small>${Number(k.free_left || 0)}번 남음</small></span>
      </div>`).join('')}</div>
    <h3 class="sc-h">토큰 받는 방법</h3>
    <div class="sc-rows">${(w.earn || []).filter((e) => e.key !== 'welcome').map((e) => `
      <div class="sc-row"><span class="sc-row-main"><b>${esc(e.label)}</b>${e.per_day ? `<small>하루 ${e.per_day}번까지</small>` : ''}</span><span class="sc-row-num">+${e.tokens}</span></div>`).join('')}</div>
    <button class="btn btn-outline sc-wide" data-sc="claim-open">인증·제보 올리기</button>
    <button class="btn btn-outline sc-wide" data-sc="invite-open">나를 초대한 친구 적기</button>
    <h3 class="sc-h">최근 내역</h3>
    <div class="sc-rows" id="sc-ledger">${scSkel(2)}</div>
    <button class="btn-link sc-blocks-link" data-sc="blocks-open">차단한 사람 보기</button>`;
  scList('token_ledger', 'select=id,d_paid,d_free,reason,created_at&order=id.desc&limit=20').then((res) => {
    const el = document.getElementById('sc-ledger');
    if (!el) return;
    if (!res.ok) { el.innerHTML = scLoadFail(res, true); return; }
    const rows = Array.isArray(res.json) ? res.json : [];
    const earnLabel = Object.fromEntries((w.earn || []).map((e) => ['earn:' + e.key, e.label]));
    el.innerHTML = rows.length ? rows.map((r) => {
      const n = (r.d_paid || 0) + (r.d_free || 0);
      const label = SC_LEDGER_LABEL[r.reason] || earnLabel[r.reason]
        || (/^hold:/.test(r.reason) ? '신청 값 맡김' : /^release:/.test(r.reason) ? '맡긴 값 돌려받음' : /^earn:/.test(r.reason) ? '적립' : '내역');
      return `<div class="sc-row"><span class="sc-row-main"><b>${esc(label)}</b><small>${esc(scWhen(r.created_at))}</small></span>
        <span class="sc-row-num ${n < 0 ? 'minus' : ''}">${n > 0 ? '+' : n < 0 ? '−' : ''}${Math.abs(n)}</span></div>`;
    }).join('') : '<div class="empty">아직 내역이 없어요</div>';
  });
}
/* 토큰 사기 — 주문은 서버가 만들고(금액도 서버 표), 결제 창은 따로 둔 쪽(social-pay.html)에서 뜬다 */
async function scBuyPack(key) {
  const res = await scRpc('order_create', { p_pack: key });
  if (!res.ok) { scFail(res); return; }
  const o = res.json || {};
  location.href = `social-pay.html?mode=pay&order=${encodeURIComponent(o.order_id)}`;
}
function scClaimOpen(preset) {
  const p = preset || {};
  scSheet(`
    <h3 class="sheet-title">인증·제보 올리기</h3>
    <p class="sc-lead">운영자 확인 뒤 토큰이 들어오고, 사진은 바로 지워요.</p>
    <div class="field"><span class="field-label">무엇을 올리나요</span>
      ${scChips('sc-ckind', SC_CLAIM_KINDS.map((k) => [k[0], k[1]]), p.kind || 'win_proof')}</div>
    <label class="field"><span class="field-label">공고 이름 · 가게 이름 · 주소</span>
      <input type="text" id="sc-ctitle" maxlength="120" value="${esc(p.title || '')}" /></label>
    <label class="field"><span class="field-label">한마디 (선택)</span>
      <input type="text" id="sc-cnote" maxlength="300" /></label>
    <label class="field"><span class="field-label">사진 (합격 인증·영수증은 꼭)</span>
      <input type="file" id="sc-cfile" accept="image/*" />
      <span class="field-hint">이름·학번 말고 다른 개인정보는 가리고 찍어 주세요.</span></label>
    <input type="hidden" id="sc-cref" value="${esc(p.ref || '')}" />
    <p class="auth-err" id="sc-cerr" hidden></p>
    <button class="btn btn-primary btn-lg" data-sc="claim-send">올리기</button>`);
}
async function scClaimSend() {
  const kind = scPicked('sc-ckind'), title = scVal('sc-ctitle'), note = scVal('sc-cnote');
  const ref = scVal('sc-cref') || title;
  const files = (document.getElementById('sc-cfile') || {}).files;
  if (!title) { scErrShow('sc-cerr', '이름이나 주소를 적어 주세요'); return; }
  let path = null;
  if (files && files[0]) {
    const up = await scUpload('claims', files[0]);
    if (!up.ok) { scErrShow('sc-cerr', up.error); return; }
    path = up.path;
  } else if (kind === 'win_proof' || kind === 'receipt') { scErrShow('sc-cerr', '사진을 함께 올려 주세요'); return; }
  const res = await scRpc('claim_submit', { p_kind: kind, p_ref: ref, p_title: title, p_note: note, p_path: path });
  if (!res.ok) { if (path) scDeleteFile(path); scErrShow('sc-cerr', scErrText(res)); return; }   // 신청이 안 됐으면 올린 사진을 남기지 않는다
  closeSheet();
  toast('올렸어요');
}
function scInviteOpen() {
  scSheet(`
    <h3 class="sheet-title">나를 초대한 친구</h3>
    <p class="sc-lead">초대한 친구가 토큰을 받아요. 학교 확인 뒤 14일 안에 한 번만 돼요.</p>
    <label class="field"><span class="field-label">친구 닉네임</span><input type="text" id="sc-inick" maxlength="10" autocomplete="off" /></label>
    <p class="auth-err" id="sc-ierr" hidden></p>
    <button class="btn btn-primary btn-lg" data-sc="invite-send">적기</button>`);
}
async function scInviteSend() {
  const res = await scRpc('invite_use', { p_nickname: scVal('sc-inick') });
  if (!res.ok) { scErrShow('sc-ierr', scErrText(res)); return; }
  closeSheet();
  toast('적었어요');
}

/* ---------------- 신고 · 차단 ---------------- */
/* 🔴 까닭은 **미리 골라 두지 않는다**(커뮤니티 재설계 S8 · 2026-12-19 R0) — 전에는 첫 까닭 「욕설·비방」이 골라진 채 열려,
   고르지 않고 보내면 그 까닭으로 나갔다. 고르기 전 「신고 보내기」는 aria-disabled(꺼진 꼴 · 눌러도 요청 없음 · 초점은 까닭 칩으로 —
   disabled 와 달리 낭독기가 단추를 찾는다). 「까닭」 묶음은 이름(role=group)을 단다 — 칩으로 옮겨 간 초점이 무엇을 고르는 자리인지 읽힌다 */
function scReportOpen(type, id) {
  const back = scSheetLive(sc.seq) ? sc.reopen : null;   // 글·방 안에서 눌렀으면 보낸 뒤 그리로 돌아간다(F17) — 목록에서 눌렀으면 그냥 닫는다
  scSheet(`
    <h3 class="sheet-title">신고</h3>
    <p class="sc-lead">운영자가 확인해요. 세 명이 신고하면 그 전에 내려가요.</p>
    <div class="field" role="group" aria-labelledby="sc-rreason-l"><span class="field-label" id="sc-rreason-l">까닭</span>${scChips('sc-rreason', SC_REPORT_REASONS.map((r) => [r, r]), '')}</div>
    <label class="field"><span class="field-label">덧붙일 말 (선택)</span><input type="text" id="sc-rdetail" maxlength="200" /></label>
    <button type="button" class="btn btn-primary btn-lg" data-sc="report-send" aria-disabled="true" data-type="${esc(type)}" data-id="${esc(id)}">신고 보내기</button>
    <button class="btn btn-outline sc-wide" data-sc="block" data-type="${esc(type)}" data-id="${esc(id)}">이 사람 글 안 보기(차단)</button>
    ${back ? '<button type="button" class="btn-link sc-blocks-link" data-sc="back">돌아가기</button>' : ''}`);
  sc.back = back;
}
function scBack() {
  const f = sc.back;
  sc.back = null;
  if (typeof f === 'function') f(); else closeSheet();
}
/* 까닭을 안 고른 채 눌렀다 — 요청 없이 첫 까닭 칩으로 초점을 옮긴다 */
function scReportAsk() {
  const first = document.querySelector('#sc-rreason .chip');
  if (first) first.focus();
}
async function scReportSend(type, id) {
  const reason = scPicked('sc-rreason');
  if (!reason) { scReportAsk(); return; }   // 단추가 꺼져 있어도 한 번 더 막는다(서버에 빈 까닭이 가지 않게)
  const res = await scRpc('report_create', { p_type: type, p_id: Number(id), p_reason: reason, p_detail: scVal('sc-rdetail') });
  if (!res.ok) { toast(scErrText(res)); return; }
  toast('신고를 보냈어요');
  scBack();
}
async function scBlock(type, id) {
  const res = await scRpc('block_by_target', { p_type: type, p_id: Number(id) });
  if (!res.ok) { toast(scErrText(res)); return; }
  closeSheet();
  toast('차단했어요');
  sc.rooms = null;
  if (typeof cmReset === 'function') cmReset();
  if (typeof tmReset === 'function') tmReset();
  if (typeof gtReset === 'function') gtReset();
  scRenderTab();
  /* 안쪽 화면(글 …)에서 차단했으면 그 화면도 새로 받는다 — 막은 사람의 글이면 「볼 수 없는 글이에요」, 댓글이면 그 댓글이 빠진다 */
  const pg = typeof currentScreen !== 'undefined' && scPageOn(currentScreen) ? sc.page[currentScreen] : null;
  if (pg && pg.draw) pg.draw({ quiet: true, scroll: appScroller().scrollTop });
}
async function scBlocksOpen(seq) {
  const head = '<h3 class="sheet-title">차단한 사람</h3>';
  const mine = scSheetLive(seq) ? seq : scSheet(head + scSkel(2));
  const res = await scList('my_blocks_v', 'select=id,label,created_at&order=id.desc');
  const rows = res.ok && Array.isArray(res.json) ? res.json : [];
  scSheetFill(mine, `${head}
    <div class="sc-rows" data-seq="${mine}">${!res.ok ? scLoadFail(res, true) : rows.length ? rows.map((b) => `
      <div class="sc-row"><span class="sc-row-main"><b>${esc(b.label)}</b><small>${esc(scWhen(b.created_at))}</small></span>
        <button type="button" class="btn btn-outline" data-sc="unblock" data-id="${b.id}">풀기</button></div>`).join('')
      : '<div class="empty">차단한 사람이 없어요</div>'}</div>`);
}

/* ---------------- 대화 목록 · 대화방 ---------------- */
async function scLoadRooms() {
  const res = await scList('rooms_v', 'select=id,kind,ref_id,title,people,last_body,last_at,last_mine,unread,closed_at&order=last_at.desc.nullslast');
  if (res.ok && Array.isArray(res.json)) { sc.rooms = res.json; sc.roomsErr = null; }
  else if (!sc.rooms) { sc.rooms = []; sc.roomsErr = res; }
  return sc.rooms;
}
function scRoomKind(k) { return k === 'team' ? '팀' : '과팅'; }
function scRenderInbox(pane) {
  const box = pane || $('#sc-pane');
  if (!box) return;
  if (sc.rooms === null) {
    box.innerHTML = scSkel(3);
    scLoadRooms().then(() => { if (sc.tab === 'chat') scRenderInbox(); });
    return;
  }
  /* 안 읽은 말은 **몇 개인지** 적는다(F6) — 전에는 글자가 조금 진해질 뿐이라 어느 방인지 한눈에 안 보였다 */
  box.innerHTML = sc.roomsErr && !sc.rooms.length ? scLoadFail(sc.roomsErr) : sc.rooms.length ? `<div class="sc-rooms">${sc.rooms.map((r) => `
    <button type="button" class="sc-room-row ${r.unread ? 'unread' : ''}" data-sc="room" data-room="${r.id}">
      <span class="sc-room-name"><span class="sc-kind">${scRoomKind(r.kind)}</span>${esc(r.title || '대화방')} <small>${r.people}명</small></span>
      <span class="sc-room-when">${esc(r.last_at ? scWhen(r.last_at) : '')}</span>
      <span class="sc-room-last">${r.last_body ? esc(r.last_body) : '아직 나눈 말이 없어요'}</span>
      ${r.unread > 0 ? `<span class="sc-room-unread sc-tag best"><span class="sr-only">안 읽은 말 </span>${r.unread > 99 ? '99+' : Number(r.unread)}</span>` : ''}
    </button>`).join('')}</div>` : '<div class="empty">팀 지원이 수락되거나 과팅이 성사되면 대화방이 열려요</div>';
  scSetDot(sc.rooms.some((r) => r.unread > 0));
}

async function scOpenRoom(roomId) {
  const id = Number(roomId);
  if (!sc.rooms) await scLoadRooms();
  const info = (sc.rooms || []).find((r) => r.id === id) || { id, title: '대화방', kind: 'team' };
  scSheet(`
    <div class="sc-room" id="sc-room" data-room="${id}">
      <div class="sc-room-head">
        <h3 class="sheet-title">${esc(info.title || '대화방')}</h3>
        <span class="sc-room-actions"><button type="button" class="btn-link" data-sc="room-leave" data-room="${id}">나가기</button></span>
      </div>
      <p class="sc-room-who" id="sc-room-who"></p>
      ${info.kind !== 'team' ? `<details class="sc-safety">
        <summary>만나기 전에 확인할 것</summary>
        <ul>
          <li>첫 만남은 낮·이른 저녁, 사람 많은 곳에서 잡아요.</li>
          <li>약속(누구와·언제·어디서)을 친구 한 명에게 미리 알려요.</li>
          <li>앱은 학교·성인 여부만 확인해요. 나머지는 보증하지 않아요.</li>
        </ul>
      </details>` : ''}
      <div class="sc-msgs" id="sc-msgs" aria-live="polite">${scSkel(2)}</div>
      <form class="sc-room-input" id="sc-room-form" autocomplete="off">
        <input type="text" id="sc-msg-in" maxlength="500" placeholder="메시지" aria-label="메시지 입력" />
        <button type="submit" class="btn btn-primary" id="sc-msg-go" disabled>보내기</button>
      </form>
    </div>`, () => scOpenRoom(id));
  sc.room = { id, title: info.title, lastId: 0, step: 0, idleSince: Date.now(), timer: null, msgs: [], members: {}, warned: false, drawn: false, openMsg: null };
  $('#sc-room-form').addEventListener('submit', (e) => { e.preventDefault(); scSend(); });
  /* 빈 말은 못 보낸다는 것이 단추에 보인다(F10) */
  $('#sc-msg-in').addEventListener('input', scSendState);
  const mem = await scList('room_members_v', `room_id=eq.${id}&select=no,nickname,school,side,me,gone&order=no.asc`);
  if (sc.room && sc.room.id === id && mem.ok && Array.isArray(mem.json)) {
    mem.json.forEach((m) => { sc.room.members[m.no] = m; });
    const who = document.getElementById('sc-room-who');
    if (who) who.textContent = mem.json.filter((m) => !m.gone).map((m) => m.nickname + (m.me ? '(나)' : '')).join(' · ');
  }
  await scRoomPollOnce(true);
  scRoomSchedule();
}
function scRoomAlive() {
  const el = document.getElementById('sc-room');
  const sheet = $('#detail-sheet');
  return !!(sc.room && el && Number(el.dataset.room) === sc.room.id && sheet && sheet.classList.contains('show'));
}
function scRoomStop() {
  if (sc.room && sc.room.timer) clearTimeout(sc.room.timer);
  sc.room = null;
}
function scRoomSchedule() {
  if (!sc.room || !scRoomAlive()) { scRoomStop(); return; }
  if (document.visibilityState === 'hidden') return;   // 숨으면 멈춘다 — 보이면 visibilitychange 가 다시 돌린다
  const r = sc.room;
  if (Date.now() - r.idleSince > SC_ROOM_IDLE_STEP_MS * (r.step + 1)) r.step = Math.min(r.step + 1, SC_ROOM_POLL_MS.length - 1);
  clearTimeout(r.timer);
  r.timer = setTimeout(async () => {
    if (!scRoomAlive()) { scRoomStop(); return; }
    await scRoomPollOnce(false);
    scRoomSchedule();
  }, SC_ROOM_POLL_MS[r.step]);
}
let scPollBusy = false;
async function scRoomPollOnce(first) {
  if (!sc.room || scPollBusy) return;
  scPollBusy = true;
  const r = sc.room;
  try {
    const res = await scList('room_messages_v', `room_id=eq.${r.id}&id=gt.${r.lastId}&order=id.asc&limit=100&select=id,sender_no,body,created_at,mine`);
    if (sc.room !== r) return;
    if (res.ok && Array.isArray(res.json)) {
      if (res.json.length) {
        const have = new Set(r.msgs.map((m) => m.id));
        r.msgs = r.msgs.filter((m) => !m.pending || !res.json.some((n) => n.mine && n.body === m.body));
        r.msgs.push(...res.json.filter((m) => !have.has(m.id)));
        r.lastId = res.json[res.json.length - 1].id;
        r.idleSince = Date.now();
        r.step = 0;
        scRpc('room_read', { p_room: r.id, p_last: r.lastId });
        const row = (sc.rooms || []).find((x) => x.id === r.id);
        if (row) row.unread = 0;
      }
      if (first || res.json.length) scRenderMsgs();
    } else if (first) {
      const box = $('#sc-msgs');
      if (box) box.innerHTML = `<div class="empty">${esc(scErrText(res))}</div>`;
    }
  } finally { scPollBusy = false; }
}
function scSendState() {
  const input = $('#sc-msg-in'), go = $('#sc-msg-go');
  if (input && go) go.disabled = !String(input.value || '').trim();
}
/* 같은 사람이 이어서 한 말은 한 묶음이다(F34) — 이름은 묶음 맨 위에 한 번, 시각·신고는 맨 아래에 한 번.
   전에는 말풍선마다 이름·시각·「신고」가 다 붙어 대화보다 딱지가 더 많았다. 묶음 가운데의 말은 **누르면** 제 시각·신고가 펴진다.
   맨 아래로 내리는 것은 처음 그릴 때 · 내가 보냈을 때 · 이미 맨 아래 가까이 있을 때만(F7 — 위쪽을 읽는 중에 새 말이 와도 끌려 내려가지 않는다). */
function scRenderMsgs(toEnd) {
  const box = $('#sc-msgs');
  if (!box || !sc.room) return;
  const r = sc.room;
  const stick = toEnd || !r.drawn || box.scrollHeight - box.scrollTop - box.clientHeight < 80;
  const same = (a, b) => !!a && !!b && !!a.mine === !!b.mine && (!!a.mine || a.sender_no === b.sender_no);
  box.innerHTML = r.msgs.length ? r.msgs.map((m, i) => {
    const head = !same(r.msgs[i - 1], m), tail = !same(m, r.msgs[i + 1]);
    const who = m.mine || !head ? '' : ((r.members[m.sender_no] || {}).nickname || '');
    const canReport = !m.mine && !m.pending && typeof m.id === 'number';
    return `<div class="sc-msg ${m.mine ? 'me' : ''}${m.pending ? ' pending' : ''}${head ? ' head' : ''}${tail ? ' tail' : ''}${r.openMsg === m.id ? ' open' : ''}"${canReport ? ` data-sc="msg" data-id="${m.id}"` : ''}>
      ${who ? `<span class="sc-msg-who">${esc(who)}</span>` : ''}
      <span class="sc-msg-body">${esc(m.body)}</span>
      <span class="sc-msg-foot"><span class="sc-msg-when">${esc(m.pending ? '보내는 중' : scClock(m.created_at))}</span>${canReport
        ? `<button type="button" class="btn-link" data-sc="report" data-type="message" data-id="${m.id}">신고</button>` : ''}</span>
    </div>`;
  }).join('') : '';
  r.drawn = true;
  if (stick) box.scrollTop = box.scrollHeight;
}
async function scSend() {
  if (!sc.room) return;
  const input = $('#sc-msg-in');
  const body = String((input && input.value) || '').trim();
  if (!body) return;
  if (SC_CONTACT_RE.test(body) && !sc.room.warned) {
    sc.room.warned = true;
    toast('연락처는 신중히 나눠요 · 한 번 더 누르면 보내요');
    return;
  }
  const r = sc.room;
  const temp = { id: 'tmp-' + Date.now(), mine: true, body, created_at: new Date().toISOString(), pending: true };
  r.msgs.push(temp);
  scRenderMsgs(true);
  input.value = '';
  scSendState();
  const res = await scRpc('room_send', { p_room: r.id, p_body: body });
  if (sc.room !== r) return;
  if (!res.ok) {
    r.msgs = r.msgs.filter((m) => m !== temp);
    input.value = body;
    scSendState();
    toast(scErrText(res));
  } else {
    /* 🔴 서버가 준 번호를 임시 말에 붙인다 — 안 붙이면 다음 확인 때 같은 말이 진짜 번호로 한 번 더 들어와 두 번 보였다(2026-11-30 독립 리뷰 12번).
       lastId 는 여기서 올리지 않는다(같은 순간 상대가 보낸 더 작은 번호의 말을 건너뛴다 — 2026-09-21 리뷰) · 다시 받아 온 내 말은 번호로 걸러진다 */
    temp.pending = false;
    if (typeof res.json === 'number') temp.id = res.json;
    r.idleSince = Date.now();
    r.step = 0;
    scRoomSchedule();
  }
  scRenderMsgs();
}
async function scLeave(roomId) {
  const res = await scRpc('room_leave', { p_room: Number(roomId) });
  if (!res.ok) { toast(scErrText(res)); return; }
  scRoomStop();
  closeSheet();
  toast('대화방을 나갔어요');
  sc.rooms = null;
  if (sc.tab === 'chat') scRenderInbox();
}

/* 새 소식 점 — 화면을 한 번 연 뒤, 앱이 보이는 동안 30초마다. 🔴 부팅 때는 요청 0건. */
function scInboxStart() {
  if (sc.inboxTimer || !sc.armed) return;
  const tick = async () => {
    sc.inboxTimer = null;
    if (!scOn()) return;
    if (document.visibilityState !== 'hidden') {
      await scLoadRooms();
      scSetDot((sc.rooms || []).some((r) => r.unread > 0));
      if (sc.tab === 'chat' && !sc.room && typeof currentScreen !== 'undefined' && currentScreen === 'community') scRenderInbox();
    }
    sc.inboxTimer = setTimeout(tick, SC_INBOX_POLL_MS);
  };
  sc.inboxTimer = setTimeout(tick, SC_INBOX_POLL_MS);
}

/* ---------------- 공고와 잇는 곳 ---------------- */
/* 공고 시트 맨 아래에 커뮤니티 줄을 끼운다 — 팀원 모집 글(활동 공고) · 이야기.
   켜져 있고 로그인했을 때만 · 꺼져 있으면 아무것도 안 그리고 요청도 없다(app-activities.js · app-sheet.js 가 부른다). */
function socialSheetAttach(ref) {
  if (!scOn() || !ref || !ref.id) return;
  const body = document.querySelector('#detail-sheet .sheet-body');
  if (!body || body.querySelector('.sc-attach')) return;
  const wrap = document.createElement('div');
  wrap.className = 'sc-attach';
  wrap.dataset.refKind = ref.kind;
  wrap.dataset.refId = ref.id;
  wrap.dataset.refTitle = ref.title || '';
  if (ref.url) wrap.dataset.refUrl = ref.url;   // 활동 시트를 다시 여는 주소(번호가 있는 글은 번호와 주소가 다르다) — 안쪽 화면에서 돌아올 때(scSheetReopen)
  body.appendChild(wrap);
  if (ref.kind === 'activity' && typeof tmAttach === 'function') tmAttach(wrap, ref);
  if (typeof cmAttach === 'function') cmAttach(wrap, ref);
}
/* 「신청 준비」 앞의 문 — 토큰을 쓰게 켜 두었으면(social-config.js chargeApply) 값을 낸 뒤에 시작한다.
   같은 공고는 한 번만 낸다. 값이 0 이거나 꺼져 있으면 그냥 지나간다. */
async function socialApplyGate(sch, proceed) {
  if (typeof socialConfigured !== 'function' || !socialConfigured() || !SOCIAL_CONFIG.chargeApply || !sch || !sch.id) { proceed(); return; }
  if (!signedIn()) {
    toast('로그인이 필요해요', { label: '로그인', run: () => openAuthSheet('in') });
    return;
  }
  if (!sc.wallet) await scLoadWallet();
  const price = scPrice('apply.prep');
  if (!price) { proceed(); return; }
  const ref = String(sch.id).slice(0, 120);
  const done = await scList('unlocks', `key=eq.apply.prep&ref=eq.${encodeURIComponent(ref)}&select=ref&limit=1`);
  if (done.ok && Array.isArray(done.json) && done.json.length) { proceed(); return; }
  scSheet(`
    <h3 class="sheet-title">신청 준비 시작</h3>
    <p class="sc-lead">토큰 ${price}개를 써요(지금 ${scTokens()}개). 같은 공고는 다시 쓰지 않아요.</p>
    <p class="auth-err" id="sc-aerr" hidden></p>
    ${/* 모자라면 막다른 길이 아니라 받는 곳으로(F21) */ ''}
    ${scTokens() < price ? '<button class="btn btn-primary btn-lg" data-sc="go-tab" data-v="wallet">토큰 받는 방법 보기</button>'
      : `<button class="btn btn-primary btn-lg" id="sc-apply-go">토큰 ${price}개 쓰고 시작</button>`}`);
  const go = document.getElementById('sc-apply-go');
  if (go) go.addEventListener('click', () => scRun(go, async () => {
    const res = await scRpc('token_unlock', { p_key: 'apply.prep', p_ref: ref });
    if (!res.ok) { scErrShow('sc-aerr', scErrText(res)); return; }
    scLoadWallet();
    proceed();
  }, '여는 중…'));
}
/* 탈퇴 — 커뮤니티에 남긴 것을 먼저 지운다(supabase-client.js authDeleteData 가 부른다). 꺼져 있으면 요청 없음. */
async function socialForget() {
  if (!scOn()) return;
  try {
    const res = await scRpc('social_forget_me');
    /* 행이 지워진 뒤에 사진을 지운다(그 전에는 서버가 쓰이는 사진을 못 지우게 막는다). 이용 정지 중이면 서버가 거절한다 — 그때는 사진도 남는다 */
    if (res.ok) await scDeleteMyFiles();
  } catch (e) { /* 표가 아직 없을 수 있다 */ }
}

/* ---------------- 배선 — 앱 전체에 한 번 ---------------- */
function scClick(b) {
  const k = b.dataset.sc;
  if (k === 'login') openAuthSheet('in');
  else if (k === 'verify') scVerifyOpen();
  else if (k === 'edit-me') scProfileOpen();
  else if (k === 'tab') {
    sc.tab = b.dataset.v;
    if (sc.tab === 'chat') sc.rooms = null;      // 대화 목록은 열 때마다 새로 받는다
    document.querySelectorAll('.sc-tabs .sc-tab').forEach((c) => { c.classList.toggle('active', c === b); c.setAttribute('aria-selected', String(c === b)); });
    const pane = $('#sc-pane');
    if (pane) pane.setAttribute('aria-labelledby', 'sc-tab-' + sc.tab);
    scRenderTab();
  }
  else if (k === 'purse') scGoTab('wallet');
  else if (k === 'pick') {
    const g = document.getElementById(b.dataset.group);
    if (g) g.querySelectorAll('.chip').forEach((c) => { c.classList.toggle('active', c === b); c.setAttribute('aria-pressed', String(c === b)); });
    if (b.dataset.group === 'sc-vmode') { sc.verify.mode = b.dataset.v; sc.verify.err = ''; scVerifyOpen(); }
    if (b.dataset.group === 'sc-rreason') { const send = (b.closest('.sc-sheet') || document).querySelector('[data-sc="report-send"]'); if (send) send.removeAttribute('aria-disabled'); }   // 까닭을 고르면 켜진다
  }
  else if (k === 'multi') b.setAttribute('aria-pressed', String(b.classList.toggle('active')));
  else if (k === 'mail-send') scRun(b, scMailSend, '보내는 중…');
  else if (k === 'mail-check') scRun(b, scMailCheck, '확인하는 중…');
  else if (k === 'mail-reset') { sc.verify = { mode: 'mail', sent: '', err: '' }; scVerifyOpen(); }
  else if (k === 'doc-send') scRun(b, scDocSend, '올리는 중…');
  else if (k === 'profile-save') scRun(b, scProfileSave, '저장하는 중…');
  else if (k === 'adult') scAdultOpen();
  else if (k === 'idv-go') { location.href = scIdvUrl(); }
  else if (k === 'buy-pack') { if (sc.me && !sc.me.adult) scAdultOpen(); else scRun(b, () => scBuyPack(b.dataset.key)); }
  else if (k === 'claim-open') { if (!scVerified()) scVerifyOpen(); else scClaimOpen(); }
  else if (k === 'claim-send') scRun(b, scClaimSend, '올리는 중…');
  else if (k === 'invite-open') { if (!scVerified()) scVerifyOpen(); else scInviteOpen(); }
  else if (k === 'invite-send') scRun(b, scInviteSend, '적는 중…');
  else if (k === 'report') scReportOpen(b.dataset.type, b.dataset.id);
  else if (k === 'report-send') { if (b.getAttribute('aria-disabled') === 'true' || !scPicked('sc-rreason')) scReportAsk(); else scRun(b, () => scReportSend(b.dataset.type, b.dataset.id), '보내는 중…'); }
  else if (k === 'block') { if (scArm(b, '한 번 더 누르면 차단해요')) scRun(b, () => scBlock(b.dataset.type, b.dataset.id)); }
  else if (k === 'back') scBack();
  else if (k === 'blocks-open') scBlocksOpen();
  else if (k === 'unblock') { const seq = Number((b.closest('.sc-rows') || { dataset: {} }).dataset.seq); scRun(b, () => scRpc('block_remove', { p_id: Number(b.dataset.id) }).then(() => scBlocksOpen(seq))); }
  else if (k === 'room') scOpenRoom(b.dataset.room);
  else if (k === 'room-leave') { if (scArm(b, '한 번 더 누르면 나가요')) scRun(b, () => scLeave(b.dataset.room)); }
  else if (k === 'msg') { if (sc.room) { const id = Number(b.dataset.id); sc.room.openMsg = sc.room.openMsg === id ? null : id; b.classList.toggle('open', sc.room.openMsg === id); document.querySelectorAll('#sc-msgs .sc-msg.open').forEach((x) => { if (x !== b) x.classList.remove('open'); }); } }
  else if (k === 'nav-back') scNavBack();   // 안쪽 화면의 ‹ · 「목록으로」
  else if (k === 'retry' && b.closest('[data-sc-page]')) {
    /* 안쪽 화면(글 …)을 못 받아 왔다 — 그 화면만 다시 받는다 */
    const pg = sc.page[currentScreen];
    if (pg && pg.draw) pg.draw({});
  }
  else if (k === 'retry') {
    /* 못 받아 온 탭을 처음부터 다시 받는다 */
    sc.rooms = null; sc.roomsErr = null;
    if (typeof cmReset === 'function') cmReset();
    if (typeof tmReset === 'function') tmReset();
    if (typeof gtReset === 'function') gtReset();
    scRenderTab();
  }
  else if (k === 'go-tab') scGoTab(b.dataset.v);
}
if (typeof document !== 'undefined' && typeof window !== 'undefined' && !window.__socialBound) {
  window.__socialBound = true;
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-sc]');
    if (b) scClick(b);
  });
  /* 쓰다 만 글 — 치는 대로 적어 둔다(data-keep 이 달린 칸만 · scDraft 가 다시 읽는다) */
  document.addEventListener('input', (e) => {
    const el = e.target;
    if (!el || !el.dataset || !el.dataset.keep) return;
    if (!sc.drafts) sc.drafts = {};
    sc.drafts[el.dataset.keep] = String(el.value || '');
  });
  /* 숨으면 폴링이 멈추고, 돌아오면 바로 한 번 본다 */
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible') return;
    if (sc.room && scRoomAlive()) scRoomPollOnce(false).then(() => scRoomSchedule());
  });
  /* 결제·본인확인 창에서 돌아왔으면 **하던 탭으로** 열고 지갑·내 상태를 새로 받는다(주소 끝의 #community/<탭> — scBackTab) */
  const scBackTo = scBackTab(location.hash);
  if (scBackTo && typeof socialConfigured === 'function' && socialConfigured()) {
    history.replaceState(null, '', location.pathname + location.search);
    sc.tab = scBackTo;
    window.addEventListener('load', () => setTimeout(() => {
      if (typeof showScreen === 'function' && typeof currentScreen !== 'undefined' && currentScreen !== 'onboarding') showScreen('community');
    }, 0));
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', scEnsureNav);
  else scEnsureNav();
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { SC_ROOM_POLL_MS, SC_INBOX_POLL_MS, SC_NICK_RE, SC_CONTACT_RE, SC_ERR, SC_TABS, scErrText, scBackTab };
}
