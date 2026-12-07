/* ============================================================
   학생지도 — 홈 그림 칸 「학교 주변」 → 지도 화면 · 가게 시트 (2026-11-29 개발자 지시)
   ------------------------------------------------------------
   계획서 docs/designs/student-map-plan.md · 결정 1~7 은 전부 추천안 A(11-29 "전부 추천안으로 진행해").
   화면 모양(11-29 개발자 지시 "우리학교 주변 누르면 지도가 딱 뜨고 … 처음부터 보이게 하지 말고"):
     홈에는 그림 칸 하나(HERO_TILES 의 go:'map')만 — 갈래·목록을 홈에 펼쳐 두지 않는다.
     누르면 지도 화면이 가득 뜬다 — 위: 뒤로 + 갈래 칩(카페·맛집·술집 — 11-29 「과팅 장소」를 빼고 「맛집」) + 하위 칩(11-30) · 가운데: 지도(상위 10곳 번호 핀) ·
     아래: 접힌 목록 판(머리 + 1위 카드 하나) → 머리를 누르면 펼쳐져 구역 칩 + 가게 카드 전부.
     카드·핀을 누르면 가게 시트(리뷰에서 모은 특징 → 기본 정보) — 내리면 지도 화면으로 돌아온다.
   데이터 — data/map/<학교키>.json (로봇 collector/map-collect.mjs · 이름은 match-engine mapFileFor) · 규칙은 map-places.js 한 곳.

   🔴 네이버 지도 스크립트는 이 화면(앱 본체)에 싣지 않는다 — 앱은 script-src 'self' 로 수집한 글에 섞인 코드를 막는다(결정 2).
      지도는 map.html(그 페이지에만 네이버 주소 허용)을 iframe 으로 띄우고 postMessage 로만 주고받는다(같은 출처만).
      열쇠(map-config.js naverClientId)가 비면 지도 칸이 비고 목록 판이 펼쳐진 채로 뜬다.
   🔴 학생 화면 스위치(map-config.js enabled) — 개발자 승인 전까지 false: 그림 칸도 없고 파일도 받지 않는다.
   🔴 술집은 성인 프로필만(결정 3 · MapPlaces.isAdult — 출생 연도를 모르면 안 보인다).
   🔴 로봇이 모은 특징을 학생이 쓴 글처럼 부르지 않는다(결정 1) — 「리뷰 n건에서 모은 특징」 · 목록 판 「공개 리뷰 글로 매긴 순서예요」(재학생 평가가 아니라는 한 줄 · 계획서 5·7절).
      재학생 의견 절은 의견 기능이 생기면 시트 맨 앞에 그린다 — 그 전엔 칸 없음(12-07 안내 글 정리 · 11-07 「칸 자체를 없애기」 · 빈 절을 되살리지 말 것).
   의존 — app.js($·esc·toast·state·cardShellHtml·safeUrl·openSheetShell·sheetBack·rerenderVisible) · map-places.js · map-config.js · match-engine.js(mapFileFor).
   ============================================================ */
let mapDoc = null;            // 받은 학교 파일 (못 받았으면 null)
let mapFileLoaded = null;     // 받은(또는 받으려 한) 파일 이름
/* snap — 아래 판 높이 단계(peek 낮게 · half 중간 · full 높게 · 11-30 지시 "목록에서 스크롤 좀 올리면 바로 따라 올라오게") · picked — 지도에서 누른 핀·묶음의 가게 id(그 자리 목록만) */
let mapView = { cat: 'cafe', sub: '', zone: '', snap: 'peek', picked: null };
const MAP_FRAME_ORIGIN = location.origin;

/* 학생 화면 스위치 — 개발자 승인 전까지 꺼 둔다(map-config.js enabled) */
function mapEnabled() { return typeof MAP_CONFIG !== 'undefined' && !!(MAP_CONFIG && MAP_CONFIG.enabled); }
function mapConfigured() { return typeof MAP_CONFIG !== 'undefined' && !!(MAP_CONFIG && MAP_CONFIG.naverClientId); }

