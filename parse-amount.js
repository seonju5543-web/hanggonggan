/* ============================================================
   금액 읽기 · 합칠 수 있는가 판정 — 한 곳 (2026-08-27 신설)

   왜 만들었나 (실측):
     등록 224건 중 **216건(96%)이 금액 0**이었다. auto-register.mjs 가 `amountValue: 0`을
     그냥 박고 파싱을 한 번도 시도하지 않았기 때문이다(예전에 500,000원을 지어내다
     걸려서 0으로 되돌린 흔적 — CLAUDE.md 참조). 못 읽은 게 아니라 안 읽고 있었다.

   🔴 그런데 금액만 채우면 홈 합계는 **더 틀린다**. 세 가지가 겹쳐 있다:
     ① 동일성 — (재)가송재단 장학금이 8개 학교 접수분으로 **8건 등록**돼 있고 전부
        schoolOnly 표시가 없다. 금액을 채우면 같은 장학금 하나가 4,000만원으로 세어진다.
     ② 표현   — `수업료 100%`·`등록금 전액` 처럼 **등록금 비율**로만 적힌 공고가 55건.
        숫자 한 칸(amountValue)으로는 표현할 수 없어 영영 0으로 남는다.
     ③ 합산   — 원문 547건 중 **66건에 이중수혜 조항**이 있고 방향이 양쪽 다 있다
        (`중복 수혜 가능` / `이중수혜 금지`). 그냥 더하면 학생이 실제로 받을 수 없는
        숫자가 되고, 그건 기망이다(개발자 지적 2026-08-27).

   그래서 이 파일은 '얼마인가'만이 아니라 **'합쳐도 되는가'까지** 답한다.
   순수 함수만 있다 — 불러도 아무것도 실행되지 않는다(canon-url.mjs 와 같은 계열).
   브라우저·서비스워커·Node(수집기·감사·검사)가 **같은 파일**을 쓴다. 베끼지 말 것.
   ============================================================ */

/* 절 가르기는 section-head.js 한 곳에 있다. 여기에 정규식을 복사해 두면
   화면과 수집기가 서로 다른 절을 읽게 된다(2026-08-24 자격 사고와 같은 유형). */
var PA_SH = (typeof module !== 'undefined' && module.exports)
  ? require('./section-head.js')
  : { isAmountHead: isAmountHead, isQualifyHead: isQualifyHead, isExcludeHead: isExcludeHead,
      isSelectHead: isSelectHead, isSectionBreak: isSectionBreak };

/* ── 금액 종류 ────────────────────────────────────────────────
   'fixed'   절대액        — 100만원, 1,000,000원
   'ratio'   등록금 비율   — 수업료 100%, 등록금의 50%, 등록금 전액
   'range'   범위          — 1백만원 ~ 2백만원
   'hourly'  시간 연동     — 시급 12,790원 (활동 시간에 따라 달라져 합산 불가)
   'unknown' 못 읽음       — 0원. 지어내지 않는다.
   ────────────────────────────────────────────────────────── */

/* 한글 수 표기까지 읽는다. `1백만원`은 실제 원문에 있다(중앙대 성림장학금). */
/* 2026-09-15 넓힘 둘 (AI 가 포스터·PDF 에서 옮겨 온 실제 줄에서 걸렸다):
   · `2.5백만원`(푸른등대 기부장학금 요약표) — 소수점을 못 읽어 `5백만원` 이 됐다(2배 과장).
   · `12,420천원`(한미 첨단분야 청년교류) — 예산 문서의 천원 단위. 못 읽어 미확인이었다.
   천원은 만원 뒤에 둔다(`5천만원` 이 먼저 잡혀야 한다) · 5천원 같은 수수료는 MIN_WON 이 거른다. */
var WON_PATTERNS = [
  { re: /(\d[\d,]*(?:\.\d+)?)\s*억\s*(\d[\d,]*)?\s*만?\s*원?/, mul: 100000000 },
  { re: /(\d[\d,]*(?:\.\d+)?)\s*천\s*만\s*원/,                  mul: 10000000 },
  { re: /(\d[\d,]*(?:\.\d+)?)\s*백\s*만\s*원/,                  mul: 1000000 },
  { re: /(\d[\d,]*(?:\.\d+)?)\s*만\s*원/,                       mul: 10000 },
  { re: /(\d[\d,]{5,})\s*원/,                                   mul: 1 },
  /* 천원은 **맨 뒤** — 첫 번째로 맞는 '무늬'가 이기지 '자리'가 이기는 게 아니라서, 앞에 두면
     `장학금 3,000,000원 (교재비 100천원 별도)` 에서 교재비가 장학금이 된다(코드 리뷰가 잡았다). */
  { re: /(\d[\d,]*)\s*천\s*원/,                                 mul: 1000 }
];

/* 등록금 비율 — `전액`은 100%, `반액`은 50%로 읽는다(원문이 그 뜻으로 쓴다). */
/* `등록금액의 50%` 처럼 `액` 이 붙어도 같다 (2026-10-05 · UI-12) — 갈래 번호가 바뀌지 않게 비포획 */
/* `등록금(수업료) 전액`·`등록금 ( 수업료 ) 반액` 처럼 풀이 괄호가 끼어도 같다 (2026-11-15 · 경희 국가우수 첨부 · 연세 어학우수 본문) — 비포획 */
var RATIO_RE = /(등록금|수업료)(?:\s*액)?\s*(?:[(（]\s*(?:등록금|수업료)\s*[)）]\s*)?(의)?\s*(전액|반액|절반|(\d{1,3})\s*%)|(전액)\s*(면제|감면|지원)/;
/* 🔴 `수업료 전액 범위 내 지급`·`등록금 범위 내에서` 는 **상한**이지 비율이 아니다 (2026-11-15 · 영남대 다문화·3대 동문·천마가족 3건).
   `지급금액: 수업료의 30% (수업료 전액 범위 내 지급)` 이 비율 둘(30%·전액)로 세어져 '갈리는 비율'로 비워졌다.
   비율을 세기 전에 이 상한 문구만 걷어 낸다 — 아래 TUITION_CAP_FULL 은 먼저 본다. */
var TUITION_CAP = /(등록금|수업료)(?:\s*액)?\s*(?:[(（][^)）]{0,10}[)）]\s*)?(전액\s*)?(범위|한도)\s*(내|이내)(에서)?/g;
/* `등록금 범위 내 장학금 전액 지급` 은 등록금 전액이다(가천 한독제석재단 · 2026-11-15) — 상한 뒤에 '전액 지급·지원'이 바로 올 때만 */
var TUITION_CAP_FULL = /(등록금|수업료)\s*(범위|한도)\s*(내|이내)(에서)?\s*(장학금\s*)?전액\s*(지급|지원)/;
/* 🔴 '못 받는 경우'를 말하는 줄의 금액·비율은 이 장학금의 금액이 아니다 (2026-11-15 · 부산대 장학사정관 추천).
   `※ 2026학년도 2학기 등록금을 전액 감면 받은 경우 지원 불가` 가 **등록금 전액**으로 읽혀 차등 지급 공고가 '등록금 전액'이었다. */
var EXCL_COND_LINE = /(경우|자는?|학생은?)\s*(지원\s*|신청\s*|선발\s*|수혜\s*|지급\s*)?(불가|제외|대상\s*아님|미지급|미지원)/;
/* 🔴 대상·구간·분야마다 금액이 **갈린다**는 말 — 한 값으로 적으면 덜 받는 학생에게 과장이다 (2026-11-15 · 원칙: 한 갈래를 고르지 않는다).
   원문이 범위(`100~150만원`)나 상한(`60% 이내`)을 스스로 적었으면 그것을 쓰고, 아니면 모른다고 답한다. */
var TIER_RE = /차등|상이|분야별|구간별|등급별|유형별|급수에\s*따라|정도에\s*따라|따라\s*(다름|다르|달리)/;
/* 비율 뒤 `이내`·`까지`, 앞 `최대` — 원문이 상한으로 적은 비율(`수업료 60% 이내 차등지급`) */
var RATIO_UPTO = /(최대\s*(등록금|수업료)?[^\d]{0,4}\d{1,3}\s*%|\d{1,3}\s*%\s*(이내|까지|한도))/;
/* 값 없는 표 머리글(`지급금액` 한 칸) — 표의 다른 행이 다른 금액을 말할 수 있다 (2026-11-15 · 광운대 화도 50%/동해 25%) */
var TABLE_HEAD_ONLY = /^[\s\-•·○●■□▶▷❍◎ㅇ*※]*((지급|지원|장학)\s*금\s*액|금\s*액)\s*$/;
var NEXT_MAJOR = /^\s*\d+\s*[.)]\s*\S/;
/* 금액만 있는 표 칸(`최대1,000,000원`·`500,000원`) */
var AMOUNT_CELL = /^(최대\s*)?[\d,.]+\s*[백천]?\s*만?\s*원$/;
/* 머리글 앞의 도형 글머리(`◤ 2. 장학금액 및 선발인원` · 국민대 여성리더 2건) — 절 판정(section-head)이 못 떼는 것만 금액 읽기에서 뗀다 */
var SHAPE_BULLET = /^[■-◿⬀-⯿]+\s*/;
/* 금액 머리글이 없는 공고의 1인당 줄 — 줄 **전체**가 `1인당 100 만원` 이거나 이름표 값이 `1인 100만원…` 으로 시작할 때만
   (한국건설교통신기술협회 포스터 · 김천시인재양성재단 공고문 OCR `A] 급 액: 1인 100만원` · 2026-11-15) */
