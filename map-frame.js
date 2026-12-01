/* 학생지도 — map.html 안에서 네이버 지도를 그린다 (2026-11-29 · 결정 2 · 11-30 네이버 지도처럼 묶음·누르기)
   앱(campus-map.js)이 postMessage 로 { type:'places', gate, places:[{id,name,lat,lng,rank,top}], focus:[id…], keepView } 를 보낸다.
   · 가까운 핀은 「n곳」 묶음으로 모은다 — 확대할수록 화면 거리가 벌어져 저절로 풀린다(규칙은 map-places.js clusterPoints 한 곳)
   · 묶음이 아닌 핀: 상위 10곳은 번호 핀 · 나머지는 작은 점 · 정문은 이름표 하나
   · 핀을 누르면 { type:'pick', ids:[id] } · 묶음을 누르면 { type:'pick', ids:[묶음 가게들] } + 두 단계 확대 → 앱이 그 자리 가게 목록을 아래 판에 띄운다
   🔴 같은 출처의 부모만 믿는다(origin + source 확인) · 글자는 textContent 로만 넣는다.
   🔴 열쇠(MAP_CONFIG.naverClientId)가 비면 아무것도 싣지 않는다(앱도 이때는 이 페이지를 띄우지 않는다). */
(function () {
  'use strict';
  var ORIGIN = location.origin;
  var id = (typeof MAP_CONFIG !== 'undefined' && MAP_CONFIG && MAP_CONFIG.naverClientId) || '';
  var CLUSTER_PX = 38;   // 이 화면 거리(px) 안의 핀은 묶는다 — 번호 핀 지름(26) + 여유
  var map = null, markers = [], pending = null, gateMarker = null, data = null, idleHooked = false;

  function post(msg) { if (window.parent && window.parent !== window) window.parent.postMessage(msg, ORIGIN); }
  function el(cls, text) { var d = document.createElement('div'); d.className = cls; if (text != null) d.textContent = text; return d; }
  /* 지금 확대 단계의 화면 좌표 — 웹 메르카토르(네이버 지도와 같은 투영) · 묶기에만 쓴다(거리만 맞으면 된다) */
  function px(lat, lng, zoom) {
    var size = 256 * Math.pow(2, zoom), s = Math.sin(lat * Math.PI / 180);
    return { x: (lng + 180) / 360 * size, y: (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * size };
  }

  function render() {
    if (!map || !data) return;
    var N = window.naver.maps;
    markers.forEach(function (m) { m.setMap(null); });
    markers = [];
    var zoom = map.getZoom();
    var focus = data.focus || [];
    var pts = (data.places || []).filter(function (p) { return p.lat != null && p.lng != null; }).map(function (p) {
      var q = px(p.lat, p.lng, zoom);
      return { id: p.id, x: q.x, y: q.y, rank: p.rank, top: p.top, p: p };
    });
    var clusters = (window.MapPlaces && MapPlaces.clusterPoints) ? MapPlaces.clusterPoints(pts, CLUSTER_PX) : pts.map(function (q) { return { lead: q, members: [q] }; });
    clusters.forEach(function (c) {
      var lead = c.lead.p, pos = new N.LatLng(lead.lat, lead.lng);
      var ids = c.members.map(function (m) { return m.id; });
      var sel = ids.some(function (x) { return focus.indexOf(x) >= 0; });
      var node, size, z;
      if (c.members.length > 1) {
        node = el('clu' + (sel ? ' is-sel' : ''), c.members.length + '곳'); size = 34; z = 300;
      } else if (lead.top) {
        node = el('mk' + (sel ? ' is-sel' : ''), String(lead.rank)); size = sel ? 32 : 26; z = 200 - (lead.rank || 0);
      } else {
        node = el('dot'); size = 9; z = 10;
      }
      var w = c.members.length > 1 ? Math.max(34, 18 + String(c.members.length).length * 8 + 14) : size;
      var m = new N.Marker({ position: pos, map: map, title: c.members.length > 1 ? c.members.length + '곳' : lead.name, zIndex: z,
        icon: { content: node.outerHTML, anchor: new N.Point(w / 2, size / 2) } });
      N.Event.addListener(m, 'click', function () {
        post({ type: 'pick', ids: ids });
        if (c.members.length > 1 && map.getZoom() < 19) {
          if (typeof map.morph === 'function') map.morph(pos, map.getZoom() + 2);
          else { map.setCenter(pos); map.setZoom(map.getZoom() + 2); }
        }
      });
      markers.push(m);
    });
  }

  function place(d) {
    if (!map) { pending = d; return; }
    var N = window.naver.maps;
    data = d;
    var gate = d.gate;
    if (gate && gate.lat) {
      if (gateMarker) gateMarker.setMap(null);
      gateMarker = new N.Marker({ position: new N.LatLng(gate.lat, gate.lng), map: map, zIndex: 50,
        icon: { content: el('gate', '정문').outerHTML, anchor: new N.Point(18, 10) } });
    }
    if (!d.keepView) {
      var bounds = null;
      (d.places || []).forEach(function (p) {
        if (!p.top || p.lat == null) return;
        var pos = new N.LatLng(p.lat, p.lng);
        if (!bounds) bounds = new N.LatLngBounds(pos, pos); else bounds.extend(pos);
      });
      if (gate && gate.lat && bounds) bounds.extend(new N.LatLng(gate.lat, gate.lng));
      if (bounds) map.fitBounds(bounds, { top: 90, right: 30, bottom: 260, left: 30 });   // 위 칩·아래 판에 가리지 않게
      else if (gate && gate.lat) map.setCenter(new N.LatLng(gate.lat, gate.lng));
    }
    render();
  }

  window.addEventListener('message', function (e) {
    if (e.origin !== ORIGIN || e.source !== window.parent) return;
    var d = e.data || {};
    if (d.type === 'places') place(d);
  });

  if (!id) return;
  /* 인증 실패(서비스 URL 이 등록되지 않음 등) — 네이버가 부르는 전역 이름 */
  window.navermap_authFailure = function () { post({ type: 'error', why: 'auth' }); };
  var s = document.createElement('script');
  s.src = 'https://oapi.map.naver.com/openapi/v3/maps.js?ncpKeyId=' + encodeURIComponent(id);
  s.onload = function () {
    var N = window.naver && window.naver.maps;
    if (!N) return;
    map = new N.Map('map', { zoom: 15, center: new N.LatLng(37.5665, 126.978), scaleControl: false, mapDataControl: false, logoControlOptions: { position: N.Position.BOTTOM_LEFT } });
    /* 확대·이동이 멈출 때마다 다시 묶는다 — 확대하면 묶음이 위치대로 풀린다 */
    if (!idleHooked) { N.Event.addListener(map, 'idle', render); idleHooked = true; }
    if (pending) { var p = pending; pending = null; place(p); }
    post({ type: 'ready' });
  };
  s.onerror = function () { post({ type: 'error', why: 'load' }); };
  document.head.appendChild(s);
  post({ type: 'loading' });
})();
