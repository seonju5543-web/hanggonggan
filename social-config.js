/* ============================================================
   한대장 — 커뮤니티 설정 (2026-11-28 · 커뮤니티 · 팀 모집 · 과팅/학팅 · 토큰 지갑)
   ------------------------------------------------------------
   `endpoint` 가 비어 있으면 커뮤니티는 **화면에 아예 안 나온다** — 아래 탭도, 공고 카드의
   「팀원 모집」 줄도, 신청 준비의 토큰도. 서버에 요청도 한 건 안 보낸다.
   (push-config.js · chat-config.js 와 같은 방식 — 앱 코드는 고칠 것이 없다.)

   켜는 순서는 `server/social/README.md`:
     ① Supabase SQL Editor 에 supabase/migrations/0009~0013 을 차례로 붙여 넣는다
     ② server/social/ 워커를 올리고 시크릿을 넣는다
     ③ 그 워커 주소를 아래 endpoint 에 적고 배포한다

   endpoint    : 커뮤니티 서버 주소 (예: https://handaejang-social.○○○.workers.dev)
   chargeApply : 「신청 준비」에 토큰을 쓰게 한다(2026-11-28 개발자 지시 — 사용 경로 1 「공고 신청」).
                 🔴 켜져 있으면 **로그인하지 않은 학생은 신청 준비를 시작할 수 없다**(지갑이 없다).
                    로그인만 하면 첫 로그인 적립으로 몇 번은 쓸 수 있다. 값은 서버 표 token_prices 'apply.prep'
                    — 0 으로 두면 토큰 없이 지나간다. 끄려면 false.
   portone     : 결제·본인확인 창(social-pay.html)이 쓰는 공개 값. 비어 있으면 「토큰 사기」「성인 확인」 단추가 안 나온다.
                 storeId · payChannelKey · idvChannelKey — 포트원 관리자 화면의 값(비밀값이 아니다).

   ※ 여기에는 비밀값이 없다. 만능 열쇠·메일 열쇠·결제 비밀 열쇠는 서버에만 둔다.
   ============================================================ */
const SOCIAL_CONFIG = {
  endpoint: '',
  chargeApply: true,
  portone: { storeId: '', payChannelKey: '', idvChannelKey: '' },
};

/* 커뮤니티가 켜졌는가 — social.js 가 이 함수 하나로 판단한다.
   로그인 서버(supabase-config.js)가 없으면 커뮤니티도 없다(회원이 없다). */
function socialConfigured() {
  return !!(SOCIAL_CONFIG.endpoint)
    && typeof supabaseConfigured === 'function' && supabaseConfigured();
}
function socialPayConfigured() {
  const p = SOCIAL_CONFIG.portone || {};
  return socialConfigured() && !!(p.storeId && p.payChannelKey);
}
function socialIdvConfigured() {
  const p = SOCIAL_CONFIG.portone || {};
  return socialConfigured() && !!(p.storeId && p.idvChannelKey);
}

if (typeof module !== 'undefined' && module.exports) module.exports = { SOCIAL_CONFIG, socialConfigured, socialPayConfigured, socialIdvConfigured };
