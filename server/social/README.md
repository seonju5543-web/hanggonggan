# 커뮤니티 서버 켜기 — 개발자가 할 일

> **지금 상태: 꺼짐.** 이 폴더의 코드는 저장소에만 있다. Cloudflare 에 올린 적이 없고,
> **Supabase · Resend · 포트원 어느 것과도 실제로 맞춰 본 적이 없다**(가짜 서버로만 검사했다 —
> `node verify/verify-social-server.mjs`). 아래 순서대로 처음 켤 때 한 단계씩 눈으로 확인해야 한다.

---

## 왜 서버가 필요한가 (1분 설명)

커뮤니티(게시판 · 팀 빌딩 · 과팅 · 토큰)는 대부분 앱이 Supabase 와 직접 말한다. 다만 아래 다섯 가지는
**만능 열쇠**(Supabase 의 service_role)가 있어야 하고, 그 열쇠는 앱(브라우저)에 둘 수 없다. 그래서 작은 서버가 대신한다.

| 하는 일 | 왜 서버여야 하나 |
|---|---|
| 학교 메일 인증 | 번호를 메일로 보내고, 맞으면 "이 계정은 ○○대 학생"이라고 적는다. 학생이 스스로 적게 두면 누구나 아무 학교 학생이 된다 |
| 휴대폰 본인확인 결과 받기 | 성인인지는 **포트원에 서버가 직접 물어서** 안다. 앱이 "성인이에요"라고 보내는 말은 믿지 않는다 |
| 토큰 결제 확인 | 돈이 실제로 들어왔는지, 얼마인지도 포트원에 서버가 직접 묻는다 |
| 운영자 심사 | 학생증 · 합격 증빙 · 게시판 신청 · 신고 · 과팅 사진을 관리자 화면에서 본다 |
| 예약 실행 | 10분마다 만료 정리 · 매주 화·금 밤 9시 자동 매칭 · 하루 한 번 인기 글 |

**남기는 것이 적다** — 인증 번호 · 학교 메일 주소 · 본인확인 식별값(CI)은 **해시만** 남는다.
이름 · 생년월일 · 전화번호는 성인 여부를 계산하는 그 순간에만 쓰고 어디에도 적지 않는다(표 · 로그 · 응답 모두).
심사가 끝난 사진(학생증 · 영수증 · 거절된 과팅 사진)은 그 자리에서 지운다.

---

## 준비물

- **Supabase** 프로젝트 (이미 있음 — 로그인이 쓰는 그 프로젝트)
- **Cloudflare 계정** (이미 있음 — 푸시 서버가 쓰는 그 계정)
- **Resend 계정** + 🔴 **우리 도메인**(메일을 보낼 주소의 도메인). 도메인이 없으면 학교 메일 인증은 켤 수 없다(2단계)
- **포트원 계정**(V2) — 본인확인 채널과 결제 채널 계약이 끝나 있어야 한다(3단계)

---

## 1단계 — Supabase 에 표 만들기

1. Supabase 대시보드 → 왼쪽 **SQL Editor** → **New query**
2. `supabase/migrations/0009_social_members.sql` 부터 `0015_social_rest.sql` 까지 **번호 순서대로 일곱 개**를
   하나씩 통째로 붙여넣고 **Run** (뒤 파일이 앞 파일의 함수를 쓴다 · 🔴 하나라도 빠지면 게시판 목록부터 오류가 난다)
3. 같은 화면 **Settings → API** 에서 두 값을 복사해 둔다 — **Project URL** 과 **service_role**(Reveal)

> 🔴 service_role 값은 **어디에도 적지 않는다**(GitHub · 노션 · 채팅 전부). 4단계에서 명령 한 줄로 서버에만 넣는다.
> 실수로 올렸다면 같은 화면에서 새로 만든다.

## 2단계 — Resend (메일 보내는 곳)

