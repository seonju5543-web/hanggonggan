/* ============================================================
   한대장 — 과팅 · 학팅 (2026-11-28 개발자 지시 · 2026-09-21 과팅 탭 설계를 잇는다)
   ------------------------------------------------------------
   과팅 = 학과 단위 미팅 · 학팅 = 학교 대 학교 미팅. 한 글이 n:n 자리를 가진다.
     · 글을 여는 사람(주선자)은 여는 값을 맡긴다(이 값만 서버가 정한다) · 같은 팀 친구는 닉네임으로 초대한다(친구가 자기 계정으로 수락)
     · 모르는 사람은 그 글의 참가 값을 맡기고 자리를 신청한다 — 🔴 참가 값은 주선자가 정한다(2026-12-04 개발자 지시)
     · 양쪽이 다 차면 성사 — 단체 대화방이 열리고 맡긴 값이 쓰인다(사라진다). 그 전에 닫히면 전부 돌아온다
   자동 매칭(매주 화·금 밤 9시)은 2026-09-21 결정 그대로다 — 팀 대표끼리 1:1 방.

   문턱 셋(전부 서버가 확인한 값): 학교 확인 · 휴대폰 본인확인으로 성인 확인 · 과팅 프로필.

   되돌리지 말 것
   · 성별·학교·학과를 글에 보내지 않는다(서버가 적는다). 성별은 프로필에서 한 번만 정한다.
   · 사진·소개는 서버가 볼 수 있는 사람에게만 준다(값을 낸 사람 · 함께 앉은 사람 · 본인). 사진은 운영자 확인 뒤에만 남에게 보인다.
     여기서 '가려 둔 것을 푸는' 코드는 없다 — 받은 것이 없으면 그릴 것도 없다.
   · 매칭 공개 시각 GT_DROPS 는 서버 wrangler.toml 의 cron 과 한 쌍이다(server/social/README.md).
   ============================================================ */

const GT_SIZES = [2, 3, 4, 5, 6];
const GT_WHEN = [['any', '협의'], ['weekday_eve', '평일 저녁'], ['weekend_day', '주말 낮'], ['weekend_eve', '주말 저녁']];
const gtWhenLabel = (v) => (GT_WHEN.find((w) => w[0] === v) || GT_WHEN[0])[1];
const GT_MODE = { gwating: '과팅', hakting: '학팅' };
const GT_SEAT_LABEL = { invited: '초대받음', applied: '신청함', joined: '', declined: '', left: '' };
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
function gtNextDropLabel(now) {
  const at = gtNextDrop(now);
  if (!at) return '';
  const base = new Date(now || Date.now());
  const sameDay = at.getFullYear() === base.getFullYear() && at.getMonth() === base.getMonth() && at.getDate() === base.getDate();
  return `${sameDay ? '오늘' : GT_DAY_KO[at.getDay()] + '요일'} 밤 ${at.getHours() - 12}시`;
}

const gt = {
  me: null,            // gating_me (과팅 프로필) — 없으면 null
  meLoaded: false,
  sub: 'posts',        // 'posts' · 'match' — 내 프로필·내 글(내 것)은 칩이 아니라 칩 줄 오른쪽 「내 과팅」 → #screen-cmine(2026-12-22 재설계 R2 · S2)
  posts: null,
  mine: null,          // 내가 연 글 · 자리에 든 글(「내 과팅」 화면) — or=(mine · my_status) 로 따로 받는다(최근 60개 밖의 내 글도 빠지지 않게)
  requests: null,
  post: null,          // 열린 글
  seq: 0,              // 열린 글 시트의 번호
  err: {},             // { posts · mine · requests } — 못 받아 왔을 때의 답
};
function gtReset() { gt.me = null; gt.meLoaded = false; gt.posts = null; gt.mine = null; gt.requests = null; gt.post = null; gt.err = {}; }
const GT_POST_COLS = 'id,nickname,school,dept,gender,mode,size,open_mates,when_pref,area,body,price,status,created_at,expires_at,mine,host_joined,guest_joined,my_status,my_side,my_seat,room_id,waiting';

