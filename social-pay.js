/* ============================================================
   한대장 — 결제 · 본인확인 창 (2026-11-28 · social-pay.html 한 장만 쓴다)
   ------------------------------------------------------------
   주소의 ?mode= 로 갈린다
     · mode=pay&order=<주문 번호>  — 토큰 구매. 주문은 앱에서 서버 함수(order_create)가 이미 만들었다.
     · mode=idv                    — 휴대폰 본인확인(성인 확인).

   🔴 여기서 정하는 값은 하나도 없다
     · 금액 — 서버 표(token_orders)에서 읽은 내 주문의 금액을 그대로 결제창에 넘긴다. 주소에 금액을 싣지 않는다.
     · 토큰 — 결제창이 닫히면 서버(/pay/confirm)에 "이 결제 번호를 확인해 달라"고만 한다. 서버가 결제사에 직접 물어
              결제됨·금액·주문이 맞을 때만 적립한다(supabase/migrations/0010 order_paid). 이 파일이 "됐다"고 말해도 소용없다.
     · 성인 — 서버(/idv/confirm)가 결제사에 물어 생년월일로 판단한다. 이 파일은 이름·생년월일·전화번호를 받지 않는다.
   🔴 결제창에 넘기는 customData.orderId 가 "이 결제는 이 주문의 것"의 근거다(server/social/README.md 「앱이 지킬 것」).
   🔴 휴대폰에서는 결제창이 화면을 통째로 넘겼다가 이 주소로 되돌아온다(redirectUrl) — 그때는 주소에 붙어 온 번호로 이어서 확인한다.

   ⚠️ 포트원 문서로 확인한 것: 스크립트 주소 · requestPayment 의 필수 칸 · 응답과 되돌아온 주소의 칸(paymentId·code·message).
      실제 결제사와 맞춰 본 적은 없다(계약 전). 본인확인 쪽 응답 칸은 결제와 같은 꼴(identityVerificationId·code·message)로 보고 썼다.
   ============================================================ */
