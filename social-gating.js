/* ============================================================
   한대장 — 과팅 · 학팅 (2026-11-28 개발자 지시 · 2026-09-21 과팅 탭 설계를 잇는다)
   ------------------------------------------------------------
   과팅 = 학과 단위 미팅 · 학팅 = 학교 대 학교 미팅. 한 글이 n:n 자리를 가진다.
     · 글을 여는 사람(주선자)은 여는 값을 맡긴다(이 값만 서버가 정한다) · 같은 팀 친구는 닉네임으로 초대한다(친구가 자기 계정으로 수락)
     · 모르는 사람은 그 글의 참가 값을 맡기고 자리를 신청한다 — 🔴 참가 값은 주선자가 정한다(2026-12-04 개발자 지시)
     · 양쪽이 다 차면 성사 — 단체 대화방이 열리고 맡긴 값이 쓰인다(사라진다). 그 전에 닫히면 전부 돌아온다
   자동 매칭(매주 화·금 밤 9시)은 2026-09-21 결정 그대로다 — 팀 대표끼리 1:1 방.

   문턱 셋(전부 서버가 확인한 값): 학교 확인 · 휴대폰 본인확인으로 성인 확인 · 과팅 프로필.
   🔴 문턱은 **서버가 지킨다**(gating_need · i_am_gating_ready — 창은 문턱 앞의 학생에게 글 한 줄도 안 준다). 이 파일의 문턱 카드는 '몇 단계 남았나'를 보일 뿐이다 —
      화면만 바꿔 문턱을 여는 코드를 두지 말 것(synthesis 9절 GT-13 금지선과 같은 원칙).

   2026-12-23 커뮤니티 재설계 R7(과팅 P0 · synthesis 4-4 GT-01~09 · 6절 7번):
     · 문턱 카드 한 장(GT-06) — 줄 셋 「학교 확인 · 성인 확인 · 과팅 프로필」(끝난 줄 ✓ · 지금 할 줄만 진하게 + 단추 · 설명 문장 없음) · 성별은 두 번 눌러 정한다
     · 목록 한 줄(GT-03) — 종류 칩 + 상태 꼬리표 하나 + D-n · 제목 한 줄 · 「주말 저녁 · 홍대」 · 소개 한 줄 · 「다온 · 40분 전」 + 네모 자리 막대 「상대 3자리 남음」 · 60개면 「더 보기」
       (D16 — 동그라미 점은 지갑·무료 횟수 전용 · 자리는 네모) · 칩(과팅·학팅 글/자동 매칭)은 없앴다 — 자동 매칭은 목록 맨 위 한 줄 → 시트(S2)
     · 과팅 글 화면 #screen-cgate(GT-01) — 조건 목록 · 자리판(GT-02 · 칸 → 사람 시트) · 아래 행동 막대 하나(.sc-actbar) · ⋮ 글 신고·이 사람 차단(GT-07) / 글 닫기
     · 「내 과팅」 #screen-cmine(GT-04) — 내 프로필 › · 답할 것 · 기다리는 것 · 성사 · 거절됨
     · 신청 시트(GT-08 — 값 줄은 단추 위 · 돌아오는 날은 단추 아래) · 받기가 성사를 만들면 확인 시트 · 그 밖의 받기·거절은 두 번(GT-09)

   되돌리지 말 것
   · 성별·학교·학과를 글에 보내지 않는다(서버가 적는다). 성별은 프로필에서 한 번만 정한다.
   · 사진·소개는 서버가 볼 수 있는 사람에게만 준다(값을 낸 사람 · 함께 앉은 사람 · 본인). 사진은 운영자 확인 뒤에만 남에게 보인다.
     여기서 '가려 둔 것을 푸는' 코드는 없다 — 받은 것이 없으면 그릴 것도 없다.
   · 매칭 공개 시각 GT_DROPS 는 서버 wrangler.toml 의 cron 과 한 쌍이다(server/social/README.md).
   · 🔴 자리의 신고·차단은 **그 자리의 사람**(photo = 과팅 프로필 번호)을 가리킨다 — 글 번호로 보내면 손님을 신고해도 주선자가 신고됐다(2026-11-30 리뷰 13번).
     글 신고(gating_post)는 ⋮ 메뉴 한 곳에서만(GT-07).
   · 🔴 돌아온 값 말은 scBackNote 한 곳(지갑이 실제로 는 만큼 · R5 검토) — 「맡긴 것이 돌아왔어요」를 늘 붙이지 않는다(값 0 글 · 지난 주 무료 횟수는 돌아오지 않는다).
   ============================================================ */

const GT_SIZES = [2, 3, 4, 5, 6];
const GT_WHEN = [['any', '협의'], ['weekday_eve', '평일 저녁'], ['weekend_day', '주말 낮'], ['weekend_eve', '주말 저녁']];
const gtWhenLabel = (v) => (GT_WHEN.find((w) => w[0] === v) || GT_WHEN[0])[1];
/* 과팅 글 한 줄 요약 — 「3:3 · 홍대 · 주말 저녁」(인원 · 곳 · 때) · 대화방 머리의 원래 글 띠가 쓴다(재설계 R6 · CH-02 · synthesis S13 「gtSummary 한 곳」) */
function gtSummary(p) { return p ? `${Number(p.size)}:${Number(p.size)}${p.area ? ' · ' + p.area : ''} · ${gtWhenLabel(p.when_pref)}` : ''; }
/* 자동 매칭 요청 한 줄 — 「3:3 · 학교 무관 · 주말 저녁」(매칭 방의 원래 글 띠) */
function gtReqSummary(q) { return q ? `${Number(q.headcount)}:${Number(q.headcount)} · ${q.want_school === 'same' ? '같은 학교만' : '학교 무관'} · ${gtWhenLabel(q.when_pref)}` : ''; }
const GT_MODE = { gwating: '과팅', hakting: '학팅' };
const GT_MODE_LONG = { gwating: '과팅(학과끼리)', hakting: '학팅(학교끼리)' };
const GT_SEAT_LABEL = { invited: '초대받음', applied: '신청함', joined: '', declined: '', left: '' };
const GT_PAGE = 60;   // 목록 한 번에(GT-03 — 더 받는 길은 맨 아래 「더 보기」 · id=lt.마지막)
/* 매칭 공개 시각 — 매주 화·금 밤 9시 (2026-09-21 개발자 결정). [요일(0=일), 시] · 폰의 시계(KST)로 센다. */
const GT_DROPS = [[2, 21], [5, 21]];
const GT_DAY_KO = ['일', '월', '화', '수', '목', '금', '토'];
/* 다음 공개 시각 — 순수 함수(검사가 Node 에서 돌린다). now 는 Date. */
function gtNextDrop(now) {
  const base = new Date(now || Date.now());
  for (let i = 0; i <= 7; i++) {
    const d = new Date(base.getFullYear(), base.getMonth(), base.getDate() + i);
    for (const [dow, hour] of GT_DROPS) {
      if (d.getDay() !== dow) continue;
      const at = new Date(d.getFullYear(), d.getMonth(), d.getDate(), hour, 0, 0, 0);
      if (at.getTime() > base.getTime()) return at;
    }
  }
  return null;
}
/* 「화요일 밤 9시」 · short 면 「화 밤 9시」(목록 맨 위 자동 매칭 줄 · S2) · 같은 날이면 「오늘 밤 9시」 */
function gtNextDropLabel(now, short) {
  const at = gtNextDrop(now);
  if (!at) return '';
  const base = new Date(now || Date.now());
  const sameDay = at.getFullYear() === base.getFullYear() && at.getMonth() === base.getMonth() && at.getDate() === base.getDate();
  return `${sameDay ? '오늘' : GT_DAY_KO[at.getDay()] + (short ? '' : '요일')} 밤 ${at.getHours() - 12}시`;
}
const gtPad = (n) => String(n).padStart(2, '0');
/* 날짜 — 「12.20」(막대 · 신청 시트) · 「12월 20일」(조건 목록) */
function gtDate(t) { const d = new Date(t); return Number.isNaN(d.getTime()) ? '' : `${d.getMonth() + 1}.${gtPad(d.getDate())}`; }
function gtDateLong(t) { const d = new Date(t); return Number.isNaN(d.getTime()) ? '' : `${d.getMonth() + 1}월 ${d.getDate()}일`; }

const gt = {
  me: null,            // gating_me (과팅 프로필) — 없으면 null
  meLoaded: false,
  posts: null,
  more: false,         // 마지막으로 받은 묶음이 GT_PAGE 개였나(GT-03 「더 보기」)
  mine: null,          // 내가 연 글 · 자리에 든 글(「내 과팅」 화면) — or=(mine · my_status) 로 따로 받는다(최근 60개 밖의 내 글도 빠지지 않게)
  requests: null,      // 자동 매칭 신청(목록 맨 위 한 줄 · 시트)
  reqAt: 0,
  post: null,          // 과팅 글 화면에 떠 있는 글
  seats: [],
  postSeq: 0,          // 과팅 글 화면에 그리는 차례 — 받아 오는 사이 다른 글을 열었거나 나갔으면 늦게 온 답을 그리지 않는다(R5 검토 ③)
  jump: null,          // 글을 열며 곧장 갈 곳('apps' — 「내 과팅」의 「내 글 · 신청 2」)
  err: {},             // { posts · mine · requests } — 못 받아 왔을 때의 답
  at: 0,               // 글 목록을 받은 때 — 탭을 오갈 때 30초 안이면 다시 받지 않는다(S2 · scFresh)
  filter: { mode: '', size: '', when: '' },   // 걸러 보기 칩(GT-15 · 재설계 R9b — 종류 · 인원 · 때 묶음마다 하나 · 이 기기 메모리)
  all: 0,              // 거르지 않은 목록의 글 수(마지막으로 받은 것 — 6개 이상이면 칩이 선다 · 거른 동안은 칩이 그대로)
  listSeq: 0,          // 목록을 받는 차례 — 칩을 빨리 바꿔도 늦게 온 옛 목록이 새 목록을 덮지 않게
  closed: {},          // 이 기기에서 닫은 내 글의 마지막 사본(GT-17 — 닫힌 글은 창에서 사라진다 · 「닫힌 글이에요」 · 같은 조건으로 다시 열기)
};
function gtReset() { gt.join = null; gt.me = null; gt.meLoaded = false; gt.posts = null; gt.more = false; gt.mine = null; gt.requests = null; gt.reqAt = 0; gt.post = null; gt.seats = []; gt.jump = null; gt.err = {}; gt.at = 0; gt.filter = { mode: '', size: '', when: '' }; gt.all = 0; gt.closed = {}; }
/* my_invited — 내 자리가 초대로 생겼나(0014 · R7). 내가 거절한 초대(다시 신청할 수 있다)와 주선자가 거절한 신청(같은 글에 다시 못 낸다 · D23)을 가른다 */
/* (재설계 R10 · 0014) my_expires_at — 내 신청·초대의 답 기한(72시간 · GT-10) · my_ended — 내 자리가 왜 끝났나(expired 답이 없어 돌아옴 · host 거절됨 · self 내가 거절 · match 성사로 끝남) ·
   🔴 켜는 날 0014 필수(옛 서버는 칸이 없어 400) · 둘 다 '나'에 대한 칸 — 모두에게 보이는 칸은 늘지 않는다(GT-19 미리 보기 그대로) */
const GT_POST_COLS = 'id,nickname,school,dept,gender,mode,size,open_mates,when_pref,area,body,price,status,created_at,expires_at,mine,host_joined,guest_joined,my_status,my_side,my_seat,room_id,waiting,my_invited,my_expires_at,my_ended';
/* 답 기한 글자 — 「12.25 14:20」(GT-10 · 막대 · 내 과팅 · 신청 칸 · 신청 시트) */
function gtDue(t) { const d = new Date(t); return Number.isNaN(d.getTime()) ? '' : `${d.getMonth() + 1}.${gtPad(d.getDate())} ${gtPad(d.getHours())}:${gtPad(d.getMinutes())}`; }
const GT_SEAT_TTL_MS = 72 * 3600000;   // 신청·초대 답 기한(서버 0014 gating_apply · gating_invite — 팀 지원과 같은 72시간 · D10)

async function gtLoadMe() {
  const res = await scRpc('gating_me');
  if (res.ok) { gt.me = res.json || null; gt.meLoaded = true; gt.err.me = null; return gt.me; }
  gt.err.me = res;
  /* 🔴 member_me 가 과팅 프로필이 있는지 알려 줬으면(0014 gating) 한 번 못 받은 것을 '프로필 없음'으로 굳히지 않는다 — 굳히면 프로필이 있는 학생에게 탭이 문턱 셋째 줄 + 프로필 폼을 보이고
     (저장하면 소개·사진을 덮어쓴다) 쓰기 알약·새 소식이 과팅을 놓았다(R7 검토 · 글 화면을 열 때도 부른다). 다음에 다시 묻는다. 모를 때만 옛 길(없는 것으로 보고 폼) */
  if (!gt.meLoaded && !(typeof sc !== 'undefined' && sc.me && typeof sc.me.gating === 'boolean')) { gt.me = null; gt.meLoaded = true; }
  return gt.me;
}
/* 과팅 프로필이 있나 — 받아 온 프로필이 먼저 · 아직 안 받았으면 member_me 의 gating 칸(0014 · R7 — 프로필이 없는 학생에게 과팅 표를 묻지 않는다) · 둘 다 모르면 null(받아 본다) */
function gtHasProfile() {
  if (gt.meLoaded) return !!gt.me;
  if (typeof sc !== 'undefined' && sc.me && typeof sc.me.gating === 'boolean') return sc.me.gating;
  return null;
}
/* 걸러 보기(GT-15 · 재설계 R9b) — 칩 「전체」 · 「과팅」·「학팅」 · 「2:2」·「3:3+」 · 「평일」·「주말」(묶음마다 하나 · 누른 칩을 다시 누르면 그 묶음을 푼다) → 창 칸으로 거른다(서버 변경 없음).
   「협의」 글은 때 칩에 걸리지 않는다(사양 그대로 — 정한 때만). 칩은 글이 6개 이상일 때만 선다(적을 때는 칩이 더 시끄럽다) · 거른 동안은 늘 보인다(풀 길) */
const GT_FILTERS = [['mode', [['gwating', '과팅'], ['hakting', '학팅']]], ['size', [['2', '2:2'], ['3', '3:3+']]], ['when', [['weekday', '평일'], ['weekend', '주말']]]];
const GT_FILTER_MIN = 6;
function gtFiltered(f) { const x = f || gt.filter; return !!(x.mode || x.size || x.when); }
function gtFilterQuery(f) {
  const x = f || gt.filter;
  return [x.mode === 'gwating' || x.mode === 'hakting' ? `&mode=eq.${x.mode}` : '', x.size === '2' ? '&size=eq.2' : x.size === '3' ? '&size=gte.3' : '',
    x.when === 'weekday' ? '&when_pref=in.(weekday_eve)' : x.when === 'weekend' ? '&when_pref=in.(weekend_day,weekend_eve)' : ''].join('');
}
async function gtLoadPosts() {
  const seq = ++gt.listSeq, f = gt.filter;
  const res = await scList('gating_posts_v', `select=${GT_POST_COLS}${gtFilterQuery(f)}&order=id.desc&limit=${GT_PAGE}`);
  if (seq !== gt.listSeq) return null;   // 그새 칩을 바꿨다 — 늦게 온 옛 목록은 버린다(그리지 않는다)
  gt.err.posts = res.ok ? null : res;
  gt.posts = res.ok && Array.isArray(res.json) ? res.json : [];
  gt.more = res.ok && gt.posts.length >= GT_PAGE;
  gt.at = res.ok ? Date.now() : 0;
  if (res.ok && !gtFiltered(f)) gt.all = gt.posts.length;
  return gt.posts;
}
/* 내 과팅 — 내가 연 글 + 내가 자리에 든 글(신청함 · 초대받음 · 참가 중 · 거절됨). 창이 '나'에 대한 칸(mine · my_status)을 준다 */
let gtMineBusy = null;   // 받는 중이면 그 약속을 같이 쓴다(탭의 숫자와 「내 과팅」 화면이 한꺼번에 불러도 한 번만 묻는다)
function gtLoadMine(o) {
  if (gtMineBusy) return gtMineBusy;
  const quiet = !!(o && o.quiet);
  gtMineBusy = scList('gating_posts_v', `select=${GT_POST_COLS}&or=(mine.is.true,my_status.not.is.null)&order=id.desc&limit=60`).then((res) => {
    gtMineBusy = null;
    /* 뒤에서 묻는 새 소식(quiet · 60초마다)이 한 번 못 받았다고 알던 내 과팅을 비우지 않는다(「내 과팅 n」·점이 사라지지 않게) */
    if (!res.ok && quiet && Array.isArray(gt.mine)) return gt.mine;
    gt.err.mine = res.ok ? null : res;
    gt.mine = res.ok && Array.isArray(res.json) ? res.json : [];
    if (typeof scNewsAfterLoad === 'function') scNewsAfterLoad();   // 새 소식(S12) — 처음 보는 글은 본 것으로 · 과팅 탭 점을 다시
    if (typeof scDrawFab === 'function') scDrawFab();               // 열어 둔 내 글이 있으면 쓰기 알약이 「내 글」(GT-04)
    return gt.mine;
  });
  return gtMineBusy;
}
/* 답할 것 — 받은 초대 + 내 글에 온 신청(칩 줄 오른쪽 「내 과팅 n」의 n · GT-04 · 새 소식 ② GT-05). 닫힌 글·기한 지난 글은 세지 않는다(답할 수 없다) */
function gtToAnswer(list) {
  return (list || []).reduce((n, p) => n + (p && gtOpen(p) ? (p.my_status === 'invited' ? 1 : 0) + (p.mine ? Math.max(0, Math.floor(Number(p.waiting) || 0)) : 0) : 0), 0);
}
async function gtLoadRequests() {
  const res = await scList('gating_requests_v', 'select=id,headcount,want_school,when_pref,status,created_at,expires_at,room_id,matched_at&order=id.desc&limit=10');
  gt.err.requests = res.ok ? null : res;
  gt.requests = res.ok && Array.isArray(res.json) ? res.json : [];
  gt.reqAt = res.ok ? Date.now() : 0;
  return gt.requests;
}

