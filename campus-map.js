/* ============================================================
   학생지도 — 홈 「우리 학교 주변」 · 갈래별 가게 카드 · 가게 시트 (2026-11-29 개발자 지시)
   ------------------------------------------------------------
   계획서 docs/designs/student-map-plan.md · 결정 1~7 은 전부 추천안 A(11-29 "전부 추천안으로 진행해").

   흐름 — 홈 줄(갈래 셋) → 시트: 지도(map.html · iframe) + 갈래 칩 + 구역 칩 + 가게 카드(공고 카드와 한 벌 cardShellHtml)
          → 카드를 누르면 가게 시트(재학생 의견 → 리뷰에서 모은 특징 → 기본 정보) · 지도 핀을 눌러도 같은 시트.
   데이터 — data/map/<학교키>.json (로봇 collector/map-collect.mjs · 이름은 match-engine mapFileFor) · 규칙은 map-places.js 한 곳.

   🔴 네이버 지도 스크립트는 이 화면(앱 본체)에 싣지 않는다 — 앱은 script-src 'self' 로 수집한 글에 섞인 코드를 막는다(결정 2).
      지도는 map.html(그 페이지에만 네이버 주소 허용)을 iframe 으로 띄우고 postMessage 로만 주고받는다(같은 출처만).
      열쇠(map-config.js naverClientId)가 비어 있으면 지도 칸 없이 목록만 — 데이터가 없으면 홈 줄째 숨긴다.
   🔴 술집·과팅 장소는 성인 프로필만(결정 3 · MapPlaces.isAdult — 출생 연도를 모르면 안 보인다).
   🔴 로봇이 모은 특징을 학생이 쓴 글처럼 부르지 않는다(결정 1) — 「리뷰 n건에서 모은 특징」. 재학생 의견 칸은 비어 있으면 비어 있다고만.
   의존 — app.js($·esc·toast·state·cardShellHtml·safeUrl·openSheetShell·sheetBack) · map-places.js · map-config.js · match-engine.js(mapFileFor).
   ============================================================ */
let mapDoc = null;            // 받은 학교 파일 (못 받았으면 null)
let mapFileLoaded = null;     // 받은(또는 받으려 한) 파일 이름
let mapView = { cat: 'cafe', zone: '' };
const MAP_FRAME_ORIGIN = location.origin;

/* 학생 화면 스위치 — 개발자 승인 전까지 꺼 둔다(map-config.js enabled) */
function mapEnabled() { return typeof MAP_CONFIG !== 'undefined' && !!(MAP_CONFIG && MAP_CONFIG.enabled); }
function mapConfigured() { return typeof MAP_CONFIG !== 'undefined' && !!(MAP_CONFIG && MAP_CONFIG.naverClientId); }

/* 학교가 정해지거나 바뀌면 그 학교 파일을 받는다 — 404 면 조용히 홈 줄을 숨긴다(지도가 없는 학교) */
function loadMapIfSchoolChanged() {
  if (!mapEnabled()) return;
  const p = state.profile;
  const file = p && p.school && typeof mapFileFor === 'function' ? mapFileFor(p.school) : null;
  if (file === mapFileLoaded) return;
  mapFileLoaded = file;
  mapDoc = null;
  if (!file) { renderHomeMap(); return; }
  fetch(file, { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)).catch(() => null).then((d) => {
    if (mapFileLoaded !== file) return;   // 늦게 온 옛 학교 것은 버린다
    mapDoc = d && d.cats ? d : null;
    renderHomeMap();
  });
}

function mapPlaces(cat) { return (mapDoc && mapDoc.cats && mapDoc.cats[cat]) || []; }
function mapZoneName(id) {
  const z = ((mapDoc && mapDoc.zones) || []).find((x) => x.id === id);
  return z ? z.name : '';
}
function mapCats() { return MapPlaces.catsFor(state.profile); }

/* 홈 줄 — 갈래 셋(가게가 있는 갈래만). 데이터가 없으면 '' (구역째 숨긴다 — 첫 화면에 빈 안내를 두지 않는다) */
function homeMapHtml() {
  if (!mapEnabled() || !state.profile || !mapDoc) return '';
  const cats = mapCats().filter((c) => mapPlaces(c.key).length);
  if (!cats.length) return '';
  const tiles = cats.map((c) => {
    const first = mapPlaces(c.key)[0];
    return `<button type="button" class="map-tile${c.locked ? ' is-locked' : ''}" data-map-cat="${esc(c.key)}">
      <span class="map-tile-label">${esc(c.label)}</span>
      <span class="map-tile-sub">${c.locked ? '만 19세 이상' : esc(first ? first.name : '')}</span>
    </button>`;
  }).join('');
  return `<div class="section-head"><h3>우리 학교 주변</h3></div><div class="map-tiles">${tiles}</div>`;
}
function renderHomeMap() {
  const box = typeof $ === 'function' ? $('#home-map') : null;
  if (!box) return;
  if (state.profile) loadMapIfSchoolChanged();
  const html = homeMapHtml();
  box.innerHTML = html;
  box.hidden = !html;
}