async function gtLoadMe() {
  const res = await scRpc('gating_me');
  if (res.ok) { gt.me = res.json || null; gt.meLoaded = true; }
  else if (!gt.meLoaded) { gt.me = null; gt.meLoaded = true; }
  return gt.me;
}
async function gtLoadPosts() {
  const res = await scList('gating_posts_v', `select=${GT_POST_COLS}&order=id.desc&limit=60`);
  gt.err.posts = res.ok ? null : res;
  gt.posts = res.ok && Array.isArray(res.json) ? res.json : [];
  return gt.posts;
}
/* 내 과팅 — 내가 연 글 + 내가 자리에 든 글(신청함 · 초대받음 · 참가 중 · 거절됨). 창이 '나'에 대한 칸(mine · my_status)을 준다 */
let gtMineBusy = null;   // 받는 중이면 그 약속을 같이 쓴다(탭의 숫자와 「내 과팅」 화면이 한꺼번에 불러도 한 번만 묻는다)
function gtLoadMine() {
  if (gtMineBusy) return gtMineBusy;
  gtMineBusy = scList('gating_posts_v', `select=${GT_POST_COLS}&or=(mine.is.true,my_status.not.is.null)&order=id.desc&limit=60`).then((res) => {
    gtMineBusy = null;
    gt.err.mine = res.ok ? null : res;
    gt.mine = res.ok && Array.isArray(res.json) ? res.json : [];
    return gt.mine;
  });
  return gtMineBusy;
}
/* 답할 것 — 받은 초대 + 내 글에 온 신청(칩 줄 오른쪽 「내 과팅 n」의 n · GT-04) */
function gtToAnswer(list) {
  return (list || []).reduce((n, p) => n + (p && p.my_status === 'invited' ? 1 : 0) + (p && p.mine ? Math.max(0, Math.floor(Number(p.waiting) || 0)) : 0), 0);
}
async function gtLoadRequests() {
  const res = await scList('gating_requests_v', 'select=id,headcount,want_school,when_pref,status,created_at,expires_at,room_id&order=id.desc&limit=10');
  gt.err.requests = res.ok ? null : res;
  gt.requests = res.ok && Array.isArray(res.json) ? res.json : [];
  return gt.requests;
}

function gtRender(pane) {
  const box = pane || $('#sc-pane');
  if (!box) return;
  if (!scVerified()) {
    /* 문턱 카드 — 위 상태 줄 대신 이 카드가 '지금 할 일'을 말한다(S1 · 과팅 탭에선 상태 줄을 그리지 않는다 · 같은 scTodo 라 글자가 갈라지지 않는다).
       이용이 멈춘 계정은 할 일이 아니라 사실 한 줄 */
    const t = scTodo('gating');
    box.innerHTML = t ? `<div class="sc-card"><p class="sc-card-title">${esc(t[0])}</p><button class="btn btn-primary sc-wide" data-sc="verify">${esc(t[1])}</button></div>`
      : `<div class="sc-card"><p class="sc-card-title">${esc(scErrText({ json: { error: 'suspended' } }))}</p></div>`;
    return;
  }
  if (!sc.me.adult) {
    box.innerHTML = `<div class="sc-card"><p class="sc-card-title">성인 확인이 필요해요</p>
      <p class="sc-lead">휴대폰 본인확인을 마친 성인만 써요.</p>
      <button class="btn btn-primary sc-wide" data-sc="adult">성인 확인</button></div>`;
    return;
  }
  if (!gt.meLoaded) {
    box.innerHTML = scSkel(3);
    gtLoadMe().then(() => { if (sc.tab === 'gating') gtRender(); });
    return;
  }
  if (!gt.me) { box.innerHTML = gtProfileHtml(); return; }
  if (gt.sub !== 'posts' && gt.sub !== 'match') gt.sub = 'posts';
  /* 칩 = 보기(과팅·학팅 글 · 자동 매칭) · 오른쪽 칸 「내 과팅 n ›」 = 내 글·신청 + 내 프로필 → #screen-cmine(S2 · 2026-12-22 재설계 R2 — 전에는 셋째 칩 「내 프로필」).
     ⚠️ 자동 매칭을 목록 맨 위 한 줄(→ 시트)로 · 거르기 칩(GT-15)은 과팅 단계에서 */
  const chips = [['posts', '과팅·학팅 글'], ['match', '자동 매칭']].map(([k, l]) =>
    `<button type="button" class="chip ${gt.sub === k ? 'active' : ''}" aria-pressed="${gt.sub === k}" data-gt="sub" data-v="${k}">${l}</button>`).join('');
  box.innerHTML = `
    ${scChipRow('gt-subs', chips, scSlotBtn('data-gt="mine" id="gt-mine-btn"', '내 과팅', gtToAnswer(gt.mine)))}
    <div id="gt-body">${scSkel(3)}</div>`;
  if (gt.mine === null) gtLoadMine().then(() => { if (sc.tab === 'gating') gtSlotCount(); });
  if (gt.sub === 'posts') gtDrawPosts();
  else gtDrawMatch();
}
/* 「내 과팅 n」의 숫자만 고친다(칩 줄을 다시 그리지 않는다) */
function gtSlotCount() {
  const btn = document.getElementById('gt-mine-btn');
  if (!btn) return;
  const t = document.createElement('template');
  t.innerHTML = scSlotBtn('', '내 과팅', gtToAnswer(gt.mine)).trim();
  if (t.content.firstElementChild) btn.innerHTML = t.content.firstElementChild.innerHTML;
}
/* 「내 과팅」 화면(#screen-cmine · GT-04 의 틀) — 내가 연 글·자리에 든 글(누르면 그 글) · 그 아래 내 프로필(옛 「내 프로필」 칩의 내용 그대로).
   ⚠️ 답할 것 · 기다리는 것 · 성사 · 거절됨 묶음 · 기한은 과팅 단계(GT-04·GT-10)에서 */
