/* ============================================================
   한대장 — 공유 매칭 엔진
   앱 화면(app.js)과 서비스워커(sw.js, 백그라운드 알림)가 **같은 규칙**을 쓰도록
   자격 판정을 이 파일 한 곳에 둔다. 규칙이 바뀌면 화면과 알림이 동시에 바뀐다.
   (소급 적용 원칙 — 엔진이 두 벌이면 알림만 옛 기준으로 남는 사고가 난다)
   ============================================================ */

/* 절 경계 판정 — section-head.js 한 곳에서만 정한다(브라우저는 전역, Node는 require).
   베끼면 화면·발췌기·감사가 서로 다른 경계를 쓰게 된다 — 그게 이 문제가 재발한 이유다. */
const SH = (typeof module !== 'undefined' && module.exports)
  ? require('./section-head.js')
  : { sectionOf, headRest, isQualifyHead, isExcludeHead, isSelectHead };

/* 요건 파서도 같은 방식으로 — 브라우저는 전역, Node는 require.
   ⚠️ `window.parseLine`으로 찾으면 안 된다(서비스워커에는 window가 없다).
      전역 이름을 그대로 쓰면 <script>·importScripts 양쪽에서 잡힌다. */
const PR = (typeof module !== 'undefined' && module.exports)
  ? require('./parse-requirements.js')
  /* 🔴 브라우저에서는 **전역 함수**로 쓴다 — 여기에 이름을 빠뜨리면 Node 검사는 전부
     통과하는데 앱은 첫 카드에서 죽는다. `headRest`(section-head)에 이어 `caseBranch`도
     같은 실수를 했다(2026-08-24). 아래 회귀가 브라우저 순서로 실어 실제로 불러 본다. */
  : { parseLine, parseDegree, gradOnly, gradTarget, mentionsUndergrad, caseBranch, unaskedAttr, hasTopLevelOr, orBranches, untag, REGIONS, GRADE_SCALE, HIGH, LOW, MULTI_PROGRAM, TRAIT_PAT, provincesOfCity, shortRegion, schoolKindAlt, yearBranchLabels, yearBranchDoubt,
      /* 옛 캐시의 parse-requirements 와 섞여 실려도(서비스워커 3.5초 폴백) 엔진 전체가 죽지 않게 — 없으면 아무 줄에도 안 걸리는 꼴(2026-11-23 리뷰) */
      ACTIVITY_GROUP: typeof ACTIVITY_GROUP !== 'undefined' ? ACTIVITY_GROUP : /(?!)/ };
const PR2 = PR;   // requirementLines가 쓰는 별칭 (선언 순서 때문에 이름만 따로 둔다)
/* 시·도 이름은 parse-requirements 가 갖고 있다 — 여기 베끼면 두 벌이 된다 */
const PR_REGIONS = PR.REGIONS || [];

/* 자격 진단 — 프로필과 공고의 요건을 대조해 상태·사유·부족정보를 돌려준다 */
/* 🔴 '외부 재단 장학금을 받고 있나' 한 곳 — evaluate 의 중복 수혜 조항과 judgeCond 'scholarship' 이 같이 쓴다(2026-11-11).
   막는 것은 **교외(외부 재단)** 하나뿐 · 국가장학금·교내·근로는 안 막는다(개발자 확인 2026-08-28) · 안 물었으면 null */
function holdsExternalScholarship(p) {
  const held = p && p.scholarships;
  if (!Array.isArray(held)) return null;
  return held.includes('external');
}
function evaluate(sch, p) {
  const e = sch.eligibility || {};
  const reasons = [];
  const missing = [];
  let ok = true;
  /* 미달 사유만 따로 모은다 — fitDetail 의 구조화 되돌림이 이것을 fails 로 쓴다(리뷰 2026-10-15 · reasons 에는 통과 문장도 섞인다) */
  const failed = [];
  const fail = (r) => { ok = false; reasons.push(r); failed.push(r); };

  const flags = (p && p.flags) || [];
  /* 🔴 **옛 학적상태 값을 보고 있었다** (2026-09-09 코드 리뷰에서 잡았다).
     온보딩이 저장하는 값은 `신입학` 인데 여기는 `freshman` 을 봤다. app.js 의
     `LEGACY_STATUS` 가 옛 프로필까지 새 값으로 바꿔 주므로 이 비교는 **영영 참이 안 된다.**
     결과: 온보딩이 *"직전학기 평점 (4.5 만점 · 신입학은 공란 가능)"* 이라고 직접 안내해
     평점을 비운 신입생이, 국가장학금 Ⅰ·Ⅱ유형과 국가근로장학금에서 전부 '정보 입력 필요' 로
     떨어지고 신청 버튼이 잠겼다(브라우저로 온보딩을 끝까지 눌러 실측).
     이 저장소가 이미 아는 **'상수의 뜻이 바뀌면 그 값을 읽는 곳이 조용히 죽는다'** 유형이다.
     관문: test-collector '옛 프로필 값' 절이 저장하는 값과 읽는 값을 대조한다. */
  const gpaExempt = p.status === '신입학';

  if (e.minGpa != null && !gpaExempt) {
    if (p.gpa == null) missing.push('직전학기 평점');
    else if (p.gpa < e.minGpa) { fail(`평점 ${e.minGpa} 이상 필요 (현재 ${p.gpa})`); }
    else reasons.push(`성적 요건 충족 (${e.minGpa} 이상)`);
  }

  if (e.maxBracket != null) {
    if (p.bracket == null) missing.push('학자금 지원구간');
    else if (p.bracket > e.maxBracket) { fail(`지원구간 ${e.maxBracket}구간 이내 필요 (현재 ${p.bracket}구간)`); }
    else reasons.push(`소득 요건 충족 (${e.maxBracket}구간 이내)`);
  }

  if (e.years && !e.years.includes(p.year)) {
    fail(`${e.years.join('·')}학년만 지원 가능`);
  }

  if (e.freshmanOnly && p.status !== '신입학') {
    fail('신입학 첫 학기 학생만 지원 가능');
  }

  if (e.tracks && !e.tracks.includes(p.track)) {
    fail('지원 대상 전공 계열이 아니에요');
  } else if (e.tracks) {
    reasons.push('전공 계열 요건 충족');
  }

  if (e.flagsAny) {
    /* 어떤 자격으로 충족됐는지 괄호로 밝힌다 (2026-08-02 개발자 요청) —
       '특별자격 요건 충족'만으로는 무엇 때문에 통과했는지 알 수 없다.
       라벨은 data.js의 FLAG_LABELS를 쓰되, 서비스워커에는 그 파일이 없으므로 없으면 키를 쓴다. */
    const matched = e.flagsAny.filter((f) => flags.includes(f));
    if (!matched.length) { fail('해당 특별자격(수급자·다자녀·보훈 등) 필요'); }
    else {
      const L = (typeof FLAG_LABELS !== 'undefined' && FLAG_LABELS) || {};
      reasons.push(`특별자격 요건 충족 (${matched.map((f) => L[f] || f).join(', ')})`);
    }
  }

  if (e.seoulOnly) {
    if (p.region !== '서울') { fail('서울 거주자만 지원 가능'); }
    else reasons.push('거주지 요건 충족 (서울)');
  }

  if (e.needCert) {
    if (!p.cert) { fail('공인 외국어성적 필요'); }
    else reasons.push('외국어성적 보유 확인');
  }

  if (e.exchange) {
    if (!p.exchange) { fail('교환학생 파견 예정자만 지원 가능'); }
    else reasons.push('교환학생 요건 충족');
  }

  if (e.schoolOnly) {
    if (p.school !== e.schoolOnly) { fail(`${e.schoolOnly} 재학생만 지원 가능`); }
    else reasons.push(`재학 대학 공고 (${e.schoolOnly})`);
  }

  if (e.schoolsAny) {
    if (!inSchoolsAny(e, p)) { fail(`지원 대상 대학(${e.schoolsAny.length}곳) 재학생만 지원 가능`); }
    else reasons.push(`지원 대상 대학 재학 (${p.school})`);
  }

  /* 🔴 이중수혜 (2026-08-27 개발자 지적으로 신설).
     공고 원문 66건에 `타 재단 장학금 중복수혜 불가` 같은 조항이 있는데, 그동안 학생이
     보는 자리에는 **0건** 노출이었다. 이 조항은 자격 절에도 제외 절에도 안 살고
     신청기간·장학금액·제출서류 절에 흩어져 있어서, 절 단위로 자격을 읽는 구조가
     통째로 버리고 있었다. 결과는 이 저장소가 가장 싫어하는 실패다 — 이미 다른
     장학금을 받는 학생이 서류를 다 준비하고 지원했다가 탈락한다.

     ⚠️ 모르면 판정하지 않는다. `scholarships` 가 null(=아직 안 물어봄)이면 missing 으로
        두고, 없다고 단정하지 않는다. 이 앱의 '모른다고 말할 자유' 규칙 그대로다. */
  const ex = sch.exclusivity;
  /* 🔴 scope 가 'external'(**교외(민간) 장학금 전부**와 못 겹침) 인 것만 판정에 쓴다.
     `복지장학 2는 복지장학 1과 중복 불가`
     같은 **교내끼리의 배타**를 외부 재단 장학금 보유자에게 적용하면 멀쩡한 학생이 떨어진다.
     원문이 대외·교외·타 재단이라고 못박은 것만 자격으로 본다. */
  if (ex && ex.kind === 'forbidden' && ex.scope === 'external') {
    const held = p && p.scholarships;
    if (holdsExternalScholarship(p) == null) missing.push('지금 받고 있는 장학금');
    /* 🔴 막는 것은 **교외(외부 재단)** 하나뿐이다. 국가장학금·교내·근로는 안 막는다 —
       원문이 `타 민간재단` 이라고 적어도 그건 **공기관을 뺀 말**이고(개발자 확인 2026-08-28),
       공고들도 대개 `국가장학금 및 교내장학금만 중복 가능` 이라고 적는다.
       여기에 kosaf 를 넣으면 국가장학금 받는 학생이 통째로 떨어진다 — 거의 모든 학생이다. */
    else if (holdsExternalScholarship(p)) {
      fail('외부 재단 장학금 미수혜자만 지원 가능');
    } else reasons.push('중복 수혜 조건 충족 (외부 재단 장학금 없음)');
  }

  /* 🔴 **공고 원문에 적힌 요건도 판정에 쓴다** (2026-08-29 개발자 지시).
     예전에는 구조화된 `eligibility` 규칙만 봤다. 그런데 등록 공고 대부분은 그 칸이
     비어 있고 요건이 **원문 자격 줄에만** 있어서, 원문에 `직전학기 18학점 이상,
     평점 4.0/4.5 이상` 이라고 적힌 공고가 평점 3.2·14학점 학생에게 '지원 가능'으로
     떴다(실측 6건). 배지는 '지원 자격 미달'이라 맞게 말하는데 **신청 버튼은 열려 있어**
     학생이 서류를 준비하다 헛수고한다 — 이 저장소가 가장 싫어하는 실패다.

     ⚠️ **틀린 미달은 못 받는 것보다 나쁘다.** 그래서 아무 줄이나 쓰지 않는다.
        `fitDetail().fails` 는 이미 네 겹의 관문을 통과한 것만 담는다:
          ① 확신이 높은 조건만 (`conf === HIGH`) — 예외 문구(`단,`·`다만`)가 붙었거나
             한 줄에 조건이 여러 개면 LOW 라 미달을 안 낸다
          ② 프로필에 그 값이 **있을 때만** (없으면 'unknown')
          ③ 환산이 불확실하면 안 낸다 (백분위 성적은 미달 판정 자체를 안 한다)
          ④ 여러 장학금이 묶인 공고·선택지 묶음·지급액 구간표는 제외
        그래서 여기서 미달이 나오면 **원문 숫자와 프로필 숫자를 곧바로 비교한 결과**다. */
  if (ok && p && !(sch && sch.__structuredOnly)) {
    const fails = (fitDetail(sch, p).fails || []);
    if (fails.length) {
      /* 머리말은 app-sheet.js FAIL_PREFIX 와 같은 글자 — 어긋나면 시트가 위 ✕ 줄과 같은 미달을 한 번 더 그린다 */
      fail('요건 미달: ' + fails[0]);
    }
  }

  if (!ok) return { status: 'ineligible', reasons, missing, failed };
  if (missing.length) return { status: 'unknown', reasons, missing, failed };
  if (e.selective) return { status: 'selective', reasons, missing, failed };
  return { status: 'eligible', reasons, missing, failed };
}

/* 적합도 점수 (0~99) — 정렬용 */
/* ══════════════════════════════════════════════════════════════════════════
   적합도 — 자격 요건 기반 (2026-08-24 전면 재설계 · docs/designs/fit-score.md)

   왜 바꿨나: 예전 점수는 `62 - 8 + 3`에서 거의 안 움직여, 한 학생에게 보이는 27건이
   **57%와 54% 두 값**뿐이었다. 정렬이 사실상 무작위였고 학생이 보는 퍼센트는
   근거가 없는데 정밀해 보였다 — 개발자가 지적한 피로감의 진짜 원인이다.

   지금 방식: **화면에 나가는 자격 줄을 세어, 학생이 충족한 비율**을 낸다.
     · 못 읽은 요건은 **분모에만** 들어간다(= 감점 — 개발자 결정)
     · 확신 있는 미달이 하나라도 있으면 **0%**
     · 요건을 하나도 못 읽은 공고는 **35%** + '자격 미확인'
   ══════════════════════════════════════════════════════════════════════════ */
const FIT_UNREAD = 35;   // 자격을 하나도 못 읽은 공고 (실측 53건) — 읽어낸 공고보다 낮게 깐다
/* 🔴 뜻이 바뀌었다 (2026-09-21) — 예전엔 '요건은 읽었으나 **하나도** 충족을 확인 못 한 경우'
   였는데, 그 상태는 이제 `unread`(FIT_UNREAD)로 나간다. 하나도 못 맞힌 것을 '적합 15%'라고
   말하던 것이 울산 남구·전남 장학금을 강서구 학생에게 '적합'으로 띄운 원인이었다.
   지금 이 값이 맡는 자리는 **하나 이상 맞혔지만 비율이 아주 낮을 때의 바닥**이다
   (예: 10개 중 1개 = 10% → 15). 미달 확정(FIT_MIN)과는 여전히 구분한다. */
const FIT_FLOOR = 15;
/* 🔴 **100%도 0%도 쓰지 않는다** (2026-08-24 개발자 지시: "아무리 적합해도 혹시 모르니까").
   근거가 있는 조심이다 — 자격이 첨부 HWP 안에만 있거나, 발췌기가 절을 통째로 놓쳤거나,
   원문에 안 적힌 조건이 있을 수 있다. 앱은 **자기가 읽은 것**만 알지 공고의 전부를 알지 못한다.
   100은 '완벽히 맞는다', 0은 '절대 안 된다'는 뜻이라 앱이 낼 수 있는 말이 아니다.
   대신 뜻은 배지가 전한다 — 미달은 '지원 자격 미달' 빨강, 확인 필요는 개수로.
   숫자는 순서를 정하는 일만 한다. */
const FIT_MAX = 95;      // 다 맞아도 95 — 못 읽은 요건이 있을 수 있다
const FIT_MIN = 5;       // 미달이어도 5 — 파싱이 틀렸을 수 있다 (0이면 학생이 아예 안 본다)

/* 파싱된 조건 하나를 학생과 맞춰 본다 → 'pass' | 'fail' | 'unknown'
   🔴 **모르면 unknown**이다. 틀린 fail은 학생에게서 장학금을 뺏는다. */
/* 등급 → 4.5 만점 평점 (2026-08-30). `B0` 는 `B` 와 같은 뜻이다(학교가 둘 다 쓴다). */
const LETTER_GPA = { 'A+': 4.5, A: 4.0, A0: 4.0, 'B+': 3.5, B: 3.0, B0: 3.0, 'C+': 2.5, C: 2.0, C0: 2.0 };
/* 계열 묶음 — 문과(인문·사회·상경) · 이과(자연·공학·의약) · 예체능. 묶음이 다르면 ✕, 같으면 모름(judgeCond 'major' ④ · 2026-10-15) */
const TRACK_GROUP = { humanities: '문', social: '문', business: '문', science: '이', engineering: '이', medical: '이', arts: '예' };
/* 백분위 ↔ 4.5 만점 평점 — 두 표(judgeCond 'grade' percent 주석). 사이 값은 직선으로 잇는다 */
const PCT_STRICT = [[60, 1.0], [65, 1.5], [70, 2.0], [75, 2.5], [80, 3.0], [85, 3.5], [90, 4.0], [95, 4.5], [100, 4.5]];
const PCT_LENIENT = [[65, 1.0], [70, 1.5], [75, 2.0], [80, 2.5], [85, 3.0], [90, 3.5], [95, 4.0], [100, 4.5]];
function pctToGpa(pct, table) {
  const p = Number(pct);
  if (!Number.isFinite(p)) return null;
  if (p < table[0][0]) return table === PCT_LENIENT ? 0 : null;   // 너그러운 표 아래(65점 미만)는 누구도 못 떨어뜨린다 · 엄격한 표 아래는 모름
  if (p >= table[table.length - 1][0]) return table[table.length - 1][1];
  for (let i = 1; i < table.length; i++) {
    const [p0, g0] = table[i - 1], [p1, g1] = table[i];
    if (p <= p1) return g0 + (g1 - g0) * (p - p0) / (p1 - p0);
  }
  return null;
}

/* 🔴 **이 앱의 프로필은 학부다** (2026-09-12 · 노션 핵심-4). 온보딩이 받는 학적은
   1~4학년 + 재학·신입학·편입학·재입학·복학예정·휴학·초과학기·졸업유예뿐이라(index.html `#in-year`·
   `#in-status`) 학위 과정을 따로 묻지 않는다. 그 사실을 **여기 한 곳에서만** 말한다 —
   온보딩에 학위 칸이 생기면 이 함수만 그 값을 읽으면 된다(그때 `p.degree` 를 쓴다).
   ⚠️ 여기서 'unknown' 을 내지 말 것 — 모른다고 하면 학위 축이 통째로 죽어, 대학원 전용
      공고가 다시 '자격 미확인'으로 목록 위에 뜬다(2026-09-12 개발자 지적으로 고친 자리). */
function degreeOf(p) {
  const d = p && p.degree;
  return (d === 'grad' || d === 'undergrad') ? d : 'undergrad';
}

/* 🔴 「지금 주소에 산 지」 칸 — **값은 칸의 하한(개월)** 이다 (2026-11-13 · 온보딩·공고 안 묻기·MY 수정이 같은 칸 · 안 누르면 저장 안 함).
   칸은 여기 한 곳 — index.html 칩 값·elig-ask FIELD_META 선택지·서버 PROFILE_BOUNDS·DB CHECK 가 이 표와 같아야 한다(관문 「못 읽던 자격 줄 — 2단계」 Q 묶음).
   판정은 칸 **전체**로 한다(residenceSpan): 1~3년(12)을 고른 학생은 2년일 수도 있어 `2년 이상` 에 ✓ 도 ✕ 도 아니다 */
const RESIDENCE_SPANS = [
  { months: 0, label: '1년 미만' }, { months: 12, label: '1~3년' }, { months: 36, label: '3~5년' },
  { months: 60, label: '5~10년' }, { months: 120, label: '10년 이상' },
];
function residenceSpan(v) {
  if (v === null || v === undefined || v === '') return null;
  const n = Number(v);
  if (!Number.isFinite(n) || n < 0) return null;
  const next = RESIDENCE_SPANS.find((s) => s.months > n);
  return { lo: n, hi: next ? next.months : Infinity };
}

/* 학과가 5·6년제 꼴인가(의·치·한의·약·수의 · 건축학) — 최종학년·앞으로 올 학년 판정이 같이 쓴다 */
function programLength(p) {
  const major = String(p.major || '');
  return { longProgram: /의예|의학|치의|치과|한의|약학|수의|건축학(?!.*공학)/.test(major), fiveYear: /건축학(?!.*공학)/.test(major) };
}
/* 🔴 **최종·졸업학년 — 판정 한 곳** (parse-requirements parseFinalYear · 2026-11-13 병합 리뷰 · 6차 finalPair 와 1단계 M2 를 합쳤다).
   `final` = last(마지막 학년) · pair(마지막 두 학년) · penult(그 앞 학년). 프로필은 학제(2·3·4·5·6년제)를 모른다 —
   학교 목록(data.js UNIVERSITIES)에 2·3년제 전문대(서일대·두원공대·서울예대·동아방송예대·제주한라대·웅지세무대 …)가 있고
   (거창군장학회 원문도 `3년제 23학년 · 2년제 12학년` 을 적는다) 학과는 5·6년제(의·치·한의·약·수의 · 건축학)일 수 있다.
   확실한 것만 말한다:
     pair — 1·2학년은 2·3년제면 해당이라 모름(줄에 `4년제` 가 적혔으면 ✕) · 3·4학년은 학과를 알고 5·6년제 꼴이 아니면 ✓ · 5학년 이상 ✓
     last — 1학년 ✕(1년제는 없다) · 2·3학년은 2·3년제면 마지막이라 모름(`4년제` 면 ✕) · 4학년은 학과를 알고 5·6년제 꼴이 아니면 ✓ ·
            5학년은 건축학(5년제)만 ✓ · 6학년 ✓ · 그 밖은 모름
     penult — 학제마다 다른 학년이라 늘 모름
   🔴 숫자 학년(anyOf [4])으로 바꾸지 말 것 — 같은 뜻의 다른 낱말이 다른 판정을 받는다(전엔 `졸업학년` 만 2년제 2학년·건축학과 5학년이 ✕).
   학적 'status' 의 졸업예정 금지도 이 함수로 '마지막 학년일 수 있나'를 잰다(베끼지 말 것) */
function finalYearVerdict(final, p, fourUp) {
  const y = p.year == null ? null : Number(p.year);
  if (y == null || Number.isNaN(y)) return 'unknown';
  const { longProgram, fiveYear } = programLength(p);
  if (final === 'pair') return y <= 2 ? (fourUp ? 'fail' : 'unknown') : y >= 5 ? 'pass' : (p.major && !longProgram) ? 'pass' : 'unknown';
  if (final === 'last') return y <= 1 ? 'fail' : y <= 3 ? (fourUp ? 'fail' : 'unknown') : y === 4 ? ((p.major && !longProgram) ? 'pass' : 'unknown') : y === 5 ? (fiveYear ? 'pass' : 'unknown') : 'pass';
  return 'unknown';
}

