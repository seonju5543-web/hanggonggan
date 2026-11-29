/* 학생지도 — 가게 점수·특징 꼬리표·차례 규칙 한 곳 (2026-11-29 개발자 지시 · 계획서 docs/designs/student-map-plan.md)

   🔴 로봇(collector/map-collect.mjs)과 앱(campus-map.js)이 **이 파일 하나**를 쓴다 — 베끼지 말 것.
      베끼면 로봇이 매긴 차례와 앱이 섞는 차례가 갈라진다.
   브라우저(window.MapPlaces)·Node(module.exports) 겸용.

   🔴 결정 1(11-29 · 추천안 A): 리뷰 글에서 **확인된 특징만** 꼬리표로 만들고, 화면에는 「리뷰 n건에서 모은 특징」이라고 적는다.
      학생 이름·학번·별점을 지어 붙이지 않고, 로봇 문장을 「학생 리뷰」라고 부르지 않는다(가짜 리뷰 = 표시광고법 기만 광고 · 운영 원칙 6·8-1).
   🔴 꼬리표는 **서로 다른 글 2건 이상**에서 확인될 때만 붙는다(MIN_EVIDENCE) — 한 글의 우연한 말로 단정하지 않는다.
   🔴 나쁜 말(불친절·비위생 …)은 꼬리표로 만들지 않는다 — 사실로 적을 수 있는 「알아 둘 것」(웨이팅 등)만 note 로.
   🔴 「콘센트가 없어서」처럼 부정하는 말은 그 특징의 근거가 아니다(negated). */
