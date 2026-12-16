/* 학교별 마스코트 — 2026-11-19 에 더한 학교 */
(function () {
  'use strict';
  if (!window.K) return;
  const { mat, sph, tube, chibi, eyes, cheeks, ear, smile, register } = K;

  /* 성신여대 수룡이 — 2017 재학생 캐릭터 공모전 당선작(개발자 제공 그림). 흰 몸의 아기 용 · 보라 사슴뿔 · 이마 소용돌이 · 큰 눈 ·
     끝이 말린 꼬리 · 품에 안은 수정 구슬. 과잠 보라는 그림의 주조색(Sungshin Bright Violet)을 눈으로 맞춘 임시 값 */
  register('sungshin', { school: '성신여자대학교', name: '수룡이', build() {
    const W = 0xf6f3ff, V = 0x4a3f9f, L = 0xb9b3ea;
    const ch = chibi({ body: W, belly: 0xffffff, jacket: { color: V, letter: 'S' } });
    eyes(ch, { x: 0.27, y: 0.02, r: 0.12 });
    cheeks(ch, { x: 0.47, y: -0.17, color: 0xf7b9d3 });
    smile(ch, { y: -0.22, r: 0.08, color: V });
    ear(ch, { x: 0.66, y: 0.12, r: 0.13, color: W, inner: L, sx: 1.4, sy: 0.75 });
    // 사슴뿔 — 줄기 하나에 가지 둘
    [-1, 1].forEach((s) => {
      const m = mat(V, 0.6);
      ch.head.add(tube([[s * 0.24, 0.56, 0], [s * 0.32, 0.86, 0], [s * 0.5, 1.08, 0]], 0.045, m));
      ch.head.add(tube([[s * 0.31, 0.8, 0], [s * 0.18, 0.98, 0]], 0.036, m));
      ch.head.add(tube([[s * 0.4, 0.96, 0], [s * 0.6, 0.94, 0]], 0.034, m));
      [[0.5, 1.08], [0.18, 0.98], [0.6, 0.94]].forEach(([x, y]) => ch.head.add(sph(0.05, m, s * x, y, 0)));
    });
    // 이마 소용돌이
    const swirl = K.torus(0.075, 0.02, mat(L, 0.6), Math.PI * 1.5); ch.on(swirl, 0, 0.36, 0.005);
    // 끝이 말린 꼬리
    const tail = new K.T.Group(); tail.position.set(0, 0.42, -0.5);
    tail.add(tube([[0, 0, 0], [0.2, 0.1, -0.22], [0.42, 0.34, -0.26], [0.4, 0.62, -0.2], [0.24, 0.64, -0.18], [0.26, 0.48, -0.2]], 0.085, mat(W, 0.75)));
    tail.add(sph(0.1, mat(L, 0.7), 0.26, 0.48, -0.2)); ch.squash.add(tail); ch.tail = tail;
    // 수정 구슬 — 앞섶 앞에 품는다
    ch.squash.add(sph(0.2, mat(0x8f86e6, 0.25, 0.1), 0, 0.72, 0.62));
    ch.squash.add(sph(0.055, new K.T.MeshBasicMaterial({ color: 0xffffff }), 0.07, 0.8, 0.78));
    return ch;
  } });
})();

/* ── 한양대 ERICA 하냥이 (2026-12-05 · 개발자 지시 "ERICA에 하냥이 시안 만들어줘" → "끝나면 바로 배포해도 돼") ──
   앱에서 ERICA 는 서울 한양대와 별개 학교라 하이리온이 아니라 하냥이가 선다. 시안·검증 경위 docs/designs/mascot-survey.md 「한양대 ERICA 추가」 ·
   허락 창구 docs/designs/mascot-permissions.md(ERICA 는 변형 캐릭터를 먼저 승인받으라는 규정 — 빼 달라면 app-mascot.js MASCOT_OFF). */