function gtMineOpen(from) { scNav('cmine', { key: 'gating-mine', draw: (o) => gtDrawMine(o), from }); }
function gtMineLive() { return typeof currentScreen !== 'undefined' && currentScreen === 'cmine' && !!sc.page.cmine && sc.page.cmine.key === 'gating-mine'; }
async function gtDrawMine(o) {
  const opts = o || {};
  scPageHead('cmine', '내 과팅', '');
  const body = document.getElementById('cmine-body');
  if (!body) return;
  if (!opts.quiet) body.innerHTML = scSkel(3);
  const [list] = await Promise.all([gtLoadMine(), gt.meLoaded ? null : gtLoadMe()]);   // 차단 뒤처럼 사본을 비웠으면 프로필도 다시
  if (!gtMineLive()) return;
  body.innerHTML = `
    <h3 class="sc-h">내 글 · 신청</h3>
    ${gt.err.mine ? scLoadFail(gt.err.mine) : list.length ? list.map(gtPostHtml).join('') : '<div class="empty">아직 연 글이나 신청한 글이 없어요</div>'}
    ${/* 프로필 묶음은 제 제목(「과팅 프로필」)을 갖고 있다 — 제목을 하나 더 얹지 않는다(목록과의 사이는 social.css #cmine-body > .sc-form) */ ''}
    ${gtProfileHtml()}`;
  scFillPhotos(body);
  if (opts.scroll != null) appScrollTo(opts.scroll);
  gtSlotCount();   // 뒤에 깔린 과팅 탭의 숫자도
}
/* 자리·글에 손댄 뒤 — 「내 과팅」 화면에 있으면 그 화면을 보던 자리 그대로 다시 받는다(과팅 탭은 그대로 그린다 · 돌아가면 새것) */
function gtRedraw() {
  gt.mine = null;
  if (gtMineLive()) sc.page.cmine.draw({ quiet: true, scroll: appScroller().scrollTop });
  if (sc.tab === 'gating') gtRender();
}

/* ---------------- 과팅 프로필 ---------------- */
function gtProfileHtml() {
  const g = gt.me || {};
  const photoNote = { pending: '사진 확인 중이에요. 확인 전에는 다른 학생에게 안 보여요.', approved: '확인된 사진이에요.', rejected: '사진이 거절됐어요. 다른 사진을 올려 주세요.' }[g.photo_status] || '';
  return `
    <div class="sc-form">
      <p class="sc-card-title">과팅 프로필</p>
      <p class="sc-lead">닉네임·학교·학과·학번은 글에 보여요. 소개·사진은 함께 앉게 된 사람과 프로필 보기에 토큰을 쓴 사람만 봐요.</p>
      <div class="field"><span class="field-label">성별${g.gender ? '' : ' (정하면 바꿀 수 없어요)'}</span>
        ${g.gender ? `<p class="sc-body">${esc(g.gender)}</p>` : scChips('gt-gender', [['남', '남'], ['여', '여']], '')}</div>
      <label class="field"><span class="field-label">학번 (두 자리)</span>
        <input type="text" id="gt-year" inputmode="numeric" maxlength="2" value="${g.class_year != null ? esc(g.class_year) : ''}" placeholder="예: 24" /></label>
      <label class="field"><span class="field-label">소개</span>
        <textarea id="gt-intro" rows="3" maxlength="200">${esc(g.intro || '')}</textarea>
        <span class="field-hint">연락처·인스타 주소는 적을 수 없어요.</span></label>
      <label class="field"><span class="field-label">관심사 (쉼표로 나눠 다섯 개까지)</span>
        <input type="text" id="gt-tags" maxlength="60" value="${esc((g.tags || []).join(', '))}" placeholder="예: 영화, 러닝, 맛집" /></label>
      <div class="field"><span class="field-label">사진 (선택)</span>
        ${g.photo_path ? `<img class="sc-photo" data-sc-photo="${esc(g.photo_path)}" alt="내 사진" hidden />` : ''}
        <input type="file" id="gt-photo" accept="image/*" />
        <span class="field-hint">${esc(photoNote || '본인 얼굴 사진만 올려 주세요. 운영자 확인 뒤에 보여요.')}</span>
        ${g.photo_path ? '<label class="sc-check"><input type="checkbox" id="gt-photo-del" /> 사진 내리기</label>' : ''}</div>
      <p class="auth-err" id="gt-perr" hidden></p>
      <button class="btn btn-primary btn-lg" data-gt="profile-save">${gt.me ? '저장' : '저장하고 시작'}</button>
    </div>`;
}
async function gtProfileSave() {
  const g = gt.me || {};
  const gender = g.gender || scPicked('gt-gender');
  if (!gender) { scErrShow('gt-perr', '성별을 골라 주세요'); return; }
  const yearText = scVal('gt-year');
  const year = yearText ? Number(yearText) : null;
  if (yearText && !(year >= 10 && year <= 40)) { scErrShow('gt-perr', '학번은 두 자리 숫자로 적어 주세요'); return; }
  const tags = scVal('gt-tags').split(/[,，]/).map((t) => t.trim()).filter(Boolean).slice(0, 5);
  let path = g.photo_path || null;
  const del = document.getElementById('gt-photo-del');
  if (del && del.checked) path = null;
  const files = (document.getElementById('gt-photo') || {}).files;
  if (files && files[0]) {
    const up = await scUpload('gating', files[0]);
    if (!up.ok) { scErrShow('gt-perr', up.error); return; }
    path = up.path;
  }
  const res = await scRpc('gating_profile_save', { p_gender: g.gender ? null : gender, p_class_year: year, p_intro: scVal('gt-intro'), p_tags: tags, p_photo_path: path });
  if (!res.ok) { if (path && path !== g.photo_path) scDeleteFile(path); scErrShow('gt-perr', scErrText(res)); return; }
  if (g.photo_path && g.photo_path !== path) scDeleteFile(g.photo_path);   // 바꾸거나 내린 옛 사진은 남기지 않는다(프로필에서 떨어진 뒤라 지워진다)
  await gtLoadMe();
  toast('저장했어요');
  /* 「내 과팅」 화면에서 고쳤으면 그 화면을 보던 자리 그대로(새 사진 · 글자) · 처음 만든 프로필(과팅 탭)이면 글 목록으로 */
  if (gtMineLive()) { sc.page.cmine.draw({ quiet: true, scroll: appScroller().scrollTop }); return; }
  gt.sub = 'posts';
  gtRender();
}