/* 가게 카드 — 공고 카드와 한 벌(cardShellHtml). 윗줄: 갈래 칩 · 구역 · 순위(상위 10곳) / 이름 / 아랫줄: 특징 꼬리표 · 정문 거리 */
function mapCardHtml(pl, cat) {
  const label = (MapPlaces.CAT_BY_KEY[cat] || {}).label || '';
  const tags = (pl.tags || []).filter((t) => !t.note).slice(0, 3).map((t) => t.t);
  return cardShellHtml({
    attrs: `type="button" data-map-place="${esc(pl.id)}"`,
    chip: `<span class="badge badge-kind">${esc(label)}</span>`,
    org: mapZoneName(pl.zone),
    badge: pl.top ? `<span class="badge badge-map-rank">${esc(String(pl.rank))}위</span>` : '',
    name: pl.name,
    foot: tags.length ? tags.join(' · ') : (MapPlaces.reviewCount(pl) ? `리뷰 글 ${MapPlaces.reviewCount(pl)}건` : ''),
    footKnown: true,
    due: pl.dist != null ? `정문 ${MapPlaces.meters(pl.dist)}` : '',
  });
}

function mapListHtml() {
  const { cat, zone } = mapView;
  const all = mapPlaces(cat);
  const shown = zone ? all.filter((p) => p.zone === zone) : all;
  const zones = [...new Set(all.map((p) => p.zone))].filter((z) => mapZoneName(z));
  const catChips = mapCats().filter((c) => mapPlaces(c.key).length).map((c) =>
    `<button type="button" class="chip chip-sm${c.key === cat ? ' active' : ''}${c.locked ? ' is-locked' : ''}" data-map-cat="${esc(c.key)}" aria-pressed="${c.key === cat}">${esc(c.label)}</button>`).join('');
  const zoneChips = zones.length > 1 ? `<div class="chip-group map-zones">
      <button type="button" class="chip chip-sm${zone ? '' : ' active'}" data-map-zone="">전체</button>
      ${zones.map((z) => `<button type="button" class="chip chip-sm${z === zone ? ' active' : ''}" data-map-zone="${esc(z)}">${esc(mapZoneName(z))}</button>`).join('')}
    </div>` : '';
  const frame = mapConfigured() ? `<iframe class="map-frame" id="map-frame" src="map.html" title="학교 주변 지도" loading="lazy"></iframe>` : '';
  return `
    <div class="sheet-handle"></div>
    <div class="sheet-body">
      <h3 class="sheet-title">우리 학교 주변</h3>
      <div class="chip-group map-cats">${catChips}</div>
      ${frame}
      ${zoneChips}
      <p class="map-note">리뷰 글로 매긴 순서예요 · 재학생 의견이 쌓이면 의견이 먼저예요</p>
      <div class="card-list">${shown.map((p) => mapCardHtml(p, cat)).join('') || '<p class="empty">이 구역엔 아직 모은 곳이 없어요</p>'}</div>
    </div>`;
}

function openMapSheet(cat, keepScroll) {
  const c = mapCats().find((x) => x.key === cat);
  if (!c) return;
  if (c.locked) {
    toast(state.profile && state.profile.birthYear ? '성인 프로필에서만 보여요' : 'MY › 프로필에 출생 연도를 넣으면 보여요');
    return;
  }
  if (mapView.cat !== cat) mapView = { cat, zone: '' };
  sheetBack = null;
  const sheet = $('#detail-sheet');
  sheet.innerHTML = mapListHtml();
  openSheetShell(keepScroll);
  if (typeof keepScroll === 'number') sheet.scrollTop = keepScroll;
  mapSendToFrame();
}

/* 지도(iframe)에 지금 보이는 가게를 보낸다 — 상위 10곳은 번호 핀, 나머지는 작은 점(map-frame.js) */
function mapSendToFrame(focus) {
  const fr = document.getElementById('map-frame');
  if (!fr || !fr.contentWindow || !mapDoc) return;
  const { cat, zone } = mapView;
  const places = mapPlaces(cat).filter((p) => !zone || p.zone === zone)
    .map((p) => ({ id: p.id, name: p.name, lat: p.lat, lng: p.lng, rank: p.rank, top: !!p.top }));
  fr.contentWindow.postMessage({ type: 'places', gate: mapDoc.gate, places, focus: focus || '' }, MAP_FRAME_ORIGIN);
}

