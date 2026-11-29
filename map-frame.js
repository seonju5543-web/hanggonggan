/* 학생지도 — map.html 안에서 네이버 지도를 그린다 (2026-11-29 · 결정 2)
   앱(campus-map.js)이 postMessage 로 { type:'places', gate, places:[{id,name,lat,lng,rank,top}], focus } 를 보낸다.
   · 상위 10곳(top)은 번호 핀 · 나머지는 작은 점 · 정문은 이름표 하나
   · 핀을 누르면 { type:'pick', id } 를 앱으로 돌려보낸다(가게 시트는 앱이 연다 — 이 페이지는 가게 글을 그리지 않는다)
   🔴 같은 출처의 부모만 믿는다(origin + source 확인) · 글자는 textContent 로만 넣는다.
   🔴 열쇠(MAP_CONFIG.naverClientId)가 비면 아무것도 싣지 않는다(앱도 이때는 이 페이지를 띄우지 않는다). */
(function () {
  'use strict';
  var ORIGIN = location.origin;
  var id = (typeof MAP_CONFIG !== 'undefined' && MAP_CONFIG && MAP_CONFIG.naverClientId) || '';
  var map = null, markers = [], pending = null, gateMarker = null;

  function post(msg) { if (window.parent && window.parent !== window) window.parent.postMessage(msg, ORIGIN); }
  function el(cls, text) { var d = document.createElement('div'); d.className = cls; if (text != null) d.textContent = text; return d; }

  function draw(data) {
    if (!map) { pending = data; return; }
    var N = window.naver.maps;
    markers.forEach(function (m) { m.setMap(null); });
    markers = [];
    var gate = data.gate;
    if (gate && gate.lat) {
      if (gateMarker) gateMarker.setMap(null);
      gateMarker = new N.Marker({ position: new N.LatLng(gate.lat, gate.lng), map: map, zIndex: 50,
        icon: { content: el('gate', '정문').outerHTML, anchor: new N.Point(18, 10) } });
    }
    var bounds = null;
    (data.places || []).slice().sort(function (a, b) { return (b.rank || 0) - (a.rank || 0); }).forEach(function (p) {
      if (p.lat == null || p.lng == null) return;
      var pos = new N.LatLng(p.lat, p.lng);
      var sel = data.focus && data.focus === p.id;
      var node = p.top ? el('mk' + (sel ? ' is-sel' : ''), String(p.rank)) : el('dot');
      var size = p.top ? (sel ? 32 : 26) : 9;
      var m = new N.Marker({ position: pos, map: map, title: p.name, zIndex: p.top ? 200 - (p.rank || 0) : 10,
        icon: { content: node.outerHTML, anchor: new N.Point(size / 2, size / 2) } });
      N.Event.addListener(m, 'click', function () { post({ type: 'pick', id: p.id }); });
      markers.push(m);
      if (p.top) { if (!bounds) bounds = new N.LatLngBounds(pos, pos); else bounds.extend(pos); }
    });
    if (gate && gate.lat && bounds) bounds.extend(new N.LatLng(gate.lat, gate.lng));
    if (bounds) map.fitBounds(bounds, { top: 24, right: 24, bottom: 24, left: 24 });
    else if (gate && gate.lat) map.setCenter(new N.LatLng(gate.lat, gate.lng));
  }

  window.addEventListener('message', function (e) {
    if (e.origin !== ORIGIN || e.source !== window.parent) return;
    var d = e.data || {};
    if (d.type === 'places') draw(d);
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
    if (pending) { var p = pending; pending = null; draw(p); }
    post({ type: 'ready' });
  };
  s.onerror = function () { post({ type: 'error', why: 'load' }); };
  document.head.appendChild(s);
  post({ type: 'loading' });
})();