function judgeCond(c, p, ctx) {
  const S = PR.GRADE_SCALE;
  switch (c.kind) {
    case 'open': return 'pass';          // `국민 누구나` — 다른 요구가 없는 줄만 이 조건이 된다(parse-requirements parseOpen)
    /* 학교 유형 제외(`사이버대·방통대·학점은행제·외국대학·대학원 … 제외` · parseSchoolType — 제외 줄에서만 온다): 이 앱의 학생은 국내 정규 대학 학부생이라
       걸리지 않는다('pass' = 통과 확인 → 충족 요건 하나). 학교 이름이 방송통신·사이버·디지털·원격 대학이면 걸린다(UNIVERSITIES 에 한국방송통신대학교가 있다) */
    case 'schoolType': {
      const cyberStudent = /방송\s?통신|사이버|디지털|원격/.test(String((p && p.school) || ''));
      if (!cyberStudent) return 'pass';
      return c.cyber ? 'fail' : 'unknown';   // 방통대 학생: 방송통신·원격대학을 말한 줄엔 걸린다(사이버·디지털만 적은 줄은 모름 — 방통대는 사이버대학이 아니다 · parseSchoolType) · `외국대학`·`대학원`·`시간제` 줄은 판단할 수 없다(리뷰 — 그 학생도 외국대학생·대학원생은 아니지만 줄이 묶여 있어 모름)
    }
    case 'degree': {
      const mine = degreeOf(p);
      if (c.want === 'both') return 'pass';
      /* 대상 목록 줄(`대학생, 일반인` · parse-requirements audienceWithStudents)은 대학생이 **여러 길 중 하나**다 — 대학원생은 `일반인` 으로 낼 수도 있어 ✕ 가 아니라 모름 ·
         나이 괄호(`청년층(20~30대)`)가 있고 나이가 밖이면 그 괄호가 대학생에게도 걸리는지 몰라 모름(2026-11-13 · 6차 리뷰 — 둘 다 틀린 ✕·✓ 였다) */
      if (c.audience) {
        if (mine !== 'undergrad') return 'unknown';
        if (c.ageBand && p.birthYear) {
          const age = new Date().getFullYear() - Number(p.birthYear);
          if (age <= c.ageBand[0] || age > c.ageBand[1]) return 'unknown';
        }
        return 'pass';
      }
      /* 공고의 다른 줄이 학부를 대상으로 말했으면, 이 줄만 보고 떨어뜨리지 않는다(noticeCtx) */
      if (c.want === 'grad' && ctx && ctx.anyUndergrad) return 'unknown';
      return c.want === mine ? 'pass' : 'fail';
    }
    case 'grade': {
      if (c.subset) return 'unknown';   // `ELP+ 과목 평점평균 3.5` — 일부 과목만의 평점은 전체 평점과 견줄 수 없다(parse-requirements SUBSET_GRADE · 2026-12-15)
      if (p.gpa == null) return 'unknown';
      /* 🔴 단위가 다르면 **떨어뜨리지 않는다**(설계 조건 ⑥). 백분위 70을 평점 70으로 읽으면
         거의 모든 학생이 0%가 된다. 넉넉히 넘을 때만 통과로 보고, 미달 판정은 안 낸다. */
      /* 🔴 4.3 만점 대안 문턱이 함께 적힌 줄(`4.5(4.3)만점에 3.5(3.0)` · `(4.3 만점 학교는 3.3 이상)` — parse-requirements altMin)은
         4.3 학교 학생이 환산해 넣은 평점일 수 있어, 4.5 문턱 아래라도 대안 문턱(4.5 로 바꾼 값) 이상이면 모름(2026-11-13 · 수렴 마무리 · 김해 의대 장학 틀린 미달) */
      if (c.scale === S.gpa45) return p.gpa >= c.min ? 'pass' : (c.altMin != null && p.gpa >= c.altMin ? 'unknown' : 'fail');
      if (c.scale === S.gpa43) return (p.gpa / 4.5 * 4.3) >= c.min ? 'pass' : 'fail';
      if (c.scale === S.percent) {
        /* 🔴 백분위는 **등급 띠**로 잰다 (2026-10-15 개발자 결정 "성적도 학적정보에서 알 수 있잖아"). 환산표가 학교마다 달라 두 표의 안전한 쪽만 쓴다 —
           ✓ 는 엄격한 쪽(80점 = B0 3.0 · 85 = B+ 3.5 · 90 = A0 4.0 · 70 = C0 2.0 — 국가장학금 'B학점 = 80점' 관례) · ✕ 는 너그러운 쪽(4.5 = 100 · 4.0 = 95 · 3.5 = 90 · 3.0 = 85 · 2.5 = 80 · 2.0 = 75 — 많은 대학 환산표).
           어느 학교 표로도 틀리지 않는 자리만 말하고 그 사이는 모름(3.2 학생: 80점 ✓ · 85점 모름 · 70점 ✓). 예전 규칙(선형 환산 +10)은 80점에 평점 4.05 가 있어야 ✓ 라 사실상 아무것도 못 말했다. */
        const strict = pctToGpa(c.min, PCT_STRICT), lenient = pctToGpa(c.min, PCT_LENIENT);
        if (strict != null && p.gpa >= strict) return 'pass';
        if (lenient != null && p.gpa < lenient) return 'fail';
        return 'unknown';
      }
      /* 🔴 **등급도 환산한다** (2026-08-30 개발자 지적: "성적 단위 27줄 정도는 환산할 수 있을텐데").
         4.5 만점의 표준 대응은 A+ 4.5 · A 4.0 · B+ 3.5 · B 3.0 · C+ 2.5 · C 2.0 이다.
         ⚠️ 그런데 **학교마다 기준이 다르다** — 이 데이터 안에 그 경고가 직접 적혀 있다:
            `특정대학 B학점이 2.7 기준인 대학은 신청서 접수 시 유의바람`.
         그래서 백분위와 **같은 규칙**을 쓴다: 넉넉히 넘으면 통과, 모자라면 **미달을 안 낸다**.
         표준값(높은 쪽)으로 재므로 통과 판정만으로도 안전하다. */
      if (c.scale === S.letter) {
        const need = LETTER_GPA[String(c.min || '').toUpperCase().replace(/학점/g, '')];
        if (need == null) return 'unknown';
        /* 반 등급(0.5) 아래면 어느 학교 기준(B = 2.7 인 4.3 만점 학교 포함)으로도 못 미친다 → ✕ (2026-10-15 개발자 결정) */
        return p.gpa >= need ? 'pass' : (p.gpa < need - 0.5 ? 'fail' : 'unknown');
      }
      return 'unknown';
    }
    case 'bracket': {
      if (p.bracket == null) return 'unknown';
      /* 중위소득 사이 값(`80% 이하`)은 걸친 구간이 있다 — max 아래는 ✓ · failFrom 부터 ✕ · 그 사이는 모름 (parse-requirements parseIncomeBand · 2026-10-15) */
      const vb = p.bracket <= c.max ? 'pass' : (c.failFrom != null && p.bracket < c.failFrom) ? 'unknown' : 'fail';
      /* 제외 줄(`1~3구간은 제외`)에서는 뜻이 뒤집힌다 — year·flags 와 같은 규약 (2026-10-12 · 조각 1 리뷰) */
      return c.exclude ? (vb === 'pass' ? 'fail' : 'pass') : vb;
    }
    case 'credits':
      if (p.credits == null) return 'unknown';
      /* 갈래가 여럿인 줄(`15학점(졸업이수학점 120인 학부는 14학점 / 최종직전학기는 9학점) 이상`)은 어느 갈래인지 몰라도
         **전부를 넘으면 ✓ · 전부에 못 미치면 ✕** · 그 사이는 모름 (2026-11-11 · 1단계 M2) */
      if (Array.isArray(c.alts) && c.alts.length) { const hi = Math.max(...c.alts), lo = Math.min(...c.alts); return p.credits >= hi ? 'pass' : p.credits < lo ? 'fail' : 'unknown'; }
      if (c.min != null) return p.credits >= c.min ? 'pass' : 'fail';
      return 'unknown';
    case 'scholarship': {
      /* 이중수혜 줄(`타 재단 장학금을 수혜하지 않은 학생`) — evaluate 의 exclusivity 와 **같은 함수**(holdsExternalScholarship)로 판정 (2026-11-11 · 1단계 M2).
         안 물었으면(null) 모름 · 자격 줄이든 제외 줄이든 외부 재단을 받고 있으면 ✕ */
      const held = holdsExternalScholarship(p);
      return held == null ? 'unknown' : held ? 'fail' : 'pass';
    }
    case 'year': {
      const y = p.year == null ? null : Number(p.year);
      if (y == null || Number.isNaN(y)) return 'unknown';
      if (c.unsure) return 'unknown';   // 빼는 말이 걸렸는지 모르는 학년(`4학년, 휴학생 제외`·`4학년 지원 제한` · parse-requirements parseYear unsure · 수렴 1회차)
      /* 🔴 **앞으로 올 학년도의 학년** (`ahead` · parse-requirements parseYear) — 그때 학생은 지금 학년부터
         지금+ahead 사이다(휴학하면 안 오른다). 확실한 것만 말한다: 지금 이미 넘으면 통과, 그때까지 못 닿으면 미달,
         그 사이는 모름. 줄은 확신이 낮아 미달도 화면에선 '모름'이 된다. */
      const ahead = c.ahead > 0 ? c.ahead : 0;
      let v = 'unknown';
      /* 최종·졸업학년(`final`)은 finalYearVerdict 한 곳이 판정한다 — 학제를 모르는 이유와 갈래는 그 함수 머리말 */
      const { longProgram, fiveYear } = programLength(p);
      if (c.final) {
        v = finalYearVerdict(c.final, p, c.fourUp);
        if (c.exclude) return v === 'pass' ? 'fail' : v === 'fail' ? 'pass' : v;
        return v;
      }
      /* `3~4학년` 은 min·max 가 함께 온다(2026-10-12 · 조각 1) — 둘 다 맞아야 통과, 하나라도 벗어나면 미달, 그 밖은 모름 */
      const vMin = c.min == null ? null : (y >= c.min ? 'pass' : (y + ahead >= c.min ? 'unknown' : 'fail'));
      const vMax = c.max == null ? null : (y + ahead <= c.max ? 'pass' : (y <= c.max ? 'unknown' : 'fail'));
      if (vMin != null || vMax != null) {
        const both = [vMin, vMax].filter(Boolean);
        v = both.includes('fail') ? 'fail' : both.every((x) => x === 'pass') ? 'pass' : 'unknown';
      }
      else if (c.anyOf) v = ahead ? 'unknown' : (c.anyOf.includes(y) ? 'pass' : 'fail');   // `1학년 또는 2학년`·`3, 4학년` — 그중 하나(2026-10-15)
      else if (c.eq != null) {
        /* 🔴 **앞으로 올 학년(ahead)의 ✓ 는 학년이 오를 때만** (2026-11-13 병합 리뷰 · `4학년 1학기 진학 예정자`) — 지금 그 바로 아래 학년이어도
           ① 휴학·복학예정·초과학기·졸업유예는 다음 학기에 학년이 안 오를 수 있다(학적이 재학 꼴일 때만 ✓)
           ② 그 학년이 그 학교에 있는지 프로필은 모른다(위 final 갈래와 같은 근거 — 2년제엔 3학년이, 3년제엔 4학년이 없다):
              2학년까지는 어느 학제에나 있다 · 3·4학년은 줄에 `4년제` 가 적혔거나(fourUp) 학과가 5·6년제 꼴일 때 · 5학년은 5·6년제 · 6학년은 6년제 학과만
           그 밖은 모름(✕ 는 안 낸다) */
        const rises = ['재학', '신입학', '편입학', '재입학'].includes(p.status);
        const exists = c.eq <= 2 || (c.eq <= 4 ? (c.fourUp || longProgram) : c.eq === 5 ? longProgram : (longProgram && !fiveYear));
        v = ahead ? (y + ahead === c.eq && rises && exists ? 'pass' : 'unknown') : (y === c.eq ? 'pass' : 'fail');
      }   // `기준 1학년`은 그 학년(2026-10-15 개발자 결정) · 확신이 낮은 줄(다른 학년 함께·예외 괄호)은 lineVerdict 가 ✕ 를 안 낸다
      /* 🔴 **제외 줄에서는 뜻이 뒤집힌다** (2026-10-11 · 조각 B 리뷰 — 원래부터 있던 결함). `4학년 이상 재학생`
         이 제외 줄이면 **4학년이** 걸린다. 안 뒤집으면 1~3학년이 미달이고 정작 4학년이 통과했다.
         flags·nationality·school 과 같은 규약(제외 줄에서 fail = 그 학생이 걸린 것) · 모름은 그대로. */
      if (c.exclude) return v === 'pass' ? 'fail' : v === 'fail' ? 'pass' : v;
      return v;
    }
    case 'semester': {
      /* n학년은 2n-1 또는 2n 학기다 — 두 값이 **다 맞을 때만** ✓, 다 어긋날 때만 ✕, 갈리면 모름 (parse-requirements parseSemester · 2026-10-15) */
      const y = p.year == null ? null : Number(p.year);
      if (y == null || Number.isNaN(y) || y < 1 || c.ahead) return 'unknown';   // ahead — 앞으로 올 학년도의 학기(`2027년 2학기 기준 …`)는 지금 학기로 못 잰다
      /* 남은 학기·마지막 학기 — 4년제에서 지금 학기 뒤 남은 학기는 {8−2y, 9−2y}: 3학년 이하면 2학기 이상 남았고 마지막 학기가 아니다 · 4학년은 모름 (2026-10-15) */
      if (c.leftMin != null) { const v = (8 - y * 2 >= c.leftMin) ? 'pass' : 'unknown'; return c.exclude ? (v === 'pass' ? 'fail' : v) : v; }
      if (c.last) { const v = y <= 3 ? 'fail' : 'unknown'; return c.exclude ? (v === 'fail' ? 'pass' : v) : v; }
      /* 등록 기준(`8학기 이하`)은 지금 다니는 학기(2n-1·2n) · 마친 기준(`6학기 이하 이수`·`4학기 이상 수료`)은 한 학기 앞(2n-2·2n-1) — 리뷰 2026-10-15 */
      /* after — `n학년 2학기 이수 후 … 휴학 중` 처럼 그 학년을 다 마치고 쉬는 학생도 있다: 마친 학기는 2n-2 ~ 2n (2026-11-02 · 3차 · 인재림 · 경계 학년이 틀린 ✕ 대신 '모름') */
      const [lo, hi] = c.done ? [y * 2 - 2, c.after ? y * 2 : y * 2 - 1] : [y * 2 - 1, y * 2];
      const okAt = (s) => (c.anyOf ? c.anyOf.includes(s) : ((c.max == null || s <= c.max) && (c.min == null || s >= c.min)));   // anyOf — `2학년 1학기, 2학년 2학기, 3학년 1학기`
      const a = okAt(lo), b = okAt(hi);
      const v = a && b ? 'pass' : !a && !b ? 'fail' : 'unknown';
      return c.exclude ? (v === 'pass' ? 'fail' : v === 'fail' ? 'pass' : v) : v;
    }
    case 'cert': {
      /* 어학 성적 — 온보딩 체크(`cert`)가 없다고 적혀 있으면 ✕(구조화 needCert 와 같은 규칙) · 있으면 점수를 몰라 모름 (2026-10-15) */
      if (p.cert === false && !c.exclude) return 'fail';
      return 'unknown';
    }
    case 'status': {
      if (!p.status) return 'unknown';
      /* 금지 목록에 있으면 미달. 허용 목록이 같이 있으면(`재학생(휴학생 제외)`) 그쪽도 본다 */
      if (c.not && c.not.includes(p.status)) return 'fail';
      /* 🔴 **졸업예정자를 빼는 줄은 마지막 학년일 수 있는 학생에게 모름** (2026-11-13 · 병합 리뷰 C) — 학적 칩에 '졸업예정'이 없어
         `대학 졸업(예정)자`(제외 줄)·`재학생 (졸업(예정)자 제외)` 를 11월의 4학년 재학생이 '통과'로 세어 ✓ 가 붙었다(틀린 안심 · 그가 바로 졸업예정자일 수 있다).
         마지막 학년인지는 최종학년 판정 한 곳(finalYearVerdict 'last' — 학제를 몰라 전문대 2·3학년도 모름)이 정한다 · 1학년(✕)·이미 졸업·자퇴·대학원생은 졸업예정자가 아니다 */
      if (c.not && c.not.includes('졸업예정') && !['졸업', '자퇴', '대학원'].includes(p.status)
          && finalYearVerdict('last', p, false) !== 'fail') return 'unknown';
      if (!c.anyOf) return c.not ? 'pass' : 'unknown';
      if (c.anyOf.includes(p.status)) return 'pass';
      /* 🔴 학적상태는 **평평한 이름표가 아니라 포함 관계**다 (2026-08-24 개발자 지적):
         *"재학 = 신입생 첫 학기 똑같잖아. 신입생도 재학생인데."*
         `국내 대학교 재학생`이 신입생에게 아무 표시도 안 뜨고 있었다.
           · 신입학·초과학기·졸업유예 → 다 재학생이다
           · 단 `정규학기 재학생`(실측 14줄)은 초과학기·졸업유예를 뺀 말이라 제외한다
           · 복학예정은 공고가 `재학생 및 복학예정자`로 **직접 적을 때만** 인정한다
             (그냥 `재학생`이면 지금은 휴학 중이라 단정할 수 없다 — 모르면 판정하지 않는다)
         `휴학`은 재학생이 아니므로 미달이다 — 이게 헛걸음을 막는 자리다. */
      if (c.anyOf.includes('재학')) {
        /* 편입·재입학 첫 학기도 재학생이다(2026-11-02 · 온보딩 칩) — 정규학기 재학생에도 든다 */
        const asEnrolled = c.regularOnly ? ['신입학', '편입학', '재입학'] : ['신입학', '편입학', '재입학', '초과학기', '졸업유예'];
        if (asEnrolled.includes(p.status)) return 'pass';
        if (['휴학', '수료', '졸업', '자퇴'].includes(p.status)) return 'fail';
      }
      return 'unknown';   // 그 밖에는 단정하지 않는다
    }
    case 'flags': {
      /* 교환학생은 flags 배열이 아니라 따로 받는다(온보딩 체크박스) — 같은 자리에서 본다 */
      const f = (p.flags || []).concat(p.exchange ? ['exchange'] : []);
      if (!f.length) return 'unknown';                    // 안 고른 것과 해당 없는 것은 다르다
      const has = c.anyOf.some((k) => f.includes(k));
      /* 🔴 **제외 줄에서는 뜻이 뒤집힌다** (2026-08-30 전수 대조에서 발견 — 원래부터 있던 버그).
         `장애학생은 지원 제외` 에 장애 학생이 'pass' 로 나와 **제외 조항이 한 번도 안 걸렸다.**
         이 파일의 규약은 '제외 줄에서 judgeCond 가 fail 이면 그 학생이 걸린 것'이다
         (국적이 이미 그렇게 돼 있다). 같은 규약을 따른다. */
      if (c.exclude) return has ? 'fail' : 'pass';
      return has ? 'pass' : 'unknown';
    }
    /* 🔴 처지(trait) — 프로필에 칸이 없던 개인 사정 (2026-09-18 · 노션 AI-1).
       `flags` 와 **같은 규약**이다: 제외 줄에서는 뜻이 뒤집히고, 모르면 unknown.
       다른 점은 저장 자리 하나 — `p.traits` 는 종류마다 true/false 를 담는다
       (아예 없으면 '아직 안 물음'이라 unknown 이고, 학생이 '아니요'를 고르면 false 다). */
    case 'trait': {
      const tr = (p && p.traits) || {};
      const known = c.anyOf.filter((k) => typeof tr[k] === 'boolean');
      if (!known.length) return 'unknown';                  // 하나도 안 물어봤다
      const has = known.some((k) => tr[k] === true);
      if (c.exclude) return has ? 'fail' : 'pass';
      if (has) return 'pass';
      /* 🔴 **전부 '아니요'라고 답했을 때만** 미달이다 — 일부만 물어본 상태에서
         미달을 내면 안 물어본 갈래 때문에 틀린 ✕ 가 된다(틀린 미달은 못 받는 것보다 나쁘다). */
      return known.length === c.anyOf.length ? 'fail' : 'unknown';
    }
    case 'nationality':
      if (!p.nationality) return 'unknown';
      /* 🔴 제외 줄에서는 **같을 때만** 미달이다 — `외국인 유학생 선발 불가`는
         한국 학생에게 아무 문제가 없다. 예전엔 '다르면 미달'로 읽어 내국인이 0%가 됐다
         (2026-08-24 0% 전수 확인에서 오탐 3건). */
      if (c.exclude) return p.nationality === c.eq ? 'fail' : 'pass';
      return p.nationality === c.eq ? 'pass' : 'fail';
    case 'age': {
      if (!p.birthYear) return 'unknown';
      const age = new Date().getFullYear() - Number(p.birthYear);
      /* 🔴 `age` 는 올해 − 태어난 해 = Y. 진짜 만 나이는 Y 또는 Y−1 이다(생일 전이면 한 살 적다 · 2026-10-01 코드 리뷰로 바로잡음).
         · 확실히 미달: Y < min(둘 다 모자람) · Y > max+1(둘 다 넘음)
         · 모름: Y == min(만 나이가 min−1 일 수 있다 — ✓ 를 주면 틀린 안심) · Y == max+1(만 나이가 max 일 수 있다 — ✕ 는 틀린 미달)
         예전엔 위 끝만 보며 Y > max 를 미달로 쳐서, 생일이 안 지난 학생을 틀린 미달로 떨어뜨렸다. */
      if (c.min != null && age < c.min) return 'fail';
      if (c.min != null && age === c.min) return 'unknown';
      if (age > c.max + 1) return 'fail';
      if (age === c.max + 1) return 'unknown';
      return 'pass';
    }
    /* 🔴 학교 이름이 걸린 요건 — 우리가 아는 것으로 판정한다 (2026-08-30).
       `충남대학교 재학 중인 학부생` 에 한국외대 학생이 ✓ 로 떠 있었다.
       ⚠️ `한양대` vs `한양대학교`, `경북대` vs `경북대학교` 처럼 표기가 갈리므로
          끝의 `학교`를 떼고 견준다. `서울대` 와 `서울시립대` 는 서로 안 걸린다(확인함). */
    case 'school': {
      if (!p.school) return 'unknown';
      const norm = (x) => String(x).replace(/\s/g, '').replace(/학교$/, '');
      const mine = norm(p.school);
      const hit = c.anyOf.some((n) => {
        const a = norm(n);
        return a === mine || mine.startsWith(a) || a.startsWith(mine);
      });
      /* 🔴 **한 학교만 받는 공고의 「○○대학」은 그 학교 안의 단과대학이다** (2026-10-11 · 카드 분석 조각 B).
         한국외대 「2026-2학기 영어대학 재학생」·인하대 「미래융합대학 소속 학생은 …」 의 단과대학 이름을
         학교 이름으로 견줘, 그 학교 학생 **전원**에게 「지원 자격 미달」이 떴다(what-shows 로 확인).
         단과대학 이름은 끝없이 많아 낱말 목록(SCHOOL_COLLEGE)으로는 못 막는다 — 그래서 공고 맥락으로 본다:
         한 학교 한정 공고에서 `대학교` 로 끝나지 않는 이름이 내 학교와 안 맞으면 **소속을 모르는 것**이다.
         ⚠️ '모름'이지 '충족'이 아니다 — 학생이 그 단과대학인지 우리는 모른다(✓ 를 주면 틀린 안심).
         ⚠️ 제외 줄도 같다 — `영어대학 학생은 제외` 에 그 학교 학생을 '통과'로 두면 틀린 안심이다. */
      if (!hit && ctx && ctx.oneSchool && c.anyOf.some((n) => !/대학교$/.test(String(n).replace(/\s/g, '')))) return 'unknown';
      /* 🔴 **전국 공고라도 「대학」으로 끝나는(「교」 없는) 이름은 단과대학일 수 있다** (2026-12-22 · KC미래장학재단 · 서강대 게시).
         「2027-1학기 기준 2~3학년 자연과학대학/공과대학/소프트융합대학 재학생」 — 앞의 둘은 낱말 목록(SCHOOL_COLLEGE)이 단과대로 걸렀지만
         「소프트융합대학」은 목록에 없어 학교 이름으로 남았다(parse-requirements parseSchool). 같은 사업이 중앙대에도 올라와 공고가 전국으로
         승격돼 위 한 학교 규칙도 안 걸렸고, 서강대·중앙대 학생 **누구나** 「지원 자격 미달」이었다(what-shows 로 확인 · 틀린 미달).
         이 파일과 parse-requirements 는 서비스워커도 싣는다 — 학교 이름표(data.js)를 볼 수 없어 「○○대학」이 학교인지 단과대인지 글자로는 모른다
         (`한국방송통신대학`·`경찰대학` 처럼 「교」 없는 진짜 학교도 있다). 그래서 내 학교와 안 맞으면 **모름**이다 — ✕ 도 ✓ 도 아니다.
         ⚠️ 「대학교」와 줄임말 「○○대」(`서울대`·`충남대`)는 학교 이름이라 그대로 ✕ 다 · 맞으면 ✓ 도 그대로다(`서강대학 재학생` 에 서강대 학생).
         ⚠️ 제외 줄도 같다 — `○○대학 학생은 제외` 를 이름이 다르다고 '통과'로 두면 그 단과대 학생에게 틀린 안심이다.
         ⚠️ 파서가 학교 이름으로 **아는** 조건(`known` — 특수대학 제외 줄의 「경찰대학」)은 의심하지 않는다 — 다른 학교 학생은 그대로 통과다. */
      if (!hit && !c.known && c.anyOf.some((n) => /대학$/.test(String(n).replace(/\s/g, '')))) return 'unknown';
      /* 🔴 제외 줄에서는 뜻이 뒤집힌다 — `서울대학교 학생은 제외` 는 **서울대 학생이** 걸린다.
         안 뒤집었더니 정반대가 됐다: 서울대 학생은 멀쩡히 통과하고 **남이 미달**이 됐다
         (2026-08-30 개발자 지적 "그 학교 학생이 쓰면 x 도 뜨는 거지?" — 안 떴다). */
      if (c.exclude) return hit ? 'fail' : 'pass';
      return hit ? 'pass' : 'fail';
    }
    /* 🔴 학과·전공·계열 (2026-08-30 개발자 지적: "왜 내 과에 천문 이런 게 없는데도
       체크표시가 되어 있는지 모르겠네"). 프로필에 학과명·계열이 **둘 다 있는데**
       조건 종류가 없어 이 축이 통째로 안 읽혔고, 안 읽힌 절은 보이지 않으므로
       같은 줄의 소득구간 하나가 맞으면 줄 전체에 ✓ 가 붙었다(실측 9줄).
       ⚠️ **어긋남을 함부로 미달이라 부르지 않는다** — 계열 분류가 재단과 우리가 다르고
          `관련학과` 는 테두리가 흐리다. 그런 줄은 어긋나면 'unknown' 이다. */
    case 'major': {
      const norm = (x) => String(x).replace(/\s/g, '').replace(/(학과|학부|전공|과)$/, '');
      const mine = p.major ? norm(p.major) : '';
      /* 🔴 **부분 일치로 잇지 않는다** — `국제학부` 요건에 국제통상학과 학생이 ✓ 를 받았다.
         꼬리말을 떼고 나면 `경영`=`경영학과`·`에너지융합공`=`에너지융합공학과` 처럼
         제 짝은 그대로 같아진다(전수 대조: 부분 일치로 더 잡히는 것은 그 오탐 하나뿐이었다). */
      const like = (a, b) => !!a && a === b;
      /* ① 재단이 적어 준 포함 단어 — `학과명 포함 단어: 물리, 천문` */
      if (c.words) {
        if (!p.major) return 'unknown';
        const hit = c.words.some((w) => String(p.major).includes(w));
        return c.exclude ? (hit ? 'fail' : 'pass') : (hit ? 'pass' : 'fail');
      }
      /* ② 계열이 맞으면 그것으로 통과다 — **이름 대조보다 먼저 본다.**
         `공학계열 컴퓨터학과` 같은 줄에서 기계공학과 학생이 이름만 어긋났다고 미달이 된다. */
      const trackHit = c.tracks && p.track && c.tracks.includes(p.track);
      if (trackHit) return c.exclude ? 'fail' : 'pass';
      /* ③ 학과·학부 이름 */
      if (c.names && mine) {
        /* 분야 이름(`원자력 관련 학과` → `원자력`)은 학과명에 **들어 있으면** 맞다 — 원자력공학과·
           원자력·양자공학과. 학과 이름끼리는 위 주석대로 부분 일치로 잇지 않는다. (2026-09-23) */
        const hit = c.names.some((n) => (c.field ? mine.includes(norm(n)) : like(mine, norm(n))));
        if (hit) return c.exclude ? 'fail' : 'pass';
        if (c.fuzzy) return 'unknown';
        return c.exclude ? 'pass' : 'fail';
      }
      /* ④ 계열이 어긋난 것 — 문과↔이과처럼 **먼 묶음**이면 ✕ (2026-10-15 개발자 결정 "계열은 알 수 있잖아" · 단과대는 학교마다 이름이 달라 보류).
         같은 묶음(상경↔사회과학 · 자연↔의약)은 분류가 서로 안 맞을 수 있어 모름 · 사범은 문·이과 과목이 섞여 ✕ 를 안 낸다 · 말이 흐린 줄(관련·우대)도 모름 */
      if (c.tracks && p.track && !c.soft && p.track !== 'education') {
        const far = c.tracks.every((t) => t !== 'education' && TRACK_GROUP[t] && TRACK_GROUP[t] !== TRACK_GROUP[p.track]);
        if (far) return c.exclude ? 'pass' : 'fail';
      }
      return 'unknown';
    }
    case 'residence': {
      /* 🔴 지역 요건은 **대부분 시·군 단위**다 (2026-08-30 개발자 지시).
         시·도만 보던 시절에는 `안양시에 주소를 두고` 를 아예 판정하지 못해
         한국장학재단 등록 116곳 중 83곳(72%)이 통째로 '자격 미확인'이었다.
         🔴 `관내`는 **그 재단의 관할**을 뜻한다 — 줄만 봐서는 어느 시·군인지 알 수 없어
            공고를 낸 곳(주관 기관 이름)에서 뽑아 ctx.homeCity 로 받는다.
         ⚠️ 시·군을 못 맞춰도 **'fail' 이 아니라 'unknown'** 이다 — 거주 요건은 예외가 많고
            (`관외 거주 인정`), 틀린 미달은 못 받는 것보다 나쁘다. 시·도도 같은 규칙이다. */
      /* 🔴 **지역 이름이 늘 거주지인 것은 아니다 — 판정하지 않는 갈래가 둘 있다**
         (2026-09-13 · 노션 백로그 G-6. 가르는 곳은 parse-requirements 의 parseResidence).
           about:'school' = `울산시 소재 대학에 재학 중인 학생` → 앱은 **학교 소재지를 모른다**
           about:'origin' = `울산시 소재 고등학교 졸업자`       → 앱은 **출신 고교를 안 묻는다**
         거주지로 읽으면 **서울 학생이 포항공대에 다니는 경우**가 틀린 미달이 된다 —
         틀린 미달은 못 받는 것보다 나쁘다.
         ⚠️ 이 줄을 지우면 아래 시·군 규칙이 이어받아 **'fail' 을 낸다.** 지금은 conf 가 LOW 라
            줄 단위에서는 '모른다'로 누그러지지만, 그건 이 갈래를 위해 만든 장치가 아니다 —
            누가 conf 를 올리는 순간 조용히 틀린 미달이 된다. 뜻을 여기에 적어 둔다.
         ⚠️ 그리고 **울산 사는 학생에게 ✓ 를 주지도 않는다** — 그 학생의 학교가 울산에 있는지
            우리는 여전히 모른다. 사는 곳이 맞는 것과 학교가 거기 있는 것은 다른 이야기다. */
      /* 정식 이름과 짧은 이름을 맞춰 비교한다(시·도) — 아래 거주지 규칙과 출신 지역 규칙이 같이 쓴다 */
      const prov = PR.shortRegion;   // 규칙은 parse-requirements 한 곳(로봇도 같은 것을 쓴다)
      /* 🔴 출신 고교 소재지 (2026-10-24 · 온보딩 「적합도 높이기」가 시·도·시·군을 묻는다 — 공고 9곳이 이 줄을 갖는다):
         학생이 적은 출신 지역과 맞으면 ✓ · 다르거나 안 적었으면 '모름'. **✕ 를 내지 않는다** — 출신 줄은
         `관내 초·중·고 중 2개 이상 졸업` 같은 예외가 많고 conf 도 LOW 다. 틀린 미달은 못 받는 것보다 나쁘다. */
      /* 🔴 학교 소재지 (2026-10-31 · 「울산시 소재 대학에 재학 중인 학생」 — 등록 6 · 재단 2 · 활동 8곳): 학교 파일의 시·도를 앱이 프로필
         `schoolRegion` 에 적어 둔 것과 맞으면 ✓ · 다르거나 모르면 '모름'. **✕ 를 내지 않는다** — 소재 줄도 예외(생활권·인근)가 잦고 conf 가 LOW 다.
         ⚠️ 학생의 거주지로 판정하지 않는다(서울 학생이 포항공대에 다닌다 — 위 주석). 학교 소재지가 프로필에 없으면 예전처럼 '모름'. */
      if (c.about === 'school') {
        if (c.exclude) return 'unknown';
        const names = (c.cities || []).concat(c.anyOf || []);
        const mine = p.schoolRegion ? [p.schoolRegion] : [];
        if (!names.length || !mine.length) return 'unknown';
        /* 🔴 `경기북부 소재 대학`·`경남 서부 소재 대학` — 시·도의 **일부**는 시·도 하나로 ✓ 를 주지 않는다(리뷰 · 거주지 갈래의 북부/남부 규칙과 같다).
           소재지는 학교 파일의 짧은 시·도(`경기`)라 글자 포함(includes)으로 넓히지도 않는다 — `경기북부`.includes(`경기`) 가 틀린 ✓ 를 만든다 */
        if (names.some((r) => /(북부|남부|동부|서부|중부)/.test(r))) return 'unknown';
        return names.some((r) => mine.some((x) => prov(x) === prov(r))) ? 'pass' : 'unknown';
      }
      if (c.about === 'origin') {
        if (c.exclude) return 'unknown';
        const names = (c.cities || []).concat(c.anyOf || []);
        const mine = [p.originRegion, p.originCity].filter(Boolean);
        if (!names.length || !mine.length) return 'unknown';
        if (names.some((r) => /(북부|남부|동부|서부|중부)/.test(r))) return 'unknown';   // 시·도의 일부는 ✓ 를 못 준다(소재지와 같은 규칙)
        /* 비교는 아래 거주지 줄과 같은 너비 — 공고 안에서 글로 적은 `울산시`·`경기도 용인시` 도 맞춘다 */
        return names.some((r) => mine.some((x) => x === r || prov(x) === prov(r) || x.includes(r) || r.includes(x))) ? 'pass' : 'unknown';
      }
      if (c.about && c.about !== 'home') return 'unknown';
      /* 🔴 **제외 줄의 지역 이름은 판정하지 않는다** (2026-09-13 코드 리뷰가 잡은 것을 실측해 고침).
         `(재)영동군민장학회 장학생으로 선발되어 재학 중 2회 이상 장학금을 받은 자` 는
         **이미 두 번 받은 사람을 빼는 줄**인데, 아래 시·군 규칙이 이걸 '영동군에 살아야 한다'로
         읽어 서울 학생이 **미달**이 됐다(실측 — 한 번도 받은 적 없는 학생이다).
         제외 줄에 나오는 지역 이름은 대개 **주관 기관 이름**이지 학생의 거주 요건이 아니다.
         ⚠️ 뒤집어서 '안 살면 통과'로 만들지도 않는다 — 그러면 이번엔 영동군 학생이 미달이 된다.
            줄은 '지원 제외 대상' 칸에 **원문 그대로** 보이므로(원칙 8-1) 학생이 직접 읽는다.
            판정하지 않는 쪽이 안전한 실패다. */
      if (c.exclude) return 'unknown';
      /* 🔴 맞아도 ✓ 를 못 주는 거주 줄 셋 (2026-11-02 · 3차 · 틀린 ✓ 31곳 — 표식은 parseResidence 가 단다):
           minMonths `1년 이상 계속 기장군에 주소를 둔` — 프로필에 거주 **기간** 칸이 없다
           subArea   `산청군 시천면`·`석탄산업전환지역` — 시·군 **안쪽**인지 모른다
         → 맞으면 '모름'. 다르면 지금처럼 판정한다(기간을 채워도 다른 시·군 학생은 못 받는다).
         parentOnly `보호자가 …`·`(보호자) …`·`구민의 자녀` — 학생 본인의 시·군으로 ✓ 를 주지 않고 **부모 칸으로만** 본다 · 부모 칸이 비면 ✕ 가 아니라 '모름' */
      /* parentAlt `부모 또는 본인이 …` — 부모 주소 칸이 비었으면 학생 본인이 다른 곳에 살아도 ✕ 가 아니라 '모름'(부모가 그곳에 살 수 있다 · 2026-11-09 개발자 결정) */
      const parentUnknown = c.parentAlt && !p.parentRegion && !p.parentRegionCity;
      /* 🔴 거주 **기간** (2026-11-13 · 선조치 후 보고 — 온보딩 「지금 주소에 산 지」 · 프로필 residenceMonths = 고른 칸의 하한 개월).
         본인 시·군(시·도)이 맞은 줄에서만 본다(own) — 부모 시·군으로 맞았으면 학생의 기간은 아무 말도 안 한다.
           고른 칸 전체가 기간 이상(하한 ≥ minMonths)   → ✓   (monthsBy 'self'·'either' — 본인 기간으로 되는 줄)
           그 밖(모자라거나 칸에 걸치면)                 → 모름 — **✕ 는 내지 않는다**
         🔴 ✕ 를 내지 않는 까닭 (2026-11-13 리뷰가 실데이터로 재현 · 틀린 미달 넷):
           ① 질문은 「지금 **주소**에 산 지」이고 요건은 「그 시·군(시·도)에 산 지」다 — 같은 통영시 안에서 4년 전에 이사한 학생은
              통영에 20년을 살았어도 「3~5년」을 고른다. 주소 기간 ≤ 지역 기간이라 ✓ 는 맞는 추론이지만 ✕ 는 아니다.
           ② 칩 이름표 「1~3년」은 3년을 포함한다 — 상한으로 ✕ 를 내면 딱 3년 산 학생이 미달이다.
           ③ 〔○○ 소재 대학〕 꼬리표 줄은 다른 갈래 학생에게 걸리지 않는다 · ④ 한 줄에 기간이 여럿(`6개월 이상(관내)/1년 이상(관외)`)이면 minMonths 는 큰 값이다 ·
           ⑤ `(단, 군복무 기간은 거주기간으로 인정)` 처럼 기간을 채우는 다른 길이 있다.
         ✕ 를 다시 켜려면 질문을 「지금 사는 시·군·구에 계속 산 지」로 바꾸고(저장된 값의 뜻이 바뀐다 — 개발자 결정) 위 ②~⑤ 를 막은 뒤에 시·군 줄만 —
         관문 「못 읽던 자격 줄 — 2단계」 Q① 이 ✕ 가 다시 나오면 실패한다.
         칸이 비었으면 예전처럼 모름 · 읍면동(subArea)은 기간과 상관없이 모름 */
      const monthsVerdict = (own) => {
        if (!own || c.subArea) return 'unknown';
        const span = residenceSpan(p.residenceMonths);
        if (!span) return 'unknown';
        if (span.lo >= c.minMonths && (c.monthsBy === 'self' || c.monthsBy === 'either')) return 'pass';
        return 'unknown';
      };
      const soft = (v, own) => (v === 'pass' && c.minMonths) ? monthsVerdict(own)
        : (v === 'pass' && c.subArea) ? 'unknown' : (v === 'fail' && parentUnknown) ? 'unknown' : v;
      const cities = (c.cities || []).concat(c.inArea && ctx && ctx.homeCity ? [ctx.homeCity] : []);
      const myCities = (c.parentOnly ? [p.parentRegionCity] : [p.regionCity, p.parentRegionCity]).filter(Boolean);
      if (cities.length) {
        if (!myCities.length) {
          /* 🔴 시·군을 안 고른 학생도 **시·도가 다르면** 미달이다 (2026-10-03 개발자 지시 "완벽하게") — 서울 학생에게 `구리시 거주` 는
             구리시가 경기라 받을 수 없다. 표는 parse-requirements 의 REGION_CITIES 하나(provincesOfCity).
             ⚠️ 같은 이름이 여러 시·도에 있으면(`강서구` 서울·부산) 그중 하나라도 학생 시·도면 '모름' — 어느 쪽인지 모른다.
             ⚠️ 표에 없는 이름(`경기북부`)은 시·도를 몰라 '모름' 이다. 학생 시·도와 같으면 시·군을 몰라 '모름' 이다. */
          const mineProv = (c.parentOnly ? [p.parentRegion] : [p.region, p.parentRegion]).filter(Boolean);
          const provs = cities.map((x) => PR.provincesOfCity(x));
          if (!mineProv.length || provs.some((ps) => !ps.length)) return 'unknown';
          return provs.some((ps) => ps.some((r) => mineProv.includes(r))) ? 'unknown' : soft('fail');
        }
        /* 🔴 **같은 이름의 구·군**(`강서구` 서울·부산 · `중구`·`동구`·`서구`·`남구`·`북구` · `고성군` 강원·경남)은 이름만으로 맞았다고 하지 않는다
           (2026-11-13 · 병합 리뷰 qui) — 강서구장학회(서울)의 `강서구에 1년 이상 계속 거주` 가 **부산 강서구** 학생에게 거주 기간 ✓ 로 ✓ · 95% 였다(틀린 안심).
           시·도는 ① 줄이 적은 시·도(`서울특별시 강서구`) → 다르면 다른 곳이라 아래 시·군 미달 규칙으로 간다(줄이 시·도를 말했다) ·
           ② 줄이 안 적었으면 공고를 낸 곳의 이름(`재단법인 강서구장학회(서울)` · noticeCtx homeProvs) → 맞으면 맞음 · 다르거나 못 가르면 기간이 길어도 '모름'
           (기관 이름에서 짐작한 시·도로 ✕ 를 내지 않는다) */
        const placeOf = (city, region) => {   // 'hit' 맞음 · 'miss' 다른 곳 · 'unsure' 못 가름
          if (!city || !cities.includes(city)) return 'miss';
          const ps = PR.provincesOfCity(city);
          if (ps.length <= 1) return 'hit';
          const mine = region ? prov(region) : '';
          /* 🔴 (수렴 2회차 · 2026-11-13) 구 이름에 **붙은** 시·도(parse-requirements cityProvs — `부산 강서구`·`강서구(부산)`)만 그 구의 시·도다.
             줄의 다른 시·도(`… 중 부산·경남 지역 출신 제외`·`(대구·부산 지역 대학 포함)`)는 다른 역할일 수 있어 'miss' 를 내지 않는다(전엔 서울 강서구 학생 ✕ · 틀린 미달) */
          const named = (c.cityProvs || []).map(prov).filter((x) => ps.includes(x));
          /* 🔴 (수렴 마무리 · 2026-11-13) 학생의 시·도가 줄의 시·도 목록에 따로 있으면(`부산광역시 또는 서울 강서구` 의 부산 강서구 학생) 'miss' 가 아니다 — 모름(넓히지 않고 낮추기만) */
          if (named.length) return !mine ? 'unsure' : named.includes(mine) ? 'hit' : ((c.anyOf || []).map(prov).includes(mine) ? 'unsure' : 'miss');
          const told = ((ctx && ctx.homeProvs) || []).filter((x) => ps.includes(x));
          return told.length === 1 && mine && told[0] === mine ? 'hit' : 'unsure';
        };
        const selfAt = c.parentOnly ? 'miss' : placeOf(p.regionCity, p.region);
        const parentAt = placeOf(p.parentRegionCity, p.parentRegion);
        if (selfAt === 'hit' || parentAt === 'hit') return soft('pass', selfAt === 'hit');
        if (selfAt === 'unsure' || parentAt === 'unsure') return 'unknown';
        /* 🔴 학생이 **직접 고른** 시·군과 다르면 미달이다 — 안양시 학생에게 광양시 장학금은
           받을 수 없는 것이다. 예전에는 여기서도 'unknown' 을 내서, 시·군을 받아 놓고도
           지역 요건이 판정되지 않았다(실측 102줄 중 2줄만 판정됐다).
           ⚠️ 예외 문구(`단,`·`관외 거주 인정`)가 있는 줄은 conf 가 LOW 라 위 lineVerdict 가
              ✕ 로 만들지 않는다 — 그 안전장치가 이 판정을 감당한다. */
        return soft('fail');
      }
      if (c.inArea) return 'unknown';                           // 관할을 못 알아냈다
      const mine = (c.parentOnly ? [p.parentRegion] : [p.region, p.parentRegion]).filter(Boolean);
      if (!mine.length || !c.anyOf.length) return 'unknown';
      /* 🔴 시·도도 시·군과 같은 규칙 — 학생이 고른 시·도(본인·부모 둘 다)와 다르면 미달이다 (2026-10-03 개발자 지적:
         *"대전 거주 청년 이런거는 알 수 있잖아 우리 처음에 학적정보 넣을 때 주소 넣잖아"*). 예전엔 여기만 'unknown' 이라
         서울 학생에게 `대전시 거주 청년` 이 '모름'이었다. 예외 문구(`관외 거주 인정`·`생활권`·`소재`)가 있는 줄은 conf 가 LOW 라
         lineVerdict 가 ✕ 로 만들지 않는다 — 시·군 규칙과 같은 안전장치다. */
      /* 🔴 정식 이름과 짧은 이름을 맞춰 비교한다 — `전라남도` 안에는 `전남` 이라는 글자가 없어서 **전남 학생에게 `전라남도에 주소를 둔 학생` 이
         미달**이 났다(2026-10-04 · 시·도 미달을 켠 날 생긴 틀린 미달 · 충북·충남·전북·전남·경북·경남이 같은 처지였다) */
      const provHit = (x) => !!x && c.anyOf.some((r) => prov(x) === prov(r) || x.includes(r) || r.includes(x));
      return mine.some(provHit) ? soft('pass', !c.parentOnly && provHit(p.region)) : soft('fail');
    }
    default: return 'unknown';
  }
}

/* 🔴 줄 하나의 판정 — **퍼센트와 화면의 ✓/✗가 반드시 같은 함수를 써야 한다** (2026-08-24).
   개발자 지적: *"적합도가 100%인데 지원 자격에 ✕가 쳐져 있고 아예 체크가 안 된 것도 있다."*
   원인은 판정이 두 벌이었기 때문이다 — 퍼센트는 parse-requirements로, 화면의 ✓/✗는
   옛 `requirementMatch`(정규식 한 벌 더)로 각각 계산했다. 그 옛 함수는 심지어
   `p.status === 'enrolled'`처럼 **오늘 바뀐 옛 학적상태 값**을 보고 있었다.
   이 저장소가 되풀이해 겪은 '규칙 두 벌' 사고와 같은 계열이라, 아예 하나로 합친다.

   반환: 'ok'(충족) | 'no'(미달) | null(판정 불가 — 화면에 아무 표시도 안 한다)
   ⚠️ **'no'는 확신이 높을 때만** 낸다. ✕는 0%와 같은 무게의 판정이다. */
/* 🔴 **「또는」 줄에서 '안 고른 갈래' 인 처지를 걷어낸다 — 규칙은 여기 한 곳** (2026-09-18).
   개발자 결정: *"'또는'이면 첫번째 예시로는 농어촌이거나 기초생활이어야하니까 기초생활이
   농어촌이 아니더라도 적합으로 해줘."* 증상 — `농어촌 지역 출신 학생 또는 기초생활수급자`
   가 **기초생활수급자에게 미달**로 떴다(한 줄의 조건은 AND 인데 그 `또는` 은 OR).
   🔴 **두 경로가 같은 함수를 쓴다** — 본 경로(lineVerdict)와 택1 묶음 경로(inAnyOf).
      베끼면 같은 줄이 혼자 있을 때와 묶음 안에 있을 때 다른 말을 한다(이 저장소의 단골 사고).
   받는 것: [조건, 판정] 쌍의 배열. 돌려주는 것: 걷어낸 뒤의 같은 모양. */
/* 판정 쌍 [조건, 판정, 곳은 맞음] — 셋째 칸은 거주 기간·읍면동 때문에 '모름'이 됐지만 **시·군은 맞은** 거주 조건이다(2026-11-02 · 3차).
   「또는」 규칙(아래)만 이것을 '맞은 조건'으로 본다 — 반대편 처지 '아니요'를 걷어 낼 근거로는 충분하고, 그 조건 자신은 '모름'이라 줄이 ✓ 가 되지는 않는다.
   이게 없으면 `전주시에 3년 이상 … 시민의 자녀로서 관내 고등학교 졸업 또는 검정고시 합격` 이 검정고시가 아닌 전주 학생에게 ✕ 가 된다(틀린 미달) */
function judgePair(c, p, ctx) {
  const v = judgeCond(c, p, ctx);
  const placeHit = v === 'unknown' && c.kind === 'residence' && (c.minMonths || c.subArea)
    && judgeCond(Object.assign({}, c, { minMonths: 0, subArea: false }), p, ctx) === 'pass';
  return placeHit ? [c, v, true] : [c, v];
}
function dropUnchosenOrTraits(text, judged, isExclude) {
  if (!PR.hasTopLevelOr(text)) return judged;
  if (!judged.some(function (x) { return x[0].kind === 'trait' && x[1] === 'fail'; })) return judged;
  const hit = (x) => x[1] === 'pass' || x[2] === true;
  if (!judged.some(hit)) return judged;
  /* 🔴 **`A 또는 B` 뒤에 양쪽에 다 걸리는 꼬리가 붙는 줄이 있다** (2026-09-18 코드 리뷰가
     실측으로 잡았다). 갈래를 가르면 그 꼬리가 **마지막 갈래에만** 들어가서, 꼬리에 있는
     처지가 '한쪽 갈래에만 있는 것' 처럼 보인다. 실제로 이 둘이 뒤집혔다 —
       `… 차상위계층의 자녀 또는 **본인으로** 부동산 임대차 계약자 및 기숙사 입사자`
          → 기숙사생이 아닌 차상위 학생에게 **충족**
       `… 재학 중인 회원 또는 회원 자녀 **※** 회원자격을 유지해야 함`
          → 회원이 아닌 재학생에게 **충족**
     표시는 **뒷갈래 머리에 붙은 이음 조사**(`본인으로`·`그 자녀로서`)이거나 덧붙임(`※`)이다.
     ⚠️ 조사는 앞말에 **붙어** 온다 — `^으로` 로 찾으면 못 잡는다(`본인으로` 로 온다).
        그래서 갈래 머리 열 글자 안에서 찾고, `※` 는 갈래 어디에 있든 본다(`회원 자녀 ※ …`).
     그런 줄은 갈래가 독립이 아니므로 풀지 않는다 — 우리가 가를 수 없으면 안 가른다. */
  const BOUND_TAIL = /※|^.{0,10}?(?:으로|로서)\s/;
  const raw = PR.orBranches(text);
  if (raw.slice(1).some(function (b) { return BOUND_TAIL.test(b); })) return judged;
  const sig = (c) => c.kind + ':' + (c.anyOf || []).join('/');
  const branches = raw.map(function (b) {
    const set = new Set();
    for (const c of PR.parseLine(b, !!isExclude).conds) set.add(sig(c));
    return set;
  });
  const whereIn = (c) => branches.reduce((acc, b, i) => (b.has(sig(c)) ? acc.concat(i) : acc), []);
  const passSpots = judged.filter(hit).map(function (x) { return whereIn(x[0]); });
  return judged.filter(function (x) {
    if (!(x[0].kind === 'trait' && x[1] === 'fail')) return true;
    const mine = whereIn(x[0]);
    if (!mine.length) return true;                       // 갈래를 못 짚으면 풀지 않는다
    return !passSpots.some((sp) => sp.length && sp.every((i) => !mine.includes(i)));
  });
}

/* 🔴 **줄 가운데 학년 갈래 이름표** (2026-11-13 · 2회차 수리) — `재학생(4학년은 직전학기 평점 3.0 이상)`·`2학년 이상 재학생 (4학년은 10학점 이상)`.
   parse-requirements 는 갈래 학년을 학년 조건으로 안 읽지만 그 갈래의 조건(평점 3.0)은 줄 전체에 남아 1학년에게 ✕ 였다(틀린 미달).
   갈래는 괄호 안에서 닫는 괄호(또는 다음 이름표)까지만 걷는다 — 괄호 밖이거나 갈래 안에 쉼표·`그 외` 가 있으면 어디까지가 갈래인지 몰라 모름.
   · 갈래에 **안 드는** 학생 — 갈래를 걷은 줄로 판정한다
   · 갈래에 **드는** 학생 — 갈래 조건이 줄의 다른 조건과 축이 겹치면(`평점 3.0 이상 (4학년은 2.5 이상)`) 어느 쪽이 이기는지 몰라 모름(학점처럼 갈래 수를 다 아는 축은 그대로) ·
     안 겹치면 더해진 조건이라 줄 그대로 판정한다 · 드는지 모르면 모름 */
