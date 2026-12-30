/* 가짜 시계 — `node -r verify/fake-clock.cjs …` 로 **먼저** 실어 그 프로세스의 '지금'을 옮긴다 (2026-12-31).
   HDJ_FAKE_NOW(ISO 시각 · 예 2027-03-02T03:00:00Z = 그날 정오 KST)가 있을 때만 — 인자 없는 `new Date()` 와 `Date.now()` 만 옮기고
   나머지(Date.parse · 인자 있는 new Date)는 그대로다. 시계는 멈추지 않고 흐른다(경과 시간 재기는 그대로 맞다).
   왜: 검사 표본을 진짜 달력에 맡기면 관문이 날짜를 탄다 — 표본 속 `12. 30.` 마감 하나 때문에 2026-12-31(KST) 하루 동안 로봇 여섯이
   규칙 관문에 걸렸고, 제목에 해가 박힌 표본들은 이듬해 3월 1일부터 한꺼번에 깨질 참이었다. 그날이 와야만 보이고, 오면 로봇 저장이 막힌다.
   쓰는 곳: 관문 표본(verify/health-gates/gate.mjs fakeClock — 박아 둔 날·날짜 돌리기) · 달력 미리 보기(tools/calendar-preview.mjs — 규칙 관문을 미래 날짜로).
   🔴 값이 날짜로 안 읽히면 던진다 — 조용히 진짜 시계로 돌면 '미래에도 통과'라는 틀린 초록불이 된다. */
'use strict';
if (process.env.HDJ_FAKE_NOW) {
  const R = Date;
  const off = R.parse(process.env.HDJ_FAKE_NOW) - R.now();
  if (!Number.isFinite(off)) throw new Error(`fake-clock: HDJ_FAKE_NOW 를 시각으로 못 읽었습니다 — ${process.env.HDJ_FAKE_NOW}`);
  globalThis.Date = class extends R {
    constructor(...a) { if (a.length) super(...a); else super(R.now() + off); }
    static now() { return R.now() + off; }
  };
}