1. https://resend.com 가입 → **Domains → Add Domain** 에 메일을 보낼 우리 도메인을 넣는다
2. 화면에 나오는 DNS 기록을 도메인을 산 곳에 그대로 붙여넣고 **Verify**
   🔴 **SPF 와 DKIM 이 둘 다 Verified 여야 한다.** 이게 안 된 주소로 보내면 학교 메일 서버가 스팸으로 버리거나
   통째로 돌려보낸다 — 그리고 그 실패는 학생에게 **조용하다**(번호가 안 올 뿐이다).
3. **API Keys → Create** → 복사해 둔다
4. 보내는 주소를 정한다 — 예: `한대장 <noreply@우리도메인>`. 이 값은 코드에 없고 4단계의 `MAIL_FROM` 으로만 넣는다
   (코드에 박아 두면 인증 안 된 도메인으로 배포하게 된다 — 운영 원칙 10)

## 3단계 — 포트원

1. 포트원 콘솔 → **결제 연동 → 연동 정보** 에서 **V2 API Secret** 을 발급해 복사해 둔다
2. 같은 곳 **결제알림(Webhook) 관리** → **V2 실연동**(시험이면 V2 테스트) 탭
   - **웹훅 URL**: `https://<4단계에서 나오는 서버 주소>/pay/webhook` (4단계를 먼저 하고 돌아와 넣는다)
   - **웹훅 버전**: `2024-04-25` · **Content Type**: `application/json`
   - **웹훅 시크릿 발급** → `whsec_…` 로 시작하는 값을 복사해 둔다
3. 본인확인 채널은 **CI(연계정보)를 주는 계약**이어야 한다. CI 가 오지 않으면 이 서버는 성인 확인을 닫는다
   (`idv_failed` — 사람을 가릴 값이 없으면 "한 사람이 계정 하나"를 지킬 수 없다). 다날은 문서 두 곳의 말이
   다르다("항상 제공" / "계약 시 신청해야 제공") — 계약할 때 직접 확인한다.

## 4단계 — 서버 올리기

