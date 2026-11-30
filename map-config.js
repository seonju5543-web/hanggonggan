/* 학생지도 — 네이버 지도 설정 (2026-11-29 · 계획서 docs/designs/student-map-plan.md 8절 0단계)
   naverClientId: 네이버 클라우드 콘솔 → Maps → Application(Web Dynamic Map · 서비스 URL = 앱 주소)의 **Client ID**.
   🔴 비어 있으면 지도 칸이 안 나온다(목록만) — 다른 *-config.js 와 같은 스위치. Client ID 는 공개되는 값(앱 주소로 잠긴다)이라 여기 둔다.
      Client Secret 은 여기 넣지 않는다.
   enabled: 🔴 학생 화면에 「우리 학교 주변」을 보일지 — 개발자가 시안을 승인할 때까지 false(2026-11-29 지시 "아직 배포하지 말고 시안 만들어 보고 내가 승인하면 배포").
      false 면 홈 줄이 없고 가게 파일도 받지 않는다(로봇은 계속 모은다). 켜는 것은 개발자 승인 뒤에만. */
const MAP_CONFIG = { enabled: false, naverClientId: 'xcb2ilrai7' };   // Client ID 2026-11-30 개발자 발급(Maps · Web Dynamic Map · 서비스 URL = 앱 주소)