(function () {
  'use strict';
  const $id = (id) => document.getElementById(id);
  const say = (title, text) => { $id('sp-title').textContent = title; $id('sp-text').textContent = text || ''; };
  const q = new URLSearchParams(location.search);
  const mode = q.get('mode');
  const cfg = (typeof SOCIAL_CONFIG !== 'undefined' && SOCIAL_CONFIG) || {};
  const po = cfg.portone || {};
  const here = location.origin + location.pathname;
  /* 앱으로 돌아갈 탭(2026-12-19 커뮤니티 재설계 R0 · synthesis 9절 12 · GT-06) — 결제는 지갑 · 본인확인은 시작한 탭
     (과팅 · 지갑에서 토큰을 사려다 왔으면 지갑). 전에는 늘 지갑으로 돌아가 과팅 문턱에서 온 학생이 길을 잃었다.
     🔴 주소의 back 은 밖에서 온 글자다 — 아는 이름 둘만 받는다(앱 social.js scBackTab 도 탭 이름을 한 번 더 거른다).
        휴대폰에서 창을 거쳐 되돌아오는 주소(redirectUrl)에도 실어야 끝까지 간다 */
  const backTab = mode === 'idv' && q.get('back') !== 'wallet' ? 'gating' : 'wallet';
  const idvHere = `${here}?mode=idv&back=${backTab}`;
  if ($id('sp-back')) $id('sp-back').href = 'index.html#community/' + backTab;
  const newId = (prefix) => {
    const a = new Uint8Array(16);
    crypto.getRandomValues(a);
    return prefix + Array.from(a, (b) => b.toString(16).padStart(2, '0')).join('');   // 영문·숫자만(그것만 받는 결제사가 있다)
  };
  /* 돈 문제의 다음 걸음 — 이 창은 문의처 설정(support-config.js)을 싣지 않아 주소를 못 보인다. 앱 안의 길을 적는다 */
  const ASK = '앱의 MY › 설정 › 고객센터로 문의해 주세요.';
  const FAIL = {
    login: '로그인이 풀렸어요. 앱에서 다시 로그인해 주세요.',
    not_verified: '학교 확인을 먼저 마쳐 주세요.',
    idv_taken: '이미 다른 계정에서 확인한 사람이에요.',
    idv_failed: '본인확인을 마치지 못했어요. 다시 시도해 주세요.',
    not_paid: '결제가 끝나지 않았어요. 앱의 지갑에서 다시 시작해 주세요.',
    order_mismatch: '주문과 결제가 맞지 않아요. ' + ASK,
    not_found: '주문을 찾지 못했어요. 앱의 지갑에서 다시 시작해 주세요.',
    network: '인터넷 연결을 확인해 주세요.',
  };
  const failText = (code) => FAIL[code] || '문제가 생겼어요. 잠시 후 다시 시도해 주세요.';

  async function worker(path, body) {
    const token = typeof freshAccessToken === 'function' ? await freshAccessToken() : null;
    if (!token) return { ok: false, json: { error: 'login' } };
    try {
      const res = await fetch(String(cfg.endpoint).replace(/\/+$/, '') + path, {
        method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token }, body: JSON.stringify(body),
      });
      return { ok: res.ok, json: await res.json().catch(() => null) };
    } catch (e) { return { ok: false, json: { error: 'network' } }; }
  }

  /* 큰 단추 하나 — 글자와 할 일을 갈아 끼운다(누르면 숨는다 · 두 번 눌리지 않게) */
  function goBtn(label, run) {
    const go = $id('sp-go');
    go.textContent = label;
    go.hidden = false;
    go.onclick = () => { go.hidden = true; run(); };
  }

  /* ---------------- 결제 ---------------- */
  const payUrl = (orderId) => `${here}?mode=pay&order=${encodeURIComponent(orderId)}`;
  async function payConfirm(paymentId, orderId) {
    say('결제를 확인하고 있어요…', '창을 닫지 마세요.');
    /* 🔴 서버가 답할 때까지 주소에 결제 번호를 남긴다 — 먼저 지우면 확인이 끊긴 뒤 새로고침한 학생에게 「결제하기」가 다시 나와 두 번 결제한다 */
    history.replaceState(null, '', payUrl(orderId) + '&paymentId=' + encodeURIComponent(paymentId));
    const res = await worker('/pay/confirm', { paymentId, orderId });
    const st = res.json && res.json.status;
    if (res.ok && st) history.replaceState(null, '', payUrl(orderId));
    if (res.ok && (st === 'paid' || st === 'already')) { say('토큰이 들어왔어요', '지갑에서 볼 수 있어요.'); return; }
    if (res.ok && st) { say('결제를 끝내지 못했어요', res.json.cancelled === false ? '결제가 취소되지 않았을 수 있어요. ' + ASK : '결제는 취소됐어요. 다시 시도해 주세요.'); return; }
    say('결제를 확인하지 못했어요', failText(res.json && res.json.error));
    goBtn('다시 확인', () => payConfirm(paymentId, orderId));
  }
  /* failed — 결제창을 거쳐 실패로 되돌아왔다(휴대폰): 그 말을 보이되 「결제하기」를 다시 준다 */
  async function payStart(orderId, failed) {
    const rows = await sbAuthed(`/rest/v1/token_orders?id=eq.${encodeURIComponent(orderId)}&select=id,tokens,amount_krw,status`);
    const o = rows.ok && Array.isArray(rows.json) ? rows.json[0] : null;
    if (!rows.ok) {   // 못 받은 것과 없는 것은 다르다
      say(failed ? '결제를 마치지 못했어요' : '주문을 불러오지 못했어요', rows.status === 401 ? FAIL.login : FAIL.network);
      goBtn('다시 불러오기', () => payStart(orderId, failed));
      return;
    }
    if (!o) { say('주문을 찾지 못했어요', '앱의 지갑에서 다시 시작해 주세요.'); return; }
    if (o.status !== 'ready') { say('이미 끝난 주문이에요', '앱의 지갑에서 확인해 주세요.'); return; }
    say(`토큰 ${o.tokens}개`, `${Number(o.amount_krw).toLocaleString('ko-KR')}원을 결제해요. 산 토큰이 그대로 남아 있으면 환불을 요청할 수 있어요.`);
    if (failed) say('결제를 마치지 못했어요', `결제창을 닫았거나 결제가 거절됐어요. 토큰 ${o.tokens}개 · ${Number(o.amount_krw).toLocaleString('ko-KR')}원`);
    const run = async () => {
      const paymentId = newId('pay');
      let r;
      try {
        r = await PortOne.requestPayment({
          storeId: po.storeId, channelKey: po.payChannelKey, paymentId,
          orderName: `한대장 토큰 ${o.tokens}개`, totalAmount: o.amount_krw, currency: 'CURRENCY_KRW', payMethod: 'CARD',
          customData: { orderId: o.id },
          redirectUrl: payUrl(o.id),
        });
      } catch (e) { r = { code: 'sdk', message: '' }; }
      if (!r || r.code) { say('결제를 마치지 못했어요', '결제창을 닫았거나 결제가 거절됐어요.'); goBtn('결제하기', run); return; }
      payConfirm(r.paymentId || paymentId, o.id);
    };
    goBtn('결제하기', run);
  }

  /* ---------------- 본인확인 ---------------- */
  async function idvConfirm(identityVerificationId) {
    say('확인하고 있어요…', '창을 닫지 마세요.');
    const res = await worker('/idv/confirm', { identityVerificationId });
    if (res.ok && res.json && res.json.adult === true) { say('성인 확인이 끝났어요', '과팅과 토큰 구매를 쓸 수 있어요.'); return; }
    if (res.ok && res.json && res.json.adult === false) { say('아직 쓸 수 없어요', '과팅과 토큰 구매는 성인만 쓸 수 있어요.'); return; }
    say('확인하지 못했어요', failText(res.json && res.json.error));
  }
  function idvStart(failed) {
    say('성인 확인', '휴대폰으로 본인확인을 해요. 이름·생년월일·전화번호는 저장하지 않아요.');
    if (failed) say('본인확인을 마치지 못했어요', '창을 닫았거나 확인에 실패했어요. 이름·생년월일·전화번호는 저장하지 않아요.');
    const run = async () => {
      const identityVerificationId = newId('idv');
      let r;
      try {
        r = await PortOne.requestIdentityVerification({
          storeId: po.storeId, channelKey: po.idvChannelKey, identityVerificationId, redirectUrl: idvHere,
        });
      } catch (e) { r = { code: 'sdk', message: '' }; }
      if (!r || r.code) { say('본인확인을 마치지 못했어요', '창을 닫았거나 확인에 실패했어요.'); goBtn('본인확인 시작', run); return; }
      idvConfirm(r.identityVerificationId || identityVerificationId);
    };
    goBtn('본인확인 시작', run);
  }

  /* ---------------- 시작 ---------------- */
  const configured = typeof socialConfigured === 'function' && socialConfigured() && po.storeId
    && (mode === 'pay' ? po.payChannelKey : mode === 'idv' ? po.idvChannelKey : false);
  if (!configured) { say('준비 중이에요'); return; }
  if (typeof signedIn !== 'function' || !signedIn()) { say('로그인이 필요해요', '앱에서 로그인한 뒤 다시 시작해 주세요.'); return; }
  if (typeof PortOne === 'undefined') { say('창을 불러오지 못했어요', '인터넷 연결을 확인하고 다시 시도해 주세요.'); return; }
  /* 휴대폰에서 결제창·본인확인 창을 거쳐 되돌아온 경우 — 주소에 번호가 붙어 온다. 주소에서 지워 새로고침으로 두 번 묻지 않게 한다 */
  const back = { paymentId: q.get('paymentId'), idv: q.get('identityVerificationId'), code: q.get('code') };
  if (back.paymentId || back.idv || back.code) history.replaceState(null, '', mode === 'pay' ? payUrl(q.get('order') || '') : idvHere);
  if (mode === 'pay') {
    const order = q.get('order') || '';
    if (back.code) payStart(order, true);
    else if (back.paymentId) payConfirm(back.paymentId, order);
    else payStart(order);
  } else {
    if (back.code) idvStart(true);
    else if (back.idv) idvConfirm(back.idv);
    else idvStart();
  }
}());
