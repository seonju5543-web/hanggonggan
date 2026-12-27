/* 커뮤니티 눌러 보는 시안 — 본보기 서버 (2026-11-30 · 개발자 「직접 앱 안에서 눌러볼 수 있는 시안으로」)
   ─────────────────────────────────────────────────────────────────────
   앱 코드는 한 줄도 바꾸지 않는다. 이 파일이 **앱보다 먼저** 실려서, 앱이 서버(Supabase·커뮤니티 서버)로 보내는
   요청을 브라우저 안에서 가로채 본보기 자료로 답한다. 그래서 글쓰기·지원·대화·티켓 사기가 실제처럼 이어진다.

   · 진짜 서버가 아니다 — 규칙(누가 무엇을 할 수 있나)은 supabase/migrations/0009~0013 이 정본이고,
     여기는 화면을 눌러 보기 위한 흉내다. 서버 규칙의 검사는 verify/verify-social-sql.mjs 가 한다.
   · 글·닉네임·숫자는 전부 지어낸 것이다. 토큰·티켓 값은 서버 표의 가정값 그대로.
   · 새로 고치면 처음 상태로 돌아간다(기억은 이 화면 안에만 있다).
   · 이 파일은 실제 앱에는 실리지 않는다(tools/social-demo.js 가 시안 사본에만 넣는다).
   ───────────────────────────────────────────────────────────────────── */