/* ---------------- 글 목록 ---------------- */
function gtPostHtml(p) {
  const mine = p.mine ? '<span class="sc-tag ok">내 글</span>' : p.my_status === 'joined' ? '<span class="sc-tag ok">참가 중</span>'
    : p.my_status === 'applied' ? '<span class="sc-tag">신청함</span>' : p.my_status === 'invited' ? '<span class="sc-tag best">초대받음</span>' : '';
  /* 자리는 점으로(●●● ○○○) — 글자 「주선 팀 3/3 · 상대 팀 0/3」은 읽어야 알았다. 낭독기에는 글로 읽힌다 */
  return `
    <button type="button" class="sc-post sc-ticket" data-gt="open" data-id="${p.id}">
      <span class="sc-ticket-main">
        <span class="sc-post-title"><span class="sc-tag">${GT_MODE[p.mode] || ''} ${p.size}:${p.size}</span>${p.status === 'matched' ? '<span class="sc-tag ok">성사</span>' : ''}${mine}${esc(p.school)}${p.dept ? ' ' + esc(p.dept) : ''} · ${esc(p.gender)} 팀</span>
        <span class="sc-post-body">${esc(p.body)}</span>
        <span class="sc-seats">
          <span class="sc-seats-side"><small>주선</small>${scPips(p.size, p.host_joined, `주선 팀 ${p.host_joined}/${p.size}`)}</span>
          <span class="sc-seats-side"><small>상대</small>${scPips(p.size, p.guest_joined, `상대 팀 ${p.guest_joined}/${p.size}`)}</span>
          ${p.waiting ? `<span class="sc-tag best">신청 ${p.waiting}</span>` : ''}
        </span>
        <span class="sc-post-meta"><span>${esc(p.nickname)} · ${esc(gtWhenLabel(p.when_pref))}${p.area ? ' · ' + esc(p.area) : ''}</span><span class="sc-post-nums">${esc(scWhen(p.created_at))}</span></span>
      </span>
      ${scStub('참가 값', p.price)}
    </button>`;
}
async function gtDrawPosts() {
  const posts = await gtLoadPosts();
  const el = document.getElementById('gt-body');
  if (!el || sc.tab !== 'gating' || gt.sub !== 'posts') return;
  el.innerHTML = `
    <div class="sc-bar">
      <span class="sc-bar-free">이번 주 무료 참가 ${scPips((scKind('gating_join') || {}).weekly_free, scFreeLeft('gating_join'), `이번 주 무료 참가 신청 ${scFreeLeft('gating_join')}번 남음`)}<small>${scFreeLeft('gating_join')}번 남음</small></span>
      <button class="btn btn-primary" data-gt="compose">글 열기</button>
    </div>
    ${gt.err.posts ? scLoadFail(gt.err.posts) : posts.length ? posts.map(gtPostHtml).join('')
      : '<div class="empty">아직 열린 글이 없어요<button type="button" class="btn btn-outline btn-empty" data-gt="compose">글 열기</button></div>'}`;
}