/* ---------------- 글의 모양 — 한 곳 ---------------- */
/* 열려 있나 — 열린 글이라도 기한이 지났으면 닫힌 것(서버가 만료 정리로 닫는다) */
function gtOpen(p) { return !!(p && p.status === 'open' && !(Date.parse(p.expires_at) <= Date.now())); }
function gtKind(p) { return p ? `${GT_MODE[p.mode] || ''} ${Number(p.size)}:${Number(p.size)}`.trim() : '과팅'; }
/* 제목 — 「서울대학교 경제학부 · 여 팀」(글쓴이가 적지 않는다 — 서버가 회원 행에서 적은 학교·학과·성별) */
function gtTitle(p) { return p ? `${p.school || ''}${p.dept ? ' ' + p.dept : ''} · ${p.gender || ''} 팀` : ''; }
function gtWhere(p) { return p ? `${gtWhenLabel(p.when_pref)}${p.area ? ' · ' + p.area : ''}` : ''; }
/* 닫히는 날 D-day — 앱의 dday() 그대로(7일 안 urgent · 문턱을 새로 정하지 않는다 · GT-01·03) · 닫힌 글은 null */
function gtDday(p) {
  if (!gtOpen(p) || typeof dday !== 'function' || !(Date.parse(p.expires_at) > 0)) return null;
  const d = new Date(Date.parse(p.expires_at));
  return dday(`${d.getFullYear()}-${gtPad(d.getMonth() + 1)}-${gtPad(d.getDate())}`);
}
/* 그 글과 나 — 막대 · 꼬리표 · 「내 과팅」 묶음이 같이 쓴다.
   none 은 신청할 수 있는 사람(처음 · 물린 사람 — 서버가 다시 받는다 · 내가 거절한 초대) · declined 는 주선자가 거절한 신청(같은 글에 다시 못 낸다 · D23 · 서버 declined_before) */
function gtRel(p) {
  if (!p) return 'none';
  if (p.mine) return 'mine';
  if (p.my_status === 'joined') return p.status === 'matched' ? 'matched' : 'joined';
  if (p.my_status === 'applied') return 'applied';
  if (p.my_status === 'invited') return 'invited';
  /* (R10 · GT-10) 기한이 지나 끝난 신청은 「거절됨」이 아니다 — 같은 글에 다시 신청할 수 있다(서버도 막지 않는다 · D23 은 주선자가 거절한 신청만) */
  if (p.my_status === 'declined' && p.my_ended === 'expired') return 'expired';
  if (p.my_status === 'declined' && !p.my_invited) return 'declined';
  return 'none';
}
/* 상태 꼬리표 **하나**(GT-03 차례: 성사 > 초대받음 > 신청함 > 거절됨 > 내 글 > 참가 중) */
function gtStateTag(p) {
  const r = gtRel(p);
  if (p.status === 'matched' && (r === 'matched' || r === 'mine')) return '<span class="sc-tag ok">성사</span>';
  if (r === 'invited') return '<span class="sc-tag best">초대받음</span>';
  if (r === 'applied') return '<span class="sc-tag">신청함</span>';
  if (r === 'declined') return '<span class="sc-tag">거절됨</span>';
  if (r === 'mine') return '<span class="sc-tag ok">내 글</span>';
  if (r === 'joined') return '<span class="sc-tag ok">참가 중</span>';
  return '';
}
/* 자리 글자 — 「상대 3자리 남음」 · 주선 팀이 덜 찼으면 「주선 2/3 · 상대 3자리 남음」 · 다 찼으면 「자리 다 참」 */
function gtSeatText(p) {
  const size = Number(p.size) || 0, host = Number(p.host_joined) || 0, guest = Number(p.guest_joined) || 0;
  if (host >= size && guest >= size) return '자리 다 참';
  const left = Math.max(0, size - guest);
  return [host < size ? `주선 ${host}/${size}` : '', left ? `상대 ${left}자리 남음` : '상대 다 참'].filter(Boolean).join(' · ');
}
/* 네모 자리 막대(D16 · GT-03) — 주선 팀 칸 · 틈 · 상대 팀 칸 · 찬 칸만 진하게. 낭독기에는 한 문장(「주선 팀 2/3, 상대 팀 3자리 남음」) */
function gtSeatBar(p) {
  const size = Math.max(0, Math.min(6, Number(p.size) || 0)), host = Math.min(size, Number(p.host_joined) || 0), guest = Math.min(size, Number(p.guest_joined) || 0);
  let cells = '';
  for (let i = 0; i < size; i++) cells += `<i class="${i < host ? 'on' : ''}"></i>`;
  for (let i = 0; i < size; i++) cells += `<i class="${i === 0 ? 'g1 ' : ''}${i < guest ? 'on' : ''}"></i>`;
  const left = Math.max(0, size - guest);
  const say = `주선 팀 ${host}/${size}, ${left ? `상대 팀 ${left}자리 남음` : `상대 팀 ${guest}/${size}`}`;
  return `<span class="gt-seatline" role="img" aria-label="${esc(say)}"><span class="gt-bar" aria-hidden="true">${cells}</span><span class="gt-seattext" aria-hidden="true">${esc(gtSeatText(p))}</span></span>`;
}

/* ---------------- 탭 — 문턱 카드 · 목록 ---------------- */
/* 문턱 카드(GT-06) — 줄 셋. 끝난 줄은 ✓ + 회색 · 지금 할 줄만 진하게 + 오른쪽 단추 하나 · 뒤 줄은 회색(단추 없음) · 설명 문장 없음.
   step 0 학교 확인(닉네임까지 — scVerifyOpen 이 이어 준다) · 1 성인 확인(휴대폰 본인확인 · 돌아오면 #community/gating) · 2 과팅 프로필(단추 없이 카드 밑에 폼이 바로 · GT-06 「돌아와서 프로필이 없으면 그 폼을 바로」) */
const GT_GATE = [['학교 확인', 'verify'], ['성인 확인', 'adult'], ['과팅 프로필', '']];
const GT_CHECK = '<svg viewBox="0 0 24 24" focusable="false"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
function gtGateHtml(step, label) {
  const rows = GT_GATE.map(([name, act], i) => {
    if (i < step) return `<li class="gt-step done"><span class="gt-step-mark" aria-hidden="true">${GT_CHECK}</span><span class="gt-step-name">${name}<span class="sr-only">, 마쳤어요</span></span></li>`;
    if (i === step) return `<li class="gt-step now" aria-current="step"><span class="gt-step-mark" aria-hidden="true">${i + 1}</span><span class="gt-step-name">${name}</span>${act ? `<button type="button" class="btn btn-primary" data-sc="${act}">${esc(label || '확인하기')}</button>` : ''}</li>`;
    return `<li class="gt-step"><span class="gt-step-mark" aria-hidden="true">${i + 1}</span><span class="gt-step-name">${name}</span></li>`;
  }).join('');
  return `<div class="sc-card gt-gate"><ol class="gt-steps" aria-label="과팅 시작">${rows}</ol></div>`;
}
function gtRender(pane) {
  const box = pane || $('#sc-pane');
  if (!box) return Promise.resolve();
  if (!scVerified()) {
    /* 이용이 멈춘 계정은 할 일이 아니라 사실 한 줄 · 그 밖은 문턱 첫 줄(확인 전 「확인하기」 · 기간 지남 「다시 확인」 · 닉네임 전 「닉네임 정하기」) */
    const m = sc.me;
    box.innerHTML = m && !m.expired && m.nickname ? `<div class="sc-card"><p class="sc-card-title">${esc(scErrText({ json: { error: 'suspended' } }))}</p></div>`
      : gtGateHtml(0, !m ? '확인하기' : m.expired ? '다시 확인' : '닉네임 정하기');
    if (typeof scDrawFab === 'function') scDrawFab();
    return Promise.resolve();
  }
  if (!sc.me.adult) { box.innerHTML = gtGateHtml(1); if (typeof scDrawFab === 'function') scDrawFab(); return Promise.resolve(); }
  const has = gtHasProfile();
  if (has === null) {
    box.innerHTML = scSkel(3);
    return gtLoadMe().then(() => (sc.tab === 'gating' ? gtRender() : null));
  }
  if (!has) { box.innerHTML = gtGateHtml(2) + gtProfileHtml(); if (typeof scDrawFab === 'function') scDrawFab(); return Promise.resolve(); }
  /* 맨 위 한 줄(S2 — 팀 모집의 칩 줄 자리) — 왼쪽 '다른 길' 「자동 매칭 · 금 밤 9시 ›」(→ 시트) · 오른쪽 칸 「내 과팅 n ›」(내 글·신청 + 내 프로필 → #screen-cmine) · 그 밑이 목록.
     🔴 칩이 없는 칩 줄을 따로 두지 말 것 — 「내 과팅」 하나가 44px 한 줄을 차지하고 그 밑에 자동 매칭 줄이 또 서서 탭과 첫 글 사이가 비었다(R7 검토 ① · 사진 11) ·
     거르기 칩(GT-15 · P1)이 생기면 그때 칩 줄을 이 줄 위에 둔다. 신청 목록을 받기 전에는 다음 공개 시각만 · 받은 뒤 그 줄의 글자만 고친다(gtMatchRowFill) */
  box.innerHTML = `
    <div id="gt-filter-row">${gtFilterRowHtml()}</div>
    <div class="sc-chiprow gt-top" id="gt-subs">${gtMatchRowHtml()}<div class="sc-slot">${scSlotBtn('data-gt="mine" id="gt-mine-btn"', '내 과팅', gtToAnswer(gt.mine))}</div></div>
    <div id="gt-body">${scSkel(3)}</div>`;
  if (gt.mine === null) gtLoadMine().then(() => { if (sc.tab === 'gating') gtSlotCount(); });
  if (typeof scDrawFab === 'function') scDrawFab();   // 쓰기 알약 — 「과팅 열기」(열어 둔 내 글이 있으면 「내 글」)
  if (gtJoinPending()) gtJoinOpen();   // (R10 · GT-11) 친구가 보낸 부르기 링크 — 문턱을 다 지났으니 그 글을 연다
  return gtDrawPosts();
}
/* 「내 과팅 n」의 숫자만 고친다(칩 줄을 다시 그리지 않는다) */
function gtSlotCount() {
  const btn = document.getElementById('gt-mine-btn');
  if (!btn) return;
  const t = document.createElement('template');
  t.innerHTML = scSlotBtn('', '내 과팅', gtToAnswer(gt.mine)).trim();
  if (t.content.firstElementChild) btn.innerHTML = t.content.firstElementChild.innerHTML;
}
/* 목록 한 줄(GT-03 · S3 피드 줄) — 줄 = 단추 하나(→ 과팅 글 화면 · 누르면 제목 글자색만) · 줄 안에 다른 단추 없음.
   위→아래: 종류 칩 + 상태 꼬리표 하나 + 오른쪽 끝 D-n(7일 안 빨강) → 제목(한 줄) → 「주말 저녁 · 홍대」(고르는 기준 — 메타에서 올렸다) → 소개 한 줄 →
   「다온 · 40분 전」 + 오른쪽 네모 자리 막대 「상대 3자리 남음」(내 글이면 「신청 2」) · 오른쪽 값 꼬리표(티켓 반쪽 — 팀 모집과 한 벌) */