```bash
cd server/social

# ① Cloudflare 로그인 (이미 돼 있으면 건너뜀)
npx wrangler login

# ② 올리기 — 끝에 나오는 주소(예: https://handaejang-social.○○○.workers.dev)를 복사해 둔다
npx wrangler deploy

# ③ 열쇠 여덟 개 — 한 줄씩 실행하면 값을 물어본다(화면에 안 보인다)
npx wrangler secret put SUPABASE_URL             # 1단계의 Project URL
npx wrangler secret put SUPABASE_SERVICE_KEY     # 1단계의 service_role
npx wrangler secret put HASH_PEPPER              # 아무 긴 무작위 글자 (아래 명령으로 만든다)
npx wrangler secret put ADMIN_KEY                # 관리자 화면이 쓸 열쇠 — 역시 긴 무작위 글자
npx wrangler secret put RESEND_API_KEY           # 2단계의 API Key
npx wrangler secret put MAIL_FROM                # 2단계에서 정한 보내는 주소
npx wrangler secret put PORTONE_API_SECRET       # 3단계의 V2 API Secret
npx wrangler secret put PORTONE_WEBHOOK_SECRET   # 3단계의 웹훅 시크릿 (whsec_…)

# 무작위 글자 만들기 (HASH_PEPPER · ADMIN_KEY 에 하나씩 — 서로 다른 값으로)
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

- 🔴 **`HASH_PEPPER` 는 한 번 정하면 바꾸지 않는다.** 바꾸면 그 전에 인증한 학생의 해시와 맞지 않아
  "한 메일 · 한 사람이 계정 하나" 확인이 그 학생들에게 통하지 않게 된다.
- 선택: `SUPABASE_ANON_KEY`(공개 열쇠 · `supabase-config.js` 의 그 값)를 넣어 두면 학생 로그인 확인에는 그 열쇠를 쓴다.
  없으면 만능 열쇠로 묻는다(어느 쪽이든 Supabase 로만 간다).
- 예약 실행 셋은 올릴 때 같이 등록된다(`wrangler.toml` 의 `crons`). Cloudflare 무료 등급은 계정에 둘 수 있는
  예약 개수에 상한이 있다 — 푸시 서버가 이미 하나 쓰고 있다. 올릴 때 개수 오류가 나면 그 숫자를 확인한다
  (상한 숫자는 여기서 확인하지 못했다).

## 5단계 — 확인

브라우저에서 `서버 주소/health` 를 연다.

```json
{ "ok": true, "configured": { "supabase": true, "mail": true, "portone": true, "admin": true } }
```

- 전부 `true` 면 열쇠가 다 들어간 것이다. `false` 가 있으면 그 묶음의 열쇠가 빠졌다
  (`supabase` = SUPABASE_URL · SUPABASE_SERVICE_KEY · HASH_PEPPER / `mail` = RESEND_API_KEY · MAIL_FROM /
  `portone` = PORTONE_API_SECRET · PORTONE_WEBHOOK_SECRET / `admin` = ADMIN_KEY).
- 🔴 `true` 는 **값이 들어 있다**는 뜻일 뿐, 값이 **맞다**는 뜻이 아니다. 맞는지는 직접 해 봐야 안다:
  본인 학교 메일로 번호 받기 → 본인확인 한 번 → 가장 싼 토큰 묶음 결제 한 번 → 관리자 화면에서 환불.
- 포트원 콘솔의 웹훅 **호출 테스트** 버튼을 누르면 이 서버가 받는다. 서명이 맞으면 200, 틀리면 401 이다.

## 6단계 — 앱과 관리자 화면에 주소 적기

4단계에서 나온 서버 주소를 두 곳에 적고 배포한다(끝에 `/` 없이).

- 앱: 저장소 맨 위의 `social-config.js` 의 `endpoint`. 비어 있는 동안 앱은 커뮤니티를 화면에 내지 않고
  이 서버로 요청을 한 건도 보내지 않는다. 결제·본인확인 창이 쓰는 포트원 공개 값(`portone`)도 그 파일에 적는다(비밀값이 아니다).
- 관리자 화면: `_admin/social-config.js` 의 `endpoint`. 🔴 `ADMIN_KEY` 는 그 파일에 적지 않는다 —
  운영자가 「커뮤니티 심사」 화면에서 직접 넣는다.

---

## 받는 요청 (앱 · 관리자 화면이 맞추는 약속)

전부 JSON. 틀리면 `{ "error": "<코드>" }` 와 알맞은 상태 번호.

**학생** — `Authorization: Bearer <Supabase 로그인 토큰>` (없거나 틀리면 401 `login`)

| 요청 | 성공 | 오류 코드 |
|---|---|---|
| `POST /verify/send { email }` | `{ ok: true }` | `bad_email` · `not_school` · `rate`(429) · `mail`(502) |
| `POST /verify/check { code }` | `{ ok: true, school }` | `no_code` · `expired`(410) · `too_many`(429) · `wrong_code` + `left` · `email_taken`(409) · `rate`(429 — 같은 순간에 두 번 보냈다) |
| `POST /idv/confirm { identityVerificationId }` | `{ ok: true, adult: true\|false }` | `idv_failed` · `idv_taken`(409) · `not_verified`(403) |
| `POST /pay/confirm { paymentId, orderId }` | `{ ok: true, status }` — `paid` · `already` · `amount_mismatch` · `duplicate` | `not_paid` · `order_mismatch` · `not_found`(404) · `bad_status`(409) · `portone`(502) |

- 공통: `not_configured`(503 — 열쇠가 빠졌다) · `server`(502 — DB 가 답하지 않았다) · `origin`(403 — 앱이 아닌 곳에서 온 브라우저 요청)
- 번호는 10분 · 다섯 번까지 · 보내기는 1분에 한 번, 한 시간에 세 번(계정마다 · 받는 주소마다)
- 학교 이름은 `data/school-domains.json` 에 그 도메인이 있을 때만 적는다. 없으면 도메인을 그대로 돌려준다(`abc.ac.kr`) — 지어내지 않는다.
  이 표는 서버에 묶여 올라간다 — **표를 고치면 서버를 다시 올린다.**

**포트원 → 우리** — `POST /pay/webhook` (서명이 틀리면 401 이고 아무것도 바꾸지 않는다)

**운영자** — 헤더 `x-admin-key: <ADMIN_KEY>` (없거나 틀리면 401)

| 요청 | 하는 일 |
|---|---|
| `GET /admin/queue` | 기다리는 것만 · 오래된 것부터 · 묶음마다 50건 — `docs` · `claims` · `boards` · `reports` · `photos` · `refunds`(학생이 요청한 환불 — 돌려주기는 `/admin/refund`) |
| `GET /admin/file?path=…` | 비공개 통의 사진 한 장(`verify/` · `claims/` · `gating/` 으로 시작하는 경로만) |
| `POST /admin/doc { id, ok, reason, school }`(school = 운영자가 바로잡은 학교 이름 · 없으면 학생이 적은 그대로) · `/admin/claim { id, ok, reason }` · `/admin/photo { photo_id, ok }` | 심사 — 🔴 끝나면 그 사진을 지운다(과팅 사진은 거절일 때만) |
| `POST /admin/board { id, ok, reason }` · `/admin/report { id, action }` | 게시판 신청 · 신고 처리(`none` · `hide` · `suspend7` · `suspend30` · `ban`) |
| `POST /admin/refund { order_id }` | 토큰을 거둔 뒤(`refunded`)에만 결제를 취소한다. `used`(이미 씀 — 요청 표시가 지워져 목록에서 빠진다) · `not_paid` 면 취소하지 않는다 |

- 신고는 같은 글을 가리킨 것끼리 한 줄로 묶어 보여 준다(가장 오래된 신고의 `id` + `count`). 그 `id` 로 처리하면 묶인 신고가 함께 닫힌다.
  사진 신고(`target_type: "photo"`)는 `excerpt` 와 `file_path` 에 파일 경로가 온다.
- 심사 줄에는 계정 번호를 싣지 않는다(닉네임 · 학교만).

---

## 🔴 앱이 지킬 것 — 결제 · 본인확인

**결제** (`PortOne.requestPayment` 를 부를 때)

```js
PortOne.requestPayment({
  // …storeId · channelKey · payMethod
  paymentId: `pay${crypto.randomUUID().replaceAll('-', '')}`,  // 시도마다 새 번호 (영문·숫자만 받는 결제사가 있다)
  orderName: order.name,
  totalAmount: order.amount,        // order_create 가 돌려준 금액 그대로
  currency: 'CURRENCY_KRW',
  customData: { orderId: order.order_id },   // 🔴 이 칸으로 "이 결제는 이 주문의 것"임을 서버가 확인한다
});
// 결제창이 닫히면 → POST /pay/confirm { paymentId, orderId: order.order_id }
```

- 서버는 포트원 결제 조회 응답의 **`customData` 안 `orderId`** 가 `/pay/confirm` 의 `orderId` 와 같을 때만 그 주문을 끝낸다.
  `customData` 가 없는 결제는, **`paymentId` 가 주문 번호(`ord_…`)와 똑같을 때**에만 그 주문의 것으로 본다(둘째 길 —
  주문 번호에 밑줄이 있어 영문·숫자만 받는 결제사에서는 못 쓴다).
- 금액은 서버가 포트원에서 읽는다. 요청에 금액을 실어 보내도 쓰지 않는다.
- 🔴 **토큰을 줄 수 없는 결제는 서버가 바로 취소한다** — 금액이 주문과 다르다(`amount_mismatch`) · 이미 다른 결제로 끝난 주문에
  또 결제했다(`duplicate`) · 닫힌 주문이다(`bad_status`). 응답의 `cancelled` 가 `false` 면 취소가 안 된 것이다 — 아래 「운영 메모」.
- 통화는 원화(KRW)만 받는다.

**본인확인** (`PortOne.requestIdentityVerification` 뒤)

- 끝나면 곧바로 `POST /idv/confirm { identityVerificationId }`. 서버는 **30분 안에 끝난 확인만** 받는다.
- 응답은 `adult` 하나뿐이다. 미성년이면 `{ ok: true, adult: false }` 이고 서버는 아무것도 적지 않는다.
- 학교 확인을 먼저 끝낸 계정만 된다(아니면 `not_verified`).

---

## 포트원 — 문서에서 확인한 것과 못 한 것 (2026-11-28)

읽은 곳: developers.portone.io 의 V2 OpenAPI(`schema/v2.openapi.json`) · 브라우저 SDK 스키마 · 「인증 결제 연동하기」 ·
「본인인증 연동하기」 · 「웹훅 연동하기」 · 포트원 서버 SDK 소스(`javascript/src/webhook.ts`) · Standard Webhooks 규격.

**확인한 것**
- 주소 `https://api.portone.io` · 인증 헤더 `Authorization: PortOne <V2 API Secret>`
- 본인확인 한 건 `GET /identity-verifications/{id}` — `status` 는 `READY` · `VERIFIED` · `FAILED`.
  `VERIFIED` 면 `verifiedCustomer.birthDate`(yyyy-MM-dd · "V2 본인인증 건은 항상 존재") · `ci`(없을 수 있다) · `verifiedAt`