/* 🔴 (3회차 수리) 갈래를 여는 괄호와 이름표 사이에 `단,`·`다만` 말고 다른 글자가 있으면 모름 — `재학생(3학년 및 4학년은 …)`·`재학생(편입생 및 4학년은 …)`·`(휴학생·4학년은 …)` 의
   공동 주어(`편입생 및`·`휴학생·`)를 갈래 밖에 남겨 편입생·휴학생에게 갈래 조건을 걷어 ✓ 였다(틀린 안심).
   갈래 끝을 모르는 표지도 모름 — 빗금·가운뎃점·`및`·`그리고`·`※`·`단`·빼는 말, 그리고 갈래 안에 다른 축의 조건이 함께 있을 때
   (`재학생(4학년은 9학점 이상 / 서울 거주자에 한함)` 의 거주 요건까지 4학년 갈래로 걷어 부산 학생이 ✓ 였다) */
const MID_BRANCH_LEAD = /^[\s,，]*(?:(?:단|다만)\s*[,，]?\s*)?$/;
const MID_BRANCH_OPEN_END = /[,，;；/／·ㆍ※]\s*\S|\s(?:및|그리고|또한|단|다만)[\s,，]|그\s?외|나머지|이외|그\s?밖|제외|불가|한함|한정/;
/* 🔴 (수렴 2회차 · 2026-11-13) 갈래 조각 안에 문턱이 둘이거나(`4학년은 평점 3.0 이상 저학년은 3.5 이상`) 첫 문턱 뒤에 또 주어(`○○은/는`)가 오면
   갈래가 어디서 끝나는지 모른다 — 줄 전체를 모름으로 둔다. 전엔 닫는 괄호까지를 통째로 4학년 갈래로 걷어 2학년 평점 3.2 가 ✓ 였다(틀린 안심).
   ⚠️ 갈래 끝 낱말(저학년·타 학년·그 밖…)을 목록에 더해 읽게 넓히지 않는다 — 꼴만 보고 의심한다 */
const MID_BRANCH_THRESHOLD = /\d+(?:\.\d+)?\s*(?:점|학점|%)?\s*(?:이상|이하|미만|초과)/g;
function midBranchTwoHeads(seg) {
  const th = [...seg.matchAll(MID_BRANCH_THRESHOLD)];
  if (th.length >= 2) return true;
  if (!th.length) return false;
  return /[가-힣](?:은|는)(?![가-힣])/.test(seg.slice(th[0].index + th[0][0].length));
}
/* 이름표에 드는가 — 'pass' 전부면 든다 · 'fail' 이 있으면 안 든다 · 그 밖(모름)은 null (줄머리 갈래와 줄 가운데 갈래가 같이 쓴다) */
function branchScopeIn(scope, p, ctx) {
  const { conds: sc } = PR.parseLine(scope, false);
  if (!sc.length) return null;
  const vs = sc.map((c) => judgeCond(c, p, ctx));
  if (vs.every((v) => v === 'pass')) return true;
  return vs.includes('fail') ? false : null;
}
function midYearBranch(text, yb, p, isExclude, ctx) {
  const t = PR.untag(text);
  const OPEN = '([{（', CLOSE = ')]}）';
  const segs = [];
  let rest = '', last = 0;
  for (let i = 0; i < yb.length; i++) {
    const b = yb[i];
    const opens = [];
    const pre = t.slice(0, b.start);
    for (let k = 0; k < pre.length; k++) { if (OPEN.includes(pre[k])) opens.push(k); else if (CLOSE.includes(pre[k])) opens.pop(); }
    /* 이름표 앞(여는 괄호 뒤 · 괄호가 없으면 줄 머리부터)은 `단,`·`다만` 뿐이어야 한다 — 괄호 밖 갈래(`재학생 중 4학년은 …`·`평점 3.0 이상, 4학년은 …`)도 여기서 모름이 된다 */
    if (!MID_BRANCH_LEAD.test(t.slice(Math.max(opens.length ? opens[opens.length - 1] + 1 : 0, last), b.start))) return null;
    let end = b.body, d = 0;
    for (; end < t.length; end++) {
      const ch = t[end];
      if (OPEN.includes(ch)) d++;
      else if (CLOSE.includes(ch)) { if (d === 0) break; d--; }
    }
    if (i + 1 < yb.length && yb[i + 1].start < end) end = yb[i + 1].start;
    const seg = t.slice(b.body, end);
    if (MID_BRANCH_OPEN_END.test(seg)) return null;
    if (midBranchTwoHeads(seg)) return null;
    if (new Set(PR.parseLine(seg, !!isExclude).conds.map((c) => c.kind)).size > 1) return null;
    segs.push(seg);
    rest += t.slice(last, b.start); last = end;
  }
  rest = (rest + t.slice(last)).replace(/[(（]\s*(?:(?:단|다만)\s*[,，]?)?[\s,，;；]*[)）]/g, ' ').replace(/\s+/g, ' ').trim();
  let mine = -1;
  for (let i = 0; i < yb.length; i++) {
    const inb = branchScopeIn(yb[i].scope, p, ctx);
    if (inb === null) return null;
    if (inb) { if (mine >= 0) return null; mine = i; }
  }
  if (mine < 0) return rest ? lineVerdict(rest, p, isExclude, ctx) : null;
  if (yb.length > 1) return null;
  const segConds = PR.parseLine(segs[mine], !!isExclude).conds;
  const restKinds = new Set(PR.parseLine(rest, !!isExclude).conds.map((c) => c.kind));
  const whole = PR.parseLine(text, !!isExclude).conds;
  const allAlts = (kind) => whole.some((w) => w.kind === kind && w.alts);   // 갈래 수를 다 아는 축(`12학점(4학년의 경우 9학점) 이상` 의 학점 12·9)
  /* 갈래 글자만으론 못 읽는 꼴(`(4학년의 경우 9학점)` 뒤 `이상` 이 괄호 밖)은 줄이 그 수를 갈래로 이미 읽었을 때만 */
  if (!segConds.length ? !whole.some((w) => w.alts) : segConds.some((c) => restKinds.has(c.kind) && !allAlts(c.kind))) return null;
  return lineVerdict(text, p, isExclude, { ...ctx, wholeYearBranch: true });
}

/* 🔴 (수렴 2회차 · 2026-11-13) 미달이지만 확신할 수 없는 자리 — 미달(✕)을 모름으로만 낮춘다(✓ 는 건드리지 않는다 · 새 꼴을 읽게 넓히지 않는다)
   ① 다른 줄의 학년 갈래가 같은 축을 말하고 학생이 그 갈래에 들거나 학년을 모른다(noticeCtx yearAxisBranches)
   ② 공고가 성적을 다른 기준과 택1 로 받는다(noticeCtx gradeAlt)
   ③ 배포판이 잡음으로 버리던 만점 줄(NOT_A_REQUIREMENT 의 옛 만점 가지)인데 문턱 뒤가 우대·우선·등급·배점·`그 외` 다 —
      `4.5 만점에 4.0 이상인 자 우선 선발`·`학업성적: 4.5 만점 기준 3.5 이상 – 20점` 이 만점 가지를 좁힌 뒤 성적 요건 HIGH 로 살아나 평점 3.6 학생 ✕ 였다(틀린 미달) */