function gtPostHtml(p) {
  const d = gtDday(p);
  const waiting = p.mine && gtOpen(p) ? Number(p.waiting) || 0 : 0;
  return `
    <button type="button" class="sc-post sc-ticket gt-row" data-gt="open" data-id="${Number(p.id)}">
      <span class="sc-ticket-main">
        <span class="gt-row-top"><span class="sc-tag">${esc(gtKind(p))}</span>${gtStateTag(p)}${d && d.label && d.cls === 'urgent' ? `<span class="tm-due urgent">${esc(d.label)}</span>` : ''}</span>
        <span class="sc-post-title">${esc(gtTitle(p))}</span>
        <span class="gt-row-when">${esc(gtWhere(p))}</span>
        ${p.body ? `<span class="sc-post-body">${esc(p.body)}</span>` : ''}
        <span class="sc-post-meta gt-row-meta"><span>${esc(p.nickname)} · ${esc(scWhen(p.created_at))}</span>${waiting ? `<b class="tm-n">신청 ${waiting}</b>` : gtSeatBar(p)}</span>
      </span>
      ${scStub('참가 값', p.price)}
    </button>`;
}
/* 맨 위 한 줄 왼쪽의 '다른 길'(S2 · GT-16 의 자리) — 「자동 매칭 · 화 밤 9시 ›」 · 기다리는 신청이 있으면 「짝 찾는 중」 · 7일 안에 맺어졌으면 「짝이 맺어졌어요」 → 자동 매칭 시트 */
function gtMatchRowHtml() {
  const reqs = gt.requests || [];
  const waiting = reqs.find((r) => r && r.status === 'waiting');
  const matched = reqs.find((r) => r && r.status === 'matched' && r.room_id && Date.now() - Date.parse(r.created_at) < 7 * 86400000);
  const sub = waiting ? `짝 찾는 중 · ${gtNextDropLabel(null, true)}` : matched ? '짝이 맺어졌어요' : gtNextDropLabel(null, true);
  return `<button type="button" class="gt-match-row" data-gt="match" id="gt-match-row"><span class="gt-match-name">자동 매칭</span> <span class="gt-match-sub">${esc(sub)}</span> <span class="sc-go" aria-hidden="true">›</span></button>`;
}
/* 그 줄의 글자만 새 신청 목록으로(단추는 그대로 — 초점이 있으면 지킨다) */
function gtMatchRowFill() {
  const row = document.getElementById('gt-match-row');
  if (!row) return;
  const t = document.createElement('template');
  t.innerHTML = gtMatchRowHtml().trim();
  if (t.content.firstElementChild) row.innerHTML = t.content.firstElementChild.innerHTML;
}
/* 걸러 보기 칩 줄(GT-15) — 탭 맨 위 한 줄(자동 매칭 · 내 과팅) **위에** 따로(R7 검토 ① — 칩 없는 칩 줄을 세우지 않는다 · 칩이 설 때만 줄이 있다) */
function gtFilterShow() { return gtFiltered() || gt.all >= GT_FILTER_MIN; }
function gtFilterRowHtml() {
  if (!gtFilterShow()) return '';
  const f = gt.filter, chip = (g, v, l, on) => `<button type="button" class="chip ${on ? 'active' : ''}" aria-pressed="${on}" data-gt="filter" data-g="${g}" data-v="${v}">${l}</button>`;
  const chips = [chip('', '', '전체', !gtFiltered()), ...GT_FILTERS.flatMap(([g, opts]) => opts.map(([v, l]) => chip(g, v, l, f[g] === v)))].join('');
  return `<div class="sc-chiprow gt-filter-row"><div class="chip-group sc-scroll" id="gt-filter" role="group" aria-label="걸러 보기">${chips}</div></div>`;
}
/* 칩 줄을 지금 값으로 — 이미 서 있으면 칩만 고친다(갈아 끼우지 않는다 — 누른 칩에 초점이 남는다) · 설 때·내릴 때만 줄째 */
function gtFilterRowSync() {
  const row = document.getElementById('gt-filter-row');
  if (!row) return;
  const chips = row.querySelectorAll('#gt-filter .chip');
  if (!gtFilterShow()) { if (chips.length) row.innerHTML = ''; return; }
  if (!chips.length) { row.innerHTML = gtFilterRowHtml(); return; }
  chips.forEach((c) => { const on = c.dataset.g ? gt.filter[c.dataset.g] === c.dataset.v : !gtFiltered(); c.classList.toggle('active', on); c.setAttribute('aria-pressed', String(on)); });
}
/* 칩을 눌렀다 — 묶음 안에서 하나(같은 칩을 다시 누르면 그 묶음을 푼다) · 「전체」는 모두 푼다 · 목록만 다시 받는다(뼈대 · 맨 위 한 줄 그대로) */
function gtFilterSet(g, v) {
  if (!g) gt.filter = { mode: '', size: '', when: '' };
  else if (GT_FILTERS.some(([k, opts]) => k === g && opts.some(([x]) => x === v))) gt.filter = Object.assign({}, gt.filter, { [g]: gt.filter[g] === v ? '' : v });
  else return;
  gtFilterRowSync();
  gt.posts = null; gt.at = 0;
  const el = document.getElementById('gt-body');
  if (el) el.innerHTML = scSkel(3);
  return gtDrawPosts();
}
/* 과팅·학팅 글 목록 — 30초 안의 사본이면 그대로(S2) · 글 열기는 가운데 알약(S7) · 비었으면 다른 길 「자동 매칭」(S9) · 거른 결과가 없으면 「맞는 글이 없어요」 + 「전체 보기」(GT-15) */
async function gtDrawPosts() {
  const fresh = Array.isArray(gt.posts) && !gt.err.posts && scFresh(gt.at);
  const [posts] = await Promise.all([fresh ? gt.posts : gtLoadPosts(), Array.isArray(gt.requests) && scFresh(gt.reqAt) ? null : gtLoadRequests()]);
  const el = document.getElementById('gt-body');
  if (!el || sc.tab !== 'gating' || posts === null) return;   // 그새 다른 탭으로 갔다 · 칩을 또 바꿨다 — 늦게 온 답은 그리지 않는다
  gtMatchRowFill();
  gtFilterRowSync();
  el.innerHTML = `${gt.err.posts ? scLoadFail(gt.err.posts) : posts.length ? `<div role="list" id="gt-list">${posts.map((p) => `<div role="listitem">${gtPostHtml(p)}</div>`).join('')}</div>
      ${gt.more ? '<button type="button" class="btn btn-outline sc-wide gt-more" data-gt="more">더 보기</button>' : ''}`
      : gtFiltered() ? scEmpty('맞는 글이 없어요', { label: '전체 보기', attrs: 'data-gt="filter" data-g="" data-v=""' })
        : scEmpty('아직 열린 글이 없어요', { label: '자동 매칭', attrs: 'data-gt="match"' })}`;
  if (typeof scSay === 'function' && gtFiltered() && !gt.err.posts) scSay(posts.length ? `과팅 글 ${posts.length}${gt.more ? '개 넘게' : '개'}` : '맞는 글이 없어요');   // 거른 결과를 낭독기에(눈에는 목록이 말한다)
}
/* 「더 보기」 — 마지막 줄 뒤의 다음 60개(id=lt · 거른 그대로) · 목록을 통째로 다시 그리지 않고 밑에 붙인다(보던 자리 · 초점은 새 첫 줄로) */
async function gtMore(b) {
  const last = (gt.posts || []).slice(-1)[0];
  if (!last) return;
  const seq = gt.listSeq;   // (R9 검토) 답을 기다리는 사이 칩을 바꿔 목록을 새로 받았으면 — 옛 칩의 다음 60개를 새 목록에 붙이지 않는다
  const res = await scList('gating_posts_v', `select=${GT_POST_COLS}${gtFilterQuery()}&id=lt.${Number(last.id)}&order=id.desc&limit=${GT_PAGE}`);
  if (seq !== gt.listSeq) return;
  if (!res.ok) { toast(scErrText(res)); return; }
  const got = (Array.isArray(res.json) ? res.json : []).filter((p) => !(gt.posts || []).some((x) => x.id === p.id));
  gt.posts = (gt.posts || []).concat(got);
  gt.more = Array.isArray(res.json) && res.json.length >= GT_PAGE;
  const list = document.getElementById('gt-list');
  if (list && got.length) list.insertAdjacentHTML('beforeend', got.map((p) => `<div role="listitem">${gtPostHtml(p)}</div>`).join(''));
  const first = got.length && list ? list.querySelector(`.sc-post[data-id="${Number(got[0].id)}"]`) : null;
  if (!gt.more && b && b.isConnected) b.remove();
  if (first) first.focus({ preventScroll: true });
}
/* 목록의 그 줄만 새 값으로(GT-01 — 글 화면 · 「내 과팅」에서 한 일 뒤 밑에 깔린 목록이 낡지 않게) · 🔴 줄 단추는 그대로 두고 속만 바꾼다(tmPatchRow 와 같은 약속 — 연 단추로 초점이 돌아온다) */
function gtPatchRow(p) {
  if (!p) return;
  [gt.posts, gt.mine].forEach((arr) => { if (!Array.isArray(arr)) return; const i = arr.findIndex((x) => x && x.id === p.id); if (i >= 0) arr[i] = Object.assign({}, arr[i], p); });
  const el = document.querySelector(`#gt-list .sc-post[data-id="${Number(p.id)}"]`);
  const row = (gt.posts || []).find((x) => x && x.id === p.id);
  if (!el || !row) return;
  const t = document.createElement('template');
  t.innerHTML = gtPostHtml(row).trim();
  if (t.content.firstElementChild) el.innerHTML = t.content.firstElementChild.innerHTML;
}
/* 볼 수 없게 된 글(닫음 · 차단) — 사본과 목록에서 그 줄을 뺀다 */
function gtDropRow(pid) {
  if (Array.isArray(gt.posts)) gt.posts = gt.posts.filter((x) => x && x.id !== Number(pid));
  if (Array.isArray(gt.mine)) gt.mine = gt.mine.filter((x) => x && x.id !== Number(pid));
  const el = document.querySelector(`#gt-list .sc-post[data-id="${Number(pid)}"]`);
  if (el && el.parentElement && el.parentElement.getAttribute('role') === 'listitem') el.parentElement.remove();
}

/* ---------------- 과팅 글 화면 (#screen-cgate · GT-01 · S6) ----------------
   여는 곳은 이 함수 하나 — 목록 줄 · 「내 과팅」 · 대화방의 원래 글 띠(R6 CH-02) · 새 소식 · 쓰기 알약 「내 글」 · 글 열기 뒤.
   ‹ · 오른쪽으로 쓸기는 **온 곳**으로(scNavBack — 방에서 열었으면 그 방이 보던 말 그대로).
   머리 = 「학팅 3:3」 · 오른쪽 ⋮(남의 글 — 글 신고 · 이 사람 차단 · (앉았으면) 자리 물리기 / 내 글 — 글 닫기) /
   몸 = (상태 꼬리표) → 제목 → 「다온 · 40분 전」 → 소개(접지 않음) → 조건 목록(아이콘 + 한 줄) → 자리판(GT-02) /
   아래 행동 막대 하나(GT-01 상태별 — 신청 · 답 기다리는 중 · 초대 · 친구 부르기 · 신청 보기 · 거절됐어요 · 신청이 닫혔어요 · 대화방 열기).
   뼈대는 몸만(머리·막대는 바로) · 못 받으면 까닭 + 다시 불러오기 · 볼 수 없으면 「볼 수 없는 글이에요」 + 「목록으로」(S9).
   신청 확인 · 사람 보기 · 신고 · 친구 부르기는 이 화면 위의 아래 시트 — 닫으면 화면 그대로(다시 받지 않는다 · 옛 sc.back 길 없앰) */
function gtOpenPost(id, from) {
  const pid = Number(id);
  if (!pid) return;
  scNav('cgate', { key: 'gate:' + pid, draw: (o) => gtShowPost(pid, o), from });
}
function gtPageIs(pid) { return typeof currentScreen !== 'undefined' && currentScreen === 'cgate' && !!sc.page.cgate && sc.page.cgate.key === 'gate:' + Number(pid); }
function gtKnownPost(pid) {
  const id = Number(pid);
  return [gt.post, ...(gt.posts || []), ...(gt.mine || [])].find((x) => x && x.id === id) || null;
}
async function gtFetchPost(id) {
  const [pr, sr] = await Promise.all([
    scList('gating_posts_v', `id=eq.${Number(id)}&select=${GT_POST_COLS}`),
    scList('gating_seats_v', `post_id=eq.${Number(id)}&select=id,side,status,nickname,school,dept,class_year,mine,opened,intro,tags,photo_path,has_photo,photo_id,expires_at&order=id.asc`),
  ]);
  if (!pr.ok) return { err: pr };
  const p = Array.isArray(pr.json) ? pr.json[0] : null;
  if (!p) return { err: null };
  /* 🔴 자리 창을 못 받았으면 못 받은 것으로(까닭 + 다시 불러오기) — 빈 배열로 삼키면 자리판이 「주선 팀 2/3」 밑에 이름 칸 없이 「빈 자리」와 「신청」을 그렸다(못 받은 것과 빈 것 · S9 · R7 검토) */
  if (!sr.ok) return { err: sr };
  return { p, seats: Array.isArray(sr.json) ? sr.json : [] };
}
/* 이 글 화면이 그 방에서 열렸나 — 원래 글 띠에서 온 성사된 글이면 「대화방 열기」를 두지 않는다(‹ 가 그 방이다 · R6 CH-02 약속) */
function gtFromRoom(p) {
  const top = sc.nav[sc.nav.length - 1];
  return !!(p && p.room_id && top && top.screen === 'croom' && top.page && top.page.key === 'room:' + Number(p.room_id));
}
/* 볼 수 없게 된 글(GT-17 · 재설계 R9b) — 아는 사본이 닫혔다고 말하면(기한이 지났다 · 닫힌 글 · 이 기기에서 내가 닫았다) 「닫힌 글이에요」 + 「글 더 보기」(과팅 목록 — 같은 종류·인원으로 걸러),
   모르면 「볼 수 없는 글이에요」 + 「목록으로」(🔴 까닭을 지어내지 않는다 — 막은 사이 · 신고로 내려간 글도 같은 얼굴이라 '닫혔다'고 단정하지 않는다) ·
   종류·인원을 알면 그 밑에 「비슷한 글」 셋(gtSimilarFill — 같은 종류·인원의 열린 글 · 이 글·내 글 빼고 · 목록과 같은 줄 꼴) */
/* 🔴 사본이 「hidden」(신고 셋으로 내려간 글)이면 닫힌 글로 보지 않는다 — 내려간 것을 '닫혔다'로 단정하지 않는다(R9 검토 ⑱ · 「볼 수 없는 글이에요」) */
function gtClosedKnown(p) { return !!p && p.status !== 'hidden' && (!!gt.closed[p.id] || !gtOpen(p)); }
function gtGone(err, known) {
  if (err) return scLoadFail(err);
  const closed = gtClosedKnown(known);
  const alt = closed ? `<button type="button" class="btn btn-outline btn-empty" data-gt="similar-more" data-mode="${esc(known.mode)}" data-size="${Number(known.size)}">글 더 보기</button>`
    : '<button type="button" class="btn btn-outline btn-empty" data-sc="nav-back">목록으로</button>';
  return `<div class="empty" role="status">${closed ? '닫힌 글이에요' : '볼 수 없는 글이에요'}${alt}</div>${known ? '<section class="gt-similar" id="gt-similar" hidden></section>' : ''}`;
}
/* 「비슷한 글」 — 같은 종류(과팅·학팅)·인원의 열린 글 셋(한 번 묻는다 · 셋이 안 되면 있는 만큼 · 없으면 묶음째 없음) · 늦게 온 답은 그 화면이 아직 그 글일 때만 */
async function gtSimilarFill(p, seq) {
  const box = document.getElementById('gt-similar');
  if (!box || !p) return;
  const res = await scList('gating_posts_v', `select=${GT_POST_COLS}&mode=eq.${encodeURIComponent(p.mode)}&size=eq.${Number(p.size)}&status=eq.open&id=neq.${Number(p.id)}&order=id.desc&limit=6`);
  if (gt.postSeq !== seq || !gtPageIs(p.id)) return;
  const list = (res.ok && Array.isArray(res.json) ? res.json : []).filter((x) => x && x.id !== p.id && !x.mine && gtOpen(x)).slice(0, 3);
  const el = document.getElementById('gt-similar');
  if (!el || !list.length) return;
  el.innerHTML = `<h4 class="gt-side-h" id="gt-similar-h">비슷한 글</h4><div role="list" aria-labelledby="gt-similar-h">${list.map((x) => `<div role="listitem">${gtPostHtml(x)}</div>`).join('')}</div>`;
  el.hidden = false;
  if (typeof scFocusWantApply === 'function') scFocusWantApply();   // 그 줄에서 열었던 글을 ‹ 로 닫고 왔다 — 줄이 이제 생겼으니 초점을 그리로
}
async function gtShowPost(pid, o) {
  const opts = o || {};
  const seq = gt.postSeq = (gt.postSeq || 0) + 1;
  const known = gtKnownPost(pid);
  const body = document.getElementById('cgate-body'), foot = document.getElementById('cgate-foot'), acts = document.getElementById('cgate-acts');
  if (!opts.quiet) {
    scPageHead('cgate', known ? gtKind(known) : '과팅', '');
    if (acts) acts.innerHTML = '';   // ⋮ 는 글을 받은 뒤에(내 글인지 알아야 메뉴가 정해진다)
    if (body) body.innerHTML = scSkel(4);
    /* 막대도 바로(S6 「뼈대는 몸만」) — 목록에서 연 글이면 그 줄로 · 모르면 같은 높이의 빈 막대 */
    if (foot) { foot.hidden = false; foot.innerHTML = known ? gtActbarHtml(known) : '<div class="sc-actbar" aria-hidden="true"></div>'; }
  }
  /* 내 프로필(성별)도 함께 — 막대의 주 단추가 어느 팀 자리인지(상대 팀 · 같은 팀)를 가른다 · 이미 알면 묻지 않는다 */
  const [d] = await Promise.all([gtFetchPost(pid), gt.meLoaded ? null : gtLoadMe()]);
  if (gt.postSeq !== seq || !gtPageIs(pid)) return;   // 그새 나갔거나 다른 글을 열었다 — 늦게 온 답은 그리지 않는다(R5 검토 ③)
  if (!d.p) {
    const copy = gt.closed[pid] || known;
    gt.post = null; gt.seats = [];
    scPageHead('cgate', copy ? gtKind(copy) : '과팅', '');
    if (acts) acts.innerHTML = '';
    if (foot) { foot.hidden = true; foot.innerHTML = ''; }
    if (body) body.innerHTML = gtGone(d.err, d.err ? null : copy);
    if (!d.err) { gtDropRow(pid); gtSimilarFill(copy, seq); }
    return;
  }
  gt.post = d.p;
  gt.seats = d.seats;
  gtDrawPost();
  gtPatchRow(d.p);         // 목록의 그 줄도 새 값으로 — 돌아가면 목록을 다시 받지 않으니까
  gtNewsSeenPost(d.p);     // 그 글을 봤다 — 그 글의 새 결과(자리 · 성사)는 본 것(S12 「그 줄을 열면 그 줄」)
  if (opts.scroll != null) appScrollTo(opts.scroll);
  if (gt.jump === 'apps') { gt.jump = null; gtJumpApps(); }
}
/* 조건 목록(GT-01) — 아이콘 + 한 줄 · 줄마다 짧게 · 닫히는 날은 7일 안이면 D-n(앱 dday 그대로) */
const GT_ICON = {
  people: '<svg viewBox="0 0 24 24" focusable="false"><circle cx="9" cy="8.5" r="3"/><path d="M3.5 19c.4-3 2.7-5 5.5-5s5.1 2 5.5 5"/><path d="M16 6a2.6 2.6 0 0 1 0 5.2M17.5 14.2c1.8.6 3 2.4 3.2 4.8"/></svg>',
  clock: '<svg viewBox="0 0 24 24" focusable="false"><circle cx="12" cy="12" r="8"/><path d="M12 7.5V12l3 2"/></svg>',
  ticket: '<svg viewBox="0 0 24 24" focusable="false"><path d="M3.5 7.5h17v3a1.8 1.8 0 0 0 0 3.6v3h-17v-3a1.8 1.8 0 0 0 0-3.6z"/><path d="M14 7.5v9.6"/></svg>',
  cal: '<svg viewBox="0 0 24 24" focusable="false"><rect x="4" y="5.5" width="16" height="14" rx="2"/><path d="M4 10h16M8.5 3.5v4M15.5 3.5v4"/></svg>',
  plus: '<svg viewBox="0 0 24 24" focusable="false"><circle cx="10" cy="8.5" r="3"/><path d="M4 19c.4-3 2.8-5 6-5 1.1 0 2.1.2 3 .6M18 13.5v6M15 16.5h6"/></svg>',
};
function gtCondHtml(p) {
  const d = gtDday(p);
  const rows = [
    [GT_ICON.people, `${Number(p.size)}:${Number(p.size)} · ${GT_MODE_LONG[p.mode] || ''}`],
    [GT_ICON.clock, gtWhere(p)],
    [GT_ICON.ticket, Number(p.price) ? `참가 값 토큰 ${Number(p.price)}` : '값 없음'],
    gtOpen(p) && Date.parse(p.expires_at) > 0 ? [GT_ICON.cal, `${gtDateLong(p.expires_at)} 닫혀요`, d && d.cls === 'urgent' ? d.label : ''] : null,
    p.open_mates && gtOpen(p) ? [GT_ICON.plus, '우리 팀 빈자리도 받아요'] : null,
  ].filter(Boolean);
  return `<ul class="gt-conds">${rows.map(([ic, t, due]) => `<li><span class="gt-cond-ic" aria-hidden="true">${ic}</span><span class="gt-cond-t">${esc(t)}</span>${due ? `<span class="tm-due urgent">${esc(due)}</span>` : ''}</li>`).join('')}</ul>`;
}
function gtDrawPost() {
  const p = gt.post;
  if (!p || !gtPageIs(p.id)) return;
  const body = document.getElementById('cgate-body'), foot = document.getElementById('cgate-foot'), acts = document.getElementById('cgate-acts');
  if (!body || !foot) return;
  scPageHead('cgate', gtKind(p), '');
  if (acts) acts.innerHTML = gtMenuItems(p).length ? scMoreBtn(`data-gt="post-menu" data-id="${Number(p.id)}"`, '과팅 글 더 보기') : '';
  const tag = gtStateTag(p);
  /* 닫힌 글(기한 지남 · 닫힘 — 성사 아님)은 자리판 밑에 「비슷한 글」(GT-17 — 막다른 화면이 아니라 이어서 볼 글) */
  const ended = !gtOpen(p) && p.status !== 'matched';
  body.innerHTML = `
    ${tag ? `<p class="tm-head-line">${tag}</p>` : ''}
    <h3 class="sc-page-title">${esc(gtTitle(p))}</h3>
    <p class="sc-post-meta">${esc(p.nickname)} · ${esc(scWhen(p.created_at))}</p>
    ${p.body ? `<p class="sc-body">${esc(p.body)}</p>` : ''}
    ${gtCondHtml(p)}
    ${gtSeatGrid(p, gt.seats)}
    ${ended ? '<section class="gt-similar" id="gt-similar" hidden></section>' : ''}`;
  foot.hidden = false;
  foot.innerHTML = gtActbarHtml(p);
  if (typeof scFocusWantApply === 'function') scFocusWantApply();   // 다시 그린 글 화면 — ‹ 로 돌아온 연 단추(자리 칸 …)가 이제 있다
  if (ended) gtSimilarFill(p, gt.postSeq);
}
/* 내가 이 팀 자리에 신청할 수 있나 — 열린 글 · 나와 이 글 사이가 '처음'(gtRel none) · 그 팀에 빈 자리 · 같은 팀이면 열어 둔 글 · 성별(아는 때만 — 모르면 서버가 가른다) */
function gtCanSide(p, side) {
  const rel = gtRel(p);
  if (!gtOpen(p) || (rel !== 'none' && rel !== 'expired')) return false;   // (R10 · GT-10) 답이 없어 끝난 신청은 다시 낼 수 있다(서버도 받는다)
  const size = Number(p.size) || 0;
  const joined = side === 'host' ? Number(p.host_joined) || 0 : Number(p.guest_joined) || 0;
  if (joined >= size) return false;
  if (side === 'host' && !p.open_mates) return false;
  const g = gt.me && gt.me.gender;
  if (g && p.gender) { if (side === 'guest' && g === p.gender) return false; if (side === 'host' && g !== p.gender) return false; }
  return true;
}
/* 내 팀에 친구를 부를 수 있나 — 앉아 있고(주선자 포함) · 열린 글 · 내 팀에 빈 자리(앉은 사람 + 부른 사람 < 인원 — 서버 gating_invite 와 같은 셈) */
function gtCanInvite(p, seats) {
  if (!gtOpen(p) || p.my_status !== 'joined') return false;
  const side = p.my_side || (p.mine ? 'host' : '');
  const taken = (seats || []).filter((s) => s.side === side && (s.status === 'joined' || s.status === 'invited')).length;
  const joined = side === 'host' ? Number(p.host_joined) || 0 : Number(p.guest_joined) || 0;
  return Math.max(taken, joined) < (Number(p.size) || 0);
}
/* 아래 행동 막대(GT-01 · S6 · .sc-actbar) — 왼쪽 두 줄(값 · 상태) · 오른쪽 넓은 주 단추 하나. 상태마다 글자가 다르다(팀 모집 tmActbarHtml 과 한 꼴).
   🔴 돈 말은 값 줄에만 — 「거절됐어요」·물림 뒤에 '돌아왔어요'를 붙이지 않는다(값 0 글 · 지난 주 무료는 돌아오지 않는다 · 돌아온 것은 알림의 scBackNote 가 말한다) */