(function (root) {
  'use strict';

  var TOPN = 10;            // 갈래마다 지도에 번호 핀으로 강조하는 수 (11-29 지시 "카테고리별 10개씩")
  var KEEP = 30;            // 파일에 남기는 수 — 11위부터는 작은 점 + 목록
  var MIN_EVIDENCE = 2;     // 꼬리표를 붙이는 최소 글 수
  var RADIUS_M = 2500;      // 대학가 바깥 끝(가정 — 재학생 「구역이 달라요」로 고친다)
  var MAX = { pop: 35, fit: 25, student: 15, near: 15, fresh: 10 };

  /* 갈래 — adult: 술집·과팅은 성인 프로필만(결정 3) · queries: 지역 검색에 붙이는 말 · naverCat: 지역 검색 분류가 이 갈래인가 */
  var CATS = [
    { key: 'cafe', label: '카페', adult: false,
      queries: ['카페', '스터디카페', '카공', '디저트카페', '24시 카페'],
      naverCat: /카페|디저트|베이커리|스터디|북카페|제과/ },
    { key: 'bar', label: '술집', adult: true,
      queries: ['술집', '호프', '이자카야', '포차', '요리주점'],
      naverCat: /술집|주점|호프|이자카야|포장마차|맥주|와인|칵테일|바\(BAR\)|이자카야|요리주점|전통,민속주점/ },
    { key: 'meet', label: '과팅 장소', adult: true,
      queries: ['과팅', '미팅 장소', '룸술집', '보드게임카페', '단체 술집'],
      naverCat: /술집|주점|호프|이자카야|포장마차|보드|방탈출|룸|파티|코인노래|노래방|음식점|한식|고기|양식|일식|카페/ },
  ];
  var CAT_BY_KEY = {}; CATS.forEach(function (c) { CAT_BY_KEY[c.key] = c; });

  /* 특징 꼬리표 — t: 꼬리표 글자 · and/end: 요약 문장 조각 · cats: 이 갈래에서만 · key: 그 갈래의 「조건」 점수에 드는 것 · note: 알아 둘 것(점수 없음) */
  var TAGS = [
    { id: 'late', t: '늦게까지 영업', and: '늦게까지 열고', end: '늦게까지 연다는', re: /새벽|늦게까지|24시간|24시|자정|밤 ?늦/, cats: ['cafe', 'bar', 'meet'], key: ['cafe', 'bar'] },
    { id: 'outlet', t: '콘센트 있음', and: '콘센트 자리가 있고', end: '콘센트 자리가 있다는', re: /콘센트|멀티탭|충전/, cats: ['cafe'], key: ['cafe'] },
    { id: 'study', t: '카공하기 좋음', and: '공부하기 좋고', end: '공부하기 좋다는', re: /카공|공부하기 좋|작업하기 좋|공부하러|노트북/, cats: ['cafe'], key: ['cafe'] },
    { id: 'quiet', t: '조용한 편', and: '조용하고', end: '조용하다는', re: /조용/, cats: ['cafe'], key: ['cafe'] },
    { id: 'roomy', t: '자리가 넓음', and: '자리가 넓고', end: '자리가 넓다는', re: /넓은 공간|매장이 넓|공간이 넓|자리가 많|좌석이 많|넓어서|넓고/, cats: ['cafe', 'bar', 'meet'] },
    { id: 'private', t: '프라이빗 공간 있음', and: '따로 앉는 공간이 있고', end: '프라이빗한 공간이 있다는', re: /프라이빗|룸|개별 ?공간|독립된 공간|칸막이|단독 ?공간/, cats: ['cafe', 'bar', 'meet'], key: ['meet'] },
    { id: 'group', t: '단체석 있음', and: '단체로 앉기 좋고', end: '단체석이 있다는', re: /단체석|단체 ?모임|단체로|대관|여럿이|인원이 많/, cats: ['cafe', 'bar', 'meet'], key: ['bar', 'meet'] },
    { id: 'cheap', t: '가성비 좋음', and: '값이 싼 편이고', end: '가성비가 좋다는', re: /가성비|저렴|착한 가격|부담 없는 가격/, cats: ['cafe', 'bar', 'meet'], key: ['bar'] },
    { id: 'reserve', t: '예약 가능', and: '예약이 되고', end: '예약이 된다는', re: /예약 ?가능|예약하고|예약해서|예약을 하고|예약했/, cats: ['bar', 'meet'], key: ['meet'] },
    { id: 'game', t: '게임 거리 있음', and: '게임 거리가 있고', end: '게임 거리가 있다는', re: /보드게임|술게임|게임기|다트|포켓볼|방탈출/, cats: ['bar', 'meet'], key: ['meet'] },
    { id: 'students', t: '대학생이 많이 감', and: '대학생이 많이 가고', end: '대학생이 많이 간다는', re: /대학생|학생들이 많|과 ?모임|개강 ?총회|종강|동아리|MT/, cats: ['cafe', 'bar', 'meet'] },
    { id: 'wait', t: '웨이팅 있을 때가 있음', and: '', end: '', re: /웨이팅|줄 ?서|대기 ?시간|대기가/, cats: ['cafe', 'bar', 'meet'], note: true },
  ];
  /* 부정 — 그 말이 든 마디에 이런 말이 붙어 있으면 근거가 아니다 */
  var NEGATE = /없[어었는고음다지]|없더|안 ?[되돼됨]|불가|부족|아쉬[웠운]|별로|못 ?[하했]/;
  var STUDENT_WORD = /과팅|미팅|소개팅|개강|종강|MT|동아리|과 ?모임|대학생|학생/;

  function clean(s) {
    return String(s == null ? '' : s).replace(/<[^>]*>/g, '')
      .replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&')
      .replace(/\s+/g, ' ').trim();
  }
  /* 글 한 건에서 re 가 맞은 마디(쉼표·마침표로 나눈 조각)를 돌려준다 — 부정이면 null */
  function hitClause(text, re) {
    var parts = String(text || '').split(/[.!?·…\n]|,\s|\s-\s/);
    for (var i = 0; i < parts.length; i++) {
      var p = parts[i];
      if (!re.test(p)) continue;
      if (NEGATE.test(p)) continue;
      return p.trim();
    }
    return null;
  }
  function quote(s, n) { s = clean(s); return s.length > n ? s.slice(0, n - 1) + '…' : s; }

  /* posts: [{ title, text, url, date?, src }] — 블로그·카페 검색이 준 짧은 발췌 그대로.
     돌려주는 것: [{ id, t, n, note?, q: [{ text, url, date, src }] }] — n 큰 차례 · 근거 글이 MIN_EVIDENCE 건 이상인 것만 */
  function extractTags(posts, cat) {
    var out = [];
    TAGS.forEach(function (tag) {
      if (tag.cats.indexOf(cat) < 0) return;
      var seen = {}, q = [];
      (posts || []).forEach(function (p) {
        if (!p || !p.url || seen[p.url]) return;
        var hit = hitClause(clean(p.title) + '. ' + clean(p.text), tag.re);
        if (!hit) return;
        seen[p.url] = 1;
        q.push({ text: quote(hit, 80), url: p.url, date: p.date || '', src: p.src || '' });
      });
      if (q.length < MIN_EVIDENCE) return;
      var row = { id: tag.id, t: tag.t, n: q.length, q: q.slice(0, 3) };
      if (tag.note) row.note = true;
      out.push(row);
    });
    return out.sort(function (a, b) { return b.n - a.n; });
  }

  /* 요약 한 줄 — 사람 말투로, 그러나 「누가 썼다」는 말은 없다(결정 1). 근거가 없으면 '' (지어내지 않는다) */
  function summarize(tags) {
    var pro = (tags || []).filter(function (t) { return !t.note; });
    if (!pro.length) return '';
    var def = function (id) { for (var i = 0; i < TAGS.length; i++) if (TAGS[i].id === id) return TAGS[i]; return null; };
    var a = def(pro[0].id), b = pro[1] ? def(pro[1].id) : null;
    var tail = (pro[0].n >= 5 ? ' 글이 많아요' : ' 글이 있어요');
    return (b ? a.and + ' ' + b.end : a.end) + tail;
  }

  function distM(a, b) {
    if (!a || !b || a.lat == null || b.lat == null) return null;
    var R = 6371000, toR = Math.PI / 180;
    var dLat = (b.lat - a.lat) * toR, dLng = (b.lng - a.lng) * toR;
    var s = Math.sin(dLat / 2) * Math.sin(dLat / 2) + Math.cos(a.lat * toR) * Math.cos(b.lat * toR) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
    return Math.round(2 * R * Math.asin(Math.sqrt(s)));
  }
  function meters(d) { return d == null ? '' : d < 30 ? '바로 앞' : d >= 1000 ? (Math.round(d / 100) / 10) + 'km' : (Math.round(d / 10) * 10) + 'm'; }
  function nearPts(d) { return d == null ? 4 : d <= 300 ? 15 : d <= 600 ? 12 : d <= 1000 ? 9 : d <= 1600 ? 6 : 3; }
  function monthsAgo(date, asOf) {
    var m = /^(\d{4})-?(\d{2})/.exec(String(date || '')), n = /^(\d{4})-(\d{2})/.exec(String(asOf || ''));
    if (!m || !n) return null;
    return (Number(n[1]) - Number(m[1])) * 12 + (Number(n[2]) - Number(m[2]));
  }

  /* 처음 점수(100) — 계획서 5절. 학생 평가가 아니다(화면에 그렇게 적는다).
     place: { reviews: { blog, cafe, latest }, tags, dist, studentPosts, meetMention }
     ctx: { cat, asOf, popRank: 0~1 (같은 학교·갈래 안에서 리뷰 글 수 순위 — 1 이 가장 많음) } */
  function scorePlace(place, ctx) {
    var cat = ctx.cat;
    var tags = place.tags || [];
    var fit = 0;
    tags.forEach(function (t) {
      if (t.note) return;
      var def = null; for (var i = 0; i < TAGS.length; i++) if (TAGS[i].id === t.id) def = TAGS[i];
      fit += def && def.key && def.key.indexOf(cat) >= 0 ? 7 : 3;
    });
    var latest = monthsAgo((place.reviews || {}).latest, ctx.asOf);
    var parts = {
      pop: Math.round(MAX.pop * Math.max(0, Math.min(1, ctx.popRank == null ? 0 : ctx.popRank))),
      fit: Math.min(MAX.fit, fit),
      student: Math.min(MAX.student, 3 * (place.studentPosts || 0) + (cat === 'meet' ? 6 * (place.meetMention || 0) : 0)),
      near: nearPts(place.dist),
      fresh: latest == null ? 3 : latest <= 12 ? 10 : latest <= 24 ? 5 : 1,
    };
    return { total: parts.pop + parts.fit + parts.student + parts.near + parts.fresh, parts: parts };
  }

  /* 리뷰 글 수 → 같은 학교·갈래 안의 순위(0~1). 글이 0건이면 0. 같은 수는 같은 값 */
  function popRanks(counts) {
    var sorted = counts.filter(function (c) { return c > 0; }).sort(function (a, b) { return a - b; });
    return counts.map(function (c) {
      if (!(c > 0) || !sorted.length) return 0;
      var upTo = 0; while (upTo < sorted.length && sorted[upTo] <= c) upTo++;   // c 이하인 수의 비율 — 같은 수는 같은 값 · 가장 많은 곳은 1
      return upTo / sorted.length;
    });
  }

  /* 과팅 장소로 실을 수 있는가 — 「과팅」 글에 이름이 직접 나왔거나, 룸·단체석·게임이 확인된 곳만(계획서 2-3) */
  function meetEligible(place) {
    if ((place.meetMention || 0) > 0) return true;
    return (place.tags || []).some(function (t) { return !t.note && (t.id === 'private' || t.id === 'group' || t.id === 'game'); });
  }

  /* 한 갈래의 차례 — 점수 높은 순 · 같으면 리뷰 글 많은 순 → 가까운 순. 앞 TOPN 곳에 top:true · rank 1~ */
  function rankCategory(places) {
    var arr = (places || []).slice().sort(function (a, b) {
      var sa = (a.score || {}).total || 0, sb = (b.score || {}).total || 0;
      if (sb !== sa) return sb - sa;
      var ra = reviewCount(a), rb = reviewCount(b);
      if (rb !== ra) return rb - ra;
      return (a.dist == null ? 1e9 : a.dist) - (b.dist == null ? 1e9 : b.dist);
    });
    return arr.map(function (p, i) { var o = {}; for (var k in p) o[k] = p[k]; o.rank = i + 1; o.top = i < TOPN; return o; });
  }
  function reviewCount(p) { var r = p.reviews || {}; return (r.blog || 0) + (r.cafe || 0); }

  /* 학생 의견을 앞세우는 비중 — 결정 5(추천안 A): 의견 5명 미만은 처음 점수만 · 5명 50% → 20명 이상 90% */
  function studentWeight(n) {
    n = Number(n) || 0;
    if (n < 5) return 0;
    return Math.min(0.9, 0.5 + (n - 5) * (0.4 / 15));
  }
  function blendScore(initial, studentScore, n) {
    var w = studentWeight(n);
    return Math.round((1 - w) * (Number(initial) || 0) + w * (Number(studentScore) || 0));
  }

  /* 성인인가 — 청소년보호법의 연 나이(그해 19세가 되는 사람부터). 출생 연도를 모르면 성인으로 치지 않는다(결정 3 · 틀린 안심 금지) */
  function isAdult(profile, now) {
    var y = profile && Number(profile.birthYear);
    if (!y) return false;
    var year = (now instanceof Date ? now : new Date()).getFullYear();
    return year - y >= 19;
  }
  function catsFor(profile, now) {
    var adult = isAdult(profile, now);
    return CATS.map(function (c) { return { key: c.key, label: c.label, locked: c.adult && !adult }; });
  }

  var api = {
    TOPN: TOPN, KEEP: KEEP, MIN_EVIDENCE: MIN_EVIDENCE, RADIUS_M: RADIUS_M, MAX: MAX,
    CATS: CATS, CAT_BY_KEY: CAT_BY_KEY, TAGS: TAGS, STUDENT_WORD: STUDENT_WORD,
    clean: clean, hitClause: hitClause, extractTags: extractTags, summarize: summarize,
    distM: distM, meters: meters, monthsAgo: monthsAgo, scorePlace: scorePlace, popRanks: popRanks,
    meetEligible: meetEligible, rankCategory: rankCategory, reviewCount: reviewCount,
    studentWeight: studentWeight, blendScore: blendScore, isAdult: isAdult, catsFor: catsFor,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.MapPlaces = api;
})(typeof window !== 'undefined' ? window : globalThis);