/* 학교가 정해지거나 바뀌면 그 학교 파일을 받는다 — 404 면 조용히 그림 칸을 안 그린다(지도가 없는 학교) */
function loadMapIfSchoolChanged() {
  if (!mapEnabled()) return;
  const p = state.profile;
  const file = p && p.school && typeof mapFileFor === 'function' ? mapFileFor(p.school) : null;
  if (file === mapFileLoaded) return;
  mapFileLoaded = file;
  mapDoc = null;
  if (!file) return;
  fetch(file, { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)).catch(() => null).then((d) => {
    if (mapFileLoaded !== file) return;   // 늦게 온 옛 학교 것은 버린다
    mapDoc = d && d.cats ? d : null;
    if (mapDoc && typeof rerenderVisible === 'function') rerenderVisible();   // 홈 그림 칸에 「학교 주변」이 생긴다
  });
}

function mapPlaces(cat) { return (mapDoc && mapDoc.cats && mapDoc.cats[cat]) || []; }
function mapZoneName(id) {
  const z = ((mapDoc && mapDoc.zones) || []).find((x) => x.id === id);
  return z ? z.name : '';
}
function mapCats() { return MapPlaces.catsFor(state.profile); }

/* 홈 그림 칸 「학교 주변」을 그릴까 — 스위치가 켜져 있고 그 학교 가게가 한 곳이라도 있을 때만(renderHome 의 HERO_TILES 걸러내기) */
function mapHomeReady() {
  return mapEnabled() && !!state.profile && !!mapDoc && MapPlaces.CATS.some((c) => mapPlaces(c.key).length);
}
/* renderHome 이 부른다 — 파일만 챙긴다(홈에 그리는 것은 그림 칸 하나뿐) */
function renderHomeMap() { if (state.profile) loadMapIfSchoolChanged(); }

/* 가게 카드 — 공고 카드와 한 벌(cardShellHtml). 윗줄: 갈래 칩 · 구역 · 순위(상위 10곳) / 이름 / 아랫줄: 특징 꼬리표 · 정문 거리 */
function mapCardHtml(pl, cat, rank) {
  const label = (MapPlaces.CAT_BY_KEY[cat] || {}).label || '';
  const tags = MapPlaces.cardTags(pl.tags).slice(0, 3).map((t) => t.t);   // 알림용 꼬리표(친절·주차·반려동물)는 뒤로
  return cardShellHtml({
    attrs: `type="button" data-map-place="${esc(pl.id)}"`,
    chip: `<span class="badge badge-kind">${esc(label)}</span>`,
    org: mapZoneName(pl.zone),
    badge: rank && rank <= MapPlaces.TOPN ? `<span class="badge badge-map-rank">${esc(String(rank))}위</span>` : '',
    name: pl.name,
    foot: tags.length ? tags.join(' · ') : (MapPlaces.reviewCount(pl) ? `리뷰 글 ${MapPlaces.reviewCount(pl)}건` : ''),
    footKnown: true,
    due: pl.dist != null ? `정문 ${MapPlaces.meters(pl.dist)}` : '',
  });
}

/* 지도 화면 — 그릇은 처음 열 때 한 번 만든다(index.html 을 늘리지 않는다) */
function mapViewEl() {
  let el = document.getElementById('map-view');
  if (el) return el;
  el = document.createElement('div');
  el.id = 'map-view';
  el.className = 'map-view';
  el.hidden = true;
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-label', '우리 학교 주변');
  document.body.appendChild(el);
  return el;
}
/* 갈래 칩 그림 — 직접 그린 SVG(이모지 금지 · ui-tone) · 글자색을 따른다 */
const MAP_CAT_ICON = {
  cafe: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 9h11v5a5 5 0 01-5 5h-1a5 5 0 01-5-5z" fill="none" stroke="currentColor" stroke-width="1.9"/><path d="M16 10.5h1.5a2.5 2.5 0 010 5H16" fill="none" stroke="currentColor" stroke-width="1.9"/><path d="M9 3.5c0 1.2 1 1.6 1 2.8M12.5 3.5c0 1.2 1 1.6 1 2.8" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>',
  food: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3.5 12h17a8.5 8.5 0 01-17 0z" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"/><path d="M14 4l5 6M17.5 3.5L20 9" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>',
  bar: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 4h12l-1.4 6.5A4.7 4.7 0 0112 14.2a4.7 4.7 0 01-4.6-3.7z" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"/><path d="M12 14.2V20M8.5 20h7" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/></svg>',
};
/* 위 갈래 칩 — 다른 지도 앱(구글 지도의 떠 있는 갈래 칩)처럼 그림 + 이름의 흰 알약 · 고른 것은 잉크로 채움.
   하위 칩은 위에 두지 않고 아래 목록 판 맨 위에(구글 지도의 결과 판 안 거르기 · 11-30 개발자 지시 "다른 앱에서는 어떻게 … 그거 적용") */