const OLD_MANJEOM_NOISE = /만점(?!\s*(?:이상|이하|미만|초과|충족))/;
const MANJEOM_RANK_TAIL = /우대|우선|가산|가점|순위|등급|그\s?외|유지\s?조건|[:：\-–→]\s*\d{1,3}\s*점|[(（]\s*\d{1,3}\s*점|만\s?원/;
/* ⚠️ 넷 다 **줄 전체가 그 꼴일 때만** (리뷰 반례 — 진짜 요건과 한 줄에 있으면 요건이 이긴다):
   · 가산점은 괄호 밖 줄 끝에서만 — `평점 3.0 이상인 재학생 (다자녀 가정 가산점 부여)` 는 평점 요건이 산다
   · 이름 나열은 짧은 낱말들뿐이고 기준·빼는 말이 없을 때만 — `평점 3.0 이상, … 학생에게 지급하는 장학금` 은 요건이다
   · 예외 무리는 모두를 가리키는 말(신청자·지원자·대상자·본교 재학생)이 아닐 때만 — `단, 본교 재학생은 3학년 이상` 은 모두의 요건이다 */
const BONUS_LINE = /^\s*[-·•○*]?\s*우대\s?(?:사항|조건|대상)\s*[:：]|(?:가산점|가점)\s*(?:부여|적용|항목)?\s*[.]?\s*$/;
const NAME_LIST_LINE = /^(?:[^·ㆍ,]{1,14}[·ㆍ,]\s*){2,}[^·ㆍ,]{1,20}장학금\s*$/;
const NAME_LIST_NOT = /이상|이하|이내|미만|초과|없는|불가|제외|\d\s*(?:학점|구간|분위|학년)/;
const EXCEPT_GROUP_LINE = /^\s*[(（]?\s*(?:단|다만)\s*[,，]?\s*([^,，.]{2,30}?(?:생|자|학생))\s?(?:은|는|의\s?경우|에\s?한해)[\s,]/;
const EXCEPT_EVERYONE = /^(?:본교|우리\s?대학|본\s?대학)?\s*(?:신청자|지원자|대상자|수혜자|재학생|학부생|학생|장학생)$/;
/* 제외 칸에 앉은 **인원 규칙** — `동일 세대 2명 선발 시 1명 지원(3자녀 이상 가정은 2명 선발)` : 몇 명 뽑는지지 누가 못 받는지가 아니다(다자녀 학생이 ✕ 였다 · 2026-11-15) */
// 같은 갈래의 다른 꼴 `5년제 또는 6년제 전공의 4학년생`(2026-12-08 화면 점검 · 운해장학재단 카드 줄 — 1·2·3학년 공고의 3학년에게 ✕ 였다)
const LONG_PROGRAM_SCOPE = /학제\s?가?\s?[56]\s?(?:[~∼～,·]\s?|년?\s?(?:혹은|또는|이나)\s?)[56]\s?년\s?인?\s?전공에\s?한하여|^[\s\-·•*]*[56]\s?(?:년제\s?)?(?:[~∼～,·]\s?|(?:혹은|또는|이나)\s?)[56]\s?년제\s?(?:전공|학과)(?!.*(?:제외|불가))/;   // 줄 머리일 때만 — `1학년 재학생(5년제 또는 6년제 학과 제외)`·`4년제, 5년제 또는 6년제 학과 재학생` 은 모두의 요건이다(리뷰)
const HEADCOUNT_RULE = /^[^,(（]{0,12}\d\s*명\s*(?:을\s*)?(?:선발|지원)/;   // 줄머리가 인원 규칙일 때만 — `휴학생 (결원 발생 시 1명 선발)` 은 휴학생 제외 줄이다(리뷰 반례)
function failInDoubt(text, c, p, ctx) {
  const branchLine = !!(ctx && (ctx.inYearBranch || ctx.wholeYearBranch));   // 학년 갈래 자신의 판정(그 갈래의 조건)은 그대로 둔다
  if (!branchLine && ctx && (c.kind === 'credits' || c.kind === 'grade')
      && (ctx.yearAxisBranches || []).some((b) => b.text !== text && b.kinds.includes(c.kind) && branchScopeIn(b.scope, p, ctx) !== false)) return true;
  if (c.kind === 'grade' && ctx && ctx.gradeAlt) return true;
  if (c.kind === 'grade') {
    const t = PR.untag(text), bare = t.replace(/\s*[(（][^)）]*[)）]\s*/g, ' ');
    const at = t.search(/이상|이하|미만|초과/);
    if (OLD_MANJEOM_NOISE.test(bare) && at >= 0 && MANJEOM_RANK_TAIL.test(t.slice(at))) return true;
  }
  return false;
}

/* detail — 있으면 본 경로가 판정한 조건 수(total)와 맞은 조건 수(pass)를 적어 준다(적합도가 조건 단위로 세는 데 쓴다 · 2026-10-29).
   앞에서 돌아가는 갈래(표 칸·참고 줄·경우별·범위·묶음·묻지 않은 처지)는 적지 않는다 — 그때는 부르는 쪽이 줄 하나로 센다 */
/* ── 6-2 AI 클릭 질문 (2026-11-30 개발자 지시 · 설계 docs/designs/ai-click-questions.md) ──
   6번 최종 검토 AI 가 카드 자격 줄마다 낸 질문(cardRead.asks · collector/ai-asks.mjs 가 거른 것)에 학생이 답하면, **엔진이 「모름」으로 둔 줄만** 그 답으로 판정한다.
   🔴 엔진이 ✓·✕ 를 낸 줄은 AI 답이 못 덮는다 · 제외 칸은 안 덮는다 · 「잘 모르겠어요」는 모름 — 틀린 미달은 못 받는 것보다 나쁘다(운영 원칙).
   🔴 AI 답이 들어가는 자리는 **본 판정의 맨 끝 한 곳**이다(리뷰 2026-12-01 C1) — 조건을 다 보고도 모름에 그쳤고 어긋남(확신 낮은 것 포함)을 하나도 못 본 줄만.
      그 위의 일부러 판정하지 않는 갈래(우대·이름 나열·참고 줄·남의 갈래 「신입생:」·「단, ○○은」 예외·묶음 공고·학년 갈래 의심·택1 묶음)는 AI 「아니요」로도 ✕ 가 되면 안 된다.
   🔴 처지에 이은 질문(fact: 'trait:<k>')은 학생이 답한 처지 사실(p.traits[k])을 이 공고의 보기 표로 옮긴다 — 엔진이 그 줄에서 처지를 알아봤으면
      (확신이 낮아 일부러 모름으로 둔 줄) 덮지 않는다. 답은 프로필에: 공고별 p.lineAnswers[공고 id][aiLineKey(줄)] = 보기 번호 · 처지는 p.traits.
      🔴 답은 보기 **글자**로 둔다(보기 번호가 아니라 — 6번이 다시 돌아 보기 차례가 바뀌면 번호는 다른 뜻이 된다 · 글자가 없어지면 그 답은 안 쓴다).
   관리자가 자격 줄을 고친 공고는 카드 자격이 화면에 안 쓰여(withCardRead · eligibility null) 질문도 안 쓴다. 관문 verify/ai-asks-gate.mjs */
const aiLineKey = (s) => String(s == null ? '' : s).replace(/\s+/g, ' ').trim();   // 로봇 collector/ai-asks.mjs normLine 과 같은 규칙(관문이 견준다)
function aiAsksOf(cr) { return cr && Array.isArray(cr.eligibility) && Array.isArray(cr.asks) ? cr.asks : null; }
/* 이 공고의 **대학원생 칸** 줄인가 — 학부도 받는 공고의 `(박사) 박사과정 재학 중 …`·`(대학원생) …`. 학부생에게는 남의 칸이라 묻지도, 답으로 판정하지도 않는다
   (12-10 화면 점검 · OK배정: 「박사과정에 재학 중인가요?」 에 「아니요」 한 학부생이 미달이 됐다). 대학원 전용 공고(학부를 말하는 줄 없음)의 대상 문장은 아니다 */
function gradCellLine(text, p, undergradToo) {
  if (degreeOf(p) === 'grad') return false;
  const g = PR.gradTarget(text);
  if (g === 'label') return true;
  /* 🔴 과정 이름이 스치기만 한 줄은 학생 자신의 줄이다 — `재학생(…, 대학원과정 연구등록생 제외)`·`학사 4학년 이상, 석사·박사 과정생` (12-10 리뷰) */
  if (g !== 'body' || !undergradToo || /학사/.test(text)) return false;
  return (PR.parseDegree(PR.untag(text), false) || {}).want === 'grad';
}
/* 이 공고가 학부생도 받는다고 말하는가 — `학부생은 지원 불가` 는 학부를 말해도 받는다는 말이 아니다(리뷰 · 대학원 전용 공고의 미달을 지킨다) */
const UNDERGRAD_REFUSED = /(?:학부|대학생)[^,.]{0,20}(?:제외|불가|없음|없습니다|않)/;
function takesUndergrad(lines) { return (lines || []).some((t) => PR.mentionsUndergrad(t) && !UNDERGRAD_REFUSED.test(String(t))); }
function gradCellOf(sch, line, p) { return gradCellLine(line, p, takesUndergrad(sch && sch.eligibilityLines)); }
function aiAskFor(sch, line) {
  const asks = aiAsksOf(sch && sch.cardRead);
  if (!asks) return null;
  const k = aiLineKey(line);
  return asks.find((a) => a && aiLineKey(a.line) === k) || null;
}
const AI_ASK_VERDICT = { yes: 'ok', no: 'no' };   // unknown·모르는 값은 모름(null)
function aiAskVerdict(text, p, ctx, isExclude) {
  if (isExclude || !p || !ctx || !ctx.asks) return null;
  if (gradCellLine(text, p, ctx.undergradToo)) return null;
  const k = aiLineKey(text);
  const a = ctx.asks.find((x) => x && aiLineKey(x.line) === k);
  if (!a || !Array.isArray(a.options)) return null;
  let opt = null;
  const m = /^trait:(.+)$/.exec(String(a.fact || ''));
  if (m) {
    if (PR.parseLine(PR.untag(text), false).conds.some((c) => c.kind === 'trait')) return null;
    const v = (p.traits || {})[m[1]];
    opt = v === true ? a.options.find((o) => o && o.label === '예') : v === false ? a.options.find((o) => o && o.label === '아니요') : null;
  } else {
    const lbl = ((p.lineAnswers || {})[ctx.id] || {})[k];
    opt = typeof lbl === 'string' ? a.options.find((o) => o && o.label === lbl) || null : null;
  }
  return (opt && AI_ASK_VERDICT[opt.verdict]) || null;
}
/* 목록에서 빠진 공고(마감 지나 내려간 것)의 답을 지운다 — 안 지우면 기기에 끝없이 쌓인다(2026-12-01 개발자 지시).
   live = 방금 받은 목록의 공고 id(🔴 거르기 전 원본 — 유료 결과 파일을 못 받은 날 숨겨진 공고의 답을 지우면 안 된다) · keep = 담아 둔 공고·신청 내역의 id ·
   mine(id) = 이 목록이 맡는 id 인가(장학 목록은 act: 아닌 것 · 활동 목록은 act:). 지울 것이 없으면 **같은 물건**을 돌려준다(부르는 쪽이 저장하지 않게) */
function pruneLineAnswers(answers, { live = [], keep = [], mine = () => true } = {}) {
  if (!answers || typeof answers !== 'object') return answers;
  /* 🔴 받은 목록이 비었으면 지우지 않는다(리뷰 2026-12-01) — 빈 파일·items 없는 응답을 「전부 내려갔다」로 읽으면 학생 답이 통째로 사라진다(기기에만 있어 되살릴 수 없다) */
  if (!(live || []).filter(Boolean).length) return answers;
  const stay = new Set([...live, ...keep]);
  const drop = Object.keys(answers).filter((id) => mine(id) && !stay.has(id));
  if (!drop.length) return answers;
  const out = Object.assign({}, answers);
  for (const id of drop) delete out[id];
  return out;
}
function lineVerdict(text, p, isExclude, ctx, detail) {
  if (!p) return null;
  /* 🔴 **표의 한 칸만** 건너뛴다 (2026-09-12 · 노션 핵심-4). 예전에는 `gradOnly` 로
     대학원을 말하는 줄을 **전부** 지나쳤다 — 그래서 `국내 … 대학원 석/박사 과정 재학생`
     처럼 대상을 말하는 문장이 화면에서 아무 표시 없이 사라졌다. 지금은 학위 축(parseDegree)이
     판정하고, 학부/대학원 기준을 나란히 적은 표(`일반대학원생 : 평점 4.0`)만 무관하다. */
  if (PR.gradTarget(text) === 'label' || (!isExclude && ctx && gradCellLine(text, p, ctx.undergradToo))) return null;
  /* 🔴 **요건이 아닌 줄 셋은 ✓·✕ 를 내지 않는다** (2026-11-15 · 전수표에서 틀린 ✕ 로 나온 꼴):
     · 우대·가산점 줄 — `우대사항: 관련학과, … 2학년 이하`·`소득 5분위 이하 가산점` : 더 주는 점수지 자격이 아니다(3학년·6구간 학생에게 ✕ 였다)
     · 장학금 이름을 늘어놓은 줄 — `성적우수·특기·다자녀·… 외국인 유학생,k-콘텐츠순천 장학금` : 이름 속 낱말(외국인 유학생)이 요건이 되어 모든 학생 ✕
     · 「단, ○○ 학생은 …」 — 한 무리만의 예외 기준이다. `(단, 정규 마지막학기 등록생은 12학점 이상, 평점평균 3.0 이상)`·`단, 조기취업형 계약학과 학생은 1학년에 한해 …`
       가 그 무리가 아닌 학생에게 ✕ 였다. 그 무리에 드는 학생의 ✓ 는 그대로 두고 ✕ 만 모름으로 낮춘다 — 빼는 말(제외·불가)이 든 줄은 손대지 않는다(`단, 휴학생은 제외`) */
  if (!isExclude) {
    const t0 = PR.untag(text);
    if (BONUS_LINE.test(t0) || (NAME_LIST_LINE.test(t0) && !NAME_LIST_NOT.test(t0))) return null;
    /* `학제가 5년 혹은 6년인 전공에 한하여, 각각 2~4학년과 2~5학년에 재학중인 자` — 5·6년제 학과만의 갈래다. 학과를 보고 그 학제가 아니면 이 줄은 내 이야기가 아니다(모름) —
       4년제 학과 휴학생이 「재학중」 으로 ✕ 였다(같은 공고가 휴학생을 다른 줄에서 받는다) */
    if (LONG_PROGRAM_SCOPE.test(t0) && !programLength(p).longProgram) return null;
    const eg = !(ctx && ctx.exceptGroup) && t0.match(EXCEPT_GROUP_LINE);
    if (eg && !EXCEPT_EVERYONE.test(eg[1].trim()) && !/제외|불가|않|없/.test(t0)) {
      const v = lineVerdict(text, p, isExclude, { ...ctx, exceptGroup: true }, detail);
      return v === 'no' ? null : v;
    }
  }
  if (isNoteLine(PR.untag(text))) return null;   // 참고 줄(`1학년 재학생은 성적 기준을 적용하지 않음`)은 요건이 아니다 — 학년을 읽어 ✕ 를 내면 안 된다(2026-10-15)
  /* 🔴 경우별 분기(`신입생:` `재학생:` `복학생 및 편입생:`)는 **내 경우만** 판정한다
     (2026-08-24 개발자 지적). 안 그러면 재학생인데 `신입생:` 줄에도 ✓가 붙는다.
     프로필에 없는 경우(편입생·학년제)는 해당 여부를 모르므로 아무 표시도 안 한다. */
  const cases = PR.caseBranch(text);
  if (cases && !(p.status && cases.includes(p.status))) return null;
  /* 🔴 `○○의 경우 …` 로 **범위를 좁힌 줄**은 그 범위 밖 학생에게 아무 말도 안 한다 (2026-10-15 카드 전수 — 산청양수장학회
     `의과대학 재학생의 경우 … 20학점 이상` 이 영어학과 14학점 학생에게 ✕ 였다 · 틀린 미달). 범위 글자를 먼저 판정해
     하나라도 어긋나거나 읽을 수 없으면 '모름', 범위가 나와 맞으면 뒤 조건을 그대로 판정한다. */
  /* 학년 갈래 이름표(`4학년은 10학점 이상 이수`·`1~3학년은 12학점`·`3, 4학년:`·`최종학년: 9학점 이상`)도 같은 범위다 — 학년 조건은 parse-requirements 가 안 내고(YEAR_BRANCH_TAIL), 여기서 그 학년 학생에게만 뒤를 판정한다
     (2026-11-13 · 1회차 수리 · 3학년에게 4학년 갈래의 학점 ✓·✕ 를 내지 않는다)
     🔴 이름표 찾기는 parse-requirements yearBranchLabels **한 곳** (2회차 수리) — 전엔 여기 따로 짠 꼴이 열거(`3, 4학년:`·`2·3·4학년은`)를 못 받아 그 갈래 조건이 1학년에게 걸렸다.
     갈래가 여럿(`1학년: 입학성적 우수자, 2~4학년: 평점 3.5 이상`)이면 **내 갈래 하나**만 다음 이름표 앞까지 판정한다(전엔 뒤 갈래 평점이 1학년에게 ✕) —
     내 갈래를 못 짚거나 둘 이상이면 모름 · 이름표가 줄 가운데(`재학생(4학년은 평점 3.0 이상)`)면 아래 midYearBranch 가 본다 */
  const yb = (cases || (ctx && ctx.wholeYearBranch)) ? [] : PR.yearBranchLabels(text);
  if (yb.length && yb.lineStart) {
    const t = PR.untag(text);
    let mine = -1;
    for (let i = 0; i < yb.length; i++) {
      const inb = branchScopeIn(yb[i].scope, p, ctx);
      if (inb === null) return null;                       // 이 갈래에 드는지 모른다
      if (inb) { if (mine >= 0) return null; mine = i; }
    }
    if (mine < 0) return null;
    const body = t.slice(yb[mine].body, mine + 1 < yb.length ? yb[mine + 1].start : t.length).replace(/[\s,，;；·/]+$/, '');
    return body ? lineVerdict(body, p, isExclude, { ...ctx, inYearBranch: true }) : null;
  }
  if (yb.length) return midYearBranch(text, yb, p, isExclude, ctx);
  /* 🔴 (수렴 1회차 · 2026-11-13) 학년 갈래 이름표 같은데 이름표 규칙이 못 받은 꼴(`단, 4학년은 …`·`4학년 재학생은 …`·`4학년일 경우 …`·`3학년 이상은 …`·`2학년부터는 …`)은
     어디까지 누구에게 걸리는지 몰라 줄 전체를 모름으로 둔다(parse-requirements yearBranchDoubt 한 곳 · 전엔 '그 학년이어야' 로 남아 갈래 밖 학년 ✕) */
  if (!(ctx && ctx.wholeYearBranch) && PR.yearBranchDoubt(text)) return null;
  const scoped = PR.untag(text).match(/^([^,.:：()]{2,20}?)(?:의|인)\s?경우[,:：]?\s+(\S[\s\S]*)$/);
  if (scoped && !cases) {
    const { conds: sc } = PR.parseLine(scoped[1], false);
    if (!sc.length) return null;
    /* 범위에 이름 있는 단과대·학과(`의과대학`·`경영학부`)가 적혔는데 학과·학교 조건으로 안 읽혔으면 그 범위를 모른다 — 판정하지 않는다 */
    const named = scoped[1].match(/[가-힣A-Za-z]{2,}(?:대학(?!교)|학과|학부|전공|계열|캠퍼스)/);
    if (named && !sc.some((c) => c.kind === 'major' || c.kind === 'school')) return null;
    for (const c of sc) if (judgeCond(c, p, ctx) !== 'pass') return null;
    return lineVerdict(scoped[2], p, isExclude, ctx);
  }
  /* 무리 이름표 줄 — 「의·약학계열은 직전학기 15학점 이상」·「의약학계열(6년제 학과): 15학점 이상」 은 그 무리만의 기준이다 (2026-12-03 화면 점검 · 경희대 융합인재·스타트업장학:
     인문계 학생 ✕). 이름표가 학과·계열 조건으로만 읽힐 때만 범위로 본다 — 맞으면 뒤를 판정, 아니거나 모르면 모름 (「대상 학과: 경영학과」 처럼 이름표가 무리가 아니면 그대로 읽는다) */
  const grp = !cases && PR.untag(text).match(/^([^,.:：]{2,30}?(?:계열|학과|학부|전공)(?:\s*[(（][^()（）]*(?:[(（][^()（）]*[)）][^()（）]*)*[)）])?)\s*(?:[:：]|[은는]\s)\s*(\S[\s\S]*)$/);
  if (grp) {
    const { conds: gc } = PR.parseLine(grp[1], false);
    const { conds: rc } = PR.parseLine(grp[2], false);
    /* 「지원학과: 간호학과」 처럼 뒤도 학과뿐이면 이름표: 값 이지 무리 기준이 아니다(리뷰) — 그대로 읽는다.
       「경영학과는 12학점 이상」 처럼 학과 하나뿐인 줄이 ✕ 대신 모름이 되는 것은 일부러다(그 학과만의 기준일 수 있다 · 틀린 ✕ 보다 모름) */
    if (gc.length && gc.every((c) => c.kind === 'major') && !(rc.length && rc.every((c) => c.kind === 'major'))) {
      for (const c of gc) if (judgeCond(c, p, ctx) !== 'pass') return null;
      return lineVerdict(grp[2], p, isExclude, ctx);
    }
  }
  /* 🔴 아래 둘은 **미달이라고 말하면 안 되는 자리**다 (2026-08-24 전수 대조에서 발견).
     퍼센트는 이미 맞게 처리하고 있었는데 화면 표시만 ✕가 떠서 서로 어긋났다. */
  if (ctx && ctx.multi) return null;                        // 장학금이 여럿 묶인 공고
  /* ※ 로 적힌 거주 요건(ASIDE_RESIDENCE)은 **✕ 를 내지 않는다** — 맞으면 ✓, 아니면 모름 (2026-11-10 리뷰). ※ 는 바로 위 한 갈래에만 걸린 말일 수 있어서
     (`1) 고창군 고교 졸업자 2) 그 외 대학생 ※ … 주민등록이 고창군으로 되어 있는 학생`) 줄 하나로 미달을 내면 1) 로 되는 학생이 틀린 미달이 된다 */
  if (ctx && ctx.softNo && ctx.softNo.has(text)) {
    const v = lineVerdict(text, p, isExclude, { ...ctx, softNo: null }, detail);
    return v === 'no' ? null : v;
  }
  if (ctx && ctx.inAnyOf && ctx.inAnyOf.has(text)) {        // 선택지 묶음의 한 갈래
    const { conds: cs } = PR.parseLine(text, !!isExclude);
    /* 🔴 갈래 안에서도 **조건 전부가 맞아야** ✓ 다 (2026-09-17 전수 대조). 하나만 맞으면 ✓ 로
       두었더니 정읍시민장학재단의 `재학생: 2025년 2학기와 2026년 1학기 각각 85점 이상` 이
       평점 2.8(백분위 62) 학생에게 ✓ 로 떴다 — `재학생` 하나가 맞아서. 아래 본 경로가
       2026-08-30 에 이미 고친 것과 같은 규칙이다. 떨어져도 ✕ 는 여전히 안 친다. */
    /* 🔴 **본 경로와 같은 「또는」 규칙을 여기에도 건다** (2026-09-18 코드 리뷰).
       안 걸면 같은 줄이 혼자 있을 때는 충족인데 택1 묶음 안에서는 '모름' 이 된다 —
       판정이 두 벌이 되는 자리다(이 저장소가 되풀이해 겪은 사고). */
    const judgedAny = [];
    for (const c of cs) {
      if (ctx.bracketTable && c.kind === 'bracket') continue;     // 본 경로와 같은 예외(지급액 구간표)
      judgedAny.push(judgePair(c, p, ctx));
    }
    let pass = 0;
    for (const x of dropUnchosenOrTraits(text, judgedAny, isExclude)) {
      if (x[1] !== 'pass') return null;
      pass += 1;
    }
    /* 🔴 본 경로의 '묻지 않은 처지' 관문도 **여기서 똑같이** 건다 (2026-09-17 코드 리뷰).
       빠뜨리면 `학자금대출을 받은 … 재학생` 같은 줄이 택1 묶음 안에서만 ✓ 로 되살아난다. */
    if (pass && PR.unaskedAttr(text, cs, p)) return null;
    return pass ? 'ok' : null;
  }
  const { conds } = PR.parseLine(text, !!isExclude);
  let seen = null;
  /* 🔴 **읽어 낸 조건이 하나라도 판정 안 되면 ✓ 를 치지 않는다** (2026-08-30 개발자 지적).
     예전에는 `if (v === 'pass') seen = 'ok'` 라, **한 조건만 맞으면 줄 전체에 ✓** 가 붙었다.
     그래서 이런 줄들이 '충족'으로 떠 있었다(전수 대조로 8건 확인):
       `취약계층 국민연금수급자 또는 그 자녀(손자녀)로서 … 재학 중인 자`  ← '재학'만 맞았다
       `보호자가 6개월 이상 원주시에 거주하는 만 24세 이하의 둘째아 이상 자녀`  ← '나이'만 맞았다
       `세대주가 만 65세 이하`
     우리가 **묻지도 않은 처지**를 확인했다고 말한 셈이다. 틀린 안심은 틀린 미달만큼 나쁘다.
     ⚠️ 표시를 없앨 뿐 ✕ 를 만들지 않는다 — 모르는 것은 모른다고 두는 쪽이다. */
  let unknown = false;
  /* 🔴 **「또는」 줄에서 처지 '아니요' 는 미달이 아니라 '안 고른 갈래'다** (2026-09-18 개발자 결정:
     *"'또는'이면 첫번째 예시로는 농어촌이거나 기초생활이어야하니까 기초생활이 농어촌이
       아니더라도 적합으로 해줘."*).
     증상: `농어촌 지역 출신 학생 또는 기초생활수급자` 가 **기초생활수급자 학생에게 미달**로
     떴다 — 한 줄의 조건들은 AND 로 묶이는데 이 줄의 `또는` 은 OR 라서다(실측 재현).
     `틀린 미달은 못 받는 것보다 나쁘다`(2026-08-30)에 정면으로 걸린다.

     🔴 **처지(trait) 에만 건다 — 줄 전체를 OR 로 쪼개지 말 것.** 실측으로 확인했다:
        괄호 밖 `또는` 이 있는 자격 줄 17개 중 여럿은 요건 둘을 잇는 것이 **아니라**
        한 요건의 속살이다. 통째로 OR 로 보면 이렇게 망가진다 —
          `달서구 관내 … 거주하는 구민 또는 그 자녀로서 대학교에 재학 중인 학생`
             → '달서구 구민' OR '재학생' → **아무 재학생이나 적합**(틀린 안심)
        같은 꼴이 5줄 중 3줄이었다(달서구·도민·원자력). 틀린 안심은 틀린 미달만큼 나쁘다.
     ✅ 처지만 푸는 것이 왜 안전한가: 다른 축(거주지·학적·학과)은 **원문이 줄 전체에 건**
        사실이라 한쪽만 떼어 낼 수 없다. 처지는 우리가 만들어 **학생에게 물은 예/아니요**
        (`TRAIT_LABEL`)라, 갈래가 둘인 줄에서 한쪽 '아니요' 는 그 줄에 대해 아무 말도 안 한다.
     ⚠️ **다른 조건이 실제로 맞을 때만** 푼다 — 아무것도 안 맞는데 풀면 그냥 '모른다' 로
        뭉개져 판정이 사라진다. 그리고 갈래가 **전부** 처지이고 전부 '아니요' 면 그대로 미달이다
        (`농어촌 또는 검정고시` 에 둘 다 아니요 — 이건 진짜 미달이다).
     관문: verify/test-collector.mjs 「또는 줄의 처지 판정」 절. */
  const judged = [];
  for (const c of conds) {
    /* 지급액 구간표는 요건이 아니다 — 공고를 통째로 봐야 알 수 있어 맥락으로 받는다
       (한 공고에 `4분위 이하`·`5~6분위`가 함께 있으면 표다). 이걸 모르면
       퍼센트는 멀쩡한데 화면에만 ✕가 뜬다(2026-08-24 개발자 지적). */
    if (ctx && ctx.bracketTable && c.kind === 'bracket') continue;
    judged.push(judgePair(c, p, ctx));
  }
  const use = dropUnchosenOrTraits(text, judged, isExclude);
  let passN = 0;
  let anyFail = false;   // 어긋남을 하나라도 봤나(확신 낮은 것·의심으로 낮춘 것 포함) — 봤으면 AI 답으로 덮지 않는다(엔진이 일부러 모름으로 둔 줄)
  for (const [c, v0] of use) {
    if (v0 === 'fail') anyFail = true;
    const v = v0 === 'fail' && failInDoubt(text, c, p, ctx) ? 'unknown' : v0;
    if (v === 'fail' && c.conf === PR.HIGH) return 'no';
    /* 🔴 확신이 낮은 미달은 **사라지는 게 아니라 '모른다'** 다 (2026-08-30 개발자 지적:
       "무지성 체크"). 예전에는 그냥 흘려버려서, 어긋난 절이 있는데도 같은 줄의 다른 절이
       맞으면 ✓ 가 붙었다 — `(외국인 포함)` 때문에 확신이 낮아진 `국제학부 재학생` 줄이
       영어학과 학생에게 충족으로 떴다. ✕ 를 만들지는 않는다(확신이 없으니까). */
    if (v === 'fail') unknown = true;
    else if (v === 'pass') { seen = 'ok'; passN += 1; }
    else if (v === 'unknown') unknown = true;
  }
  /* 프로필에 칸이 없는 처지를 물은 줄이면 충족이라고 말하지 않는다 (parse-requirements 참조) — 맞은 조건도 점수에 넣지 않는다(틀린 안심) */
  if (seen === 'ok' && PR.unaskedAttr(text, conds, p)) return anyFail ? null : aiAskVerdict(text, p, ctx, isExclude);
  if (detail) { detail.total = use.length; detail.pass = passN; }
  if (!unknown && seen) return seen;
  return anyFail ? null : aiAskVerdict(text, p, ctx, isExclude);   // 6-2 — 모름에 그친 줄만 학생의 AI 질문 답으로(없으면 null)
}

/* 공고 단위로만 알 수 있는 것 — 줄 하나만 봐서는 판단할 수 없다. 퍼센트와 ✓/✗가
   **같은 맥락**을 봐야 갈라지지 않는다. */
/* 🔴 `관내`가 어디인가 — **공고를 낸 곳의 이름**에서 뽑는다 (2026-08-30 개발자 지시:
   "뭐 관내 ~ 이런 거 해결하기 위해"). `무안군승달장학회`·`원주시청`·`강서구장학회` 처럼
   주관 기관 이름에 관할이 들어 있다. 줄만 봐서는 `관내에 1년 이상 거주` 가 어디인지 알 수 없다.
   ⚠️ 못 찾으면 null 이고, 그때 판정은 'unknown' 이다 — 지어내지 않는다. */
function homeCityOf(sch) {
  const name = `${(sch && sch.provider) || ''} ${(sch && sch.name) || ''}`;
  /* ⚠️ 기관 이름은 시·군 뒤에 말이 **바로 붙는다**(`무안군승달장학회`). 경계를 요구하면
     못 집는다 — 첫 후보를 쓰되 시·도에서 온 것만 걸러낸다(`서울시립대학교` → `서울시`). */
  for (const m of name.matchAll(/([가-힣]{1,6}(?:시|군|구))/g)) {
    const c = m[1];
    if (/(특별시|광역시|특별자치시)$/.test(c)) continue;
    if (PR_REGIONS.includes(c.replace(/(시|군|구)$/, ''))) continue;   // 서울시·부산시…
    return c;
  }
  return null;
}

/* 공고를 낸 곳 이름에 적힌 시·도(짧은 꼴) — `재단법인 강서구장학회(서울)` → ['서울']. 같은 이름 구·군(강서구 서울·부산)을 가를 때만 쓴다(judgeCond residence placeOf) */
function homeProvsOf(sch) {
  const name = `${(sch && sch.provider) || ''} ${(sch && sch.name) || ''}`;
  return [...new Set(PR_REGIONS.filter((r) => name.includes(r)).map((r) => PR.shortRegion(r)))];
}

function noticeCtx(sch) {
  const lines = (sch && sch.eligibilityLines) || [];
  const items = requirementLines(sch, lines, { withMeta: true });
  const brackets = new Set();
  /* 선택지 묶음에 든 줄 — **여기서 하나 떨어지는 건 정상**이다(하나만 만족하면 되므로).
     ✕를 치면 학생이 "안 되는구나" 하고 접는다. 퍼센트는 맞는데 표시만 틀렸던 자리다. */
  const inAnyOf = new Set();
  for (const it of items) {
    if (it.group > 0) inAnyOf.add(it.text);
    for (const c of PR.parseLine(it.text, false).conds) if (c.kind === 'bracket') brackets.add(c.max);
  }
  /* 여러 장학금이 묶인 공고 — 하나에 미달해도 다른 것에 지원한다(설계 조건 ⑧) */
  const multi = !!(sch && sch.cardRead && sch.cardRead.multi) || items.some((it) => PR.MULTI_PROGRAM.test(PR.untag(it.text)));   // 유료 읽기는 묶음 이름표 줄을 떼므로 그 판정(multi)을 그대로 받는다(리뷰 I1 — 안 받으면 한 종의 요건으로 미달)
  /* 🔴 **공고 어딘가에 학부가 대상이라고 적혀 있으면** 다른 줄의 대학원 표현으로 미달을 내지
     않는다 (2026-09-12 · 핵심-4). 대상을 여러 줄에 나눠 적는 공고가 있다:
       `4년제 대학 재학생` / `대학원 석·박사 과정 재학생`  ← 둘 중 하나면 된다는 뜻이다.
     줄마다 따로 보면 뒤 줄이 학부생을 떨어뜨린다 — 축을 만들면서 실제로 그렇게 됐고
     회귀 검사('띄어 쓴 「대학 재학생」도 학부를 말한 것으로 본다')가 잡았다.
     ⚠️ 이건 '모른다'이지 '충족'이 아니다 — 학부가 대상인지 확실치 않아 ✓ 를 주지는 않는다. */
  const anyUndergrad = lines.some((t) => PR.mentionsUndergrad && PR.mentionsUndergrad(t));
  /* 한 학교만 받는 공고인가 — 그 안의 `○○대학` 은 단과대학이다(judgeCond 'school' 참조).
     학교 한정 칸이 없어도 교내 장학은 학교가 주는 것이라 같다(게시한 학교의 제도). */
  const el = (sch && sch.eligibility) || {};
  const oneSchool = !!(el.schoolOnly || (sch && sch.type === '교내'));
  /* ※ 거주 요건으로 통과한 줄(requirementLines 의 ASIDE_RESIDENCE 증명) — lineVerdict 가 ✕ 대신 모름을 낸다(위 softNo 주석) */
  const softRaw = lines.filter((l) => /^\s*※/.test(String(l || '')) && ASIDE_RESIDENCE.test(l) && !ASIDE_RES_NOT.test(l)).map((l) => tidyRequirement(l));
  const softNo = new Set(softRaw.length ? items.map((it) => it.text).filter((t) => softRaw.some((s) => s && PR.untag(t).startsWith(s))) : []);
  /* 🔴 (수렴 2회차 · 2026-11-13) 다른 줄의 학년 갈래가 어느 축을 말하는가 — `4학년은 10학점 이상 이수`(층2 옹진군 두 공고: 성적기준 칸에 `직전학기 12학점 이상 …` 과 나란히).
     그 갈래에 드는(또는 학년을 모르는) 학생에게 다른 줄의 같은 축(학점·성적) 미달은 어느 줄이 이기는지 몰라 모름이다(lineVerdict) — 전엔 4학년 10학점 학생이 12학점 줄로 ✕ 였다(틀린 미달).
     갈래 밖 학년(3학년 11학점)은 그대로 ✕ */
  const yearAxisBranches = [];
  for (const it of items) {
    const yb = PR.yearBranchLabels(it.text);
    if (!yb.length || !yb.lineStart) continue;
    const t = PR.untag(it.text);
    yb.forEach((b, i) => {
      const body = t.slice(b.body, i + 1 < yb.length ? yb[i + 1].start : t.length);
      const kinds = PR.parseLine(body, false).conds.map((c) => c.kind).filter((k) => k === 'credits' || k === 'grade');
      if (kinds.length) yearAxisBranches.push({ text: it.text, scope: b.scope, kinds });
    });
  }
  /* 🔴 (수렴 2회차) 공고가 성적을 다른 기준과 **택1** 로 받는다(`아래 기준과 성적기준 중 택1`·`또는 성적` — 층2 홍천군 저소득주민자녀장학금(특별)의 특정자격 칸) —
     성적 줄 미달은 다른 갈래(대회 입상)로 될 수 있어 모름이다(lineVerdict · 전엔 평점 2.9 학생 ✕). 성적 ✓ 는 그대로 */
  const whoLines = (sch && sch.kosafWhoLines) || [];
  const gradeAlt = [...lines, ...whoLines].some((l) => GRADE_ALT_MARK.test(PR.untag(String(l || ''))));
  return { bracketTable: brackets.size > 1, inAnyOf, multi, anyUndergrad, undergradToo: takesUndergrad(lines), homeCity: homeCityOf(sch), homeProvs: homeProvsOf(sch), oneSchool, softNo, yearAxisBranches, gradeAlt,
    id: sch && sch.id, asks: aiAsksOf(sch && sch.cardRead) };   // 6-2 AI 클릭 질문(lineVerdict 가 모름 줄만 덮는다)
}
const GRADE_ALT_MARK = /성적\s?기준\s?(?:과|와)?\s?(?:[^.]{0,30}?\s)?중\s?택\s?(?:1|일|하나)|(?:또는|이거나)\s?(?:학업\s?)?성적/;

/* 공고 하나에 대한 적합도 **내역**. 카드가 "요건 6개 중 4개 충족"을 띄우려면 숫자가 필요하다. */
function fitDetail(sch, p) {
  const parseLine = PR.parseLine;
  const lines = (sch && sch.eligibilityLines) || [];
  /* 🔴 대학원 전용 줄은 **분모에서도 뺀다** — 건너뛰기만 하면 학부생에게 무관한 줄이
     '확인 필요'로 남아 점수를 깎는다(가톨릭대 동문장학금이 50%로 떨어졌다). */
  /* 🔴 **화면 5줄 상한을 점수에 적용하면 안 된다** (2026-08-24 개발자 지적으로 발견).
     화면은 5줄만 보여 주는데 점수도 그 5줄만 세고 있었다. 그래서 삼일장학회(중앙대)는
     요건이 **9개**인데 5개만 맞으면 '요건 5개 중 5개 충족 · 100%'가 떴다 —
     확인조차 안 한 요건 4개가 점수에서 통째로 빠진 것이다(실측 15건 · 23줄).
     점수는 `all: true`로 **전부** 세고, 화면에 몇 줄을 띄우는지는 따로 정한다. */
  const allItems = requirementLines(sch, lines, { withMeta: true, all: true });
  /* 표의 한 칸만 분모에서 뺀다 — 대상을 말하는 문장은 학위 축이 판정한다(핵심-4) */
  const allItems0 = allItems.filter((it) => PR.gradTarget(it.text) !== 'label');
  /* ※ 곁말로 들어온 '…는 신청 가능' 예외(aside)는 요건이 아니라 참고다 — 분모에서 뺀다(2026-10-15 · requirementLines aside) */
  const items = allItems0.filter((it) => !it.aside);
  /* 🔴 **자격 줄이 없어도 구조화 조건(성적·구간·계열·특별자격…)이 있으면 그것이 요건이다** (2026-10-15 카드 전수 — 국가장학금 Ⅰ유형이
     성적·구간을 다 맞히고도 배지는 '자격 미확인'이었다). 판정은 evaluate 한 곳을 그대로 부른다(규칙을 베끼지 않는다) —
     `__structuredOnly` 가 evaluate 의 fitDetail 되부름을 막는다(안 막으면 서로 부르다 끝나지 않는다). */
  if (!items.length) {
    const e = (sch && sch.eligibility) || {};
    const keys = ['minGpa', 'maxBracket', 'years', 'freshmanOnly', 'tracks', 'flagsAny', 'seoulOnly', 'needCert', 'exchange'].filter((k) => e[k] != null);
    if (keys.length && p) {
      const r = evaluate({ ...sch, __structuredOnly: true }, p);
      const total = keys.length;
      /* 미달 사유는 evaluate 가 따로 모아 준 `failed` 다 — reasons 에는 통과 문장도 섞여 있어 마지막 줄을 집으면 「소득 요건 충족」이 미달 사유가 된다(리뷰 2026-10-15) */
      const failed = r.failed || [];
      const met = Math.max(0, total - failed.length - r.missing.length);
      if (r.status === 'ineligible') return { pct: FIT_MIN, unread: false, met, total, unknown: Math.min(total - met, r.missing.length), fails: failed };
      if (r.missing.length) return { pct: FIT_UNREAD, unread: true, met, total, unknown: r.missing.length, fails: [] };
      return { pct: FIT_MAX, unread: false, met: total, total, unknown: 0, fails: [] };
    }
    return { pct: FIT_UNREAD, unread: true, met: 0, total: 0, unknown: 0, fails: [] };
  }

  /* 🔴 대학원 전용 판정은 **학위 축**(parse-requirements 의 parseDegree)이 한다 — 2026-09-12.
     여기 있던 '대학원 전용이면 통째로 미달' 갈래는 지웠다. 그 갈래는 축이 없던 시절의 우회였고,
     축이 생기면서 같은 일을 두 곳이 하게 됐다(이 저장소가 반복해 겪은 '규칙 두 벌' 사고).
     축으로 옮기면서 그 갈래가 들고 있던 방어도 제자리를 찾았다:
       · 뜻이 반대인 줄(`대학원생 지원 불가`) → parseDegree 가 말끝을 보고 뒤집는다.
       · 여러 장학금이 묶인 공고 → 아래 `multi` 가 이미 fails 를 안 쌓는다(설계 조건 ⑧).
       · 학부를 함께 말한 줄 → 축이 'both' 로 읽어 충족이다.
     실측(2026-09-12): 학위를 말하는 자격 줄 157 중 이 축이 잡던 것은 7줄뿐이었다. */

  /* 🔴 **이미 뽑아 둔 제외 줄을 그대로 판정한다** (2026-08-30 전수 대조에서 발견).
     예전에는 제외 목록까지 `requirementLines(onlyExclude)` 에 밀어 넣었는데, 그 함수는
     **자격 줄에 섞여 있는 제외를 찾아내는 용도**(절 경계로 가른다)라 이미 갈라 놓은
     목록은 오히려 흘린다 — 실측: 정읍시민장학재단 제외 5줄 → 판정 대상 **0줄**,
     건국대 6줄 → **0줄**. 제외 조항이 사실상 한 번도 안 걸리고 있었다.
     (게다가 한 줄짜리 제외가 **절 머리글로 읽혀** 그 다음 자격 줄이 제외로 넘어가기도 했다.)
     둘을 합치되 출처를 나눈다: 발췌기가 제외 절에서 뽑아 둔 것 + 자격 줄에 섞여 있던 것. */
  const exLines = [...new Set([
    ...((sch && sch.eligibilityExcludes) || []).map((x) => String(x || '').trim()).filter(Boolean),
    ...requirementLines(sch, lines, { onlyExclude: true }),
  ])];
  /* 여러 장학금이 묶인 공고는 0%를 내지 않는다(설계 조건 ⑧) — 하나에 미달해도 다른 것에 지원한다 */
  const multi = !!(sch && sch.cardRead && sch.cardRead.multi) || items.some((it) => PR.MULTI_PROGRAM.test(PR.untag(it.text)));   // 유료 읽기는 묶음 이름표 줄을 떼므로 그 판정(multi)을 그대로 받는다(리뷰 I1 — 안 받으면 한 종의 요건으로 미달)

  const ctx = noticeCtx(sch);

  const fails = [];
  let met = 0, unknown = 0, total = 0, metMain = 0;   // metMain — 제외 조항 통과를 뺀, 자격 줄에서 맞힌 수(아래 '모른다' 판정용)
  let groupUnknown = false;          // 반드시 충족할 줄 가운데 '이미 해 온 활동으로 정한 무리'(parse-requirements ACTIVITY_GROUP)를 판정 못 했나 — 아래 '모른다' 판정용
  const groups = new Map();          // 선택지 묶음 → 그 안에서 하나라도 충족했나
  /* 🔴 줄이 아니라 **조건**을 센다 (2026-10-29 개발자 "적합도는 퍼센트로 — 나름의 세세한 기준이 있으면").
     한 줄에 조건이 여럿이면(`직전학기 12학점 이상 이수 및 평점 3.0 이상인 재학생` = 학점·성적·재학 셋) 그 수만큼 무게를 준다 —
     판정은 그대로 lineVerdict 한 곳(조건 전부가 맞아야 ✓)이고, 무게만 달라진다. 예전엔 요건 1~2줄 공고가 절반이라 퍼센트가
     95·50·33 몇 가지로만 떨어졌다(외대 표본 31건 실측). 조건을 못 읽은 줄은 1 로 센다 · 표의 구간(bracketTable)은 판정과 같이 뺀다 */
  const weightOf = (text) => Math.max(1, parseLine(PR.untag(text), false).conds.filter((c) => !(ctx.bracketTable && c.kind === 'bracket')).length);
  for (const it of items) {
    /* 5·6년제 학과만의 갈래 줄은 그 학제가 아닌 학생의 분모에 넣지 않는다(lineVerdict 가 '모름'으로 두는 줄 — 넣으면 본 갈래로 되는 학생의 적합도가 깎인다 · 리뷰: 인재림 64% → 40%) */
    if (p && LONG_PROGRAM_SCOPE.test(PR.untag(it.text)) && !programLength(p).longProgram) continue;
    const d = {};
    const lv = lineVerdict(it.text, p, false, ctx, d);
    const verdict = lv === 'no' ? 'fail' : lv === 'ok' ? 'pass' : 'unknown';
    if (verdict === 'unknown' && !(it.group > 0) && PR.ACTIVITY_GROUP.test(PR.untag(it.text))) groupUnknown = true;   // 택1 갈래 안의 줄은 다른 갈래가 맞으면 된다 — 세지 않는다
    if (it.group > 0) {
      const g = groups.get(it.group) || { any: false };
      if (verdict === 'pass') g.any = true;
      groups.set(it.group, g);
      continue;
    }
    const w = d.total || weightOf(it.text);
    total += w;
    if (verdict === 'pass') { met += w; metMain += w; }
    else if (verdict === 'fail' && !multi) fails.push(it.text);
    /* 🔴 '모름' 줄 안의 맞은 조건에 부분 점수를 주지 않는다 — 줘 봤더니 `○○대학 재학생`(학교 모름 · 재학 맞음)이 서울 학생에게
       '충족'으로 뒤집혔다(관문 「학교 위치는 모른다」가 잡았다 · 2026-10-29). 줄의 열쇠 조건을 모르면 그 줄은 통째로 모른다 */
    else unknown += w;
  }
  /* 선택지 묶음은 통째로 요건 1개로 센다 — 하나만 만족하면 충족이다(설계 조건 ⑤) */
  for (const [, g] of groups) { total += 1; if (g.any) { met += 1; metMain += 1; } else unknown += 1; }

  /* 제외 조항에 걸리면 미달과 같다 · 🔴 걸리지 않음을 **확인한** 제외 조항은 충족한 요건 하나로 센다 (2026-10-29 같은 지시 — 학생이 통과한 조건을
     점수에 넣지 않던 자리) · 판정 못 한 제외 조항은 세지 않는다(모르는 것을 분모에 넣어 깎지 않는다 — '틀린 안심'도 '틀린 미달'도 아니다) */
  for (const line of exLines) {
    if (HEADCOUNT_RULE.test(line) && !/제외|불가/.test(line)) continue;
    const { conds } = parseLine(line, true);
    let passed = 0, failed = false;
    for (const c of conds) {
      if (c.conf !== PR.HIGH) continue;
      if (ctx.bracketTable && c.kind === 'bracket') continue;
      /* 유료 읽기의 제외 줄 가운데 **장학금 수혜자 줄**(「통영시 … 장학금 4회 이상 수혜자」「지역대학생 장학금 수혜자」)은 장학금 이름 속 낱말이 엉뚱한 축으로 읽힌다
         (「지역대학생」→ 학교 '지역대') — 그 줄은 학적·학위·학교 종류·학년·결격 처지·타 장학금 축만 센다. 그 밖의 제외 줄(「외국인 유학생」「예체능 계열」)은 무료 길과 똑같이 판정한다
         (리뷰 I2 — 전부 좁혔더니 진짜 제외 대상이 「적합도 95%」였다) */
      if (sch && sch.cardRead && CARD_BENEFICIARY_LINE.test(line) && !CARD_EXCLUDE_KINDS.has(c.kind)) continue;
      const v = judgeCond(c, p, ctx);
      if (v === 'fail' && !multi) { fails.push(line); failed = true; }
      else if (v === 'pass') passed += 1;
    }
    if (!failed && passed) { total += 1; met += 1; }
  }
  /* 미달이어도 0이 아니라 FIT_MIN — 파싱이 틀렸을 가능성을 남긴다(위 FIT_MIN 주석) */
  if (fails.length) return { pct: FIT_MIN, unread: false, met, total, unknown, fails };
  /* 🔴 **층2의 「누가·성적」 칸이 통째로 버려지고 거주 줄만 남았으면 '모른다'** (2026-11-13 · 병합 리뷰 wrongx — 선조치 후 보고).
     강서구장학회 「구민한마음 4년 장학금」은 `2022 ~ 2026년 선발 구민한마음 4년 장학생 8명`(이미 뽑힌 장학생만) · 성적 3.5/4.5 를 요구하는데,
     두 칸의 줄이 요건으로 못 읽혀 버려지고 `강서구에 1년 이상 계속 거주` 한 줄만 남아 거주 기간 ✓ 하나로 「적합도 95%」였다(진주시청 특기장학생 —
     핵심 요건 '분야 재능'이 버려진 채 95% · 틀린 안심). 거주 줄은 **어디에 사는가**만 말한다 — 그것 하나로 '받을 수 있다'를 말하지 않는다.
     ⚠️ 리뷰가 낸 두 안 중 **덜 넓은 쪽**이다: 버린 줄 수를 모든 공고의 분모에 '모름'으로 넣는 안은 층1 공고에서 잡음 줄(일정·서류·배점)까지
        분모에 넣어 멀쩡한 적합도를 깎는다. 층2 는 재단이 칸을 나눠 적어 '누가' 칸을 가려낼 수 있고, 칸 줄이 하나라도 살아남으면 이 규칙은 쉰다.
     ✕ 는 위에서 이미 냈다 — 여기는 ✓ 를 '모름'으로 낮추기만 한다 */
  const core = (sch && sch.sourceKind === 'kosaf' && sch.kosafCoreLines) || [];
  if (core.length && !requirementLines(sch, core, { all: true }).length
      && items.every((it) => { const cs = parseLine(PR.untag(it.text), false).conds; return cs.length && cs.every((c) => c.kind === 'residence'); })) {
    return { pct: FIT_UNREAD, unread: true, met, total, unknown, fails: [] };
  }
  /* 🔴 **「누가」 칸(특정자격)의 줄이 전부 버려졌으면 성적 칸이 살아도 '모른다'** (2026-11-13 · 1회차 수리) — 위 규칙은 성적 칸 줄이 하나라도 살면 쉬어서,
     구민한마음 4년 장학금(`2022 ~ 2026년 선발 구민한마음 4년 장학생 8명` — 이미 뽑힌 8명만)이 성적·거주 ✓ 로 「적합도 80%」였다(틀린 안심).
     누가 받는지를 적은 칸을 하나도 못 읽었으면 그 공고의 대상을 모른다 — ✕ 는 위에서 이미 냈다 · 여기는 ✓ 를 '모름'으로 낮추기만 한다 */
  const who = (sch && sch.sourceKind === 'kosaf' && sch.kosafWhoLines) || [];
  if (who.length && !requirementLines(sch, who, { all: true }).length) return { pct: FIT_UNREAD, unread: true, met, total, unknown, fails: [] };
  /* 🔴 **이미 해 온 활동으로 정한 무리를 판정 못 했으면 '모른다'** (2026-11-23 · 층2 서울미래인재재단 「서울선순환인재 장학금」 — 선조치 후 보고).
     특정자격 칸이 `2025년 11월 ~ 2026년 10월까지 8개월 이상 활동한 서울런 멘토`(공고문 「① 필수 지원자격」 · 「①~② 항목 모두 충족하는 자」)와
     `서울 소재 대학교 재학 학부생 …` 둘인데, 앞 줄이 화면에서 빠져(REQ_SIGNAL) 뒷줄 ✓ 와 제외 칸 통과만으로 서울 학생 누구에게나 「적합도 95%」였다 —
     「누가」 칸 줄이 하나 살아 있어 위 규칙이 쉬었다. 줄을 살려도 모름 1 이라 75% 다 — 그 무리가 아닌 학생(거의 모두)에게 높은 숫자는 틀린 안심이다.
     무리에 드는지는 프로필로도 처지 질문으로도 모른다(parse-requirements ACTIVITY_GROUP · ACHIEVE_PARTS 가 딸린 조건의 ✓ 도 막는다).
     ✕ 는 위에서 이미 냈다 · 여기는 ✓ 를 '모름'으로 낮추기만 한다 · 택1 갈래 안의 무리 줄(groupUnknown 이 안 센다)·여러 장학금 묶음(multi — 그 무리는 한 종의 대상일 수 있다)은 쉰다 · 층1·활동 공고도 같다 */
  if (groupUnknown && !multi) return { pct: FIT_UNREAD, unread: true, met, total, unknown, fails: [] };
  /* 🔴 **하나도 판정하지 못했으면 '적합'이 아니라 '모른다'** (2026-09-21).
     예전에는 `fails` 가 비면 곧바로 적합이라, 요건을 **0개 판정**하고도 카드가 '적합'이라고
     말했다. 실측으로 걸린 것: 울산 남구 장학금(`남구에 주민등록`)과 전남 장학금
     (`전남광주통합특별시에 주소`)이 **강서구 사는 학생에게 적합**으로 떴다 — 요건 3개 중
     met 0, 3개 전부 '모른다'였는데도 그랬다.
     거주 요건은 일부러 'fail' 을 안 내는 자리가 많다(시·도 불일치·예외 문구 — 틀린 미달이
     못 받는 것보다 나쁘므로). 그 관대함이 여기서 **'틀린 안심'으로 뒤집히고 있었다.**
     🔴 `unread` 로 낸다 — 위 `!items.length` 와 뜻이 같다("우리는 이 공고의 자격을 모른다").
        화면은 이미 그 값을 '자격 미확인' 배지로 그리고 퍼센트도 FIT_UNREAD 로 맞춘다.
        여기서 내지 않고 app.js 에서 따로 판정하면 **퍼센트와 배지가 다른 말을 한다**
        (감사의 '일관성 축'이 보는 것이 그것이다).
     ⚠️ `total === 0` 은 위에서 이미 걸러졌고, 하나라도 맞힌 공고는 그대로 지나간다.
     🔴 **자격 줄**에서 하나는 맞혀야 한다(metMain) — 제외 조항 통과(`사이버대 제외` 에 걸리지 않음)만으로는 '모른다'를 벗어나지 않는다.
        안 그러면 자격 줄 넷을 하나도 못 읽은 공고가 「20%」로 뜬다 — 가짜 숫자다(2026-11-02 · 산청양수·고창군장학재단 실측). */
  /* 석사·박사 칸만 있고 학부생 이야기가 한 줄도 없으면 대학원 공고일 수 있다 — 남은 줄(국적)만으로 높은 적합도를 내지 않는다(12-10 리뷰 · 틀린 안심) */
  if (allItems.some((it) => PR.gradTarget(it.text) === 'label' && /^\s*[(（]?\s*[석박]/.test(PR.untag(it.text)))
    && !lines.some((t) => PR.gradTarget(t) !== 'label' && /학부|학사|대학생|대학(?!원)|재학생|\d\s*학년/.test(t))) return { pct: FIT_UNREAD, unread: true, met, total, unknown, fails: [] };
  if (total > 0 && metMain === 0) return { pct: FIT_UNREAD, unread: true, met, total, unknown, fails: [] };
  const pct = total ? Math.round((met / total) * 100) : FIT_UNREAD;
  return { pct: Math.min(FIT_MAX, Math.max(FIT_FLOOR, pct)), unread: false, met, total, unknown, fails: [] };
}

function fitScore(sch, result, p) {
  /* 구조화된 자격(eligibility)으로 이미 미달이 확정된 공고는 그대로 0 */
  if (result.status === 'ineligible') return 0;
  return fitDetail(sch, p).pct;
}

/* ── 기한도 자격도 모르는 정식 공고는 카드가 아니라 게시판 글로 (2026-11-15 · 개발자 결정 1 — 11-02 「학생 화면에 '모름'류 글자 없음」 계획) ──
   마감을 못 읽었고(deadline 없음) 자격도 못 읽은(fitDetail unread · 확정 미달 아님) 정식 등록 공고는 카드로 그릴 것이 제목뿐이다 —
   그래서 카드(홈·탐색·일괄 준비·도우미)에서 빼고 게시판 새 공고(제목+링크)로만 보인다(app.js registeredUrlMatcher 가 그 주소를 피드에서 안 뺀다).
   🔴 판정을 새로 만들지 않는다 — 미달은 evaluate, 못 읽음은 fitDetail 그대로(카드의 fitVerdict 'unread' 와 같은 갈래).
   🔴 화면(getMatches)·알림(notify-rules 「새 장학 공고」)이 **이 한 함수**를 쓴다 — 갈라지면 카드에 없는 공고를 알림이 운다.
   상시 제도(program)·층2(kosaf — 마감 빈 재단을 버리지 말 것)는 대상이 아니다. 찾기(findSch)·저장·신청 내역은 그대로 연다.
   known 은 이미 잰 { status, fd } — 같은 계산을 두 번 하지 않게(없으면 여기서 잰다) */
function feedOnlyFormal(sch, p, known) {
  if (!sch || !p || sch.program || sch.sourceKind === 'kosaf' || sch.deadline) return false;
  const status = (known && known.status) || evaluate(sch, p).status;
  if (status === 'ineligible') return false;
  const fd = (known && known.fd) || fitDetail(sch, p);
  return !!(fd && fd.unread);
}

/* 카드로 안 그리는 정식 공고(feedOnlyFormal)를 **게시판 새 공고 한 줄**로 바꾼다 (2026-11-16 리뷰 — 화면·알림이 갈라졌다).
   그 학교 게시판 글(feed — 이미 내 학교 것만 거른 목록)에 같은 주소가 없을 때만 싣는다(다른 게시판·재단 게시판에서 온 공고) · 있으면 그 글이 그 자리다.
   🔴 지어내지 않는다 — 제목·주소·날짜는 그 공고의 것 그대로(name·sourceUrl·listedAt).
   🔴 화면(app.js boardNoticesForMe)과 알림(notify-rules 「4. 실시간 공고」 — notify.js·sw.js 가 부른다)이 **이 한 함수**를 쓴다 —
      예전엔 app.js 에만 있어 화면엔 뜨는 줄을 알림이 영영 몰랐다(1번 규칙은 feedOnly 를 '4번이 맡는다'며 건너뛴다) */
function feedOnlyBoardRows(list, feed, p, now) {
  if (!p || !p.school) return [];
  const sameUrl = (a, b) => !!a && !!b && (a.startsWith(b) || b.startsWith(a));
  const urls = (feed || []).map((n) => String((n && n.url) || '')).filter(Boolean);
  return (list || []).filter((s) => s && s.sourceUrl && notStale(s, now) && feedOnlyFormal(s, p) && !urls.some((u) => sameUrl(u, String(s.sourceUrl))))
    .map((s) => ({ title: s.name, url: s.sourceUrl, school: (s.eligibility && s.eligibility.schoolOnly) || p.school, foundAt: s.listedAt || '' }));
}

/* 마감일을 확정하지 못한 공고(원문에 마감이 없거나 못 읽은 경우)는 dday가 '기한 원문 확인'이라
   목록에서 영영 사라지지 않는다 — 지난 학기 공고가 계속 떠 있는 문제가 있었다(2026-07-30 발견).
   그래서 등록일(listedAt)로부터 60일이 지나면 숨긴다. 실시간 공고의 60일 규칙과 같은 기준이다.
   마감이 있는 공고는 기존대로 '마감 + 30일' 규칙만 적용된다.
   **알림도 이 함수를 쓴다** — 화면에서 숨긴 공고를 알림으로 알리면 사용자는 눌러도 찾을 수 없다. */
const STALE_DAYS = 60;
function notStale(sch, now) {
  if (!sch || sch.deadline || !sch.listedAt) return true;
  const listed = new Date(sch.listedAt + 'T00:00:00');
  if (Number.isNaN(listed.getTime())) return true;
  const t = new Date(now || Date.now());
  const startOfToday = new Date(t.getFullYear(), t.getMonth(), t.getDate());
  return Math.round((startOfToday - listed) / 86400000) <= STALE_DAYS;
}

/* 여러 대학만 받는 공고 (2026-09-23 · 푸른등대 k-원전 — "2026년 기준 지원대상 대학(13개교)").
   `schoolsAny` 는 `"학교"` 또는 `"학교|캠퍼스"` 글자들이다 — 한 캠퍼스만 대상인 학교가 있다
   (경희대학교 국제캠퍼스 · 단국대학교 천안캠퍼스). 학교 이름은 data.js UNIVERSITIES 와 같은 글자.
   캠퍼스를 모르는 학생은 schoolOnly/campusOnly 와 같게 **보여 준다**(숨기면 캠퍼스 칸을 안 채운
   학생에게 영영 안 뜬다). */
function inSchoolsAny(e, p) {
  if (!e.schoolsAny) return true;
  if (!p || !p.school) return false;
  return e.schoolsAny.some((x) => {
    const [school, campus] = String(x).split('|');
    return school === p.school && (!campus || !p.campus || campus === p.campus);
  });
}

/* 학교·캠퍼스 한정 공고 걸러내기 — 다른 학교 공고가 목록·알림에 섞이지 않게 */
function scopedToProfile(list, p) {
  if (!p) return [];
  return (list || []).filter((s) => {
    const e = s.eligibility || {};
    if (e.schoolOnly && e.schoolOnly !== p.school) return false;
    if (e.campusOnly && p.campus && e.campusOnly !== p.campus) return false;
    if (!inSchoolsAny(e, p)) return false;
    return true;
  });
}

/* ---------------- 실시간 공고가 이 학생 것인가 ----------------
   화면(app.js)과 알림(notify-rules.js)이 **같은 함수**를 쓴다. 갈라지면 화면에 없는 공고를
   알림으로 알리게 된다(match-engine을 만든 이유와 같다). data.js는 서비스워커가 안 읽으므로
   분교 관련 판정은 반드시 여기 있어야 한다. */

/* 본교와 게시판을 함께 쓰는 분교 → 본교.
   연세 미래·고려 세종·동국 WISE·상명 천안은 자기 게시판이 따로 있어 여기 없다
   (그쪽은 공고의 school 이름이 이미 분교다). */
const SHARED_BOARD_BRANCH = {
  '한양대학교 ERICA캠퍼스': '한양대학교',
  '건국대학교 글로컬캠퍼스': '건국대학교',
  '홍익대학교 세종캠퍼스': '홍익대학교',
};

/* 제목 앞 [표시]로 캠퍼스를 가르는 게시판 — 한양대가 실제로 [서울]·[ERICA]를 붙인다.
   건국([교외]·[교내]·[국가])·홍익([단과대]·[재단명])의 대괄호는 캠퍼스가 아니라 분류라 넣지 않는다. */
const TITLE_CAMPUS = {
  '한양대학교': [
    [/^\s*[\[(]\s*서울\s*[\])]/, '한양대학교'],
    [/^\s*[\[(]\s*(ERICA|에리카)\s*[\])]/i, '한양대학교 ERICA캠퍼스'],
  ],
};

/* 제목이 캠퍼스를 밝혔으면 그 학교, 아니면 null */
function taggedSchool(n) {
  for (const [re, school] of TITLE_CAMPUS[n && n.school] || []) if (re.test(n.title || '')) return school;
  return null;
}

/* 🔴 지금 수집 중인 학교 — 이 목록 밖 학교의 실시간 공고는 **화면에서 내린다**
   (2026-09-02 개발자 지시: "경희대 외대 두 곳을 제외한 공고는 내려달라").

   🔴 **2026-09-05 갱신 — 이제 데이터에서도 뺀다** (개발자 지시: "수집 로봇들도 경희대
      외대 말고는 다 수집하지 않아도 돼"). 아래 옛 문단은 '화면에서만 내린다'고 적혀 있었는데
      더는 사실이 아니라 고쳐 둔다. 수집기 둘이 `dropUnserved()`(collector/publish-notices.mjs)로
      떨구고, 학교별 파일도 서비스 학교 것만 남는다.
      · 여기 이름을 도로 넣고 `schools.json`·`browser-targets.json` 의 `parked` 에서 학교를
        되살리면 **그날 수집부터 다시 담긴다**(설정은 지우지 않고 보관 중이다).
      · ⚠️ 다만 **옛 공고가 되돌아오지는 않는다** — `seen.json` 은 정리되지 않아 이미 본
        공고를 다시 담지 않는다. 어차피 실시간 공고는 60일 수명이라 곧 같은 상태가 된다.
      · 떨어진 공고가 사라진 것은 아니다: `collector/candidates.mjs` 의 검수 후보 장부에
        그대로 있다(2026-09-05 실측 173건 전량 확인).

   왜 내리나 — 2026-08-30에 수집을 이 두 곳으로 좁혔는데, 그 전에 받아 둔 다른 학교 공고가
   60일 수명이 다할 때까지 남아 있었다(마지막 수집일 2026-08-29). **갱신이 멈춘 목록**을
   계속 보여 주면 앱이 그 학교를 서비스하는 것처럼 보인다. 빈 화면은 이미 정직하게 말한다
   ("게시판 연결 전이거나 새 공고 없음") — 온보딩의 학교 목록은 그대로 둔다.

   🔴 이 판정은 화면(app.js)과 알림(sw.js·notify-rules.js)이 **같은 함수**로 본다.
      한쪽에만 두면 화면에서 내린 공고를 알림이 알리는 모순이 생긴다. */
/* 🔴 2026-09-29 갱신 — **44개교로 되살렸다** (개발자 지시: 대외활동·공모전 탭 + 인포 중심 피벗에 따라
      "제외시킨 학교를 모두 살려"). 아래 옛 문단들은 두 곳으로 좁혔던 경위라 그대로 둔다.
      🔴 이 목록은 `collector/schools.json` 의 학교와 **같아야 한다** — 브라우저에서는 그 파일을
         읽을 수 없어 여기 한 번 더 적는 것이고, 갈라지면 로봇은 모으는데 앱은 숨긴다
         (관문 test-collector 「화면이 보여 주는 학교 = 로봇이 수집하는 학교」·「수집망 복원」).
      ⚠️ 정식 등록(자격 진단·양식) 범위는 이 목록이 아니라 collector/auto-register-config.json 이 정한다 —
         2026-09-29 저녁부터 빈 배열(= 수집 학교 전부)이고, 좁히는 것은 개발자 지시 때만. */
const SERVED_SCHOOLS = ['경희대학교', '한국외국어대학교', '서울대학교', '연세대학교', '연세대학교 미래캠퍼스', '고려대학교',
  '고려대학교 세종캠퍼스', '서강대학교', '성균관대학교', '한양대학교', '중앙대학교', '서울시립대학교', '건국대학교', '동국대학교',
  '동국대학교 WISE캠퍼스', '홍익대학교', '숙명여자대학교', '광운대학교', '명지대학교', '상명대학교', '가천대학교', '아주대학교', '국민대학교',
  '숭실대학교', '세종대학교', '이화여자대학교', '인하대학교', '부산대학교', '가톨릭대학교', '한국항공대학교', '경기대학교', '서울과학기술대학교',
  '계명대학교', '서울교육대학교', '한국방송통신대학교', '경북대학교', '영남대학교', '전북대학교', '충남대학교', '전남대학교', '조선대학교',
  '충북대학교', '부경대학교', '강원대학교', '성신여자대학교'];

/* 🔴 **공고가 교내인가 교외인가 — 규칙은 여기 하나다** (2026-09-18).
   원래 `collector/auto-register.mjs` 안에만 있었는데, 앱 화면(실시간 공고 카드)도 같은 말을
   해야 해서 공용 파일로 옮겼다. 🔴 **베끼지 말 것** — 갈라지면 같은 공고가 목록에서는 '교외',
   실시간 구역에서는 '교내'로 뜬다(그게 이 수리 전의 모습이었다: 한국외대 실시간 27건 중
   26건이 제목에 `[교외]` 라고 적혀 있는데 카드는 전부 `교내 공고` 였다).

   **교내는 증거가 있을 때만**이다 — 제목에 `교내` 라고 적혀 있을 때.
   🔴 낱말 목록을 늘려 **교외**를 찾으려 하지 말 것: 제목에 재단 이름이 안 드러나는 전국 사업
   (`푸른등대 …`, `[공통][국가근로] …`)이 통째로 교내가 된다(2026-09-18 실측 19건 중 17건).

   🔴 **`교내` 뒤에 `외` 가 오면 교내가 아니다** — `교내외`·`교내·외`·`교내•외` 는 **둘 다**를
   뜻하는 말이라 교내로 읽으면 안 된다. 처음엔 이 함정 때문에 `[교내]` 대괄호 표식만 봤는데,
   그러면 게시판이 대괄호 없이 쓰는 진짜 교내 공고를 통째로 놓친다 — 실측(notices.json 120판):
   제목에 `교내` 가 든 31건 중 **12건만** 잡히고, `[교내근로-인문캠퍼스] … 국가근로장학생`,
   `대학원 교내 특별 장학금`, `[입학처] … 교내 근로장학생 모집` 19건이 '교외'로 떨어졌다.
   그래서 **넓히되 `외` 가 붙는 꼴만 뺀다.** ⚠️ `교내 및 교외 …` 처럼 사이에 낱말이 있으면
   교내로 본다 — 둘 다인 공고이고, 게시판이 앞세운 말이 교내다.
   2026-11-26 — `교내/교외`·`교내·교외`·`교내 / 교외` 도 둘 다라는 뜻이라 뺀다(한국외대 글로벌캠퍼스 「… 국가근로 장학생 모집 안내(교내/교외)」 가 교내 칸에 떴다 — verify-explore-sort 가 잡았다).
   리뷰 3차(M1) — 쉼표로 늘어놓은 `(교내, 교외)` 도 둘 다다(가천대 「일반(교내, 교외) 국가근로장학생」). 쉼표는 **`교외` 앞에서만** 둘 다로 읽는다.
   리뷰 4차(M2) — `외` 뒤에 `국` 이 오면 `외국어·외국인` 이라는 딴 낱말이라 교내 그대로(조선대 「교내 외국어 JUMP 장학생」이 교외로 보였다) · `교내/외`·`교내 / 외부` 는 둘 다 · 한글 가운뎃점 `ㆍ`(U+318D)도 구분 기호 */
const NOTICE_CAMPUS_MARK = /교내(?![·•‧・ㆍ\s\/]*외(?!국)|[·•‧・ㆍ\s\/,]*교외)/;

/* 🔴 **학교가 스스로 운영하는 장학 제도 이름** (2026-09-20 개발자 지시 —
   *"그 셋이 대체 왜 교외에 있었는지 모르겠으며 교내로 바꾸고 재발하지 않도록 해줘"*).

   왜 필요한가: 위 표식 규칙은 **제목에 `교내` 라고 적혀 있을 때만** 교내라고 부른다. 그런데
   학교가 제 장학금을 올릴 때는 그 글자를 안 쓴다 — 제 게시판이니 굳이 적을 이유가 없다.
   그래서 경희대 교내 장학 넷이 전부 '교외'로 떨어져 있었다.
   실제로 확인해 봤더니 게시판에도 근거가 없다(2026-09-20 직접 열람):
     · 게시판은 `BMSR00040` 하나뿐 — 교내·교외를 가르는 게시판이 따로 없다.
     · 목록의 분류 칸은 `공통/서울/국제` = **캠퍼스**이고, 작성자는 전부 `(○○)학생지원센터`다.
     · `[공통]` 표식은 교외인 `[공통] 두을장학재단 제29기 …` 도 달고 있어 신호가 못 된다.
   → 제목·게시판으로는 **가를 수 없다.** 가를 수 있는 것은 원문뿐이고, 원문은 한 번 읽으면
     그 제도가 사라질 때까지 유효하다(매 학기 같은 이름으로 다시 올라온다). 그래서 여기에 적는다.

   🔴 **원문을 읽어 확인한 것만 적는다 — 그럴듯해서 적지 않는다**(운영 원칙 8-1).
      확인한 내용은 `docs/designs/on-campus-programs.md` 에 공고 주소·날짜와 함께 남긴다.
   🔴 **학교별이다.** 같은 낱말이라도 다른 학교 공고에는 안 쓴다 — `우정장학` 은 경희대의 제도지만
      다른 학교 게시판의 `우정…` 은 외부 재단일 수 있다.
   ⚠️ 이 표를 '교외를 찾는' 쪽으로 뒤집지 말 것 — 2026-09-18에 실패한 방식이 그거다. */
const OWN_PROGRAMS = {
  // 경희대학교 — 2026-09-20 공고 원문·첨부 공지문으로 확인 (news.khu.ac.kr BMSR00040)
  '경희대학교': [
    '반영장학',        // 첨부 공지문: 대외협력처 대외협력팀이 접수·심사·지급(ysy922@khu.ac.kr), 외부 재단 없음
    '우정장학',        // 위 공지문이 "본 장학에 선발된 학생은 우정장학(학업장려금) 수혜 불가"로 제 제도끼리 배타를 건다
    '경희꿈도전장학',  // 첨부 계획(안): 지도교수 추천서·교내 심사 2단계·"경희정신 구현" 도전분야
    '점프장학',        // 2026-09-23 본문 이미지: "단과대학 장학예산에 따라" 지급 · "교내 장학 공통 자격 요건" · INFO21 신청
  ],
};

/* 공고가 교내인가 교외인가. `school` 은 그 공고를 올린 학교(모르면 생략) — 위 표가 학교별이라 필요하다. */
function noticeKind(title, school, learned) {
  const t = String(title || '');
  if (NOTICE_CAMPUS_MARK.test(t)) return '교내';
  if ((OWN_PROGRAMS[school] || []).some((p) => t.includes(p))) return '교내';
  /* 로봇이 원문 증거로 배운 제도 이름(collector/own-programs.json · 2026-09-30) — 등록 단계에서만 넘어온다.
     앱 화면은 이 인자를 넘기지 않으므로 고정 표만 본다(파일을 받지 않는다). */
  if (learned && Array.isArray(learned[school]) && learned[school].some((p) => p && t.includes(p.name || p))) return '교내';
  return '교외';
}

function noticeForProfile(n, p) {
  if (!p || !p.school || !n) return false;
  const tagged = taggedSchool(n);
  const school = tagged || n.school;
  if (SERVED_SCHOOLS.indexOf(school) < 0) return false;
  if (school === p.school) return !(n.campus && p.campus && n.campus !== p.campus);
  // 공용 게시판의 공고 — 제목이 캠퍼스를 밝히지 않은 것만 분교 학생에게도 보여 준다
  if (!tagged && !n.campus && SHARED_BOARD_BRANCH[p.school] === school) return true;
  return false;
}

/* 대외활동·공모전 글이 이 학생에게 보이는가 (2026-09-25 · 노션 UI-34).
   학교가 적힌 글은 **장학 피드와 같은 잣대**(noticeForProfile — 서비스 학교·캠퍼스)로 보고,
   학교가 빈 글은 전국 공통이라 누구에게나 보인다. 판정을 app.js 에 새로 만들지 않는다 —
   여기 두어야 학교 범위 규칙이 바뀔 때 두 피드가 같이 움직인다. */
function activityForProfile(n, p) {
  if (!p || !p.school || !n) return false;
  if (!n.school) return true;
  return noticeForProfile(n, p);
}

/* ---------------- 공고의 자격 요건을 짧게 정리하고 프로필과 대조 ----------------
   원문을 통째로 붙이면 ※ 부연설명까지 섞여 지저분하다(2026-08-02 개발자 지적).
   여기서는 **요건 줄만 골라 다듬어** '1) 4년제 대학생 2) 한부모 가정'처럼 짧게 만든다.
   다듬기는 표기 정리일 뿐 내용을 지어내지 않는다 — 원문에 없는 요건은 절대 만들지 않는다. */

/* 요건이 아니라 부연·안내·다른 항목인 줄 (버린다).
   자격 블록 안에는 선발인원·금액·수여식 같은 줄이 섞여 들어오는데, 이것들이 자리를 차지하면
   정작 중요한 요건이 뒤로 밀려 잘린다(2026-08-02 유흥수 장학금 사례). */
/* ── '이 줄이 지원 자격인가'를 묻는 단 하나의 잣대 (2026-08-23 개발자 지시로 신설) ──

   개발자가 **네 번째로** 같은 것을 지적했다: 마일리지 산정기간·추천기한 같은 것이
   지원 자격으로 뜬다. 그리고 이렇게 물었다 — **"왜 자꾸 재발하는거지?"**

   원인은 셋인데 셋 다 구조였다:
     ① 막는 방식이 **열거형**이었다. 잡음을 이름 대서 버리는 목록(REQ_NOISE)이라,
        게시판·재단마다 새 표현이 나오면 그때마다 목록이 한 칸 모자란다. 끝이 없다.
     ② 통과 조건이 **덩어리 단위**였다. "이 공고의 자격 줄 중 하나라도 요건 신호가
        있으면 통과"라서, 좋은 줄 다섯에 잡음 한 줄이 얹혀 같이 나갔다.
     ③ **아무도 세지 않았다.** 잡음을 발견하는 일이 개발자 눈에 맡겨져 있었다.

   그래서 이번엔 **통과 조건을 뒤집는다.** 버릴 것을 열거하는 대신,
   **줄마다 '요건임'을 증명해야 화면에 나간다.** 증명하지 못하면 안 보여 준다 —
   이 저장소의 '모른다고 말하는 것이 틀리게 말하는 것보다 낫다'와 같은 방향이다.

   🔴 이 잣대는 **여기 한 곳에만** 둔다. 예전엔 collector/eligibility-ai.mjs 와
   verify/eligibility-report.mjs 에 같은 정규식이 복사돼 있었고, 정작 화면으로 나가는
   문인 이 파일에는 없었다 — 그래서 앱이 무엇을 내보내는지 아무도 검사하지 않았다. */
/* '누구는 신청할 수 있다' 꼴 — REQ_SIGNAL 과 ※ 곁말 관문이 **같은 것**을 본다.
   두 곳에 따로 적으면 한쪽만 고쳐져 갈라진다(이 저장소가 반복해 겪은 실패). */
const AFFIRM_ELIG = /(자|학생|생)[는은도만이가]?\s?[^.]{0,25}(신청|지원|참여|응모|수혜|선발)\s?(이|가)?\s?(가능|할\s?수\s?있)/;

const REQ_SIGNAL = new RegExp([
  /* ① 자격을 이루는 낱말 — 학적·성적·소득·특별자격·지역 */
  '재학|휴학|복학|신입|편입|졸업|\\d\\s?학년|학부생|대학생|대학원생',
  '성적|평점|학점|분위|구간|소득|수급|차상위|기초생활',
  '한부모|다자녀|자녀|유공|보훈|장애|다문화|북한이탈|새터민',
  /* `주민등록을 두고 있어야 함`·`주민등록이 되어 있는 학생`·`주민등록상 주소를 둔` (2026-11-07 · 영광군미래교육재단: 보호자 거주 요건이 이 신호가 없어 화면에서 통째로
     버려지고 서울 학생에게 「적합 83%」가 떴다 — 실측 22줄이 같은 꼴). **토씨가 붙은 꼴만**(`주민등록상·을·이·지·주소`) — 서류 이름(주민등록등본·표 등본·사실증명·번호)은 토씨 없이 와서 안 걸린다(리뷰) */
  '거주|주소를?\\s?두|주민등록(?:상|을|이|지|\\s?주소)|출신|국적|미혼|기혼|만\\s?\\d+\\s?세',
  /* 대외활동·공모전·청년정책 공고가 대상을 쓰는 말 (2026-10-01) — 나이 범위(`만 19~34세`·`19~39세`) · 청년 · 대학(원)생 · 국민.
     이것이 없어 `참가자격 : 만 19~34세 대한민국 국민` 같은 줄이 판정 전에 통째로 버려졌다(실측: 활동 글 자격 줄 41건 중 판정 3건). */
  '\\d{1,2}\\s?세?\\s?[~∼～\\-]\\s?(?:만\\s?)?\\d{2}\\s?세|청년|대학\\(원\\)생|대한민국\\s?국민',
  /* `누구나`·`대상 제한없음` (2026-10-03) — 공모전 대상은 대개 이 말뿐이다. 판정은 parse-requirements parseOpen 이 **다른 요구가 없을 때만** 충족으로 한다 */
  '누구나|(?:대상|자격|연령|나이)\\s*[:：]?\\s*제한\\s?없음',
  /* `서울시민(성인)` · `18세 이상 성인` (2026-10-04 · 대외활동 표본) — '만' 없는 나이 문턱 · 시민·도민·성인·일반인. 자격 문장이 있는데 화면에서 걸러졌다 */
  '\\d{1,2}\\s?세\\s?(?:이상|이하|미만)|(?:시|도|구|군)민(?:\\s|\\(|$|으로|이면|인)|성인|일반인',
  '(?:시\\s?[·ㆍ]\\s?군|시군|지역)\\s*(?:주민\\s*)?대상',   // `기존 전라남도 22개 시·군 대상` (2026-10-04)
  '에\\s?한하며|에\\s?한함|[를을]\\s?대상으로\\s?(?:운영|모집|하는|한)',   // `공연단체에 한하며` · `공연단체를 대상으로 운영` — 신청 주체 조건(2026-10-04 · 무대기술인턴십이 95% 로 떴다)
  /* ② 한국어 공고가 '누가 받는가'를 쓰는 **일반형**. ①만으로는 좁아서
        `전남 목포 소재 고등 및 중등 과정을 마친 자`·`수여식에 참석할 수 있는 학생`처럼
        낱말이 안 걸리는 진짜 요건이 잘려 나갔다(회귀가 잡았다).
        이 꼴은 거의 언제나 '자격이 있는 사람'을 가리킨다. */
  '(자|학생|사람|대상자|(?<!\\d\\s?)분)\\s*[)）]?\\s*$',          // …인 자 / …한 학생 / …가능한 분 (으로 끝난다) — 봉사·활동 글은 존댓말 「분」으로 사람을 가리킨다(관악서울대 치과병원 · 2026-10-28) · `30분`(시간)은 아니다
  '수\\s?있는\\s?(자|학생|사람|분)',
  /* 대외활동·공모전이 사람을 가리키는 끝말 (2026-11-17 리뷰 실측 — 화면에서 숨겨진 진짜 자격 줄): `… 전·현직 전문가` · `창업 인큐베이팅 경험자(3년), … 기술·경영 전문가` ·
     `사업자등록을 완료한 개인 또는 단체` · `(예비)창업자`. 🔴 줄 **끝**에서만 — 줄 가운데의 `전문가 멘토링` 같은 혜택 말은 아니다 */
  '(?:전문가|경험자|(?:예비\\s?)?창업자|개인\\s?(?:및|또는|·)\\s?(?:단체|기업|팀))\\s*[)）]?\\s*$',                    // …할 수 있는 학생 / …할 수 있는 분
  '(마친|가진|이수한|합격한|해당하는|갖춘)\\s?자',
  /* 이미 해 온 활동으로 정한 무리 — `2025년 11월 ~ 2026년 10월까지 8개월 이상 활동한 서울런 멘토` (2026-11-23 · 층2 서울선순환인재 장학금의 「① 필수 지원자격」).
     끝말 「멘토」를 사람으로 못 봐 이 줄이 화면·분모에서 통째로 빠지고, 남은 서울 소재 줄 ✓ 로 서울 학생 누구에게나 95% 였다. 꼴은 parse-requirements ACTIVITY_GROUP 한 곳(fitDetail 이 같은 것을 본다) */
  PR.ACTIVITY_GROUP.source,
  '이상인?\\s?자|이하의?\\s?(해당\\s?)?학생',
  '결격\\s?사유|결격사유|합격자|재직|파견|추천\\s?(가능|대상)자?|이수(한|자)',
  /* `국가근로장학생 대상자 명단 에 있어야 함` (2026-11-12 · 시립대 경영경제도서관 국가근로 — 「2. 자격사항」 의 유일한 요건이 이 꼴이라 통째로 버려졌다).
     '…어야 함' 일반형으로 넓히지 말 것 — `반환하여야 함`·`작성하여야 합니다` 같은 의무 안내가 같이 들어온다(원문 전수에서 확인). 명단에 든 사람만 */
  '명단\\s?에\\s?(?:있|포함|등재)',
  /* ③ '누구는 신청할 수 있다' 꼴 — 한국어 공고가 **예외 자격**을 쓰는 대표 형식이다.
        ②까지로는 증명이 안 돼 실제로 21줄이 화면에서 사라져 있었다(2026-08-27 전수):
          `10학기 이하 후기 이중전공자는 등록금 전액 납부 시 신청 가능`   ← 면학장학금
          `정규학기 내 재학생만 지원 가능 (건축학과 등 예외 인정)`        ← 사랑나눔
          `학제 5~6년인 전공에 한하여 … 재학 중인 학생 지원 가능`        ← 인재림
        이 줄들은 **본문 규칙을 뒤집는 예외**라, 빠지면 자격이 되는 학생이 안 된다고 본다.
        (잡음보다 나쁜 실패 — 사랑나눔에서 기초생활수급자 요건이 잘렸던 것과 같은 계열)
     🔴 넓히지 말 것. `포털을 통해 신청가능`(신청 방법)·`8월 20일부터 신청 가능`(일정)이
        같이 들어오면 개발자가 네 번 지적한 그 잡음이 되살아난다. 그래서 두 겹으로 좁혔다:
          ⓐ **사람을 가리키는 낱말**이 앞에 있어야 하고 (자·학생·생)
          ⓑ 그 사이에 **마침표가 없어야** 한다(다른 문장으로 건너뛰지 않는다). */
  AFFIRM_ELIG.source,
].join('|'));
/* 꼬리 괄호가 **소제도 이름**인 줄 — `…수상실적이 있는 자(특기장학금)` · `(곰두리장학금)` · `(Ⅱ유형)` · `(예체능 분야)`.
   이 괄호는 부연이 아니라 '어느 갈래의 요건인가'라서, 요건 신호를 괄호를 떼고 다시 볼 때(requirementLines) 살리지 않는다 (2026-11-12) */
const PAREN_SUBPROGRAM = /[(（][^()（）]*(?:장학금?|장학생|유형|[A-Za-zⅠ-Ⅹ가-하]형|분야|부문|트랙|전형|과정|특기)\s*(?:(?:지원|신청|해당|응시)\s?(?:시|자)?)?\s*[)）]\s*$/;   // 소제도 이름 뒤 `지원 시`·`신청 시` 꼬리, `가형`·`특기` 도 (G1 검토 재현)
/* 꼬리 괄호가 **요건을 풀어 주는 말**(`필수 아님`·`선택`·`가점`·`우대`·`해당 시`·`무관`)이면 그 줄은 요건이 아니다 — 괄호를 떼고 살리면 처지 「아니요」 학생에게 틀린 미달(G1 검토 재현) */
const PAREN_SOFT = /[(（][^()（）]*(?:우대|가산|가점|선택|필수\s?(?:아님|아닌|사항\s?아님)|권장|해당\s?시|무관|불문)[^()（）]*[)）]\s*$/;

/* 자격이 **아닌 것**이 스스로 드러내는 표지 — 이름을 대는 게 아니라 '무엇을 말하는 줄인가'를 본다.
   ①의 열거형 목록(REQ_NOISE)과 달리 여기 있는 것은 **부류**라서 새 공고가 와도 같이 걸린다. */
const NOT_A_REQUIREMENT = new RegExp([
  '(기한|기간)\\s*[:：]',                                   // 추천기한 : 2026년 10월 2일
  '우편\\s*도착분',
  /* 🔴 `만점` 뒤에 문턱 낱말이 오면 그건 배점표가 아니라 **진짜 요건**이다 (2026-08-24).
     `직전학기 성적기준: 80점/100점 만점 이상을 충족하는 자`가 이 가지에 걸려
     시립대 활동도우미의 성적 요건이 통째로 사라져 있었다 — 잡음보다 나쁜 실패다. */
  /* 🔴 `4.5점 만점에 3.5점 이상`·`4.5만점 기준 3.5학점 이상`·`평점 3.3이상/ 4.3만점` 도 척도 + 문턱이라 **요건**이다 (2026-11-13 · 병합 리뷰 wrongx) —
     문턱 낱말이 `만점` 바로 뒤에만 있다고 봐서 강서구장학회 성적 요건(`평점 평균이 4.5점 만점에 3.5점 이상이어야 함`)이 잡음으로 버려졌고,
     층2 칸에 거주 줄 하나만 남아 거주 기간 ✓ 하나로 「적합도 95%」가 됐다(틀린 안심).
     만점 뒤 `에`·`기준(으로)`·`으로` 다음 14자 안(쉼표·문장 마침표 전 · `3.5` 의 소수점은 넘는다)에 문턱 낱말이 오거나, 만점 바로 앞이 `이상/ 4.3` 꼴이면 버리지 않는다.
     ⚠️ `만점 기준이 다른 대학의 경우 4.5 만점으로 환산하여 적용`(환산 규칙)·`매학기 70점 만점 적용`(배점)은 그대로 잡음이다 */
  '((?<!(?:이상|이하)\\s*\\/\\s*[\\d.]+\\s*)만점(?!\\s*(?:(?:에|기준(?:으로)?|으로)\\s*(?:[^,.]|\\.(?=\\d)){0,14}?)?(?:이상|이하|미만|초과|충족))|배점|가점|점수\\s*적용|반영\\s*비율)',
  /* 🔴 문턱 **뒤에** 점수·가산이 붙으면 배점표의 한 행이다 (2026-11-13 · 1회차 수리) — 위 만점 가지를 좁히자 `학업성적 4.5 만점 기준 3.8 이상 20점`·
     `성적 4.5만점 기준 4.0 이상 시 가산`·`4.0 이상 30점, 3.5 이상 20점` 이 요건으로 살아나 평점 3.6 학생에게 HIGH ✕ 였다(틀린 미달).
     ⚠️ 점수 뒤에 또 문턱·척도가 오면(`평점 3.0 이상 80점 이상`·`100점 만점 기준 80점`) 배점이 아니다 · `20학점` 은 점수가 아니다 */
  '이상\\s*시?\\s*(?:가산|\\d{1,3}\\s*점(?!\\s*(?:이상|만점)))',
  /* 배점표의 한 행 — `학자금 지원구간 (40 점): …에 따라 평정`. 요건 낱말(구간)을 갖고 있어
     통과 조건을 뚫는다. 괄호 안 점수 + '평정'이 배점표의 표지다 (2026-08-24) */
  '\\(\\s*\\d{1,3}\\s*점\\s*\\)|따라\\s*평정|평정\\s*(기준|결과)',
  '산정\\s*(기간|방법|기준)\\s*$',                          // 마일리지 산정기간
  '평가\\s*(항목|비율)',
  /* 배점표의 한 행 — `3자녀 : 5점, 4자녀 : 7점, 5자녀 이상 : 10점` · `학자금지원구간에 따라 점수 차등 부여(20점~50점)` (2026-10-15 · 123줄 진단 ⑦) */
  '\\d+\\s*점\\s*,[^.]{0,40}\\d+\\s*점|점수\\s*(차등|부여)',
].join('|'));

/* 제외 대상은 **버리지 않고 자리를 옮긴다** — 정보는 맞고 자리가 틀린 것뿐이다.
   자격 줄에 섞이면 요건이 실제보다 훨씬 까다로워 보여 지원할 수 있는 학생이 포기한다
   (2026-08-21 목포향우회 우선선발과 같은 계열). 앱에 '이런 경우는 제외돼요' 블록이 이미 있다. */
/* 🔴 `참여 불가`·`참가 불가`가 빠져 있어서 `휴학생 참여 불가`가 지원 자격 자리에 앉아 있었다
   (2026-08-24 개발자 지적 — 대청교 멘토). 제외를 말하는 낱말은 여기 한 곳에 모은다. */
/* 🔴 `배제` 도 제외다 (2026-11-17) — `3. 9학기 진학 및 부분 등록자는 선발에서 배제됩니다.`·`…배제됨.`·`…배제합니다.` 가 이 규칙에 안 걸려
   제외 칸(onlyExclude)에서 버려지고(저장된 eligibilityExcludes 줄이 화면에 안 보였다) 자격 칸에서는 **자격 줄로** 떴다(`휴학생은 선발에서 배제됩니다` 가 지원 자격 자리에 —
   뜻이 뒤집혀 보이는 실패). 「(선발|지원|…)에서 배제(됨|됩니다|합니다|한다)」·「선발 배제」로 **줄이 끝날 때만** 제외로 본다 —
   `중복 수혜를 배제하지 않음`·`배제하지 않습니다`·`배제될 수 있음` 은 말끝이 배제가 아니라 제외가 아니다. 머리글(`참여배제자`)은 section-head.js EXCLUDE_WORD 몫
   🔴 띄어 쓴 말끝·처리 말끝(`배제 됩니다`·`배제 됨`·`배제 처리됩니다`)도 같은 제외다(리뷰 4차 2026-11-17 — `제외 됩니다` 는 이미 걸리는데 배제만 빠져
   휴학생에게 '맞아요'가 떴다) · 면제·산정 규칙의 배제(`성적 산정 대상에서 배제`·`적용 배제`·`학점 배제`)는 아래 NOT_AN_EXCLUSION 이 제외와 똑같이 푼다. */
const EXCLUDE_LINE = /(제외(한다|합니다|됨|대상)?\s*$|받은\s*(학생|자)는?\s*제외|불가\s*$|불가능\s*$|불가자|(지원|신청|참여|참가|수혜|선발|근로)\s*불가|신청할\s*수\s*없|선발에서\s*제외|대상에서\s*제외|(?:선발|지원|신청|참여|참가|수혜|대상)\s*(?:에서\s*)?배제\s*(?:처리\s*)?(?:됨|됩니다|합니다|한다|된다|함)?[\s.。​]*$)/;
/* 🔴 '제외'가 붙었다고 다 제외가 아니다 — **면제·산정 규칙**은 오히려 학생에게 유리하다
   (2026-08-24 전수 조사). `신/편입생은 입학 학기에만 학점 및 성적 기준 적용 제외`가
   '이런 경우는 제외돼요'에 떠서, 혜택을 불이익으로 보여 주고 있었다.
   `계절, 교류, 인정학점 제외`도 사람을 빼는 말이 아니라 학점 세는 규칙이다. */
/* 🔴 줄의 **주장**은 끝에 있다 (2026-08-27). `국가장학금을 신청할 수 없는 대한민국 국적
   미소지자도 선발 가능` 은 '신청할 수 없는'만 보면 제외로 읽히지만, 이 줄이 실제로
   말하는 것은 **선발 가능**이다. 앞의 '없는'은 대상을 꾸미는 말일 뿐이다.
   제외 칸에 넣으면 외국 국적 학생이 자기가 안 된다고 읽는다 — 자격이 뒤집혀 보인다. */
const ENDS_AFFIRM = /(가능|있음|인\s?자|한다)\s*[.]?\s*$/;
const NOT_AN_EXCLUSION = /(기준\s*)?적용\s*(?:제외|배제)|미적용|산정.{0,6}(?:제외|배제)|학점\s*(?:제외|배제)|계절.{0,10}(?:제외|배제)|(?:제외|배제)한\s|(?:제외|배제)하고|을\s*(?:제외|배제)한|를\s*(?:제외|배제)한/;
/* 제외 절에 있어도 **긍정으로 적힌 줄은 자격**이다 (2026-08-24 개발자 지적).
   `결격사유에 해당하지 않는 자`는 지원 자격이고, `결격사유에 해당하면` 제외다. */
/* 🔴 맨 `…아닌 자`·`…없는 자` 는 긍정이 아니다 (2026-10-27 · 인천 국제기구 직업체험 「참여배제자 ① 인천시민이 아닌 자」 가 자격 칸에 떴다).
   제외 절의 `X가 아닌 자` 는 '그런 사람은 못 낸다'는 뜻이다. 긍정으로 읽는 것은 **결격·제외 사유가 없다**고 말하는 줄뿐. */
const POSITIVE_REQ = /해당하지\s*않는\s*자|(?:결격|제외|징계)\s?(?:사유|대상|처분)?[가이은는]?\s*(?:없는|아닌)\s*자\s*$/;
/* 뽑는 **행위**를 말하는 줄 — 학생의 상태가 아니라 심사자가 하는 일이다.
   '선발기준' 절에서 이런 줄만 '먼저 뽑는 기준'으로 옮긴다(아래 주석 참조). */
const SELECT_VERB = /평가하여|평가하고|종합\s*평가|종합적으로|심사하여|선발한다|선발함|선발하되|가산점|우대|고려하여|우수자/;

const REQ_NOISE = new RegExp([
  '^(※|상세내역|참고|유의|비고|문의|첨부|붙임)',
  /* ── 2026-11-11 · 1단계 M1 '분모 위생' — 마감 전 등록의 '조건 못 집은 줄' 89개를 한 줄씩 읽어 '학생 자격이 아닌 줄'만 이름을 대서 버린다 ── */
  '게시판\\s?읽기',                                            // 게시판 페이지 제목이 줄로 들어온 것(`공지사항 게시판읽기 (…) · 성균관대학교`)
  '안내합니다\\.?\\s*$|알려\\s?드립니다\\.?\\s*$|공지합니다\\.?\\s*$|지급\\s?예정',   // 안내 문장·지급 예정 안내
  '배점[^.]{0,10}\\d{1,3}\\s?점\\s*$',                                   // 배점표 행 — `배점` 이 있을 때만(`성적 기준: 85점` 은 문턱일 수 있다 · 리뷰) · 괄호 이름표 꼴(`학업성적(백분위): 20점`)은 괄호를 떼기 전에 보는 STRUCT_NOISE 에
  '(장학\\s?금액|장학금|지급액|수혜액)[^.]{0,24}초과할\\s?수\\s?없',   // 수혜 한도 안내
  '(직인|날인)\\s?필(?:수|요)?\\s*$',                             // 서류의 직인 안내(`원천징수영수증 회사 직인 필`)
  '(?:을|를)\\s?말(?:함|한다)\\s*$',                               // 낱말 풀이(`외국인을 말함 (…)`)
  '가요\\s*\\?\\s*$|^>\\s*네[,.\\s]',                             // 게시글의 문답(`…신청 가능한가요 ?` · `> 네, …`)
  '반영하여\\s?선발',                                            // 심사자가 하는 일(`… 종합적인 점수를 반영하여 선발 (… 참조)`) — `(… 참조)` 꼬리만으로는 안 버린다(요건 줄에도 붙는다 · 리뷰)
  '^(?:이수\\s?학점|평균\\s?평점|학점|성적)(?:\\s*및\\s*(?:이수\\s?학점|평균\\s?평점|학점|성적))+\\s*$',   // 표 머리(`이수학점 및 평균평점`)
  '^(?:아래|다음)\\s*(?:기준|조건|요건)\\s*(?:을|를)?\\s*(?:모두\\s*)?충족(?:자|하는\\s*자)?\\s*$',   // `아래 기준 충족자` — 내용 없는 가리킴
  '(?:신청|지원|참여|참가)(?:을|를)?\\s?희망하는\\s?(?:학생|자|대학생)\\s*$',   // `신청을 희망하는 학생` — 요건이 없다
  '^[^:：,]{2,16}\\s*[-–—]\\s*(?:초|중|고)[·,\\s]*(?:중|고|등학생|대학생|학생)[^.]{0,30}$',   // 초·중·고를 함께 적은 분야표 행(`특기적성 - 초·중·고·대학생`)
  '미신청시|확대 적용|바랍니다|참고하시기|공고문을 확인|일괄 진행|제출필요 없음|담당자|안내드립니다',
  // 선발 인원 : 1명 — 줄 앞뿐 아니라 **중간에 있어도** 인원 안내다
  // ('도우미 장학생 선발인원 : 최대 16명'이 자격 자리에 앉아 있었다, 2026-08-20)
  '^(추천|선발|모집)\\s?인원|(추천|선발|모집)\\s?인원\\s*[:：]',
  '^금\\s*액|^장학\\s*금액|^지원\\s*금액|^지급\\s*액',   // 금 액 : 250만원
  '^(수여식|시상식|일정|장소|기간)\\s*[:：]',
  // '가./나./다.'로 시작한다고 버리면 안 된다 — 그건 자격 절 안의 **진짜 요건 줄**이기도 하다
  // (면학장학금: "가. 2026-2학기 등록자…"). 접두어는 tidyRequirement가 이미 떼고,
  // "나. 장학생 선발" 같은 제목 줄은 아래 '이름표만 남은 제목' 규칙이 잡는다.
  '^(선발\\s?기준|선발\\s?방법|장학생\\s?선발)\\s*$',
  // 이름표만 남은 제목 줄 ("선발 대상", "지원자격" 등) — 내용이 없으면 요건이 아니다.
  // "및 …" 꼬리까지 봐야 한다 — 가톨릭대 동문장학금의 "2. 신청 자격 및 선발인원"이
  // 이 규칙을 비켜 가 **제목 한 줄이 요건 자리에 앉아 있었다** (2026-08-20).
  // 이름표만 남은 제목 줄. 앞에 수식어가 붙거나(`장학생 기본 자격`) 괄호 부연이 달려도
  // (`지원 자격 (가.~사. 모두 충족)` `신청대상(다음 조건을 모두 충족하여야 함)`) 내용은 없다.
  '^(장학생|공통|기본|아래|다음)?\\s*(장학생|공통|기본)?\\s*(신청|지원|응모|선발|모집|추천|장학)?\\s*(자격|대상|요건|기준)\\s*(요건|기준)?\\s*(및\\s*[^:：]{1,12})?\\s*(\\([^)]*\\))?\\s*[:：]?\\s*$',
  '^서류\\s?접수|^제출\\s?서류',                    // 서류 안내
  // 제출서류가 자격 자리에 앉는다 — 중앙대 교내장학금은 **자격 5줄이 전부 서류 이름**이었다
  // (`가족관계증명서` `중앙나래장학금 신청서`…). 자격이 없는데 **있는 척** 보이는 것이라 가장 나쁘다.
  // 줄이 서류 이름으로 **끝날 때만** 버린다 — '증명서 제출 가능한 자'처럼 요건인 문장은 살린다.
  '(증명서|확인서|증빙\\s?서류|서류\\s?사본|신청서|동의서|요약서|추천서)\\s*(\\([^)]*\\))?\\s*$',   // 요약서·추천서(`추천대상자 요약서(양식 1)`)도 서류 이름이다(2026-11-11)
  // 행사 안내 — 조각만 버린다. '수여식 참석 가능한 자'는 진짜 요건이라 살린다
  '^(장학증서\\s?)?(수여식|시상식)\\s*$|^일\\s?시\\s*[:：]|^장\\s?소\\s*[:：]|미\\s?참석.{0,12}(취소|제외)',
  '^시\\s?간\\s*(및\\s*장소)?\\s*[:：]|(수여식|시상식).{0,14}(변경|취소)될',   // 행사 진행 안내
  '확인\\s?경로\\s*[:：]|홈페이지\\s*\\(?[a-z0-9.-]+\\.(kr|com|net)',        // 어디서 확인하나 — 안내
  // 배점표 — '학업성적(50) + 취창업준비계획(20) + …'
  '\\(\\d{1,3}\\)\\s*\\+.*\\(\\d{1,3}\\)',
  // 분류 머리표 — '국가유공자 관련 장학금' '새터민(교육보호대상자) 관련 장학금'
  '관련\\s?장학금\\s*$',
  '^학자금\\s?지원\\s?구간\\s*$',              // 이름표만 남은 칸
  '\\.(hwp|hwpx|pdf|docx?|xlsx?|zip|png|jpg)$',    // 첨부 파일 이름이 섞여 들어온 것
  '신청\\s?(일정|안내)\\s*$',                       // "…국가장학금 1차 신청 안내"
  '지급\\s*$|근무 기준 월|원 지급',                  // 금액·지급 안내
  /* 자격 칸에 섞여 든 웹 화면 글자·묻고 답하기·안내 문장 (2026-11-11 · 6차 · 못 읽는 줄 280줄 전수 — 학생 화면에 자격처럼 떠 있던 것만) */
  '게시판\\s?읽기|새\\s?창\\s?열기',                     // `공지사항 게시판읽기 (…) · 성균관대학교` · `… 인스타그램 새창 열기`
  /* `무료복학자도 신청 가능한가요 ?` · `> 네, 무료복학자도 신청 가능 합니다` — 묻고 답하기의 물음과 「네」 답(누가 더 되는지 알리는 말)만. ⚠️ `> 아니오, 복수전공 이수자만 신청 대상입니다` 는 제한이라 남긴다 */
  '(?:가요|나요|까요|니까)\\s*\\?\\s*$|^>?\\s*네\\s*,',
  '다음과\\s?같이\\s?안내(?:합니다|드립니다)',           // `… 자체기준을 다음과 같이 안내합니다.`
  '^합격\\s?(?:자\\s?)?발표\\s*[:：]',                    // `합격발표 : 11월 13일(금)(예정)` — 일정
  '^자세한\\s?사항은[^.]{0,20}참고\\s*$',              // 층2 칸 꼬리 `자세한 사항은 첨부파일 또는 홈페이지 참고` 만 남은 줄
].join('|'));

/* 🔴 '우선선발'은 자격이 **아니지만 버릴 것도 아니다** — 자격을 갖춘 사람 중 누구를
   먼저 뽑나이고, 학생에게 쓸모가 있다(2026-08-21 개발자 지적).
   그래서 **자격 블록에서는 걸러내고, '먼저 뽑는 기준' 블록에서 따로 보여 준다**
   (제외 대상을 따로 두는 것과 같은 방식). 섞어 놓으면 요건이 실제보다 훨씬 까다로워
   보여서 지원할 수 있는 학생이 스스로 포기한다 — 목포향우회가 그랬다.
   ⚠️ 판정(✓/✗)은 하지 않는다. 충족해도 '된다'는 뜻이 아니라 '먼저 본다'는 뜻이라
   초록 체크를 달면 거짓 안심이 된다(제외 대상과 같은 규칙). */
/* 🔴 '우선선발'이라고 **써 있는 줄만** 잡으면 안 된다 (2026-08-24 개발자 지적 — 앱 열자마자 3건).
   공고는 순위 기준을 그 낱말 없이 쓴다: `학년이 높은 학생` `누적 평균 평점이 높은 학생`
   `학자금지원구간이 낮은 학생` `소득순위 순으로 선발` `성적상위자 우선 고려`.
   이 줄들은 **요건 낱말(학년·성적·구간·소득)을 갖고 있어서** 통과 조건도 채점기도 뚫었다.
   가르는 것은 낱말이 아니라 **말투**다 — 요건은 선(`3.0 이상`)을 긋고, 순위는 **비교**(`높은`)를 한다.
   비교형은 충족 여부를 물을 수 없으므로 자격이 아니다. 버리지 않고 '먼저 뽑는 기준'으로 옮긴다.

   ⚠️ 줄 **끝**에만 걸면 안 된다 — 처음에 그렇게 적었더니 채점기가 곧바로 셋을 더 찾아냈다:
   `…평점평균이 높은 학생 우선` `…우수한 학생(타 장학금 미수혜 학생)` `…높은 학생을 순차적으로 선발`.
   비교 표현은 문장 어디에나 온다. */
const RANK_LINE = new RegExp([
  '(높은|낮은|우수한|많은|좋은)\\s*(순|순서)?\\s*(학생|자|사람|가정|순)',
  '순으로\\s*(선발|선정|지급|배정)|순차적으로\\s*선발',
  '상위자|고득점자|성적순|점수순',
  '우선\\s?(선발|고려|검토|배정|선정|순위|함|한다|시)|우선\\s*[).\\]]*\\s*$',
  '우대\\s*[).\\]]*\\s*$',
].join('|'));

/* 🔴 같은 줄에 **진짜 커트라인**이 있으면 자격에 남긴다 — `평점 3.0 이상인 성적 우수한 학생`을
   통째로 순위 블록에 보내면 3.0이라는 선이 사라진다. 순위를 걷어내려다 자격을 잃는 쪽이 더 나쁘다. */
const HARD_THRESHOLD = /\d\s*(\.\d+)?\s*(점|학점|분위|구간|세|명)?\s*(이상|이하|미만|초과|이내)/;
const PRIORITY_LINE = new RegExp(`우선\\s?선발\\s?기준|우선\\s?순위\\s*[:：]|${RANK_LINE.source}`);

/* 🔴 제출서류가 **수량을 달고** 온다 — `학자금 지원구간 확인서 1 부` `주민등록등본 각 1통`.
   서류 규칙(REQ_NOISE)이 '서류 이름으로 끝날 때만' 버리게 돼 있어 `1 부` 꼬리에 그대로 뚫렸다.
   수량으로 끝나는 줄은 세는 물건, 곧 제출물이다(`재학생 2명`은 '명'이라 여기 안 걸린다). */
const DOC_COUNT_TAIL = /\d+\s*(부|통|매|장)\s*(\([^)]*\))?\s*$/;

/* 🔴 절 제목을 버리고 나면 **자식 줄이 혼자 남아** 무슨 절에 속했는지 아무도 모른다 —
   그래서 서류 목록·자기소개 항목이 "학생으로 끝나는 문장"으로만 보인다(위 세 건의 공통 뿌리).
   제목을 읽고 **그 뒤를 통째로** 자격 아님으로 본다. 다시 자격 제목이 나오면 되돌아온다. */
const NON_ELIG_SECTION = /^(필수|공통|추가|기타|구비|첨부|제출)?\s*(제출|구비|첨부)?\s*서류\s*[:：]?\s*$|^자기소개서?\s*[:：]?\s*$/;
const ELIG_SECTION = /(신청|지원|응모|선발|모집|추천)?\s*(자격|대상|요건)\s*[:：]?\s*$/;

/* HTML 엔터티가 글자로 남은 줄 — `형제 &middot; 자매` (2026-10-15 카드 전수). 브라우저 없이도 돌아야 해서(서비스워커·Node) 표로 푼다 */
const ENTITY_MAP = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', middot: '·', bull: '•', hellip: '…', ndash: '–', mdash: '—', lsquo: '‘', rsquo: '’', ldquo: '“', rdquo: '”', emsp: ' ', ensp: ' ', sim: '∼', rarr: '→', rArr: '⇒', ge: '≥', le: '≤', times: '×', egrave: 'è', prime: '′' };   // 앱 ENTITIES 가 아는 이름은 다 안다(2026-11-26 리뷰 5차 — 대조 관문 test-collector 「앱이 아는 이름 기호를 …도 다 푼다」 · 엔진만 쓰는 감사·채점기가 앱과 다른 글자를 보지 않게)
function decodeEntities(s) {
  return String(s || '').replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, k) => {
    if (k[0] === '#') { const n = /^#x/i.test(k) ? parseInt(k.slice(2), 16) : parseInt(k.slice(1), 10); return Number.isFinite(n) && n > 0 && n < 0x110000 ? String.fromCodePoint(n) : m; }
    const key = Object.prototype.hasOwnProperty.call(ENTITY_MAP, k) ? k : k.toLowerCase();   // 🔴 대소문자를 먼저 가린다 — &rArr;(⇒) 와 &rarr;(→) 는 다른 글자다(접어 찾으면 이름을 더하는 순간 ⇒ 가 → 로 풀린다 · 접수 기간 한 줄 풀이 deadline-hint 가 실제로 그랬다 · 엔진엔 예전에 두 이름이 다 없어 아예 안 풀렸다)
    return Object.prototype.hasOwnProperty.call(ENTITY_MAP, key) ? ENTITY_MAP[key] : m;
  });
}
/* 자간이 벌어진 낱말 — 한글 문서(HWP·PDF)에서 글자를 뽑으면 `타 생 활 비성`·`가 계 곤란자` 처럼 음절마다 띄어 온다.
   낱자 둘 이상이 잇달아 띄어 있고 그 낱자가 **혼자 쓰는 말**(중·한·개·및·등…)이 아닐 때만 붙인다(2026-10-15). */
const LONE_SYLLABLE = /^(?:중|한|개|및|등|각|외|내|상|하|총|약|년|월|일|명|인|자|수|전|후|시|군|구|도|두|세|네|더|또|그|이|저|못|안|잘|꼭|단|만|뿐|간|회|차|급|종|류|점|호|동|면|읍|리|로|과|부|팀|실|관|층|측|분|초|말|첫|새|옛|본|당|해|별|매|제|소|고|좌|우|남|북|서|위|밑|앞|뒤|옆|속|밖|겉|곁|끝|땅|물|불|돈|글|힘|몸|손|발|눈|귀|입|코|빛|색|꽃|풀|산|강|섬|길|집|방|문|창|벽|담|뜰|밭|논|숲|돌|흙|쇠|금|은|옷|밥|술|병|잔|칼|붓|책|배|날|달|밤|낮|봄|꿈|잠|삶|죽|빚|값|몫|짝|쌍|틈|겹|줄|칸|쪽|편|판|장|권|곳|때|할|순|막|쯤|께|겸|번|몇|열|뭇|온|여|쉰|천|백|억|조|원|건|쯤)$/;   // `대` 는 뺐다 — `대 학 생` 이 표 칸으로 온다
function joinSpacedSyllables(s) {
  return String(s || '').replace(/(?<![가-힣])((?:[가-힣]\s){1,}[가-힣])(\s[가-힣]{2,})?(?=[\s,.)]|$)/g, (m, run, tail) => {
    const parts = run.split(' ');
    /* 🔴 낱자가 **하나라도** 혼자 쓰는 말이면 그대로 둔다 (리뷰 2026-10-15 — `한 해 두 번 지급`→`한해두번지급`·`꼭 한 번`·`몇 개`·`열 명` 이 붙었다).
       전부 낱말 조각(`생`·`계`·`활`·`청`)일 때만 붙인다 — 그래서 `타`·`가` 는 혼자 쓰는 말 목록에서 뺐다(`타 생 활`·`가 계`) */
    if (parts.length < 2 || parts.some((x) => LONE_SYLLABLE.test(x))) return m;
    /* 낱자가 셋 이상 이어졌으면 낱말 전체가 벌어진 것이다 — 뒤의 낱말(`비성`)까지 한 낱말(`타생활비성`). 둘이면(`가 계`) 뒤 낱말은 따로 둔다 */
    return parts.join('') + (tail ? (parts.length >= 3 ? tail.trim() : tail) : '');
  });
}
/* 앞머리 **번호 표식**만 뗀다 — 값인 숫자는 남긴다 (2026-11-17 리뷰: `2.1 보호조치 종료자` 가 `1 보호조치 종료자`,
   `3.5 이상인 자 우대` 가 `5 이상인 자 우대` 로 떴다 — 옛 규칙 `^\d+[.]` 이 소수·절 번호의 앞 토막만 뗐다).
   🔴 자격 줄(tidyRequirement)과 「공고 안내」(app.js noticeSummaryRows)가 **이 함수 하나**를 부른다 — 따로 적으면 한쪽만 고쳐진다.
     · `1.` `1)` `(1)` `12.` 는 표식 — 점 뒤에 숫자가 붙으면(`3.5`·`2026.3.1`·`1.5배`) 표식이 아니라 값이다
       (단 `1.2026년 …` 처럼 해가 붙어 오면 `1.` 은 표식이다)
     · 점 찍힌 숫자(`2.1 보호조치`·`2.1. 보호조치`)는 **떼지 않는다** — 절 번호와 날짜(`11.30. 마감`·`2.28. 현재 재학 중인 자`)·
       값(`2.0 미달 시 환수`·`1.5 배수`·`3.5 내외`)이 글자로는 같은 꼴이다. 🔴 헷갈리면 남긴다: `2.1` 이 보이는 건 해가 없지만
       날짜·기준값이 사라지면 학생이 마감·기준을 못 본다(2026-11-17 리뷰 3차 — 뒤 낱말 허용 목록으로 가렸더니 `미달`·`마감`·`현재` 에서 샜다)
     · `10. 22.(목)` 처럼 날짜가 이어지면 번호가 아니다
     · 🔴 예외 하나 — 점 찍힌 절 번호 **바로 뒤가 짧은 이름표 + 콜론**이면(`2.1 신청기간 : …`·`3.2 지원자격 : 재학생`·`2.1. 대상 : …`) 절 번호다
       (리뷰 4차 2026-11-17 — 안 떼니 「공고 안내」가 이름표를 못 읽어 `2.1 신청기간 : …` 이 이름표 없는 줄로 뜨고 `3.2 지원자격 :` 줄이 NS_SKIP 을 비켜 다시 보였다).
       이름표는 **이름표 낱말로 끝날 때만**(STRIP_SECTION_LABEL — 기간·방법·자격·대상·문의·서류…) — 값·날짜 뒤에 콜론이 오는 꼴(`3.5 이상 : 20점`·`11.30. 마감 : …`)은 그대로 남는다.
       첫 숫자는 한 자리(`1.`~`9.`)만 — `11.30.`·`12.5.` 같은 날짜가 이름표처럼 보이는 줄을 떼지 않는다 */