/* 가게 시트 — 절 차례 고정: 재학생 의견 → 리뷰에서 모은 특징 → 기본 정보 */
function mapPlaceSheetHtml(pl) {
  const pros = (pl.tags || []).filter((t) => !t.note);
  const notes = (pl.tags || []).filter((t) => t.note);
  const rc = MapPlaces.reviewCount(pl);
  const tagRow = (t) => {
    const q = (t.q || [])[0];
    const href = q && safeUrl(q.url);
    return `<li class="map-tag-row"><span class="map-tag">${esc(t.t)}</span><span class="map-tag-n">글 ${esc(String(t.n))}건</span>
      ${q ? `<p class="map-quote">“${esc(q.text)}”${href ? ` <a href="${esc(href)}" target="_blank" rel="noopener">${esc(q.src || '원글')} ↗</a>` : ''}</p>` : ''}</li>`;
  };
  const dong = (/\s(\S+?(?:동|가|읍|면))(?:\s|\d|$)/.exec(' ' + (pl.address || '')) || [])[1] || '';
  const naver = `https://map.naver.com/p/search/${encodeURIComponent((pl.name + ' ' + dong).trim())}`;
  const tel = String(pl.tel || '').replace(/[^\d-]/g, '');
  return `
    <div class="sheet-handle"></div>
    <div class="sheet-body">
      <h3 class="sheet-title">${esc(pl.name)}</h3>
      <p class="sheet-provider">${esc([mapZoneName(pl.zone), pl.dist != null ? '정문 ' + MapPlaces.meters(pl.dist) : ''].filter(Boolean).join(' · '))}</p>
      ${pl.summary ? `<p class="map-summary">${esc(pl.summary)}</p>` : ''}
      <section class="sheet-sec">
        <h4>재학생 의견</h4>
        <p class="empty">아직 남긴 의견이 없어요</p>
      </section>
      ${pros.length || notes.length ? `<section class="sheet-sec">
        <h4>리뷰${rc ? ` 글 ${esc(String(rc))}건` : ''}에서 모은 특징</h4>
        <ul class="map-tags">${pros.map(tagRow).join('')}</ul>
        ${notes.length ? `<p class="map-sub">알아 둘 것</p><ul class="map-tags">${notes.map(tagRow).join('')}</ul>` : ''}
      </section>` : ''}
      <section class="sheet-sec">
        <h4>기본 정보</h4>
        ${pl.address ? `<p class="map-info">${esc(pl.address)}</p>` : ''}
        ${pl.category ? `<p class="map-info">${esc(pl.category)}</p>` : ''}
        ${tel ? `<p class="map-info"><a href="tel:${esc(tel)}">${esc(pl.tel)}</a></p>` : ''}
        <a class="btn btn-ghost map-naver" href="${esc(naver)}" target="_blank" rel="noopener">네이버 지도에서 보기 ↗</a>
      </section>
    </div>`;
}

function openMapPlace(id) {
  const pl = mapPlaces(mapView.cat).find((p) => p.id === id);
  if (!pl) return;
  const sheet = $('#detail-sheet');
  const y = sheet.scrollTop;
  const cat = mapView.cat;
  sheet.innerHTML = mapPlaceSheetHtml(pl);
  sheet.scrollTop = 0;
  sheetBack = () => openMapSheet(cat, y);   // 내리면 목록으로(보던 자리)
  openSheetShell(0);
}

/* 누름 — 홈 줄·시트 안 모두 한 곳에서(시트 내용은 통째로 다시 그려지므로 문서에 위임) */
document.addEventListener('click', (e) => {
  const t = e.target;
  if (!t || !t.closest) return;
  const place = t.closest('[data-map-place]');
  if (place) { openMapPlace(place.getAttribute('data-map-place')); return; }
  const catBtn = t.closest('[data-map-cat]');
  if (catBtn) {
    const inSheet = !!catBtn.closest('#detail-sheet');
    const key = catBtn.getAttribute('data-map-cat');
    if (inSheet) {
      const c = mapCats().find((x) => x.key === key);
      if (c && c.locked) { openMapSheet(key); return; }
      mapView = { cat: key, zone: '' };
      $('#detail-sheet').innerHTML = mapListHtml();
      mapSendToFrame();
      return;
    }
    openMapSheet(key);
    return;
  }
  const zoneBtn = t.closest('[data-map-zone]');
  if (zoneBtn) {
    mapView.zone = zoneBtn.getAttribute('data-map-zone') || '';
    const sheet = $('#detail-sheet');
    const y = sheet.scrollTop;
    sheet.innerHTML = mapListHtml();
    sheet.scrollTop = y;
    mapSendToFrame();
  }
});

/* 지도에서 온 말 — 같은 출처(map.html)만 믿는다 */
window.addEventListener('message', (e) => {
  if (e.origin !== MAP_FRAME_ORIGIN) return;
  const fr = document.getElementById('map-frame');
  if (!fr || e.source !== fr.contentWindow) return;
  const d = e.data || {};
  if (d.type === 'ready') mapSendToFrame();
  else if (d.type === 'pick' && typeof d.id === 'string') openMapPlace(d.id);
});

/* 앱이 이미 떠 있으면(이 파일은 app.js 뒤에 실린다) 한 번 그린다 — 그 뒤로는 renderHome 이 부른다 */
if (typeof state !== 'undefined' && state && state.profile) renderHomeMap();