function mapCatChipsHtml() {
  return mapCats().filter((c) => mapPlaces(c.key).length).map((c) =>
    `<button type="button" class="map-chip${c.key === mapView.cat ? ' active' : ''}${c.locked ? ' is-locked' : ''}" data-map-cat="${esc(c.key)}" aria-pressed="${c.key === mapView.cat}">${MAP_CAT_ICON[c.key] || ''}<span>${esc(c.label)}</span></button>`).join('');
}
/* 하위 칩(11-30 지시 — 카페: 유명디저트·카공·데이트 · 맛집: 한식·중식·일식·양식 · 술집: 데이트·단체·프라이빗) — 가르는 규칙은 map-places.js placeSubs 한 곳.
   가게가 한 곳이라도 있는 칩만 그린다 · 칩을 고르면 그 안에서 다시 1위부터(상위 10곳이 번호 핀) */
function mapSubsFor(cat) {
  return (MapPlaces.SUBS[cat] || []).filter((s) => mapPlaces(cat).some((p) => MapPlaces.placeSubs(p, cat).indexOf(s.key) >= 0));
}
/* 지금 고른 갈래·하위 칩의 차례(점수 차례 그대로) — 순위는 이 목록 안에서 매긴다. 구역 칩은 순위를 바꾸지 않고 거르기만 */
function mapRanked() {
  const { cat, sub } = mapView;
  return mapPlaces(cat).filter((p) => !sub || MapPlaces.placeSubs(p, cat).indexOf(sub) >= 0).map((p, i) => ({ p, rank: i + 1 }));
}
function mapSubChipsHtml() {
  const subs = mapSubsFor(mapView.cat);
  if (!subs.length) return '';
  return `<button type="button" class="map-sub${mapView.sub ? '' : ' active'}" data-map-sub="" aria-pressed="${!mapView.sub}">전체</button>` +
    subs.map((s) => `<button type="button" class="map-sub${s.key === mapView.sub ? ' active' : ''}" data-map-sub="${esc(s.key)}" aria-pressed="${s.key === mapView.sub}">${esc(s.label)}</button>`).join('');
}
function mapPanelHtml() {
  const { cat, sub, zone, picked } = mapView;
  const ranked = mapRanked();
  /* 지도에서 핀·묶음을 누르면 그 자리 가게만(네이버 지도처럼) · 순위는 원래 순위 그대로 */
  const shown = picked ? ranked.filter((r) => picked.indexOf(r.p.id) >= 0) : zone ? ranked.filter((r) => r.p.zone === zone) : ranked;
  const zones = [...new Set(ranked.map((r) => r.p.zone))].filter((z) => mapZoneName(z));
  const subDef = (MapPlaces.SUBS[cat] || []).find((s) => s.key === sub);
  const label = ((MapPlaces.CAT_BY_KEY[cat] || {}).label || '') + (subDef ? ' · ' + subDef.label : '');
  const subChips = mapSubChipsHtml();
  /* 구역은 칩 줄을 하나 더 두지 않고 「구역 ▾」 하나로(하위 칩 줄과 헷갈리지 않게 · 아래로 펼쳐 고르는 칩 — Mobbin 칩 정리) · 폰의 고르기 창을 그대로 쓴다 */
  const zoneChips = zones.length > 1 ? `<label class="map-zone-pick${zone ? ' active' : ''}"><span>${esc(zone ? mapZoneName(zone) : '구역 전체')}</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 10l5 5 5-5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>
      <select data-map-zone-select aria-label="구역 고르기"><option value="">구역 전체</option>${zones.map((z) => `<option value="${esc(z)}"${z === zone ? ' selected' : ''}>${esc(mapZoneName(z))}</option>`).join('')}</select></label>` : '';
  const cards = shown.map((r) => mapCardHtml(r.p, cat, r.rank)).join('');
  /* 머리 — 「목록 보기·지도 크게」 단추는 없앴다(11-30 지시) · 판은 손가락으로 끌어 올리고 내린다 · 손잡이를 누르면 한 단계씩 */
  const head = picked
    ? `<span class="map-panel-title">이 위치 ${esc(String(shown.length))}곳</span><button type="button" class="map-unpick" data-map-unpick>전체 보기</button>`
    : `<span class="map-panel-title">${esc(label)}</span>`;   // 12-05 지시 — 「카페 상위 10곳」 말고 갈래 이름만(카페 · 맛집)
  return `
    <div class="map-panel-head">
      <button type="button" class="map-grip" data-map-grip aria-label="목록 높이 바꾸기"><span class="sheet-handle"></span></button>
      ${head}
    </div>
    <div class="map-panel-body">
      ${!picked && (subChips || zoneChips) ? `<div class="map-subs" role="group" aria-label="${esc(label)} 나눠 보기">${subChips}${zoneChips}</div>` : ''}
      ${picked ? '' : '<p class="map-note">공개 리뷰 글로 매긴 순서예요</p>'}
      <div class="card-list">${cards || '<p class="empty">아직 모은 곳이 없어요</p>'}</div>
    </div>`;
}
function renderMapView() {
  const el = mapViewEl();
  const hadFrame = document.getElementById('map-frame');
  if (!el.firstChild) {
    el.innerHTML = `
      <div class="map-view-top">
        <button type="button" class="map-back" data-map-close aria-label="뒤로"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg></button>
        <div class="map-cats"></div>
      </div>
      <div class="map-stage">${mapConfigured() ? '<iframe class="map-frame" id="map-frame" src="map.html" title="학교 주변 지도"></iframe>' : ''}</div>
      <div class="map-panel"></div>`;
  }
  el.querySelector('.map-cats').innerHTML = mapCatChipsHtml();
  const panel = el.querySelector('.map-panel');
  const body0 = panel.querySelector('.map-panel-body');
  const keep = body0 ? body0.scrollTop : 0;
  panel.innerHTML = mapPanelHtml();
  if (!panel.dataset.bound) { mapSheetBind(panel); panel.dataset.bound = '1'; }
  mapSetSnap(mapView.snap, true);
  const body1 = panel.querySelector('.map-panel-body');
  if (body1 && mapView.keepScroll) body1.scrollTop = keep;
  mapView.keepScroll = false;
  if (hadFrame) mapSendToFrame();
}