const STRIP_SECTION_LABEL = /^[1-9](?:\.\d{1,2}){1,2}\.?\s*(?=(?:[가-힣A-Za-z][가-힣A-Za-z0-9\s·]{0,14}?)?(?:기간|일시|일정|기한|방법|자격|대상|요건|조건|문의|연락처|장소|서류|금액|인원|내용|혜택|절차|접수처|제출처|문의처|사항|주소|분야|개요|목적)\s*[:：](?!\/\/))/;
function stripListNumber(s) {
  const t = String(s || '');
  let m = t.match(/^\(\s*\d{1,2}\s*\)\s*|^\d{1,2}\s*\)\s*/);
  if (m) return t.slice(m[0].length);
  m = t.match(STRIP_SECTION_LABEL);
  if (m) return t.slice(m[0].length);
  m = t.match(/^\d{1,2}\s*\.(?!\d)(?!\s?\d{1,2}\s?[.(월])\s*|^\d{1,2}\.(?=(?:19|20)\d\d(?!\d))/);
  return m ? t.slice(m[0].length) : t;
}
function tidyRequirement(line) {
  const head = joinSpacedSyllables(decodeEntities(String(line || '')))
    /* `① 또는 ② 해당자 ① A ② B` — 표의 머리와 칸이 한 줄로 붙은 꼴. 원문 낱말 그대로 `A 또는 B` 로 편다(세종 디딤돌 · 2026-10-15) */
    .replace(/^\s*①\s*또는\s*②\s*해당자\s*①\s*(.+?)\s*②\s*(.+)$/, '$1 또는 $2')
    // 글 가운데 글머리 기호(`다문화 ⦁ 탈북학생`)는 가운뎃점으로 — 지우면 낱말이 붙는다 (2026-10-15)
    .replace(/\s*[⦁•◦∙]\s*/g, ' · ')
    // 앞머리 기호 — ■ □ ▣ ▷ ★ 를 빠뜨리면 '■ 자격요건' 같은 절 제목이 요건인 척 남는다
    // (2026-08-03 전수 재채점에서 세종대·서울과기대 사례로 발견)
    // OCR 테두리(`! 1) 2026-2학기 재학생 !` · `| … |` · `ㅣ`)도 글머리처럼 뗀다 — 안 떼면 번호가 안 떨어져 `1)` 의 괄호가 조각 판정에 걸린다(리뷰 2026-10-15)
    .replace(/^(?:[\uE000-\uF8FF]|[\uDB80-\uDBFF][\uDC00-\uDFFF])+\s*/, '')   // 한글 문서의 사설 영역 글머리(`󰊱 신청자격`)는 글자가 아니다 — 안 떼면 제목 줄 규칙이 비켜 간다(2026-11-11 · 1단계)
    .replace(/^[\s\-–—•▪▶▷◆◇○●■□▣★♦⇒‡◦∙❍◎￭·ㆍ*◌◍!|ㅣ:：©®]+/, '')   // © 는 OCR 이 글머리 기호를 잘못 읽은 것(`© 아래 기준 충족자` · 2026-11-11)
    .replace(/^[oOㅇ]\s+(?=\S)/, '')   // 글자 `o`·`ㅇ` 를 글머리로 쓴 줄(`o 대학생 : …`)
    .replace(/[\s!|ㅣ,、]+$/, '')   // 꼬리 쉼표(`… 이중국적자 제외,`)를 안 떼면 제외 줄 판정(`제외$`)이 비켜 가 자격 칸에 남는다(2026-11-11 · 1단계)
    .replace(/\s*[|ㅣ]\s*/g, ' · ');   // 표 칸 사이의 세로줄(`대학생 |직전학기 성적 …`)은 가운뎃점으로
  // 앞머리 번호 — "3 )" "1." "2.1" "가." "①" 모두. 숫자 표식은 stripListNumber 한 곳(소수 `3.5 이상`은 값이다 · 2026-11-17)
  // ⚠️ `① 또는 ② 해당자` 의 ① 은 번호가 아니라 글이다(떼면 `또는 ②` 로 시작한다 · 2026-10-15)
  const unnumbered = stripListNumber(head);
  return (unnumbered !== head ? unnumbered : head.replace(/^[①-⑳](?!\s*(?:또는|및|,|·))|^[가-힣]\s*[.)]\s/, ''))
    // "지원자격 : 내용" 처럼 이름표가 앞에 붙은 경우 이름표만 뗀다 (내용은 살린다)
    /* "지원자격 : 내용" 처럼 이름표가 앞에 붙은 경우 이름표만 뗀다 (내용은 살린다).
       바깥 제목이 이미 '지원 자격'이라 **줄마다 또 말하면 같은 말이 두 번** 나온다
       (목포향우회의 `장학생 신청 조건 : 전남 목포…` — 2026-08-21 개발자 지적).
       수식어(장학생·공통…)와 '조건'까지 봐야 그 줄이 걸린다. */
    /* 이름표는 자간을 벌려 쓰기도 한다(`대 상 자 :`) — 공백을 접어 보고 뗀다.
       바깥 제목이 이미 '지원 자격'이라 줄마다 또 말하면 같은 말이 두 번 나온다. */
    .replace(/^\s*(장학생|장학금|공통|기본)?\s*(신청|지원|응모|선발|모집|추천|장학)?\s*(자격|대상|요건|기준|조건)\s*[:：]\s*/, '')
    .replace(/^\s*((?:[가-힣]\s?){2,5})\s*[:：]\s*(?=\S)/, (mm, lab) =>
      /^(대상자|성적기준|지원요건|신청요건|자격기준|선발기준|지원자격|신청자격|대상)$/.test(lab.replace(/\s+/g, '')) ? '' : mm)
    .replace(/^[\s.)\]]+/, '')
    .replace(/\s*★\s*/g, '')
    .replace(/\s+/g, ' ')
    // 수집 과정에서 벌어진 한글/숫자 사이 공백 되붙이기 ("1 유형"→"1유형", "9 분위"→"9분위")
    .replace(/(\d)\s+(유형|분위|구간|학년|학기|학점|명|년|개월|(?:인|회|점|개|건)(?![가-힣]))/g, '$1$2')   // 앞가림은 새로 더한 단위에만 — `15 학점이상`·`4 년제` 는 예전처럼 붙인다(리뷰 2026-10-15)
    .replace(/\s+([,.)%】」』\]])/g, '$1')
    .replace(/([(【「『\[])\s+/g, '$1')
    .replace(/([“‘])\s+/g, '$1').replace(/\s+([”’])/g, '$1')   // 따옴표 안쪽 공백
    .replace(/([”’])\s*(로|으로|이|가|는|은|을|를)\b/g, '$1 $2')
    /* 🔴 줄 전체가 괄호로 싸인 부연은 괄호·별표를 벗겨 사람 문장처럼 보여 준다 (2026-08-24).
       동산장학회의 `(*공대, 자연대, 농대 우대)`가 기호를 단 채 화면에 그대로 떠 있었다
       (개발자 지적 — "사람같이 하기로 했는데 괄호랑 별 모양 기호 쓰여있음"). */
    .replace(/^[(（]\s*[*※]\s*([^)）]+?)\s*[)）]$/, '$1')
    .replace(/^[*※]\s*/, '')
    .trim();
}