function gtActbarHtml(p) {
  const info = (b, s, off) => `<div class="sc-actbar-info${off ? ' off' : ''}"><b>${esc(b)}</b>${s ? ` <small>${esc(s)}</small>` : ''}</div>`;   // 사이 빈칸 — 두 줄(격자)이라 눈에는 안 보이고 낭독기에는 쉼
  const note = (t) => `<div class="sc-actbar"><p class="gt-bar-note">${esc(t)}</p></div>`;
  const r = gtRel(p), n = Number(p.id), open = gtOpen(p);
  const seats = gt.post && gt.post.id === p.id ? gt.seats : null;
  const room = p.room_id && !gtFromRoom(p) ? `<button type="button" class="btn btn-primary" data-sc="room" data-room="${Number(p.room_id)}">대화방 열기</button>` : '';
  const invite = gtCanInvite(p, seats) ? `<button type="button" class="btn btn-primary" data-gt="invite-open" data-id="${n}">친구 부르기</button>` : '';
  if (p.status === 'matched' && (r === 'matched' || r === 'mine')) {
    /* (GT-17 · R9b) 성사된 내 글 — 글자 단추 「같은 조건으로 다시 열기」(그 글의 값으로 글 열기 · 사양의 「같은 팀으로」는 친구 부르기 링크(GT-11 · 서버) 뒤 · 열어 둔 내 글이 있으면 없다 — 하나만 연다) */
    const again = r === 'mine' && !(gt.mine || []).some((x) => x && x.mine && gtOpen(x)) ? `<button type="button" class="btn-link tm-cancel gt-again" data-gt="again" data-id="${n}">같은 조건으로 다시 열기</button>` : '';
    if (again) return `<div class="sc-actbar">${again}${room}</div>`;
    return room ? `<div class="sc-actbar">${info('성사', '')}${room}</div>` : note('성사됐어요');
  }
  if (r === 'mine') {
    if (!open) return note('닫힌 글이에요');
    const w = Number(p.waiting) || 0;
    if (w) return `<div class="sc-actbar">${info(`신청 ${w}`, '')}<button type="button" class="btn btn-primary" data-gt="apps-jump">신청 보기</button></div>`;
    return `<div class="sc-actbar">${info('내 글', gtSeatText(p))}${invite}</div>`;
  }
  if (r === 'joined') return `<div class="sc-actbar">${info('참가 중', gtSeatText(p))}${invite}</div>`;
  if (r === 'applied') {
    /* (R10 · GT-10) 답 기한 = 신청한 때부터 72시간(서버 my_expires_at) — 지나면 저절로 끝나고 맡긴 값이 돌아온다 · 옛 서버면 글이 닫히는 날 */
    const due = Date.parse(p.my_expires_at) > 0 ? gtDue(p.my_expires_at) : Date.parse(p.expires_at) > 0 ? gtDate(p.expires_at) : '';
    return `<div class="sc-actbar">${info('답 기다리는 중', due ? `${due}까지` : '')}
      <button type="button" class="btn btn-outline tm-narrow" data-gt="seat-leave" data-seat="${Number(p.my_seat)}" data-id="${n}">물리기</button></div>`;
  }
  if (r === 'invited') {
    if (!open) return note('신청이 닫혔어요');
    return `<div class="sc-actbar">${info('초대받음', '')}
      <button type="button" class="btn btn-outline tm-narrow" data-gt="invite-answer" data-seat="${Number(p.my_seat)}" data-id="${n}" data-ok="0">거절</button>
      <button type="button" class="btn btn-primary" data-gt="invite-answer" data-seat="${Number(p.my_seat)}" data-id="${n}" data-ok="1">초대 받기</button></div>`;
  }
  if (r === 'declined') return `<div class="sc-actbar">${info('거절됐어요', '', true)}</div>`;
  /* (R10 · GT-11) 친구가 보낸 부르기 링크로 연 글 — 값 없이 그 친구의 팀 자리에 앉는다(친구가 내 계정으로 누르는 것이 동의) */
  if (gt.join && Number(gt.join.post) === n && open) {
    return `<div class="sc-actbar">${info('값 없음', '친구가 부른 자리')}<button type="button" class="btn btn-primary" data-gt="join-use">같은 팀으로 앉기</button></div>`;
  }
  const side = gtCanSide(p, 'guest') ? 'guest' : gtCanSide(p, 'host') ? 'host' : '';
  if (!side) return note('신청이 닫혔어요');
  /* 굵은 줄은 실제로 나갈 것 — 이번 주 무료가 남았으면 「무료 1번」 · 작게 「토큰 4 대신」(scBarValue 한 곳 · 팀 모집 막대와 같다 · R7 검토 ③) */
  const v = scBarValue('gating_join', p.price);
  return `<div class="sc-actbar">${info(v.b, v.s)}<button type="button" class="btn btn-primary" data-gt="apply" data-id="${n}" data-side="${side}">${side === 'guest' ? '상대 팀으로 신청' : '같은 팀으로 합류'}</button></div>`;
}
/* 자리판(GT-02) — 묶음 둘 「주선 팀 2/3」·「상대 팀 0/3」 · 칸 격자(3명까지 한 줄 · 4명 이상 두 줄) · 칸 = 닉네임 / 학교(과팅이면 학과 먼저) / 「23학번」 + 오른쪽 위 꼬리표.
   🔴 내 자리는 앉음·신청함·초대받음일 때만 칸으로 — 거절·물림은 칸이 아니라 막대의 글자로(전에는 「나」 꼬리표와 함께 앉은 사람처럼 그려졌다) ·
   빈 칸은 「빈 자리」(할 일이 있으면 첫 칸이 「신청」·「부르기」) · 주선자에게만 상대 팀 밑 「신청 n」(신청한 사람 칸 → 사람 시트에서 거절·받기) · 사진·교표는 칸에 없다 */
function gtOrg(p, s) {
  const sch = String(s.school || ''), dept = String(s.dept || '');
  return p && p.mode === 'gwating' ? [dept, sch].filter(Boolean).join(' · ') : [sch, dept].filter(Boolean).join(' ');
}
function gtCellTag(s) { return GT_SEAT_LABEL[s.status] || (s.mine ? '나' : ''); }
function gtCellHtml(p, s) {
  const tag = gtCellTag(s);
  const year = s.class_year != null && s.class_year !== '' ? `${s.class_year}학번` : '';
  const org = gtOrg(p, s);
  /* (R10 · GT-10) 신청·초대 칸 — 답 기한을 작게(주선자의 신청 칸 · 부른 사람의 초대 칸 · 내 칸) */
  const due = (s.status === 'applied' || s.status === 'invited') && Date.parse(s.expires_at) > 0 ? `${gtDue(s.expires_at)}까지` : '';
  const say = [s.nickname, [org, year].filter(Boolean).join(' '), tag, due].filter(Boolean).join(', ');
  return `<div role="listitem"><button type="button" class="gt-cell${s.mine ? ' me' : ''}" data-gt="seat" data-seat="${Number(s.id)}" aria-label="${esc(say)}">
    <b class="gt-cell-name">${esc(s.nickname)}</b>${tag ? `<span class="gt-cell-tag" aria-hidden="true">${esc(tag)}</span>` : ''}
    ${org ? `<small class="gt-cell-org">${esc(org)}</small>` : ''}${year ? `<small class="gt-cell-year">${esc(year)}</small>` : ''}${due ? `<small class="gt-cell-due" aria-hidden="true">${esc(due)}</small>` : ''}</button></div>`;
}
function gtSeatGrid(p, seats) {
  const list = seats || [];
  const size = Math.max(0, Number(p.size) || 0);
  const cols = size <= 3 ? 'c' + Math.max(2, size) : size === 4 ? 'c2' : 'c3';
  const rank = { joined: 0, invited: 1, applied: 2 };
  const side = (key, label) => {
    const joined = key === 'host' ? Number(p.host_joined) || 0 : Number(p.guest_joined) || 0;
    const shown = list.filter((s) => s.side === key && (s.status === 'joined' || s.status === 'invited' || (s.mine && s.status === 'applied')))
      .sort((a, b) => (rank[a.status] - rank[b.status]) || (a.id - b.id)).slice(0, size);
    const act = key === (p.my_side || (p.mine ? 'host' : '')) && gtCanInvite(p, list) ? 'invite' : gtCanSide(p, key) ? 'apply' : '';
    const cells = shown.map((s) => gtCellHtml(p, s));
    for (let i = shown.length; i < size; i++) {
      cells.push(act && i === shown.length
        ? `<div role="listitem"><button type="button" class="gt-cell empty act" ${act === 'apply' ? `data-gt="apply" data-side="${key}"` : 'data-gt="invite-open"'} data-id="${Number(p.id)}" aria-label="빈 자리, ${act === 'apply' ? '신청' : '부르기'}"><span>빈 자리</span><b>${act === 'apply' ? '신청' : '부르기'}</b></button></div>`
        : '<div role="listitem"><span class="gt-cell empty">빈 자리</span></div>');
    }
    return `<section class="gt-side" aria-labelledby="gt-side-${key}"><h4 class="gt-side-h" id="gt-side-${key}">${label} <span class="gt-n">${joined}/${size}</span></h4>
      <div class="gt-grid ${cols}" role="list" aria-labelledby="gt-side-${key}">${cells.join('')}</div></section>`;
  };
  const apps = p.mine && gtOpen(p) ? list.filter((s) => s.status === 'applied') : null;
  return `${side('host', '주선 팀')}${side('guest', '상대 팀')}
    ${apps ? `<section class="gt-side gt-apps" id="gt-apps" aria-labelledby="gt-apps-h"><h4 class="gt-side-h" id="gt-apps-h" tabindex="-1" data-sc-head>신청 <span class="gt-n">${apps.length}</span></h4>
      ${apps.length ? `<div class="gt-grid ${cols}" role="list" aria-labelledby="gt-apps-h">${apps.map((s) => gtCellHtml(p, s)).join('')}</div>` : '<p class="sc-none">아직 신청이 없어요</p>'}</section>` : ''}`;
}
/* 내 글의 「신청 보기」 — 자리판의 「신청 n」 묶음으로(제목에 초점 — 낭독기가 「신청 2」를 읽는다) */
function gtJumpApps() {
  const h = document.getElementById('gt-apps-h');
  if (h) { h.scrollIntoView({ block: 'start' }); h.focus({ preventScroll: true }); }
}
/* ⋮ 메뉴(GT-07 · S8) — 남의 글: 글 신고(gating_post — 세 명이면 내려간다) · 이 사람 차단 · (앉아 있으면) 자리 물리기 / 내 글: 글 닫기(빨강 · 두 번 · 열린 글만).
   🔴 자리의 사람 신고·차단은 이 메뉴가 아니라 그 칸의 사람 시트(photo) — 둘을 섞으면 글 신고가 사람 신고로 갔다 */