var PERSON_ONLY_LINE = /^(1\s*인\s*당|인\s*당)\s*(최대\s*)?[\d,.]+\s*[백천]?\s*만?\s*원(씩)?$/;
var PERSON_LABEL_LINE = /^[^:：]{1,12}[:：]\s*(1\s*인\s*당?|인\s*당)\s*(최대\s*)?[\d,.]+\s*[백천]?\s*만?\s*원/;
/* 금액 이름표의 값이 **통째로** `등록금액` 이면 등록금 전액이다(`4. 장학금액 (1 인당) : 등록금액 (…)` · 의대
   81학번 후배 사랑 · 2026-10-05 UI-12). 괄호 풀이를 뗀 값 전체가 그 낱말일 때만 —
   `등록금액 범위 내`·`등록금액 이내` 는 얼마인지 모르는 말이라 안 받는다. */
var TUITION_WHOLE = /^(등록금|수업료)\s*(액|상당액|해당액|전액)$/;
/* 대상별로 금액이 갈린 줄(`고등학생 50만 원, 대학생 최대 100만 원` · 봄내장학생)은 **대학생 몫**을 쓴다 —
   이 앱의 학생은 전부 대학생이고 원문이 그 몫을 따로 적었다. 학교급이 섞인 줄에서만 고른다. */
var LOWER_SCHOOL = /(초등학생|중학생|고등학생|고교생|중·고등학생)/;
var COLLEGE_SEG = /(^|[^가-힣])대학생/;
/* 인원 줄에 붙은 1인당 금액(`선발인원 : 468 명 (…) / 1 인 150 만 원` · 대전청년내일재단 성취) —
   금액 머리글이 없는 공고에서만, 이 이름표 줄의 1인당 조각만 읽는다 */
var HEADCOUNT_LABEL = /^[^:：]{0,8}(선발|모집|지원|지급)\s?(예정\s?)?인원\s*[:：]/;
/* `지원 규모` 머리글은 사업 전체일 수 있다 — 인원이 같이 적혔거나 1인당 없이 천만원을 넘으면 예산으로 본다 */
var SCALE_HEAD = /규\s?모/;
var SCALE_MAX_WON = 10000000;   // ponytail: 1인 1천만원 초과 장학금도 있다 — 그때는 1인당 표시가 있어야 읽힌다
/* `시급 12,790원` 뿐 아니라 `10,320원/시간`·`12,790원/h` 도 시급형이다 —
   국가근로·교내근로 공고가 대부분 뒤쪽 꼴로 적는다(2026-08-27 전수 조사). */
/* `시급(10,320원)` 괄호 꼴도 시급이다(국가근로 3차 · 2026-10-29) */
var HOURLY_RE = /(시급|시간당)\s*[:：(（]?\s*[\d,]+\s*원|[\d,]+\s*원\s*\/\s*(시간|시|h|H)|활동\s*시간\s*기준|시간\s*단위/;
/* 금액 머리글이 없어도 **시급 줄 자체**는 뜻이 하나다 — `12,790원/H`·`시급 10,320원` 이 표 칸으로만 적힌 국가근로 공고(2026-10-29) */
var HOURLY_LINE = /(시급|시간당)\s*[:：(（]?\s*[\d,]{4,}\s*원|[\d,]{4,}\s*원\s*\/\s*(시간|시|h|H)/;

/* 금액이 아닌 숫자를 금액으로 읽지 않기 위한 최소선.
   5만원 미만은 대개 수수료·보험료·서류 부수라 금액으로 보지 않는다. */
var MIN_WON = 50000;

/* 🔴 1인당인가, 사업 전체 규모인가 — 이걸 안 가르면 한 카드가 25배로 부푼다.
   가톨릭대 이원길장학금 원문이 실제로 이렇게 생겼다:
       ▣장학금 규모
       - 총 장학금액: 총 5천만원          ← 사업 전체
       ▷학술·봉사·설계 부문: 총상금 3천만원, 1인당 200만원 기준   ← 진짜 1인당
   그냥 읽으면 학생 합계에 **5,000만원**이 들어간다. 실제로 받는 건 200만원이다.
   그래서 ① 1인당 표시가 있으면 그 조각의 숫자를 쓰고 ② 없는데 총액 표현이 있으면
   **모른다고 답한다**(0원). 축소는 안전하고 과장은 기망이다. */
/* 🔴 **숫자 뒤의 1 은 '1인당'이 아니다** (2026-09-17 · 노션 UI-12).
   `1\s*명` 이 `311명`·`21명`·`101명` 안의 `1명` 에 걸려, 예산표의 합계 행
   `지급금액 계 311명 421백만원` 이 **1인당 4억 2천만원**으로 읽혔다. 게다가 이 오탐은
   바로 아래 총액 방어선을 **건너뛰게** 만든다(1인당이 있으면 총액 검사를 안 한다).
   ⚠️ 저장분 전수로 재 보니 판정이 갈리는 조각은 **1개**(`대학생 11명` — 없애려던 그 오탐)
      뿐이고 저장된 본문에는 0개다. 진짜 `1인당`·`1명`·`명당` 은 그대로 잡힌다. */
var PERSON_RE = /(1\s*인\s*당|인\s*당|(^|[^0-9])1\s*인|(^|[^0-9])1\s*명|명\s*당|인\s*기준|(^|[^0-9])1인)/;
/* 🔴 낱말 **순서가 뒤집힌 것**도 총액이다 (2026-08-30 — 한국장학재단 등록분에서 걸렸다).
   `○ 예산 총 5억원 1천만원 범위 내 ○ 최소 50만원 최대 400만원` 이 `총 예산` 과 안 맞아
   **5억원이 1인당 장학금**으로 잡혔다. 그리고 `단체` 수상금은 애초에 1인당이 아니다:
   `대회수상 장학금: 50만원(개인)~1700만원(단체)`. 둘 다 넣는다.
   ⚠️ 넓힐 때는 **기존 금액이 안 바뀌는지 전수로 확인할 것** — 축소는 안전하지만
      진짜 금액까지 0 이 되면 그것도 틀린 것이다. */
/* 🔴 **표의 합계 행도 총액이다** (2026-09-17 · 노션 UI-12).
   위 낱말들은 전부 '총'·'사업비' 같은 **말**을 찾는데, 요강의 예산표는 그런 말 없이
   `지급금액 계 | 311명 | 421백만원` 처럼 **합계 행**으로 적는다. 표는 한 줄에 한 칸씩
   펼쳐져 오므로 금액 절이 통째로 삼킨다 — 울산연구원 공고문 HWP 가 실제로 그 꼴이고,
   첨부를 금액 경로에 붙이자마자 **1인당 4억 2천만원**이 나왔다(115명 몫 180백만원도 함께).
   ⚠️ 저장분 전수로 재 보니 이 규칙이 **지금 금액이 있는 27건 중 0건**을 잃는다.
   ⚠️ 글자가 깨져도 잡아야 한다(`계 311浵ࡦ명`) — HWP 추출이 흔히 그렇게 낸다.
      그래서 인원 앞에 깨진 글자 세 자까지 허용한다.
   ⚠️ `선발 계획 30명`·`모집인원 10명` 은 걸리면 안 된다 — 인원만으로는 총액 신호가 아니다.
   관문: `test-collector.mjs` 금액 절 '표의 합계 행'. */
/* `선발 예정인원 및 지급금액 : 311명, 421,000천원` — 인원과 금액을 **한 이름표**로 묶은 줄도 예산이다
   (울산연구원 본문 줄 · 2026-09-17 병합 때 두 세션의 규칙을 하나로 합치며 남긴 것). */
var TOTAL_TABLE = /(^|[\s.·:])계\s*[\d,]+\s*\S{0,3}명|(금액|장학금|지원금)\s*계(\s|$)|합\s*계|소\s*계|총\s*계|인원\s*(및|·|,)\s*(지급\s*)?금액/;
/* ⚠️ 맨 `총 + 숫자` 를 넣지 말 것 (2026-10-05 · UI-12 에서 넣었다가 뺐다) — 원문의 `총` 은 대개 횟수·인원·1인 총합이다:
   `최대 1,000,000원 … 총 2회 지급` · `1,000,000원, 총 5명` · `생활비 연간 총 800만원` 이 전부 지워졌다(저장분 대조 5건). */
var TOTAL_RE  = /(총\s*장학금액|장학금\s*총액|총\s*상금|총상금|총\s*예산|예산\s*총|총\s*지원\s*규모|총\s*규모|총\s*사업|사업비|총액|단체)/;

/* 한 줄 안에 총액과 1인당이 같이 있으면(`총상금 3천만원, 1인당 200만원`) 조각으로 갈라
   1인당이 적힌 쪽만 본다 — 줄 전체를 읽으면 왼쪽의 총액이 먼저 잡힌다. */
function perPersonWon(blockLines) {
  var arr = blockLines || [];
  for (var i = 0; i < arr.length; i++) {
    /* ⚠️ 숫자 사이의 쉼표(`1,000,000원`)는 조각 경계가 아니다 (2026-09-15) — 거기서 가르면
       `1인당 최대 1` / `000` / `000원` 이 돼 1인당 줄의 금액을 못 읽고 뒷줄로 넘어간다(세종이도 실측). */
    var segs = String(arr[i]).split(/;|,(?!\d{3})|·|▷|&middot;/);
    for (var j = 0; j < segs.length; j++) {
      var pm = segs[j].match(PERSON_RE);
      if (!pm) continue;
      /* 괄호라 조각이 안 갈린 `총 50,000,000원(1인당 500,000원씩 …)` 은 총액이 잡혔다(2026-12-07 화면 점검 · 숭실 성적향상).
         표시 앞이 총액이면 표시 뒤(다음 `총` 앞까지)를 · 아니면 앞 금액이 먼저다 — `100만원(1인 1회 연간 최대 300만원)` 이 연간 합계로 부풀면 안 된다(리뷰) */
      var before = segs[j].slice(0, pm.index);
      var after = segs[j].slice(pm.index).split(/[(（]?\s*총/)[0];
      var v = (/총/.test(before) || TOTAL_RE.test(before)) ? (wonIn(after) || wonIn(segs[j]))
        : (wonIn(before) || wonIn(after) || wonIn(segs[j]));
      if (v) return v;
    }
  }
  return 0;
}

function paNum(s) { return Number(String(s || '').replace(/,/g, '')) || 0; }

/** 한 덩어리 글에서 첫 번째 금액을 읽는다 → 원(₩) 정수. 못 읽으면 0 */
function wonIn(text) {
  var t = String(text || '');
  for (var i = 0; i < WON_PATTERNS.length; i++) {
    var m = t.match(WON_PATTERNS[i].re);
    if (!m) continue;
    var v = paNum(m[1]) * WON_PATTERNS[i].mul;
    /* `3억 5천만원` 처럼 뒤에 붙는 자리 */
    if (WON_PATTERNS[i].mul === 100000000 && m[2]) v += paNum(m[2]) * 10000;
    if (v >= MIN_WON) return v;
  }
  return 0;
}

/** 등록금 비율을 읽는다 → 0~1 사이 비율. 비율형이 아니면 0 */
function ratioIn(text) {
  var s = String(text || '');
  var m = s.match(RATIO_RE);
  if (!m) return 0;
  /* 🔴 `전액`이 **무엇의** 전액인지 확인한다 (2026-08-27 — 실제로 틀렸다).
     종근당고촌재단 무상기숙사 공고의 `가. 지원혜택 : 주거비 전액지원` 을 **등록금 100%** 로
     읽어, 그 학생의 등록금 전액(약 800만원)이 '받을 수 있는 돈'으로 합계에 들어갔다.
     주거비·식비·기숙사비의 전액지원은 등록금과 아무 상관이 없다.
     RATIO_RE 의 둘째 갈래(`전액 면제/감면/지원`)에는 등록금 닻이 없어서 생긴 일이라,
     여기서 **바로 앞 20자 안에 등록금 낱말이 있을 때만** 비율로 인정한다.
     ⚠️ 글 전체에서 찾으면 안 된다 — `기숙사비 전액지원 … 등록금은 본인 부담` 이 되살아난다. */
  if (m[5]) {
    var at = s.indexOf(m[0]);
    var near = s.slice(Math.max(0, at - 20), at + m[0].length);
    if (!/등록금|수업료|학비/.test(near)) return 0;
  }
  if (m[4]) return Math.min(100, paNum(m[4])) / 100;      // `수업료 70%`
  if (/전액/.test(m[0])) return 1;
  if (/반액|절반/.test(m[0])) return 0.5;
  return 0;
}

/* 금액 절이 여기서 끝나는가. isSectionBreak 는 **자격 절**용이라 자격 머리글에서
   false 를 돌려준다 — 금액 절은 자격 머리글에서도 끝나야 하므로 따로 본다.
   🔴 이 확인이 없으면 중앙대 성림장학금에서 `4. 장학금액: 1백만원 ~ 2백만원` 다음 줄인
   `5. 신청자격: … 건강보험료 지역 17만원 이하`의 **17만원을 금액으로 줍는다**. */
/* 표 칸의 상한 풀이(`(등록금 범위 내 지급)` · 국민대 가온누리 2026-11-15)는 절 경계가 아니다 — 절 판정은 괄호 줄을 경계로 보지만 금액 표 안에서는 칸 머리다 */
var CAP_NOTE_LINE = /^[(（][^)）]{0,20}(범위|한도)\s*(내|외|이내)[^)）]{0,10}[)）]$/;
/* `라. 지원내역: 수업료 100% 면제` — 이름표가 통째로 `지원내역` 인 줄도 금액 머리글이다(서울과기대 어의·가족장학금 · 2026-11-15).
   절 판정(section-head)은 건드리지 않고 금액 읽기에서만 더한다 — 콜론이 바로 붙은 이름표만 */
var AMOUNT_HEAD_LOCAL = /^[\s\-•·○●■□▶▷❍◎ㅇ*※>]*(?:[가-힣]\s*\.\s*|\d+\s*[.)]\s*)?지원\s*내역\s*[:：]/;
function paEndsAmount(line) {
  if (CAP_NOTE_LINE.test(String(line || '').trim())) return false;
  return PA_SH.isQualifyHead(line) || PA_SH.isExcludeHead(line)
      || PA_SH.isSelectHead(line) || PA_SH.isSectionBreak(line);
}

