/* 하냥이 시안 페이지(erica.html) — 무대를 깔고 앱과 같은 캐릭터(mascot/part-6.js)를 세운다. 글자는 전부 textContent(주소 뒤 글자는 읽지 않는다) */
(function () {
  'use strict';
  const $ = (id) => document.getElementById(id);
  if (!window.K || !K.MASCOTS['hanyang-erica']) { $('nogl').style.display = 'block'; return; }
  const { Stage, MASCOTS, thumb } = K;
  const d = MASCOTS['hanyang-erica'];
  const bare = d.bare || d.build;   // 과잠 없는 공식 모습 — mascot/part-6.js 가 등록할 때 같이 내놓는다

  // ① 앱 홈과 같은 무대 거리 — 누르면 뛰고 동전이 튄다
  const hero = Stage($('stage-hero'), { coins: 8, jump: 0.45, camY: 1.75, lookY: 1.62, dist: 6.0 });
  if (!hero) { $('nogl').style.display = 'block'; return; }
  hero.setChar(d.build());
  $('who').textContent = `${d.school} · ${d.name}`;

  // ②③ 방향별 — 처음 각도만 다르고 끌면 돈다
  const YAW = { front: 0, angle: 0.95, back: Math.PI };
  document.querySelectorAll('[data-view]').forEach((btn) => {
    const v = btn.dataset.view, isBare = v.indexOf('bare-') === 0, dir = v.replace('bare-', '');
    const st = Stage(btn, { camY: 1.6, lookY: 1.4, dist: 6.4, yaw: YAW[dir] || 0, coins: 4 });
    if (st) st.setChar(isBare ? bare() : d.build());
  });

  // ⑤ 나란히 — 정지 그림
  const grid = $('grid');
  ['hanyang-erica', 'hanyang', 'khu', 'cau', 'sungshin', 'hufs'].forEach((k) => {
    const m = MASCOTS[k]; if (!m) return;
    const box = document.createElement('div'); box.className = 'm' + (k === 'hanyang-erica' ? ' me' : '');
    const im = document.createElement('img'); im.alt = ''; const src = thumb(m.build, 240); if (src) im.src = src;
    const nm = document.createElement('b'); nm.textContent = m.name;
    const sc = document.createElement('span'); sc.textContent = m.school;
    box.append(im, nm, sc); grid.appendChild(box);
  });
})();