/* ---------------- 글 하나 — 자리 ---------------- */
async function gtFetchPost(id) {
  const [pr, sr] = await Promise.all([
    scList('gating_posts_v', `id=eq.${Number(id)}&select=id,nickname,school,dept,gender,mode,size,open_mates,when_pref,area,body,price,status,created_at,expires_at,mine,host_joined,guest_joined,my_status,my_side,my_seat,room_id,waiting`),
    scList('gating_seats_v', `post_id=eq.${Number(id)}&select=id,side,status,nickname,school,dept,class_year,mine,opened,intro,tags,photo_path,has_photo,photo_id&order=id.asc`),
  ]);
  if (!pr.ok) return { err: pr };
  const p = Array.isArray(pr.json) ? pr.json[0] : null;
  return p ? { p, seats: sr.ok && Array.isArray(sr.json) ? sr.json : [] } : { err: null };
}
function gtPostSheetHtml(p, seats) {
  const peek = scPrice('profile.peek');
  const seatHtml = (s) => {
    /* 🔴 「신고·차단」은 그 **자리의 사람**을 가리킨다(photo = 과팅 프로필 번호). 글 번호로 보내면 손님을 신고해도 주선자가 신고·차단됐다(2026-11-30 독립 리뷰 13번) */
    const acts = `
        ${p.mine && s.status === 'applied' ? `<button type="button" class="btn btn-outline" data-gt="seat-answer" data-seat="${s.id}" data-ok="0">거절</button>
          <button type="button" class="btn btn-primary" data-gt="seat-answer" data-seat="${s.id}" data-ok="1">받기</button>` : ''}
        ${s.mine && s.status === 'invited' ? `<button type="button" class="btn btn-outline" data-gt="invite-answer" data-seat="${s.id}" data-ok="0">거절</button>
          <button type="button" class="btn btn-primary" data-gt="invite-answer" data-seat="${s.id}" data-ok="1">초대 받기</button>` : ''}
        ${s.mine && !p.mine && p.status === 'open' && (s.status === 'joined' || s.status === 'applied') ? `<button type="button" class="btn-link" data-gt="seat-leave" data-seat="${s.id}">자리 물리기</button>` : ''}
        ${s.mine ? '' : `<button type="button" class="btn-link" data-sc="report" data-type="photo" data-id="${s.photo_id}">신고·차단</button>`}`;
    return `
    <div class="sc-seat ${s.status}">
      <p class="sc-seat-head"><b>${esc(s.nickname)}</b>${s.mine ? '<span class="sc-tag ok">나</span>' : ''}${GT_SEAT_LABEL[s.status] ? `<span class="sc-tag">${GT_SEAT_LABEL[s.status]}</span>` : ''}
        <small>${esc(s.school)}${s.dept ? ' · ' + esc(s.dept) : ''}${s.class_year != null ? ` · ${esc(s.class_year)}학번` : ''}</small></p>
      ${s.opened ? `
        ${s.photo_path ? `<img class="sc-photo" data-sc-photo="${esc(s.photo_path)}" alt="${esc(s.nickname)} 사진" hidden />` : ''}
        ${s.intro ? `<p class="sc-body">${esc(s.intro)}</p>` : ''}
        ${(s.tags || []).length ? `<span class="sc-roles">${s.tags.map((t) => `<span class="sc-tag">${esc(t)}</span>`).join('')}</span>` : ''}`
      /* 토큰이 나가는 일이다 — 작은 회색 글씨가 아니라 단추로, 두 번 눌러야 나간다(F12) */
      : s.mine ? '' : `<button type="button" class="btn btn-outline sc-peek" data-gt="peek" data-seat="${s.id}">프로필 더 보기${s.has_photo ? ' · 사진 있음' : ''}${peek != null ? ` · 토큰 ${peek}` : ''}</button>`}
      ${acts.trim() ? `<p class="sc-item-acts">${acts}</p>` : ''}
    </div>`;
  };
  const side = (key, label) => {
    const list = seats.filter((s) => s.side === key);
    const joined = key === 'host' ? p.host_joined : p.guest_joined;
    return `<h4 class="sc-h">${label} ${joined}/${p.size}</h4>${list.length ? list.map(seatHtml).join('') : ''}`;
  };
  const seated = p.my_status === 'joined';
  const canGuest = p.status === 'open' && !p.my_status && p.guest_joined < p.size;
  const canMate = p.status === 'open' && !p.my_status && p.open_mates && p.host_joined < p.size;
  /* 신청 단추와 그 값은 **글 바로 아래에**(F15) — 전에는 자리 목록을 끝까지 내려야 나왔다. 값을 먼저 읽고 누른다 */
  return `
    <p class="sc-post-board">${GT_MODE[p.mode] || ''} ${p.size}:${p.size} · ${esc(gtWhenLabel(p.when_pref))}${p.area ? ' · ' + esc(p.area) : ''}</p>
    <h3 class="sheet-title">${esc(p.school)}${p.dept ? ' ' + esc(p.dept) : ''} · ${esc(p.gender)} 팀</h3>
    <p class="sc-body">${esc(p.body)}</p>
    ${p.status === 'matched' && p.room_id ? `<button class="btn btn-primary sc-wide" data-sc="room" data-room="${p.room_id}">성사됐어요 · 대화방 열기</button>` : ''}
    ${canGuest || canMate ? `<p class="sc-cost">${esc(scCostLine('gating_join', p.price))}</p>
    <div class="sc-acts">
      ${canGuest ? `<button class="btn btn-primary" data-gt="apply" data-id="${p.id}" data-side="guest">상대 팀으로 신청</button>` : ''}
      ${canMate ? `<button class="btn btn-outline" data-gt="apply" data-id="${p.id}" data-side="host">같은 팀으로 합류 신청</button>` : ''}
    </div>` : ''}
    ${side('host', '주선 팀')}
    ${side('guest', '상대 팀')}
    ${seated && p.status === 'open' ? `
      <div class="field"><span class="field-label">같은 팀 친구 초대 (닉네임)</span>
        <div class="sc-room-input"><input type="text" id="gt-inv" maxlength="10" autocomplete="off" />
          <button type="button" class="btn btn-outline" data-gt="invite" data-id="${p.id}">초대</button></div>
        <span class="field-hint">친구도 학교·성인 확인과 과팅 프로필이 필요해요. 초대에는 값이 들지 않아요.</span></div>` : ''}
    ${p.mine && p.status === 'open' ? `<button class="btn btn-outline sc-wide" data-gt="close" data-id="${p.id}">글 닫기 (맡긴 값이 모두 돌아와요)</button>` : ''}`;
}
/* 글을 연다 — 누르자마자 시트가 뜨고(뼈대) 받아 오는 대로 채운다(F3) */
async function gtOpenPost(id) {
  const seq = scSheet(scSkel(4), () => gtOpenPost(id));
  gt.seq = seq;
  const d = await gtFetchPost(id);
  if (!scSheetLive(seq)) return;
  if (!d.p) {
    if (d.err) { scSheetFill(seq, scLoadFail(d.err, true)); return; }
    closeSheet(); toast('글을 찾지 못했어요'); gt.posts = null; gtRedraw();
    return;
  }
  gt.post = d.p;
  scSheetFill(seq, gtPostSheetHtml(d.p, d.seats));
  scFillPhotos($('#detail-sheet'));
}
/* 열린 글을 **보던 자리 그대로** 새로 받는다(F4) — 자리를 받거나 프로필을 연 뒤. 전에는 시트가 맨 위로 튀어 방금 누른 자리를 다시 찾아 내려가야 했다 */
async function gtRefreshPost() {
  const p = gt.post;
  if (!p || !scSheetLive(gt.seq)) return;
  const d = await gtFetchPost(p.id);
  if (!d.p || gt.post !== p) return;
  gt.post = d.p;
  if (scSheetFill(gt.seq, gtPostSheetHtml(d.p, d.seats))) scFillPhotos($('#detail-sheet'));
}
/* 자리 신청 — 값을 맡기는 일이라 **한 번 묻는다**(F14). 전에는 글 시트의 단추 한 번에 바로 나갔고, 값 안내는 그 단추 아래에 있었다 */
function gtApplyOpen(id, sideKey) {
  const p = gt.post && String(gt.post.id) === String(id) ? gt.post : null;
  const back = () => gtOpenPost(id);
  scSheet(`
    <h3 class="sheet-title">${sideKey === 'host' ? '같은 팀으로 합류 신청' : '상대 팀으로 신청'}</h3>
    ${p ? `<p class="sc-post-ref">${esc(p.school)}${p.dept ? ' ' + esc(p.dept) : ''} · ${GT_MODE[p.mode] || ''} ${p.size}:${p.size}</p>` : ''}
    <p class="sc-cost">${esc(scCostLine('gating_join', p ? p.price : null))}</p>
    <p class="sc-lead">주선자가 받아 주면 앉아요. 맡긴 것은 성사되면 쓰이고, 성사되지 않으면 돌아와요.</p>
    <p class="auth-err" id="gt-aerr" hidden></p>
    <button class="btn btn-primary btn-lg" data-gt="apply-send" data-id="${esc(id)}" data-side="${esc(sideKey)}">${esc(scCommitLabel('gating_join', p ? p.price : null, '신청'))}</button>
    <button type="button" class="btn-link sc-blocks-link" data-sc="back">돌아가기</button>`);
  sc.back = back;
}
async function gtApplySend(id, sideKey) {
  const was = scSnap();
  const res = await scRpc('gating_apply', { p_post: Number(id), p_side: sideKey });
  if (!res.ok) { if (/no_tokens|not_verified|need_adult/.test(scErrCode(res))) { closeSheet(); scFail(res); } else scErrShow('gt-aerr', scErrText(res)); return; }
  toast('신청했어요' + await scSpentNote(was, '맡겼어요'));
  gt.posts = null;
  sc.back = null;
  gtOpenPost(id);
  gtRedraw();
}
/* 글을 여는 값 — 지원·신청과 낱말이 다르다(「신청하면」이 아니라 「글을 열면」 · F55) */
function gtOpenCostLine() {
  const p = scDefaultPrice('gating_open');
  if (!p) return '글을 여는 데는 값이 들지 않아요.';
  if (scFreeLeft('gating_open') > 0) return `글을 열면 토큰 ${p}개 대신 이번 주 무료 1번을 써요(지금 ${scFreeLeft('gating_open')}번 남음).`;
  return `글을 열면 토큰 ${p}개를 맡겨요(지금 ${scTokens()}개).`;
}
function gtCompose() {
  scSheet(`
    <h3 class="sheet-title">과팅·학팅 글 열기</h3>
    <p class="sc-cost">${esc(gtOpenCostLine())}</p>
    <p class="sc-lead">성사되면 쓰이고, 그 전에 닫으면 돌아와요. 학교·학과·성별은 내 프로필에서 적혀요.</p>
    <div class="field"><span class="field-label">어떤 만남</span>${scChips('gt-mode', [['gwating', '과팅 (학과끼리)'], ['hakting', '학팅 (학교끼리)']], 'gwating')}</div>
    <div class="field"><span class="field-label">몇 대 몇</span>${scChips('gt-size', GT_SIZES.map((n) => [n, `${n}:${n}`]), 3)}</div>
    <div class="field"><span class="field-label">언제가 좋나요</span>${scChips('gt-when', GT_WHEN, 'any')}</div>
    <label class="field"><span class="field-label">어디서 (선택 · 20자)</span><input type="text" id="gt-area" maxlength="20" placeholder="예: 홍대 · 신촌" data-keep="gt:new:area" value="${esc(scDraft('gt:new:area'))}" /></label>
    <label class="field"><span class="field-label">한마디</span><textarea id="gt-body-in" rows="4" maxlength="300" data-keep="gt:new:body">${esc(scDraft('gt:new:body'))}</textarea>
      <span class="field-hint">연락처·링크는 적을 수 없어요.</span></label>
    <div class="field"><span class="field-label">참가 값</span>${scPriceChips('gt-price', 'gating_join')}
      <span class="field-hint">신청자가 맡기는 토큰이에요. 성사되면 쓰이고(나에게 안 와요), 그 전에 닫히면 돌아가요.</span></div>
    <label class="sc-check"><input type="checkbox" id="gt-mates" /> 우리 팀 빈자리도 신청받기 (같은 학교 · 같은 성별)</label>
    <p class="auth-err" id="gt-cerr" hidden></p>
    <button class="btn btn-primary btn-lg" data-gt="post-send">글 열기</button>`);
}
async function gtPostSend() {
  const body = scVal('gt-body-in');
  if (!body) { scErrShow('gt-cerr', '한마디를 적어 주세요'); return; }
  const mates = document.getElementById('gt-mates');
  const res = await scRpc('gating_post_create', { p_mode: scPicked('gt-mode') || 'gwating', p_size: Number(scPicked('gt-size') || 3),
    p_open_mates: !!(mates && mates.checked), p_when: scPicked('gt-when') || 'any', p_area: scVal('gt-area'), p_body: body, p_price: Number(scPicked('gt-price') || 0) });
  if (!res.ok) { if (/no_tokens/.test(scErrCode(res))) { closeSheet(); scFail(res); } else scErrShow('gt-cerr', scErrText(res)); return; }
  scDraftClear('gt:new:');
  toast('글을 열었어요');
  scLoadWallet();
  gt.posts = null;
  if (res.json) gtOpenPost(res.json); else closeSheet();
  gtRedraw();
}
/* 자리에 관한 서버 함수 하나를 부르고 그 글을 **보던 자리 그대로** 다시 받는다. 성사되면(방 번호가 오면) 방을 연다. */
async function gtSeatCall(fn, args, doneText) {
  const was = scSnap();
  const res = await scRpc(fn, args);
  if (!res.ok) { scFail(res); return; }
  const note = await scSpentNote(was);
  gt.posts = null;
  /* 성사됐다 — 방 목록을 새로 받는다(새 방 · 머리줄 숫자) · 다른 일에는 방 목록을 건드리지 않는다(머리줄 숫자가 30초 동안 사라지지 않게) */
  if (typeof res.json === 'number' && /answer/.test(fn)) { toast('성사됐어요'); sc.rooms = null; gtRedraw(); scOpenRoom(res.json); return; }
  if (doneText || note) toast((doneText || '프로필을 열었어요') + (doneText && / · /.test(doneText) ? '' : note));
  await gtRefreshPost();
  gtRedraw();
}

