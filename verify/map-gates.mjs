/* 학생지도 관문 (2026-11-29 · 계획서 docs/designs/student-map-plan.md · test-collector 「학생지도」 절이 부른다)
   규칙 한 곳 map-places.js · 로봇 collector/map-collect.mjs · 앱 campus-map.js · 지도 페이지 map.html 을 잰다.
   🔴 실데이터는 **모양만** 잰다(꼬리표에 근거가 붙어 있는가 · 상위 10을 넘지 않는가) — 개수·가게 이름을 단정하지 않는다. */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const ROOT = fileURLToPath(new URL('../', import.meta.url));
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

export async function runMapGates(eq) {
  const MP = require('../map-places.js');
  const R = await import('../collector/map-collect.mjs');
  const ME = require('../match-engine.js');

  /* ① 꼬리표 — 서로 다른 글 2건 이상 · 부정하는 말은 근거가 아니다 · 같은 글은 한 번 */
  const post = (url, text) => ({ url, title: '', text, src: '블로그' });
  const tagIds = (posts, cat) => MP.extractTags(posts, cat).map((t) => t.id);
  eq('꼬리표: 두 글에서 확인된 특징만 붙는다(한 글뿐이면 없다)',
    [tagIds([post('a', '콘센트가 자리마다 있어요'), post('b', '콘센트 많아서 좋음')], 'cafe').includes('outlet'),
      tagIds([post('a', '콘센트가 자리마다 있어요')], 'cafe').includes('outlet')], [true, false]);
  eq('  같은 글이 두 번 와도 한 건으로 센다', tagIds([post('a', '콘센트 있음'), post('a', '콘센트 있음')], 'cafe').includes('outlet'), false);
  eq('  「콘센트가 없어서」는 근거가 아니다(부정)', tagIds([post('a', '콘센트가 없어서 아쉬웠다'), post('b', '콘센트 없음')], 'cafe').includes('outlet'), false);
  eq('  갈래에 없는 꼬리표는 안 붙는다(카페에 「예약 가능」 없음)', tagIds([post('a', '예약 가능'), post('b', '예약 가능해요')], 'cafe').includes('reserve'), false);
  const q = MP.extractTags([post('a', '늦게까지 해서 좋아요 '.repeat(20)), post('b', '새벽까지 영업')], 'cafe').find((t) => t.id === 'late');
  eq('  근거 발췌는 80자 이하 · 원글 링크가 붙는다', [q.q.every((x) => x.text.length <= 80 && !!x.url), q.n], [true, 2]);

  /* ② 요약 — 근거가 없으면 비운다 · 「학생」이 썼다고 말하지 않는다(결정 1) */
  const sum = MP.summarize([{ id: 'late', n: 6 }, { id: 'outlet', n: 3 }]);
  eq('요약: 근거가 없으면 빈 글자(지어내지 않는다)', MP.summarize([]), '');
  eq('  요약은 사람 말투지만 누가 썼다고 하지 않는다', [sum, /학생|재학생|후기|별점/.test(sum)], ['늦게까지 열고 콘센트 자리가 있다는 글이 많아요', false]);
  eq('  알아 둘 것(웨이팅)만 있으면 요약이 없다', MP.summarize([{ id: 'wait', n: 4, note: true }]), '');

  /* ③ 점수·차례 — 상위 10곳만 top · 차례는 점수 차례 */
  const many = Array.from({ length: 14 }, (_, i) => ({ id: 'p' + i, name: 'x' + i, dist: 100 * i, score: { total: 50 + (i % 7) }, reviews: { blog: i } }));
  const ranked = MP.rankCategory(many);
  eq('차례: 앞 10곳만 상위(top) · rank 1부터', [ranked.filter((p) => p.top).length, ranked[0].rank, ranked.slice(0, 10).every((p) => p.top)], [MP.TOPN, 1, true]);
  eq('  점수 높은 차례(같으면 리뷰 글 많은 곳)', ranked.every((p, i) => i === 0 || (ranked[i - 1].score.total > p.score.total) || (ranked[i - 1].score.total === p.score.total && MP.reviewCount(ranked[i - 1]) >= MP.reviewCount(p))), true);
  eq('  지도에 강조하는 수는 갈래마다 10곳(11-29 지시)', MP.TOPN, 10);
  const s1 = MP.scorePlace({ dist: 200, reviews: { latest: '2026-10-01' }, tags: [{ id: 'outlet', n: 3 }, { id: 'late', n: 2 }], studentPosts: 1 }, { cat: 'cafe', asOf: '2026-11-29', popRank: 1 });
  eq('  처음 점수 = 리뷰 인기 35 + 조건 + 학생 언급 + 가까움 + 최근(100 넘지 않음)', [s1.parts, s1.total <= 100], [{ pop: 35, fit: 14, student: 3, near: 15, fresh: 10 }, true]);
  eq('  리뷰 글 수 순위: 0건은 0 · 가장 많은 곳 1', MP.popRanks([0, 5, 10, 10]), [0, 1 / 3, 1, 1]);

  /* ④ 맛집(11-29 개발자 지시 — 「과팅 장소」를 빼고 넣었다) — 혼밥·양·가성비가 맛집의 조건 꼬리표 · 과팅 갈래는 없다 */
  eq('맛집: 혼밥·양 많음 꼬리표 · 카페엔 혼밥 꼬리표 없음 · 갈래는 카페·맛집·술집(과팅 없음)',
    [tagIds([post('a', '혼밥하기 좋아요'), post('b', '혼자 먹기 편함')], 'food').includes('solo'), tagIds([post('a', '양이 많아요'), post('b', '푸짐하게 나옴')], 'food').includes('portion'),
      tagIds([post('a', '혼밥하기 좋아요'), post('b', '혼자 먹기 편함')], 'cafe').includes('solo'), MP.CATS.map((c) => c.key), typeof MP.meetEligible], [true, true, false, ['cafe', 'food', 'bar'], 'undefined']);

  /* ④-2 하위 칩(11-30 지시) — 이름·차례는 지시 그대로 · 근거는 업종·가게 설명(네이버 지역 검색) + 리뷰 꼬리표(2건 이상)뿐 */
  eq('하위 칩: 카페 유명디저트·카공·데이트 · 맛집 한식·중식·일식·양식 · 술집 데이트·단체·프라이빗',
    MP.CATS.map((c) => [c.key, MP.SUBS[c.key].map((x) => x.label)]),
    [['cafe', ['유명디저트', '카공', '데이트']], ['food', ['한식', '중식', '일식', '양식']], ['bar', ['데이트', '단체', '프라이빗']]]);
  eq('  업종으로: 초밥 → 일식 · 짬뽕 → 중식 · 파스타 → 양식 · 국밥 → 한식 · 베이커리 카페 → 유명디저트',
    [MP.placeSubs({ category: '음식점>일식>초밥,롤' }, 'food'), MP.placeSubs({ category: '중식>짬뽕' }, 'food'), MP.placeSubs({ category: '양식>이탈리아음식' }, 'food'),
      MP.placeSubs({ category: '한식>국밥' }, 'food'), MP.placeSubs({ category: '카페,디저트>베이커리' }, 'cafe')], [['jp'], ['cn'], ['west'], ['kr'], ['dessert']]);
  eq('  🔴 네이버의 일반 업종 「카페,디저트」만으로는 유명디저트가 아니다(모든 카페가 그렇게 적힌다) · 「카페,디저트>베이커리」는 맞다',
    [MP.placeSubs({ category: '카페,디저트>카페' }, 'cafe'), MP.placeSubs({ category: '카페, 디저트' }, 'cafe'), MP.placeSubs({ category: '카페,디저트>베이커리' }, 'cafe')], [[], [], ['dessert']]);
  eq('  가게 설명으로: 「단체석·개별룸」 술집 → 단체·프라이빗',
    MP.placeSubs({ category: '술집>요리주점', desc: '최대 40명 단체석, 개별룸 완비' }, 'bar'), ['group', 'private']);
  eq('  리뷰 꼬리표로: 2건 이상만 — 데이트 1건은 안 든다 · 콘센트+조용 둘 다면 카공',
    [MP.placeSubs({ category: '카페', tags: [{ id: 'date', n: 1 }] }, 'cafe'), MP.placeSubs({ category: '카페', tags: [{ id: 'date', n: 2 }] }, 'cafe'),
      MP.placeSubs({ category: '카페', tags: [{ id: 'outlet', n: 2 }] }, 'cafe'), MP.placeSubs({ category: '카페', tags: [{ id: 'outlet', n: 2 }, { id: 'quiet', n: 3 }] }, 'cafe')],
    [[], ['date'], [], ['study']]);
  eq('  아무 근거 없는 가게는 어느 하위 칩에도 안 든다(지어내지 않는다)', [MP.placeSubs({ category: '음식점' }, 'food'), MP.placeSubs({}, 'bar')], [[], []]);

  /* ⑤ 학생 의견 비중(결정 5) · 성인만(결정 3) */
  eq('학생 의견 비중: 5명 미만 0 · 5명 50% · 20명 이상 90%', [MP.studentWeight(4), MP.studentWeight(5), MP.studentWeight(20), MP.studentWeight(99)], [0, 0.5, 0.9, 0.9]);
  const now = new Date('2026-11-29');
  eq('성인 판정: 출생 연도를 모르면 성인이 아니다 · 연 나이 19', [MP.isAdult({}, now), MP.isAdult({ birthYear: 2007 }, now), MP.isAdult({ birthYear: 2008 }, now)], [false, true, false]);
  eq('  술집은 성인이 아니면 잠긴다 · 카페·맛집은 열린다', MP.catsFor({ birthYear: 2010 }, now).map((c) => [c.key, c.locked]), [['cafe', false], ['food', false], ['bar', true]]);

  /* ⑥ 로봇 순수 함수 */
  eq('로봇: 지역 검색 좌표(WGS84×1e7) → 위도·경도 · 옛 카텍·국내 밖은 버린다',
    [R.toLatLng('1270621767', '376323450'), R.toLatLng('314000', '552000'), R.toLatLng('1400000000', '376323450')], [{ lat: 37.632345, lng: 127.062177 }, null, null]);
  eq('  동 이름: 숫자 붙은 「○가」만(종로3가) · 아무 「…가」는 동이 아니다(11-30 「기차가 쪽」)', [R.dongOf('서울 종로구 종로3가 10'), R.dongOf('서울 노원구 화랑로 기차가 1')], ['종로3가', '']);
  eq('  데이트 꼬리표: 「분위기 좋아요」만으로는 안 붙는다 · 데이트·커플을 직접 말한 글만(11-30 첫 수집에서 술집 76%가 데이트)',
    [tagIds([post('a', '분위기 좋아요'), post('b', '분위기가 좋고 음악도 좋음')], 'bar').includes('date'), tagIds([post('a', '데이트하기 좋아요'), post('b', '커플이 많아요')], 'bar').includes('date')], [false, true]);
  const gi = (t, lat) => ({ title: t, category: '대학교', mapx: '1270000000', mapy: String(Math.round(lat * 1e7)) });
  eq('  정문 고르기: 이름이 같은 곳 먼저 · 학교 이름에 캠퍼스가 없으면 「○○캠퍼스」를 집지 않는다(11-30 상명대 → 천안캠퍼스)',
    [R.pickGate([gi('상명대학교 천안캠퍼스', 36.8), gi('상명대학교', 37.6)], '상명대학교').title, R.pickGate([gi('상명대학교 천안캠퍼스', 36.8)], '상명대학교'), R.pickGate([gi('연세대학교 미래캠퍼스', 37.28)], '연세대학교 미래캠퍼스').title],
    ['상명대학교', null, '연세대학교 미래캠퍼스']);
  eq('  정문 고르기: 대학원·병원 같은 건물은 정문이 아니다 · 캠퍼스 이름뿐인 학교는 본교 이름(gateQuery)으로 찾는다(11-30 영남대·충남대)',
    [R.pickGate([gi('영남대학교경영대학원', 35.84), gi('영남대학교병원', 35.84)], '영남대학교'), R.pickGate([gi('충남대학교병원', 36.3), gi('충남대학교 대덕캠퍼스', 36.36)], '충남대학교 대덕캠퍼스').title],
    [null, '충남대학교 대덕캠퍼스']);
  eq('  캠퍼스 이름뿐이면 기본은 안 고르고(지난 정문을 먼저 쓴다) · 그것도 없을 때만 건물 아닌 첫 캠퍼스(12-01 홍대·서울대 등)',
    [R.pickGate([gi('서울대학교병원', 37.58), gi('서울대학교 관악캠퍼스', 37.46)], '서울대학교'), R.pickGate([gi('서울대학교병원', 37.58), gi('서울대학교 관악캠퍼스', 37.46)], '서울대학교', { allowCampus: true }).title],
    [null, '서울대학교 관악캠퍼스']);
  /* 12-02 넷째 실행: 방송대 → 「평택학생회」(경기 평택) · 정문이 있을 동네(map-config.json gateArea)를 적은 학교는 그 주소만 정문 */
  const ga = (t, addr) => ({ ...gi(t, 37.5), address: addr });
  eq('  정문 동네(gateArea): 주소에 그 동네가 없으면 정문이 아니다 · 있으면 고른다 · 학생회도 건물 · 로봇은 동네를 설정에서 읽고 리포트에 정문 이름을 적는다',
    [R.pickGate([ga('한국방송통신대학교 평택캠퍼스', '경기도 평택시 통복동 38-1')], '한국방송통신대학교', { allowCampus: true, area: '종로구' }),
     R.pickGate([ga('한국방송통신대학교 평택캠퍼스', '경기도 평택시 통복동'), ga('한국방송통신대학교 서울캠퍼스', '서울특별시 종로구 동숭동 169')], '한국방송통신대학교', { allowCampus: true, area: '종로구' }).title,
     R.isBuildingName('한국방송통신대학교 평택학생회'),
     /gateArea/.test(read("collector/map-collect.mjs")) && /정문 「\$\{f\.gate\.name/.test(read("collector/map-collect.mjs"))],
    [null, '한국방송통신대학교 서울캠퍼스', true, true]);
  /* 12-02 다섯째 실행: 방송대가 종로구 안에서 정문을 못 찾았는데 무엇을 받았는지 몰랐다 — 검색어를 차례로 · 받은 결과를 남긴다 */
  if (typeof R.findGate === 'function') {
    const fake = (tbl) => async (_k, q) => ({ items: tbl[q] || [] });
    const f1 = await R.findGate(fake({ A: [ga('한국방송통신대학교 평택캠퍼스', '경기도 평택시 통복동')], B: [ga('한국방송통신대학교', '서울특별시 종로구 동숭동 169')] }), ['A', 'B'], { area: '종로구' });
    const f2 = await R.findGate(fake({ A: [ga('한국방송통신대학교 평택캠퍼스', '경기도 평택시 통복동')] }), ['A'], { area: '종로구', prevGate: { name: '한국방송통신대학교 평택학생회', address: '경기도 평택시', lat: 37, lng: 127 } });
    eq('  정문 찾기: 첫 검색어에서 동네 밖이면 다음 검색어 · 못 찾으면 받은 결과(이름·주소)를 남기고 동네 밖 지난 정문은 안 쓴다 · 리포트에 받은 결과',
      [f1.gate && f1.gate.name, f2.gate, f2.seen, /받은 결과: \$\{seenGate/.test(read('collector/map-collect.mjs'))],
      ['한국방송통신대학교', null, ['한국방송통신대학교 평택캠퍼스(경기도 평택시 통복동)'], true]);
    /* 12-02 여섯째 실행 실측: 본부가 「국립 한국방송통신대학교」 — 앞의 「국립」을 떼면 학교 이름과 같다 · 분류가 대학이 아니어도 이름이 같으면 정문 · 주차장은 아니다 */
    const real = [{ title: '국립 한국방송통신대학교주차장', category: '주차장', address: '서울특별시 종로구 동숭동 1', mapx: '1270020000', mapy: '375790000' },
      { title: '한국방송통신대학교 별관', category: '대학교', address: '서울특별시 종로구 이화동 1', mapx: '1270030000', mapy: '375780000' },
      { title: '국립 한국방송통신대학교', category: '교육,학문>교육기관', address: '서울특별시 종로구 동숭동 169', mapx: '1270028000', mapy: '375791000' }];
    const f3 = await R.findGate(fake({ Q: real }), ['Q'], { area: '종로구', school: '한국방송통신대학교' });
    eq('  정문 찾기: 「국립 ○○대학교」는 ○○대학교와 같은 이름 · 분류가 달라도 이름이 같으면 정문 · 주차장·별관은 아니다(방송대 실측)', f3.gate && f3.gate.name, '국립 한국방송통신대학교');
  } else eq('  정문 찾기 함수(findGate)가 있다', false, true);
  eq('  역 이름 · 동 이름', [R.stationName('<b>공릉역</b> 7호선'), R.dongOf('서울특별시 노원구 공릉동 172')], ['공릉역', '공릉동']);
  const gate = { lat: 37.6323, lng: 127.0772 };
  const zones = [{ id: 'gate', ...gate }, { id: 'st:공릉역', name: '공릉역', lat: 37.6255, lng: 127.0729 }];
  eq('  구역: 정문 400m 안 「정문 앞」 · 역 900m 안 그 역 · 그 밖 동 이름',
    [R.assignZone({ lat: 37.6330, lng: 127.0770 }, gate, zones), R.assignZone({ lat: 37.6250, lng: 127.0735 }, gate, zones), R.assignZone({ lat: 37.6500, lng: 127.0500, address: '서울 노원구 상계동 1' }, gate, zones)],
    ['gate', 'st:공릉역', 'dong:상계동']);
  eq('  파일 이름은 앱과 같은 함수(match-engine mapFileFor)', [typeof ME.mapFileFor, ME.mapFileFor('홍익대학교') === `data/map/${ME.noticeFileKey('홍익대학교')}.json`], ['function', true]);

  /* ⑦ 로봇 끝까지(가짜 검색) — 파일 모양 · 근거 없는 꼬리표 0 · 글 전문을 남기지 않는다 · 0곳이면 옛 파일을 덮지 않는다 · 열쇠 없으면 꺼짐 */
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'map-gate-'));
  fs.mkdirSync(path.join(tmp, 'collector'), { recursive: true });
  fs.writeFileSync(path.join(tmp, 'collector/map-config.json'), JSON.stringify({ enabled: true, schools: ['홍익대학교'], refreshDays: 7, searchMax: 2000, alias: { 홍익대학교: '홍대' } }));
  const ll = (lat, lng) => ({ mapx: String(Math.round(lng * 1e7)), mapy: String(Math.round(lat * 1e7)) });
  const shops = Array.from({ length: 13 }, (_, i) => ({ title: `<b>가게${i}</b> 카페`, category: '카페,디저트>카페', description: i === 0 ? '<b>수제 케이크</b>와 &amp; 베이커리' : '', roadAddress: `서울 마포구 서교동 ${i}`, link: '', telephone: '', ...ll(37.5510 + i * 0.0004, 126.9230) }));
  let turn = 0;
  const fakeFetch = async (url) => {
    const u = new URL(url); const kind = u.pathname.split('/').pop(); const qy = u.searchParams.get('query');
    const json = (o) => ({ ok: true, json: async () => o });
    if (kind === 'local') {
      if (qy === '홍익대학교') return json({ items: [{ title: '홍익대학교', category: '대학교', ...ll(37.5509, 126.9255) }] });
      if (/지하철역/.test(qy)) return json({ items: [{ title: '홍대입구역 2호선', category: '지하철,전철', ...ll(37.5572, 126.9245) }] });
      if (/ 카페$|스터디카페|카공|디저트카페|24시 카페/.test(qy)) { turn += 1; return json({ items: [0, 1, 2, 3, 4].map((j) => shops[(turn * 3 + j) % shops.length]) }); }
      return json({ items: [] });
    }
    const n = Number((/가게(\d+)/.exec(qy) || [])[1]);
    if (kind === 'blog' && Number.isFinite(n)) return json({ total: 100 - n, items: [
      { title: 'x', description: '콘센트 많고 늦게까지 해요 '.repeat(n % 2 ? 1 : 15), link: `https://blog/${n}/1`, postdate: '20261001' },
      { title: 'y', description: '콘센트 자리 넉넉', link: `https://blog/${n}/2`, postdate: '20250101' }] });
    return json({ total: 0, items: [] });
  };
  const env = { NAVER_CLIENT_ID: 'x', NAVER_CLIENT_SECRET: 'y', MAP_COLLECT_MS: '600000', MAP_SEARCH_GAP_MS: '0' };
  const r1 = await R.runMap({ root: tmp, today: '2026-11-29', fetchImpl: fakeFetch, env, log: () => {} });
  if (process.env.MAP_GATE_DEBUG) console.log(r1.report.join("\n"));
  const rel = ME.mapFileFor('홍익대학교');
  const doc = JSON.parse(fs.readFileSync(path.join(tmp, rel), 'utf8'));
  const cafes = doc.cats.cafe;
  eq('로봇 끝까지: 학교 파일을 쓰고 카페 상위 10곳만 top · 후보가 없는 맛집·술집은 비어 있다 · 과팅 갈래 없음',
    [r1.wrote, cafes.filter((p) => p.top).length, doc.cats.food.length, doc.cats.bar.length, 'meet' in doc.cats], [[rel], 10, 0, 0, false]);
  eq('  모든 꼬리표에 근거 2건 이상 · 발췌 80자 이하 · 글 전문(posts)·내부 열쇠(key)는 파일에 없다',
    [cafes.every((p) => p.tags.every((t) => t.n >= MP.MIN_EVIDENCE && t.q.every((x) => x.text.length <= 80))), cafes.some((p) => 'posts' in p || 'key' in p)], [true, false]);
  const g0 = cafes.find((p) => p.name === '가게0 카페');
  eq('  가게 설명란(네이버가 준 값)을 태그를 걷어 저장 · 그 말로 하위 칩(케이크·베이커리 → 유명디저트)', [g0 && g0.desc, g0 && MP.placeSubs(g0, 'cafe').includes('dessert')], ['수제 케이크와 & 베이커리', true]);
  eq('  구역·정문 좌표가 있다 · 색인 파일', [doc.gate.lat > 37, doc.zones.some((z) => z.id === 'st:홍대입구역'), fs.existsSync(path.join(tmp, 'data/map/index.json'))], [true, true, true]);
  const before = fs.readFileSync(path.join(tmp, rel), 'utf8');
  const r401 = await R.runMap({ root: tmp, today: '2026-12-09', all: true, fetchImpl: async () => ({ ok: false, status: 401, json: async () => ({}) }), env, log: () => {} });
  eq('  검색이 막힌 날(0곳)은 옛 파일을 덮지 않는다', fs.readFileSync(path.join(tmp, rel), 'utf8'), before);
  eq('  열쇠 점검: 종류마다 한 번 물어 응답을 적고, 지역 검색이 막히면 학교를 돌지 않는다(헛검색 없음)',
    [r401.stats.calls, r401.report.some((l) => /^열쇠 점검: local ❌ 응답 401/.test(l)), r401.report.some((l) => /🙋 지역 검색\(local\)이 막혀/.test(l))], [R.PROBE_KINDS.length, true, true]);
  /* 블로그 검색이 막힌 열쇠(NAVER API HUB 검색 목록에 블로그가 없다는 안내 · 11-30) — 웹문서 검색으로 리뷰 글을 대신 받는다 */
  const tmp2 = fs.mkdtempSync(path.join(os.tmpdir(), 'map-gate-web-'));
  fs.mkdirSync(path.join(tmp2, 'collector'), { recursive: true });
  fs.copyFileSync(path.join(tmp, 'collector/map-config.json'), path.join(tmp2, 'collector/map-config.json'));
  turn = 0;
  const noBlog = async (url) => {
    const u = new URL(url), kind = u.pathname.split('/').pop();
    if (kind === 'blog') return { ok: false, status: 401, json: async () => ({}) };
    if (kind === 'webkr') { u.pathname = u.pathname.replace(/webkr$/, 'blog'); return fakeFetch(u.toString()); }
    return fakeFetch(url);
  };
  const rw = await R.runMap({ root: tmp2, today: '2026-11-29', fetchImpl: noBlog, env, log: () => {} });
  const dw = JSON.parse(fs.readFileSync(path.join(tmp2, rel), 'utf8'));
  const srcs = new Set(dw.cats.cafe.flatMap((p) => p.tags.flatMap((t) => t.q.map((x) => x.src))));
  eq('  블로그 검색이 막히면 웹문서 검색으로 리뷰 글을 받아 꼬리표가 붙는다 · 리포트에 그렇게 적는다',
    [dw.cats.cafe.some((p) => p.tags.length > 0), srcs.has('웹문서'), srcs.has('블로그'), rw.report.some((l) => /웹문서 검색으로 대신/.test(l))], [true, true, false, true]);
  fs.rmSync(tmp2, { recursive: true, force: true });
  /* 0곳이면 까닭을 리포트에(11-30 연세대 원주·동국대 경주) — 가게가 범위 밖이면 그렇게 적는다 · 설정 radius 로 넓히면 잡힌다 */
  const tmp3 = fs.mkdtempSync(path.join(os.tmpdir(), 'map-gate-far-'));
  fs.mkdirSync(path.join(tmp3, 'collector'), { recursive: true });
  const farFetch = async (url) => {
    const u = new URL(url), kind = u.pathname.split('/').pop(), qy = u.searchParams.get('query');
    const json = (o) => ({ ok: true, json: async () => o });
    if (kind === 'local') {
      if (qy === '홍익대학교') return json({ items: [{ title: '홍익대학교', category: '대학교', ...ll(37.5509, 126.9255) }] });
      if (/카페/.test(qy)) return json({ items: [{ title: '먼카페', category: '카페,디저트>카페', roadAddress: '어딘가 1', ...ll(37.5509 + 0.03, 126.9255) }] });
      return json({ items: [] });
    }
    return json({ total: 0, items: [] });
  };
  const cfgFar = (radius) => fs.writeFileSync(path.join(tmp3, 'collector/map-config.json'), JSON.stringify({ enabled: true, schools: ['홍익대학교'], refreshDays: 7, searchMax: 2000, alias: {}, radius }));
  cfgFar({});
  const rf = await R.runMap({ root: tmp3, today: '2026-11-29', fetchImpl: farFetch, env, log: () => {} });
  cfgFar({ 홍익대학교: 5000 });
  const rf2 = await R.runMap({ root: tmp3, today: '2026-11-29', all: true, fetchImpl: farFetch, env, log: () => {} });
  eq('  0곳이면 까닭을 적는다(정문 · 범위 밖 수) · 설정 radius 로 넓히면 그 가게가 잡힌다',
    [rf.report.some((l) => /후보 없음 — 정문 「홍익대학교」.*범위\(2500m\) 밖 [1-9]/.test(l)), rf2.wrote.length], [true, 1]);
  fs.rmSync(tmp3, { recursive: true, force: true });
  const off = await R.runMap({ root: tmp, today: '2026-12-09', fetchImpl: fakeFetch, env: {}, dry: true, log: () => {} });
  eq('  열쇠가 없으면 꺼짐(검색하지 않는다)', off.report.some((l) => /열쇠 없음/.test(l)), true);
  /* 정문 검색이 캠퍼스 이름뿐·빈 날 — 지난 파일의 정문을 이어 써서 학교를 비우지 않는다(12-01 홍대 등) */
  turn = 0;
  const noGate = async (url) => { const u = new URL(url); if (u.pathname.endsWith('/local') && u.searchParams.get('query') === '홍익대학교') return { ok: true, json: async () => ({ items: [] }) }; return fakeFetch(url); };
  const rg = await R.runMap({ root: tmp, today: '2026-12-20', all: true, fetchImpl: noGate, env, log: () => {} });
  eq('  정문 검색이 비어도 지난 파일의 정문으로 다시 모은다', [rg.wrote, JSON.parse(fs.readFileSync(path.join(tmp, rel), 'utf8')).gate.name], [[rel], '홍익대학교']);

  /* ⑧ 앱·지도 페이지 연결 */
  const html = read('index.html'), sw = read('sw.js'), cm = read('campus-map.js'), mh = read('map.html'), app = require('./app-source.cjs').appSource();
  const at = (s) => html.indexOf(`src="${s}"`);
  /* 11-29 개발자 지시 "우리학교 주변 누르면 지도가 딱 뜨고 … 처음부터 보이게 하지 말고" — 홈엔 그림 칸 하나 · 갈래·목록을 홈에 펼치지 않는다 */
  const live = read('app-live.js'), ev = read('app-events.js');
  eq('앱: 홈엔 그림 칸 「학교 주변」 하나(옛 홈 구역 #home-map 없음) · 누르면 지도 화면 · 규칙→설정→화면 차례로 app.js 뒤에 싣는다',
    [html.includes('id="home-map"'), /\{ go: 'map', name: '학교 주변'[^}]*map: true/.test(live), /if \(go === 'map'\) \{ if \(typeof openMapView === 'function'\) openMapView\(\); return; \}/.test(ev),
      /\.filter\(\(t\) => !t\.map \|\| \(typeof mapHomeReady === 'function' && mapHomeReady\(\)\)\)/.test(app),
      at('app.js') < at('map-places.js') && at('map-places.js') < at('map-config.js') && at('map-config.js') < at('campus-map.js')], [false, true, true, true, true]);
  /* 11-30 지시 — 「목록 보기·지도 크게」 단추 없이 판을 끌어 올리고 내린다(네이버 지도처럼) · 핀·묶음을 누르면 그 자리 가게 목록 */
  eq('  지도 화면: 「목록 보기·지도 크게」 단추 없음 · 판은 낮게·중간·높게 세 단계로 끈다 · 핀을 누르면 그 자리 목록(시트를 바로 열지 않는다)',
    [/목록 보기|지도 크게/.test(cm.replace(/\/\*[\s\S]*?\*\//g, '')), /const MAP_SNAPS = \['peek', 'half', 'full'\]/.test(cm), /addEventListener\('touchmove'/.test(cm), /mapView\.picked = ids;/.test(cm), /d\.type === 'pick' && typeof d\.id === 'string'\) openMapPlace/.test(cm)],
    [false, true, true, true, false]);
  /* 핀 묶기(11-30 지시 "지도 크기 키우면 모여있던 목록들이 위치에 맞게") — 규칙은 map-places.js clusterPoints 한 곳 · 지도 페이지가 불러 쓴다 */
  const pts = [{ id: 'a', x: 0, y: 0, rank: 1 }, { id: 'b', x: 20, y: 10, rank: 2 }, { id: 'c', x: 200, y: 0, rank: 3 }];
  const c1 = MP.clusterPoints(pts, 38), c2 = MP.clusterPoints(pts.map((q) => ({ ...q, x: q.x * 4, y: q.y * 4 })), 38);
  eq('  핀 묶기: 가까운 핀은 앞 순위 핀 자리로 묶이고 · 확대(화면 거리 4배)하면 풀린다 · 지도 페이지가 이 규칙을 싣는다',
    [c1.map((c) => c.members.map((m) => m.id)), c1[0].lead.id, c2.length, /<script src="map-places\.js"><\/script>[\s\S]*<script src="map-frame\.js">/.test(mh), /MapPlaces\.clusterPoints\(/.test(read('map-frame.js')), /addListener\(map, 'idle', render\)/.test(read('map-frame.js'))],
    [[['a', 'b'], ['c']], 'a', 3, true, true, true]);
  const csp = (h) => (/Content-Security-Policy" content="([^"]+)"/.exec(h) || [])[1] || '';
  eq('  🔴 앱 본체는 네이버 스크립트를 허용하지 않는다(script-src \'self\') · 지도 페이지에만 허용', [/script-src 'self';/.test(csp(html)), /naver/.test(csp(html)), /script-src 'self' https:\/\/oapi\.map\.naver\.com/.test(csp(mh))], [true, false, true]);
  eq('  지도 페이지는 Referer 를 끄지 않는다(네이버가 서비스 URL 을 Referer 로 확인)', /name="referrer" content="no-referrer"/.test(mh), false);
  eq('  🔴 화면이 로봇 특징을 「학생 리뷰」·「후기」라 부르지 않는다 · 「리뷰 n건에서 모은 특징」', [/학생 ?리뷰|재학생 리뷰|후기/.test(cm), /에서 모은 특징/.test(cm)], [false, true]);
  eq('  홈을 그릴 때 부른다 · 지도는 같은 출처의 말만 듣는다', [/renderHomeMap\(\)/.test(app), /e\.origin !== MAP_FRAME_ORIGIN/.test(cm), /e\.origin !== ORIGIN/.test(read('map-frame.js'))], [true, true, true]);
  { /* 12-01 지시 — 지도 위엔 순위가 없다(네이버처럼 겹친 곳은 숫자만 · 한 곳은 같은 핀) · 순위는 목록·시트에만 */
    const mf = read('map-frame.js');
    const body = mf.slice(mf.indexOf('function render()'), mf.indexOf('function place('));
    eq('  지도 표식에 순위 글자가 없다 · 묶음은 숫자만 · 한 곳은 같은 핀', [/el\([^;]*rank|String\([^)]*rank|textContent[^;]*rank/.test(body), /members\.length \+ '곳'\)|String\(n\) \+/.test(body), /el\('clu'[^;]*String\(n\)\)/.test(body), /lead\.top/.test(body), /el\('pin'/.test(body)], [false, false, true, false, true]);
  }
  { /* 12-01 「저 기능에서 오류 나는 부분」 — 진짜 브라우저 + 가짜 네이버 스크립트로 눌러 보고 찾은 넷 */
    const mf = read('map-frame.js'), cm2 = read('campus-map.js'), mh2 = read('map.html');
    const opener = cm2.slice(cm2.indexOf('function openMapPlace('), cm2.indexOf('/* 누름'));
    eq('  카드를 눌러도 확대해 둔 지도가 처음 자리로 튀지 않는다(keepView 를 먼저)', /keepView = true;[\s\S]*mapSendToFrame\(id[,)]/.test(opener), true);
    /* 12-05 지시 「카페 정보 누르면 카페 위치 지도에서 확대해서」 — 카드에서 온 한 곳은 그 자리로 확대(이름이 보이는 만큼) · 시트에 안 가리게 위로 */
    eq('  카드를 누르면 지도가 그 가게로 확대한다 — 앱은 zoomTo 를 보내고 지도는 LABEL_ZOOM 까지 확대 + 그 자리 가운데 + 위로 밀기',
      [/mapSendToFrame\(id, \{ zoomTo: true \}\)/.test(opener), /if \(one && d\.zoomTo\)[\s\S]{0,400}setZoom\(Math\.max\(map\.getZoom\(\), LABEL_ZOOM\)\)[\s\S]{0,120}setCenter\(to\)[\s\S]{0,160}panBy/.test(mf)], [true, true]);
    eq('  지도 쪽은 keepView + 한 곳이면 화면 밖일 때만 옮긴다', /if \(d\.keepView\)[\s\S]*hasLatLng/.test(mf), true);
    eq('  지도를 못 띄우면(인증 실패·스크립트 못 받음) 빈 칸 대신 알리고 목록을 올린다', [/d\.type === 'error'\) mapFrameFailed\(true\)/.test(cm2), /mapSetSnap\('half'\)/.test(cm2.slice(cm2.indexOf('function mapFrameFailed'))), /type: 'error'/.test(mf)], [true, true, true]);
    eq('  이름표는 겹치지 않을 때만 붙인다', [/labeled\[c\.lead\.id\]/.test(mf), /taken\.some/.test(mf)], [true, true]);
    eq('  map.html 의 meta CSP 에 frame-ancestors 가 없다(meta 에선 무시되고 콘솔 오류만 낸다)', /frame-ancestors/.test(mh2.replace(/<!--[\s\S]*?-->/g, '')), false);
  }
  { /* 12-01 「정보 더 수집해서 더 많은 정보들이 뜨게」 — 가게 수·꼬리표를 늘리되 근거 규칙은 그대로 */
    const t2 = (txt, cat) => MP.extractTags([{ url: 'a', title: '', text: txt }, { url: 'b', title: '', text: txt }], cat).map((x) => x.id);
    eq('  새 꼬리표 — 친절·주차·반려동물·뷰·분위기 · 「불친절」「주차 불가」는 거꾸로 안 붙는다 · 「리뷰」는 뷰가 아니다',
      [t2('사장님이 친절하세요', 'cafe'), t2('직원이 불친절했다', 'cafe'), t2('주차장이 있어 편했다', 'food'), t2('주차는 불가해요', 'food'), t2('애견 동반 가능해요', 'cafe'), t2('리뷰 보고 갔어요', 'bar'), t2('루프탑 야경', 'bar'), t2('분위기 좋은 술집', 'bar')],
      [['kind'], [], ['parking'], [], ['pet'], [], ['view'], ['mood']]);
    const one = MP.extractTags([{ url: 'a', title: '', text: '정말 친절해요' }], 'cafe');
    eq('  새 꼬리표도 글 한 건으로는 안 붙는다', one, []);
    const sc = (tags) => MP.scorePlace({ reviews: {}, tags, dist: 100 }, { cat: 'cafe', asOf: '2026-12-01', popRank: 0.5 }).parts.fit;
    eq('  알림용(친절·주차·반려동물)은 순위 점수에 안 든다 · 카드·요약에선 뒤로', [sc([{ id: 'kind', n: 9 }, { id: 'parking', n: 5 }, { id: 'pet', n: 3 }]), sc([{ id: 'study', n: 2 }]) > 0,
      MP.cardTags([{ id: 'kind', n: 9 }, { id: 'wait', n: 5, note: true }, { id: 'study', n: 2 }]).map((t) => t.id), /^공부하기 좋고/.test(MP.summarize([{ id: 'kind', n: 9 }, { id: 'study', n: 2 }]))],
      [0, true, ['study', 'kind'], true]);
    eq('  갈래마다 검색어 12개 이상(지역 검색은 한 번에 5곳뿐) · 파일에 남기는 수 80', [MP.CATS.every((c) => c.queries.length >= 12 && new Set(c.queries).size === c.queries.length), MP.KEEP], [true, 80]);
    eq('  가게가 몰린 동네 이름으로 한 번 더 — 두 곳 이상 나온 동만 · 이미 쓴 이름은 빼고 많은 순',
      R.extraDongs([{ address: '서울 마포구 서교동 1' }, { address: '서울 마포구 서교동 2' }, { address: '서울 마포구 동교동 3' }, { address: '서울 마포구 동교동 4' }, { address: '서울 마포구 동교동 5' }, { address: '서울 마포구 합정동 6' }], ['서교동']), ['동교동']);
    eq('  줄어든 결과로 덮지 않는다(60% 미만) · 처음 파일은 그대로 쓴다', [R.shrankTooMuch(100, 59), R.shrankTooMuch(100, 60), R.shrankTooMuch(0, 3)], [true, false, false]);
    /* 규칙 판(COLLECT_V)이 바뀌면 날짜를 기다리지 않고 다시 모은다 · 같은 판이면 이레 동안 쉰다 */
    const stP = path.join(tmp, 'collector/map-state.json');
    const st = JSON.parse(fs.readFileSync(stP, 'utf8'));
    st.schools['홍익대학교'] = { ...st.schools['홍익대학교'], checkedAt: '2026-12-20', v: R.COLLECT_V - 1 };
    fs.writeFileSync(stP, JSON.stringify(st));
    const rv = await R.runMap({ root: tmp, today: '2026-12-21', fetchImpl: fakeFetch, env, log: () => {} });
    const rv2 = await R.runMap({ root: tmp, today: '2026-12-22', fetchImpl: fakeFetch, env, log: () => {} });
    eq('  규칙 판이 다르면 하루 만에도 다시 모으고 판을 적는다 · 같은 판이면 쉰다', [rv.wrote.length, JSON.parse(fs.readFileSync(stP, 'utf8')).schools['홍익대학교'].v, rv2.wrote.length], [1, R.COLLECT_V, 0]);
    const keep = fs.readFileSync(path.join(tmp, rel), 'utf8');
    const tiny = async (url) => { const u = new URL(url); const kind = u.pathname.split('/').pop(); const qy = u.searchParams.get('query');
      if (kind === 'local' && qy !== '홍익대학교' && !/지하철/.test(qy)) return { ok: true, json: async () => ({ items: [shops[0]] }) };
      return fakeFetch(url); };
    const rs = await R.runMap({ root: tmp, today: '2026-12-30', all: true, fetchImpl: tiny, env, log: () => {} });
    if (process.env.MAP_GATE_DEBUG) console.log(rs.report.join('\n'), keep.length);
    eq('  다시 모았는데 크게 줄었으면 옛 파일 그대로 · 리포트에 적는다', [fs.readFileSync(path.join(tmp, rel), 'utf8') === keep, /옛 파일 그대로/.test(rs.report.join('\n'))], [true, true]);
    const st3 = JSON.parse(fs.readFileSync(stP, 'utf8'));
    st3.schools['홍익대학교'].v = R.COLLECT_V - 1; st3.schools['홍익대학교'].triedAt = '2027-01-05';
    fs.writeFileSync(stP, JSON.stringify(st3));
    let asked = 0;
    const count = async (url) => { asked += 1; return fakeFetch(url); };
    await R.runMap({ root: tmp, today: '2027-01-05', fetchImpl: count, env, log: () => {} });
    const sameDay = asked;
    await R.runMap({ root: tmp, today: '2027-01-06', fetchImpl: count, env, log: () => {} });
    eq('  오늘 해 보고 못 쓴 학교는 같은 날 다시 두드리지 않는다 · 다음 날엔 다시', [sameDay <= 4, asked - sameDay > 4], [true, true]);
    /* 나란히 묻기 — 결과 차례는 넣은 차례 그대로 · 동시에 n 개까지만 · 시작 간격은 makeSearch 가 지킨다 */
    let live = 0, peak = 0;
    const po = await R.inPool([5, 1, 3, 2, 4], 2, async (x) => { live += 1; peak = Math.max(peak, live); await new Promise((r) => setTimeout(r, x * 3)); live -= 1; return x * 10; });
    eq('  나란히 묻기: 차례 그대로 · 동시에 n 개까지만 · 4개(초당 10번 아래 — 시작 간격 110ms)', [po, peak, R.SEARCH_PARALLEL], [[50, 10, 30, 20, 40], 2, 4]);
    /* 12-01 셋째 실행 — 하루 한도(429)가 차서 숭실대가 꼬리표 빈 파일로 덮이고 1,140번이 헛걸음 · 지난 정문이 「교육대학원」·「별관」으로 이어져 옴 */
    eq('  건물 이름은 정문이 아니다(교육대학원·법학전문대학원·별관) · 학교·캠퍼스 이름은 정문', ['인하대학교 교육대학원', '부산대학교 법학전문대학원', '한국방송통신대학교 별관', '인하대학교', '건국대학교 서울캠퍼스'].map(R.isBuildingName), [true, true, true, false, false]);
    /* 12-02 실행: 경기대 → 서울 「사회교육원」 · 방송대 → 「안양시학습관」 · 중앙대 → 「적십자간호대학」이 정문으로 뽑혔다 */
    eq('  딸린 기관(사회교육원·학습관·지역대학·간호대학)도 정문이 아니다 · 지역 이름이 든 학교·캠퍼스는 정문', ['경기대학교 사회교육원', '한국방송통신대학교 안양시학습관', '한국방송통신대학교 서울지역대학', '중앙대학교 적십자간호대학', '서울교육대학교', '경기대학교 수원캠퍼스'].map(R.isBuildingName), [true, true, true, true, false, false]);
    /* 12-02 둘째 실행: 부경대 → 「창의관」 — ○○관·○○홀로 끝나면 건물 */
    eq('  ○○관·○○홀로 끝나는 이름은 건물 · 캠퍼스·교정은 정문', ['부경대학교 창의관', '연세대학교 백주년기념관', '고려대학교 인촌기념홀', '부경대학교 대연캠퍼스', '가톨릭대학교 성심교정'].map(R.isBuildingName), [true, true, true, false, false]);
    eq('  한 학교 검색이 2% 넘게(그리고 5번 넘게) 실패하면 그 파일은 안 쓴다', [R.tooManyFails(800, 5), R.tooManyFails(800, 17), R.tooManyFails(100, 6), R.tooManyFails(800, 16)], [false, true, true, false]);
    const st4 = JSON.parse(fs.readFileSync(stP, 'utf8'));
    st4.schools['홍익대학교'] = { checkedAt: '2027-01-01', v: R.COLLECT_V - 1 };
    fs.writeFileSync(stP, JSON.stringify(st4));
    const before4 = fs.readFileSync(path.join(tmp, rel), 'utf8');
    let n429 = 0, okCalls = 0;
    const quota = async (url) => { const kind = new URL(url).pathname.split('/').pop();
      if (kind === 'blog' || kind === 'cafearticle') { if (okCalls++ < 6) return fakeFetch(url); n429 += 1; return { ok: false, status: 429, json: async () => ({}) }; }
      return fakeFetch(url); };
    const rq = await R.runMap({ root: tmp, today: '2027-01-10', fetchImpl: quota, env, log: () => {} });
    const rep4 = rq.report.join('\n');
    eq('  하루 한도(429 연달아)면 그 뒤로 묻지 않고 · 리뷰 글을 못 받은 학교는 옛 파일 그대로 · 리포트에 적는다',
      [n429 <= 2 * (R.QUOTA_429_RUN + R.SEARCH_PARALLEL), fs.readFileSync(path.join(tmp, rel), 'utf8') === before4, /하루 무료 한도/.test(rep4), /옛 파일 그대로/.test(rep4)], [true, true, true, true]);
    const sameGate = R.pickGate([{ title: '인하대학교 교육대학원', category: '대학교', mapx: '1266514060', mapy: '374513470' }], '인하대학교');
    eq('  검색이 건물만 주면 정문을 고르지 않는다', sameGate, null);
    fs.rmSync(tmp, { recursive: true, force: true });
  }
  eq('  서비스워커가 다섯 파일을 담는다', ['map-places.js', 'map-config.js', 'campus-map.js', 'map.html', 'map-frame.js'].every((f) => sw.includes(`'${f}'`)), true);
  eq('  학생 화면 스위치(enabled)가 있고 화면이 그것을 본다 — 개발자 승인 전엔 false', [/enabled:/.test(read('map-config.js')), /if \(!mapEnabled\(\)\) return;/.test(cm), /return mapEnabled\(\) && /.test(cm)], [true, true, true]);
  eq('  지도 Client ID 자리가 있다(비면 지도 칸 없이 목록만 · Secret 은 두지 않는다)', [/naverClientId/.test(read('map-config.js')), /secret/i.test(read('map-config.js').replace(/Client Secret 은 여기 넣지 않는다/, ''))], [true, false]);

  /* ⑨ 워크플로 — push-to-run 은 branches · 배포 감시 목록 · 라이브 점검 */
  const wf = read('.github/workflows/map-collect.yml');
  /* 🔴 한 줄짜리 값(run: …·name: …) 안의 「콜론+빈칸」은 YAML 을 통째로 깨뜨린다 — GitHub 이 작업 0개로 실패시킨다(2026-11-29 첫 push).
     따옴표로 감싼 값·블록(|)·${{ }} 식 안은 괜찮다 */
  const yamlBad = wf.split('\n').map((l, i) => [i + 1, l]).filter(([, l]) => {
    const m = /^\s*(?:-\s+)?[\w-]+:\s+(.+)$/.exec(l);
    if (!m || /^\s*#/.test(l)) return false;
    const v = m[1].replace(/\$\{\{[\s\S]*?\}\}/g, '').replace(/\s+#.*$/, '');
    if (/^['"[{|>]/.test(v.trim())) return false;
    return /:\s/.test(v);
  }).map(([n]) => n);
  eq('워크플로: 한 줄 값 안에 「콜론+빈칸」이 없다(YAML 이 깨진다)', yamlBad, []);
  eq('워크플로: push-to-run 에 branches · timeout · 저장 전 관문 · 배포 감시·라이브 점검에 들어 있다',
    [/push:\s*\n\s*#[^\n]*\n\s*branches: \['claude\/nice-heisenberg-WESq5'\]/.test(wf), /timeout-minutes: \d+/.test(wf), /node verify\/test-collector\.mjs/.test(wf),
      read('.github/workflows/deploy-sync.yml').includes("'학생지도 가게 수집'"), /M\.mapFileFor\(/.test(read('.github/workflows/check-live.yml'))], [true, true, true, true, true]);

  /* ⑩ 실데이터 모양 — 있는 파일만(개수·이름은 단정하지 않는다) */
  const dir = path.join(ROOT, 'data/map');
  const files = fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => /^n[0-9a-z]+\.json$/.test(f)) : [];
  const bad = [];
  for (const f of files) {
    const d = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
    for (const c of MP.CATS) {
      const rows = (d.cats || {})[c.key] || [];
      if (rows.filter((p) => p.top).length > MP.TOPN) bad.push(`${f} ${c.key}: 상위가 ${MP.TOPN}곳 넘음`);
      for (const p of rows) for (const t of p.tags || []) if (!(t.n >= MP.MIN_EVIDENCE) || !(t.q || []).length) bad.push(`${f} ${p.name}: 「${t.t}」 근거 부족`);
    }
  }
  eq(`실데이터(${files.length}개 파일): 꼬리표마다 근거 2건 이상 · 상위는 갈래마다 10곳 이하`, bad.slice(0, 5), []);
}
