/* 학생지도 — map.html 안에서 네이버 지도를 그린다 (2026-11-29 · 결정 2 · 11-30 네이버 지도처럼 묶음·누르기)
   앱(campus-map.js)이 postMessage 로 { type:'places', gate, places:[{id,name,lat,lng,rank,top}], focus:[id…], keepView } 를 보낸다.
   · 가까운 핀은 숫자 동그라미로 모은다 — 확대할수록 화면 거리가 벌어져 저절로 풀린다(규칙은 map-places.js clusterPoints 한 곳)
   · 지도 위엔 순위를 쓰지 않는다(12-01 지시 — 순위는 목록·시트에만) · 한 곳은 모두 같은 핀 · 정문은 이름표 하나
   · 핀을 누르면 { type:'pick', ids:[id] } · 묶음을 누르면 { type:'pick', ids:[묶음 가게들] } + 두 단계 확대 → 앱이 그 자리 가게 목록을 아래 판에 띄운다
   🔴 같은 출처의 부모만 믿는다(origin + source 확인) · 글자는 textContent 로만 넣는다.
   🔴 열쇠(MAP_CONFIG.naverClientId)가 비면 아무것도 싣지 않는다(앱도 이때는 이 페이지를 띄우지 않는다). */
(function () {
  'use strict';
  var ORIGIN = location.origin;
  var id = (typeof MAP_CONFIG !== 'undefined' && MAP_CONFIG && MAP_CONFIG.naverClientId) || '';
  var CLUSTER_PX = 38;   // 이 화면 거리(px) 안의 핀은 묶는다 — 핀 폭(24) + 여유
  var LABEL_ZOOM = 17;   // 이만큼 확대하면 핀 옆에 가게 이름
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
    /* 이름표는 겹치지 않을 때만(네이버 지도처럼) — 순위 차례로 자리를 잡고, 앞서 잡은 이름표·다른 핀과 겹치면 그 핀은 이름 없이 */
    var boxes = clusters.map(function (c) { var n = c.members.length, r = n > 1 ? 19 : 12; return { x: c.lead.x - r, y: c.lead.y - (n > 1 ? r : 30), w: r * 2, h: n > 1 ? r * 2 : 30 }; });
    var hit = function (a, b) { return a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h; };
    var oneFocus = focus.length === 1 ? focus[0] : null, labeled = {}, taken = [];
    clusters.map(function (c, i) { return { c: c, i: i }; })
      .filter(function (o) { return o.c.members.length === 1 && (zoom >= LABEL_ZOOM || o.c.lead.id === oneFocus); })
      .sort(function (a, b) { return (a.c.lead.id === oneFocus ? -1 : 0) - (b.c.lead.id === oneFocus ? -1 : 0) || (a.c.lead.rank || 1e9) - (b.c.lead.rank || 1e9); })
      .forEach(function (o) {
        var L = o.c.lead, box = { x: L.x + 13, y: L.y - 30, w: String(L.p.name || '').length * 12.5 + 6, h: 17 };
        if (taken.some(function (t) { return hit(t, box); }) || boxes.some(function (b, j) { return j !== o.i && hit(b, box); })) return;
        taken.push(box); labeled[L.id] = true;
      });
    clusters.forEach(function (c) {
      var lead = c.lead.p, pos = new N.LatLng(lead.lat, lead.lng);
      var ids = c.members.map(function (m) { return m.id; });
      var sel = ids.some(function (x) { return focus.indexOf(x) >= 0; });
      /* 네이버 지도처럼 — 지도 위엔 순위를 쓰지 않는다(순위는 아래 목록·가게 시트에만)
         · 겹친 곳: 숫자만 든 동그라미(확대해도 겹쳐 있으면 계속 숫자) · 한 곳: 모두 같은 핀 · 크게 확대하면 이름표 */
      var n = c.members.length, node, w, h, ax, ay, z;
      if (n > 1) {
        var d = n >= 100 ? 44 : n >= 10 ? 38 : 32;
        node = el('clu' + (sel ? ' is-sel' : ''), String(n)); w = h = d; ax = d / 2; ay = d / 2; z = 300 + n;
      } else {
        node = el('pin' + (sel ? ' is-sel' : ''));
        node.appendChild(el('pin-head'));
        if (labeled[c.lead.id]) node.appendChild(el('pin-name', lead.name));
        w = 24; h = 30; ax = 12; ay = 30; z = sel ? 400 : 100;
      }
      node.style.width = w + 'px'; node.style.height = h + 'px';
      var m = new N.Marker({ position: pos, map: map, title: n > 1 ? n + '곳' : lead.name, zIndex: z,
        icon: { content: node.outerHTML, anchor: new N.Point(ax, ay) } });
      N.Event.addListener(m, 'click', function () {
        post({ type: 'pick', ids: ids });
        if (n > 1 && map.getZoom() < 19) {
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
    if (d.keepView) {
      /* 카드를 눌러 한 곳을 고르면 — 지도는 사용자가 맞춘 확대 그대로, 그 핀이 화면 밖일 때만 옮긴다 */
      var one = (d.focus || []).length === 1 && (d.places || []).filter(function (p) { return p.id === d.focus[0] && p.lat != null; })[0];
      if (one && d.zoomTo) {
        /* 카드를 누르면 그 가게 자리로 확대(12-05 지시) — 이름이 보이는 만큼 · 이미 더 확대해 뒀으면 그대로 ·
           아래에서 올라오는 시트에 가리지 않게 핀을 화면 위쪽에 둔다(가운데를 아래로 민다) */
        var to = new N.LatLng(one.lat, one.lng);
        map.setZoom(Math.max(map.getZoom(), LABEL_ZOOM));
        map.setCenter(to);
        if (typeof map.panBy === 'function') map.panBy(new N.Point(0, Math.round(window.innerHeight * 0.22)));
      } else if (one) {
        var at = new N.LatLng(one.lat, one.lng), b = map.getBounds && map.getBounds();
        if (!b || !b.hasLatLng || !b.hasLatLng(at)) { if (typeof map.panTo === 'function') map.panTo(at); else map.setCenter(at); }
      }
    } else {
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
