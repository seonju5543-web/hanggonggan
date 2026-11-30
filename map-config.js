/* 학생지도 — 네이버 지도 설정 (2026-11-29 · 계획서 docs/designs/student-map-plan.md 8절 0단계)
   naverClientId: 네이버 클라우드 콘솔 → Maps → Application(Web Dynamic Map · 서비스 URL = 앱 주소)의 **Client ID**.
   🔴 비어 있으면 지도 칸이 안 나온다(목록만) — 다른 *-config.js 와 같은 스위치. Client ID 는 공개되는 값(앱 주소로 잠긴다)이라 여기 둔다.
      Client Secret 은 여기 넣지 않는다. */
const MAP_CONFIG = { naverClientId: '' };