function gtMenuItems(p) {
  const n = Number(p.id);
  if (p.mine) return gtOpen(p) ? [{ label: '글 닫기', attrs: `data-gt="close" data-id="${n}"`, danger: true }] : [];
  return [{ label: '글 신고', attrs: `data-sc="report" data-type="gating_post" data-id="${n}"` },
    { label: '이 사람 차단', attrs: `data-sc="block" data-type="gating_post" data-id="${n}"`, danger: true },
    /* 앉은 자리 물리기 — 신고로 내려간 글(hidden)·기한이 지나 아직 정리 전인 글에서도 서버가 받는다(0013 리뷰 3번 — 맡긴 값이 묶이지 않게) · 전에는 열린 글에서만 보여 앉은 사람이 길이 없었다(R7 검토) */
    gtRel(p) === 'joined' && (p.status === 'open' || p.status === 'hidden') ? { label: '자리 물리기', attrs: `data-gt="seat-leave" data-seat="${Number(p.my_seat)}" data-id="${n}"`, danger: true } : null].filter(Boolean);
}
function gtPostMenu(id) {
  const p = gtKnownPost(id);
  if (!p) return;
  const items = gtMenuItems(p);
  if (items.length) scMenu(items, null, { title: '과팅 글 더 보기' });
}

/* ---------------- 사람 시트(GT-02 칸 · GT-07) ----------------
   닉네임 · 학교 · 학과 · 학번 → (열렸으면) 사진 · 소개 · 관심사 / (안 열렸으면) 「프로필 더 보기 · 토큰 2」(두 번) →
   (주선자가 본 신청) 거절 · 받기 / (내게 온 초대) 거절 · 초대 받기 → 맨 아래 글자 단추 둘 「신고」(photo) · 「차단」(두 번) · 내 칸이면 「내 프로필 고치기 ›」 */
function gtSeatOf(id) { return (gt.seats || []).find((x) => String(x.id) === String(id)) || null; }
function gtSeatSheet(seatId) {
  const p = gt.post, s = gtSeatOf(seatId);
  if (!p || !s) return;
  const peek = scPrice('profile.peek');
  const peekShort = peek ? scShortOf('profile.peek', peek) : null;
  const year = s.class_year != null && s.class_year !== '' ? `${s.class_year}학번` : '';
  const tag = gtCellTag(s);
  const open = gtOpen(p);
  let acts = '';
  if (p.mine && s.status === 'applied' && open) {
    acts = `<button type="button" class="btn btn-outline tm-narrow" data-gt="seat-answer" data-seat="${Number(s.id)}" data-id="${Number(p.id)}" data-ok="0">거절</button>
      <button type="button" class="btn btn-primary" data-gt="seat-answer" data-seat="${Number(s.id)}" data-id="${Number(p.id)}" data-ok="1">받기</button>`;
  } else if (s.mine && s.status === 'invited' && open) {
    acts = `<button type="button" class="btn btn-outline tm-narrow" data-gt="invite-answer" data-seat="${Number(s.id)}" data-id="${Number(p.id)}" data-ok="0">거절</button>
      <button type="button" class="btn btn-primary" data-gt="invite-answer" data-seat="${Number(s.id)}" data-id="${Number(p.id)}" data-ok="1">초대 받기</button>`;
  }
  scSheet(`
    <div class="sc-sheet-head"><h3 class="sheet-title">${esc(s.nickname)}</h3>${tag ? `<span class="sc-tag${s.status === 'invited' ? ' best' : ''}">${esc(tag)}</span>` : ''}</div>
    <p class="sc-post-meta">${esc([s.school, s.dept, year].filter(Boolean).join(' · '))}</p>
    ${s.opened ? `
      ${!s.photo_path ? '' : s.mine ? `<img class="sc-photo" data-sc-photo="${esc(s.photo_path)}" alt="${esc(s.nickname)} 사진" hidden />`
        /* (GT-14 · 재설계 R9b) 남의 사진은 그림판(canvas)에 보는 사람 닉네임 + 오늘 날짜를 옅은 사선 글자로 새겨 그린다(scFillPhotos · 캡처해도 누가 받아 갔는지 남는다) · 왼쪽 아래 「보호 중」 */
        : `<div class="sc-photo-box" hidden><img class="sc-photo" data-sc-photo="${esc(s.photo_path)}" data-sc-mark="1" alt="${esc(s.nickname)} 사진" hidden /><span class="sc-tag gt-guard">보호 중</span></div>`}
      ${s.intro ? `<p class="sc-body">${esc(s.intro)}</p>` : ''}
      ${(s.tags || []).length ? `<span class="sc-roles">${s.tags.map((t) => `<span class="sc-tag">${esc(t)}</span>`).join('')}</span>` : ''}`
    /* 토큰이 나가는 일이다 — 단추로, 두 번 눌러야 나간다(F12) · 모자라면 꺼진 꼴 + 그 밑에 길(W07) */
    : s.mine ? '' : `<button type="button" class="btn btn-outline sc-wide sc-peek" data-gt="peek" data-seat="${Number(s.id)}"${peekShort ? ' aria-disabled="true"' : ''}>프로필 더 보기${s.has_photo ? ' · 사진 있음' : ''}${peek != null ? ` · 토큰 ${peek}` : ''}</button>${scShortHtml(peekShort)}`}
    ${acts ? `<div class="sc-acts gt-seat-acts">${acts}</div>` : ''}
    ${s.mine ? '<button type="button" class="btn-link sc-link-go gt-seat-me" data-gt="profile">내 프로필 고치기<span aria-hidden="true"> ›</span></button>'
      : `<div class="gt-seat-foot"><button type="button" class="btn-link" data-sc="report" data-type="photo" data-id="${s.photo_id}">신고</button><button type="button" class="btn-link" data-sc="block" data-type="photo" data-id="${s.photo_id}">차단</button></div>`}`,
  () => gtSeatSheet(seatId));
  scFillPhotos($('#detail-sheet'));
}

/* ---------------- 받기 · 거절 · 물리기 · 닫기 · 부르기 (GT-09 · S10) ----------------
   받아서 성사되면 여럿에게 미친다 — 확인 시트 하나(scConfirm · 「받고 성사」) · 성사가 아닌 받기와 거절은 두 번 누르기(scArm · 팀 RC-12 와 같다 —
   주선자는 받은 한 자리만 되돌릴 길이 없다) · 초대 받기가 성사를 만들 때도 같은 시트. 서버가 마지막 판단을 그대로 한다(그새 자리가 바뀌면 side_full 등) */
function gtCompletes(p, side, others) {
  if (!p || !side) return null;
  const host = (Number(p.host_joined) || 0) + (side === 'host' ? 1 : 0), guest = (Number(p.guest_joined) || 0) + (side === 'guest' ? 1 : 0);
  if (host < Number(p.size) || guest < Number(p.size)) return null;
  return { others: Array.isArray(others) ? others.filter((x) => x.status === 'applied' || x.status === 'invited').length : 0 };
}
function gtAnswerPress(b, invite) {
  const ok = b.dataset.ok === '1';
  const seatId = Number(b.dataset.seat), pid = Number(b.dataset.id);
  const p = gtKnownPost(pid);
  const seats = p && gt.post && gt.post.id === p.id ? gt.seats : null;
  const seat = seats ? seats.find((x) => Number(x.id) === seatId) : null;
  const side = seat ? seat.side : invite && p ? p.my_side : null;
  const full = ok ? gtCompletes(p, side, seats ? seats.filter((x) => Number(x.id) !== seatId) : null) : null;
  if (full) {
    scConfirm({ target: `${gtKind(p)} · ${p.school || ''}${p.dept ? ' ' + p.dept : ''}`, title: '받으면 성사돼요',
      /* (재설계 R11 · R7 검토가 넘긴 문구) 다른 신청 수는 보이는 것만 센 아래쪽 어림이다(막은 사이를 세면 차단이 드러난다) — 숫자를 말하면 정확한 수로 읽히니 숫자 없이 */
      result: `대화방이 열리고 맡긴 값이 쓰여요${full.others ? ' · 다른 신청은 돌아가요' : ''}`, ok: '받고 성사',
      run: () => gtAnswer(seatId, true, invite, pid) });
    return;
  }
  if (scArm(b, ok ? '한 번 더 누르면 받아요' : '한 번 더 누르면 거절해요')) scRun(b, () => gtAnswer(seatId, ok, invite, pid));
}
function gtSheetUp() { const s = $('#detail-sheet'); return !!(s && s.classList.contains('show')); }
async function gtAnswer(seatId, ok, invite, pid) {
  const res = await scRpc(invite ? 'gating_invite_answer' : 'gating_seat_answer', { p_seat: Number(seatId), p_accept: !!ok });
  if (!res.ok) { if (gtSheetUp()) closeSheet(); scFail(res); await gtAfterChange(pid); return; }
  if (typeof scNewsRebase === 'function') scNewsRebase('gt');   // 내가 한 일 — 새 소식이 아니다
  if (res.json === -1) { if (gtSheetUp()) closeSheet(); toast(invite ? '기한이 지난 초대예요' : '기한이 지난 신청이에요'); await gtAfterChange(pid); return; }   // (R10 · GT-10) 72시간이 지났다 — 서버가 만료로 끝냈다
  const room = ok && typeof res.json === 'number' && res.json > 0 ? res.json : null;
  if (gtSheetUp()) closeSheet();
  if (room) {
    /* 성사됐다 — 방이 이 화면 위로 뜬다(누른 사람은 바로 · S13) · 그 전에 글 화면을 새 값으로(‹ 로 돌아오면 「대화방 열기」) · 방 목록은 새로 받는다 */
    toast('성사됐어요');
    sc.rooms = null;
    scLoadWallet();
    await gtAfterChange(pid, { noFocus: true });
    scOpenRoom(room);
    return;
  }
  toast(ok ? (invite ? '자리에 앉았어요' : '받았어요') : '거절했어요');
  await gtAfterChange(pid);
}
/* 물리기(신청 · 앉은 자리 — 주선자는 글 닫기) — 돌아온 것은 지갑이 실제로 는 만큼만 말한다(scBackNote · R5 검토) */
async function gtLeave(seatId, pid) {
  if (typeof scMenuDone === 'function') scMenuDone();
  const was = scSnap();
  const res = await scRpc('gating_seat_leave', { p_seat: Number(seatId) });
  if (!res.ok) toast(scErrText(res));
  else { toast('자리를 물렸어요' + await scBackNote(was, `gating_post:${Number(pid) || 0}`)); if (typeof scNewsRebase === 'function') scNewsRebase('gt'); }   // ref — 내가 물린 그 글의 돌려받은 줄만 새 소식에서 뺀다(R9 검토 ㉒)
  await gtAfterChange(pid);
}
/* 글 닫기(내 글 · ⋮ 메뉴 · 두 번) — 닫힌 글은 주선자에게도 안 보인다(서버가 자리를 비운다) → 목록으로 돌아가 그 줄을 뺀다 ·
   알림의 단추 「같은 조건으로 다시 열기」(GT-17) — 이 기기에 남은 그 글의 값(종류 · 인원 · 때 · 곳 · 한마디 · 참가 값 · 빈자리 받기)으로 글 열기를 채워 연다(창에서는 이미 사라진다) */
async function gtClose(pid) {
  if (typeof scMenuDone === 'function') scMenuDone();
  const was = scSnap();
  const copy = gtKnownPost(pid);
  const res = await scRpc('gating_post_close', { p_id: Number(pid) });
  if (!res.ok) { toast(scErrText(res)); return; }
  if (copy) gt.closed[Number(pid)] = Object.assign({}, copy, { status: 'closed' });
  toast('글을 닫았어요' + await scBackNote(was, `gating_post:${Number(pid) || 0}`), copy ? { label: '같은 조건으로 다시 열기', run: () => gtComposeFrom(copy) } : undefined);
  if (typeof scNewsRebase === 'function') scNewsRebase('gt');
  gtDropRow(pid);
  gt.mine = null;
  gtLoadMine().then(() => { gtSlotCount(); if (gtMineLive()) gtDrawMine({ quiet: true, scroll: appScroller().scrollTop }); });
  if (gtPageIs(pid)) scNavBack();
}
/* 친구 부르기(GT-01 막대 · 빈 칸 「부르기」 · 재설계 R10 · GT-11) — 시트 첫 판: 주 단추 「링크 보내기」(한 코드 한 자리 · 48시간 · 휴대폰 공유 — 못 쓰면 주소 복사) +
   글자 단추 「닉네임으로 부르기」(→ 닉네임 한 칸 · 빈 칸이면 요청 없이 칸 밑에 까닭 — 보이는 줄 · R5 검토 ②).
   🔴 주소에는 코드만(#gt-join=<코드> — 글 내용·학교를 싣지 않는다) · 링크를 받은 친구가 자기 계정으로 「같은 팀으로 앉기」를 누르는 것이 동의다 */
function gtInviteOpen(id, nick) {
  const n = Number(id);
  if (!nick) {
    scSheet(`
      <h3 class="sheet-title">친구 부르기</h3>
      <p class="auth-err" id="gt-ierr" hidden></p>
      <button type="button" class="btn btn-primary btn-lg" data-gt="link-share" data-id="${n}">링크 보내기</button>
      <button type="button" class="btn-link sc-blocks-link" data-gt="invite-nick" data-id="${n}">닉네임으로 부르기</button>`, () => gtInviteOpen(id));
    return;
  }
  scSheet(`
    <h3 class="sheet-title">친구 부르기</h3>
    <label class="field"><span class="field-label" id="gt-inv-l">친구 닉네임</span>
      <input type="text" id="gt-inv" maxlength="10" autocomplete="off" autocapitalize="none" spellcheck="false" aria-describedby="gt-inv-h" data-keep="gt:inv:${n}" value="${esc(scDraft('gt:inv:' + n))}" />
      <span class="field-hint" id="gt-inv-h">같은 학교·같은 성별이고 과팅 프로필이 있는 친구만 부를 수 있어요. 값은 들지 않아요.</span></label>
    <p class="auth-err" id="gt-ierr" hidden></p>
    <button type="button" class="btn btn-primary btn-lg" data-gt="invite" data-id="${n}">부르기</button>`, () => gtInviteOpen(id, true));
}
/* 링크 보내기 — 서버가 코드를 만든다(그 글에 앉은 사람만 · 하루 20개) · 휴대폰 공유 창(주소만) · 공유가 없거나 막히면 주소 복사 + 알림 「링크를 복사했어요」 · 공유를 그만두면 아무 일도 없다 */
async function gtLinkShare(id) {
  const res = await scRpc('gating_join_code_make', { p_post: Number(id) });
  if (!res.ok || typeof res.json !== 'string' || !res.json) { scErrShow('gt-ierr', scErrText(res)); return; }
  const url = `${location.origin}${location.pathname}#gt-join=${encodeURIComponent(res.json)}`;
  if (navigator.share) {
    try { await navigator.share({ url }); closeSheet(); return; } catch (e) { if (e && e.name === 'AbortError') return; }
  }
  try { await navigator.clipboard.writeText(url); closeSheet(); toast('링크를 복사했어요'); } catch (e) { scErrShow('gt-ierr', '링크를 복사하지 못했어요'); }
}
/* 링크로 연 글(GT-11) — 이 기기에 적어 둔 코드(social.js 가 주소에서 옮겨 적는다)를 문턱(학교 · 성인 · 과팅 프로필)을 지난 뒤 한 번 연다:
   서버에 그 코드의 글·팀을 묻고(앉을 수 없으면 빈 답 — 까닭을 가린다) 그 글 화면을 「같은 팀으로 앉기」 막대로 연다 · 안 되면 「열 수 없는 링크예요」 */