/** 금액 절을 찾아 그 안의 줄만 돌려준다. 못 찾으면 null
 *  🔴 **첫 머리글에서 멈추면 안 된다.** 공고에는 금액 머리글로 읽히는 줄이 여러 개 있고
 *     (학교 홈 메뉴 `# 장학금`, `장학금 종류`, `지원내용` 같은 빈 껍데기가 흔하다)
 *     첫 번째가 껍데기면 진짜 금액이 뒤에 있어도 통째로 놓친다 — 2026-08-27에 실제로
 *     절대액이 48→35건으로 떨어졌다. 그래서 **숫자나 등록금 비율이 들어 있는 블록**을
 *     우선으로 고르고, 그런 게 하나도 없을 때만 첫 블록을 돌려준다. */
function amountBlock(lines, maxLines) {
  var arr = lines || [], cap = maxLines || 8, first = null;
  for (var i = 0; i < arr.length; i++) {
    if (!PA_SH.isAmountHead(arr[i]) && !AMOUNT_HEAD_LOCAL.test(String(arr[i]))) continue;
    var out = [arr[i]];
    for (var j = i + 1; j < arr.length && out.length < cap; j++) {
      if (paEndsAmount(arr[j])) break;
      out.push(arr[j]);
    }
    var blk = { head: arr[i], lines: out, at: i };
    if (!first) first = blk;
    var body = out.join(' ');
    if (wonIn(body) || ratioIn(body) || HOURLY_RE.test(body)) return blk;   // 알맹이가 있는 블록
  }
  return first;
}

/**
 * 공고 원문 줄에서 금액을 읽는다.
 * @returns {{kind:string, value:number, ratio:number, min:number, max:number, raw:string}}
 *   kind 가 'unknown' 이면 value 0 — **비우는 것이 실패가 아니고 지어내는 것이 실패다.**
 */
/* 대상별 금액 줄에서 대학생 몫 (위 LOWER_SCHOOL 주석) */
function collegeTierWon(blockLines) {
  var arr = blockLines || [];
  var lower = false;
  for (var i = 0; i < arr.length; i++) {
    var line = String(arr[i]);
    if (!LOWER_SCHOOL.test(line)) continue;
    lower = true;
    var segs = line.split(/,(?!\d{3})|·|\/|;|(?=대학생)/);
    for (var j = 0; j < segs.length; j++) {
      if (COLLEGE_SEG.test(segs[j]) && !LOWER_SCHOOL.test(segs[j])) { var v = wonIn(segs[j]); if (v) return v; }
    }
  }
  /* 학교급이 다른 줄에 나뉘어 적힌 표(`고등학생` / `120만원` / `대학생 본인부담액 기준 최대 350만원` · 선원가족 장학 · 2026-11-15) —
     학교급 낱말이 있는 블록에서만, `대학생` 으로 시작하는 줄의 금액을 대학생 몫으로 본다 */
  if (lower) {
    for (var k = 0; k < arr.length; k++) {
      var cl = String(arr[k]).replace(/^[\s\-•·○●■□▶▷❍◎ㅇ*※]*/, '');
      if (/^대학생/.test(cl) && !LOWER_SCHOOL.test(cl)) { var cv = wonIn(cl); if (cv) return cv; }
    }
  }
  return 0;
}