- 결제 한 건 `GET /payments/{paymentId}` — `status`(`PAID` 등 일곱 가지) · `amount.total`(총 결제금액) · `currency` · `customData`(글자) · `id`
- 결제 취소 `POST /payments/{paymentId}/cancel` — 본문 `{ reason }`(reason 만 필수 · 금액을 안 주면 전액)
- 웹훅 서명 = Standard Webhooks — 헤더 `webhook-id` · `webhook-timestamp` · `webhook-signature`,
  `v1,` + base64(HMAC-SHA256(열쇠, `id.timestamp.본문`)) · 열쇠는 `whsec_` 뒤의 base64 · 허용 시차 5분
- 웹훅 본문(2024-04-25 판) `{ type: "Transaction.Paid", data: { paymentId, transactionId, storeId } }` · 실패하면 다섯 번까지 다시 보낸다
- 같은 `paymentId` 로 여러 번 시도할 수 있고 성공은 한 번뿐 · 일부 결제사는 `paymentId` 에 영문·숫자만 받는다

**확인하지 못한 것** (실제 계정으로 불러 보지 않았다 — 처음 켤 때 눈으로 본다)
- 브라우저 SDK 에 객체로 넘긴 `customData` 가 조회 응답에 **어떤 글자로** 돌아오는지. JSON 글자일 것으로 보고 읽는다.
  다르면 `/pay/confirm` 이 `order_mismatch` 로 닫힌다(돈이 새지는 않는다) — 그때는 `server/social/worker.js` 의 `getPayment` 한 곳을 고친다.