/* lines를 따로 넘기면 그 줄들을 정리한다 — 자격 줄이 없어 원문 발췌로 물러날 때도
   같은 정리를 거치게 하기 위해서다(안 그러면 그 경로로만 ※ 부연이 새어 나온다). */
/* 뒷줄로 이어지는 줄 — 여기서 끊으면 **문장이 잘린 채** 화면에 나간다.
   실제로 이렇게 떠 있었다: `소득분위가 “기초생활수급자” 또는` (뒤가 없다),
   `2026-2학기 정규학기 학부 재학생 및 복학예정자 중`.
   🔴 버리면 안 된다 — 그 줄에 진짜 요건이 들어 있다. **다음 줄과 이어 붙인다.** */
const CONTINUES = /(또는|및|이고|이며|하여|중)\s*$|\s인\s*$|[,·+]\s*$/;
/* 참고 줄 — `1학년 재학생은 성적 기준을 적용하지 않음` 처럼 요건을 **푸는** 말(2026-10-15 · 123줄 진단 ⑧). 요건이 아니라 옅게 보이고 분모에서 뺀다(aside) */
const NOTE_LINE = /(?:기준|요건|조건)(?:을|은|는|이)?\s*(?:적용하지\s*않|적용\s*안\s*함|적용\s*(?:제외|배제)|미적용|면제|없음)|(?:학점|성적)\s*(?:기준\s*)?제한\s*없|성적\s?(?:기준\s?)?무관|성적이?\s*반영됨|아니라도\s?(?:지원|신청)\s?(?:이|가)?\s?가능|^(?:선정|선발)\s?(?:시|되면|후|이후)[,\s][^.]*(?:가입|기부|참가|참여|참석|서약|납부|활동)/;   // `…아니라도 지원 가능`(요건을 푸는 말) · `선정시, … 기부에 참가할 자`(선정 뒤 의무)도 참고다(2026-11-11 · 1단계)   // `마지막 학기 등록자는 이수학점 제한 없음` 도 참고다(2026-10-15 · 3학년에게 ✕ 가 떴다) · `성적기준 없음`·`성적무관`·`유급 전 성적이 반영됨` 도(2026-11-02)
/* 🔴 `성적기준 적용 제외 가능` 도 면제 안내다 (2026-11-02 · 3차) — 층2 국가근로 「학생이 장애인·자립준비청년((구)보호종료아동)인 경우 성적기준 적용 제외 가능」이
   자립준비청년 처지 조건이 되어 「아니요」 답한 학생에게 ✕ 였다(틀린 미달). ⚠️ 앞에 기준·요건·조건이 붙을 때만 — `적용 제외 대상 : …` 은 진짜 제외 줄이다
   `적용 배제` 도 같은 면제 안내다(리뷰 4차 2026-11-17 — 배제를 제외로 읽기 시작해 면제 쪽도 짝을 맞춘다 · EXCLUDE_LINE 머리말) */
/* 참고인가는 **괄호 밖**으로 본다 — `평점평균 2.0 이상인 자 (단, 신입생·편입생 성적제한 없음)` 은 요건이고 괄호는 면제 부연이다 */
/* 척도 줄(`4.5만점 기준`·`4.5만점 기준으로 환산 적용`)도 참고다 — 단 문턱(이상·이하…)이 같은 줄에 있으면 요건이다(`4.5만점 기준 3.0 이상` · 2026-11-02) */
/* ※ 꼬리도 괄호처럼 곁말이다 — `… 9구간 이하를 모두 충족하는 자 ※ 신·편입생은 성적무관` 은 요건이고 ※ 뒤는 면제 부연이다(요건을 통째로 참고로 만들면 그 공고가 '자격 미확인'이 된다 · 2026-11-02 실측).
   줄이 ※ 로 시작하면(`※ 유급한 학생의 경우 …`) 그 줄 자체가 부연이라 그대로 본다 */
/* 문턱(이상·이하…)이 남아 있으면 참고가 아니라 요건이다 — `성적 무관, 2학년 이상 재학생` 의 학년 요건을 통째로 떨어뜨리지 않는다(리뷰) */
const isNoteLine = (t) => { const s = String(t || '').replace(/[(（][^()（）]*[)）]/g, ' ').replace(/^(.{4,}?)\s*※[\s\S]*$/, '$1'); return !/이상|이하|미만|초과|넘/.test(s) && (NOTE_LINE.test(s) || /만점\s*기준/.test(s)); };
/* 토씨로 끝난 줄(`… 주민등록 주소지를`)은 **뒷줄이 조각일 때만** 잇는다 (2026-10-15 · 리뷰) — 아무 뒷줄이나 이으면 표 머리
   (`드림 장학금 | 학업 ㅣ. …`)가 자격 줄에 붙었다. `학과`·`문의` 의 끝 글자는 토씨가 아니다 */
const PARTICLE_END = /[가-힣](?:을|를|에|(?<!문)의|와|(?<!학)과|에서|으로|로서)\s*$/;
/* 앞이 잘린 조각 — 토씨·어미로 시작하거나(`두고 거주하고 있는 구민`·`중인 학생)`·`되는 특기 우수 장학생`), 목적어 토씨로 끝나거나(`… 주소지를`),
   여는 괄호 없이 닫는 괄호가 남은 줄(`관내 학교 재학 중 수상실적으로 한정)`). OCR 로 줄이 끊긴 공고에서 온다 — 자격 줄로 내보내면 뜻이 없고 ✕ 까지 붙는다(2026-10-15)
   ⚠️ `또한`·`그리고` 로 시작하는 진짜 요건(`또한 직전학기 12학점 이상 …`)이 있어 조각으로 보지 않는다(리뷰) · `\b` 는 한글 사이에서 안 선다 */
const FRAGMENT_START = /^(?:두고|중인|되는|하는|있는|없는|이는|인|로서|으로|에서|하고|하며|하여|이며|및|또는|이상의|이하의)(?=\s|$)/;
const FRAGMENT_END = /[가-힣](?:을|를|에|에서|으로|로서)\s*$/;   // ⚠️ `의`·`과`·`와` 는 낱말 끝이기도 하다(문의·학과·영어과) — 넣지 않는다
/* 🔴 목적어·부사어 토씨로 끝난 줄(`…차상위계층으로`·`…소속 대학을`)은 그 자체로 끝날 수 없는 문장이다 — 뒷줄이 조각 꼴(FRAGMENT_START)이 아니어도
   **새 항목이 아니고**(번호·글머리·※ 없음 · 표 칸 아님) **사람·요건으로 맺는 줄**(`확인된 자`·`… 원거리 지역에 해당하는 자`)이면 잇는다 (2026-11-10 개발자 "매칭에 자꾸 오류" ·
   상명대 주거안정장학금: 「다. … 기초생활수급자 또는 차상위계층으로」 가 버려지고 「확인된 자」 만 떠서, 수급자가 아닌 학생이 그 요건을 보지도 판정받지도 못했다).
   ⚠️ 아무 뒷줄이나 잇지 않는다 — 표 머리(`드림 장학금 | 학업 ㅣ. …`)가 자격 줄에 붙은 적이 있다(위 PARTICLE_END 주석) */
/* 뒷줄은 **한글 낱말로 시작할 때만**(글머리·번호·기호·숫자로 시작하면 새 항목이다 — 기호를 열거하면 `❍`·`➀`·`✔`·`2026-2 학기 …` 처럼 늘 한 칸 모자란다 · 리뷰 2026-11-10) ·
   절 머리글(`지원 제외 대상자` — section-head)이면 잇지 않는다(이으면 제외 절이 통째로 자격 줄에 붙는다 · 리뷰 재현) */
const STARTS_PLAIN = /^[가-힣]{2,}/;
const CLOSES_REQ = /(?:자|학생|사람|분|것|함)\s*[)）]?\s*$/;
const plainTail = (prev, s) => FRAGMENT_END.test(prev) && STARTS_PLAIN.test(s) && !/[|ㅣ]/.test(s) && CLOSES_REQ.test(s) && !SH.sectionOf(s);
/* ※ 로 적은 **거주 요건** (2026-11-10 · 농와장인재육성장학재단: 「1) 고창지역의 고등학교를 졸업한 대학생 ※ … 주민등록이 고창에 있을 것」·「2) 고창지역 외 … ※ 본인 또는 보호자의
   주민등록이 3년이상 계속하여 고창군으로 되어 있는 학생」 — 갈래마다 붙은 거주 요건이 ※ 라는 이유로 통째로 버려져 어느 지역 학생에게나 거주 조건 없는 공고로 보였다).
   ※ 관문의 셋째 증명(제외 EXCLUDE_LINE · 신청 가능 AFFIRM_ELIG 다음) — 예외·면제·가능·경우를 말하는 ※ 는 그대로 곁말이다 */
const ASIDE_RESIDENCE = /(?:주민등록|주소)[^.※]{0,40}(?:있을\s?것|되어\s?있(?:는|어야|을)|두고\s?있(?:는|어야|을)|둔\s?(?:자|학생|사람)|이어야)/;
const ASIDE_RES_NOT = /예외|제외|무관|인정|가능|면제|경우|서류|제출|증명|기간은|합산|산정|포함|전출/;   // 기간 세는 법·예외를 말하는 ※ 는 요건이 아니다(리뷰)
function looksFragment(t) {
  const s = String(t || '');
  if (FRAGMENT_START.test(s) || FRAGMENT_END.test(s)) return true;
  /* 괄호 짝 — 앞머리 번호(`1)` · OCR 테두리가 붙은 `! 1)`)의 닫는 괄호는 세지 않는다(리뷰 · 반영장학 자격 4줄이 통째로 사라졌다) */
  const body = s.replace(/^[^가-힣A-Za-z(（]*(?:\d{1,2}|[가-힣]|[①-⑳])\s*[)）]\s*/, '');
  const open = (body.match(/[(（]/g) || []).length, close = (body.match(/[)）]/g) || []).length;
  return close > open;
}

/* 자격이 아닌 것이 확실한 줄만 걷어낸다.
   ⚠️ '조건 낱말이 없으면 버린다'는 식의 일괄 규칙을 쓰지 말 것 — 2026-08-20에 세어 보니
   그렇게 버려지는 105줄 안에 `2026-1학기 종단추천장학 기수혜자`,
   `대한불교조계종 교육원의 장학추천 가능자`, `직전학기 평균성적이 0점인 경우 지원 불가`
   같은 **진짜 요건**이 섞여 있었다. 확실한 것만 이름을 대서 버린다. */
const NOT_REQ_LINE = [
  '^\\(.{1,14}\\)$',                       // (1 종) · (계속장학생) · (신규자) — 구분 머리표
  '^\\d+\\s?종$',
  '^합격일\\s?후|지급\\s?기간',              // 언제까지 주나 — 혜택이지 자격이 아니다
  '^총점\\s|\\(\\d+\\s?%\\)\\s*$|^배점',      // 배점표 — '비교과프로그램참여 (30%)'처럼 뒤에 붙는다
  '참고$|참고하시기|확인\\s?바랍|인정하지\\s?않음|첨부파일\\s*\\d*\\s*\\]?$',   // 참조·부연
].join('|');
const NOT_REQ_RE = new RegExp(NOT_REQ_LINE);

/* 표의 칸 하나가 통째로 줄이 된 것 — `국가고시` `모집부문` `재학여부` 같은 머리글이다.
   띄어쓰기가 없고 짧으며 서술로 끝나지 않는다.
   🔴 다만 **자격 범주 이름은 지킨다** — `북한이탈주민` `국적-몽골` 같은 것은 그 자체가 요건이다
   (전수로 세어 보니 16개 중 2개가 그랬다. 뭉뚱그려 버리면 진짜 자격이 사라진다). */
const BARE_CELL = /^\S{1,10}$/;   // 6자였을 때 `학자금지원구간`(7자)이 새어 나왔다

/* 🔴 하위 절 제목 — `1) 학업 성적 기준` `2) 경제적 기준` 처럼 **이름표로 끝나고 내용이 없는** 짧은 줄.
   번호를 떼면 이름표만 남는다. 2026-08-21 개발자 지적(사랑나눔): "'학업 성적 기준' 같은
   '요건'이 아닌 놈들이 쓰여 있다."
   ⚠️ 길이로 가른다 — `복학생인 경우, 휴학 직전학기 성적 기준`은 조건이 붙어 있어 진짜 요건이다.
   ⚠️ 자격 범주 이름(수급자·보훈 대상 등)은 짧아도 그 자체가 요건이라 지킨다(REAL_CATEGORY). */
const SUB_HEAD = /^.{0,12}(기준|조건|요건|대상자?|자격|구분|내역|사항|유형|항목)$/;

/* 🔴 제목 줄은 짧지 않을 수도 있다 — **콜론으로 끝나거나 꺾쇠·대괄호로 감싸면** 제목이다.
   `특성화 교육과정 수료 기준 (총 24학점 이수):` `<교내 장학금 지급 결격사유>` `[필수서류]`
   `근로장학생 자격 및 선발기준` — 길이로만 재면 전부 새어 나온다. */
const TITLE_LINE = /^[<\[［【].{2,30}[>\]］】]$|(기준|사유|서류|자격|항목|사항|요건|대상|방법)\s*(\([^)]*\))?\s*[:：]\s*$|^.{0,20}(자격\s?및\s?선발기준|선발\s?기준|결격\s?사유)$|^(제출|필수|선택|구비)?서류$/;

/* 서류·자료 이름으로 끝나는 줄 (증명서 규칙의 나머지 절반) — `…소득분위자료` `…모집요강` */
const DOC_TAIL = /(자료|요강|사본|서류|양식)\s*(\([^)]*\))?\s*$/;

/* 인원 안내 — `학술·봉사·설계 00명` `실현(창업) 0팀`.
   ⚠️ 앞에 조건이 붙어 있으면(`관악구 거주 대학 재학생(0명)`) 요건이므로 짧을 때만 본다. */
const HEADCOUNT_LINE = /^.{0,14}[\s(（]\s*\d+\s?(명|팀)\s*[)）]?\s*$/;

/* 우편번호·주소 — 접수처 주소가 자격 자리에 앉아 있었다(동산장학회) */
const ADDRESS_LINE = /^\[\d{5}\]|\d+번?길\s*\d/;

/* 일정 — `시간 및 장소 추후 개별 안내 예정` `7.13.(월) 10시 ~ 8.12(수) 15시까지` */
const SCHEDULE_LINE = /추후\s?(개별\s?)?안내|^\s*\d{1,2}\.\d{1,2}\.?\s*\([월화수목금토일]\)\s*\d{1,2}시/;

/* 🔴 연결·안내 문장 — `아래 두 가지 자격을 모두 충족하는 자` `아래 중 하나에 해당하는 자`.
   **그 자체로는 아무 조건도 말하지 않고** 다음 줄들을 가리키기만 한다. 화면에는 어차피
   그 다음 줄들이 이어 나오므로 한 자리만 차지하고, 5줄 상한이 있어 진짜 요건을 밀어낸다. */
/* 🔴 가리키기만 하는 줄 — 그 자체로는 아무 조건도 말하지 않는다. 화면에는 어차피
   가리키는 줄들이 이어 나오는데, 한 자리를 먹어 진짜 요건을 5줄 밖으로 밀어낸다.
   `아래 두 가지 조건을 모두 충족하는 학부 재학생` `이상 위 3개항 모두에 해당하는 자에 한함`
   같은 꼴을 2026-08-24 전수 조사에서 더 찾아 넓혔다. */
const POINTER_LINE = /^(?:[^.:：]{2,30}?(?:은|는)\s+)?(아래|다음|위|상기|이상\s*위)[^.]{0,30}(모두|중\s*하나|중\s*1\s*가지|각)?[^.]{0,20}(충족|해당|만족|같|참고|기재)[^.]{0,12}$/;   // `가족장학금을 신청할 수 있는 학생은 다음 3 가지 중 1 가지에 해당되어야 함` — 주어가 앞에 붙어도 가리킴 줄이다(2026-11-11 · 1단계)

/* 🔴 **선택지(OR) 구조를 잃지 않는다** (2026-08-24 · 설계 docs/designs/fit-score.md 조건 ⑤).
   `아래 세 가지 조건 중 하나를 만족하는 자` 다음 줄들은 **선택지**지 필수가 아니다.
   안내 줄을 그냥 지우면 선택지가 필수처럼 남아, 하나만 만족하는 학생이 0%가 된다
   (한국고등교육재단 동아시아연구장학생으로 실증 — 석사 재학생은 1번만 만족한다).
   `세 가지`처럼 **개수가 적혀 있으면 그 개수만큼**을 한 묶음으로 본다 — 짐작보다 정확하다. */
const ANY_OF_LINE = /(중\s*(하나|1\s*개|1\s*가지|한\s*가지|어느\s*하나)|둘\s*중|가지\s*중)[^.]{0,12}(만족|해당|충족)/;
const KOR_NUM = { 한: 1, 두: 2, 세: 3, 네: 4, 다섯: 5, 여섯: 6, 일곱: 7, 여덟: 8, 아홉: 9, 열: 10 };
/* 🔴 **선택지 수는 원문이 선택지 수를 말할 때만** 읽는다 (2026-11-16 · 리뷰 3차).
   `세 가지 중 하나` · `다음 3 가지 중 1 가지` · `둘 중` · `①·②·③ 중 하나` 처럼 **「N 가지(개) … 중」** 또는 나열이 있을 때만이다.
   `다음 중 1가지 이상 해당` 의 `1가지` 는 문턱이다 — 예전엔 그 1 을 선택지 수로 읽어 첫 항목만 묶고 나머지를 필수로 셌다
   (`가. 지원자격: 다음 중 1가지 이상 해당하는 자` 아래 1) 2) 3) — 수급자 학생이 평점 줄에서 틀린 미달). 말하지 않으면 0 — 선택지는 개요(optionRun)가 정한다. */
function anyOfCount(line) {
  const t = String(line || '');
  const m = t.match(/(\d{1,2}|한|두|세|네|다섯|여섯|일곱|여덟|아홉|열)\s*(?:개|가지)\s*(?:의\s*)?(?:[가-힣]{1,4}\s*)?중/);
  if (m) return /^\d/.test(m[1]) ? parseInt(m[1], 10) : (KOR_NUM[m[1]] || 0);
  if (/둘\s*중/.test(t)) return 2;
  const list = t.match(/((?:[^\s·,ㆍ]{1,8}\s*[·,ㆍ]\s*)+[^\s·,ㆍ]{1,8})\s*(?:항목\s*)?중/);
  return list ? list[1].split(/\s*[·,ㆍ]\s*/).filter(Boolean).length : 0;
}
/* 이 머리 줄이 **택1**(하나만 맞으면 된다)인가 — 가리킴 줄·「n개 이상」 머리 줄 두 길이 같이 쓴다(한 곳).
   · `1개(1가지·한 가지·하나) 이상` = 문턱 1 → 택1 · `중 하나`·`둘 중`·`가지 중 … 해당` → 택1
   · `2개 이상`·`모두` → 택1 아님(묶으면 하나만 맞아도 맞음 — 틀린 안심)
   · `… 해당하지 않는 경우 지급 불가` 처럼 **부정·제외**로 끝나는 줄은 택1 자격 묶음이 아니다(그 줄은 제외 규칙의 몫) */