/* ── 아래 판 끌기 (네이버 지도처럼) ─────────────────────────────────────
   세 단계 — 낮게(peek: 머리 + 하위 칩 + 첫 카드) · 중간(half) · 높게(full: 위 칩 바로 밑까지).
   · 낮게·중간일 때 목록을 위로 밀면 판이 따라 올라온다(목록은 높게일 때만 굴러간다)
   · 높게일 때 목록이 맨 위인데 아래로 당기면 판이 내려간다
   · 손을 떼면 가까운 단계로(빨리 튕기면 그 방향 다음 단계) · 마우스 휠도 같은 규칙 · 손잡이를 누르면 한 단계 위로(맨 위면 맨 아래로) */
const MAP_SNAPS = ['peek', 'half', 'full'];
const MAP_PEEK_PX = 236;
function mapSnapY(panel, snap) {
  const h = panel.clientHeight || 600;
  if (snap === 'full') return 0;
  if (snap === 'half') return Math.round(h * 0.42);
  return Math.max(0, h - MAP_PEEK_PX);
}
function mapSetY(panel, y, animate) {
  panel.classList.toggle('is-dragging', !animate);
  panel.style.transform = `translateY(${Math.round(y)}px)`;
  panel.dataset.y = String(Math.round(y));
}
function mapSetSnap(snap, animate) {
  const panel = document.querySelector('#map-view .map-panel');
  if (!panel) return;
  mapView.snap = snap;
  panel.dataset.snap = snap;
  mapSetY(panel, mapSnapY(panel, snap), animate !== false);
  if (snap !== 'full') { const b = panel.querySelector('.map-panel-body'); if (b) b.scrollTop = 0; }
}
function mapSnapStep(dir) {
  const i = MAP_SNAPS.indexOf(mapView.snap);
  mapSetSnap(MAP_SNAPS[Math.max(0, Math.min(MAP_SNAPS.length - 1, i + dir))]);
}
function mapSheetBind(panel) {
  let startX = 0, startY = 0, startT = 0, lastY = 0, lastTime = 0, vel = 0, drag = null;
  const body = () => panel.querySelector('.map-panel-body');
  const curY = () => Number(panel.dataset.y || 0);
  panel.addEventListener('touchstart', (e) => {
    const t = e.touches[0];
    startX = t.clientX; startY = lastY = t.clientY; startT = curY(); lastTime = e.timeStamp; vel = 0; drag = null;
  }, { passive: true });
  panel.addEventListener('touchmove', (e) => {
    const t = e.touches[0];
    const dy = t.clientY - startY;
    if (drag === null) {
      if (Math.abs(dy) < 4) return;
      const b = body();
      const inBody = !!(b && e.target.closest('.map-panel-body'));
      const atTop = !b || b.scrollTop <= 0;
      /* 높게일 때 목록 안에서는 목록이 굴러간다 — 맨 위에서 아래로 당길 때만 판이 움직인다 */
      drag = mapView.snap !== 'full' || !inBody || (atTop && dy > 0);
      if (e.target.closest('select') || Math.abs(t.clientX - startX) > Math.abs(dy)) drag = false;   // 옆으로 미는 손짓(하위 칩 줄 넘기기)은 판 끌기가 아니다
    }
    if (!drag) return;
    e.preventDefault();
    vel = (t.clientY - lastY) / Math.max(1, e.timeStamp - lastTime);
    lastY = t.clientY; lastTime = e.timeStamp;
    mapSetY(panel, Math.max(0, Math.min(mapSnapY(panel, 'peek'), startT + dy)), false);
  }, { passive: false });
  const end = () => {
    if (!drag) { drag = null; return; }
    drag = null;
    const y = curY();
    const at = MAP_SNAPS.map((sn) => ({ sn, y: mapSnapY(panel, sn) }));
    let to;
    if (vel < -0.45) to = at.filter((o) => o.y < y - 8).sort((a, b) => b.y - a.y)[0];        // 위로 튕김 → 위쪽 바로 다음 단계
    else if (vel > 0.45) to = at.filter((o) => o.y > y + 8).sort((a, b) => a.y - b.y)[0];    // 아래로 튕김 → 아래쪽 바로 다음 단계
    if (!to) to = at.slice().sort((a, b) => Math.abs(a.y - y) - Math.abs(b.y - y))[0];      // 그 밖엔 가장 가까운 단계
    mapSetSnap(to.sn);
  };
  panel.addEventListener('touchend', end);
  panel.addEventListener('touchcancel', end);
  panel.addEventListener('wheel', (e) => {
    const b = body();
    if (mapView.snap !== 'full' && e.deltaY > 0) { e.preventDefault(); mapSnapStep(1); }
    else if (mapView.snap !== 'peek' && e.deltaY < 0 && (!b || b.scrollTop <= 0)) { e.preventDefault(); mapSnapStep(-1); }
  }, { passive: false });
}
window.addEventListener('resize', () => { if (document.querySelector('#map-view:not([hidden]) .map-panel')) mapSetSnap(mapView.snap, false); });