function amountFrom(lines) {
  var none = { kind: 'unknown', value: 0, ratio: 0, min: 0, max: 0, raw: '' };
  /* 일부러 비운 것(갈린다·총액·예산)에는 `refused` 를 단다 — 부르는 쪽(extract-amounts)이 첨부의 **한 갈래**로 되채우지 않게 (2026-11-15) */
  var nope = function (why, raw) { return { kind: 'unknown', value: 0, ratio: 0, min: 0, max: 0, raw: String(raw || '').slice(0, 200), refused: why }; };
  lines = (lines || []).map(function (l) { return String(l).replace(SHAPE_BULLET, ''); });
  var blk = amountBlock(lines);
  if (!blk) {
    /* 금액 머리글이 없으면 인원 줄의 1인당 조각만 본다 (위 HEADCOUNT_LABEL 주석) */
    var arr = lines || [];
    for (var h = 0; h < arr.length; h++) {
      var hl = String(arr[h]);
      if (!HEADCOUNT_LABEL.test(hl.replace(/^[\s\-•·○●■□▶▷❍◎ㅇ*※]*\s*(?:[가-힣]\s*\.\s*|\d+\s*[.)]\s*)?/, ''))) continue;
      if (TOTAL_RE.test(hl) || TOTAL_TABLE.test(hl)) continue;
      var hw = perPersonWon([hl]);
      if (hw) return { kind: 'fixed', value: hw, ratio: 0, min: hw, max: hw, raw: hl.trim().slice(0, 200) };
    }
    /* 1인당 줄 자체(위 PERSON_ONLY_LINE 주석) — 줄 전체가 1인당 금액이거나 이름표 값이 1인 금액으로 시작할 때만 */
    for (var pi = 0; pi < arr.length; pi++) {
      var pl = String(arr[pi]).replace(/^[\s\-•·○●■□▶▷❍◎ㅇ*※]*\s*/, '').trim();
      if (!(PERSON_ONLY_LINE.test(pl) || PERSON_LABEL_LINE.test(pl))) continue;
      if (TOTAL_RE.test(pl) || TOTAL_TABLE.test(pl) || TIER_RE.test(pl)) continue;
      var pw = wonIn(pl.split(/[:：]/).pop());
      if (pw) return { kind: 'fixed', value: pw, ratio: 0, min: pw, max: pw, raw: pl.slice(0, 200) };
    }
    /* 머리글 없이 시급 줄만 있는 공고(국가근로 표) — 시급형(합산 불가)으로 읽는다 (위 HOURLY_LINE 주석) */
    for (var q = 0; q < arr.length; q++) {
      var ql = String(arr[q]);
      if (ql.length <= 60 && HOURLY_LINE.test(ql)) return { kind: 'hourly', value: 0, ratio: 0, min: 0, max: 0, raw: ql.trim().slice(0, 200) };
    }
    return none;
  }
  var body = blk.lines.join(' ');
  /* 비율은 '못 받는 경우' 조각(※·단서)을 뺀 글에서, 등록금 상한 문구를 걷어 낸 뒤 읽는다 (위 EXCL_COND_LINE·TUITION_CAP 주석) */
  /* 금액도 같다 — `지원액이 20만원 미만일 경우 미지원` 의 20만원은 문턱이지 금액이 아니다(순천시인재육성장학회 · 2026-11-15) */
  var keptLines = [];
  for (var si = 0; si < blk.lines.length; si++) {
    var segs = String(blk.lines[si]).split(/(?=※)|(?=[(（]\s*단\s*[,，])/), keep = [];
    for (var sj = 0; sj < segs.length; sj++) if (!EXCL_COND_LINE.test(segs[sj])) keep.push(segs[sj]);
    if (keep.length) keptLines.push(keep.join(' '));
  }
  var readBody = keptLines.join(' ');
  var capFull = TUITION_CAP_FULL.test(readBody);
  var ratioBody = readBody.replace(TUITION_CAP, ' ');
  /* 갈린다는 말은 **머리글 줄**이나 **금액을 읽은 그 줄**에 있을 때만 — 블록의 다른 항목(`학습지원비 … 차등 지원`)이 정해진 금액(`선발장학금: 200만원`)까지 지우면 안 된다 */
  var lineOf = function (test) { for (var li = 0; li < keptLines.length; li++) if (test(keptLines[li])) return keptLines[li]; return ''; };

  /* 비율형이 먼저다. `등록금 전액`에는 숫자가 없어서 금액 읽기로는 0이 나오고,
     `한학기 2,500,000원 등록금 한도내`처럼 둘 다 있으면 **적힌 절대액이 실제 지급액**이다.
     그래서 '절대액이 있으면 절대액, 없으면 비율'로 가른다. */
  /* 1인당 표시가 있으면 그게 이긴다 (위 PERSON_RE 주석 참조) */
  var perWon = perPersonWon(keptLines);
  var collegeWon = perWon ? 0 : collegeTierWon(keptLines);
  var won = perWon || collegeWon || wonIn(readBody);
  var ratio = ratioIn(ratioBody) || (capFull ? 1 : 0);
  var wonLine = won ? lineOf(function (l) { return wonIn(l) === won || (perWon && perPersonWon([l]) === won); }) : '';
  var ratioLine = ratio ? lineOf(function (l) { return ratioIn(l.replace(TUITION_CAP, ' ')) === ratio || TUITION_CAP_FULL.test(l); }) : '';
  var tiered = TIER_RE.test(String(blk.head)) || TIER_RE.test(won ? wonLine : ratioLine);
  /* 갈래마다 다른 금액이 **나란히** 적힌 절도 갈리는 금액이다 (2026-11-15) — 낱말 없이 값만 늘어놓는다:
     · 금액만 있는 칸이 둘 이상 다른 값(`최대1,000,000원` / `500,000원` · 계명 3종 장학)
     · `최대 N원` 이 둘 이상 다른 값(`단독가구: 최대 165만원 · 맞벌이 가구: 최대 330만원 · 자녀장려금 최대 100만원 (부양자녀 1인당)` ·
       `가. 10명: 최대 100만원 · 나. 60명: 최대 75만원`) — 첫 값이나 `1인당` 조각을 고르면 남의 갈래 금액이 된다 */
  var cellVals = {}, nCellVals = 0, maxVals = {}, nMaxVals = 0, mm;
  for (var ci = 0; ci < keptLines.length; ci++) {
    var cl = keptLines[ci].trim();
    if (AMOUNT_CELL.test(cl)) { var cv = wonIn(cl); if (cv && !cellVals[cv]) { cellVals[cv] = 1; nCellVals++; } }
  }
  var MAX_ALL = /최대\s*([\d,.]+\s*[백천]?\s*만?\s*원)/g;
  while ((mm = MAX_ALL.exec(readBody))) { var mv = wonIn(mm[1]); if (mv && !maxVals[mv]) { maxVals[mv] = 1; nMaxVals++; } }
  /* 대학생 몫을 원문이 따로 적은 것(collegeTierWon)은 이미 이 학생의 갈래다 — 다른 학교급·과정 금액이 나란해도 갈래 고르기가 아니다(봄내장학생) */
  /* 절의 **첫 금액**이 `1인당` 금액이면 원문이 이 장학금의 1인당 몫을 먼저 밝힌 것이다(`1인당 최대 1,000,000원` 뒤의 다른 항목 `최대 500천원` · 세종이도) —
     뒤쪽 줄의 `(부양자녀 1인당)` 처럼 첫 금액이 아닌 1인당 조각은 이 예외가 아니다(국세청 근로·자녀 장려 장학 · 2026-11-15) */
  var firstPer = perWon && perWon === wonIn(readBody);
  if (!collegeWon && !firstPer && (nCellVals > 1 || nMaxVals > 1)) tiered = true;
  if (!won && !ratio) {
    var headVal = String(blk.head).split(/[:：]/).slice(1).join(':').replace(/[(（][^)）]*[)）]/g, ' ').replace(/\s+/g, ' ').trim();
    if (TUITION_WHOLE.test(headVal)) ratio = 1;
  }
  /* `지원 규모` 머리글은 인원이 같이 있거나 1인당 없이 큰 금액이면 예산이다 (위 SCALE_HEAD 주석) */
  /* 인원은 머리글 **그 줄**에서만 본다 — 다음 절(`다. 선발인원 : 0명`)이 절에 딸려 와도 예산 신호가 아니다(송화재단) */
  if (!perWon && SCALE_HEAD.test(String(blk.head).split(/[:：]/)[0])
      && (/\d\s*명/.test(String(blk.head)) || won > SCALE_MAX_WON)) {
    return nope('scale', body);
  }

  if (HOURLY_RE.test(body) && !won) {
    return { kind: 'hourly', value: 0, ratio: 0, min: 0, max: 0, raw: body.slice(0, 200) };
  }

  /* 1인당을 못 찾았는데 총액 표현이 있으면 **읽지 않는다.**
     사업 전체 규모를 학생 한 명이 받는 금액으로 내보내는 것이 이 파일에서 가장 위험한 실패다. */
  if (!perWon && (TOTAL_RE.test(body) || TOTAL_TABLE.test(body))) {
    return nope('total', body);
  }

  /* 값 없는 표 머리글이면 그 표의 다른 행까지 본다 — 짧은 칸에 다른 금액·비율이 또 있으면 갈리는 금액이다 (위 TABLE_HEAD_ONLY 주석) */
  if (TABLE_HEAD_ONLY.test(String(blk.head)) && typeof blk.at === 'number') {
    /* 비율끼리·금액끼리 따로 센다 — `수업료의 100%` + `학기당 100만원`(생활비 별도)은 갈래가 아니라 더해 주는 것이다 */
    var cells = {}, nRatio = 0, nWon = 0;
    for (var ti = blk.at + 1; ti < lines.length && ti <= blk.at + 40; ti++) {
      var tl = String(lines[ti]).trim();
      /* 다음 큰 절(`5. 장학금 지급 방식`)에서 멈춘다 — 긴 번호 줄(`1. 1차 신청 재학생 및 …`)은 표 안의 풀이다 */
      if (ti > blk.at + 1 && NEXT_MAJOR.test(tl) && tl.length <= 24) break;
      if (tl.length > 24) continue;
      var tr = ratioIn(tl), tw = tr ? 0 : wonIn(tl);
      var key = tr ? 'r' + tr : tw ? 'w' + tw : '';
      if (key && !cells[key]) { cells[key] = 1; if (tr) nRatio++; else nWon++; }
    }
    if (nRatio > 1 || nWon > 1) return nope('tiered', body);
  }

  if (won) {
    /* 범위 — `1백만원 ~ 2백만원`. 뒤쪽(큰 값)도 읽어 둔다. */
    /* 소수점도 범위다 — `2.5백만원 ~ 3백만원` (2026-09-15 코드 리뷰) */
    /* `100~150만원` 처럼 앞 숫자에 단위가 없는 꼴도 범위다 — 뒤 단위를 앞에도 붙여 읽는다 (2026-11-15) */
    var rangeM = readBody.match(/([\d,]+(?:\.\d+)?\s*[백천]?\s*만?\s*원)\s*[~〜∼\-–—]\s*([\d,]+(?:\.\d+)?\s*[백천]?\s*만?\s*원)/);
    /* `50만~200만 원` 처럼 앞에 '만'까지만 적고 '원'을 뺀 꼴도 같다 — 못 읽으면 뒤 금액 하나로 굳는다(고대 희망장학금 · 2026-12-11) */
    var bareM = rangeM ? null : readBody.replace(/만\s*[\-–—]\s*(?=\d)/g, '만~').match(/(^|[^\d,.])([\d,]+(?:\.\d+)?(?:\s*[백천]?\s*만)?)\s*[~〜∼]\s*(?:최대\s*)?([\d,]+(?:\.\d+)?)\s*([백천]?\s*만\s*원)/);
    var lo = 0, hi = 0;
    if (rangeM) { lo = wonIn(rangeM[1]); hi = wonIn(rangeM[2]); }
    else if (bareM) { lo = wonIn(/만/.test(bareM[2]) ? bareM[2] + '원' : bareM[2] + bareM[4]); hi = wonIn(bareM[3] + bareM[4]); }
    if (lo && hi && hi > lo) {
      return { kind: 'range', value: hi, ratio: 0, min: lo, max: hi, raw: body.slice(0, 200) };
    }
    /* 갈린다는 말이 있는데 범위가 없으면 한 갈래를 고르지 않는다 (위 TIER_RE 주석) */
    if (tiered) return nope('tiered', body);
    /* 원문이 `최대 350만원` 이라 적은 금액은 상한이다 — 카드 문구가 「최대 350만원」 이 되게 표시만 단다(합계 몫은 그대로 · 범위의 큰 값과 같은 규칙) */
    var upToM = wonLine.match(/최대\s*([\d,.]+\s*[백천]?\s*만?\s*원)/);
    if (upToM && wonIn(upToM[1]) === won) return { kind: 'fixed', value: won, ratio: 0, min: won, max: won, upTo: true, raw: body.slice(0, 200) };
    return { kind: 'fixed', value: won, ratio: 0, min: won, max: won, raw: body.slice(0, 200) };
  }

  if (ratio) {
    /* 🔴 대상별로 비율이 갈리면(`중소기업 : 등록금 전액 / 대기업 : 등록금 50%`·`수업료 전액 … 수업료의 2/3`)
       하나로 못 적는다 — 첫 비율(대개 전액)을 쓰면 덜 받는 학생에게 과장이다(2026-10-05 · UI-12 · 등록 4건).
       절 안의 비율 표기를 전부 모아 값이 둘 이상이면 모른다고 답한다. */
    var seenRatio = {}, kinds = 0;
    var RATIO_ALL = /전액|반액|절반|(\d{1,3})\s*%|의\s*(\d)\s*\/\s*(\d)/g, rm;
    var ratioScan = capFull ? ratioBody + ' 전액' : ratioBody;
    while ((rm = RATIO_ALL.exec(ratioScan))) {
      var rv = rm[1] ? Math.min(100, paNum(rm[1])) / 100 : rm[2] ? paNum(rm[2]) / paNum(rm[3]) : /전액/.test(rm[0]) ? 1 : 0.5;
      if (!seenRatio[rv]) { seenRatio[rv] = 1; kinds++; }
    }
    if (kinds > 1) return nope('mixed', body);
    /* 원문이 상한으로 적은 비율(`60% 이내 차등지급`)은 상한 그대로 — 카드는 「등록금 60% 이내」, 합계에는 안 넣는다(amountWon) */
    if (RATIO_UPTO.test(ratioBody)) return { kind: 'ratio', value: 0, ratio: ratio, min: 0, max: 0, upTo: true, raw: body.slice(0, 200) };
    if (tiered) return nope('tiered', body);
    return { kind: 'ratio', value: 0, ratio: ratio, min: 0, max: 0, raw: body.slice(0, 200) };
  }
  return tiered ? nope('tiered', body) : { kind: 'unknown', value: 0, ratio: 0, min: 0, max: 0, raw: body.slice(0, 200) };
}