/* ---------------- 자동 매칭 ---------------- */
async function gtDrawMatch() {
  const reqs = await gtLoadRequests();
  const el = document.getElementById('gt-body');
  if (!el || sc.tab !== 'gating' || gt.sub !== 'match') return;
  if (gt.err.requests) { el.innerHTML = scLoadFail(gt.err.requests); return; }
  const waiting = reqs.find((r) => r.status === 'waiting');
  const matched = reqs.filter((r) => r.status === 'matched' && r.room_id);
  const extra = scPrice('match.extra');
  el.innerHTML = `
    <p class="sc-lead">조건이 맞는 팀과 짝을 맺어요. 팀 대표끼리 대화방이 열려요.
      <span class="sc-next-drop">다음 공개: ${esc(gtNextDropLabel())}</span></p>
    ${matched.map((r) => `<div class="sc-card"><p class="sc-card-title">짝이 맺어졌어요</p>
      <button class="btn btn-primary sc-wide" data-sc="room" data-room="${r.room_id}">대화방 열기</button></div>`).join('')}
    ${waiting ? `<div class="sc-card"><p class="sc-card-title">짝을 찾는 중이에요</p>
        <p class="sc-lead">${waiting.headcount}명 · ${waiting.want_school === 'same' ? '같은 학교만' : '학교 무관'} · ${esc(gtWhenLabel(waiting.when_pref))}</p>
        <button class="btn btn-outline sc-wide" data-gt="req-cancel" data-id="${waiting.id}">취소</button></div>` : `
      <div class="sc-form">
        <div class="field"><span class="field-label">우리 팀 인원</span>${scChips('gt-rhc', GT_SIZES.map((n) => [n, `${n}명`]), 3)}</div>
        <div class="field"><span class="field-label">상대 학교</span>${scChips('gt-rws', [['any', '학교 무관'], ['same', '같은 학교만']], 'any')}</div>
        <div class="field"><span class="field-label">언제가 좋나요</span>${scChips('gt-rwhen', GT_WHEN, 'any')}</div>
        ${reqs.length && extra ? `<p class="sc-lead">7일 안에 다시 신청하면 토큰 ${extra}개를 써요.</p>` : ''}
        <button class="btn btn-primary btn-lg" data-gt="req-send">짝 찾기 신청</button>
      </div>`}`;
}