function openMapView(cat) {
  if (!mapHomeReady()) return;
  const key = cat || mapView.cat || 'cafe';
  const c = mapCats().find((x) => x.key === key);
  if (c && c.locked) { mapLockedToast(); return; }
  mapView = { cat: key, sub: '', zone: '', snap: mapConfigured() ? 'peek' : 'half', picked: null };   // 지도가 없으면 목록을 중간 높이로
  mapViewEl().hidden = false;   // 판 높이를 재려면 먼저 보여야 한다
  renderMapView();
  mapSendToFrame();
}
function closeMapView() { mapViewEl().hidden = true; }
function mapLockedToast() {
  /* 이름은 화면 그대로 — MY 의 줄 「내 정보」 · 칸 「태어난 해」 · 나이는 연 나이(MapPlaces.isAdult — 그래서 「만」을 붙이지 않는다 · 12-07) */
  toast(state.profile && state.profile.birthYear ? '19세 이상 프로필에서 보여요' : 'MY › 내 정보에 태어난 해를 넣으면 보여요');
}

/* 지도(iframe)에 지금 보이는 가게를 보낸다 — 상위 10곳은 번호 핀, 나머지는 작은 점(map-frame.js) */
function mapSendToFrame(focus, { zoomTo = false } = {}) {
  const fr = document.getElementById('map-frame');
  if (!fr || !fr.contentWindow || !mapDoc) return;
  const { zone } = mapView;
  const places = mapRanked().filter((r) => !zone || r.p.zone === zone)
    .map(({ p, rank }) => ({ id: p.id, name: p.name, lat: p.lat, lng: p.lng, rank, top: rank <= MapPlaces.TOPN }));
  const sel = focus ? [focus] : (mapView.picked || []);
  fr.contentWindow.postMessage({ type: 'places', gate: mapDoc.gate, places, focus: sel, keepView: !!mapView.keepView, zoomTo: !!(zoomTo && focus) }, MAP_FRAME_ORIGIN);
  mapView.keepView = false;
}