- 계약한 본인확인 회사가 `ci` 를 실제로 주는지
- 포트원 오류 응답의 꼴 — 이 서버는 상태 번호만 본다
- Supabase: 만능 열쇠로 `/auth/v1/user` 를 묻는 것 · 비공개 통의 파일을 만능 열쇠로 읽고 지우는 주소(`/storage/v1/object/social-private/…`) ·
  없는 파일을 지울 때 내는 상태 번호(404 만 "이미 없다"로 본다)
- Cloudflare: 예약이 `event.cron` 에 요일 이름(`TUE,FRI`)을 적은 글자 그대로 넘기는지. 다르게 넘겨도 돌도록
  **시각(화·금 12:00 UTC)** 으로 한 번 더 가른다(`cronKind`).

---

## 예약 실행

| 예약 (UTC) | 한국 시각 | 하는 일 |
|---|---|---|
| `3,13,23,33,43,53 * * * *` | 10분마다 | 만료 정리 — 팀 영입 제안 · 과팅 글 · 매칭 요청 · 하루 지난 인증 번호 |
| `0 12 * * TUE,FRI` | 화·금 밤 9시 | 만료 정리 뒤, 대기 중인 요청을 모아 짝을 맺는다 |
| `17 19 * * *` | 매일 새벽 4:17 | 인기 글 고르기(`BEST_MIN_LIKES` — 기본 10) |