/* 🔴 첨부 공고문 여러 개의 금액을 하나로 고른다 (2026-11-15 · 서울과기대 어의(수업료 100%)·가족(50%) 장학금이 한 공고).
   예전엔 첫 문서의 값을 썼다 — 붙임1·붙임3 이 다른 사업이면 첫 사업의 금액이 공고 전체의 금액이 됐다.
   같은 공고문의 사본(PDF + 그림)은 값이 같아 그대로 읽힌다. 한 문서라도 일부러 비웠으면(`refused`) 그 판단을 따른다.
   @param results amountFrom 결과 배열(문서 순서) · @returns 고른 결과 또는 null */
function pickDocAmount(results) {
  var got = (results || []).filter(function (r) { return r && (r.kind !== 'unknown' || r.refused); });
  if (!got.length) return null;
  for (var i = 0; i < got.length; i++) if (got[i].refused) return null;
  var key = function (r) { return [r.kind, r.value, r.ratio, r.min, r.max, r.upTo ? 1 : 0].join(':'); };
  for (var j = 1; j < got.length; j++) if (key(got[j]) !== key(got[0])) return null;
  return got[0];
}

/* ── 이중수혜 ────────────────────────────────────────────────
   자격 절에도 제외 절에도 살지 않는다. 실측으로 확인한 자리는
   신청기간·장학금액·제출서류 절이었다. 그래서 **절을 가리지 않고 전문에서** 찾는다.
   이 조항은 금액 합산뿐 아니라 **지원 자격 그 자체**다 — 이미 타 재단 장학금을 받는
   학생은 지원해도 선발될 수 없다(개발자 지적 2026-08-27).
   ────────────────────────────────────────────────────────── */
/* `중복참여 불가`·`중복 신청 불가` 도 같은 뜻이다 — 대청교 멘토 공고(`국가근로장학금사업 … 멘토링사업과 중복참여 불가`)가 '중복 수혜 가능'으로 떴다(2026-10-29 개발자 지적) */
var DUP_LINE = /(이중\s?수혜|중복\s?수혜|중복\s?지급|동시\s?수혜|중복\s?참여|중복\s?신청|타\s?장학금과?\s?중복)/;
var DUP_NO   = /(불가|금지|안\s?됨|제한|불허|없음)/;
var DUP_OK   = /(가능|허용|무관|상관\s?없)/;

/* 🔴 '무엇과' 겹치면 안 되는가 — **한정어**로 읽는다 (2026-08-28 개발자 확인).
   18건을 원문으로 대조해 개발자가 직접 정해 준 기준이다:
     · `타 **대외** 장학금` → 교외 전부   · `타 장학금` → **교외 전부**(한정어가 없으면 전부다)
     · `타 **인재양성사업**` → 그 사업만
   예전에는 `대외·타 재단` 같은 **낱말이 있느냐**로만 갈라서, 낱말이 없다는 이유로
   `유한재단 장학금을 수혜 받을 시 타 장학금은 중복 수혜 불가`(= 명백히 전부)를
   '범위 불분명'으로 분류했다. 우연히 결과가 맞았을 뿐 판정이 틀렸다.

   순서가 방어선이다:
     ① 넓은 표지(대외·교외·타 재단·타 기관)가 있으면 **전부**다.
        `학교 및 국가 장학금 **이외의** 교외 장학금` 처럼 좁은 낱말이 예외로 끼어 있어도
        주장은 '교외 전부'다 — 순서를 뒤집으면 이 줄이 좁은 것으로 뒤집힌다.
        단 그 줄이 **한 종류**(등록금성·생활비성 …)만 막으면 그 종류끼리다(아래 DUP_ONE_KIND · 2026-12-22).
     ② 좁은 한정어가 붙었으면 그 범위만이다.
     ③ 한정어 없이 **남의 장학금**(`타 장학금`)을 말하면 **전부**다 — 축소는 안전하고 과장은 기망이다.
     ④ 무엇과 겹치는지 원문이 말하지 않으면 **모른다**('unspecified') — 자격을 막지 않는다(2026-12-22).

   🔴 값 이름이 `external`인 이유 (2026-08-28 개발자 확인 — 바꾸지 말 것):
      여기서 말하는 '전부'는 **교외(민간) 장학금 전부**이지 문자 그대로의 전부가 아니다.
      `학교 및 국가 장학금 **이외의** 교외 장학금` 처럼 원문이 스스로 학교·국가를 빼고,
      `민간재단` 이라는 말에도 **공기관(한국장학재단)은 안 들어간다.**
      한때 이 값을 `all` 이라고 불렀는데, 그 이름을 읽고 국가장학금까지 막으면
      **거의 모든 학생이 떨어진다**(국가장학금은 대부분이 받는다). 이름이 뜻을 지킨다. */
