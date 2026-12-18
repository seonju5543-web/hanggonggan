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
  var KEEP = 80;            // 파일에 남기는 수 — 11위부터는 목록 · 하위 칩(일식·카공 …)으로 좁혀도 남는 곳이 있게(11-30 50 → 12-01 「정보 더 수집」 80)
  var MIN_EVIDENCE = 2;     // 꼬리표를 붙이는 최소 글 수
  var RADIUS_M = 2500;      // 대학가 바깥 끝(가정 — 재학생 「구역이 달라요」로 고친다)
  var MAX = { pop: 35, fit: 25, student: 15, near: 15, fresh: 10 };

  /* 갈래 — adult: 술집은 성인 프로필만(결정 3) · 11-29 개발자 지시로 「과팅 장소」를 빼고 「맛집」을 넣었다 · queries: 지역 검색에 붙이는 말 · naverCat: 지역 검색 분류가 이 갈래인가 */
  var CATS = [
    { key: 'cafe', label: '카페', adult: false,
      queries: ['카페', '디저트 맛집', '케이크 맛집', '카공', '스터디카페', '데이트 카페', '분위기 좋은 카페', '브런치 카페', '베이커리', '빙수', '대형 카페', '루프탑 카페', '24시 카페'],   // 12-01 「정보 더 수집」 — 지역 검색은 한 번에 5곳뿐이라 말을 늘린다
      naverCat: /카페|디저트|베이커리|스터디|북카페|제과/ },
    { key: 'food', label: '맛집', adult: false,
      queries: ['맛집', '밥집', '한식', '중식', '일식', '양식', '가성비 맛집', '돈까스', '라멘', '파스타', '국밥', '고기집', '분식', '마라탕', '쌀국수', '초밥'],
      naverCat: /음식점|한식|중식|일식|양식|분식|고기|육류|국밥|찌개|국수|냉면|돈가스|돈까스|햄버거|피자|치킨|아시아|베트남|태국|인도|멕시코|덮밥|백반|식당|요리|라멘|초밥|칼국수|족발|보쌈|곱창/ },
    { key: 'bar', label: '술집', adult: true,
      queries: ['술집', '이자카야', '포차', '요리주점', '와인바', '단체 술집', '룸술집', '호프', '하이볼', '칵테일바', '막걸리', '꼬치', '맥주'],
      naverCat: /술집|주점|호프|이자카야|포장마차|맥주|와인|칵테일|바\(BAR\)|이자카야|요리주점|전통,민속주점/ },
  ];
  var CAT_BY_KEY = {}; CATS.forEach(function (c) { CAT_BY_KEY[c.key] = c; });

  /* 특징 꼬리표 — t: 꼬리표 글자 · and/end: 요약 문장 조각 · cats: 이 갈래에서만 · key: 그 갈래의 「조건」 점수에 드는 것 · note: 알아 둘 것(점수 없음) */
  var TAGS = [
    { id: 'late', t: '늦게까지 영업', and: '늦게까지 열고', end: '늦게까지 연다는', re: /새벽|늦게까지|24시간|24시|자정|밤 ?늦/, cats: ['cafe', 'bar', 'food'], key: ['cafe', 'bar'] },
    { id: 'outlet', t: '콘센트 있음', and: '콘센트 자리가 있고', end: '콘센트 자리가 있다는', re: /콘센트|멀티탭|충전/, cats: ['cafe'], key: ['cafe'] },
    { id: 'study', t: '카공하기 좋음', and: '공부하기 좋고', end: '공부하기 좋다는', re: /카공|공부하기 좋|작업하기 좋|공부하러|노트북/, cats: ['cafe'], key: ['cafe'] },
    { id: 'quiet', t: '조용한 편', and: '조용하고', end: '조용하다는', re: /조용/, cats: ['cafe'], key: ['cafe'] },
    { id: 'roomy', t: '자리가 넓음', and: '자리가 넓고', end: '자리가 넓다는', re: /넓은 공간|매장이 넓|공간이 넓|자리가 많|좌석이 많|넓어서|넓고/, cats: ['cafe', 'bar', 'food'] },
    { id: 'private', t: '프라이빗 공간 있음', and: '따로 앉는 공간이 있고', end: '프라이빗한 공간이 있다는', re: /프라이빗|룸|개별 ?공간|독립된 공간|칸막이|단독 ?공간/, cats: ['cafe', 'bar'] },
    { id: 'group', t: '단체석 있음', and: '단체로 앉기 좋고', end: '단체석이 있다는', re: /단체석|단체 ?모임|단체로|대관|여럿이|인원이 많/, cats: ['cafe', 'bar', 'food'], key: ['bar'] },
    { id: 'cheap', t: '가성비 좋음', and: '값이 싼 편이고', end: '가성비가 좋다는', re: /가성비|저렴|착한 가격|부담 없는 가격/, cats: ['cafe', 'bar', 'food'], key: ['bar', 'food'] },
    { id: 'reserve', t: '예약 가능', and: '예약이 되고', end: '예약이 된다는', re: /예약 ?가능|예약하고|예약해서|예약을 하고|예약했/, cats: ['bar', 'food'] },
    { id: 'game', t: '게임 거리 있음', and: '게임 거리가 있고', end: '게임 거리가 있다는', re: /보드게임|술게임|게임기|다트|포켓볼|방탈출/, cats: ['bar'] },
    { id: 'solo', t: '혼밥하기 좋음', and: '혼자 먹기 좋고', end: '혼밥하기 좋다는', re: /혼밥|혼자 먹|혼자 가기|1인석|바 ?자리/, cats: ['food'], key: ['food'] },
    { id: 'portion', t: '양이 많음', and: '양이 많고', end: '양이 많다는', re: /양이 많|푸짐|곱빼기|리필|무한 ?리필|배부르/, cats: ['food'], key: ['food'] },
    { id: 'fast', t: '빨리 나옴', and: '음식이 빨리 나오고', end: '음식이 빨리 나온다는', re: /빨리 나|금방 나|회전이 빠/, cats: ['food'] },
    { id: 'dessert', t: '디저트가 유명함', and: '디저트가 유명하고', end: '디저트가 유명하다는', re: /디저트 ?맛집|케이크 ?맛집|디저트가 맛있|케이크가 맛있|빵이 맛있|마카롱|시그니처 ?디저트|디저트 ?유명|빙수 ?맛집/, cats: ['cafe'], key: ['cafe'] },
    /* date — 🔴 데이트를 직접 말한 글만(11-30 첫 수집: 「분위기 좋다」까지 치니 연세대 술집 50곳 중 38곳이 데이트였다) */
    { id: 'date', t: '데이트하기 좋음', and: '데이트하기 좋고', end: '데이트하기 좋다는', re: /데이트|커플|연인|기념일|소개팅/, cats: ['cafe', 'bar'] },
    { id: 'students', t: '대학생이 많이 감', and: '대학생이 많이 가고', end: '대학생이 많이 간다는', re: /대학생|학생들이 많|과 ?모임|개강 ?총회|종강|동아리|MT/, cats: ['cafe', 'bar', 'food'] },
    /* 12-01 「정보 더 수집해서 더 많은 정보들이 뜨게」 — 근거 규칙은 같다(서로 다른 글 2건 · 부정 마디 제외) */
    { id: 'mood', t: '분위기 좋음', and: '분위기가 좋고', end: '분위기가 좋다는', re: /분위기 ?(좋|맛집|깡패|있는|최고)|인테리어가 (예쁘|이쁘|좋|감각)|감성 ?(카페|술집|가득|넘치)/, cats: ['cafe', 'bar', 'food'] },
    { id: 'view', t: '뷰·테라스', and: '뷰가 좋고', end: '뷰가 좋다는', re: /루프탑|테라스|야경|통창|뷰가 좋|뷰 ?맛집|시티뷰|창밖 ?(풍경|뷰)/, cats: ['cafe', 'bar', 'food'] },
    { id: 'kind', t: '친절함', and: '친절하고', end: '친절하다는', re: /친절/, cats: ['cafe', 'bar', 'food'], noScore: true },
    { id: 'parking', t: '주차 가능', and: '주차가 되고', end: '주차가 된다는', re: /주차 ?가능|주차장(이)? 있|주차 ?편|주차하기 편|무료 ?주차|발렛/, cats: ['cafe', 'bar', 'food'], noScore: true },
    { id: 'pet', t: '반려동물 동반', and: '반려동물과 갈 수 있고', end: '반려동물과 갈 수 있다는', re: /애견 ?동반|반려견 ?동반|반려동물 ?동반|강아지 ?동반|강아지랑 (같이|함께)|애견 ?카페/, cats: ['cafe', 'bar', 'food'], noScore: true },
    { id: 'wait', t: '웨이팅 있을 때가 있음', and: '', end: '', re: /웨이팅|줄 ?서|대기 ?시간|대기가/, cats: ['cafe', 'bar', 'food'], note: true },
  ];
  /* 하위 칩 (2026-11-30 개발자 지시 "카페 누르면 유명디저트, 카공, 데이트 · 맛집은 일중양한식 · 술집은 데이트, 단체, 프라이빗 …
     카테고리 나누는거는 네이버리뷰나 가게 설명란에서 끌어와서")
     🔴 근거는 셋뿐 — 지어내지 않는다:
        ① 업종(category) · ② 가게 설명(desc) — 둘 다 네이버 지역 검색 API 가 가게마다 준 값(가게가 스스로 등록한 것)
        ③ 리뷰 꼬리표(tags) — 네이버 블로그·카페 리뷰 글 발췌, 서로 다른 글 2건 이상에서 확인된 것만
        🔴 네이버 지도 앱의 방문자 리뷰 화면은 읽지 않는다(robots.txt 가 AI 수집을 금지 · 11-25 확인) — 그래서 「네이버 리뷰」는 블로그·카페 글이다.
     한 가게가 여러 칩에 들 수 있다(양식이면서 데이트). 칩 안의 차례는 갈래 차례 그대로(점수 높은 순).
     words = 업종·설명에서 찾을 말 · tags = 리뷰 꼬리표(하나라도) · allTags = 꼬리표가 모두 */
  var SUBS = {
    cafe: [
      { key: 'dessert', label: '유명디저트', tags: ['dessert'], words: /디저트|베이커리|제과|케이크|마카롱|도넛|빙수|베이글|크로플|타르트/ },
      { key: 'study', label: '카공', tags: ['study'], allTags: ['outlet', 'quiet'], words: /스터디카페|스터디 ?카페|북카페|공부|작업 ?공간/ },
      { key: 'date', label: '데이트', tags: ['date'], words: /데이트|커플|루프탑|야경/ },
    ],
    food: [
      { key: 'kr', label: '한식', words: /한식|분식|국밥|찌개|백반|한정식|고기|삼겹|갈비|곱창|막창|족발|보쌈|냉면|칼국수|국수|감자탕|닭갈비|순대|비빔밥|해장국|설렁탕|육류/ },
      { key: 'cn', label: '중식', words: /중식|중국|중화|마라|짜장|짬뽕|양꼬치|딤섬|훠궈/ },
      { key: 'jp', label: '일식', words: /일식|일본|초밥|스시|라멘|우동|돈가스|돈까스|덮밥|오마카세|규동|소바|이자카야/ },
      { key: 'west', label: '양식', words: /양식|이탈리아|파스타|피자|스테이크|브런치|햄버거|버거|프랑스|멕시코|레스토랑|비스트로/ },
    ],
    bar: [
      { key: 'date', label: '데이트', tags: ['date'], words: /데이트|커플|와인바|칵테일|루프탑|야경/ },
      { key: 'group', label: '단체', tags: ['group'], words: /단체|대관|모임|회식|연회/ },
      { key: 'private', label: '프라이빗', tags: ['private'], words: /룸|프라이빗|개별 ?룸|독립 ?공간|칸막이/ },
    ],
  };
  /* 이 가게가 이 갈래에서 드는 하위 칩들 — 업종·설명에 말이 있거나, 리뷰 꼬리표가 확인되거나(tags 하나 · allTags 모두) */
  function placeSubs(place, cat) {
    var have = {};
    (place && place.tags || []).forEach(function (t) { if (!t.note && (t.n || 0) >= MIN_EVIDENCE) have[t.id] = 1; });
    /* 🔴 네이버는 평범한 카페도 업종을 「카페,디저트」로 적는다 — 그 일반 분류 글자를 떼고 본다(안 떼면 모든 카페가 「유명디저트」 · 11-30 화면 검사가 잡았다).
       「카페,디저트>베이커리」처럼 뒤에 붙은 세부 업종은 그대로 남는다 */
    var category = String((place && place.category) || '').replace(/카페\s*,\s*디저트/g, '카페');
    var text = category + ' ' + String((place && place.desc) || '');
    return (SUBS[cat] || []).filter(function (s) {
      if (s.words && s.words.test(text)) return true;
      if ((s.tags || []).some(function (id) { return have[id]; })) return true;
      return !!(s.allTags && s.allTags.every(function (id) { return have[id]; }));
    }).map(function (s) { return s.key; });
  }

  /* 부정 — 그 말이 든 마디에 이런 말이 붙어 있으면 근거가 아니다 */
  var NEGATE = /없[어었는고음다지]|없더|안 ?[되돼됨]|불가|부족|아쉬[웠운]|별로|못 ?[하했]|불친절|아니[었에]/;   // 「불친절」 — 「친절함」 꼬리표가 거꾸로 붙지 않게(12-01)
  var STUDENT_WORD = /개강|종강|MT|동아리|과 ?모임|대학생|학생/;

  function clean(s) {
    return String(s == null ? '' : s).replace(/<[^>]*>/g, '')
      .replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&')
      .replace(/[<>]/g, ' ')   // 되돌린 기호와 한 번에 못 걷힌 꺾쇠 조각(`<scr<b>ipt>`)이 꼬리표가 되지 않게 — 화면은 늘 esc() 를 거치지만 이 글자 자체에 꺾쇠를 남기지 않는다(2026-12-18 보안 점검)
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

  /* 카드·요약에 앞세울 차례 — 알아 둘 것(note)은 빼고, 알림용(noScore: 친절·주차·반려동물)은 뒤로(나머지는 글 많은 순 그대로) */
  function cardTags(tags) {
    var info = function (t) { for (var i = 0; i < TAGS.length; i++) if (TAGS[i].id === t.id) return !!TAGS[i].noScore; return false; };
    var pro = (tags || []).filter(function (t) { return !t.note; });
    return pro.filter(function (t) { return !info(t); }).concat(pro.filter(info));
  }
  /* 요약 한 줄 — 사람 말투로, 그러나 「누가 썼다」는 말은 없다(결정 1). 근거가 없으면 '' (지어내지 않는다) */
  function summarize(tags) {
    var def = function (id) { for (var i = 0; i < TAGS.length; i++) if (TAGS[i].id === id) return TAGS[i]; return null; };
    var pro = cardTags(tags);
    if (!pro.length) return '';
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
     place: { reviews: { blog, cafe, latest }, tags, dist, studentPosts }
     ctx: { cat, asOf, popRank: 0~1 (같은 학교·갈래 안에서 리뷰 글 수 순위 — 1 이 가장 많음) } */
  function scorePlace(place, ctx) {
    var cat = ctx.cat;
    var tags = place.tags || [];
    var fit = 0;
    tags.forEach(function (t) {
      if (t.note) return;
      var def = null; for (var i = 0; i < TAGS.length; i++) if (TAGS[i].id === t.id) def = TAGS[i];
      if (def && def.noScore) return;   // 알림용 정보(친절·주차·반려동물)는 순위 점수에 넣지 않는다 — 거의 모든 가게에 붙어 차례만 흐린다(12-01)
      fit += def && def.key && def.key.indexOf(cat) >= 0 ? 7 : 3;
    });
    var latest = monthsAgo((place.reviews || {}).latest, ctx.asOf);
    var parts = {
      pop: Math.round(MAX.pop * Math.max(0, Math.min(1, ctx.popRank == null ? 0 : ctx.popRank))),
      fit: Math.min(MAX.fit, fit),
      student: Math.min(MAX.student, 3 * (place.studentPosts || 0)),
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

  /* 핀 묶기(11-30 지시 "지도 크기 키우면 그만큼 모여있던 목록들이 위치에 맞게" — 네이버 지도의 묶음 표시처럼)
     points: [{ id, x, y, rank, top }] — 지금 확대 단계의 화면 좌표(px) · 순위 차례로 넣는다.
     radius 안에 겹치는 핀은 앞 순위 핀 자리로 묶는다 → 확대하면 화면 거리가 벌어져 저절로 풀린다. 묶음 대표 = 가장 앞 순위 */
  function clusterPoints(points, radius) {
    var r2 = radius * radius, out = [];
    (points || []).slice().sort(function (a, b) { return (a.rank || 1e9) - (b.rank || 1e9); }).forEach(function (p) {
      for (var i = 0; i < out.length; i++) {
        var c = out[i], dx = c.x - p.x, dy = c.y - p.y;
        if (dx * dx + dy * dy <= r2) { c.members.push(p); return; }
      }
      out.push({ x: p.x, y: p.y, lead: p, members: [p] });
    });
    return out;
  }

  var api = {
    cardTags: cardTags,
    clusterPoints: clusterPoints,
    SUBS: SUBS, placeSubs: placeSubs,
    TOPN: TOPN, KEEP: KEEP, MIN_EVIDENCE: MIN_EVIDENCE, RADIUS_M: RADIUS_M, MAX: MAX,
    CATS: CATS, CAT_BY_KEY: CAT_BY_KEY, TAGS: TAGS, STUDENT_WORD: STUDENT_WORD,
    clean: clean, hitClause: hitClause, extractTags: extractTags, summarize: summarize,
    distM: distM, meters: meters, monthsAgo: monthsAgo, scorePlace: scorePlace, popRanks: popRanks,
    rankCategory: rankCategory, reviewCount: reviewCount,
    studentWeight: studentWeight, blendScore: blendScore, isAdult: isAdult, catsFor: catsFor,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.MapPlaces = api;
})(typeof window !== 'undefined' ? window : globalThis);