/* 한양대 ERICA 하냥이 — 학교 공식 그림(학교 블로그 「냥비비 사용법」 표지 얼굴 · 「하냥이 캐릭터 매뉴얼」 표지 온몸)을 kit 의 2등신 틀로 빚는다.
   흰 아기 사자 · 머리보다 훨씬 큰 파란 뭉게구름 갈기(#2562A1) · 정수리에서 이마로 늘어진 굵은 앞머리 한 가닥(끝이 보는 쪽 오른쪽 아래)
   · 갈기 안쪽 테두리에 걸친 큰 흰 귀(살구색 안쪽은 위·바깥 — 아래·안쪽은 얼굴이 가린다) · 반짝이 없는 세로 알약 눈 · 안쪽이 내려간 짧은 눈썹
   · 코 막대 → 세로 줄 → ω → 아래로 뾰족한 벌린 입(빨강 + 분홍 혀) · 남색 큰 굵은 'H' 배꼽 · 가는 흰 꼬리 끝 파란 불꽃 술(보는 쪽 오른쪽 뒤).
   학교 활용 가이드(뉴스H 2023-03-24)가 못 박은 셋 — 갈기 색은 바꾸지 않는다 · 배꼽 'H' 는 늘 보인다(과잠 앞섶 틈 phi 0) · 송곳니는 보는 쪽 오른쪽(+x) 하나.
   과잠은 매뉴얼이 허락한 '아이덴티티를 해치지 않는 소품'으로 입히고, 과잠 없는 공식 모습은 등록의 bare 로 함께 내놓는다. */