/* ⚠️ `민간재단` 은 **공기관을 뺀 말**이다 (2026-08-28 개발자 확인) — 한국장학재단
   국가장학금 같은 것은 그 배타에 안 걸린다. 그래도 여기서는 넓은 표지로 둔다:
   '민간재단 전부'라는 뜻이라 범위가 넓고, **국가장학금은 애초에 막히지 않는다** —
   자격 판정(match-engine)이 프로필의 `external`(교외·외부 재단)만 보기 때문이다.
   온보딩이 국가장학금·교내·교외·근로를 따로 묻는 것이 그 근거다. */
/* (2026-12-22) `민간 장학금`·`민간 장학재단` 도 같은 넓은 표지다 — 기본값이 '모른다'로 바뀌면서
   `타 민간 장학금 중복수혜 불가` 가 표지 없는 줄로 떨어지지 않게 넣었다.
   ⚠️ `교외근로` 의 교외는 넓은 표지가 아니다 — 근로 사업 이름이다(`교외근로 선발 시 … 동계집중근로는 자동 미선발`).
      뒤보기(lookbehind)는 옛 사파리가 못 읽어 파일째 죽으므로 앞보기로만 거른다. */
var DUP_BROAD  = /(대외|교외(?!\s?근로)|외부\s?재단|타\s?재단|타\s?기관|타\s?장학\s?재단|타\s?기관\s?장학|민간\s?재단|민간\s?장학|타\s?단체)/;
var DUP_NARROW = /(등록금성|생활비성|인재\s?양성\s?사업|근로\s?장학|교내\s?장학|복지\s?장학|다산\s?장학|성적\s?우수\s?장학|국가\s?장학금)/;
/* 🔴 **장학금 이름을 대면 그것과만** (2026-09-09 전수 대조에서 잡았다).
   `동일종목 및 동일수상실적으로 **춘향인재장학금과** 중복 지급 불가` 가 '교외 장학금 전부와
   못 겹침'으로 읽혀, 교외 장학금을 하나라도 받는 학생에게 **지원 불가**가 떴다.
   원문은 그 재단의 특정 장학금 하나를 지목했을 뿐이다.
   ⚠️ `…장학금**과**` (조사 '과')일 때만이다 — `타 장학금**은** 중복 불가` 처럼 범위를 안 좁히는
      줄과 갈라야 한다. 그 줄은 예전처럼 '전부'로 남는다(기존 검사가 지킨다).
   ⚠️ DUP_BROAD 를 먼저 보므로 `교외 장학금과 중복 불가` 는 여기 오지 않는다. */
var DUP_NAMED = /[가-힣]{2,12}장학금과\s*중복/;
/* 🔴 **'우리가 같은 사람에게 두 번 안 준다'는 말은 남의 장학금 이야기가 아니다** (2026-09-09).
   `당해연도 내 **동일인** 중복 지급 불가` 가 '교외 장학금 전부와 못 겹침'으로 읽혀,
   온보딩에서 '교외 장학금(외부 재단)'을 체크한 학생에게 **지원 불가**가 떴다.
   그 학생은 받을 수 있는 돈을 신청조차 안 하게 된다 — 틀린 미달은 못 받는 것보다 나쁘다. */
var DUP_SELF = /(동일인|동일\s?학생|본인에게|기\s?수혜자)/;

/* 🔴 **'동시 수혜 불가' 가 늘 그 학생 이야기인 것은 아니다** (2026-09-13 코드 리뷰가 잡았다).
   실제 원문: `1 가족당 형제 · 자매 합산하여 총 2 회에 한하여 지급 ( 동일 학기에 2 명 동시 수혜 불가 )`
   이건 **한 가족 안에서 두 사람이 같이 받지 못한다**는 말이지, 그 학생이 다른 교외 장학금을
   갖고 있으면 안 된다는 말이 아니다. 그런데 한정어가 하나도 없어서 아래 기본값(external)에
   떨어졌고, 교외 장학금을 받는 학생이 이 공고에서 **미달**이 됐다(실측 — 마감 9/28 인 살아
   있는 공고였다). 틀린 미달은 못 받는 것보다 나쁘다.
   → 가족 안의 이야기는 `narrow` 로 둔다. narrow 는 자격 판정에 쓰이지 않고(match-engine 은
     external 만 본다), 원문은 화면에 그대로 보이므로 학생이 직접 읽는다.
   ⚠️ 넓은 표지(대외·교외·타 재단)가 함께 있으면 그쪽이 이긴다 — 그 줄은 진짜로 남의
      장학금을 말하는 줄이다. 그래서 아래 순서에서 BROAD 뒤에 둔다. */
var DUP_FAMILY = /(가족\s?당|세대\s?당|가구\s?당|형제|자매|남매|자녀\s?간|한\s?가정)/;

/* 🔴 **무엇과 겹치는지 원문이 말하지 않은 줄은 '전부'가 아니다** (2026-12-22 · 코드 리뷰 —
   마감 전 교외 배타 5건 중 4건이 틀린 미달이었다).
   예전 기본값은 'external'(교외 장학금 전부와 못 겹침)이었다. 그래서 **학교 안의 배타**가
   교외 장학금을 받는 학생에게 ✕「외부 재단 장학금 미수혜자만 지원 가능」·「지원 자격 미달」로 떴다(실제 원문):
     · `※ 교내근로에 선발되면 중복 참여 제한에 따라 동계집중근로에는 선발되지 않을 수 있습니다.`
     · `※교내 타 장학금 수혜 실적은 중복 신청이 불가하오니 유의하시기 바랍니다.`
     · `중복 참여 불가` (동계 집중근로 공고)
   그 학생은 받을 수 있는 돈을 신청조차 안 하게 된다 — 틀린 미달은 못 받는 것보다 나쁘다.
   → 대상을 못 찾으면 'unspecified'(자격을 막지 않음 · 합계는 예전처럼 보수적 — sumAmounts 는 'narrow' 만 뺀다).
   ⚠️ 그래도 **남의 장학금**을 한정어 없이 말하는 줄은 예전처럼 '전부'다 — 예전 기본값이 지키던 것이 이 줄이다:
      `타 장학금은 중복 불가` · `다른 장학금` · `기업재단 및 재단법인의 모든 장학금 중복 수혜 불가`.
   ⚠️ `교내 타 장학금` 은 학교 안이다 — DUP_CAMPUS 가 DUP_OTHERS 보다 먼저 잡는다(순서가 방어선). */
var DUP_OTHERS = /(타\s?장학금|다른\s?장학금|모든\s?장학금)/;
/* 학교 안·근로 사업 사이의 배타 — 교외(외부 재단) 장학금과는 상관없다 */
var DUP_CAMPUS = /(교내의?\s?(타\s?|모든\s?)?장학|(교내|교외)\s?근로|집중\s?근로)/;
/* `중복 참여` 는 사업(근로·멘토링·봉사) 사이에 쓰는 말이다 — 남의 장학금(DUP_OTHERS)을 말하지 않을 때만 좁게 본다 */
var DUP_PROGRAM = /중복\s?참여/;
/* 🔴 **넓은 표지가 있어도 한 종류만 막으면 그 종류끼리다** (2026-12-22 · 같은 리뷰).
   실제 원문: `타 교외 장학재단으로부터 학업장려(생활비성) 장학금 중복수혜 불가` — 교외 장학금이라도
   등록금성이면 같이 받는다. 그런데 프로필은 학생이 받는 교외 장학금의 **종류를 모른다** —
   모르면 미달을 내지 않는다. 그래서 그 줄은 'narrow'(같은 성격끼리 — DUP_NARROW 의 등록금성·생활비성과 같은 뜻).
   ⚠️ 종류 낱말이 **막는 장학금을 꾸밀 때만**(`[종류] … 장학금/금 … 중복·이중`) · **괄호 밖에서만** 본다:
      · `타 민간재단 및 직장 복지(등록금성격 장학금) 이중 수혜에 해당시 지원 불가` 의 괄호는 직장 복지(학비)의 풀이다 —
        2026-08-28 개발자가 '전부'로 확인한 줄이고 기존 검사가 지킨다.
      · `(단, 타 민간재단 장학금 중복 수혜 불가) 관정학업장려장학금` 의 학업장려는 장학금 **이름**이다.
      · `500 만원 ( 학업지원비 ( 생활비 ) 로 지급 ) ( 타 대외 장학금과 이중수혜 금지 )` 의 생활비는 **이 장학금**을 주는 방식이다.
      · 종류 낱말과 「중복」 사이에 `타 …`(다른 기관)가 끼면 그 종류는 이 장학금 이야기다(`생활비성 장학금이며 타 기관 중복 불가`) — 사이에 「타」를 안 받는다. */