- 🔴 **요일은 이름으로 적는다.** Cloudflare 는 요일 숫자 1 이 일요일이라, 옛 과팅 서버의 `0 12 * * 2,5` 는
  화·금이 아니라 **월·목**이었다(Cloudflare 문서 확인). `wrangler.toml` 의 글자와 `worker.js` 의 `DROP_CRON` 은 같아야 한다.
- 짝 규칙(2026-09-21 결정 그대로): 남↔여 · 같은 학교 같은 학과끼리는 안 맺는다 · 인원 차 1 이하 ·
  '같은 학교만'은 양쪽 다 본다 · 차단한 사이 제외 · 30일 안에 짝이었던 둘 제외 · 먼저 온 순서.
- 한 회차에 **20쌍까지** 맺는다(무료 등급은 한 실행에 바깥 요청 50건). 남은 요청은 다음 회차로 넘어간다 —
  대기가 늘 20쌍을 넘기 시작하면 이 숫자가 걸림돌이 된다.
- 차단 목록을 끝까지 읽지 못한 회차는 **아무도 맺지 않는다**(차단한 사람과 방이 열리는 것보다 한 번 쉬는 쪽을 골랐다).

---

## 운영 메모 — 이럴 때는

- **`file_not_deleted`** (심사 응답 502): 심사는 끝났는데 사진을 못 지웠다. 응답의 `path` 를 Supabase 대시보드 →
  Storage → `social-private` 에서 찾아 직접 지운다. 🔴 그대로 두면 "심사 뒤 지운다"는 약속이 깨진다.
- **`cancel_failed`** (환불 응답 502): 토큰은 거뒀는데 포트원 결제 취소가 안 됐다. 관리자 「환불」 목록 맨 위에 「결제 취소가 남음」으로 남는다 — 한 번 더 누르면 이어서 끝낸다. 그래도 안 되면 포트원 콘솔에서 직접 취소하고 다시 눌러 목록에서 뺀다.
- **결제 확인 응답의 `cancelled: false`**: 서버가 돌려주려던 결제를 취소하지 못했다. 역시 포트원 콘솔에서 취소한다.
- 서버 로그(Cloudflare → Workers → Logs)에는 `[social] …` 로 시작하는 짧은 줄만 남는다 — 상태 번호와 낱말뿐이고
  메일 주소 · 번호 · 이름은 찍지 않는다.
- **끄고 싶으면**: `social-config.js` 의 `endpoint` 를 비우고 배포한다. 서버 자체를 내리는 것은 `npx wrangler delete`
  (예약 실행도 같이 멈춘다 — 만료 정리가 안 도니 기능을 다시 켜기 전에 서버부터 올린다).

## 검사

```bash
node verify/verify-social-server.mjs    # 인터넷 불필요 — Supabase·Resend·포트원을 가짜로 세워 잰다
```

코드를 고치면 이 검사를 같이 고친다. 약속(받는 요청 표)을 바꾸면 앱 · 관리자 화면도 같이 바꾼다.