function gtJoinPending() { try { return localStorage.getItem('sc:gtjoin') || ''; } catch (e) { return ''; } }
async function gtJoinOpen() {
  const code = gtJoinPending();
  if (!code || gt.joinBusy || scCodeWaiting('sc:gtjoin')) return;
  gt.joinBusy = true;
  try { localStorage.removeItem('sc:gtjoin'); } catch (e) { /* 막힌 기기 */ }
  const res = await scRpc('gating_join_code_peek', { p_code: code });
  gt.joinBusy = false;
  const d = res.ok && res.json && typeof res.json === 'object' ? res.json : null;
  if (/rate:codes/.test(scErrCode(res))) { scCodeKeep('sc:gtjoin', code); toast(scErrText(res)); return; }
  if (!d || !(Number(d.post) > 0)) { toast('열 수 없는 링크예요 · 친구에게 새 링크를 받아 주세요'); return; }
  gt.join = { code, post: Number(d.post), side: d.side === 'guest' ? 'guest' : 'host' };
  gtOpenPost(gt.join.post);
}
async function gtJoinUse() {
  const j = gt.join;
  if (!j) return;
  const res = await scRpc('gating_join_code_use', { p_code: j.code });
  gt.join = null;
  if (!res.ok) { toast(/cannot_join/.test(scErrCode(res)) ? '열 수 없는 링크예요 · 친구에게 새 링크를 받아 주세요' : scErrText(res)); await gtAfterChange(j.post); return; }
  if (typeof scNewsRebase === 'function') scNewsRebase('gt');
  const room = typeof res.json === 'number' && res.json > 0 ? res.json : null;
  gt.mine = null;
  if (room) { toast('성사됐어요'); sc.rooms = null; await gtAfterChange(j.post, { noFocus: true }); scOpenRoom(room); return; }
  toast('자리에 앉았어요');
  await gtAfterChange(j.post);
}
async function gtInviteSend(id) {
  const nick = scVal('gt-inv');
  if (!nick) { scErrShow('gt-ierr', '닉네임을 적어 주세요', 'gt-inv'); return; }
  const res = await scRpc('gating_invite', { p_post: Number(id), p_nickname: nick });
  if (!res.ok) { scErrShow('gt-ierr', scErrText(res)); return; }
  scDraftClear('gt:inv:' + Number(id));
  closeSheet();
  toast('초대했어요');
  if (typeof scNewsRebase === 'function') scNewsRebase('gt');
  await gtAfterChange(Number(id));
}
/* 프로필 더 보기 — 값을 내고(두 번 눌러서) 그 사람의 시트를 새 값으로 다시 연다 */
async function gtPeek(seatId) {
  const was = scSnap();
  const res = await scRpc('gating_peek', { p_seat: Number(seatId) });
  if (!res.ok) { scFail(res); return; }
  const note = await scSpentNote(was);
  toast('프로필을 열었어요' + note);
  const p = gt.post;
  if (!p) return;
  const d = await gtFetchPost(p.id);
  if (!d.p || !gtPageIs(p.id)) return;
  gt.post = d.p; gt.seats = d.seats;
  gtDrawPost();
  if (gtSheetUp()) gtSeatSheet(seatId);
}
/* 자리·글에 손댄 뒤 한 곳 — 그 글을 다시 받아 ① 과팅 글 화면(떠 있으면 · 보던 자리 그대로) ② 목록의 그 줄 ③ 「내 과팅」(떠 있으면 · 보던 자리 그대로) ④ 「내 과팅 n」 숫자를 고친다.
   초점 — 다시 그리며 누른 단추가 사라졌으면 BODY 로 떨어지지 않게(S14 · R5 검토 ①): 막대의 새 주 단추 → 글이 사라졌으면 「목록으로」 → 「내 과팅」의 그 글 줄 → 화면 머리.
   🔴 늦게 온 답이 다른 화면을 덮지 않게 그리기 전에 그 화면이 아직 그 글인지 본다(gtPageIs · gtMineLive — R5 검토 ③) */
async function gtAfterChange(pid, o) {
  const opts = o || {};
  const y = appScroller().scrollTop;
  gt.mine = null;
  const [d] = await Promise.all([pid ? gtFetchPost(pid) : null, gtLoadMine()]);
  if (d && d.p) {
    if (gtPageIs(pid)) { gt.post = d.p; gt.seats = d.seats; gtDrawPost(); appScrollTo(y); }
    gtPatchRow(d.p);
  } else if (d && !d.err) {
    const copy = gt.closed[pid] || gtKnownPost(pid);
    gtDropRow(pid);
    if (gtPageIs(pid)) {
      gt.post = null; gt.seats = [];
      const body = document.getElementById('cgate-body'), foot = document.getElementById('cgate-foot'), acts = document.getElementById('cgate-acts');
      if (acts) acts.innerHTML = '';
      if (foot) { foot.hidden = true; foot.innerHTML = ''; }
      if (body) body.innerHTML = gtGone(null, copy);
      gtSimilarFill(copy, gt.postSeq);
    }
  }
  if (gtMineLive()) await gtDrawMine({ quiet: true, scroll: y });
  gtSlotCount();
  if (opts.noFocus) return;
  const a = document.activeElement;
  if (a && a !== document.body && a.isConnected && a.getClientRects().length) return;   // 초점이 아직 살아 있는 요소에 있으면 건드리지 않는다
  const seen = (el) => !!el && el.getClientRects().length > 0;
  const go = [document.querySelector('#cgate-foot .sc-actbar > .btn:last-child'), document.querySelector('#cgate-body [data-sc="nav-back"]'),
    pid ? document.querySelector(`#cmine-body [data-gt="open"][data-id="${Number(pid)}"]`) : null, document.querySelector('#cmine-body .gt-prof-row')].find(seen);
  if (go) go.focus({ preventScroll: true });
  else if (typeof currentScreen !== 'undefined' && scPageOn(currentScreen)) scPageFocus(currentScreen);
}

/* ---------------- 신청 시트 (GT-08 · W17 · S11) ----------------
   머리(제목 · 구석 「지금 n」/「이번 주 무료 1번」) → 무엇에(누르지 않는 작은 칸 — 「서울대학교 경제학부 · 여 팀」 / 「학팅 3:3 · 주말 저녁 · 홍대」) →
   값 줄(단추 바로 위 · 「무료 1번(토큰 4개 대신) · 성사되면 쓰여요」) → 「무료 1번 쓰고 신청」/「토큰 4개 맡기고 신청」 → 단추 바로 아래 「안 되면 돌아와요 · 12.20까지」(글이 닫히는 날 — 그때 돌아온다) →
   모자라면 그 밑(W07 — 시트를 닫지 않는다). 글 화면 위에 뜬다 — 닫으면 화면 그대로(「돌아가기」·다시 받기 없음) */
function gtApplyOpen(id, sideKey) {
  const p = gtKnownPost(id);
  const price = p ? p.price : null;
  const short = scShortOf('gating_join', price);
  /* (R10 · GT-10 · GT-08) 돌아오는 때 = 답 기한(지금부터 72시간)과 글이 닫히는 날 중 이른 쪽 */
  const until = p && Date.parse(p.expires_at) > 0 ? Math.min(Date.parse(p.expires_at), Date.now() + GT_SEAT_TTL_MS) : 0;
  const back = p && Number(price) > 0 && !short && until ? `안 되면 돌아와요 · ${gtDue(until)}까지` : '';
  scSheet(`
    <div class="sc-sheet-head"><h3 class="sheet-title">${sideKey === 'host' ? '같은 팀으로 합류' : '상대 팀으로 신청'}</h3>${scNowTag('gating_join')}</div>
    ${p ? `<div class="tm-target"><b>${esc(gtTitle(p))}</b><small>${esc(`${gtKind(p)} · ${gtWhere(p)}`)}</small></div>` : ''}
    <p class="auth-err" id="gt-aerr" hidden></p>
    <p class="sc-cost">${esc(scCostLine('gating_join', price, '성사되면 쓰여요'))}</p>
    <button type="button" class="btn btn-primary btn-lg" data-gt="apply-send" data-id="${Number(id)}" data-side="${sideKey === 'host' ? 'host' : 'guest'}"${short ? ' aria-disabled="true"' : ''}>${esc(scCommitLabel('gating_join', price, '신청'))}</button>
    ${back ? `<p class="gt-back-line">${esc(back)}</p>` : ''}
    ${scShortHtml(short)}`, () => gtApplyOpen(id, sideKey));
}
async function gtApplySend(id, sideKey) {
  const was = scSnap();
  const res = await scRpc('gating_apply', { p_post: Number(id), p_side: sideKey });
  if (!res.ok) {
    const code = scErrCode(res);
    const p = gtKnownPost(id);
    /* 그 사이 잔액이 바뀌었다 — 시트를 닫지 않고 모자람을 그 자리에(W07) */
    if (/no_tokens/.test(code)) { await scLoadWallet(); gtApplyOpen(id, sideKey); if (!scShortOf('gating_join', p ? p.price : null)) scErrShow('gt-aerr', scErrText(res)); return; }
    if (/not_verified|need_adult|need_gating_profile|not_ready/.test(code)) { closeSheet(); scFail(res); return; }
    scErrShow('gt-aerr', scErrText(res, 'gating'));
    return;
  }
  closeSheet();   // 시트만 내린다 — 과팅 글 화면 그대로(아래 막대가 「답 기다리는 중 · 12.20까지」로 바뀐다)
  toast('신청했어요' + await scSpentNote(was, '맡겼어요'));
  if (typeof scNewsRebase === 'function') scNewsRebase('gt');
  await gtAfterChange(Number(id));
}

/* ---------------- 「내 과팅」 (#screen-cmine · GT-04) ----------------
   맨 위 「내 프로필 ›」(쓰기 화면 틀 — 고치기) · 묶음(비면 숨김): ① 답할 것(받은 초대 [거절][받기] · 「내 글 · 신청 2」 ›) ② 기다리는 것(보낸 신청 「답 기다리는 중 · 12.20까지」 + 「물리기」 ·
   열어 둔 내 글 · 앉아서 기다리는 글 · 자동 매칭 「짝 찾는 중」) ③ 성사(「대화방 열기」) ④ 거절됨(글이 아직 열려 있을 때만 · 회색).
   줄을 누르면 그 글 화면(GT-01) · 받기·거절·물리기는 글 화면과 같은 함수 · 두 번 누르기 규칙 그대로 · 비었으면 「아직 없어요」 + 「글 보기」 */
function gtMineOpen(from) { scNav('cmine', { key: 'gating-mine', draw: (o) => gtDrawMine(o), from }); }
function gtMineLive() { return typeof currentScreen !== 'undefined' && currentScreen === 'cmine' && !!sc.page.cmine && sc.page.cmine.key === 'gating-mine'; }
function gtMineGroups(list, reqs) {
  const all = list || [];
  const todo = [...all.filter((p) => p.my_status === 'invited' && gtOpen(p)), ...all.filter((p) => p.mine && gtOpen(p) && Number(p.waiting) > 0)];
  const wait = [...all.filter((p) => p.my_status === 'applied' && gtOpen(p)), ...all.filter((p) => p.mine && gtOpen(p) && !(Number(p.waiting) > 0)),
    ...all.filter((p) => !p.mine && p.my_status === 'joined' && p.status !== 'matched' && gtOpen(p))];
  const matched = all.filter((p) => p.status === 'matched' && (p.mine || p.my_status === 'joined'));
  const declined = all.filter((p) => gtRel(p) === 'declined' && gtOpen(p));
  const expired = all.filter((p) => gtRel(p) === 'expired' && gtOpen(p));   // (R10 · GT-10) 답이 없어 돌아온 신청 — 글이 열려 있을 때만(다시 신청할 수 있다)
  const req = (reqs || []).find((r) => r && r.status === 'waiting') || null;
  return { todo, wait, matched, declined, expired, req, total: todo.length + wait.length + matched.length + declined.length + expired.length + (req ? 1 : 0) };
}
/* 한 줄(S3 ② 할 일 카드) — 위쪽 = 그 글(누르면 글 화면 · 종류 · 제목 · 때·곳) + 오른쪽 위 기한/상태 · 아래 = 행동 */
function gtMineRowHtml(p, kind) {
  const n = Number(p.id);
  let right = '', line = '', acts = '';
  if (kind === 'invite') {
    acts = `<button type="button" class="btn btn-outline tm-narrow" data-gt="invite-answer" data-seat="${Number(p.my_seat)}" data-id="${n}" data-ok="0">거절</button>
      <button type="button" class="btn btn-primary" data-gt="invite-answer" data-seat="${Number(p.my_seat)}" data-id="${n}" data-ok="1">받기</button>`;
    right = '<span class="sc-tag best">초대받음</span>';
  } else if (kind === 'apps') line = `내 글 · 신청 ${Number(p.waiting) || 0}`;
  else if (kind === 'applied') {
    const due = Date.parse(p.my_expires_at) > 0 ? gtDue(p.my_expires_at) : Date.parse(p.expires_at) > 0 ? gtDate(p.expires_at) : '';
    right = due ? `<span class="tm-due">${esc(due)}까지</span>` : '';
    line = '답 기다리는 중';
    acts = `<button type="button" class="btn-link tm-cancel" data-gt="seat-leave" data-seat="${Number(p.my_seat)}" data-id="${n}">물리기</button>`;
  } else if (kind === 'mine') line = `내 글 · ${gtSeatText(p)}`;
  else if (kind === 'joined') line = `참가 중 · ${gtSeatText(p)}`;
  else if (kind === 'matched') {
    right = '<span class="sc-tag ok">성사</span>';
    if (p.room_id) acts = `<button type="button" class="btn-link sc-link-go" data-sc="room" data-room="${Number(p.room_id)}">대화방 열기<span aria-hidden="true"> ›</span></button>`;
  } else if (kind === 'declined') { right = '<span class="tm-word">거절됐어요</span>'; }
  else if (kind === 'expired') { right = '<span class="tm-word">답이 없어 돌아왔어요</span>'; }
  return `<div class="tm-offer${kind === 'declined' || kind === 'expired' ? ' done' : ''}" role="listitem">
    <button type="button" class="tm-offer-main" data-gt="open" data-id="${n}"${kind === 'apps' ? ' data-jump="apps"' : ''}>
      <span class="tm-offer-top"><span class="tm-offer-who"><span class="sc-tag">${esc(gtKind(p))}</span></span>${right}</span>
      <span class="sc-post-title">${esc(gtTitle(p))}</span>
      <span class="sc-post-meta">${esc(line ? `${line} · ${gtWhere(p)}` : gtWhere(p))}</span>
    </button>
    ${acts ? `<div class="sc-item-acts">${acts}</div>` : ''}</div>`;
}
function gtProfRowHtml() {
  const g = gt.me || {};
  const sub = [g.gender || '', g.class_year != null && g.class_year !== '' ? `${g.class_year}학번` : ''].filter(Boolean).join(' · ');
  return `<button type="button" class="gt-prof-row" data-gt="profile"><span class="gt-match-name">내 프로필</span> <span class="gt-match-sub">${esc(sub)}</span> <span class="sc-go" aria-hidden="true">›</span></button>`;
}
async function gtDrawMine(o) {
  const opts = o || {};
  scPageHead('cmine', '내 과팅', '');
  const body = document.getElementById('cmine-body');
  if (!body) return;
  if (!opts.quiet) body.innerHTML = scSkel(3);
  const [list] = await Promise.all([gtLoadMine(), Array.isArray(gt.requests) && scFresh(gt.reqAt) ? null : gtLoadRequests(), gt.meLoaded ? null : gtLoadMe()]);
  if (!gtMineLive()) return;   // 그새 나갔다 — 늦게 온 답은 그리지 않는다
  if (gt.err.mine) { body.innerHTML = gtProfRowHtml() + scLoadFail(gt.err.mine); gtSlotCount(); return; }
  const g = gtMineGroups(list, gt.requests);
  const group = (title, rows) => (rows.length ? `<h3 class="sc-h">${title}</h3><div role="list">${rows.join('')}</div>` : '');
  const reqRow = g.req ? `<div class="tm-offer" role="listitem"><button type="button" class="tm-offer-main" data-gt="match">
      <span class="tm-offer-top"><span class="tm-offer-who"><span class="sc-tag">자동 매칭</span></span></span>
      <span class="sc-post-title">${esc(gtReqSummary(g.req))}</span><span class="sc-post-meta">짝 찾는 중 · ${esc(gtNextDropLabel(null, true))}</span></button></div>` : '';
  body.innerHTML = `${gtProfRowHtml()}
    ${g.total ? `${group('답할 것', [...g.todo.map((p) => gtMineRowHtml(p, p.my_status === 'invited' ? 'invite' : 'apps'))])}
      ${group('기다리는 것', [...g.wait.map((p) => gtMineRowHtml(p, p.my_status === 'applied' ? 'applied' : p.mine ? 'mine' : 'joined')), reqRow].filter(Boolean))}
      ${group('성사', g.matched.map((p) => gtMineRowHtml(p, 'matched')))}
      ${group('거절됨', g.declined.map((p) => gtMineRowHtml(p, 'declined')))}
      ${group('끝난 신청', g.expired.map((p) => gtMineRowHtml(p, 'expired')))}`
      : scEmpty('아직 없어요', { label: '글 보기', attrs: 'data-gt="go-posts"' })}`;
  if (opts.scroll != null) appScrollTo(opts.scroll);
  gtSlotCount();   // 뒤에 깔린 과팅 탭의 숫자도
  if (typeof scNewsSeen === 'function') scNewsSeen('gt');   // 「내 과팅」을 열었다 — 새 결과(자리 · 성사)는 본 것(S12)
}