var DUP_ONE_KIND = /(등록금\s?성|생활비\s?성|생활비\s?명목|학업\s?장려)[^,.타]{0,4}?(장학금|금)[^,.타]{0,8}?(중복|이중)/;

/**
 * 이 공고를 다른 장학금과 함께 받을 수 있는가.
 * @returns {{kind:'forbidden'|'allowed'|'unknown', scope:'external'|'narrow'|'unspecified', raw:string}}
 *   scope 'external' — **교외(민간) 장학금 전부**와 못 겹친다. 자격 판정과 합산에 쓴다.
 *                      학교·국가장학금은 여기 안 들어간다(공기관 · 개발자 확인 2026-08-28).
 *   scope 'narrow' — 정해진 몇 개·같은 성격끼리만. 다른 장학금과는 같이 받을 수 있으므로
 *                    합계에서 빼지 않는다. 원문은 화면에 그대로 보여 준다.
 *   scope 'unspecified' — 무엇과 겹치는지 원문이 말하지 않는다(동일인 · 대상 없는 줄).
 *                    자격 판정에 안 쓰고, 합계는 'external' 처럼 보수적으로 셈한다.
 */
function exclusivityFrom(lines) {
  var arr = lines || [];
  for (var i = 0; i < arr.length; i++) {
    var line = String(arr[i] || '');
    if (!DUP_LINE.test(line)) continue;

    /* 🔴 괄호 안을 먼저 떼고 본다. 실제 원문에 이런 줄이 있다:
         `라. 타 장학금과 중복수혜 가능(근로장학금 간 중복 불가)`
       괄호까지 보면 '불가'가 먼저 걸려 **받을 수 있는 공고를 못 받는다고 뒤집는다.**
       괄호 밖이 그 줄의 주장이고, 괄호 안은 좁은 예외다. */
    var main = line.replace(/[（(][^）)]*[）)]/g, ' ');
    var probe = DUP_LINE.test(main) ? main : line;

    /* 🔴 **순서가 방어선이다.** 넓은 표지(대외·교외·타 재단…)가 있으면 '전부'다 — 한 종류만 막는
       줄(DUP_ONE_KIND · 괄호 밖)만 그 종류끼리다. 그 다음에 좁히는 표지(한정어·장학금 이름·학교 안)를 본다.
       그 뒤에야 `타 장학금은 중복 불가` 처럼 한정어 없이 남의 장학금을 말하는 줄이 '전부'다(예전 기본값이
       지키던 줄 — 일부러 좁히는 표지 **뒤에** 둬서 `교내 타 장학금`·`근로장학금 간` 이 먼저 좁아진다).
       무엇과 겹치는지 말하지 않는 줄은 'unspecified' 다(2026-12-22 — 예전엔 'external' 이라 틀린 미달을 냈다).
       ⚠️ 'unspecified' 는 **자격 판정에서만** 안 막는다. 합계(sumAmounts)는 'narrow' 만
          예외로 두므로 예전처럼 보수적으로 셈한다 — 받을 수 있는 돈을 부풀리지 않는다. */
    var scope = DUP_BROAD.test(line) ? (DUP_ONE_KIND.test(main) ? 'narrow' : 'external')
      : (DUP_NARROW.test(line) || DUP_NAMED.test(line) || DUP_CAMPUS.test(line)) ? 'narrow'
        : DUP_SELF.test(line) ? 'unspecified'
          : DUP_FAMILY.test(line) ? 'narrow'
            : DUP_OTHERS.test(line) ? 'external'
              : DUP_PROGRAM.test(line) ? 'narrow'
                : 'unspecified';
    var raw = line.trim().slice(0, 200);
    if (DUP_NO.test(probe) && !DUP_OK.test(probe)) return { kind: 'forbidden', scope: scope, raw: raw };
    if (DUP_OK.test(probe) && !DUP_NO.test(probe)) return { kind: 'allowed',   scope: scope, raw: raw };
    /* 둘 다 있거나 둘 다 없으면 **모른다고 말한다.** 원문은 화면에 그대로 보여 준다. */
    return { kind: 'unknown', scope: scope, raw: raw };
  }
  return { kind: 'unknown', scope: 'external', raw: '' };
}

/* ── 합산 ────────────────────────────────────────────────────
   홈 화면의 '최대 N원'을 만드는 자리. 단순히 더하지 않는다.
   ────────────────────────────────────────────────────────── */

/* ── 등록금 찾기 ──────────────────────────────────────────────
   `수업료 100%` 를 원으로 바꾸려면 **그 학생의 등록금**을 알아야 한다.
   정밀도는 세 단계이고, 위에서부터 있는 것을 쓴다:
     ① 학생이 직접 입력한 값      — 고지서를 보고 넣는 값이라 가장 정확하다
     ② 학교 × 계열 공시 등록금    — 의약·예체능은 인문보다 크게 비싸서 이 단계가 중요하다
     ③ 학교 평균 공시 등록금      — 계열 데이터가 없을 때
   셋 다 없으면 **0을 돌려준다.** 전국 평균 같은 것을 끼워 넣지 않는다 —
   그건 지어낸 숫자이고, 금액을 지어내는 것이 이 저장소가 가장 싫어하는 실패다.

   ⚠️ 학과 단위 등록금은 **공시 항목 자체가 없다**(학교가 개별 공지한다).
      공개 데이터로 닿을 수 있는 최대 정밀도가 학교 × 계열이다. */
var TRACK_TO_FIELD = {
  humanities: '인문사회', social: '인문사회', business: '인문사회', education: '인문사회',
  science: '자연과학', engineering: '공학', arts: '예체능', medical: '의학'
};

/* 🔴 표의 값은 **1년치**이고, 장학금은 **학기 단위**로 준다 (2026-08-29 개발자 확인).
   공시 등록금(`data/tuition.json`)은 연간 집계다 — 개발자 확인: *"1년치네, 보통 한 학기에
   360이니까 외대 인문은"*(표의 외대 인문사회 = 7,269,500원). 그런데 등록 공고의 비율형 18건은
   원문이 스스로 `수업료 100% (정규학기)`·`고지서감면방식`이라 적고(12건), **연간이라 적은 것은
   0건**이며 나머지 6건도 전부 `2026-2학기` 공고다.
   그래서 나누지 않으면 카드 하나가 **두 배**가 되고 홈 합계가 부풀려진다. 학생이 실제로 받을 수
   없는 숫자를 '지금 받을 수 있는 장학금'이라 부르는 것은 기망이고 법적 책임이 따른다(개발자 지적).
   🔴 **여기 한 곳에서 나눈다** — 부르는 쪽(app.js 홈 합계·금액 상세)이 저마다 나누게 두면
   한 곳만 빠뜨려도 그 화면만 두 배가 된다. */
var SEMESTERS_PER_YEAR = 2;

/**
 * 이 학생의 **한 학기** 등록금 (원). 모르면 0.
 * @param profile 앱 프로필 { school, track, tuitionSelf } — tuitionSelf 도 **한 학기분**이다
 *                (학생이 받는 고지서가 학기 단위라 그 숫자를 그대로 넣게 된다.
 *                 입력 칸을 만들 때 라벨에 '한 학기'를 반드시 적을 것 — 안 적으면 같은 사고가 난다)
 * @param table   data/tuition.json 의 schools 표 (**1년치**가 들어 있다)
 */
function tuitionFor(profile, table) {
  var p = profile || {};
  if (p.tuitionSelf > 0) return Number(p.tuitionSelf);        // ① 학생이 직접 넣은 값이 이긴다(한 학기분)
  var row = table && table[p.school];
  if (!row) return 0;
  var year = 0;
  var field = TRACK_TO_FIELD[p.track];                         // ② 학교 × 계열
  if (field && row.byField && row.byField[field] > 0) year = Number(row.byField[field]);
  else if (Number(row.avg) > 0) year = Number(row.avg);        // ③ 학교 평균
  return year > 0 ? Math.round(year / SEMESTERS_PER_YEAR) : 0;
}

/** 환산값이 어느 단계에서 나왔는가 — 화면이 '추정' 근거를 그대로 보여 주려고 쓴다 */
function tuitionSource(profile, table) {
  var p = profile || {};
  if (p.tuitionSelf > 0) return 'self';
  var row = table && table[p.school];
  if (!row) return 'none';
  var field = TRACK_TO_FIELD[p.track];
  if (field && row.byField && row.byField[field] > 0) return 'field';
  return Number(row.avg) > 0 ? 'school' : 'none';
}

/** 등록금 비율을 원으로 환산. tuition 을 모르면 0 — 지어내지 않는다. */
function ratioWon(amount, tuition) {
  if (!amount || amount.kind !== 'ratio' || !tuition) return 0;
  return Math.round(amount.ratio * tuition);
}