(function () {
  'use strict';
  var ORIGIN = 'https://demo.invalid';
  var UID = '11111111-2222-4333-8444-555555555555';
  var b64 = function (o) { return btoa(JSON.stringify(o)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
  var TOKEN = b64({ alg: 'HS256' }) + '.' + b64({ sub: UID, email: 'sample@test.kr', role: 'authenticated', exp: Math.floor(Date.now() / 1000) + 86400 * 30 }) + '.sig';
  var ME = { nickname: '가람', school: '한국외국어대학교', dept: '영어통번역학과' };

  /* 앱이 바로 홈으로 들어가도록 본보기 학생을 넣어 둔다(온보딩·로그인을 건너뛴다) */
  try {
    if (!localStorage.getItem('handaejang.v1')) {
      localStorage.setItem('handaejang.v1', JSON.stringify({
        profile: { name: '본보기', school: ME.school, track: 'humanities', major: ME.dept, year: 3, status: 'enrolled', gpa: 3.6, bracket: 5,
          campus: '서울캠퍼스', region: 'seoul', nationality: 'korean', credits: 15, birthYear: 2003, flags: [], common: {}, interestKinds: ['대외활동', '공모전'] },
        applications: [], consent: { sensitive: false }, updatedAt: '2026-11-01T00:00:00.000Z',
      }));
    }
    localStorage.setItem('handaejang.auth', JSON.stringify({ accessToken: TOKEN, refreshToken: 'r-demo', expiresAt: Date.now() + 86400000 * 30, userId: UID, email: 'sample@test.kr' }));
  } catch (e) { /* 저장소를 못 쓰는 창이면 앱이 첫 화면부터 보여 준다 */ }

  try { if (navigator.serviceWorker) navigator.serviceWorker.register = function () { return Promise.reject(new Error('demo: no service worker')); }; } catch (e) { /* 없으면 앱이 스스로 건너뛴다 */ }

  var ago = function (min) { return new Date(Date.now() - min * 60000).toISOString(); };
  var later = function (h) { return new Date(Date.now() + h * 3600000).toISOString(); };
  var S;                       // 지금 상태
  var actIds = [], actTitle = '';   // 공고에 붙일 본보기 — 앱이 실제 활동 공고를 읽은 뒤 demo-ui.js 가 알려 준다

  function fresh(mode) {
    var verified = mode !== 'unverified';
    var adult = verified && mode !== 'minor';
    var s = {
      seq: 500,
      member: verified ? Object.assign({ via: 'mail', verified_at: ago(9000), verify_until: '2027-03-31', expired: false, adult: adult, suspended: false }, ME) : null,
      doc: null,
      wallet: { paid: 0, free: verified ? 37 : 5, freeUsed: { team_apply: 1, team_scout: 0, gating_open: 0, gating_join: 1 }, badges: 1 },   // 이번 주 무료를 일부 써 둔 상태(토큰 길도 눌러 볼 수 있게)
      holds: [],
      ledger: verified ? [
        { id: 4, d_paid: 0, d_free: -2, reason: 'spend:profile.peek', created_at: ago(40) },
        { id: 3, d_paid: 0, d_free: 10, reason: 'earn:post.best', created_at: ago(600) },
        { id: 2, d_paid: 0, d_free: -1, reason: 'spend:apply.prep', created_at: ago(3000) },
        { id: 1, d_paid: 0, d_free: 30, reason: 'earn:verify.done', created_at: ago(9000) },
      ] : [{ id: 1, d_paid: 0, d_free: 5, reason: 'earn:welcome', created_at: ago(5) }],
      unlocks: [], blocks: [], liked: {}, saved: { 14: true }, peeked: { 71: true },
      gating: adult ? { gender: '남', class_year: 22, intro: '영화 보고 러닝하는 걸 좋아해요.', tags: ['영화', '러닝'], photo_path: null, photo_status: 'none' } : null,
      boards: [
        { id: 1, slug: 'free', name: '자유게시판', description: '우리 학교 학생끼리', partition: true },
        { id: 2, slug: 'qna', name: '질문게시판', description: '답을 채택하면 답한 사람이 토큰을 받아요', partition: true, qna: true },
        { id: 3, slug: 'freshman', name: '새내기', partition: true },
        { id: 4, slug: 'all', name: '전체 학교', description: '학교를 가리지 않고' },
        { id: 5, slug: 'notice-talk', name: '공고 이야기', qna: true, ref_board: true },
        { id: 6, slug: 'review', name: '합격 후기', description: '읽으려면 토큰을 써요 · 쓴 사람이 나눠 받아요', review: true, ref_board: true },
      ].map(function (b, i) {
        return Object.assign({ description: null, kind: 'official', partition: false, qna: false, review: false, ref_board: false, anon_ok: true, status: 'open', reject_reason: null, school_only: false, mine: false, sort: i }, b);
      }),
      posts: [], comments: [], teams: [], cards: [], offers: [], gposts: [], seats: [], requests: [], rooms: [], members: {}, messages: {},
    };
    var P = function (o) {
      return Object.assign({ board_id: 1, review: false, school: ME.school, anon: true, nickname: '익명', locked: false, ref_kind: null, ref_id: null, ref_title: null,
        bounty: 0, accepted_id: null, status: 'open', like_count: 0, best: false, mine: false, body: '' }, o, { bumped_at: o.created_at });
    };
    s.posts = [
      P({ id: 11, title: '시험 기간 중앙도서관 몇 시까지 여나요', body: '이번 주부터 연장한다고 들었는데 정확한 시간을 아시는 분 계신가요?\n4열람실 자리는 몇 시쯤 가야 있을까요.', like_count: 14, best: true, created_at: ago(35) }),
      P({ id: 12, title: '교양 「언어와 사회」 들어 보신 분', body: '다음 학기에 넣을까 하는데 과제 양이 궁금해요. 조별 과제가 있는지도요.', like_count: 6, created_at: ago(120) }),
      P({ id: 13, board_id: 2, title: '국가장학금 2차 신청 놓치면 어떻게 되나요', body: '1차를 놓쳤는데 2차로 내도 같은 금액인지 궁금합니다.', bounty: 5, like_count: 4, created_at: ago(200) }),
      P({ id: 14, anon: false, nickname: '나래', title: '이문동 혼밥하기 좋은 곳 정리', body: '정문 쪽 세 곳, 후문 쪽 두 곳 다녀와서 적어 봅니다.\n\n정문: 국수집, 덮밥집, 분식집\n후문: 백반집, 카레집', like_count: 21, best: true, created_at: ago(600) }),
      P({ id: 15, board_id: 3, title: '새내기인데 수강신청 팁 있을까요', body: '시간표 짤 때 꼭 피해야 하는 게 있는지 궁금해요.', like_count: 2, created_at: ago(900) }),
      P({ id: 16, board_id: 4, school: '경희대학교', anon: false, nickname: '다온', title: '다른 학교도 교외 장학금 중복 수혜 되나요', body: '저희 학교는 등록금 범위 안에서만 된다고 하는데, 다른 학교는 어떤지 궁금해요.', like_count: 9, created_at: ago(1300) }),
      P({ id: 17, board_id: 5, title: '서류 합격하신 분 면접 어땠나요', body: '다음 주 면접인데 분위기가 궁금해요.', ref_kind: 'scholarship', ref_id: 'sample', ref_title: '본보기 재단 장학생 선발', like_count: 3, created_at: ago(1500) }),
      P({ id: 18, board_id: 6, review: true, locked: true, anon: false, nickname: '하늘', title: '본보기 재단 장학생 최종 합격 후기', body: '서류는 자기소개서보다 학업 계획서를 …', full: '서류는 자기소개서보다 학업 계획서를 더 꼼꼼히 봤다고 느꼈어요.\n\n면접은 15분, 세 분이 들어오셨고 지원 동기와 졸업 뒤 계획을 물으셨습니다. 성적표보다 "왜 이 재단인가"를 구체적으로 준비하세요.', ref_kind: 'scholarship', ref_id: 'sample', ref_title: '본보기 재단 장학생 선발', like_count: 12, created_at: ago(4000) }),
    ];
    var C = function (o) { return Object.assign({ parent_id: null, by_author: false, status: 'open', mine: false, accepted: false }, o); };
    s.comments = [
      C({ id: 21, post_id: 11, body: '평일은 새벽 2시까지, 주말은 밤 11시까지로 공지 올라왔어요.', name: '익명1', created_at: ago(30) }),
      C({ id: 22, post_id: 11, parent_id: 21, body: '감사합니다!', name: '글쓴이', by_author: true, created_at: ago(28) }),
      C({ id: 23, post_id: 11, body: '4열람실은 아침 9시 전에 가야 창가 자리가 있어요.', name: '익명2', created_at: ago(12) }),
      C({ id: 24, post_id: 13, body: '2차는 재학생의 경우 구제 신청서를 내야 받을 수 있어요. 재학 중 한 번만 됩니다.', name: '익명1', created_at: ago(150) }),
      C({ id: 25, post_id: 14, body: '덮밥집 저도 좋아해요.', name: '서윤', created_at: ago(500) }),
      C({ id: 26, post_id: 12, body: '조별 과제 한 번 있고 나머지는 짧은 글쓰기예요.', name: '익명1', created_at: ago(100) }),
    ];
    var T = function (o) { return Object.assign({ school: ME.school, same_school: false, price: 2, status: 'open', expires_at: later(240), mine: false, my_offer: null, room_id: null, joined: 0, activity_id: null, activity_title: null }, o); };
    s.teams = [
      T({ id: 31, nickname: '나래', act: 0, title: '영상 편집 가능한 분 한 분 구해요', body: '기획 둘, 디자인 하나 있어요. 주 1회 신촌에서 모여요.', roles: ['영상', '디자인'], need: 1, price: 3, created_at: ago(50) }),
      T({ id: 32, nickname: '다온', school: '경희대학교', act: 0, title: '마케팅 공모전 같이 나가실 분', body: '수상 경험 한 번 있어요. 자료 조사 맡아 주실 분을 찾습니다.', roles: ['기획', '자료조사'], need: 2, joined: 1, price: 5, created_at: ago(300) }),
      T({ id: 33, nickname: '하늘', act: 1, title: '서포터즈 같이 지원해요', body: '카드뉴스 만들 줄 아시는 분이면 좋아요.', roles: ['디자인', '글쓰기'], need: 2, price: 0, created_at: ago(700) }),
      T({ id: 34, nickname: '서윤', title: '교내 창업 동아리 팀원', body: '앱 하나 만들어 보려고 해요. 개발 처음이어도 괜찮아요.', roles: ['개발', '디자인'], need: 3, same_school: true, created_at: ago(900) }),
    ];
    s.cards = [
      { id: 41, nickname: '지우', school: '고려대학교', dept: '미디어학부', roles: ['영상', '발표'], skills: '프리미어 · 애프터이펙트', intro: '영상 공모전 두 번 나가 봤어요.', open: true, price: 5, mine: false, wins: 1, win_titles: ['본보기 영상 공모전 우수상'], updated_at: ago(200) },
      { id: 42, nickname: '유나', school: '한국외국어대학교', dept: '경영학부', roles: ['기획', '마케팅'], skills: '설문 설계 · 발표 자료', intro: '기획서 쓰는 걸 좋아합니다.', open: true, price: 0, mine: false, wins: 0, win_titles: [], updated_at: ago(1400) },
    ];
    s.offers = [];
    var G = function (o) { return Object.assign({ open_mates: false, price: 5, status: 'open', expires_at: later(60), mine: false, room_id: null }, o); };
    s.gposts = [
      G({ id: 61, nickname: '다온', school: '서울대학교', dept: '경제학부', gender: '여', mode: 'hakting', size: 3, when_pref: 'weekend_eve', area: '홍대', body: '3:3 학팅 해요. 보드게임 좋아하시는 분들이면 좋겠어요.', price: 3, created_at: ago(40) }),
      G({ id: 62, nickname: '서윤', school: '한국외국어대학교', dept: '경영학부', gender: '여', mode: 'gwating', size: 4, when_pref: 'weekday_eve', area: '회기', body: '4:4 과팅 주선합니다.', price: 10, created_at: ago(180) }),
      G({ id: 63, nickname: '지우', school: '고려대학교', dept: '미디어학부', gender: '여', mode: 'hakting', size: 2, when_pref: 'weekend_day', area: '성수', body: '2:2 가볍게 카페에서 만나요.', price: 0, created_at: ago(700) }),
      G({ id: 60, nickname: '민재', school: '한국외국어대학교', dept: '영어통번역학과', gender: '남', mode: 'gwating', size: 3, when_pref: 'any', area: '이문동', open_mates: true, body: '우리 과 3:3 과팅 열어요. 같은 과 두 자리 비었어요.', created_at: ago(1000) }),
    ];
    var seat = function (id, post, side, nick, school, dept, year, extra) {
      return Object.assign({ id: id, post_id: post, side: side, status: 'joined', nickname: nick, school: school, dept: dept, class_year: year, mine: false,
        intro: '', tags: [], photo_path: null, has_photo: false, photo_id: id }, extra || {});
    };
    s.seats = [
      seat(71, 61, 'host', '다온', '서울대학교', '경제학부', 23, { intro: '보드게임이랑 전시 보러 다니는 걸 좋아해요.', tags: ['보드게임', '전시', '러닝'], photo_path: 'gating/sample/1.jpg', has_photo: true }),
      seat(72, 61, 'host', '유나', '서울대학교', '경제학부', 23, { intro: '맛집 찾아다녀요.', tags: ['맛집', '여행'], photo_path: 'gating/sample/2.jpg', has_photo: true }),
      seat(73, 61, 'host', '소이', '서울대학교', '통계학과', 24, { intro: '말이 많은 편이에요.', tags: ['영화'] }),
      seat(74, 62, 'host', '서윤', '한국외국어대학교', '경영학부', 22, { intro: '운동 좋아해요.', tags: ['클라이밍'], photo_path: 'gating/sample/3.jpg', has_photo: true }),
      seat(75, 62, 'host', '채원', '한국외국어대학교', '경영학부', 22, { intro: '', tags: ['카페'] }),
      seat(76, 62, 'host', '예린', '한국외국어대학교', '경영학부', 23, {}),
      seat(77, 62, 'host', '수아', '한국외국어대학교', '경영학부', 23, {}),
      seat(78, 62, 'guest', '도윤', '성균관대학교', '경영학과', 21, { intro: '농구 동아리예요.', tags: ['농구'] }),
      seat(79, 62, 'guest', '시우', '성균관대학교', '경영학과', 22, {}),
      seat(80, 63, 'host', '지우', '고려대학교', '미디어학부', 23, { intro: '사진 찍는 걸 좋아해요.', tags: ['사진'], photo_path: 'gating/sample/4.jpg', has_photo: true }),
      seat(81, 63, 'host', '하린', '고려대학교', '미디어학부', 23, {}),
      seat(82, 60, 'host', '민재', '한국외국어대학교', '영어통번역학과', 21, { intro: '과 대표입니다.', tags: ['축구'] }),
    ];
    s.rooms = verified ? [
      { id: 91, kind: 'team', ref_id: 34, title: '교내 창업 동아리 팀원', closed_at: null, lastRead: 102 },
    ] : [];
    s.members[91] = [{ no: 1, nickname: '서윤', school: ME.school, side: null, me: false, gone: false }, { no: 2, nickname: ME.nickname, school: ME.school, side: null, me: true, gone: false }];
    s.messages[91] = [
      { id: 101, sender_no: 1, body: '안녕하세요, 지원해 주셔서 감사해요.', created_at: ago(70), mine: false },
      { id: 102, sender_no: 2, body: '안녕하세요! 디자인은 동아리에서 2년 했어요.', created_at: ago(60), mine: true },
      { id: 103, sender_no: 1, body: '좋아요. 이번 주 목요일 저녁에 한번 모일 수 있을까요?', created_at: ago(20), mine: false },
    ];
    if (verified) { var t = s.teams[3]; t.room_id = 91; t.joined = 1; t.my_offer = 'accepted'; }
    return s;
  }

  var id = function () { S.seq += 1; return S.seq; };
  var fail = function (code) { var e = new Error(code); e.demo = code; return e; };
  var need = function (cond, code) { if (!cond) throw fail(code); };
  var member = function () { need(S.member && S.member.nickname, 'not_member'); return S.member; };
  var tokens = function () { return S.wallet.paid + S.wallet.free; };
  var PRICES = { 'price.max': 20, 'apply.prep': 1, 'essay.draft': 6, 'review.read': 3, 'profile.peek': 2, 'match.extra': 5, 'post.bump': 3, 'nick.change': 10 };
  var KINDS = [{ kind: 'gating_join', label: '과팅 참가 신청', weekly_free: 1, default_price: 5 }, { kind: 'gating_open', label: '과팅 글 열기', weekly_free: 1, default_price: 5 },
    { kind: 'team_apply', label: '팀 지원', weekly_free: 2, default_price: 2 }, { kind: 'team_scout', label: '팀 영입 제안', weekly_free: 1, default_price: 3 }];
  var kindOf = function (k) { return KINDS.filter(function (x) { return x.kind === k; })[0]; };
  var EARN = [{ key: 'verify.done', tokens: 30, label: '학교 확인 완료' }, { key: 'win.proof', tokens: 20, label: '합격 인증' }, { key: 'review.write', tokens: 15, label: '합격 후기 쓰기' },
    { key: 'post.best', tokens: 10, label: '베스트 글' }, { key: 'invite', tokens: 10, label: '친구 초대' }, { key: 'link.tip', tokens: 10, label: '장학 정보 제보' },
    { key: 'map.review_visit', tokens: 5, label: '가게 리뷰(영수증 확인)' }, { key: 'answer.accepted', tokens: 3, label: '답변 채택' }].map(function (e) { return Object.assign({ per_day: 0 }, e); });
  function ledger(delta, reason) { S.ledger.unshift({ id: id(), d_paid: 0, d_free: delta, reason: reason, created_at: new Date().toISOString() }); }
  function spend(n, reason) {
    need(tokens() >= n, 'no_tokens');
    var fromFree = Math.min(S.wallet.free, n);
    S.wallet.free -= fromFree; S.wallet.paid -= n - fromFree;
    ledger(-n, reason);
  }
  function earn(n, key) { S.wallet.free += n; ledger(n, 'earn:' + key); }
  /* 값 맡기기 · 정산 — 서버(0010 ticket_hold · ticket_settle)와 같은 차례: 값 0 이면 맡길 것 없음 → 이번 주 무료 → 토큰 */
  function priceOk(v) { var n = Number(v); need(Number.isInteger(n) && n >= 0 && n <= PRICES['price.max'], 'bad_price'); return n; }
  function hold(kind, price) {
    var p = Number(price) || 0; if (!p) return null;
    var h = { id: id(), kind: kind, price: p, tokens: 0, free: false, status: 'held' };
    if ((S.wallet.freeUsed[kind] || 0) < kindOf(kind).weekly_free) { S.wallet.freeUsed[kind] = (S.wallet.freeUsed[kind] || 0) + 1; h.free = true; }
    else { need(tokens() >= p, 'no_tokens'); var f = Math.min(S.wallet.free, p); S.wallet.free -= f; S.wallet.paid -= p - f; h.tokens = p; h.dFree = f; h.dPaid = p - f; ledger(-p, 'hold:' + kind); }
    S.holds.push(h); return h.id;
  }
  function settle(holdId, back) {
    var h = byId(S.holds, holdId); if (!h || h.status !== 'held') return;
    h.status = back ? 'returned' : 'consumed';
    if (!back) return;
    if (h.free) S.wallet.freeUsed[h.kind] = Math.max(0, (S.wallet.freeUsed[h.kind] || 0) - 1);
    else { S.wallet.free += h.dFree; S.wallet.paid += h.dPaid; ledger(h.tokens, 'release:' + h.kind); }
  }
  var CONTACT = /(01[016789][-.\s]?\d{3,4}[-.\s]?\d{4})|open\.kakao|https?:\/\/|카톡\s*아이디|kakao\s*id/i;
  var clean = function (text, min) { var v = String(text || '').trim(); need(v.length >= (min || 1), 'too_short'); need(!CONTACT.test(v), 'no_contact'); return v; };
  var byId = function (list, v) { return list.filter(function (x) { return x.id === Number(v); })[0]; };

  function openRoom(kind, refId, title, others) {
    var rid = id();
    S.rooms.push({ id: rid, kind: kind, ref_id: refId, title: title, closed_at: null, lastRead: 0 });
    S.members[rid] = others.map(function (o, i) { return { no: i + 1, nickname: o.nickname, school: o.school, side: o.side || null, me: false, gone: false }; })
      .concat([{ no: others.length + 1, nickname: S.member.nickname, school: S.member.school, side: null, me: true, gone: false }]);
    S.messages[rid] = [{ id: id(), sender_no: 1, body: '반갑습니다! 편하게 이야기해요.', created_at: new Date().toISOString(), mine: false }];
    return rid;
  }
  /* 상대가 사람이 아니라서, 내가 한 일에 잠시 뒤 답이 오게 한다(눌러 보는 흐름이 끊기지 않게) */
  function soon(fn, ms) { setTimeout(function () { try { fn(); } catch (e) { /* 그 사이 처음 상태로 돌렸다 */ } }, ms || 2500); }
  var REPLIES = ['네, 좋아요!', '그 시간 괜찮아요.', '조금 뒤에 다시 말씀드릴게요.', '알겠습니다 :)'];

  /* ───────── 서버 함수 흉내 ───────── */
  var RPC = {
    member_me: function () { return { member: S.member, doc: S.doc }; },
    wallet_me: function () {
      var held = S.holds.filter(function (h) { return h.status === 'held'; });
      return { paid: S.wallet.paid, free: S.wallet.free, held: held.length, held_tokens: held.reduce(function (n, h) { return n + h.tokens; }, 0), badges: S.wallet.badges,
        packs: [], prices: PRICES, earn: EARN,
        kinds: KINDS.map(function (k) { return Object.assign({ free_left: Math.max(0, k.weekly_free - (S.wallet.freeUsed[k.kind] || 0)) }, k); }) };
    },
    member_set_profile: function (a) {
      need(S.member, 'not_member');
      var nick = clean(a.p_nickname, 2);
      if (S.member.nickname && S.member.nickname !== nick) spend(PRICES['nick.change'], 'spend:nick.change');
      else if (!S.member.nickname) earn(30, 'verify.done');
      S.member.nickname = nick; S.member.dept = a.p_dept || null;
      return null;
    },
    verify_doc_submit: function (a) { S.doc = { status: 'pending', school: a.p_school, created_at: new Date().toISOString(), reason: null }; return id(); },
    token_unlock: function (a) {
      var has = S.unlocks.some(function (u) { return u.key === a.p_key && u.ref === a.p_ref; });
      if (has) return true;
      spend(PRICES[a.p_key] || 1, 'spend:' + a.p_key);
      S.unlocks.push({ key: a.p_key, ref: a.p_ref }); return true;
    },
    order_create: function () { throw fail('pay_off'); },
    claim_submit: function (a) { member(); need(String(a.p_title || '').trim().length >= 2, 'too_short'); return id(); },
    invite_use: function (a) { member(); clean(a.p_nickname, 2); earn(10, 'invite'); return null; },
    report_create: function () { member(); return id(); },
    block_by_target: function (a) {
      member();
      S.blocks.push({ id: id(), label: a.p_type === 'post' || a.p_type === 'comment' ? '익명 글쓴이' : '차단한 학생', created_at: new Date().toISOString(), type: a.p_type, target: a.p_id });
      if (a.p_type === 'post') { var p = byId(S.posts, a.p_id); if (p) p.status = 'blocked'; }
      if (a.p_type === 'team_post') { var t = byId(S.teams, a.p_id); if (t) t.status = 'blocked'; }
      return null;
    },
    block_remove: function (a) {
      var b = byId(S.blocks, a.p_id);
      if (b && b.type === 'post') { var p = byId(S.posts, b.target); if (p) p.status = 'open'; }
      if (b && b.type === 'team_post') { var t = byId(S.teams, b.target); if (t) t.status = 'open'; }
      S.blocks = S.blocks.filter(function (x) { return x.id !== Number(a.p_id); }); return null;
    },
    social_forget_me: function () { S = fresh('unverified'); return null; },

    /* 게시판 */
    board_request: function (a) {
      member(); var name = clean(a.p_name, 2);
      need(!S.boards.some(function (b) { return b.mine && b.status === 'pending'; }), 'board_pending');
      S.boards.push({ id: id(), slug: null, name: name, description: a.p_description || null, kind: 'student', partition: false, qna: false, review: false, ref_board: false,
        anon_ok: true, status: 'pending', reject_reason: null, school_only: true, mine: true, sort: 99 });
      return null;
    },
    post_create: function (a) {
      var m = member(); var b = byId(S.boards, a.p_board); need(b && b.status === 'open', 'no_board');
      var title = clean(a.p_title, 2), body = clean(a.p_body, 2), bounty = Number(a.p_bounty) || 0;
      if (bounty) spend(bounty, 'spend:bounty');
      var now = new Date().toISOString(), pid = id();
      S.posts.push({ id: pid, board_id: b.id, review: !!b.review, school: m.school, anon: !!a.p_anon, nickname: a.p_anon ? '익명' : m.nickname, locked: false,
        ref_kind: a.p_ref_kind || null, ref_id: a.p_ref_id || null, ref_title: a.p_ref_title || null, bounty: bounty, accepted_id: null, status: 'open',
        like_count: 0, best: false, mine: true, body: body, title: title, created_at: now, bumped_at: now });
      if (b.review) earn(15, 'review.write');
      return pid;
    },
    post_edit: function (a) { var p = byId(S.posts, a.p_id); need(p && p.mine, 'not_yours'); p.title = clean(a.p_title, 2); p.body = clean(a.p_body, 2); return null; },
    post_delete: function (a) { var p = byId(S.posts, a.p_id); need(p && p.mine, 'not_yours'); p.status = 'deleted'; return null; },
    post_vote: function (a) {
      member(); var p = byId(S.posts, a.p_id); need(p, 'not_found');
      if (S.liked[p.id]) { delete S.liked[p.id]; p.like_count -= 1; } else { S.liked[p.id] = true; p.like_count += 1; }
      return p.like_count;
    },
    post_bump: function (a) { var p = byId(S.posts, a.p_id); need(p && p.mine, 'not_yours'); spend(PRICES['post.bump'], 'spend:post.bump'); p.bumped_at = new Date().toISOString(); return null; },
    bookmark_toggle: function (a) { member(); if (S.saved[a.p_post]) delete S.saved[a.p_post]; else S.saved[a.p_post] = true; return !!S.saved[a.p_post]; },
    review_unlock: function (a) {
      member(); var p = byId(S.posts, a.p_post); need(p && p.review, 'not_found');
      if (p.locked) { spend(PRICES['review.read'], 'spend:review.read'); p.locked = false; p.body = p.full || p.body; }
      return true;
    },
    comment_create: function (a) {
      var m = member(); var p = byId(S.posts, a.p_post); need(p && p.status === 'open', 'not_found');
      var body = clean(a.p_body, 1), cid = id();
      S.comments.push({ id: cid, post_id: p.id, parent_id: a.p_parent || null, body: body, name: p.mine ? '글쓴이' : (a.p_anon ? '익명' + (3 + S.comments.length % 5) : m.nickname),
        by_author: !!p.mine, status: 'open', created_at: new Date().toISOString(), mine: true, accepted: false });
      return cid;
    },
    comment_delete: function (a) { var c = byId(S.comments, a.p_id); need(c && c.mine, 'not_yours'); c.status = 'deleted'; c.body = ''; return null; },
    comment_accept: function (a) {
      var c = byId(S.comments, a.p_comment); need(c, 'not_found');
      var p = byId(S.posts, c.post_id); need(p && p.mine && !p.accepted_id, 'not_yours');
      p.accepted_id = c.id; c.accepted = true; return null;
    },

    /* 팀 모집 */
    team_post_create: function (a) {
      var m = member(); var title = clean(a.p_title, 2), body = clean(a.p_body, 2), tid = id();
      S.teams.push({ id: tid, nickname: m.nickname, school: m.school, activity_id: a.p_activity_id || null, activity_title: a.p_activity_title || null, title: title, body: body,
        roles: a.p_roles || [], need: a.p_need || 1, joined: 0, same_school: !!a.p_same_school, price: priceOk(a.p_price), status: 'open', created_at: new Date().toISOString(), expires_at: later(720), mine: true, my_offer: null, room_id: null });
      /* 잠시 뒤 누가 지원해 온다 — 「받은·보낸 신청」에서 받기·거절을 눌러 볼 수 있게 */
      soon(function () {
        S.offers.push({ id: id(), kind: 'apply', post_id: tid, message: '영상 편집 맡을 수 있어요. 포트폴리오는 팀 방에서 보여 드릴게요.', status: 'waiting', created_at: new Date().toISOString(), expires_at: later(72),
          incoming: true, other_nickname: '지우', other_school: '고려대학교', other_dept: '미디어학부', other_roles: ['영상', '발표'], other_skills: '프리미어 · 애프터이펙트', other_intro: '영상 공모전 두 번 나가 봤어요.', other_wins: 1 });
        notify('내 모집 글에 지원이 들어왔어요 · 「받은·보낸 신청」에서 받아 보세요');
      }, 4000);
      return tid;
    },
    team_post_close: function (a) { var t = byId(S.teams, a.p_id); need(t && t.mine, 'not_yours'); t.status = 'closed'; return null; },
    team_card_save: function (a) {
      var m = member(); var mine = S.cards.filter(function (c) { return c.mine; })[0];
      if (!mine) { mine = { id: id(), nickname: m.nickname, school: m.school, dept: m.dept, mine: true, wins: S.wallet.badges, win_titles: [] }; S.cards.push(mine); }
      Object.assign(mine, { roles: a.p_roles || [], skills: a.p_skills || '', intro: a.p_intro || '', open: !!a.p_open, price: priceOk(a.p_price), updated_at: new Date().toISOString() });
      return null;
    },
    team_apply: function (a) {
      member(); var t = byId(S.teams, a.p_post); need(t && t.status === 'open' && !t.mine, 'not_found'); need(!t.my_offer, 'offer_exists');
      var hid = hold('team_apply', t.price); t.my_offer = 'waiting';
      var oid = id();
      S.offers.push({ id: oid, hold: hid, kind: 'apply', post_id: t.id, message: a.p_message || '', status: 'waiting', created_at: new Date().toISOString(), expires_at: later(72), incoming: false,
        other_nickname: t.nickname, other_school: t.school, other_dept: null, other_roles: [], other_skills: null, other_intro: null, other_wins: 0 });
      /* 잠시 뒤 팀장이 받아 준다 — 티켓이 쓰이고 팀 방이 열린다 */
      soon(function () {
        var o = byId(S.offers, oid); if (!o || o.status !== 'waiting') return;
        o.status = 'accepted'; settle(o.hold, false); t.my_offer = 'accepted'; t.joined += 1;
        t.room_id = openRoom('team', t.id, t.title, [{ nickname: t.nickname, school: t.school }]);
        notify('「' + t.title + '」 팀장이 받아 줬어요 · 대화 탭에 팀 방이 열렸어요');
      }, 6000);
      return oid;
    },
    team_scout: function (a) {
      member(); var t = byId(S.teams, a.p_post), c = byId(S.cards, a.p_card); need(t && t.mine && c, 'not_found');
      var hid = hold('team_scout', c.price); var oid = id();
      S.offers.push({ id: oid, hold: hid, kind: 'scout', role: a.p_role || null, post_id: t.id, message: a.p_message || '', status: 'waiting', created_at: new Date().toISOString(), expires_at: later(72), incoming: false,
        other_nickname: c.nickname, other_school: c.school, other_dept: c.dept, other_roles: c.roles, other_skills: c.skills, other_intro: c.intro, other_wins: c.wins });
      return oid;
    },
    team_offer_answer: function (a) {
      var o = byId(S.offers, a.p_offer); need(o && o.incoming && o.status === 'waiting', 'not_found');
      var t = byId(S.teams, o.post_id);
      if (!a.p_accept) { o.status = 'declined'; return null; }
      o.status = 'accepted'; t.joined += 1;
      if (!t.room_id) t.room_id = openRoom('team', t.id, t.title, [{ nickname: o.other_nickname, school: o.other_school }]);
      return t.room_id;
    },
    team_offer_cancel: function (a) {
      var o = byId(S.offers, a.p_offer); need(o && !o.incoming && o.status === 'waiting', 'not_found');
      o.status = 'cancelled'; settle(o.hold, true);
      var t = byId(S.teams, o.post_id); if (t && o.kind === 'apply') t.my_offer = null;
      return null;
    },

    /* 과팅 · 학팅 */
    gating_me: function () { return S.gating; },
    gating_profile_save: function (a) {
      need(S.member && S.member.adult, 'need_adult');
      if (!S.gating) { need(a.p_gender === '남' || a.p_gender === '여', 'need_gender'); S.gating = { gender: a.p_gender, photo_status: 'none', photo_path: null }; }
      Object.assign(S.gating, { class_year: a.p_class_year, intro: a.p_intro || '', tags: a.p_tags || [] });
      if (a.p_photo_path !== S.gating.photo_path) { S.gating.photo_path = a.p_photo_path || null; S.gating.photo_status = a.p_photo_path ? 'pending' : 'none'; }
      return null;
    },
    gating_post_create: function (a) {
      var m = member(); need(S.gating, 'need_profile'); var body = clean(a.p_body, 2);
      var price = priceOk(a.p_price), hid = hold('gating_open', kindOf('gating_open').default_price), gid = id();
      S.gposts.push({ id: gid, hold: hid, price: price, nickname: m.nickname, school: m.school, dept: m.dept, gender: S.gating.gender, mode: a.p_mode, size: a.p_size, open_mates: !!a.p_open_mates,
        when_pref: a.p_when, area: a.p_area || null, body: body, status: 'open', created_at: new Date().toISOString(), expires_at: later(168), mine: true, room_id: null });
      S.seats.push(mySeat(gid, 'host', 'joined'));
      /* 잠시 뒤 상대 팀에서 한 명이 신청해 온다 — 받기·거절을 눌러 볼 수 있게 */
      soon(function () {
        S.seats.push({ id: id(), post_id: gid, side: 'guest', status: 'applied', nickname: '하린', school: '고려대학교', dept: '미디어학부', class_year: 23, mine: false,
          intro: '전시 보러 다니는 걸 좋아해요.', tags: ['전시'], photo_path: 'gating/sample/5.jpg', has_photo: true, photo_id: 995 });
        notify('내 과팅 글에 신청이 들어왔어요 · 글을 열어 받기를 눌러 보세요');
      }, 5000);
      return gid;
    },
    gating_post_close: function (a) {
      var g = byId(S.gposts, a.p_id); need(g && g.mine && g.status === 'open', 'not_yours');
      g.status = 'closed'; settle(g.hold, true); return null;
    },
    gating_apply: function (a) {
      member(); need(S.gating, 'need_profile');
      var g = byId(S.gposts, a.p_post); need(g && g.status === 'open' && !g.mine, 'not_found');
      need(!S.seats.some(function (s) { return s.post_id === g.id && s.mine && s.status !== 'left' && s.status !== 'declined'; }), 'seat_exists');
      if (a.p_side === 'guest') need(g.gender !== S.gating.gender, 'same_gender');
      else need(g.open_mates && g.gender === S.gating.gender && g.school === S.member.school, 'cannot_join');
      var hid = hold('gating_join', g.price);
      var st = mySeat(g.id, a.p_side, 'applied'); st.hold = hid; S.seats.push(st);
      /* 잠시 뒤 주선자가 받아 준다 */
      soon(function () {
        if (st.status !== 'applied') return;
        st.status = 'joined';
        notify('「' + g.school + ' ' + (g.dept || '') + '」 주선자가 받아 줬어요 · 자리에 앉았어요');
      }, 5000);
      return st.id;
    },
    gating_seat_answer: function (a) {
      var st = byId(S.seats, a.p_seat); need(st && st.status === 'applied', 'not_found');
      var g = byId(S.gposts, st.post_id); need(g && g.mine, 'not_yours');
      st.status = a.p_accept ? 'joined' : 'declined';
      if (!a.p_accept) return null;
      /* 시안에서는 한 명을 받으면 나머지 자리가 채워져 성사된 것으로 본다(끝까지 눌러 볼 수 있게) */
      var fill = ['유나', '소이', '채원', '예린', '수아'], n = 0;
      ['host', 'guest'].forEach(function (side) {
        var have = S.seats.filter(function (s) { return s.post_id === g.id && s.side === side && s.status === 'joined'; }).length;
        for (; have < g.size; have += 1) {
          S.seats.push({ id: id(), post_id: g.id, side: side, status: 'joined', nickname: fill[n % fill.length] + (side === 'host' ? '(친구)' : ''), school: side === 'host' ? g.school : st.school,
            dept: side === 'host' ? g.dept : st.dept, class_year: 23, mine: false, intro: '', tags: [], photo_path: null, has_photo: false, photo_id: 900 + n });
          n += 1;
        }
      });
      g.status = 'matched'; settle(g.hold, false);
      g.room_id = openRoom('gating', g.id, (g.mode === 'hakting' ? '학팅 ' : '과팅 ') + g.size + ':' + g.size + (g.area ? ' · ' + g.area : ''), [{ nickname: st.nickname, school: st.school, side: 'guest' }]);
      return g.room_id;
    },
    gating_invite: function (a) { clean(a.p_nickname, 2); throw fail('cannot_invite'); },
    gating_invite_answer: function () { return null; },
    gating_seat_leave: function (a) {
      var st = byId(S.seats, a.p_seat); need(st && st.mine, 'not_yours');
      st.status = 'left'; settle(st.hold, true); return null;
    },
    gating_peek: function (a) {
      member(); var st = byId(S.seats, a.p_seat); need(st, 'not_found');
      if (!S.peeked[st.id]) { spend(PRICES['profile.peek'], 'spend:profile.peek'); S.peeked[st.id] = true; }
      return true;
    },
    gating_request_create: function (a) {
      member(); need(S.gating, 'need_profile');
      need(!S.requests.some(function (r) { return r.status === 'waiting'; }), 'request_exists');
      if (S.requests.length) spend(PRICES['match.extra'], 'spend:match.extra');
      S.requests.unshift({ id: id(), headcount: a.p_headcount, want_school: a.p_want_school, when_pref: a.p_when, status: 'waiting', created_at: new Date().toISOString(), expires_at: later(168), room_id: null });
      return null;
    },
    gating_request_cancel: function (a) { var r = byId(S.requests, a.p_id); if (r) r.status = 'cancelled'; return null; },

    /* 대화 */
    room_send: function (a) {
      member(); var body = clean(a.p_body, 1), rid = Number(a.p_room); need(S.messages[rid], 'not_found');
      var me = S.members[rid].filter(function (x) { return x.me; })[0];
      var mid = id();
      S.messages[rid].push({ id: mid, sender_no: me.no, body: body, created_at: new Date().toISOString(), mine: true });
      soon(function () {
        S.messages[rid].push({ id: id(), sender_no: 1, body: REPLIES[S.messages[rid].length % REPLIES.length], created_at: new Date().toISOString(), mine: false });
      }, 3000);   // 열려 있는 방은 앱이 몇 초마다 스스로 새 말을 묻는다
      return mid;
    },
    room_read: function (a) { var r = byId(S.rooms, a.p_room); if (r) r.lastRead = Math.max(r.lastRead || 0, Number(a.p_last) || 0); return null; },
    room_leave: function (a) { S.rooms = S.rooms.filter(function (r) { return r.id !== Number(a.p_room); }); return null; },
  };
  function mySeat(post, side, status) {
    return { id: id(), post_id: post, side: side, status: status, nickname: S.member.nickname, school: S.member.school, dept: S.member.dept, class_year: S.gating.class_year, mine: true,
      intro: S.gating.intro, tags: S.gating.tags, photo_path: null, has_photo: false, photo_id: 1 };
  }
  function notify(text) { try { if (typeof window.toast === 'function') window.toast(text); } catch (e) { /* 알림은 없어도 된다 */ } if (window.__demoChanged) window.__demoChanged(); }

  /* ───────── 읽는 창 흉내 ───────── */
  var count = function (list, fn) { return list.filter(fn).length; };
  var VIEW = {
    cm_boards_v: function () { return S.boards; },
    cm_posts_v: function () {
      return S.posts.filter(function (p) { return p.status === 'open' || p.mine; }).map(function (p) {
        var b = byId(S.boards, p.board_id) || {};
        return Object.assign({}, p, { board_slug: b.slug, board_name: b.name, liked: !!S.liked[p.id], saved: !!S.saved[p.id],
          comment_count: count(S.comments, function (c) { return c.post_id === p.id && c.status === 'open'; }) });
      });
    },
    cm_comments_v: function () { return S.comments; },
    member_badges: function () { return S.wallet.badges ? [{ id: 1, kind: 'win', ref: 'sample-win', title: '본보기 공모전 장려상' }] : []; },
    team_posts_v: function () {
      return S.teams.filter(function (t) { return t.status !== 'blocked'; }).map(function (t) {
        var o = Object.assign({}, t, { waiting: t.mine ? count(S.offers, function (x) { return x.post_id === t.id && x.incoming && x.status === 'waiting'; }) : 0 });
        if (t.act != null) { o.activity_id = actIds[t.act] || null; o.activity_title = actIds[t.act] ? actTitles[t.act] : null; }
        return o;
      });
    },
    team_post_counts_v: function () {
      var n = {};
      VIEW.team_posts_v().forEach(function (t) { if (t.activity_id && t.status === 'open') n[t.activity_id] = (n[t.activity_id] || 0) + 1; });
      return Object.keys(n).map(function (k) { return { activity_id: k, posts: n[k] }; });
    },
    team_cards_v: function () { return S.cards.filter(function (c) { return c.open || c.mine; }); },
    team_offers_v: function () {
      return S.offers.map(function (o) {
        var t = byId(S.teams, o.post_id) || {}, h = o.incoming ? null : byId(S.holds, o.hold);
        return Object.assign({ post_title: t.title, activity_title: t.activity_title, held_tokens: o.incoming ? null : (h ? h.tokens : 0), held_free: o.incoming ? null : !!(h && h.free) }, o);
      });
    },
    gating_posts_v: function () {
      return S.gposts.filter(function (g) { return g.status === 'open' || g.mine || S.seats.some(function (s) { return s.post_id === g.id && s.mine; }); }).map(function (g) {
        var seats = S.seats.filter(function (s) { return s.post_id === g.id; });
        var mine = seats.filter(function (s) { return s.mine && s.status !== 'left' && s.status !== 'declined'; })[0];
        return Object.assign({}, g, {
          host_joined: count(seats, function (s) { return s.side === 'host' && s.status === 'joined'; }),
          guest_joined: count(seats, function (s) { return s.side === 'guest' && s.status === 'joined'; }),
          my_status: mine ? mine.status : null, my_side: mine ? mine.side : null, my_seat: mine ? mine.id : null,
          waiting: g.mine ? count(seats, function (s) { return s.status === 'applied'; }) : 0,
        });
      });
    },
    gating_seats_v: function () {
      return S.seats.filter(function (s) { return s.status !== 'left' && s.status !== 'declined'; }).map(function (s) {
        var g = byId(S.gposts, s.post_id) || {};
        var together = g.status === 'matched' && S.seats.some(function (x) { return x.post_id === s.post_id && x.mine && x.status === 'joined'; });
        var opened = s.mine || !!S.peeked[s.id] || together;
        return Object.assign({}, s, { opened: opened, intro: opened ? s.intro : null, tags: opened ? s.tags : null, photo_path: opened ? s.photo_path : null });
      });
    },
    gating_requests_v: function () { return S.requests; },
    my_blocks_v: function () { return S.blocks; },
    token_ledger: function () { return S.ledger; },
    unlocks: function () { return S.unlocks; },
    rooms_v: function () {
      return S.rooms.map(function (r) {
        var msgs = S.messages[r.id] || [], last = msgs[msgs.length - 1];
        return { id: r.id, kind: r.kind, ref_id: r.ref_id, title: r.title, people: (S.members[r.id] || []).length, last_body: last ? last.body : null, last_at: last ? last.created_at : null,
          last_mine: last ? last.mine : false, unread: count(msgs, function (m) { return !m.mine && m.id > (r.lastRead || 0); }), closed_at: r.closed_at };
      });
    },
    room_members_v: function (q) { return (S.members[Number(q.eq.room_id)] || []).map(function (m) { return Object.assign({ room_id: Number(q.eq.room_id) }, m); }); },
    room_messages_v: function (q) { return (S.messages[Number(q.eq.room_id)] || []).map(function (m) { return Object.assign({ room_id: Number(q.eq.room_id) }, m); }); },
  };
  var actTitles = [];

  /* PostgREST 조건식의 작은 부분만 읽는다 — 앱이 실제로 쓰는 것(eq · is · gt · gte · order · limit) */
  function parseQuery(qs) {
    var q = { eq: {}, is: {}, gt: {}, gte: {}, order: [], limit: 0 };
    String(qs || '').split('&').forEach(function (part) {
      var i = part.indexOf('='); if (i < 0) return;
      var k = decodeURIComponent(part.slice(0, i)), v = decodeURIComponent(part.slice(i + 1));
      if (k === 'select') return;
      if (k === 'limit') { q.limit = Number(v) || 0; return; }
      if (k === 'order') { q.order = v.split(',').map(function (o) { var b = o.split('.'); return { col: b[0], desc: b[1] === 'desc' }; }); return; }
      var m = v.match(/^(eq|is|gt|gte)\.(.*)$/); if (!m) return;
      q[m[1]][k] = m[2];
    });
    return q;
  }
  function runView(name, qs) {
    var q = parseQuery(qs), rows = VIEW[name] ? VIEW[name](q) : [];
    rows = rows.filter(function (r) {
      var k;
      for (k in q.eq) if (String(r[k]) !== q.eq[k]) return false;
      for (k in q.is) if (String(r[k] === undefined ? null : r[k]) !== q.is[k]) return false;
      for (k in q.gt) if (!(Number(r[k]) > Number(q.gt[k]))) return false;
      for (k in q.gte) if (!(String(r[k]) >= q.gte[k])) return false;
      return true;
    });
    if (q.order.length) {
      rows = rows.slice().sort(function (a, b) {
        for (var i = 0; i < q.order.length; i += 1) {
          var o = q.order[i], x = a[o.col], y = b[o.col];
          if (x === y) continue;
          if (x == null) return 1; if (y == null) return -1;
          return (x > y ? 1 : -1) * (o.desc ? -1 : 1);
        }
        return 0;
      });
    }
    return q.limit ? rows.slice(0, q.limit) : rows;
  }

  /* 사진 자리에 넣는 본보기 그림(사람 사진이 아니다 — 자리만 보인다) */
  var AVATAR = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96"><rect width="96" height="96" fill="#dfe5f0"/><circle cx="48" cy="38" r="17" fill="#9aa8c2"/><path d="M14 96c2-22 16-32 34-32s32 10 34 32z" fill="#9aa8c2"/></svg>';
  var json = function (status, body) { return new Response(body === undefined ? '' : JSON.stringify(body), { status: status, headers: { 'content-type': 'application/json' } }); };

  function answer(method, path, qs, body) {
    var m;
    if (path === '/auth/v1/user') return json(200, { id: UID, email: 'sample@test.kr' });
    if (path === '/auth/v1/token') return json(200, { access_token: TOKEN, refresh_token: 'r-demo', expires_in: 86400 * 30, user: { id: UID, email: 'sample@test.kr' } });
    if (path === '/worker/verify/send') return json(200, { ok: true });
    if (path === '/worker/verify/check') {
      if (!/^\d{6}$/.test(String(body && body.code || ''))) return json(400, { error: 'bad_code' });
      S.member = { nickname: null, school: ME.school, dept: null, via: 'mail', verified_at: new Date().toISOString(), verify_until: '2027-03-31', expired: false, adult: false, suspended: false };
      return json(200, { ok: true, school: ME.school });
    }
    if (path.indexOf('/storage/v1/object/authenticated/') === 0) return new Response(AVATAR, { status: 200, headers: { 'content-type': 'image/svg+xml' } });
    if (path.indexOf('/storage/v1/') === 0) return json(200, method === 'POST' && /\/list\//.test(path) ? [] : { Key: path });
    if ((m = path.match(/^\/rest\/v1\/rpc\/([a-z_]+)$/))) {
      try { return json(200, RPC[m[1]] ? RPC[m[1]](body || {}) : null); }
      catch (e) { if (e && e.demo) return json(400, { code: 'P0001', message: e.demo }); throw e; }
    }
    if ((m = path.match(/^\/rest\/v1\/([a-z_]+)$/))) {
      if (method === 'GET') return json(200, runView(m[1], qs));
      return json(200, []);   // 프로필 이어쓰기 등 — 시안에서는 받기만 한다
    }
    return json(200, []);
  }

  var realFetch = window.fetch.bind(window);
  window.fetch = function (input, init) {
    var url = typeof input === 'string' ? input : (input && input.url) || '';
    if (url.indexOf(ORIGIN) !== 0) {
      /* 바깥 서버(푸시·통계 등)는 시안에서 부르지 않는다 — 같은 자리의 파일만 진짜로 받는다 */
      if (/^https?:\/\//i.test(url) && url.indexOf(location.origin) !== 0) return Promise.reject(new TypeError('demo: outside request skipped'));
      return realFetch(input, init);
    }
    var rest = url.slice(ORIGIN.length), i = rest.indexOf('?');
    var path = i < 0 ? rest : rest.slice(0, i), qs = i < 0 ? '' : rest.slice(i + 1);
    var method = String((init && init.method) || 'GET').toUpperCase(), body = null;
    if (init && typeof init.body === 'string') { try { body = JSON.parse(init.body); } catch (e) { body = null; } }
    return new Promise(function (resolve, reject) {
      setTimeout(function () { try { resolve(answer(method, path, qs, body)); } catch (e) { reject(e); } }, 120);   // 서버를 다녀오는 잠깐의 틈
    });
  };

  S = fresh('ready');
  window.__demo = {
    reset: function (mode) { S = fresh(mode || 'ready'); },
    setAdult: function () { if (S.member) S.member.adult = true; },
    setActivities: function (list) { actIds = list.map(function (a) { return a.id; }); actTitles = list.map(function (a) { return a.title; }); actTitle = actTitles[0] || ''; },
    state: function () { return S; },
  };
})();