const ANY_THRESHOLD_ONE = /(?:1\s*(?:개|가지)|한\s*가지|하나)\s*(?:의\s*)?(?:항목|조건)?\s*(?:을|를|에)?\s*이상/;
const ANY_THRESHOLD_MANY = /(?:[2-9]|1\d|두|세|네|다섯|여섯)\s*(?:개|가지)\s*(?:의\s*)?(?:항목|조건)?\s*(?:을|를|에)?\s*이상|모두\s*(?:를|에)?\s*(?:충족|해당|만족)/;
function pickOneHead(t) {
  const s = String(t || '');
  if (/(?:해당|충족|만족)\s*(?:하|되)?\s*지\s*(?:않|못)|미\s*충족|미\s*해당|(?:지급|신청|지원|수혜)\s*불가/.test(s)) return null;   // 괄호 부연(`휴학생 제외`)은 막지 않는다
  if (ANY_THRESHOLD_MANY.test(s.replace(/(\d{1,2}|한|두|세|네|다섯|여섯)\s*(?:개|가지)\s*(?:의\s*)?(?:[가-힣]{1,4}\s*)?중/, ''))) return null;
  if (!(ANY_OF_LINE.test(s) || ANY_THRESHOLD_ONE.test(s))) return null;
  return { count: anyOfCount(s) };
}
/* 🔴 **개요 번호 아래 「n개 이상 충족」 머리 줄** (2026-11-16 · 리뷰 — 충남대 사회 재환원 장학금).
   원문은 `가. 필수조건(모두 충족)` ↵ 1) 2) ↵ `나. 차등조건(1개 이상 충족 시 신청 가능, 해당하는 모든 조건의 증빙서류 제출 필수)` ↵ 1) 2) 3) 이다.
   POINTER_LINE 은 `아래·다음·위` 로 시작해야 하고 ANY_OF_LINE 은 `중 하나·가지 중` 을 찾아, 이 머리 줄이 그냥 버려졌다 —
   보호조치 종료자·수급자·보호조치 연장자 셋(**동시에 될 수 없는** 둘이 섞였다)이 모두 갖춰야 하는 요건으로 읽혔다.
   ① 짧은 이름표(차등조건·선택조건 …) 뒤 `(1개 이상 충족 …` · `: 다음 중 1개 이상 해당` 꼴 — **1개(하나·한 가지) 이상일 때만**이다.
      `2개 이상 충족` 은 '하나만 되면 된다'가 아니다 — 택1 묶음으로 보면 틀린 안심이 된다(건드리지 않는다).
   ② 어느 줄이 선택지인지는 **바로 아래 같은 꼴 번호 항목**으로 정한다(enumRun · 1) 2) 3) → 셋 · 아래 ④).
   ③ 머리 줄 자신은 POINTER_LINE 처럼 화면에 안 내보낸다 — 줄로 남기면 채점기(eligibility-report)가 '제목·이름표로 끝나는 줄'로 센다.
      대신 머리 줄 글자는 withMeta 항목의 `head` 로 따로 준다(pickHeadCaption · 2026-11-17) — 화면이 그 묶음 첫 줄 위에 이름표로 그린다(요건 줄로는 안 센다).
   ④ 🔴 묶음은 **원문의 개요**를 따른다(2026-11-16 리뷰 2차) — 머리 줄 바로 아래 같은 꼴 번호 항목들(joined 의 줄 자리)이고, 그 꼴이 아닌 첫 줄(`다.` 같은 형제·윗 번호 ·
      다른 꼴 글머리)에서 끝난다. 처음엔 '몇 줄 남았나'를 **내보낸 줄**로 셌다 — 선택지 하나가 잡음·날짜·중복으로 걸러지면 묶음이 다음 필수 줄
      (`다. 직전학기 평점 3.5 이상인 자`)까지 삼켜 평점 2.0 학생이 95% 가 됐다(틀린 안심). 걸러진 줄이 있어도 묶음의 끝은 그대로다.
      `다음 중 1가지 이상 해당` 의 `1가지` 는 **문턱**이다 — 선택지 수로 읽었더니 첫 항목만 묶이고 나머지 둘이 필수 요건이 됐다(anyOfCount 는 가리킴 줄 몫). */
const ANY_OF_HEAD = /^[가-힣A-Za-z ]{0,15}\s*[(（:：]\s*(?:(?:다음|아래)\s*)?(?:중\s*)?(?:1\s*개|1\s*가지|한\s*가지|하나)\s*(?:항목)?\s*이상\s*(?:을|를|에)?\s*(?:충족|해당|만족)/;
/* 🔴 번호 꼴은 **정확한 모양**으로 가른다 (2026-11-16 · 리뷰 3차). 예전엔 꼴을 넓은 갈래로 묶어
   `(1)` 과 `3)` · `가)` 와 `다.` · `2.1` 과 `3.`(그리고 번호가 아닌 `3.5 이상…`)을 같은 꼴로 봤다 — 그래서 `2) 차등조건(1개 이상 …)` ↵ `(1)` `(2)` ↵ `3) 직전학기 평점 3.5 이상인 자`
   에서 묶음이 다음 필수 형제 줄(평점)까지 삼켜 평점 2.0 학생이 미달 없이 통과했다(틀린 안심). 한국 공고의 개요는 `1.` > `가.` > `1)` > `가)` > `(1)` > `(가)` > `①` 이고 `2.1` 은 `2.` 아래다.
   `2.1`·`2.2` 는 윗 번호(2)까지 같아야 같은 꼴이다 · `3.5 이상`·`2026. 2학기` 같은 숫자 줄은 번호가 아니다. */
function enumShape(line) {
  const s = String(line || '');
  if (/^\s*[(（]\s*\d+\s*[)）]/.test(s)) return '(d)';
  if (/^\s*[(（]\s*[가-하]\s*[)）]/.test(s)) return '(k)';
  const dd = s.match(/^\s*(\d{1,2})\.\d{1,2}(?:\.\d{1,2})*\.?\s+(?!이상|이하|미만|초과|만점|점|%|학점|배)/);
  if (dd) return `d.d:${dd[1]}`;
  if (/^\s*\d+\s*[)）]/.test(s)) return 'd)';
  if (/^\s*\d+\s*\.(?!\s*\d)/.test(s)) return 'd.';
  if (/^\s*[①-⑳]/.test(s)) return '①';
  if (/^\s*[가-하]\s*[)）]/.test(s)) return 'k)';
  if (/^\s*[가-하]\s*\.(?!\s*\d)/.test(s)) return 'k.';
  const b = s.match(/^\s*([-·•▪])\s/);
  return b ? `b${b[1]}` : '';
}
/* 머리 줄 바로 아래 **같은 모양** 번호 항목이 몇 줄 이어지나 — 모양이 다른 첫 줄에서 끝난다.
   머리 줄 자신과 같은 모양이면 그 줄들은 아래 항목이 아니라 **형제**다(`2) 차등조건(…)` ↵ `3) …`) — 묶지 않는다 */
function enumRun(lines, start, headLine) {
  const shape = enumShape(lines[start]);
  if (!shape) return 0;
  if (headLine != null && enumShape(headLine) === shape) return 0;
  let n = 0;
  while (start + n < lines.length && enumShape(lines[start + n]) === shape) n += 1;
  return n >= 2 ? n : 0;
}
/* 택1 머리 줄 아래 선택지가 joined 의 몇 줄인가 — **원문 개요로** 끝을 정한다(걸러진 줄이 있어도 끝은 그대로 · ANY_OF_HEAD 머리말 ④).
   · 번호 항목이면 같은 모양이 이어지는 데까지(원문이 선택지 수를 말하면 그 수를 넘지 않는다)
   · 번호가 없으면 원문이 선택지 수를 말할 때만(`다음 3 가지 중 1 가지`) — 번호 없는 줄이 이어지는 데까지, 그 수를 넘지 않는다.
     수를 말하지 않으면 묶지 않는다 — 어디서 끝나는지 모르는데 묶으면 다음 필수 줄을 삼킨다(틀린 안심) */
function optionRun(lines, start, headLine, count) {
  if (enumShape(lines[start])) {
    const run = enumRun(lines, start, headLine);
    return count > 0 ? Math.min(count, run) : run;
  }
  if (!(count > 0)) return 0;
  let n = 0;
  while (start + n < lines.length && n < count && !enumShape(lines[start + n]) && !SH.sectionOf(String(lines[start + n] || ''))) n += 1;
  return n;
}
/* 🔴 **택1 묶음의 머리 줄을 화면 이름표로** (2026-11-17 · 충남대 사회 재환원 장학금 auto-0713no2516266sitedvscdkr).
   엔진은 「나. 차등조건(1개 이상 충족 시 신청 가능, …)」 아래 셋을 한 요건(택1)으로 세는데, 화면은 머리 줄을 숨긴 채 셋을 평평하게 늘어놓아
   학생이 셋 다 갖춰야 하는 요건으로 읽었다(보호조치 종료자·연장자는 동시에 될 수 없다). 머리 줄을 **원문 그대로**(앞머리 번호·글머리만 떼고) 돌려준다.
   ⚠️ 이건 요건 줄이 아니다 — out(요건 줄)에 넣지 않고 withMeta 항목의 `head` 칸으로만 준다. 그래서 적합도(fitDetail)·✓✕·채점기(eligibility-report)·5줄 상한이 세지 않는다.
   그리는 곳은 app.js eligibilityRowsHtml(상세 시트) · what-shows 도 같은 칸을 찍는다 */
function pickHeadCaption(line) {
  return decodeEntities(String(line || ''))
    .replace(/^\s*(?:(?:[\uE000-\uF8FF]|[\uDB80-\uDBFF][\uDC00-\uDFFF])+|[(（]\s*(?:\d{1,2}|[가-하])\s*[)）]|[①-⑳]|\d{1,2}(?:\.\d{1,2})+\.?(?=\s)|\d{1,2}\s*[.)）]|[가-하]\s*[.)）]|[oOㅇ](?=\s)|[\-–—•▪▶▷◆◇○●■□▣★♦⇒◦∙❍◎￭·ㆍ*◌◍]+)\s*/, '')
    .replace(/\s+/g, ' ')
    .trim();
}
/* `서울시민(성인)` 은 표 칸이 아니라 대상이다(2026-10-04 · 대외활동 표본) — 시민·도민·구민·군민·성인·청년·누구나 */
const REAL_CATEGORY = /(자|생|중|상|하|명|원)$|북한이탈|새터민|다문화|기초생활|차상위|국적|유공|보훈|장애|한부모|다자녀|(?:시|도|구|군)민|성인|청년|누구나/;
const isTableCell = (t) => BARE_CELL.test(t) && !REAL_CATEGORY.test(t);

/* 🔴 **갈래 이름을 남긴다** (2026-10-12 · 카드 분석 조각 2). 대전청년내일재단 성취장학(등록 11건)은 `대전 소재 대학` / `타지역 소재 대학`
   두 갈래 아래 ①②③을 따로 적는다. 갈래 이름 줄은 요건 신호가 없어 버려지고, 두 갈래의 ①②③이 한 목록에 섞여
   `본인이 … 대전에 주소` 와 `본인 또는 부모가 … 대전에 주소` 가 나란히 보였다. 이름 줄은 그대로 안 보이되 그 아래 줄 앞에
   〔갈래〕 를 붙인다 — 판정은 parse-requirements 가 꼬리표를 떼고 본다(BRANCH_TAG · untag). 절이 바뀌거나 다른 갈래를 만나면 끝난다.
   ⚠️ 좁게 잡는다 — `○○ 소재 대학(교)` 꼴이고 **바로 다음 줄이 번호 항목**(①·가.·1))일 때만. 리뷰(2026-10-12)가 잡았다:
      `대전 소재 대학생`·`서울 소재 대학교`·`충청북도 소재 전문대학` 은 그 자체가 요건 줄인데 첫 판은 이것까지 삼켜 카드에서 지웠다.
      `대학생`·`전문대학` 은 빼고, 다음 줄 조건으로 '목록의 제목'임을 확인한다. */
const BRANCH_LABEL = /^[(（]?\s*[가-힣·]{2,8}\s?소재\s?대학교?\s*[)）]?\s*[:：]?$/;
const ENUM_START = /^\s*(?:[①-⑳]|[가-하]\s*[.)]|\d+\s*[.)]|[-·•]\s)/;
function requirementLines(sch, lines, opts) {
  /* 🔴 유료 카드 읽기가 읽은 공고(`sch.cardRead` · applyCardRead)는 **거르지 않고 그대로** 낸다 (2026-11-15 · 설계 paid-card-reading.md 4절).
     그 줄들은 모델 둘이 칸을 나눠 읽고 기계 대조·일치 검사를 통과한 것이다 — 아래 무료 길의 잡음 규칙을 다시 걸면 「받을 수 없는 경우」 4줄이
     통째로 숨는다(시안에서 실제로 그랬다). 자격·제외·우선 줄은 이미 칸이 갈려 있어서, 자격 줄에서 제외·우선을 다시 골라내지 않는다.
     ⚠️ 그 공고의 제 줄 배열을 넘겼을 때만이다 — 다른 줄 묶음(층2 칸 등)을 넘기면 아래 무료 길로 간다 */
  if (sch && sch.cardRead && Array.isArray(sch.cardRead.eligibility)) {
    const own = !lines || lines === sch.eligibilityLines;
    const asIs = (arr) => (arr || []).map((x) => String(x || '').trim()).filter(Boolean);
    if (opts && opts.onlyPriority && own) return [];
    if (opts && opts.onlyExclude && own) return [];
    if (lines && lines === sch.eligibilityExcludes && Array.isArray(sch.cardRead.excludes)) return asIs(lines);
    if (lines && lines === sch.eligibilityPriority && Array.isArray(sch.cardRead.priority)) return asIs(lines);
    if (own) { const out = asIs(sch.eligibilityLines); return opts && opts.withMeta ? out.map((text) => ({ text, group: 0, aside: false })) : out; }
  }
  const keepPriority = !!(opts && opts.keepPriority);   // '먼저 뽑는 기준' 블록을 그릴 때만 참
  /* `loose` — '제외 대상'·'먼저 뽑는 기준' 블록을 그릴 때만 참.
     그 블록들은 애초에 자격이 아니므로 '요건임을 증명하라'를 적용하면 통째로 사라진다. */
  const loose = !!(opts && (opts.loose || opts.keepPriority || opts.onlyExclude));
  const raw = lines || (sch && sch.eligibilityLines) || [];
  /* ① 먼저 이어지는 줄을 붙인다 — 정리·거르기는 **붙인 뒤에** 해야 한다.
     (붙이기 전에 거르면 앞줄이 잡음 규칙에 걸려 사라지고 뒷줄만 덩그러니 남는다) */
  const joined = [];
  for (const l of raw) {
    const s = String(l || '').trim();
    if (!s) continue;
    const prev = joined[joined.length - 1];
    if (prev && (CONTINUES.test(prev) || (PARTICLE_END.test(prev) && looksFragment(s)) || plainTail(prev, s)) && (prev + ' ' + s).length <= 160) joined[joined.length - 1] = `${prev} ${s}`;
    else joined.push(s);
  }
  const out = [];
  const moved = [];   // 순위로 옮긴 줄 — 자격이 통째로 비면 되돌린다 (아래)
  const sectMoved = [];   // '선발기준' **절**에 있던 줄 — 이건 되돌리지 않는다 (아래 주석)
  let inNonElig = false;   // 지금 읽는 줄이 '제출서류'·'자기소개' 절 안인가 (위 주석)
  /* 🔴 공고가 스스로 적어 둔 절 경계를 **버리지 않고 쓴다** (2026-08-24 개발자 지적).
     `◎ 신청 자격` / `◎ 지원 제외 대상` / `4. 선발기준`이 줄 목록 안에 그대로 들어 있는데,
     예전에는 아래 TITLE_LINE이 그 머리글을 **지워 버리고** 줄마다 낱말로 소속을 다시
     알아맞혔다. 그래서 제외 대상이 지원 자격으로 새어 나갔다 —
     시립대 활동도우미에서 `휴학생, 졸업생, 자퇴생, 대학원생…`이 '지원 자격'에 떴다.
     휴학생이 그 줄을 보고 자기가 된다고 읽는, **자격이 뒤집혀 보이는 실패**다.
     판정은 section-head.js 한 곳에 있다(발췌기·감사도 같은 파일을 쓴다 — 베끼지 말 것). */
  let sect = 'qualify';   // 머리글을 만나기 전까지는 자격 절로 본다(대개 자격부터 적는다)
  let branch = '';        // 지금 읽는 줄이 어느 갈래(`대전 소재 대학`) 아래인가 — 비면 갈래 없음 (조각 2)
  let asideSect = false;  // 지금 절이 ※ 곁말에서 온 것인가 (아래 주석)
  let asideBase = 'qualify';   // 곁말 전에 있던 절 — 번호 항목을 만나면 여기로 돌아온다
  let anyGroup = 0;   // 몇 번째 묶음인가 (위 주석)
  let headEnd = -1, headGroup = 0;   // 택1 묶음(가리킴 줄 · 「n개 이상 충족」 머리 줄) — joined 의 몇 번째 줄 **앞까지**인가 / 묶음 번호 (ANY_OF_HEAD 머리말 ④ · optionRun)
  const groupHead = {};            // 묶음 번호 → 그 묶음을 연 머리 줄(원문 그대로 · pickHeadCaption) — 화면 이름표 전용, 요건 줄 아님
  const meta = [];                 // out과 같은 순서로 각 줄의 묶음 번호
  const aside = [];                // out과 같은 순서 — 그 줄이 ※ 예외 참고인가 (2026-10-15)
  let caseRun = false, caseGroup = 0;   // 연달아 오는 '경우별 분기'를 한 묶음으로 (아래 주석)
  for (let li = 0; li < joined.length; li += 1) {
    const l = joined[li];
    let t = tidyRequirement(l);
    const head = SH.sectionOf(l) || SH.sectionOf(t);
    /* 🔴 `※ 신청불가자: …` 같은 **곁말**은 절을 바꾸지 않는다 (2026-08-24 전수 조사).
       이화 국가근로는 `가./나./다.` 자격 목록 **중간에** ※로 신청불가자를 적고 다시 `라.`로
       자격을 잇는다. ※를 절 머리글로 보면 그 뒤 `라. 국가근로장학금 1차 신청을 완료한 학생`
       (진짜 요건)까지 '제외돼요'로 넘어간다. 곁말은 자기 줄에만 걸리고,
       다음 **번호 항목**(가./나./1)/①)을 만나면 원래 절로 돌아온다. */
    const isAside = /^\s*[※*]/.test(String(l || ''));
    const isEnum = /^\s*(?:[가-하]\s*[.)]|\d+\s*[.)]|[①-⑳])/.test(String(l || ''));
    if (isEnum && asideSect) { sect = asideBase; asideSect = false; }
    if (head) {
      if (isAside) { asideSect = true; asideBase = sect; }
      else asideSect = false;
      sect = head;
      branch = '';   // 절이 바뀌면 갈래도 끝난다 (조각 2)
      /* 🔴 머리글 뒤에 내용이 붙어 있으면 그 내용은 살린다 — `2) 추천대상 : 4년제 대학교…`.
         버리면 그 공고의 **유일한 자격 줄**이 사라진다(동산장학회로 실증). */
      const rest = SH.headRest(l);
      if (!rest) continue;
      t = tidyRequirement(rest);
    }
    /* 갈래 이름 줄(`대전 소재 대학`) — 안 보이되 아래 줄에 〔갈래〕 로 남긴다 (위 BRANCH_LABEL 주석 · 자격 블록만) */
    if (!loose && BRANCH_LABEL.test(t) && ENUM_START.test(joined[li + 1] || '')) {
      branch = t.replace(/^[(（]\s*|\s*[)）]\s*[:：]?$|\s*[:：]$/g, '').trim();
      continue;
    }
    /* 자격 블록을 그릴 때는 자격 절 밖의 줄을 담지 않는다.
       `loose`(제외·순위 블록)일 때는 이 잣대를 대지 않는다 — 그 블록은 애초에 자격이 아니다. */
    /* 🔴 '선발기준' 절을 **통째로** 자격에서 빼면 진짜 요건이 사라진다 (2026-08-24 회귀).
       유흥수 장학금은 `1) 선발기준` 아래 첫 줄이 `2026년 2학기 재학생`이다 — 뽑는 순서가
       아니라 넘어야 하는 선인데, 절째로 빼자 어느 칸에도 안 남았다(잡음보다 나쁜 실패).
       그래서 절이 아니라 **줄**을 본다:
         · 옮긴다 — `종합적으로 평가하여 선발` `기참여자 가산점` `평점이 높은 학생`
         · 남긴다 — `2026년 2학기 재학생` `직전학기 성적 백분위 70점 이상인 재학생` */
    if (!loose && sect === 'exclude' && POSITIVE_REQ.test(t)) {
      // 제외 절에 있어도 긍정으로 적힌 줄은 자격이다 (위 POSITIVE_REQ 주석)
    } else if (!loose && sect === 'select'
               && !(SELECT_VERB.test(t) || (PRIORITY_LINE.test(t) && !HARD_THRESHOLD.test(t)))) {
      // 자격으로 통과시킨다 (아래 공통 검사는 그대로 받는다)
    } else if (!loose && sect !== 'qualify') { if (sect === 'select') sectMoved.push(t); continue; }
    if (NON_ELIG_SECTION.test(t)) { inNonElig = true; continue; }
    if (ELIG_SECTION.test(t)) inNonElig = false;
    if (inNonElig && !loose) continue;
    // 다듬은 뒤에 검사한다 — "3 ) 금 액 : …"은 번호를 떼야 '금액' 줄인 것이 드러난다
    /* 🔴 `※` 곁말을 **내용도 안 보고** 버리면 안 된다 (2026-08-27 전수 조사).
       ※ 로 시작하는 자격 줄이 95개인데 한 줄도 화면에 못 나가고 있었다. 그중에는
       버려선 안 되는 것이 섞여 있다:
         · `※ 졸업유예자, 휴학생, 대학원생, 세종캠퍼스 학생은 지원 불가`  (25건)
           → 제외 칸에도 못 가서, 그 학생이 **자기가 된다고 읽는다.** 자격이 뒤집혀
             보이는 실패라 잡음보다 나쁘다.
         · `※ 10학기 이하 후기 이중전공자는 등록금 전액 납부 시 신청 가능`
           → 본문 규칙(`8학기 이하`)을 뒤집는 **예외 자격**이다. 빠지면 되는 학생이 안 된다고 나온다.
       ⚠️ 그렇다고 ※ 를 통째로 열면 2026-08-02에 개발자가 지적한 그 잡음이 되살아난다
          (`※ 예산 범위 내 학교 지급기준에 의거하여 …`, `※ 동점자 처리기준 : …`).
       그래서 이 저장소 방식대로 **증명한 줄만** 통과시킨다 — 제외를 말하거나(EXCLUDE_LINE),
       '누구는 신청 가능' 꼴이거나(AFFIRM_ELIG). 나머지 ※ 는 예전처럼 버린다. */
    /* ※ 곁말은 증명한 줄만 통과 (아래 주석). 예전엔 이 자리에서 **원문 줄 전체**에
       REQ_NOISE 를 댔는데, 그러면 괄호 안 낱말까지 걸려 진짜 요건이 죽었다(바로 아래 참조).
       ※ 판정만 원문으로 하고, 잡음 판정은 다듬은 줄로 한다. */
    /* ⚠️ `isAside` 는 `※` 와 `*` 둘 다다(절 판정용). 버리는 것은 **※ 뿐**이다 —
       `*` 까지 버리면 멀쩡한 요건 줄이 같이 죽는다(2026-08-28에 실제로 그렇게 만들었다가 되돌림). */
    const asideProven = EXCLUDE_LINE.test(t) || AFFIRM_ELIG.test(t) || (ASIDE_RESIDENCE.test(t) && !ASIDE_RES_NOT.test(t));
    /* 🔴 **괄호가 곧 구조**인 부류는 괄호를 떼기 전에 먼저 거른다 (2026-08-28).
       `학업성적(50) + 취창업준비계획(20) + 면접(30)` 은 괄호를 떼면 `학업성적 + …` 가 되어
       배점표 규칙이 무력해진다 — 배점표가 지원 자격으로 새는 것이 개발자가 네 번 지적한 그 잡음이다.
       아래의 '괄호는 부연' 규칙과 반대 방향이라, 순서로 갈라 둔다. */
    /* `성적 35% + 생활정도 50% + 경주시 거주기간 15%` — 퍼센트를 더하는 배점표도 같은 부류다(2026-10-03 · 사는 곳 판정이 이 줄을 '미달 이유'로 띄웠다) */
    const STRUCT_NOISE = /\(\d{1,3}\)\s*\+.*\(\d{1,3}\)|\(\d+\s?%\)\s*$|\(\d{1,3}\s?점\)|\d{1,3}\s?%\s*\+.*\d{1,3}\s?%|\)\s*[:：]\s*\d{1,3}\s?점\s*$/;   // `학업성적(백분위): 20점` 배점표 행도 괄호가 구조다(2026-11-11 · 1단계)
    if (!loose && STRUCT_NOISE.test(t)) continue;
    /* 잡음 판정은 **원문 줄에서 괄호 부연만 뗀 것**으로 본다.
       · 원문으로 봐야 하는 이유 — `^배점`·`^총점` 처럼 **줄 앞**을 보는 규칙이 있는데,
         다듬은 줄은 이름표(`배점 :`)를 이미 떼어 내서 그 규칙이 통째로 뚫린다.
       · 괄호를 떼야 하는 이유 — `… 확정된 자 (국가장학 필수 신청, 미신청시 수혜 불가)` 가
         괄호 안 `미신청시` 하나 때문에 죽었다. 괄호 밖이 그 줄의 주장이다.
       · 증명된 ※ 곁말은 기호를 떼고 본다(그 기호 자체가 REQ_NOISE 의 첫 항목이라). */
    let noiseProbe = String(l || '').replace(/\s*[(（][^)）]*[)）]\s*/g, ' ').replace(/\s+/g, ' ').trim();
    if (asideProven) noiseProbe = noiseProbe.replace(/^[※*]\s*/, '');
    if (REQ_NOISE.test(noiseProbe.length >= 4 ? noiseProbe : String(l || ''))) continue;
    /* 다듬은 뒤에야 드러나는 잡음도 본다 — `3 ) 금 액 : …` 은 번호를 떼야 '금액' 줄인 것이 보인다.
       여기서도 괄호는 부연이라 떼고 본다(위와 같은 이유). */
    const bareNoise = t.replace(/\s*[(（][^)）]*[)）]\s*/g, ' ').replace(/\s+/g, ' ').trim();
    if (REQ_NOISE.test(bareNoise.length >= 4 ? bareNoise : t)) continue;
    if (!loose && DOC_COUNT_TAIL.test(t)) continue;
    if (NOT_REQ_RE.test(t) || isTableCell(t)) continue;
    const ranks = PRIORITY_LINE.test(t) && !HARD_THRESHOLD.test(t);
    if (!keepPriority && ranks) { moved.push(t); continue; }   // 자격 블록에서는 뺀다 (위 주석)
    /* 자격 줄 안에 섞여 있던 순위 기준을 **주워서 옮길 때**만 참 — 버리지 않는다는 약속을
       지키는 자리다(자격에서 뺐는데 아무 데도 안 나오면 그건 그냥 삭제다). */
    /* 🔴 제외 줄은 **어느 절에 있든** 제외 블록으로 모은다 (2026-08-24).
       예전엔 발췌기가 따로 뽑아 둔 `eligibilityExcludes`만 봤다. 그래서 자격 절 안에 섞여
       있던 제외 줄(동산장학회 `정학·퇴학 등 징계 처분을 받은 학생은 제외`)은 갈 곳이 없어
       자격으로 뜨거나 통째로 사라졌다. 긍정으로 적힌 줄은 자격이므로 여기서 뺀다. */
    if (opts && opts.onlyExclude) {
      if (POSITIVE_REQ.test(t)) continue;
      /* 🔴 괄호 **안**의 '지원 불가'로 줄을 제외 블록에 넣으면 안 된다 (2026-08-24).
         `2026학년도 2학기 정규 등록 예정자 (※ 휴학 예정자 지원 불가)`는 **자격 줄**이고
         괄호는 부연일 뿐이다. 넣으면 같은 줄이 자격·제외 두 곳에 뜬다(실측 9줄).
         자격 블록이 쓰는 잣대와 **같은 규칙**이다 — 갈라지면 또 어긋난다. */
      if (NOT_AN_EXCLUSION.test(t)) continue;   // 면제·산정 규칙은 제외가 아니다 (위 주석)
      /* 끝이 '…선발 가능'이면 그 줄의 주장은 자격이다 (위 ENDS_AFFIRM 주석) */
      if (AFFIRM_ELIG.test(t) && ENDS_AFFIRM.test(t)) continue;
      const bareEx = t.replace(/\s*[(（][^)）]*[)）]\s*$/, '').trim();
      const pureEx = EXCLUDE_LINE.test(bareEx.length >= 4 ? bareEx : t);
      if (!(sect === 'exclude' || pureEx)) continue;
      /* 🔴 말투 (2026-08-24 개발자 지시 — "그냥 ~인 경우라고만 쓰는 게 사람같은 말투").
         블록 제목이 이미 '이런 경우는 제외돼요'이므로 꼬리의 '…참여 불가'는 같은 말이
         두 번이다: `학칙 등에 따라 징계 중인 경우 해당 기간 내 사업 참여 불가`
         → `학칙 등에 따라 징계 중인 경우`. '경우'로 끊을 수 있을 때만 손댄다. */
      t = t.replace(/^(.*?경우)\s*[^)]*?(참여|참가|지원|신청|지급|수혜)\s*불가\s*$/, '$1');
    }
    if (opts && opts.onlyPriority && !ranks
        && !(sect === 'select' && (SELECT_VERB.test(t) || PRIORITY_LINE.test(t)))) continue;
    /* '먼저 뽑는 기준' 블록에 **제외 줄**을 넣지 않는다 — 그건 '이런 경우는 제외돼요' 몫이다
       (동산장학회: `정학·퇴학 등 징계 처분을 받은 학생은 제외`가 순위로 떠 있었다). */
    if (opts && opts.onlyPriority && EXCLUDE_LINE.test(t)) continue;
    // 문턱 줄은 자격 블록으로 이미 나갔다 — 두 블록에 같은 줄을 띄우지 않는다
    if (opts && opts.onlyPriority && sect === 'select' && HARD_THRESHOLD.test(t) && !SELECT_VERB.test(t)) continue;
    /* ⚠️ 여기서 REAL_CATEGORY를 쓰면 안 된다 — 그건 짧은 **표 칸** 판정용이라
       `(자|생|중|상|하|명|원)$`처럼 느슨해서 `지원 제외 대상`의 '상'까지 자격으로 봤다.
       제목에서 지켜야 할 것은 **진짜 자격 범주 이름뿐**이므로 좁게 적는다. */
    if (SUB_HEAD.test(t) && !/수급|차상위|보훈|유공|장애|다자녀|한부모|새터민|북한이탈|다문화|국적/.test(t)) continue;
    /* 학부/대학원 기준을 나란히 적은 표의 칸(`일반대학원생 : …`)은 학부생에게 해당이 없다.
       화면에 남겨 두면 100%인데 아무 표시도 없는 줄이 되어 혼란스럽다(2026-08-24 개발자 지적).
       ⚠️ **대상을 말하는 문장은 지우지 않는다** — 그 줄이 사라지면 '내 것이 아니다'라는
          사실 자체가 화면에서 없어진다(2026-09-12 · 핵심-4). 학위 축이 ✓/✕ 를 붙인다. */
    if (!loose && PR2.gradTarget(t) === 'label') continue;
    if (ANY_OF_HEAD.test(t) && !POINTER_LINE.test(t)) {
      /* 개요 번호 아래 「1개 이상 충족」 머리 줄 — 아래 번호 항목들을 택1 묶음으로 연다. 줄 자신은 가리킴 줄(POINTER_LINE)과 같이 안 내보낸다(위 ANY_OF_HEAD 머리말) */
      const ph = pickOneHead(t);   // 🔴 `1가지 이상` 의 1 은 문턱이지 선택지 수가 아니다(anyOfCount 는 원문이 선택지 수를 말할 때만 · 머리말 ④)
      const n = ph ? optionRun(joined, li + 1, l, ph.count) : 0;
      if (n > 0) { headEnd = li + 1 + n; headGroup = (anyGroup += 1); groupHead[headGroup] = pickHeadCaption(l); continue; }
    }
    if (POINTER_LINE.test(t)) {
      /* 안내 줄 자신은 화면에 안 내보내되, '여기부터 선택지'라는 사실은 남긴다 — 끝은 위 「n개 이상」 머리 줄과 **같은 개요 규칙**(optionRun · headEnd)으로 정한다.
         🔴 예전엔 '몇 줄 남았나'를 내보낸 줄로 셌다 — 선택지 하나가 걸러지면 묶음이 다음 필수 줄을 삼켰다(리뷰 3차) */
      const ph = pickOneHead(t);
      const n = ph ? optionRun(joined, li + 1, l, ph.count) : 0;
      if (n > 0) { headEnd = li + 1 + n; headGroup = (anyGroup += 1); groupHead[headGroup] = pickHeadCaption(l); }
      continue;
    }
    /* 제목 판정은 **공백을 없애고** 본다 — 한글 문서가 `제 출 서 류`처럼 자간을 벌려 쓴다 */
    if (TITLE_LINE.test(t) || TITLE_LINE.test(t.replace(/\s+/g, ''))) continue;
    if (/^[~〜]/.test(t)) continue;          // `~ ④ 모두 만족하는 자` — 앞이 잘린 조각
    if (DOC_TAIL.test(t)) continue;
    /* 인원 안내는 **요건이 함께 적혀 있지 않을 때만** 버린다 —
       `관악구 거주 대학 재학생(0명)`은 인원이 뒤에 붙었을 뿐 진짜 요건이다(실증). */
    if (HEADCOUNT_LINE.test(t) && !/거주|재학|학년|이상|이하|구간|성적|전공|수급|출신/.test(t)) continue;
    if (ADDRESS_LINE.test(t)) continue;
    if (SCHEDULE_LINE.test(t)) continue;
    if (t.length < 4 || t.length > 160) continue;
    if (!loose && looksFragment(t)) continue;   // 앞이 잘린 조각 (위 FRAGMENT_START 주석)
    /* 글 제목이 자격 줄에 섞여 온 것 — `2026년 1인가구 행복 동행사업 … 참여자 모집`·`청년이라면 한 번쯤 꼭 읽어야 할 알기쉬운 청년 정책`
       (대외활동 게시판 옆 띠의 제목 · 2026-10-15). 요건 문장은 `…모집`·`…안내`·`…정책` 으로 끝나지 않는다 */
    if (!loose && t.length >= 12 && /(?:참여자|대상자|지원자|학생)?\s*(?:모집|안내|공고|이벤트|정책|캠페인)\s*$/.test(t)) continue;
    if (/^(신청\s?자격|지원\s?자격|지원\s?대상|신청\s?대상|모집\s?대상|선발\s?대상|자격\s?요건)$/.test(t)) continue;
    /* ── 🔴 자격 블록에는 **요건임을 증명한 줄만** 나간다 (2026-08-23) ──
       버릴 것을 열거하는 대신 통과 조건을 뒤집었다. 왜 그랬는지는 REQ_SIGNAL 첫머리 참조.
       세 겹으로 본다:
         ① 자격이 아닌 것이 스스로 드러내는 표지가 있으면 버린다(일정·배점·평가)
         ② 제외 대상은 버리지 않고 '이런 경우는 제외돼요' 블록으로 자리를 옮긴다
         ③ 요건 신호가 하나도 없으면 안 보여 준다 — 모른다고 말하는 편이 낫다 */
    if (!loose) {
      /* 🔴 괄호 **안**은 부연이다 — 잡음 판정도 괄호를 떼고 본다 (2026-08-28).
         `직전학기 C⁰ 수준(70/100점 만점) 이상인 재학생`
         `직전 이수학점 3.5 이상 (4.5 만점) 인 자에 한함`
         이 줄들의 `만점`은 배점표 표지가 아니라 **성적 척도**인데, 배점표 규칙에 걸려
         진짜 성적 요건이 통째로 사라지고 있었다. 줄의 주장은 괄호 밖에 있다.
         ⚠️ 괄호를 떼고도 잡음이면 그대로 버린다 —
            `Dream PATH 마일리지 점수 적용 : 매학기 70점 만점 적용` 은 여전히 잡음이다. */
      const bareAll = t.replace(/\s*[(（][^)）]*[)）]\s*/g, ' ').replace(/\s+/g, ' ').trim();
      if (NOT_A_REQUIREMENT.test(bareAll.length >= 6 ? bareAll : t)) continue;
      /* 🔴 괄호 **안**의 '지원불가'로 줄을 통째로 버리면 안 된다 (2026-08-24) —
         `2026년 2학기 재학생 (휴학예정자 지원불가)`는 요건이고 괄호는 부연일 뿐인데,
         제외 규칙에 걸려 **진짜 자격이 조용히 사라지고 있었다**(잡음보다 나쁜 실패).
         괄호를 떼고도 여전히 제외를 말하는 줄만 옮긴다. 괄호가 곧 전부인 줄
         (`(타 장학금 수혜자 지원 불가)`)은 떼면 빈 껍데기라 그대로 본다. */
      const bare = t.replace(/\s*[(（][^)）]*[)）]\s*$/, '').trim();
      if (EXCLUDE_LINE.test(bare.length >= 4 ? bare : t) && !NOT_AN_EXCLUSION.test(t)
          && !(AFFIRM_ELIG.test(t) && ENDS_AFFIRM.test(t))) continue;
      /* 요건 신호도 **괄호를 떼고 한 번 더** 본다 (2026-11-12 · 충북대 푸른등대 2차) — 「…관련 학과 전공자(기부장학사업별 지원기준 상이)」 는
         줄의 주장이 괄호 밖에서 「…자」 로 끝나는데, 꼬리 괄호가 끝 꼴(`…자$`)을 가려 공고의 **유일한 자격 줄**이 화면에서 사라졌다.
         위 잡음 판정과 같은 원칙(괄호는 부연)이다 · 괄호를 떼고 6자도 안 남는 줄은 그대로 본다(괄호가 곧 내용).
         🔴 꼬리 괄호가 **장학금·유형 이름**(`…수상실적이 있는 자(특기장학금)`)이면 부연이 아니라 **그 줄이 어느 소제도의 요건인가**다 — 떼고 살리면
         다른 소제도로 낼 학생에게 틀린 미달이 붙는다(전후 대조에서 충북인재평생교육진흥원이 수상 실적 없는 학생에게 ✕ 를 받았다). 그런 줄은 살리지 않는다 */
      if (!REQ_SIGNAL.test(t) && !(bareAll.length >= 6 && REQ_SIGNAL.test(bareAll) && !PAREN_SUBPROGRAM.test(t) && !PAREN_SOFT.test(t))) continue;
    }
    const shown = branch ? `〔${branch}〕 ${t}` : t;   // 갈래 꼬리표 (조각 2) — 판정은 parse-requirements 가 떼고 본다
    if (!out.includes(shown)) {
      out.push(shown);
      /* ※ 곁말로 들어와 '누구는 신청 가능' 으로 통과한 줄은 요건이 아니라 **예외 참고**다(면학장학금 `10학기 이하 후기 이중전공자는 … 신청 가능`).
         화면은 옅게 보이고 적합도 분모에서 뺀다(fitDetail) — 요건으로 세면 '확인 필요'가 부풀어 적합도가 깎였다(2026-10-15) */
      /* `… 장학금 미수혜자인 경우에만 지원 가능` 은 예외가 아니라 **제한**이다(리뷰 2026-10-15 · 인송문화재단) — 참고로 옅게 두면 '요건 아님'으로 읽힌다 */
      aside.push(isNoteLine(t) || (isAside && !EXCLUDE_LINE.test(t) && AFFIRM_ELIG.test(t) && !/에만|만\s?(?:신청|지원|가능)/.test(t)));
      /* 🔴 연달아 오는 경우 분기는 **한 요건**이다 — 따로 세면 분모가 부풀어
         정읍시민이 요건 7개(실제 4개)로 잡혔다. 첫 분기에서 묶음을 열고 이어 붙인다. */
      if (PR.caseBranch(t)) {
        if (!caseRun) { caseGroup = (anyGroup += 1); caseRun = true; }
        meta.push(caseGroup);
      } else {
        caseRun = false;
        meta.push(li < headEnd ? headGroup : 0);   // 0 = 반드시 충족 / 1 이상 = 그 묶음 중 하나만
      }
    }
    /* 5줄이면 충분하다 — 더 늘어놓으면 학생이 안 읽는다. 사람이 정리한 것처럼 보여야 한다.
       못 담은 것은 바로 아래 '원문 보기'로 갈 수 있다. */
    if (!(opts && opts.all) && out.length >= 5) break;
  }
  /* 🔴 자격 칸을 **비우면서까지** 순위를 걷어내지는 않는다 (2026-08-24) —
     학계장학문화재단은 `소득분위가 낮고 학업성적이 우수한 학생`이 공고의 유일한 조건이라,
     옮겨 버리면 카드가 '자격을 아직 읽지 못했어요'가 된다. 애매한 진짜 조건을 보여 주는 편이
     아무것도 안 보여 주는 것보다 낫다(잡음보다 나쁜 실패 = 자격이 사라지는 것). */
  /* ⚠️ 이 구제는 **자격 블록 전용**이다. onlyExclude에도 적용됐더니 '이런 경우는 제외돼요'에
     `누적 평균 평점이 높은 학생` 같은 순위 줄이 튀어나왔다(2026-08-24 유흥수로 실증). */
  if (!out.length && !keepPriority && !(opts && opts.onlyExclude) && moved.length) {
    const mv = moved.slice(0, 5);
    return (opts && opts.withMeta) ? mv.map((text) => ({ text, group: 0 })) : mv;
  }
  /* 🔴 `sectMoved`는 **되돌리지 않는다** (2026-08-24 개발자 지적).
     위 되돌리기는 '자격 줄 하나가 순위처럼 보여 옮겼는데 자격이 비었다'를 구제하는 장치다.
     그런데 공고 전체가 `4. 선발기준`뿐인 경우(대청교 멘토)에는 **뽑는 기준을 지원 자격으로
     되살려** 놓았다 — '종합적으로 평가하여 선발', '기참여자 가산점'이 자격으로 떴다.
     자격이 원문에 없으면 없다고 말하는 편이 맞다(원칙 8-1) — 앱이 '아직 읽지 못했어요'로
     정직하게 표시하고, 이 줄들은 '먼저 뽑는 기준' 블록에서 따로 보여 준다. */
  /* 🔴 **법이 정한 학교 종류를 나란히 적은 줄은 셋 중 하나다** (2026-11-11 · 6차 · 세현 세션 11-10 노션 메모 '남김').
     층2 영광군미래교육재단 특정자격 칸 `○「고등교육법」제2조에 해당하는 학교 재학생 ○「평생교육법」… 평생교육시설 재학생 ○「국민 평생 직업능력 개발법」… 기능대학 재학생` 은
     학생이 다니는 학교가 **그중 한 종류**면 된다는 말인데, 줄마다 '재학' 이 맞아 ✓ 셋으로 세어 적합도가 부풀었다(요건 하나를 셋으로 셌다).
     연달아 오는 그런 줄(둘 이상)을 기존 택1 묶음(`group` · fitDetail 이 한 요건으로 센다 · lineVerdict 의 inAnyOf 갈래)으로 묶는다 — 새 판정을 만들지 않는다.
     화면의 ✓ 는 그대로다(묶음 갈래도 조건이 다 맞으면 ✓) · 판정 꼴은 parse-requirements schoolKindAlt 한 곳 */
  for (let i = 0; i < out.length;) {
    let j = i;
    while (j < out.length && !meta[j] && PR.schoolKindAlt && PR.schoolKindAlt(out[j])) j += 1;
    if (j - i >= 2) { anyGroup += 1; for (let k = i; k < j; k++) meta[k] = anyGroup; }
    i = Math.max(j, i + 1);
  }
  /* `withMeta`를 달라고 한 쪽(적합도 계산)에만 묶음 정보를 준다 — 화면은 예전 그대로 문자열이다 */
  /* 머리 줄이 있는 묶음은 **그 묶음의 첫 줄**에 `head`(이름표 글자)를 단다 — 줄 수·판정은 그대로(pickHeadCaption 머리말) */
  if (opts && opts.withMeta) {
    const headed = new Set();
    return out.map((text, i) => {
      const g = meta[i] || 0;
      const it = { text, group: g, aside: !!aside[i] };
      if (g && groupHead[g] && !headed.has(g)) { headed.add(g); it.head = groupHead[g]; }
      return it;
    });
  }
  return out;
}