/* ---------------- 과팅 프로필 ---------------- */
/* 폼 — 과팅 탭 문턱 셋째 줄 밑(처음 만들 때 · 「저장하고 시작」) · 「내 과팅」의 「내 프로필 ›」 쓰기 화면(page — 머리줄 「저장」이 보낸다) */
/* 과팅 프로필 폼 — 탭(문턱 카드 바로 밑) · 쓰기 화면(page) 둘 다 제목 없이: 탭에서는 바로 위 문턱 줄 「과팅 프로필」이, 쓰기 화면에서는 화면 제목이 이름을 말한다(같은 글자를 두 번 두지 않는다 · R7 사진 42).
   (재설계 R9b · GT-19) 폼 맨 위 설명 문장 대신 **남에게 보이는 모습 미리 보기** 두 칸 — 왼쪽 「모두에게」 = 자리판 칸 꼴(닉네임 · 학교 학과 · 학번 · 성별 · 확인된 사진이면 「사진 있음」) ·
   오른쪽 「값을 낸 사람 · 성사된 사람」 = 사진(있으면 · 내 사진이라 표식 없이) + 소개 첫 줄 + 관심사 · 사진 위 꼬리표 「확인 중」·「거절됨」 · 칸을 고치는 대로 미리 보기도(gtPreviewSync).
   🔴 「모두에게」는 **서버가 모두에게 주는 것보다 덜 보이면 안 된다**(R9 검토 — 덜 보이면 학생이 '안 보인다'고 믿는 사생활 약속 거짓이 된다): 성별은 내가 연 글의 제목(「… · 남 팀」 —
      gating_posts_v.gender)으로 · 사진 유무는 자리 시트의 「프로필 더 보기 · 사진 있음」(gating_seats_v.has_photo = 확인된 사진)으로 과팅을 보는 모두에게 보인다(0013) */
const GT_PHOTO_TAG = { pending: '확인 중', rejected: '거절됨' };
function gtPvTagsHtml(tags) { return (tags || []).map((t) => `<span class="sc-tag">${esc(t)}</span>`).join(''); }
/* 「모두에게」 셋째 줄 — 「22학번 · 남」(학번 · 성별 중 아는 것만 · 처음 만들 때는 고른 성별 칩) */
function gtPvYearText(yearText, gender) { return [/^\d{2}$/.test(String(yearText || '')) ? `${yearText}학번` : '', gender || ''].filter(Boolean).join(' · '); }
function gtPreviewHtml() {
  const g = gt.me || {}, m = (typeof sc !== 'undefined' && sc.me) || {};
  const year = gtPvYearText(g.class_year != null ? g.class_year : '', g.gender);
  const org = [m.school, m.dept].filter(Boolean).join(' ');
  const tag = GT_PHOTO_TAG[g.photo_status] || '';
  return `<div class="gt-preview" id="gt-preview">
      <section class="gt-pv" aria-labelledby="gt-pv-all-h"><h4 class="gt-pv-h" id="gt-pv-all-h">모두에게</h4>
        <div class="gt-cell gt-pv-cell" id="gt-pv-all"><b class="gt-cell-name">${esc(m.nickname || '')}</b>${org ? `<small class="gt-cell-org">${esc(org)}</small>` : ''}<small class="gt-cell-year" id="gt-pv-year"${year ? '' : ' hidden'}>${esc(year)}</small>${g.photo_path && g.photo_status === 'approved' ? '<small class="gt-cell-year" id="gt-pv-has">사진 있음</small>' : ''}</div></section>
      <section class="gt-pv" aria-labelledby="gt-pv-paid-h"><h4 class="gt-pv-h" id="gt-pv-paid-h">값을 낸 사람 · 성사된 사람</h4>
        <div class="gt-pv-more" id="gt-pv-paid">
          ${g.photo_path ? `<div class="gt-pv-photo">${tag ? `<span class="sc-tag gt-pv-ptag">${esc(tag)}</span>` : ''}<img class="sc-photo" data-sc-photo="${esc(g.photo_path)}" alt="내 사진" hidden /></div>` : ''}
          <p class="gt-pv-intro" id="gt-pv-intro"${g.intro ? '' : ' hidden'}>${esc(String(g.intro || '').split('\n')[0])}</p>
          <span class="sc-roles gt-pv-tags" id="gt-pv-tags"${(g.tags || []).length ? '' : ' hidden'}>${gtPvTagsHtml(g.tags)}</span>
          <p class="sc-none" id="gt-pv-none"${g.photo_path || g.intro || (g.tags || []).length ? ' hidden' : ''}>소개 없음</p>
        </div></section>
    </div>`;
}
/* 칸을 고치는 대로 미리 보기를 — 학번 · 성별(처음 만들 때의 칩) · 소개 첫 줄 · 관심사(쉼표로 다섯 개까지 — 보낼 때와 같은 셈) · 사진은 올린 뒤에 바뀐다 */
function gtPreviewSync() {
  const box = document.getElementById('gt-preview');
  if (!box) return;
  const yearText = scVal('gt-year'), intro = scVal('gt-intro').split('\n')[0].trim();
  const tags = scVal('gt-tags').split(/[,，]/).map((t) => t.trim()).filter(Boolean).slice(0, 5);
  const gender = (gt.me && gt.me.gender) || scPicked('gt-gender') || '';
  const y = document.getElementById('gt-pv-year'), i = document.getElementById('gt-pv-intro'), t = document.getElementById('gt-pv-tags'), none = document.getElementById('gt-pv-none');
  if (y) { y.textContent = gtPvYearText(yearText, gender); y.hidden = !y.textContent; }
  if (i) { i.textContent = intro; i.hidden = !intro; }
  if (t) { t.innerHTML = gtPvTagsHtml(tags); t.hidden = !tags.length; }
  if (none) none.hidden = !!(box.querySelector('.gt-pv-photo') || intro || tags.length);
}
function gtProfileHtml(o) {
  const page = !!(o && o.page);
  const g = gt.me || {};
  return `
    <div class="sc-form${page ? ' gt-prof-page' : ''}" id="gt-prof">
      ${gtPreviewHtml()}
      <div class="field"><span class="field-label">성별</span>
        ${g.gender ? `<p class="sc-body">${esc(g.gender)}</p>` : scChips('gt-gender', [['남', '남'], ['여', '여']], '', '성별')}</div>
      <label class="field"><span class="field-label">학번 (두 자리)</span>
        <input type="text" id="gt-year" inputmode="numeric" maxlength="2" autocomplete="off" value="${g.class_year != null ? esc(g.class_year) : ''}" placeholder="예: 24" /></label>
      <label class="field"><span class="field-label">소개</span>
        <textarea id="gt-intro" rows="3" maxlength="200" autocomplete="off">${esc(g.intro || '')}</textarea>
        <span class="field-hint">연락처·인스타 주소는 적을 수 없어요.</span></label>
      <label class="field"><span class="field-label">관심사 (쉼표로 나눠 다섯 개까지)</span>
        <input type="text" id="gt-tags" maxlength="60" autocomplete="off" value="${esc((g.tags || []).join(', '))}" placeholder="예: 영화, 러닝, 맛집" /></label>
      <div class="field"><span class="field-label" id="gt-avoid-l">피하기</span>${scChips('gt-avoid', GT_AVOID, g.avoid || 'none', '피하기')}
        <span class="field-hint">고르면 그 사람들과는 서로 과팅 글·자리가 안 보여요.</span>
        ${g.avoid && g.avoid !== 'none' && Date.parse(g.avoid_since) > 0 ? `<span class="field-hint" id="gt-avoid-since">${esc(gtDate(g.avoid_since))}부터</span>` : ''}</div>
      ${scFileField('gt-photo', '사진 (선택)', '본인 얼굴 사진만 올려 주세요. 운영자 확인 뒤에 보여요.', g.photo_path ? '<label class="sc-check"><input type="checkbox" id="gt-photo-del" /> 사진 내리기</label>' : '')}
      ${page ? '' : `<p class="auth-err" id="gt-perr" hidden></p>
      <button class="btn btn-primary btn-lg" data-gt="profile-save">${gt.me ? '저장' : '저장하고 시작'}</button>`}
    </div>`;
}
/* (재설계 R10 · GT-13 · D22) 같은 학교·같은 학과 피하기 — 켜면 그 사람들의 글이 내게 안 보이고 · 내 글·내가 앉은 자리가 그 사람들에게 안 보이고 · 상대 팀으로 신청도 못 하고 ·
   자동 매칭도 짝짓지 않는다(서버가 창 안 조건 · 신청 · 매칭 확정에서 지킨다 — 화면은 고르기만). 남에게 보이는 칸이 아니다(미리 보기 그대로) */
const GT_AVOID = [['none', '없음'], ['dept', '같은 학과'], ['school', '같은 학교']];
/* 보내기 전에 걸리는 것 — 성별(처음만) · 학번 꼴. 있으면 그 글자(눈에 보이는 줄로 — 두 번 누르기 전에 막는다) */
/* 걸린 칸 — 학번 칸 id(scErrShow 셋째 인자 · WIG Fo8). 성별은 칩 묶음이라 칸 id 가 없다(처음 만드는 폼만 첫 칩으로 — gtClick 'profile-save') */
function gtProblemField(bad) { return /학번/.test(String(bad || '')) ? 'gt-year' : null; }
function gtProfileProblem() {
  const g = gt.me || {};
  if (!g.gender && !scPicked('gt-gender')) return '성별을 골라 주세요';
  const yearText = scVal('gt-year');
  const year = yearText ? Number(yearText) : null;
  if (yearText && !(year >= 10 && year <= 40)) return '학번은 두 자리 숫자로 적어 주세요';
  return '';
}
/* 저장 한 곳 — 사진을 올리고(기기에서 다시 그려 위치 정보를 뗀다) 서버 함수 하나로. 성별은 처음 한 번만 보낸다 */
async function gtProfileWrite() {
  const g = gt.me || {};
  const bad = gtProfileProblem();
  if (bad) return { ok: false, err: bad, field: gtProblemField(bad) };
  const gender = g.gender || scPicked('gt-gender');
  const yearText = scVal('gt-year');
  const year = yearText ? Number(yearText) : null;
  const tags = scVal('gt-tags').split(/[,，]/).map((t) => t.trim()).filter(Boolean).slice(0, 5);
  let path = g.photo_path || null;
  const del = document.getElementById('gt-photo-del');
  if (del && del.checked) path = null;
  const files = (document.getElementById('gt-photo') || {}).files;
  if (files && files[0]) {
    const up = await scUpload('gating', files[0]);
    if (!up.ok) return { ok: false, err: up.error };
    path = up.path;
  }
  const avoid = scPicked('gt-avoid') || g.avoid || 'none';
  const res = await scRpc('gating_profile_save', { p_gender: g.gender ? null : gender, p_class_year: year, p_intro: scVal('gt-intro'), p_tags: tags, p_photo_path: path, p_avoid: avoid });
  if (!res.ok) { if (path && path !== g.photo_path) scDeleteFile(path); return { ok: false, err: scErrText(res) }; }
  if (g.photo_path && g.photo_path !== path) scDeleteFile(g.photo_path);   // 바꾸거나 내린 옛 사진은 남기지 않는다(프로필에서 떨어진 뒤라 지워진다)
  await gtLoadMe();
  if (sc.me) sc.me.gating = true;
  return { ok: true };
}
/* 과팅 탭 문턱의 「저장하고 시작」 — 다 되면 글 목록으로 */
async function gtProfileSave() {
  const r = await gtProfileWrite();
  if (!r.ok) { scErrShow('gt-perr', r.err); return; }
  toast('저장했어요');
  gtRender();
  /* 판을 갈아 끼워 누른 단추가 사라졌다 — 초점이 문서 맨 앞(BODY)으로 떨어지지 않게 고른 탭(과팅)으로(R5 검토 ① 의 약속을 이 길에도 · R7 검토) */
  const tab = document.querySelector('.sc-tabs .sc-tab[aria-selected="true"]');
  if (tab) tab.focus({ preventScroll: true });
}
/* 「내 프로필 ›」 — 쓰기 화면 한 틀(S4 · GT-04 · GT-19 의 자리) · 머리줄 「저장」 · 저장하면 온 곳(「내 과팅」 · 글 화면의 내 칸)으로 돌아가 새 값으로 */
async function gtProfileOpen(from) {
  if (!gt.meLoaded) await gtLoadMe();
  if (!gt.me) { toast(gt.err.me && gtHasProfile() !== false ? scErrText(gt.err.me) : '과팅 프로필을 먼저 만들어 주세요'); return; }   // 못 받은 것을 '없다'고 하지 않는다
  scWriteOpen({
    key: 'gt:prof', title: '과팅 프로필', go: '저장', busy: '저장하는 중…',
    body: () => gtProfileHtml({ page: true }),
    send: async () => { const r = await gtProfileWrite(); return r.ok ? { ok: true } : { ok: false, err: r.err, field: r.field }; },   // (R11 검토 · WIG Fo8) 학번이 틀리면 그 칸으로 초점
    done: () => {
      toast('저장했어요');
      const y = appScroller().scrollTop;
      if (gtMineLive()) gtDrawMine({ quiet: true, scroll: y });
      else if (typeof currentScreen !== 'undefined' && currentScreen === 'cgate' && sc.page.cgate && sc.page.cgate.draw) sc.page.cgate.draw({ quiet: true, scroll: y });
    },
  }, from);
  scFillPhotos(document.getElementById('cwrite-body'));
}

/* ---------------- 자동 매칭 — 목록 맨 위 한 줄 → 시트(S2 · S4 · GT-16) ----------------
   (재설계 R9b · GT-16) 기다리는 동안·끝난 뒤를 글자로 — 위 설명 두 줄은 지우고 「다음 공개: 화요일 밤 9시」 한 줄만 ·
   기다리는 카드 = 조건 칩 셋(「3명」 · 「학교 무관」 · 「협의」) / 「화요일 밤 9시에 맺어요 · 12.14까지」(신청 기한) / 「취소」(두 번) ·
   가장 최근 신청이 기한을 넘겨 짝 없이 끝났고 그 뒤 새 신청이 없으면 폼 위 회색 한 줄 「지난 신청은 짝 없이 끝났어요」(새로 신청하면 사라진다) ·
   맺어진 카드 = 「3:3 · 맺어졌어요」 / 「12.10 신청 · 학교 무관 · 협의」 + 「대화방 열기」.
   (재설계 R10) 맺어진 카드 머리 = 「3:3 · 12.10 맺어짐」(창 gating_requests_v.matched_at — 옛 서버면 「맺어졌어요」) */
function gtReqChips(q) {
  return [`${Number(q.headcount)}명`, q.want_school === 'same' ? '같은 학교만' : '학교 무관', gtWhenLabel(q.when_pref)].map((t) => `<span class="sc-tag">${esc(t)}</span>`).join('');
}
function gtMatchHtml(reqs) {
  if (gt.err.requests) return `<h3 class="sheet-title">자동 매칭</h3>${scLoadFail(gt.err.requests, true)}`;
  const list = reqs || [];
  const waiting = list.find((r) => r.status === 'waiting');
  const matched = list.filter((r) => r.status === 'matched' && r.room_id);
  const lapsed = !waiting && !!list[0] && list[0].status === 'expired';   // 가장 최근 신청(번호 내림차순 첫 줄)이 짝 없이 끝났다
  /* 7일 안에 다시 신청하면 값이 든다(서버 match.extra) — 그때 단추가 그 값을 말하고 두 번 눌러야 나간다(W08 ③ · S10) · 모자라면 그 자리(W07).
     🔴 7일 안의 신청이 있을 때만 값이 든다고 말한다(전에는 신청이 하나라도 있으면 말해 지난 신청만 있는 학생에게 틀린 값을 보였다) */
  const extraP = scPrice('match.extra');
  const extra = extraP && list.some((r) => r && r.created_at && Date.now() - new Date(r.created_at).getTime() < 7 * 86400000) ? extraP : 0;
  const extraShort = extra ? scShortOf('match.extra', extra) : null;
  /* 머리 구석 「지금 n」은 값이 드는 폼이 보일 때만(돈 시트 차례) — 기다리는 신청이 있으면 폼이 없고 취소는 값이 없다 */
  return `<div class="sc-sheet-head"><h3 class="sheet-title">자동 매칭</h3>${extra && !waiting ? scNowTag('match.extra') : ''}</div>
    <p class="sc-next-drop gt-next-drop">다음 공개: ${esc(gtNextDropLabel())}</p>
    ${matched.map((r) => `<div class="sc-card gt-req"><p class="sc-card-title">${esc(`${Number(r.headcount)}:${Number(r.headcount)} · ${Date.parse(r.matched_at) > 0 ? `${gtDate(r.matched_at)} 맺어짐` : '맺어졌어요'}`)}</p>
      <p class="sc-lead">${esc([Date.parse(r.created_at) > 0 ? `${gtDate(r.created_at)} 신청` : '', r.want_school === 'same' ? '같은 학교만' : '학교 무관', gtWhenLabel(r.when_pref)].filter(Boolean).join(' · '))}</p>
      <button type="button" class="btn btn-primary sc-wide" data-sc="room" data-room="${Number(r.room_id)}">대화방 열기</button></div>`).join('')}
    ${waiting ? `<div class="sc-card gt-req"><p class="sc-card-title">짝을 찾는 중이에요</p>
        <p class="gt-req-chips">${gtReqChips(waiting)}</p>
        <p class="gt-req-when">${esc(`${gtNextDropLabel()}에 맺어요${Date.parse(waiting.expires_at) > 0 ? ` · ${gtDate(waiting.expires_at)}까지` : ''}`)}</p>
        <button type="button" class="btn btn-outline sc-wide" data-gt="req-cancel" data-id="${Number(waiting.id)}">취소</button></div>` : `
      ${lapsed ? '<p class="gt-lapsed">지난 신청은 짝 없이 끝났어요</p>' : ''}
      <div class="field"><span class="field-label">우리 팀 인원</span>${scChips('gt-rhc', GT_SIZES.map((n) => [n, `${n}명`]), 3, '우리 팀 인원')}</div>
      <div class="field"><span class="field-label">상대 학교</span>${scChips('gt-rws', [['any', '학교 무관'], ['same', '같은 학교만']], 'any', '상대 학교')}</div>
      <div class="field"><span class="field-label">언제가 좋나요</span>${scChips('gt-rwhen', GT_WHEN, 'any', '언제가 좋나요')}</div>
      <p class="auth-err" id="gt-rerr" hidden></p>
      ${extra ? `<p class="sc-cost">${esc(scCostLine('match.extra', extra, '7일 안에 다시 신청하는 값이에요'))}</p>` : ''}
      <button type="button" class="btn btn-primary btn-lg" data-gt="req-send" data-price="${Number(extra) || 0}"${extraShort ? ' aria-disabled="true"' : ''}>${esc(scCommitLabel('match.extra', extra, '신청', '짝 찾기 신청'))}</button>
      ${scShortHtml(extraShort)}`}`;
}
async function gtMatchSheet() {
  const seq = scSheet(`<h3 class="sheet-title">자동 매칭</h3>${scSkel(2)}`, () => gtMatchSheet());
  const reqs = Array.isArray(gt.requests) && scFresh(gt.reqAt) ? gt.requests : await gtLoadRequests();
  if (scSheetFill(seq, gtMatchHtml(reqs))) return seq;
  return 0;
}
/* 신청·취소 뒤 — 새로 받아 그 시트(떠 있으면 · 보던 자리)와 목록 맨 위 줄 · 「내 과팅」을 고친다 */
async function gtMatchAfter() {
  const seq = sc.seq;
  const reqs = await gtLoadRequests();
  if (scSheetLive(seq) && document.querySelector('#detail-sheet [data-gt="req-send"], #detail-sheet [data-gt="req-cancel"]')) scSheetFill(seq, gtMatchHtml(reqs));
  gtMatchRowFill();
  if (gtMineLive()) gtDrawMine({ quiet: true, scroll: appScroller().scrollTop });
}