/* 가게 시트 — 절 차례 고정: 리뷰에서 모은 특징 → 기본 정보 (재학생 의견 절은 의견 기능이 생기면 맨 앞 — 그 전엔 칸 없음 · 12-07).
   가게 파일의 요약 한 줄은 그리지 않는다(12-07) — 같은 꼬리표가 바로 아래 목록에 글 수·발췌·원글과 함께 있고, 「많아요」가 첫 꼬리표 글 수만 보고 붙어 사실보다 커질 때가 있다 */
function mapPlaceSheetHtml(pl) {
  const pros = MapPlaces.cardTags(pl.tags);
  const notes = (pl.tags || []).filter((t) => t.note);
  const rc = MapPlaces.reviewCount(pl);
  const tagRow = (t) => {
    const q = (t.q || [])[0];
    const href = q && safeUrl(q.url);
    return `<li class="map-tag-row"><span class="map-tag">${esc(t.t)}</span><span class="map-tag-n">글 ${esc(String(t.n))}건</span>
      ${q ? `<p class="map-quote">“${esc(q.text)}”${href ? ` <a href="${esc(href)}" target="_blank" rel="noopener">${esc(q.src || '원글')} ↗</a>` : ''}</p>` : ''}</li>`;
  };
  const dong = (/\s(\S+?(?:동|\d+가|읍|면))(?:\s|\d|$)/.exec(' ' + (pl.address || '')) || [])[1] || '';
  const naver = `https://map.naver.com/p/search/${encodeURIComponent((pl.name + ' ' + dong).trim())}`;
  const tel = String(pl.tel || '').replace(/[^\d-]/g, '');
  /* 가게가 네이버에 스스로 등록한 링크(홈페이지·인스타 등 · 지역 검색 link 칸 그대로) — 네이버 지도 주소면 아래 단추와 겹쳐 뺀다(12-01) */
  const home0 = safeUrl(pl.link || '');
  const home = home0 && !/^https?:\/\/(m\.)?(map|place|naver)\.(naver\.com|me)/.test(home0) ? home0 : '';
  return `
    <div class="sheet-handle"></div>
    <div class="sheet-body">
      <h3 class="sheet-title">${esc(pl.name)}</h3>
      <p class="sheet-provider">${esc([mapZoneName(pl.zone), pl.dist != null ? '정문 ' + MapPlaces.meters(pl.dist) : ''].filter(Boolean).join(' · '))}</p>
      ${pros.length || notes.length ? `<section class="sheet-sec">
        <h4>리뷰${rc ? ` 글 ${esc(String(rc))}건` : ''}에서 모은 특징</h4>
        <ul class="map-tags">${pros.map(tagRow).join('')}</ul>
        ${notes.length ? `<p class="map-notes-head">알아 둘 것</p><ul class="map-tags">${notes.map(tagRow).join('')}</ul>` : ''}
      </section>` : ''}
      <section class="sheet-sec">
        <h4>기본 정보</h4>
        ${pl.address ? `<p class="map-info">${esc(pl.address)}</p>` : ''}
        ${pl.category ? `<p class="map-info">${esc(pl.category)}</p>` : ''}
        ${tel ? `<p class="map-info"><a href="tel:${esc(tel)}">${esc(pl.tel)}</a></p>` : ''}
        ${home ? `<p class="map-info"><a href="${esc(home)}" target="_blank" rel="noopener">가게가 올린 링크 ↗</a></p>` : ''}
        <a class="btn btn-ghost map-naver" href="${esc(naver)}" target="_blank" rel="noopener">네이버 지도에서 보기 ↗</a>
      </section>
    </div>`;
}

function openMapPlace(id) {
  const pl = mapPlaces(mapView.cat).find((p) => p.id === id);
  if (!pl) return;
  $('#detail-sheet').innerHTML = mapPlaceSheetHtml(pl);
  sheetBack = null;            // 내리면 닫힌다 — 지도 화면이 그대로 밑에 있다
  openSheetShell(0);
  mapView.keepView = true;     // 확대해 둔 지도를 처음 자리로 되돌리지 않는다(12-01 고침 — 카드를 누르면 지도가 튀었다)
  mapSendToFrame(id, { zoomTo: true });   // 지도에서 그 핀을 빨갛게 + 그 자리로 확대(12-05 지시 「카페 정보 누르면 지도에서 확대해서」)
}