/* 요건 한 줄이 이 학생에게 맞는지 — **확실할 때만** 판정한다.
   틀린 초록 체크는 '모른다'보다 나쁘다(자격도 안 되는 학생이 서류를 준비하게 된다).
   그래서 숫자·낱말이 명확한 것만 보고, 조금이라도 애매하면 null(판정 안 함)을 낸다. */
function requirementMatch(text, p, sch) {
  /* 🔴 예전에는 여기에 **정규식 판정기가 한 벌 더** 있었다(2026-08-24 제거).
     그래서 화면의 ✓/✗가 적합도 퍼센트와 따로 놀았다 — 100%인데 ✕가 뜨고, 아무 표시도
     없는 줄이 100%에 섞였다. 게다가 그 판정기는 `p.status === 'enrolled'`처럼
     **바뀐 옛 프로필 값**을 보고 있어 학적 판정이 조용히 죽어 있었다.
     지금은 퍼센트를 만드는 것과 **똑같은 함수**를 쓴다 — 갈라질 수가 없다. */
  return lineVerdict(text, p, false, sch ? noticeCtx(sch) : null);
}

/* ---------------- 학교별 공고 파일 이름 (2026-08-17 신설) ----------------
   왜 나눴나: `data/notices.json`은 **폰이 통째로 내려받는 파일**이라, 고려대 학생도
   동국대 공고를 같이 받았다. 그래서 크기 상한(학교 수 × 15건)이 필요했고, 학교가 41곳이
   되면서 그 상한이 실제로 물려 바쁜 학교 34곳이 **16건에서 잘리고** 있었다.
   학교별로 나누면 학생은 자기 학교 것만 받으므로 **상한 자체가 필요 없어진다.**

   ⚠️ 파일 이름에 한글을 쓰지 않는 이유: 이 저장소에는 한글 파일명이 하나도 없다.
   지금 들이면 git 설정(core.quotepath)·GitHub Pages·나중의 Cloudflare 이전까지
   전부 확인해야 할 것이 늘어난다. 그래서 학교 이름을 **정해진 규칙으로 짧은 영숫자**로
   바꾼다(FNV-1a). 사람이 읽을 이름은 `data/notices/index.json`에 함께 적어 둔다.

   ⚠️ 이 함수는 **화면(app.js)·알림(sw.js)·수집 로봇(Node)이 같이 쓴다.**
   베껴 두면 로봇이 쓴 파일을 앱이 못 찾는다 — 그런데 앱은 404를 조용히 넘기므로
   **아무 오류 없이 공고가 0건이 된다**(가장 찾기 힘든 종류의 고장).
   verify/test-collector.mjs가 로봇과 이 함수의 결과가 같은지 검사한다. */
function noticeFileKey(school) {
  let h = 0x811c9dc5;
  const s = String(school || '');
  for (let i = 0; i < s.length; i += 1) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;    // imul — 32비트 곱셈을 정확히 (그냥 *는 정밀도를 잃는다)
  }
  return `n${h.toString(36)}`;
}

function noticeFileFor(school) {
  return `data/notices/${noticeFileKey(school)}.json`;
}

/* 학교별 **학과 목록** 파일 (2026-09-26). 공고와 같은 이름 규칙(`noticeFileKey`)을 **불러 쓴다**
   — 베끼면 로봇과 앱이 갈라져 학과 추천이 조용히 죽는다(2026-08-27에 분교 이름으로 그 일이
   실제로 났다). 여기 두는 이유는 판정이 아니라 **로봇(Node)과 앱(브라우저)이 같은 이름을
   써야 하기 때문**이다 — 이 파일이 둘 다 읽는 유일한 곳이다.
   ⚠️ 열쇠는 `'학교'` 또는 `'학교 캠퍼스'` 다(캠퍼스마다 학과가 다른 학교가 있다 —
      `majorSuggestions` 가 캠퍼스 열쇠를 먼저 본다). 로봇이 저장한 열쇠를 그대로 넘긴다. */
function majorsFileFor(schoolKey) {
  return `data/majors/${noticeFileKey(schoolKey)}.json`;
}

/* 학교별 **교내 소식** 파일 (2026-09-30 · 개발자 지시 "사용자들 학교에 맞춘 교내 뉴스"). 공고·학과와 같은 이름 규칙
   (`noticeFileKey`)을 **불러 쓴다** — 로봇(collect-news.mjs → publish-notices.mjs)이 쓴 파일을 앱이 이 이름으로 받는다.
   ⚠️ 옛 통짜 파일로 물러나는 길이 **없다** — 소식은 처음부터 학교별 파일뿐이다(색인 data/news/index.json 은 사람·check-live 용).
   분교가 본교 게시판을 함께 쓰는 학교는 공고와 같은 규칙으로 본교 파일도 받는다(어느 글이 내 것인지는 noticeForProfile 이 가른다). */
function newsFileFor(school) {
  return `data/news/${noticeFileKey(school)}.json`;
}
/* 학교별 **학생지도** 파일 (2026-11-29 · 계획서 docs/designs/student-map-plan.md 4절) — 같은 이름 규칙(`noticeFileKey`)을 **불러 쓴다**.
   로봇(collector/map-collect.mjs)이 쓰고 앱(campus-map.js)이 받는다. 분교도 자기 캠퍼스 주변만 — 본교 파일로 물러나지 않는다(다른 동네다). */
function mapFileFor(school) {
  return `data/map/${noticeFileKey(school)}.json`;
}
/* 활동 포스터 사본 (2026-12-02 · 홈 포스터 띠) — 로봇(collector/act-posters.mjs)이 쓰는 색인과 그림 이름 꼴. 앱(app-activities.js)·라이브 점검(check-live.yml)이 여기서 읽는다.
   🔴 그림은 로봇이 만든 해시 이름만 그린다(그 밖의 값은 안 그린다) */
const ACT_POSTERS_FILE = 'data/act-posters.json';
const ACT_POSTER_RE = /^data\/act-posters\/[0-9a-f]{16}\.webp$/;
function newsFilesForProfile(p) {
  if (!p || !p.school) return [];
  const list = [newsFileFor(p.school)];
  const parent = SHARED_BOARD_BRANCH[p.school];
  if (parent) list.push(newsFileFor(parent));
  return list;
}

/* 이 학생이 받아야 할 공고 파일들.
   분교가 본교 게시판을 함께 쓰는 경우(한양 ERICA·건국 글로컬·홍익 세종)에는 본교 파일도
   받아야 한다 — 공고가 본교 이름으로 저장되기 때문. 어느 것이 내 공고인지는 그다음에
   noticeForProfile이 가른다(그 판정은 여기서 손대지 않는다). */
function noticeFilesForProfile(p) {
  if (!p || !p.school) return [];
  const list = [noticeFileFor(p.school)];
  const parent = SHARED_BOARD_BRANCH[p.school];
  if (parent) list.push(noticeFileFor(parent));
  return list;
}

/* 🔴 **학교별 파일이 없을 때 옛 파일을 받아야 하는가** (2026-09-26 · 고문 보고서)

   학교별 파일(2026-08-17)로 나눈 뒤에도 물러나는 길을 남겨 뒀다 — 학교별 파일이 아직
   없거나 배포가 엇갈린 순간에 화면이 비지 않게 `data/notices.json` 을 받는 길이다.
   그런데 **그 길이 대다수 학생에게 걸린다.** 수집망은 두 곳뿐이고 온보딩은 213개교를
   고를 수 있으므로, 나머지 학교 학생은 매번 옛 파일을 통째로 받고 **자기 공고가 0건**이다
   (그 파일에는 다른 학교 공고만 들어 있다). 실측 2026-09-26: 33.5KB 를 받아 0건.
   수집 학교가 늘면 이 낭비도 같이 는다 — 40곳이면 670KB 를 받아 0건이다.

   그래서 색인(`data/notices/index.json` · 400바이트)을 **학교별 파일과 나란히** 받아,
   색인이 "네 파일은 없다"고 말하면 **옛 파일을 받지 않고 빈 목록으로 끝낸다.**
   ⚠️ 색인 자체를 못 받았으면(오프라인·배포 엇갈림) 예전처럼 물러난다 — 판단이 안 서면
      화면이 비지 않는 쪽이다. 즉 안전망은 그대로 두고 **알 수 있을 때만** 안 받는다.
   ⚠️ 학교 이름이 아니라 **파일 이름**으로 맞춘다. 이름 규칙은 `noticeFileKey` 한 곳이고,
      색인에는 그 결과가 적혀 있어 규칙을 두 번 쓰지 않는다.
   🔴 화면(app.js loadNotices)과 알림(sw.js)이 **이 함수를 함께 쓴다** — 여기 두는 이유가
      그것이다. 한쪽에만 두면 화면에 없는 공고를 알림이 알리거나 그 반대가 된다. */
function noticeFallbackNeeded(indexDoc, files) {
  const idx = indexDoc && indexDoc.files;
  if (!idx || typeof idx !== 'object') return true;      // 색인을 못 읽었다 → 예전처럼 물러난다
  const known = new Set();
  for (const v of Object.values(idx)) {
    if (v && v.file) known.add(`data/notices/${v.file}`);
  }
  /* 내 파일이 색인에 하나라도 있으면, 못 받은 것은 배포가 엇갈린 것이다 → 물러난다.
     하나도 없으면 우리에게 그 학교 공고가 없다는 뜻이다 → 받을 것이 없다. */
  return (files || []).some((f) => known.has(f));
}

/* 자격 요건을 **구조**로 — 공통 / 둘 중 하나 / 성적 (2026-08-23 신설).

   왜 필요한가: 원문이 표인 공고를 줄 목록으로 펴면 공통·분기가 사라져 뜻이 뒤집힌다.
   동국대 종단추천장학이 실증 — 원문은 "공통 1개 + 둘 중 하나 + 성적"인데 다섯 줄을
   나란히 그려서, 신규 지원자가 "기수혜자여야 한다"로 읽고 포기한다.

   🔴 **갈래가 둘 이상일 때만** 구조를 낸다(아니면 null → 화면은 지금 모양 그대로).
   갈래가 없는 공고까지 새 모양으로 바꿀 이유가 없고, 바뀌는 곳이 적을수록 사고도 적다.

   줄을 다듬고 거르는 일은 `requirementLines`에게 그대로 맡긴다 — 여기에 규칙을 한 벌 더
   두면 화면·알림·챗봇이 서로 다른 말을 하게 된다(이 파일이 존재하는 이유). */
function requirementStruct(sch) {
  const st = sch && sch.eligibilityStruct;
  if (!st) return null;
  const clean = (arr) => requirementLines(sch, arr || []);
  const either = (st.either || [])
    .map((b) => ({
      /* 갈래 이름도 원문 줄이다 — 앱이 지어내지 않는다. 못 읽었으면 null로 두고
         화면이 '첫째 · 둘째'로만 가른다(이름을 만들어 붙이는 것보다 낫다). */
      label: b && b.label ? tidyRequirement(String(b.label)) : null,
      lines: clean(b && b.lines).slice(0, 3),
    }))
    .filter((b) => b.lines.length);
  if (either.length < 2) return null;
  /* 칸 수는 구조 단위로 나눈다 — 예전엔 통째로 5줄에서 잘려 갈래가 통으로 날아갔다 */
  return { common: clean(st.common).slice(0, 4), either, grade: clean(st.grade).slice(0, 2) };
}

/* ---------------- 유료 카드 읽기 결과를 공고에 얹는다 (2026-11-15 · 설계 docs/designs/paid-card-reading.md) ----------------
   `data/card-read.json` 은 유료 AI 가 공고 한 건을 통째로 읽고 쓴 카드다 — 4번(collector/card-read.mjs · AI 하나)이 쓰고 6번(collector/final-review.mjs · 둘째 AI)이 원문과 대조해 고친다
   (2026-11-21 · 기계 검사 없음). 11-20 전에 읽은 공고의 칸은 옛 두 번 읽기(글자가 원문에 있고 둘이 같은 말을 한 줄만)의 결과 그대로다.
   그 공고는 유료 결과만 싣는다(무료 값은 남기지 않는다 — 남기면 무료 길의 틀린 값이 그대로 보인다). 파일에 없는 공고는 손대지 않는다 = 무료 길이 비상망.
   🔴 화면(app.js)·알림(sw.js)·도구(what-shows)가 **이 함수 하나**를 부른다 — 따로 얹으면 화면의 마감과 알림의 마감이 갈린다.
   ⚠️ 원본 공고 객체를 고치지 않는다(새 객체) · 이름(name)은 안 바꾼다(다른 장부가 이름으로 잇는다 — 카드 제목은 cardTitle 이 다듬는다).
   ⚠️ 금액·마감은 유료 결과가 **있을 때만** 덮는다 — 둘 다 숫자·날짜 규칙(parse-amount · extractDeadline)이 따로 지키는 칸이라, 유료 길이 못 읽었다고 비우지 않는다. */
const CARD_EXCLUDE_KINDS = new Set(['status', 'degree', 'schoolType', 'year', 'trait', 'scholarship']);
const CARD_BENEFICIARY_LINE = /장학(?:금|생)[^,，]{0,15}(?:수혜|선정|수급|받)/;
function cardWon(v) { return v % 10000 === 0 ? `${(v / 10000).toLocaleString('ko-KR')}만원` : `${v.toLocaleString('ko-KR')}원`; }
const cardByAdmin = (v) => /^관리자/.test(String(v || ''));   // 관리자가 고친 칸의 표식(tools/admin-apply.mjs — deadlineFrom·documentsFrom·amountFrom·eligibilityFrom)
function withCardRead(sch, cr) {
  /* 칸마다 **글자 배열일 때만** 덮는다 — null 은 옛 두 번 읽기에서 「두 읽기가 갈려 싣지 않은 칸」이라 무료 길 값을 그대로 둔다(새 공고의 칸은 늘 배열 — 빈 배열은 「AI 가 그 칸에 실을 것이 없다고 봤다」). 꼴이 틀린 값도 건드리지 않는다 */
  const arr = (x) => (Array.isArray(x) ? x.filter((l) => typeof l === 'string' && l.trim()) : null);
  const out = Object.assign({}, sch, { cardRead: cr });
  const E = arr(cr.eligibility), X = arr(cr.excludes), Pr = arr(cr.priority), D = arr(cr.documents), Am = arr(cr.amount), N = arr(cr.notes);
  /* 🔴 관리자가 고친 칸은 덮지 않는다(리뷰 I3) — 사람의 수정이 로봇 읽기보다 먼저다 */
  if (E && !cardByAdmin(sch.eligibilityFrom)) {
    out.eligibilityLines = E;
    if (X) out.eligibilityExcludes = X;       // 제외·우선은 유료가 읽었을 때만 바꾼다 — 갈려서 안 실은 칸(null)을 비우면 「휴학생 제외」 같은 줄이 사라져 틀린 안심이 된다
    if (Pr) out.eligibilityPriority = Pr;
    delete out.eligibilityStruct; delete out.eligibilityFrom;
  } else out.cardRead = Object.assign({}, cr, { eligibility: null });   // 자격을 안 덮었으면 requirementLines 도 무료 길로 간다(아래 own 판정)
  if (D && !cardByAdmin(sch.documentsFrom)) out.documents = D;
  if (typeof cr.host === 'string' && cr.host.trim()) out.provider = cr.host.trim();
  const dl = cr.deadline && typeof cr.deadline === 'object' ? String(cr.deadline.date || '') : '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(dl) && !cardByAdmin(sch.deadlineFrom)) {
    if (out.openDate && String(out.openDate) > dl) delete out.openDate;   // 접수 시작이 새 마감보다 늦을 수는 없다(그 밖에는 둔다 — 「접수 전」 표시가 산다)
    out.deadline = dl;
    out.period = `접수 ~${dl}`;
    out.deadlineFrom = `유료 읽기 · ${cr.deadline.quote || ''}`;
  }
  /* 맨 위 금액은 무료 길이 못 읽었을 때만 채운다(리뷰 I5) — 금액은 무료 길의 규칙(parse-amount · amountSpec)이 더 꼼꼼하다: 월 50만 × 12 · 총액 줄 거르기 */
  if (Number.isInteger(cr.head) && cr.head > 0 && !(Number(sch.amountValue) > 0) && !cardByAdmin(sch.amountFrom)) { out.amountValue = cr.head; out.amount = cardWon(cr.head); }
  if (Am || N) {
    const keep = (sch.excerpts || []).filter((x) => /^\s*(?:문의처?|담당)\s*[:：]/.test(String(x)));   // 문의처는 유료 길이 안 읽는 칸이라 남긴다
    out.excerpts = [...(Am || []).map((x) => `장학금액: ${x}`), ...(N || []).map((x) => `유의사항: ${x}`), ...keep];
  }
  return out;
}
function applyCardRead(list, doc) {
  const items = doc && doc.items;
  if (!items || typeof items !== 'object') return list || [];
  return (list || []).map((sch) => { const cr = sch && items[sch.id]; return cr && typeof cr === 'object' ? withCardRead(sch, cr) : sch; });
}

/* 유료 관문 (2026-11-20 개발자 지시 · 설계 docs/designs/paid-gate-pipeline.md) — 자동 등록이 `paidGate: <등록일>` 을 단 공고는
   유료 확인(collector/card-read.mjs)을 통과해 card-read.json 에 실려야 보인다. 사람에게 넘긴 것(gateHeld)은 관리자가 정할 때까지 안 보인다.
   그 밖에 사흘이 지나도 통과 못 한 것은 무료 길 값으로 보인다(유료가 멈춘 날의 비상망 — 경보는 card-read.yml).
   🔴 card-read.json 을 못 받으면(null) 숨김분은 하나도 안 보인다(사흘 규칙은 파일을 받았는데 통과가 없을 때 — 유료가 멈춘 날) — 그 공고 목록을 보는 곳은 전부 이 함수로(앱·서비스워커·what-shows·인스타·검색 요약·접수 서버 · 푸시 서버는 사본) */
const PAID_GATE_WAIT_DAYS = 3;
const kstToday = () => new Date(Date.now() + 9 * 3600000).toISOString().slice(0, 10);
function paidGateOpen(sch, doc, today) {
  if (!sch || !sch.paidGate) return true;
  if (!doc || typeof doc !== 'object') return false;   // 결과 파일을 못 받은 날은 숨김분을 다 숨긴다(통과했는지 모른다 · 잠깐 안 보이는 쪽이 안전하다)
  const items = doc.items, held = doc.gateHeld;
  if (items && typeof items === 'object' && items[sch.id]) return true;
  if (held && typeof held === 'object' && held[sch.id]) return false;
  const waited = (Date.parse(`${today || kstToday()}T00:00:00Z`) - Date.parse(`${String(sch.paidGate).slice(0, 10)}T00:00:00Z`)) / 86400000;
  return Number.isFinite(waited) && waited > PAID_GATE_WAIT_DAYS;
}
/* 관리자가 잡힌 줄을 살린 것(data/card-read-fixes.json · tools/admin-apply cardLine) — 유료 결과 칸(배열)에 덧붙인다.
   🔴 칸이 무료 길 값(null)이면 덧붙이지 않는다 — 한 줄로 채우면 학생이 보던 무료 길 줄 전체가 그 한 줄로 줄어든다(리뷰) ·
   살린 때의 유료 읽기(hash)와 지금 유료 읽기가 다르면 얹지 않는다(다시 읽은 결과에 옛 줄이 붙지 않게) · 유료 결과가 없는 공고·꼴이 틀린 것은 건드리지 않는다 */
function mergeCardFixes(doc, fixes) {
  const fx = fixes && fixes.items;
  if (!doc || !doc.items || !fx || typeof fx !== 'object') return doc;
  const items = { ...doc.items };
  for (const [id, f] of Object.entries(fx)) {
    const cur = items[id], add = f && f.add;
    if (!cur || typeof cur !== 'object' || !add || typeof add !== 'object') continue;
    if (f.hash && cur.hash && f.hash !== cur.hash) continue;
    const next = { ...cur };
    for (const [k, lines] of Object.entries(add)) {
      if (!Array.isArray(lines) || !['eligibility', 'excludes', 'priority', 'amount', 'apply', 'documents', 'notes'].includes(k)) continue;
      const ok = lines.filter((l) => typeof l === 'string' && l.trim());
      if (ok.length && Array.isArray(cur[k])) next[k] = Array.from(new Set([...cur[k], ...ok]));
    }
    items[id] = next;
  }
  return { ...doc, items };
}
function publishedList(list, doc, today, fixes) {
  const t = today || kstToday();
  const d = mergeCardFixes(doc, fixes);
  return applyCardRead((list || []).filter((s) => paidGateOpen(s, d, t)), d);
}

/* ---------------- 대외활동·공모전 유료 관문 (2026-11-25 · 설계 docs/designs/paid-gate-activities.md 5-4 · 승인 시안 docs/designs/mockups/paid-gate-activities) ----------------
   활동 글의 AI 카드(data/act-read.json — collector/card-read.mjs --activities 가 쓰고 final-review.mjs --activities 가 고친다)를 글에 얹는다.
   장학금(withCardRead)과 같은 뜻이다: 칸이 **글자 배열일 때만** 덮는다(빈 배열 = AI 가 그 칸에 실을 것이 없다고 봤다 · null·꼴이 틀린 값은 무료 값을 그대로 둔다) ·
   카드가 얹힌 글은 무료 규칙이 뽑은 발췌·안내 줄을 싣지 않는다(남기면 무료 길의 틀린 값이 그대로 보인다). 예외 둘 — 문의처·담당 줄은 남긴다(AI 가 안 읽는 칸) ·
   카드에 마감이 없으면 무료 마감과 「모집기간」 발췌를 남긴다(AI 가 못 읽었다고 비우지 않는다).
     자격·제외·우선 → eligibilityLines·Excludes·Priority   · 혜택 첫 줄 → 발췌 「혜택」(40자 이하면 제목 아래 큰 글씨) · 둘째 줄부터 → 「공고 안내」의 `혜택: …` 한 줄
     마감 → deadline   · 접수 방법 → 카드 그대로(cardRead.apply — 시트 「접수」의 방법 줄)   · 서류 → documents   · 안내 줄 → noticeLines
   🔴 안내 줄은 **같은 이름표끼리 한 줄로 묶는다**(「일정: a · b · c」) — 「공고 안내」는 여덟 줄까지만 보여 준다(app-sheet noticeSummaryRows). AI 가 쓴 줄을 그대로 넣으면 뒤쪽 줄이 잘린다.
      글자는 그대로 두고 잇기만 한다 · 한 줄이 170자를 넘으면 같은 이름표로 줄을 나눈다(그 함수가 180자에서 자른다).
   opts — 시트(app-sheet 「공고 안내」)의 규칙 셋을 앱·what-shows 가 넘긴다(베끼지 않는다 · 넘기지 않으면 Node 의 다른 쓰임이라 거르지 않고 글자 그대로의 이름표로 묶는다):
     dropRe — 시트가 통째로 빼는 '모름'류 낱말(app.js SAYS_UNKNOWN) · flat — '같은 문장인가' 비교 열쇠(noticeFlat) · label — 시트가 보이는 이름표(nsLabel — 같은 뜻은 한 이름)
   🔴 거르기는 전부 묶기 **전에** 줄마다 한다 — 묶은 뒤에 빼면 한 줄의 낱말·되풀이 조각이 같은 이름표의 다른 사실까지 데려가 지원을 막는 유의사항이 사라진다
      (최종 리뷰 2026-11-26 dropRe · 리뷰 3차 I3 — 위 칸(자격 줄·혜택 첫 줄·남긴 모집기간)에 이미 나온 문장을 품은 줄. 시트가 묶인 줄을 통째로 빼던 것을 이리로 옮겼다 · noticeChecked 표식)
   🔴 묶는 열쇠는 시트가 보이는 이름표다(리뷰 3차 I4) — 글자 그대로 묶으면 AI 「문의」와 무료 「문의처」가 시트에서 「문의」 두 줄이 됐다 · 줄에 적는 이름표는 처음 나온 것 그대로
   ⚠️ 원본 글 객체를 고치지 않는다(새 객체) · 제목·주최는 얹지 않는다 · 제목의 괄호 대상을 자격 줄에 더하는 규칙(app-activities activityAsSch)은 그대로다 */
/* 「위 칸과 겹친 안내 줄」에서 겹친 글자를 걷고 남아도 되는 말 — 맺음말(「만 응모할 수 있습니다」·「이라면 누구나 참가 가능」·「지급」)을 이루는 조각.
   긴 조각을 앞에 둔다(「이라면」 → 「이」 차례). 이것만 남은 줄은 되풀이라 뺀다 · 다른 말(재학생·아니면·동의서·필수 …)이 하나라도 남으면 남긴다(withActRead repeatsOnly) */
const ACT_CLOSING_BITS = /누구나|모두|이라면|라면|이면|에게|으로|에한해|에한함|해당|대상|응모|참가|참여|지원|신청|접수|지급|수여|시상|제공|할수있습니다|할수있음|할수있다|가능합니다|가능함|가능|합니다|입니다|됩니다|드립니다|예정|만|은|는|을|를|이|가|의|에|로|및|함|임|됨|[.,。!~]/g;
function withActRead(n, cr, opts) {
  const o = opts && typeof opts === 'object' ? opts : {};
  /* 🔴 `instanceof RegExp` 로 묻지 않는다 — what-shows 는 앱 코드를 칸막이(vm) 안에서 돌려 그 안에서 만든 정규식을 넘기는데, 칸막이가 다르면 답이 '아니오'라 도구에서만 거르기가 꺼졌다(리뷰 4차 I1) */
  const dropRe = o.dropRe && typeof o.dropRe.test === 'function' ? o.dropRe : null;
  const flat = typeof o.flat === 'function' ? o.flat : null;
  const labelOf = typeof o.label === 'function' ? o.label : (x) => x;
  const arr = (x) => (Array.isArray(x) ? x.filter((l) => typeof l === 'string' && l.trim()) : null);
  const out = Object.assign({}, n, { cardRead: cr });
  const E = arr(cr.eligibility), X = arr(cr.excludes), Pr = arr(cr.priority), D = arr(cr.documents), Am = arr(cr.amount), N = arr(cr.notes);
  if (E) { out.eligibilityLines = E; if (X) out.eligibilityExcludes = X; if (Pr) out.eligibilityPriority = Pr; delete out.eligibilityFrom; }
  else out.cardRead = Object.assign({}, cr, { eligibility: null });   // 자격을 안 덮었으면 엔진도 무료 길로 판정한다(requirementLines 의 own 판정)
  if (D) out.documents = D;
  const dl = cr.deadline && typeof cr.deadline === 'object' ? String(cr.deadline.date || '') : '';
  const hasDl = /^\d{4}-\d{2}-\d{2}$/.test(dl);
  if (hasDl) { out.deadline = dl; delete out.deadlineHint; }
  if (Am || N) {
    const keepPeriod = hasDl ? [] : (n.excerpts || []).filter((x) => x && x.label === '모집기간');
    out.excerpts = [...(Am && Am.length ? [{ label: '혜택', text: Am[0] }] : []), ...keepPeriod];
    const contact = (n.noticeLines || []).filter((l) => /^\s*(?:문의처?|담당)\s*[:：]/.test(String(l)));
    const rows = []; const at = new Map();
    const put = (label, body) => {
      const key = labelOf(label);
      const i = at.get(key);
      if (key && i != null && rows[i].body.includes(body)) return;
      if (key && i != null && (rows[i].body + ' · ' + body).length <= 170) { rows[i].body += ' · ' + body; return; }
      rows.push({ label, body }); if (key) at.set(key, rows.length - 1);
    };
    const seen = flat ? [...(out.eligibilityLines || []), ...out.excerpts.map((x) => x.text)].map((x) => flat(x)).filter((x) => x.length >= 6) : [];   // 시트의 옛 거름과 같은 대상 · 같은 길이 바닥
    /* 되풀이뿐인 줄만 뺀다 — 겹친 글자와 이름표를 걷고 남은 말이 **맺음말뿐**(ACT_CLOSING_BITS 를 걷으면 아무것도 안 남는다)일 때만.
       🔴 길이로 가르지 않는다 — 20자로 갈랐더니 짧은 막는 조건(「…이라도 재학생이 아니면 참가할 수 없습니다」·「…미성년자는 동의서 필수」)이 빠졌다(리뷰 4차 M5 → 5차 I1 · 틀린 안심).
       맺음말이 아닌 말이 조금이라도 남으면 남긴다 — 겹쳐 보이는 편이 조건이 사라지는 편보다 낫다 */
    const repeatsOnly = (l) => {
      if (!seen.some((e) => flat(l).includes(e))) return false;
      let rest = flat(String(l).replace(/^[가-힣A-Za-z0-9\s·()]{1,16}?\s*[:：](?!\d|\/\/)\s*/, ''));
      for (const e of seen) rest = rest.split(e).join('');
      return !rest.replace(ACT_CLOSING_BITS, '');
    };
    const keep = (l) => !(dropRe && dropRe.test(String(l))) && !repeatsOnly(l);
    for (const x of (Am || []).slice(1).filter(keep)) put('혜택', x);
    for (const l of [...(N || []), ...contact].filter(keep)) {
      /* 이름표: 내용 — 이름표가 글자뿐이면 콜론 뒤가 숫자여도 이름표다(「일정:12.5.」) · 숫자가 든 이름표 자리(「09:00」·「1:1 매칭」)와 주소의 콜론은 아니다(최종 리뷰 2026-11-26) */
      const m = String(l).match(/^([가-힣A-Za-z\s·]{1,14}?)\s*[:：](?!\/\/)\s*(.+)$/) || String(l).match(/^([가-힣A-Za-z0-9\s·]{1,14}?)\s*[:：](?!\d|\/\/)\s*(.+)$/);
      /* 이름표 없는 AI 줄은 「안내」 한 줄로 — 시트는 이름표 없는 줄이 문장 꼴이 아니면 뺀다(「팀 단위 참가 가능」 · 2026-11-26) · 무료 문의처 줄은 늘 이름표가 있다 */
      if (m) put(m[1].trim(), m[2].trim()); else put('안내', String(l).trim());
    }
    out.noticeLines = rows.map((r) => (r.label ? r.label + ': ' + r.body : r.body));
    if (flat) out.noticeChecked = true;   // 위 칸과 겹치는 줄을 이미 걸렀다 — 시트(activitySheetNotices)가 묶인 줄을 다시 통째로 빼지 않는다
  }
  return out;
}
/* 활동 목록을 거르고(보이는가 — 장학금과 같은 paidGateOpen 하나 · 관리자가 올린 글 paidOpen 은 늘 보인다) AI 카드를 얹는다.
   🔴 결과 파일을 못 받으면(doc null) 숨김 표시가 달린 글만 안 보이고 나머지는 그대로다 · 그 목록을 보는 곳은 전부 이 함수로(앱 loadActivities · verify/what-shows.mjs).
   🔴 한 글의 값이 깨져 얹다가 넘어져도 그 글만 무료 값으로 낸다 — 탭이 통째로 비지 않는다 */
function publishedActivities(list, doc, today, opts) {
  const t = today || kstToday();
  const items = doc && typeof doc === 'object' && doc.items && typeof doc.items === 'object' ? doc.items : null;
  return (list || []).filter((n) => !!(n && n.paidOpen) || paidGateOpen(n, doc, t)).map((n) => {
    const cr = n && n.id && items ? items[n.id] : null;
    if (!cr || typeof cr !== 'object') return n;
    try { return withActRead(n, cr, opts); } catch (e) { return n; }
  });
}

/* Node(검증 스크립트)에서도 같은 엔진을 불러 쓸 수 있게 — 브라우저·서비스워커에는 영향 없음 */
if (typeof module !== 'undefined' && module.exports) {
  module.exports = { evaluate, fitScore, fitDetail, judgeCond, holdsExternalScholarship, FIT_UNREAD, FIT_FLOOR, FIT_MAX, FIT_MIN,
                     RESIDENCE_SPANS, residenceSpan,
                     joinSpacedSyllables, decodeEntities, looksFragment,
                     scopedToProfile, inSchoolsAny, notStale, STALE_DAYS, feedOnlyFormal, feedOnlyBoardRows,
                     requirementLines, requirementStruct, requirementMatch, tidyRequirement, stripListNumber, aiLineKey, aiAskFor, aiAskVerdict, gradCellOf, pruneLineAnswers,
                     REQ_SIGNAL, NOT_A_REQUIREMENT, EXCLUDE_LINE, HARD_THRESHOLD,
                     noticeForProfile, activityForProfile, taggedSchool, SHARED_BOARD_BRANCH, SERVED_SCHOOLS,
                     noticeKind, NOTICE_CAMPUS_MARK, OWN_PROGRAMS,
                     noticeFileKey, noticeFileFor, noticeFilesForProfile,
                     noticeFallbackNeeded, majorsFileFor, newsFileFor, newsFilesForProfile, mapFileFor, ACT_POSTERS_FILE, ACT_POSTER_RE, BRANCH_LABEL,
                     applyCardRead, withCardRead, PAID_GATE_WAIT_DAYS, paidGateOpen, publishedList, mergeCardFixes,
                     withActRead, publishedActivities };
}