/* ---------------- 과팅·학팅 글 열기 — 쓰기 화면 한 틀(S7) ----------------
   여는 값이 나가므로 머리줄 단추는 「열기」 → 값 확인 시트(「무료 1번 쓰고 열기」/「토큰 5개 맡기고 열기」 · 값 줄 「성사되면 쓰이고, 그 전에 닫으면 돌아와요」 · W08 ④ · S11 · GT-08) */
function gtCompose(from) {
  scWriteOpen({
    key: 'gt:new', title: '과팅·학팅 글 열기', go: '열기', busy: '여는 중…', keep: 'gt:new:',
    body: () => `
      <p class="sc-lead">학교·학과·성별은 내 프로필에서 적혀요.</p>
      <div class="field"><span class="field-label">어떤 만남</span>${scChips('gt-mode', [['gwating', '과팅 (학과끼리)'], ['hakting', '학팅 (학교끼리)']], 'gwating', '어떤 만남', 'gt:new:mode')}</div>
      <div class="field"><span class="field-label">몇 대 몇</span>${scChips('gt-size', GT_SIZES.map((n) => [n, `${n}:${n}`]), 3, '몇 대 몇', 'gt:new:size')}</div>
      <div class="field"><span class="field-label">언제가 좋나요</span>${scChips('gt-when', GT_WHEN, 'any', '언제가 좋나요', 'gt:new:when')}</div>
      ${scWriteField({ id: 'gt-area', label: '어디서 (선택 · 20자)', ph: '예: 홍대 · 신촌', max: 20, contact: 'strict', keep: 'gt:new:area' })}
      ${scWriteField({ id: 'gt-body-in', label: '한마디', max: 300, rows: 4, req: true, count: true, contact: 'strict', keep: 'gt:new:body' })}
      <div class="field"><span class="field-label">참가 값</span>${scPriceChips('gt-price', 'gating_join', null, '참가 값', 'gt:new:price')}
        <span class="field-hint">신청자가 맡기는 토큰이에요. 성사되면 쓰이고(나에게 안 와요), 그 전에 닫히면 돌아가요.</span></div>
      <label class="sc-check"><input type="checkbox" id="gt-mates" data-keep="gt:new:mates"${scDraft('gt:new:mates') === '1' ? ' checked' : ''} /> 우리 팀 빈자리도 신청받기 (같은 학교 · 같은 성별)</label>`,
    /* 글을 여는 값(서버가 정한다 — ticket_kinds 'gating_open') — 값이 0 이면 확인 없이 연다 */
    cost: () => ({ kind: 'gating_open', price: scDefaultPrice('gating_open'), verb: '열기', zero: '글 열기', title: '과팅·학팅 글 열기' }),
    send: async () => {
      const mates = document.getElementById('gt-mates');
      const res = await scRpc('gating_post_create', { p_mode: scPicked('gt-mode') || 'gwating', p_size: Number(scPicked('gt-size') || 3),
        p_open_mates: !!(mates && mates.checked), p_when: scPicked('gt-when') || 'any', p_area: scVal('gt-area'), p_body: scVal('gt-body-in'), p_price: Number(scPicked('gt-price') || 0) });
      return res.ok ? { ok: true, id: res.json } : { ok: false, res };
    },
    /* 열었다 — 과팅 목록으로 돌아와 그 글 화면을 연다(같은 팀 친구를 바로 부를 수 있게 · ‹ = 목록) */
    done: (r) => {
      toast('글을 열었어요');
      scLoadWallet();
      gt.posts = null; gt.mine = null;
      if (typeof scNewsRebase === 'function') scNewsRebase('gt');
      if (sc.tab === 'gating' && typeof currentScreen !== 'undefined' && currentScreen === 'community') gtRender();
      if (r.id) gtOpenPost(r.id);
    },
  }, from);
}

/* 같은 조건으로 다시 열기(GT-17 · 재설계 R9b) — 그 글의 값을 쓰던 글처럼 채워(scDraft 열쇠 gt:new:*) 글 열기를 연다 · 학교·학과·성별은 늘 내 프로필(서버가 적는다) */
function gtComposeFrom(p) {
  if (!p) return;
  if (!sc.drafts) sc.drafts = {};
  Object.assign(sc.drafts, { 'gt:new:mode': p.mode === 'hakting' ? 'hakting' : 'gwating', 'gt:new:size': String(Number(p.size) || 3), 'gt:new:when': String(p.when_pref || 'any'),
    'gt:new:area': String(p.area || ''), 'gt:new:body': String(p.body || ''), 'gt:new:price': String(Number(p.price) || 0), 'gt:new:mates': p.open_mates ? '1' : '' });
  gtCompose(null);
}

/* ---------------- 새 소식 — 본 것(S12 · GT-05) ---------------- */
/* 그 글을 봤다(글 화면) — 그 글의 지금 상태를 본 것으로(내 글 · 내 자리가 있는 글만 장부에 적는다 — 남의 글까지 적으면 장부만 자란다) */
function gtNewsSeenPost(p) {
  if (!p || typeof scSeenLoad !== 'function' || typeof scGtSig !== 'function') return;
  if (!(p.mine || p.my_status != null)) return;
  const seen = scSeenLoad();
  if (seen.gt[p.id] === scGtSig(p)) return;
  seen.gt[p.id] = scGtSig(p);
  if (typeof scSeenSave === 'function') scSeenSave();
  if (typeof scDrawDots === 'function') scDrawDots();
}
/* 그 성사 방을 열었다 — 그 글의 「과팅이 성사됐어요」는 본 것(GT-05 「그 성사 방을 연 뒤 다시 그려도 셈에서 빠짐」) */
function gtNewsSeenRoom(ref) {
  if (typeof scSeenLoad !== 'function') return;
  const p = (gt.mine || []).find((x) => x && Number(x.id) === Number(ref));
  if (p) { gtNewsSeenPost(p); return; }
  const seen = scSeenLoad();
  if (seen.gt[ref] == null || seen.gt[ref] === 'matched/joined') return;
  seen.gt[ref] = 'matched/joined';   // 방이 있다 = 성사된 글에 앉아 있다(주선자도 joined) — scGtSig 와 같은 꼴
  if (typeof scSeenSave === 'function') scSeenSave();
  if (typeof scDrawDots === 'function') scDrawDots();
}

if (typeof document !== 'undefined' && typeof window !== 'undefined' && !window.__gtBound) {
  window.__gtBound = true;
  /* 과팅 프로필 폼 — 칸을 고치는 대로 미리 보기(GT-19) · 처음 만들 때 성별 칩을 고르면 「모두에게」의 성별도(칩은 공용 'pick' 이 먼저 켠다 — 그 뒤에 읽는다) */
  document.addEventListener('input', (e) => { if (e.target && e.target.closest && e.target.closest('#gt-prof')) gtPreviewSync(); });
  document.addEventListener('click', (e) => { if (e.target && e.target.closest && e.target.closest('#gt-prof #gt-gender')) setTimeout(gtPreviewSync, 0); });
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-gt]');
    if (!b) return;
    sc.press = b;   // 누른 단추 — 이 누름이 여는 시트는 닫으면 초점을 이 단추로(social.js scSheet · S14)
    try { gtClick(b); } finally { sc.press = null; }
  });
}
function gtClick(b) {
  const k = b.dataset.gt;
  /* 꺼진 단추(모자람 — 신청 · 프로필 보기 · 짝 찾기 다시 신청)는 요청 없이 그 자리의 「토큰 받는 법」으로(W07 — 그 밑 「n개 모자라요」 줄이 까닭을 보인다) */
  if (b.getAttribute('aria-disabled') === 'true' && (k === 'apply-send' || k === 'peek' || k === 'req-send')) { scShortFocus(b); return; }
  if (k === 'mine') gtMineOpen(b);   // 칩 줄 오른쪽 「내 과팅 n ›」 — 누른 단추를 넘긴다(‹ 로 돌아오면 초점이 그리로)
  else if (k === 'profile-save') {
    /* 🔴 성별은 정하면 못 바꾼다 — 처음 저장은 두 번 누른다(첫 누름에 단추가 「성별 남으로 정해요 · 한 번 더」 · S10 · GT-06) · 걸리는 칸이 있으면 누르기 전에 보이는 줄로 */
    const bad = gtProfileProblem();
    if (bad) {   // (재설계 R11 · WIG Fo8) 걸린 칸으로 초점 — 학번 칸 · 성별은 첫 칩
      scErrShow('gt-perr', bad, gtProblemField(bad));
      const chip = /성별/.test(bad) ? document.querySelector('#gt-gender .chip') : null;
      if (chip) chip.focus();
      return;
    }
    scErrShow('gt-perr', '');
    const g = gt.me || {};
    const gender = g.gender ? '' : scPicked('gt-gender');
    if (gender && !scArm(b, `성별 ${gender === '남' ? '남으로' : '여로'} 정해요 · 한 번 더`)) return;
    scRun(b, gtProfileSave, '저장하는 중…');
  }
  else if (k === 'profile') scRun(b, () => gtProfileOpen(b));
  else if (k === 'compose') gtCompose(b);
  else if (k === 'open') { if (b.dataset.jump === 'apps') gt.jump = 'apps'; gtOpenPost(b.dataset.id, b); }
  else if (k === 'more') scRun(b, () => gtMore(b), '불러오는 중…');
  else if (k === 'match') gtMatchSheet();
  else if (k === 'filter') gtFilterSet(b.dataset.g || '', b.dataset.v || '');   // (GT-15) 걸러 보기 칩 · 빈 꼴의 「전체 보기」
  /* (GT-17) 닫힌 글의 「글 더 보기」 — 과팅 목록을 같은 종류·인원으로 걸러서 · 성사된 내 글의 「같은 조건으로 다시 열기」 */
  else if (k === 'similar-more') { gt.filter = { mode: b.dataset.mode === 'hakting' ? 'hakting' : 'gwating', size: Number(b.dataset.size) >= 3 ? '3' : '2', when: '' }; gt.posts = null; gt.at = 0; scGoTab('gating'); }
  else if (k === 'again') { const p = gtKnownPost(b.dataset.id); if (p) gtComposeFrom(p); }
  else if (k === 'go-posts') scGoTab('gating');
  else if (k === 'post-menu') gtPostMenu(b.dataset.id);   // 과팅 글 화면 머리줄 ⋮ — 글 신고 · 이 사람 차단 · 자리 물리기 / 글 닫기(S8)
  else if (k === 'seat') gtSeatSheet(b.dataset.seat);   // 자리판 칸 → 그 사람 시트(GT-02)
  else if (k === 'apps-jump') gtJumpApps();
  else if (k === 'apply') gtApplyOpen(b.dataset.id, b.dataset.side);
  else if (k === 'apply-send') scRun(b, () => gtApplySend(b.dataset.id, b.dataset.side), '신청하는 중…');
  else if (k === 'invite-open') gtInviteOpen(b.dataset.id);
  /* (재설계 R10 · GT-11) 부르기 시트 — 링크 보내기 · 닉네임으로 부르기 · 링크로 연 글의 「같은 팀으로 앉기」 */
  else if (k === 'link-share') scRun(b, () => gtLinkShare(b.dataset.id), '만드는 중…');
  else if (k === 'invite-nick') gtInviteOpen(b.dataset.id, true);
  else if (k === 'join-use') scRun(b, gtJoinUse, '앉는 중…');
  else if (k === 'invite') scRun(b, () => gtInviteSend(b.dataset.id), '부르는 중…');
  /* 받기·거절은 되돌릴 수 없다 — 두 번 누르기 · 받아서 성사되면 확인 시트 하나(S10 · GT-09) */
  else if (k === 'seat-answer') gtAnswerPress(b, false);
  else if (k === 'invite-answer') gtAnswerPress(b, true);
  /* 자리 물리기·글 닫기는 되돌릴 수 없고, 프로필 더 보기는 토큰이 나간다 — 두 번 눌러야 한다(F11·F12) */
  else if (k === 'seat-leave') { if (scArm(b, '한 번 더 누르면 물려요')) scRun(b, () => gtLeave(b.dataset.seat, b.dataset.id)); }
  else if (k === 'close') { if (scArm(b, '한 번 더 누르면 글을 닫아요')) scRun(b, () => gtClose(b.dataset.id)); }
  else if (k === 'peek') { const n = scPrice('profile.peek'); if (scArm(b, n ? `한 번 더 누르면 토큰 ${n}개를 써요` : '한 번 더 누르면 열어요')) scRun(b, () => gtPeek(b.dataset.seat), '여는 중…'); }
  /* 짝 찾기 신청 — 7일 안에 다시 하면 값이 든다: 그때는 두 번 눌러야 나간다(W08 ③) · 모자라면 시트를 닫지 않고 그 자리(W07) */
  else if (k === 'req-send') {
    const n = Number(b.dataset.price) || 0;
    if (n && !scArm(b, `한 번 더 누르면 토큰 ${n}개를 써요`)) return;
    scRun(b, () => scRpc('gating_request_create', { p_headcount: Number(scPicked('gt-rhc') || 3), p_want_school: scPicked('gt-rws') || 'any', p_when: scPicked('gt-rwhen') || 'any' }).then(async (res) => {
      if (!res.ok) {
        if (/no_tokens/.test(scErrCode(res))) { await scLoadWallet(); await gtMatchAfter(); return; }
        if (/need_adult|need_gating_profile|not_ready|not_verified/.test(scErrCode(res))) { closeSheet(); scFail(res); return; }
        scErrShow('gt-rerr', scErrText(res));
        return;
      }
      toast('신청했어요');
      scLoadWallet();
      await gtMatchAfter();
    }), '신청하는 중…');
  }
  else if (k === 'req-cancel') { if (scArm(b, '한 번 더 누르면 취소해요')) scRun(b, () => scRpc('gating_request_cancel', { p_id: Number(b.dataset.id) }).then(async (res) => {
    if (!res.ok) { toast(scErrText(res)); return; }
    toast('신청을 취소했어요');
    await gtMatchAfter();
  })); }
}

if (typeof module !== 'undefined' && module.exports) module.exports = { GT_SIZES, GT_DROPS, gtNextDrop, gtNextDropLabel, gtSeatText };