/* 누름 — 지도 화면 안은 한 곳에서(판·칩은 다시 그려지므로 문서에 위임) */
document.addEventListener('click', (e) => {
  const t = e.target;
  if (!t || !t.closest) return;
  const place = t.closest('[data-map-place]');
  if (place) { openMapPlace(place.getAttribute('data-map-place')); return; }
  if (!t.closest('#map-view')) return;
  if (t.closest('[data-map-close]')) { closeMapView(); return; }
  if (t.closest('[data-map-grip]')) { mapView.snap === 'full' ? mapSetSnap('peek') : mapSnapStep(1); return; }
  if (t.closest('[data-map-unpick]')) { mapView.picked = null; mapView.keepView = true; renderMapView(); return; }
  const catBtn = t.closest('[data-map-cat]');
  if (catBtn) {
    const key = catBtn.getAttribute('data-map-cat');
    const c = mapCats().find((x) => x.key === key);
    if (c && c.locked) { mapLockedToast(); return; }
    mapView = { cat: key, sub: '', zone: '', snap: mapView.snap, picked: null };
    renderMapView();
    mapSendToFrame();
    return;
  }
  const subBtn = t.closest('[data-map-sub]');
  if (subBtn) {
    mapView.sub = subBtn.getAttribute('data-map-sub') || '';
    mapView.zone = '';
    mapView.picked = null;
    renderMapView();
    mapSendToFrame();
    return;
  }
});
/* 구역 고르기(폰의 고르기 창) — 고르면 그 구역만 · 순위는 그대로 */
document.addEventListener('change', (e) => {
  const sel = e.target && e.target.closest && e.target.closest('#map-view [data-map-zone-select]');
  if (!sel) return;
  mapView.zone = sel.value || '';
  mapView.picked = null;
  renderMapView();
  mapSendToFrame();
});

function mapFrameFailed(on) {
  const stage = document.querySelector('#map-view .map-stage');
  if (!stage) return;
  let note = stage.querySelector('.map-fail');
  if (!on) { if (note) note.remove(); return; }
  if (!note) { note = document.createElement('p'); note.className = 'map-fail'; note.textContent = '지도를 불러오지 못했어요'; stage.appendChild(note); }   // 목록은 아래 줄이 판을 중간으로 올려 보여 준다
  if (mapView.snap === 'peek') mapSetSnap('half');
}

/* 지도에서 온 말 — 같은 출처(map.html)만 믿는다 */
window.addEventListener('message', (e) => {
  if (e.origin !== MAP_FRAME_ORIGIN) return;
  const fr = document.getElementById('map-frame');
  if (!fr || e.source !== fr.contentWindow) return;
  const d = e.data || {};
  if (d.type === 'ready') { mapFrameFailed(false); mapSendToFrame(); }
  /* 지도를 못 띄웠다(네이버 인증 실패·스크립트를 못 받음) — 빈 회색 칸으로 두지 않고 알리고 목록을 올린다(12-01 고침) */
  else if (d.type === 'error') mapFrameFailed(true);
  /* 핀·묶음을 누르면 그 자리 가게 목록을 아래 판에(네이버 지도처럼 · 11-30 지시) — 시트를 바로 열지 않는다. 카드를 누르면 가게 시트 */
  else if (d.type === 'pick') {
    const known = new Set(mapPlaces(mapView.cat).map((p) => p.id));
    const ids = (Array.isArray(d.ids) ? d.ids : [d.id]).filter((x) => typeof x === 'string' && known.has(x)).slice(0, 60);
    if (!ids.length) return;
    mapView.picked = ids;
    mapView.keepView = true;   // 지도는 사용자가 맞춘 자리 그대로(다시 맞추지 않는다)
    if (mapView.snap === 'peek') mapView.snap = 'half';
    renderMapView();
  }
});

/* 앱이 이미 떠 있으면(이 파일은 app.js 뒤에 실린다) 파일을 한 번 챙긴다 — 그 뒤로는 renderHome 이 부른다 */
if (typeof state !== 'undefined' && state && state.profile) renderHomeMap();