if (typeof document !== 'undefined' && typeof window !== 'undefined' && !window.__gtBound) {
  window.__gtBound = true;
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-gt]');
    if (!b) return;
    const k = b.dataset.gt;
    if (k === 'sub') { gt.sub = b.dataset.v; gtRender(); }
    else if (k === 'mine') gtMineOpen(b);   // 칩 줄 오른쪽 「내 과팅 n ›」 — 누른 단추를 넘긴다(‹ 로 돌아오면 초점이 그리로)
    else if (k === 'profile-save') scRun(b, gtProfileSave, '저장하는 중…');
    else if (k === 'compose') gtCompose();
    else if (k === 'post-send') scRun(b, gtPostSend, '여는 중…');
    else if (k === 'open') gtOpenPost(b.dataset.id);
    else if (k === 'apply') gtApplyOpen(b.dataset.id, b.dataset.side);
    else if (k === 'apply-send') scRun(b, () => gtApplySend(b.dataset.id, b.dataset.side), '신청하는 중…');
    else if (k === 'seat-answer') scRun(b, () => gtSeatCall('gating_seat_answer', { p_seat: Number(b.dataset.seat), p_accept: b.dataset.ok === '1' }, b.dataset.ok === '1' ? '받았어요' : '거절했어요'));
    else if (k === 'invite-answer') scRun(b, () => gtSeatCall('gating_invite_answer', { p_seat: Number(b.dataset.seat), p_accept: b.dataset.ok === '1' }, b.dataset.ok === '1' ? '자리에 앉았어요' : '거절했어요'));
    /* 자리 물리기·글 닫기는 되돌릴 수 없고, 프로필 더 보기는 토큰이 나간다 — 두 번 눌러야 한다(F11·F12) */
    else if (k === 'seat-leave') { if (scArm(b, '한 번 더 누르면 물려요')) scRun(b, () => gtSeatCall('gating_seat_leave', { p_seat: Number(b.dataset.seat) }, '자리를 물렸어요 · 맡긴 것이 돌아왔어요')); }
    else if (k === 'invite') { const nick = scVal('gt-inv'); if (nick) scRun(b, () => gtSeatCall('gating_invite', { p_post: Number(b.dataset.id), p_nickname: nick }, '초대했어요')); }
    else if (k === 'peek') { const n = scPrice('profile.peek'); if (scArm(b, n ? `한 번 더 누르면 토큰 ${n}개를 써요` : '한 번 더 누르면 열어요')) scRun(b, () => gtSeatCall('gating_peek', { p_seat: Number(b.dataset.seat) }, ''), '여는 중…'); }
    else if (k === 'close') { if (scArm(b, '한 번 더 누르면 글을 닫아요')) scRun(b, () => scRpc('gating_post_close', { p_id: Number(b.dataset.id) }).then((res) => {
      if (!res.ok) { toast(scErrText(res)); return; }
      closeSheet(); toast('글을 닫았어요 · 맡긴 값이 돌아왔어요'); scLoadWallet(); gt.posts = null; gtRedraw();
    })); }
    else if (k === 'req-send') scRun(b, () => scRpc('gating_request_create', { p_headcount: Number(scPicked('gt-rhc') || 3), p_want_school: scPicked('gt-rws') || 'any', p_when: scPicked('gt-rwhen') || 'any' }).then((res) => {
      if (!res.ok) { scFail(res); return; }
      toast('신청했어요'); scLoadWallet(); gtRender();
    }), '신청하는 중…');
    else if (k === 'req-cancel') { if (scArm(b, '한 번 더 누르면 취소해요')) scRun(b, () => scRpc('gating_request_cancel', { p_id: Number(b.dataset.id) }).then((res) => {
      if (!res.ok) { toast(scErrText(res)); return; }
      toast('신청을 취소했어요'); gtRender();
    })); }
  });
}

if (typeof module !== 'undefined' && module.exports) module.exports = { GT_SIZES, GT_DROPS, gtNextDrop, gtNextDropLabel };