/* 🔴 칸 이름은 `amountSpec` 이다. `amount` 는 **이미 금액 문구 문자열**(`"금액 원문 확인"`)로
   쓰이고 있어서, 여기에 객체를 넣으면 entry-rules.cjs 의 `it.amount.slice()` 가 죽는다
   (2026-08-27에 실제로 감사가 통째로 멈췄다). 앱·챗봇·알림도 전부 문자열로 읽는다. */

/** 이 공고 한 건이 합계에 넣을 금액 (모르면 0) */
function amountWon(item, tuition) {
  var a = item && item.amountSpec;
  if (!a) return Number(item && item.amountValue) || 0;
  if (a.kind === 'fixed' || a.kind === 'range') return a.value || 0;
  if (a.kind === 'ratio') return a.upTo ? 0 : ratioWon(a, tuition);   // 상한(`60% 이내`)은 얼마일지 몰라 합계에 안 넣는다
  return 0;
}

/**
 * 합계를 낸다. 더하기가 아니라 **고르기**다.
 *  · 같은 장학금(sameAs)은 한 번만
 *  · 함께 못 받는 공고(exclusivity forbidden)끼리는 가장 큰 것 하나만
 *  · 등록금 비율형은 tuition 이 있을 때만, '추정'으로 표시
 *  · 못 읽은 것은 0원 (합계에서 빠지되 목록에는 남는다)
 * @returns {{total:number, added:[], onlyOne:[], dropped:[], estimated:[], unknown:[]}}
 */
function sumAmounts(items, opts) {
  var o = opts || {}, tuition = o.tuition || 0;
  var list = (items || []).slice();

  /* ① 같은 장학금 합치기 — sameAs 가 같으면 한 건으로 본다.
        (재)가송재단이 8개 학교 접수분으로 등록돼 있어 이 단계가 없으면 8배로 세어진다. */
  var seen = {}, merged = [];
  for (var i = 0; i < list.length; i++) {
    var it = list[i], key = it.sameAs || it.id;
    if (seen[key]) { (seen[key].mergedFrom = seen[key].mergedFrom || []).push(it); continue; }
    var copy = { ref: it, key: key, mergedFrom: [] };
    seen[key] = copy; merged.push(copy);
  }

  /* ② 갈래로 나눈다 */
  var added = [], estimated = [], unknown = [], exclusive = [];
  for (var j = 0; j < merged.length; j++) {
    var m = merged[j], a = m.ref.amountSpec || null;
    var won = amountWon(m.ref, tuition);
    m.won = won;
    var isRatio = !!(a && a.kind === 'ratio');
    if (!won) { unknown.push(m); continue; }
    /* 🔴 **비율형도 이중수혜 갈래를 거친다** (2026-09-10 코드 리뷰에서 잡았다).
       예전에는 `ratio` 이면 여기서 곧바로 estimated 로 빠져나가 **아래 이중수혜 줄에
       한 번도 안 닿았다.** 그래서 함께 받을 수 없는 두 공고가 합계에 나란히 더해졌다:
       등록금 전액(교외 이중수혜 불가) + 500만원(교외 이중수혜 불가) → **900만원**.
       실제로 받을 수 있는 최대는 500만원이다. 게다가 `dropped` 도 비어 있어 금액 상세의
       '중복 수혜 불가' 칸에도 안 떠서, 학생이 어긋남을 알아챌 길이 없었다.
       🔴 이 저장소에서 가장 무거운 실패다 — 받을 수 없는 숫자를 '받을 수 있는 장학금'이라
          부르는 것은 기망이다(이 파일 첫머리·운영 원칙).
       ⚠️ '추정' 표시는 그대로 둔다 — `estimated` 는 이제 **화면에 어떻게 적을지**만 정하는
          목록이고, 합계에 더하는 몫은 added·onlyOne 이 정한다(아래 total 참조). */
    if (isRatio) estimated.push(m);
    /* 🔴 **전부**와 못 겹치는 것만 골라내기 대상이다 (2026-08-28 개발자 확인).
       `타 인재양성사업 중복 수혜 불가` 처럼 범위가 좁은 것은 다른 장학금과 같이 받을 수
       있으므로 합계에서 빼면 **실제보다 적게** 말하게 된다. 원문은 화면에 그대로 남는다. */
    var ex = m.ref.exclusivity;
    if (ex && ex.kind === 'forbidden' && ex.scope !== 'narrow') exclusive.push(m); else added.push(m);
  }

  /* ③ 함께 못 받는 것들 중 가장 큰 하나만 */
  exclusive.sort(function (a, b) { return b.won - a.won; });
  var onlyOne = exclusive.slice(0, 1), dropped = exclusive.slice(1);

  /* 🔴 `estimated` 를 여기서 **다시 더하지 않는다** (2026-09-10).
     비율형도 이제 added·onlyOne 중 하나에 들어가므로, 예전처럼 여기서 또 더하면 두 번 세어진다.
     `estimated` 는 화면이 '약 400만원 · 추정' 이라고 적기 위한 **표시 목록**이다. */
  var total = 0;
  for (var k = 0; k < added.length; k++)     total += added[k].won;
  for (var l = 0; l < onlyOne.length; l++)   total += onlyOne[l].won;

  /* ④ 못 읽은 금액 어림잡기 — **부르는 쪽이 켤 때만** (2026-09-17 개발자 지시:
     "'금액을 아직 못 읽은 4건은 뺀 금액' 설명을 삭제하고 금액을 추정하여 합산").
     🔴 **데이터에는 한 글자도 안 적는다.** 2026-07-30 에 확인한 적 없는 `amountValue: 500000`
        을 전 공고에 박아 넣었다가 '지어낸 숫자'라고 걷어낸 자리이고, `audit-data.js` 가
        지금도 '금액 문구에 숫자가 없는데 amountValue 가 있으면' 실패시킨다(원칙 8-1).
        여기서 만드는 숫자는 **이 합계 한 곳**에서만 살고, 카드와 금액 상세의 그 공고 줄은
        여전히 '금액 원문 확인'이라고 말한다 — 어림잡은 것을 확인한 것처럼 적지 않는다.
     🔴 짐작의 근거는 **우리가 실제로 읽은 금액들의 중앙값**이다. 상수는 근거가 없고,
        평균은 큰 한 건에 끌려간다(실측: 등록 24건의 중앙값 150만 · 평균 210만).
     🔴 **읽은 금액이 하나도 없으면 짐작하지 않는다** — 근거가 0건인 추정은 지어내는 것이다.
     🔴 이중수혜가 넓게 막힌 공고는 짐작에서도 뺀다 — 위 onlyOne 이 그런 공고 중 하나만
        세는데 여기서 또 더하면 '함께 받을 수 없는 돈'을 더하는 셈이 된다(이 파일 첫머리).
     ⚠️ **이 가드는 지금 거의 안 걸린다** (2026-09-17 코드 리뷰 실측: 금액을 못 읽은 등록
        28건 중 `exclusivity` 칸이 있는 것이 4건, 그중 넓은 것이 1건). 금액을 못 읽은 공고는
        이중수혜 조항도 못 읽은 경우가 대부분이라 그렇다 — **가드가 일을 한다고 믿지 말 것.**
        지금 홈 합계에서 어림잡은 몫이 차지하는 비율은 작지 않다(아래 관문이 세고, 실측 한
        프로필에서 1,968만원 중 800만원). 그래서 화면은 '약'을 붙이고 금액 상세가 내역을 연다.
     ⚠️ `unknown` 에서 빼지 않는다 — 금액 상세가 그 목록을 '금액 원문 확인'으로 그대로
        보여 줘야 무엇을 어림잡았는지 학생이 짚어 볼 수 있다. */
  var assumed = [], assumedWon = 0, assumedEach = 0;
  if (o.estimate && unknown.length) {
    var knowns = [];
    for (var n = 0; n < added.length; n++)     knowns.push(added[n].won);
    for (var q = 0; q < exclusive.length; q++) knowns.push(exclusive[q].won);
    if (knowns.length) {
      knowns.sort(function (x, y) { return x - y; });
      assumedEach = knowns[Math.floor(knowns.length / 2)];
      for (var u = 0; u < unknown.length; u++) {
        var ux = unknown[u].ref.exclusivity;
        if (ux && ux.kind === 'forbidden' && ux.scope !== 'narrow') continue;
        assumed.push(unknown[u]);
        assumedWon += assumedEach;
      }
    }
  }
  total += assumedWon;

  return { total: total, added: added, onlyOne: onlyOne, dropped: dropped,
           estimated: estimated, unknown: unknown,
           assumed: assumed, assumedWon: assumedWon, assumedEach: assumedEach };
}

/* Node(수집기·감사·검사)와 브라우저·서비스워커가 같은 파일을 쓴다.
   section-head.js·match-engine.js 와 같은 겸용 방식. */
if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    wonIn: wonIn, ratioIn: ratioIn, amountBlock: amountBlock, amountFrom: amountFrom, pickDocAmount: pickDocAmount,
    exclusivityFrom: exclusivityFrom, ratioWon: ratioWon, amountWon: amountWon, sumAmounts: sumAmounts,
    tuitionFor: tuitionFor, tuitionSource: tuitionSource, TRACK_TO_FIELD: TRACK_TO_FIELD,
    MIN_WON: MIN_WON
  };
}