(function () {
  'use strict';
  if (!window.K) return;
  const { T, mat, sph, tube, chibi, register } = K;

  const WHITE = 0xffffff;
  const MANE = 0x2562a1;        // 갈기·앞머리·꼬리 술 — 공식 채움색(분홍 갈기가 학교가 실은 '틀린 예')
  const NAVY = 0x1b4166;        // 눈·눈썹·코·입 테·배꼽 H
  const APRICOT = 0xffd9a1;     // 귀 안쪽
  const PINK = 0xf8b4b1;        // 볼 · 혀
  const RED = 0xe0605a;         // 벌린 입 안 위쪽
  const KIT_CHEEK = 0xffb3a0;   // mood.js 가 '볼 자리'를 찾는 색 — 보이지 않는 표식에만 쓴다(보이는 볼은 공식 분홍)
  const JACKET = { color: 0x0e4a84, letter: 'H' };   // 한양대 지정색 과잠 — 이 한 줄만 바꾸면 된다

  // 머리 공(chibi 의 headR · headSx · headSy · 앞뒤 0.98) — 얼굴 반폭 0.70 이 아래 모든 얼굴 치수의 잣대다
  const R = 0.72, SX = 0.97, SY = 0.94, SZ = 0.98;
  const A = R * SX, B = R * SY, C = R * SZ;
  const ZAX = new T.Vector3(0, 0, 1);
  const surfZ = (x, y) => C * Math.sqrt(Math.max(0, 1 - (x / A) ** 2 - (y / B) ** 2));
  const normalAt = (x, y) => new T.Vector3(x / (A * A), y / (B * B), surfZ(x, y) / (C * C)).normalize();

  /* 얼굴 치수 — ref6(얼굴 반폭 240px)에서 픽셀로 잰 값을 얼굴 반폭 0.70 에 맞춰 옮겼다. 눈 높이 = 코 막대 높이(eyeY) ·
     눈썹·볼·입은 눈 높이 기준. 눈을 머리 중심보다 살짝 올려 턱까지 거리가 공식 표지(눈~턱 = 얼굴 반폭의 1.1배)에 가깝다 */
  const F = { eyeX: 0.31, eyeY: 0.04, browY: 0.26, cheekX: 0.4, cheekY: -0.13, mouth: 1.1 };

  const capsule = (r, len, m, segs) => new T.Mesh(new T.CapsuleGeometry(r, Math.max(0.001, len), 4, segs || 10), m);
  const shapeOf = (pts) => { const s = new T.Shape(); s.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) s.lineTo(pts[i][0], pts[i][1]); return s; };

  /* 2D 모양(얼굴 좌표)을 얼굴 겉면에 감싸 붙인다 — 납작한 판을 그대로 붙이면 곡면에서 가장자리가 뜨거나 묻힌다 */
  function wrapGeo(geo, lift) {
    const p = geo.attributes.position, nm = geo.attributes.normal, q = new T.Quaternion(), v = new T.Vector3();
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), n = normalAt(x, y), s = surfZ(x, y), h = z + lift;
      p.setXYZ(i, x + n.x * h, y + n.y * h, s + n.z * h);
      if (nm) { q.setFromUnitVectors(ZAX, n); v.set(nm.getX(i), nm.getY(i), nm.getZ(i)).applyQuaternion(q); nm.setXYZ(i, v.x, v.y, v.z); }
    }
    p.needsUpdate = true; if (nm) nm.needsUpdate = true; geo.computeBoundingSphere(); return geo;
  }

  /* 얼굴 겉면을 따라 눕힌, 굵기가 변하는 가닥 — 앞머리. path: 얼굴 좌표 점들 · wid/thk: 점마다 반폭·반두께.
     폭은 얼굴 평면(xy)에서 길의 수직 방향으로 잰다 — 겉면 법선으로 재면 정수리(법선이 위를 향함)에서 폭이 앞뒤로 돌아가
     뿌리가 정면에서 가늘어지고(이마 흰 틈) 비스듬히 보면 모자 챙처럼 선다 */
  function lockGeo(path, wid, thk) {
    const curve = new T.CatmullRomCurve3(path.map((p) => new T.Vector3(p[0], p[1], 0)));
    const N = 40, M = 14, pos = [], idx = [], n2 = path.length - 1;
    const at = (arr, u) => { const f = u * n2, i = Math.min(n2 - 1, Math.floor(f)); return arr[i] + (arr[i + 1] - arr[i]) * (f - i); };
    for (let i = 0; i <= N; i++) {
      const u = i / N, c = curve.getPoint(u), tg = curve.getTangent(u), tl = Math.hypot(tg.x, tg.y) || 1;
      const b = { x: -tg.y / tl, y: tg.x / tl };
      const w = at(wid, u), h = at(thk, u);
      for (let j = 0; j < M; j++) {
        const a = (j / M) * Math.PI * 2, x = c.x + b.x * Math.cos(a) * w, y = c.y + b.y * Math.cos(a) * w;
        const nn = normalAt(x, y), up = Math.sin(a) * h + h * 0.35;
        pos.push(x + nn.x * up, y + nn.y * up, surfZ(x, y) + nn.z * up);
      }
    }
    for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) {
      const a = i * M + j, b2 = i * M + ((j + 1) % M), c2 = (i + 1) * M + j, d = (i + 1) * M + ((j + 1) % M);
      idx.push(a, b2, c2, b2, d, c2);
    }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
  }

  function build(bare) {
    const ch = chibi({ body: WHITE, hand: WHITE, feet: WHITE, headR: R, headSx: SX, headSy: SY, jacket: bare ? null : JACKET });
    const head = ch.head;
    const white = mat(WHITE, 0.75), mane = mat(MANE, 0.82), navy = mat(NAVY, 0.5);

    // 얼굴 위에 붙이기 — 물체의 +z 를 그 자리 겉면 바깥 방향으로(달걀꼴 머리라 ch.on 의 공 근사보다 정확하다)
    const stick = (o, x, y, off, spin) => {
      const n = normalAt(x, y); o.position.set(x, y, surfZ(x, y)).addScaledVector(n, off || 0);
      o.quaternion.setFromUnitVectors(ZAX, n); if (spin) o.rotateZ(spin); head.add(o); return o;
    };
    const onFace = (x, y, off) => { const n = normalAt(x, y); return new T.Vector3(x, y, surfZ(x, y)).addScaledVector(n, off); };

    /* ── 갈기 — 머리보다 훨씬 큰 뭉게구름. 공식 표지(crop-cover)의 윤곽을 얼굴 반폭 0.70 잣대로 옮겨 앞 둘레 큰 혹 일곱으로 빚는다:
       정수리 큰 혹 하나가 귀 위로 높이 솟고(꼭대기 ≈ 귀 끝 + 얼굴 너비의 0.3) · 양옆 위·가운데·아래 혹이 볼 높이까지 내려온다 ·
       보는 쪽 왼쪽 위 혹이 조금 더 크다(표지 · ref6) — 고른 꽃잎 테두리가 아니라 크기가 다른 구름 혹. 너비는 얼굴의 1.5배.
       혹 앞면은 z 0.16 아래 — 귀가 갈기 앞에 서고, 식은땀(머리 옆 z≈0.4)이 갈기 속에 묻히지 않는다 */
    const FRONT = [   // [x, y, z, 반지름] — 정수리 · 왼쪽 위 · 오른쪽 위 · 왼쪽 가운데 · 오른쪽 가운데 · 왼쪽 아래 · 오른쪽 아래
      [0.0, 0.86, -0.3, 0.44], [-0.64, 0.72, -0.24, 0.355], [0.66, 0.7, -0.24, 0.33],
      [-0.73, 0.16, -0.24, 0.34], [0.73, 0.17, -0.24, 0.33], [-0.6, -0.36, -0.24, 0.31], [0.6, -0.35, -0.24, 0.3]];
    FRONT.forEach(([x, y, z, r]) => head.add(sph(r, mane, x, y, z, 1, 1, 1.05)));
    // 혹 사이를 받치는 납작한 판 — 혹 사이 홈을 얕게(표지처럼 혹이 한 덩어리 구름에 붙은 물결 · 따로 노는 풍선 묶음이 아니게)
    head.add(sph(1, mane, 0, 0.22, -0.42, 1.0, 0.98, 0.4));
    /* 둘째 줄 — 앞 혹마다 바로 뒤(z -0.62)에 조금 작고 조금 안쪽인 혹. 앞에서는 앞 혹 뒤에 숨어 윤곽 혹 수가 그대로이고,
       옆·비스듬히에서는 두 번째 줄이 되어 공 한 줄 + 매끈한 뒤통수가 아니라 한 덩어리 구름으로 읽힌다 */
    FRONT.forEach(([x, y, , r], i) => {
      if (i === 0) head.add(sph(0.42, mane, 0, 0.8, -0.66, 1, 1, 1.05));   // 정수리 혹 뒤 — 옆에서 정수리가 뒤로 이어지는 둘째 혹
      else head.add(sph(r - 0.02, mane, x * 0.92, 0.2 + (y - 0.2) * 0.92, -0.62, 1, 1, 1.05));
    });
    // 뒤 덩어리 — 뒤통수와 목덜미까지 덮는다(뒤에서 볼 때 갈기와 몸 사이 흰 띠가 안 보이게)
    head.add(sph(0.82, mane, 0, 0.14, -0.5, 1.08, 1.06, 0.85));
    // 뒤 덩어리 위 얕은 혹 넷(겉면에서 0.09 쯤 솟음) — 뒤·옆에서 매끈한 헬멧이 아니라 구름 덩어리로 읽히게(덩어리 수는 하이리온의 1.5배 안)
    [[-0.4, 0.62, -0.7, 0.38], [0.4, 0.6, -0.71, 0.38], [-0.44, -0.12, -0.8, 0.36], [0.44, -0.12, -0.8, 0.36]].forEach(([x, y, z, r]) => head.add(sph(r, mane, x, y, z)));

    /* 앞머리 한 가닥 — ref6 윤곽 그대로: 뿌리는 귀에서 귀까지 채우고(왼쪽 -0.215 ~ 오른쪽 귀 안쪽 테 0.28 — 이마 흰 틈이 없다),
       오른쪽 가장자리는 오른쪽 귀 안쪽 테를 따라 거의 곧게 내려오고, 왼쪽 가장자리는 불룩하게 내려와 오른쪽으로 쓸려
       끝이 눈썹 높이 · 이마 가운데보다 보는 쪽 오른쪽(+x 0.19)에서 아래를 향해 뾰족하다. 두께는 뿌리 0.07 → 끝 0.008 — 더 얇으면 비스듬히·옆에서 머리띠처럼 납작해 보이고(2차 검증 둘 다 지적), 더 두꺼우면 모자 챙처럼 선다 */
    head.add(new T.Mesh(lockGeo(
      [[0.032, 0.77], [0.032, 0.66], [0.03, 0.56], [0.047, 0.47], [0.08, 0.4], [0.128, 0.352], [0.19, 0.322]],
      [0.248, 0.238, 0.22, 0.188, 0.14, 0.078, 0.006], [0.07, 0.068, 0.062, 0.054, 0.044, 0.028, 0.008]), mane));

    /* ── 귀 — 큰 흰 귀(r 0.29)가 갈기 안쪽 테두리에 걸친다. 살구색 안쪽은 귀와 같은 중심의 원인데 아래·안쪽이 얼굴선(빗금)에 잘린 반달이다
       — ref6 그대로 위·바깥만 살구색이고 아래·안쪽 흰색은 얼굴과 이어진다(곰 얼굴 윤곽). 반달은 귀 앞면 곡면에 감싸 붙인다 */
    const EAR = 0.29, EAR_SZ = 0.55, AR = EAR * 0.61;
    [-1, 1].forEach((s) => {
      const g = new T.Group(); g.position.set(s * 0.52, 0.53, 0.12); g.rotation.y = s * 0.15;
      g.add(sph(EAR, white, 0, 0, 0, 1, 1, EAR_SZ));
      // 반달: 원(반지름 AR)에서 안쪽-아래 방향 n 으로 AR·0.32 넘는 부분을 잘라 낸다
      const nx = -s / Math.SQRT2, ny = -1 / Math.SQRT2, cut = AR * 0.32, RING = 8, SEG = 48, pos = [], idx = [];
      for (let i = 0; i <= RING; i++) for (let j = 0; j < SEG; j++) {
        const q = (j / SEG) * Math.PI * 2, rr = (i / RING) * AR;
        let x = Math.cos(q) * rr, y = Math.sin(q) * rr; const d = x * nx + y * ny;
        if (d > cut) { x -= nx * (d - cut); y -= ny * (d - cut); }
        pos.push(x, y, EAR_SZ * Math.sqrt(Math.max(0, EAR * EAR - x * x - y * y)) + 0.004);   // 귀 앞면 곡면 위로
      }
      for (let i = 0; i < RING; i++) for (let j = 0; j < SEG; j++) {
        const a0 = i * SEG + j, a1 = i * SEG + (j + 1) % SEG, b0 = a0 + SEG, b1 = a1 + SEG; idx.push(a0, b0, a1, a1, b0, b1);
      }
      const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); geo.setIndex(idx);
      geo.computeVertexNormals(); g.add(new T.Mesh(geo, mat(APRICOT, 0.8)));
      head.add(g); ch.ears.push(g);
    });

    // ── 눈 — 세로 알약 · 남색 · 반짝이 없이 무광(거칠기 0.95) · 깜빡임은 묶음 크기(ch.eyes)
    [-1, 1].forEach((s) => {
      const g = new T.Group(), p = capsule(0.034, 0.114, mat(NAVY, 0.95), 12); p.scale.z = 0.4; g.add(p);
      stick(g, s * F.eyeX, F.eyeY, 0.004); ch.eyes.push(g);
    });
    /* 눈썹 — 짧고 굵은 남색 막대 · 안쪽 끝이 내려간 야무진 표정. 막대는 세로(y)로 만들어져 있어 π/2 + s·기울기로 눕힌다
       (왼쪽 눈썹 s=-1 은 오른쪽 끝이, 오른쪽 눈썹은 왼쪽 끝이 내려간다 — 반대로 하면 시무룩한 얼굴이 된다) */
    [-1, 1].forEach((s) => { const b = capsule(0.021, 0.074, mat(NAVY, 0.9)); b.scale.z = 0.6; stick(b, s * F.eyeX, F.eyeY + F.browY, 0.006, Math.PI / 2 + s * 0.45); });
    /* 볼 — 눈 아래 바깥쪽 분홍 가로 알약 + mood.js 가 화남·좋아함 볼을 얹을 자리를 알려 주는 보이지 않는 표식.
       🔗 표식 색 KIT_CHEEK(0xffb3a0)은 mood.js buildRig 의 cheekParts 가 머리 속 메시를 '그 색'으로 찾는 약속이다 —
       mood.js 가 볼 찾는 법을 바꾸면 이 표식도 같이 고친다(안 고치면 볼이 눈 밑 기본 자리로 조용히 물러난다).
       표식은 보이는 볼보다 조금 안쪽(0.37) — 고개를 돌렸을 때 납작한 연출 볼이 얼굴 윤곽 밖으로 덜 삐져나온다 */
    [-1, 1].forEach((s) => {
      const c = capsule(0.032, 0.11, mat(PINK, 0.85)); c.scale.z = 0.28; stick(c, s * F.cheekX, F.eyeY + F.cheekY, 0.002, Math.PI / 2);
      const k = capsule(0.032, 0.11, mat(KIT_CHEEK, 0.8)); k.scale.z = 0.28; k.visible = false; stick(k, s * 0.37, F.eyeY + F.cheekY, 0.002, Math.PI / 2);
    });

    /* ── 코·입 — crop-mouth 그대로: 코(가로 막대) → 가운데 세로 줄 → 양쪽 ω 두 호 → 아래로 뾰족한 물방울 입(위 빨강 · 아래 분홍 혀)
       → 송곳니 하나(+x · 위 호에서 내려와 입 테 바깥으로 걸친 흰 세모). 치수는 코 중심 기준 m 배 */
    const m = F.mouth, Y0 = F.eyeY, P = (x, y) => [x * m, Y0 + y * m];
    const nose = capsule(0.016, 0.042 * m, navy); nose.scale.z = 0.7; stick(nose, 0, Y0, 0.006, Math.PI / 2);
    const stem = capsule(0.013, 0.07 * m, navy); stem.scale.z = 0.7; stick(stem, 0, Y0 - 0.042 * m, 0.005);
    // ω — 두 호가 세로 줄 밑에서 뾰족하게 만난다(하나로 이으면 가운데가 뭉개져 납작한 w 가 된다)
    [-1, 1].forEach((s) => {
      const arc = [[-0.113, -0.042], [-0.109, -0.067], [-0.095, -0.088], [-0.073, -0.098], [-0.05, -0.097], [-0.028, -0.09], [-0.004, -0.076]].map(([x, y]) => onFace(...P(s * x, y), 0.006));
      head.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(arc), 24, 0.0145, 8), navy));
      const tip = sph(0.0145, navy); tip.position.copy(arc[0]); head.add(tip);
    });
    // 입 — 남색 테(겉면에서 살짝 솟음) · 안쪽 빨강 · 아래 분홍 혀(윗변이 위로 불룩)
    const outer = new T.Shape(); outer.moveTo(...P(-0.055, -0.094)); outer.quadraticCurveTo(...P(0, -0.083), ...P(0.055, -0.094));
    outer.bezierCurveTo(...P(0.057, -0.16), ...P(0.028, -0.262), ...P(0.0065, -0.281)); outer.quadraticCurveTo(...P(0, -0.287), ...P(-0.007, -0.281));
    outer.bezierCurveTo(...P(-0.028, -0.262), ...P(-0.057, -0.16), ...P(-0.055, -0.094));
    const inner = () => { const s = new T.Shape(); s.moveTo(...P(-0.033, -0.106)); s.quadraticCurveTo(...P(0, -0.098), ...P(0.033, -0.106)); s.bezierCurveTo(...P(0.035, -0.16), ...P(0.017, -0.236), ...P(0, -0.256)); s.bezierCurveTo(...P(-0.017, -0.236), ...P(-0.035, -0.16), ...P(-0.033, -0.106)); return s; };
    outer.holes.push(inner());
    head.add(new T.Mesh(wrapGeo(new T.ExtrudeGeometry(outer, { depth: 0.008, bevelEnabled: true, bevelThickness: 0.005, bevelSize: 0.004, bevelSegments: 2, curveSegments: 10 }), -0.002), navy));
    head.add(new T.Mesh(wrapGeo(new T.ShapeGeometry(inner(), 10), 0.004), mat(RED, 0.55)));
    const tongue = new T.Shape(); tongue.moveTo(...P(-0.028, -0.166)); tongue.quadraticCurveTo(...P(0, -0.148), ...P(0.028, -0.166));
    tongue.bezierCurveTo(...P(0.025, -0.2), ...P(0.013, -0.24), ...P(0, -0.256)); tongue.bezierCurveTo(...P(-0.013, -0.24), ...P(-0.025, -0.2), ...P(-0.028, -0.166));
    head.add(new T.Mesh(wrapGeo(new T.ShapeGeometry(tongue, 10), 0.0055), mat(PINK, 0.6)));
    /* 송곳니 — 남색 테 세모 위에 흰 세모(흰 얼굴 위 흰 이가 테 없이는 사라진다). 공식보다 3할쯤 크게 · 흰 면을 넓게(테는 가늘게) —
       앱 크기에서도 남색 빗금이 아니라 '흰 이 하나'로 읽힌다. 보는 쪽 오른쪽(+x) 하나 */
    head.add(new T.Mesh(wrapGeo(new T.ExtrudeGeometry(shapeOf([P(0.04, -0.1), P(0.097, -0.097), P(0.063, -0.186)]), { depth: 0.008, bevelEnabled: true, bevelThickness: 0.003, bevelSize: 0.005, bevelSegments: 1 }), -0.001), navy));
    head.add(new T.Mesh(wrapGeo(new T.ShapeGeometry(shapeOf([P(0.052, -0.108), P(0.089, -0.106), P(0.0645, -0.17)])), 0.0115), mat(WHITE, 0.5)));

    /* ── 배꼽 'H' — 남색 굵은 고딕(삐침 없는 도형 · 글꼴에 기대지 않는다). 몸 정면 phi 0 · 과잠 앞섶(±0.3)이 열려 있어 입어도 보이고,
       화나서 과잠을 벗어 던질 때도 그대로 남는다 */
    {
      /* 크기: 배 너비(1.21)의 1/5 남짓 — 공식 표지(1/6)보다 조금 키워 앱 크기·목록 썸네일에서도 또렷하게. 반폭 0.115 는 앞섶 틈(±0.3 라디안) 안 각도 0.19.
         획 셋(기둥 둘 · 가운데 가로대)을 잘게 나눈 판으로 만들어 몸 달걀 겉면에 감아 붙인다 — 큰 세모 한 장이면 볼록한 배 속으로 파묻혀 획이 먹힌다 */
      const w = 0.23, h = 0.26, st = 0.076, cb = 0.064, T0 = 0.38, e = ch.e, pos = [], idx = [];
      [[-w / 2, -w / 2 + st, -h / 2, h / 2], [w / 2 - st, w / 2, -h / 2, h / 2], [-w / 2 + st, w / 2 - st, -cb / 2, cb / 2]].forEach(([x0, x1, y0, y1]) => {
        const NX = 4, NY = 10, base = pos.length / 3;
        for (let j = 0; j <= NY; j++) for (let i = 0; i <= NX; i++) {
          const x = x0 + (x1 - x0) * i / NX, y = y0 + (y1 - y0) * j / NY, t = T0 + y / e.H, r = e.rr(t) + 0.008, phi = x / r;
          pos.push(r * Math.sin(phi), e.yy(t), r * Math.cos(phi));
        }
        for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const a = base + j * (NX + 1) + i, b = a + 1, c = a + NX + 1, d = c + 1; idx.push(a, b, d, a, d, c); }
      });
      const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); geo.setIndex(idx); geo.computeVertexNormals();
      ch.squash.add(new T.Mesh(geo, mat(NAVY, 0.6)));
    }

    /* ── 꼬리 — 가는 흰 꼬리가 엉덩이 뒤에서 보는 쪽 오른쪽(+x)으로 나와 위로 휘고, 끝에 파란 불꽃(잎) 술.
       술은 아래가 둥글고 위가 뾰족하며 끝이 몸 쪽으로 기운다(공식 표지).
       · 뿌리는 엉덩이 높이(y 0.34 — 다른 학교 꼬리와 같은 높이) 몸 속에서 나온다: 관 끝(뚜껑 없음)이 몸 안에 묻혀 안 보이고 몸과 이어져 보인다.
       · 살랑임(kit: 꼬리 묶음 z 축 ±0.22 · 돌 때 ±0.25)에도 줄기가 바닥 아래로 꺼지지 않게 낮은 줄기를 바닥에서 띄운다.
       · 술은 표지처럼 크게(높이 0.5) 배~가슴 높이(y 0.7~1.2), 몸 옆 바깥·뒤(x 1.32 · z -0.62)에 — 가만히 서 있을 때도,
         화나서 허리에 손을 얹거나 몽둥이를 쥘 때도(mood.js hips·club) 손과 떨어져 '파란 장갑'으로 읽히지 않는다(화남 프레임마다 화면에서 잰 틈 ≥ 6px) */
    const tail = new T.Group(); tail.position.set(0.12, 0.34, -0.42);
    tail.add(tube([[0, 0, 0], [0.32, -0.05, -0.08], [0.7, -0.03, -0.16], [1.02, 0.08, -0.2], [1.16, 0.24, -0.2], [1.2, 0.38, -0.2]], 0.034, white));
    const prof = []; for (let i = 0; i <= 18; i++) { const u = i / 18; prof.push(new T.Vector2(Math.max(0.0005, 0.175 * Math.pow(Math.sin(Math.PI * u), 0.7) * (1 - 0.5 * u)), u * 0.5)); }
    const tuft = new T.Mesh(new T.LatheGeometry(prof, 18), mane); tuft.position.set(1.2, 0.34, -0.2); tuft.rotation.z = 0.15; tuft.scale.z = 0.7; tail.add(tuft);
    ch.squash.add(tail); ch.tail = tail;

    return ch;
  }

  // bare = 과잠 없는 공식 모습(흰 팔 · 배꼽 H) — 시안 페이지(docs/designs/mockups/mascot-3d/erica.html)가 쓴다 · 앱은 build 만 쓴다
  register('hanyang-erica', { school: '한양대학교 ERICA캠퍼스', name: '하냥이', build: () => build(false), bare: () => build(true) });
})();
