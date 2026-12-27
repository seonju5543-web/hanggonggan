/* ============================================================
   커뮤니티 심사 (2026-11-28) — 학생이 커뮤니티에 올린 것을 운영자가 확인하는 화면
   ------------------------------------------------------------
   · 서버: 커뮤니티 서버(server/social/worker.js)의 /admin/* — 주소는 social-config.js 한 곳.
     비어 있으면 "아직 연결되지 않았습니다"만 보이고 **요청을 하나도 보내지 않는다.**
   · 열쇠: 운영자가 직접 넣는다. 요청마다 x-admin-key 머리말로만 싣는다(주소에 넣지 않는다).
     이 탭의 sessionStorage 에만 둔다 — 신분 서류 확인·환불을 할 수 있는 열쇠라 기기에 남기지 않는다.
   · 사진: 열쇠를 실은 요청으로 받아 blob 주소로만 보여 준다. 「사진 보기」를 누른 동안에만 있고,
     닫거나 카드가 사라지거나 잠그면 바로 버린다. 디스크 캐시를 쓰지 않는다(no-store).
   🔴 화면에 그리는 글자는 전부 esc() — 닉네임·제목·신고 글 일부는 학생이 쓴 글이다.
   🔴 학생이 올린 내용을 콘솔에 찍지 않는다(이 파일에 console 호출이 없다).
   ============================================================ */
(function () {
  'use strict';

  const CFG = (typeof SOCIAL_ADMIN_CONFIG !== 'undefined' && SOCIAL_ADMIN_CONFIG) || {};
  const BASE = String(CFG.endpoint || '').trim().replace(/\/+$/, '');
  const KEY_SS = 'handaejang.social.adminkey';
  const TIMEOUT_MS = 15000;

  /* 여섯 줄(대기 목록) — 번호 칸 이름과 보내는 곳 */
  const QUEUES = {
    docs: { idField: 'id', path: '/admin/doc' },
    claims: { idField: 'id', path: '/admin/claim' },
    boards: { idField: 'id', path: '/admin/board' },
    reports: { idField: 'id', path: '/admin/report' },
    photos: { idField: 'photo_id', path: '/admin/photo' },
    refunds: { idField: 'order_id', path: '/admin/refund' },
  };
  const DOC_KIND = { student_id: '학생증', enrollment: '재학증명서' };
  const CLAIM_KIND = { win_proof: '합격 증빙', receipt: '방문 영수증', link_tip: '링크 제보', fix_report: '틀린 정보 알리기', map_suggest: '장소 제안' };
  /* 신고가 가리키는 것 — 서버(worker.js REPORT_TARGETS)의 갈래 이름. 모르는 이름은 온 그대로 보여 준다 */
  const TARGET = { post: '글', comment: '댓글', team_post: '팀 모집 글', gating_post: '과팅 글', message: '대화 메시지', board: '게시판', photo: '과팅 사진' };
  const REPORT_ACTIONS = [
    ['none', '문제없음 (되살림)', 'good'],
    ['hide', '내림', ''],
    ['suspend7', '7일 정지', ''],
    ['suspend30', '30일 정지', ''],
    ['ban', '영구 정지', 'danger'],
  ];
  /* 서버가 돌려준 실패 이름 → 사람 말. 모르는 이름은 그대로 보여 준다(지어내지 않는다) */
  const ERR = {
    unauthorized: '열쇠가 맞지 않습니다.',
    network: '서버에 닿지 못했습니다. 인터넷 연결을 확인하고 다시 눌러 주세요.',
    timeout: '서버가 15초 안에 답하지 않았습니다. 잠시 뒤 다시 눌러 주세요.',
    not_found: '이미 처리됐거나 없는 항목입니다. 새로고침해 보세요.',
    already_answered: '다른 운영자가 이미 처리했습니다. 새로고침해 보세요.',
    bad_request: '서버가 이 요청을 받아들이지 않았습니다. 새로고침한 뒤 다시 해 보세요.',
    bad_action: '서버가 모르는 처리 방법입니다. 새로고침한 뒤 다시 해 보세요.',
    server: '서버 안쪽에서 처리하지 못했습니다. 잠시 뒤 다시 해 보세요.',
    not_configured: '커뮤니티 서버의 설정이 아직 끝나지 않았습니다 (서버 쪽 열쇠가 비어 있습니다).',
    origin: '이 주소에서는 커뮤니티 서버를 쓸 수 없습니다. 관리자 사이트의 정식 주소에서 열어 주세요.',
    used: '이미 사용한 주문이라 환불하지 않았습니다.',
    not_paid: '결제가 끝나지 않은 주문이라 환불할 것이 없습니다.',
    no_image: '이 사진을 열지 못했습니다. PDF 처럼 그림이 아닌 파일이거나 서버에서 이미 지워졌을 수 있습니다.',
  };

  const $ = (s, r) => (r || document).querySelector(s);
  const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const errText = (code) => ERR[code] || `서버가 처리하지 못했습니다 (서버가 준 이름: ${String(code).slice(0, 60)}).`;

  /* 이 탭에만 남는 저장 칸 — 막힌 브라우저에서도 화면이 죽지 않게 감싼다 */
  const store = {
    get() { try { return sessionStorage.getItem(KEY_SS) || ''; } catch (e) { return ''; } },
    set(v) { try { sessionStorage.setItem(KEY_SS, v); } catch (e) { /* 저장 못 해도 이 탭 메모리에는 있다 */ } },
    del() { try { sessionStorage.removeItem(KEY_SS); } catch (e) { /* 무시 */ } },
  };

  let key = '';                  // 지금 쓰는 열쇠 (서버가 맞다고 한 것만)
  const items = new Map();       // 'docs:12' → { q, item }
  const blobs = new Map();       // 'docs:12' → 지금 보여 주는 사진의 blob 주소
  let askRun = null;             // 확인 창에서 「진행」을 누르면 돌릴 일
  let askReturn = null;
  let toastTimer = 0;
  let bannerNow = '';            // 위쪽 띠의 잠깐 알림
  const sticky = [];             // 위쪽 띠에 남겨 두는 알림 — 잠글 때까지 안 지운다

  /* ---------------- 서버와 말하기 ---------------- */
  function fail(code) { const e = new Error(code); e.code = code; return e; }

  /** 열쇠는 **머리말로만** 싣는다. 주소에는 절대 넣지 않는다.
   *  redirect:'error' — 서버가 다른 곳으로 넘기면 열쇠가 따라가지 않게 그 자리에서 끊는다. */
  async function api(path, opt) {
    const o = opt || {};
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), TIMEOUT_MS);
    const headers = { 'x-admin-key': o.key || key };
    if (o.body) headers['Content-Type'] = 'application/json';
    let res;
    try {
      res = await fetch(BASE + path, {
        method: o.body ? 'POST' : 'GET',
        headers,
        body: o.body ? JSON.stringify(o.body) : undefined,
        cache: 'no-store',
        credentials: 'omit',
        redirect: 'error',
        referrerPolicy: 'no-referrer',
        signal: ctl.signal,
      });
    } catch (e) {
      throw fail(ctl.signal.aborted ? 'timeout' : 'network');
    } finally {
      clearTimeout(timer);
    }
    if (res.status === 401) throw fail('unauthorized');
    if (o.blob) {
      if (!res.ok) throw fail(res.status === 404 ? 'no_image' : `http_${res.status}`);
      return res.blob();
    }
    let j = null;
    try { j = await res.json(); } catch (e) { /* 아래에서 실패로 다룬다 */ }
    if (j && j.error) { const err = fail(String(j.error)); err.data = j; throw err; }
    if (!res.ok || !j) throw fail(`http_${res.status}`);
    return j;
  }

  /* ---------------- 보이는 화면 고르기 ---------------- */
  function show(which) {
    $('#so-off').hidden = which !== 'off';
    $('#so-gate').hidden = which !== 'gate';
    $('#so-app').hidden = which !== 'app';
  }
  function gateMsg(text) {
    const m = $('#so-gate-msg');
    m.textContent = text || '';
    m.hidden = !text;
  }
  function toast(text) {
    const t = $('#toast');
    t.textContent = text;
    t.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { t.hidden = true; }, 2800);
  }
  /** 위쪽 빨간 띠 — 잠깐 알림(목록을 못 불러옴) 한 줄 + 사람이 손봐야 해서 남겨 두는 알림(sticky). 글자로만 넣는다. */
  function failBanner(text) {
    if (text !== undefined) bannerNow = text || '';
    const lines = [...sticky, bannerNow].filter(Boolean);
    const b = $('#so-fail');
    b.textContent = lines.join('\n');
    b.hidden = !lines.length;
  }

  /* ---------------- 글자 다듬기 ---------------- */
  /** 서버 시각 → 한국 시간 `11.27 14:02`. 못 읽는 값은 온 그대로 보여 준다. */
  function when(v) {
    if (!v) return '';
    const t = Date.parse(v);
    if (Number.isNaN(t)) return String(v);
    const d = new Date(t + 9 * 3600e3).toISOString();
    return `${d.slice(5, 7)}.${d.slice(8, 10)} ${d.slice(11, 16)}`;
  }
  /** 새 탭으로 열어도 되는 주소인가 — http·https 만, 아이디·비밀번호가 박힌 주소는 안 연다. 아니면 빈 글자. */
  function httpUrl(v) {
    const s = String(v == null ? '' : v).trim();
    if (!/^https?:\/\//i.test(s)) return '';
    try {
      const u = new URL(s);
      if ((u.protocol === 'http:' || u.protocol === 'https:') && !u.username && !u.password) return u.href;
    } catch (e) { /* 주소가 아니다 */ }
    return '';
  }
  const fact = (label, value) => (value == null || value === '' ? '' : `<dt>${esc(label)}</dt><dd>${esc(value)}</dd>`);
  const factAlways = (label, value) => `<dt>${esc(label)}</dt><dd>${esc(value == null || value === '' ? '적지 않음' : value)}</dd>`;

  /* ---------------- 카드 그리기 (전부 esc 를 거친다) ---------------- */
  function proofHtml(it) {
    if (!it.file_path) return '<p class="muted" data-noproof>올린 사진이 없습니다.</p>';
    return `<div class="so-proof" data-proof>
        <button type="button" class="btn btn-sm" data-act="view" aria-expanded="false">사진 보기</button>
        <div data-slot></div>
      </div>`;
  }
  function reasonHtml(k) {
    return `<div class="field">
        <label for="so-r-${esc(k)}">돌려보내는 이유 <span class="hint">(돌려보낼 때만 · 학생에게 그대로 보입니다)</span></label>
        <input type="text" id="so-r-${esc(k)}" data-reason maxlength="200" autocomplete="off" />
      </div>`;
  }
  const errHtml = '<p class="so-err" data-err role="alert" hidden></p>';
  function okRejectHtml(okLabel, noLabel) {
    return `<div class="btn-row">
        <button type="button" class="btn good" data-act="ok">${esc(okLabel)}</button>
        <button type="button" class="btn danger" data-act="reject">${esc(noLabel)}</button>
      </div>`;
  }
  function shell(q, k, top, body) {
    return `<article class="card so-card" data-card="${esc(k)}" data-q="${esc(q)}">
      <div class="so-top">${top}</div>
      ${body}
      ${errHtml}
    </article>`;
  }

  const CARD = {
    docs(it, k) {
      return shell('docs', k,
        `<span class="pill info">${esc(DOC_KIND[it.kind] || it.kind || '서류')}</span>
         <b>${esc(it.school || '학교 적지 않음')}</b><span class="so-when">${esc(when(it.created_at))}</span>`,
        `<dl class="so-facts">${factAlways('학생이 적은 학교', it.school)}${factAlways('학생이 적은 학과', it.dept)}</dl>
         ${proofHtml(it)}
         <div class="field">
           <label for="so-s-${esc(k)}">학교 이름 <span class="hint">(줄여 적었거나 사진과 다르면 앱의 학교 이름으로 바로잡아 주세요 · 같은 학교끼리 게시판이 갈라지지 않게)</span></label>
           <input type="text" id="so-s-${esc(k)}" data-school maxlength="40" autocomplete="off" value="${esc(it.school || '')}" />
         </div>
         ${reasonHtml(k)}${okRejectHtml('서류와 맞습니다', '돌려보내기')}`);
    },
    claims(it, k) {
      const isTip = it.kind === 'link_tip';
      const link = isTip ? (httpUrl(it.ref) || httpUrl(it.note) || httpUrl(it.title)) : '';
      const linkRow = !isTip ? '' : (link
        ? `<p><a data-open href="${esc(link)}" target="_blank" rel="noopener noreferrer">새 탭에서 열기 ↗</a></p>`
        : '<p><span class="pill warn" data-nolink>http(s) 주소가 아니라 여는 단추를 만들지 않았습니다</span></p>');
      return shell('claims', k,
        `<span class="pill info">${esc(CLAIM_KIND[it.kind] || it.kind || '적립')}</span>
         <b>${esc(it.nickname || '닉네임 없음')}</b><span class="so-when">${esc(when(it.created_at))}</span>`,
        `<dl class="so-facts">${fact('학교', it.school)}${fact('제목', it.title)}${fact(isTip ? '제보한 주소' : '관련 항목', it.ref)}${fact('학생이 적은 말', it.note)}</dl>
         ${linkRow}${it.file_path ? proofHtml(it) : ''}${reasonHtml(k)}${okRejectHtml('적립 승인', '돌려보내기')}`);
    },
    boards(it, k) {
      return shell('boards', k,
        `<span class="pill info">게시판 신청</span>
         <b>${esc(it.name || '이름 없음')}</b><span class="so-when">${esc(when(it.created_at))}</span>`,
        `<dl class="so-facts">${fact('설명', it.description)}${fact('학교', it.school)}${fact('신청한 사람', it.nickname)}</dl>
         ${reasonHtml(k)}${okRejectHtml('게시판 열기', '돌려보내기')}`);
    },
    reports(it, k) {
      const n = Number(it.count) || 1;
      const target = TARGET[it.target_type] || it.target_type || '대상';
      return shell('reports', k,
        `<span class="pill bad">신고 ${esc(n)}건</span>
         <b>${esc(target)}</b><span class="so-when">${esc(when(it.created_at))}</span>`,
        `<dl class="so-facts">${fact('신고 이유', it.reason)}${fact('덧붙인 말', it.detail)}${fact('대상 번호', it.target_id)}</dl>
         ${it.file_path ? proofHtml(it) : (it.excerpt ? `<blockquote class="so-quote" data-excerpt>${esc(it.excerpt)}</blockquote>` : '<p class="muted">신고된 글의 내용이 오지 않았습니다 (이미 지워졌을 수 있습니다).</p>')}
         <div class="btn-row">${REPORT_ACTIONS.map(([a, label, tone]) => `<button type="button" class="btn${tone ? ` ${tone}` : ''}" data-action="${esc(a)}">${esc(label)}</button>`).join('')}</div>`);
    },
    photos(it, k) {
      return shell('photos', k,
        `<span class="pill info">과팅 사진</span><b>${esc(it.nickname || '닉네임 없음')}</b>`,
        `<dl class="so-facts">${fact('학교', it.school)}</dl>
         ${proofHtml(it)}${okRejectHtml('사진 통과', '사진 거절')}`);
    },
    /* 학생이 요청한 환불 — 단추는 아래 주문 번호 칸과 같은 길(확인 창 → refundGo) */
    refunds(it, k) {
      const won = Number(it.amount_krw);
      return shell('refunds', k,
        `<span class="pill ${it.stuck ? 'bad' : 'info'}">${it.stuck ? '결제 취소가 남음' : '환불 요청'}</span>
         <b>${esc(it.nickname || '닉네임 없음')}</b><span class="so-when">${esc(when(it.created_at))}</span>`,
        `<dl class="so-facts">${fact('학교', it.school)}${fact('금액', Number.isFinite(won) && it.amount_krw != null ? `${won.toLocaleString('ko-KR')}원` : '')}${fact('토큰', it.tokens == null ? '' : `${it.tokens}개`)}${fact('결제한 때', when(it.paid_at))}${fact('주문 번호', it.order_id)}</dl>
         <div class="btn-row"><button type="button" class="btn danger" data-act="refund">${it.stuck ? '결제 취소 다시 하기' : '환불'}</button></div>`);
    },
  };

  function setCount(q) {
    const list = $(`[data-list="${q}"]`);
    const n = list.querySelectorAll('[data-card]').length;
    $(`[data-count="${q}"]`).textContent = String(n);
    if (!n) list.innerHTML = '<p class="empty" data-empty>기다리는 것이 없습니다</p>';
  }

  function render(data) {
    revokeAll();
    items.clear();
    for (const q of Object.keys(QUEUES)) {
      const arr = data && Array.isArray(data[q]) ? data[q] : [];
      const html = [];
      for (const it of arr) {
        if (!it || it[QUEUES[q].idField] == null) continue;
        const k = `${q}:${it[QUEUES[q].idField]}`;
        if (items.has(k)) continue;
        items.set(k, { q, item: it });
        html.push(CARD[q](it, k));
      }
      $(`[data-list="${q}"]`).innerHTML = html.join('');
      setCount(q);
    }
    const now = new Date(Date.now() + 9 * 3600e3).toISOString().slice(11, 16);
    $('#so-stamp').textContent = `${now} 에 불러옴`;
  }

  /* ---------------- 사진 — 누른 동안에만 ---------------- */
  function revoke(k) {
    const u = blobs.get(k);
    if (u) { URL.revokeObjectURL(u); blobs.delete(k); }
  }
  function revokeAll() { for (const k of [...blobs.keys()]) revoke(k); }

  function closeView(card) {
    revoke(card.dataset.card);
    const slot = $('[data-slot]', card);
    if (slot) slot.replaceChildren();
    const btn = $('[data-act="view"]', card);
    if (btn) { btn.textContent = '사진 보기'; btn.setAttribute('aria-expanded', 'false'); }
  }

  async function toggleView(card) {
    const k = card.dataset.card;
    const btn = $('[data-act="view"]', card);
    if (blobs.has(k)) { closeView(card); return; }
    const ent = items.get(k);
    if (!ent || !ent.item.file_path || btn.disabled) return;
    const usedKey = key;
    cardErr(card, '');
    btn.disabled = true;
    btn.textContent = '불러오는 중…';
    try {
      const blob = await api(`/admin/file?path=${encodeURIComponent(ent.item.file_path)}`, { blob: true });
      /* 받는 사이에 잠갔거나 카드가 사라졌으면 보여 주지 않고 버린다 */
      if (key !== usedKey || !items.has(k) || !document.contains(card)) return;
      const url = URL.createObjectURL(blob);
      blobs.set(k, url);
      const img = new Image();
      img.alt = '학생이 올린 사진';
      img.draggable = false;
      img.addEventListener('error', () => {
        if (blobs.get(k) !== url) return;
        closeView(card);
        cardErr(card, ERR.no_image);
      });
      img.src = url;
      $('[data-slot]', card).replaceChildren(img);
      btn.textContent = '사진 닫기';
      btn.setAttribute('aria-expanded', 'true');
    } catch (e) {
      if (e.code === 'unauthorized') { kicked(); return; }
      btn.textContent = '사진 보기';
      cardErr(card, ERR[e.code] ? errText(e.code) : `사진을 받지 못했습니다. ${errText(e.code)}`);
    } finally {
      btn.disabled = false;
    }
  }

  /* ---------------- 심사 보내기 ---------------- */
  function cardErr(card, text) {
    const p = $('[data-err]', card);
    if (!p) return;
    p.textContent = text || '';
    p.hidden = !text;
  }
  function setBusy(card, on) {
    card.setAttribute('aria-busy', on ? 'true' : 'false');
    card.querySelectorAll('button, input').forEach((el) => { el.disabled = !!on; });
  }
  function removeCard(card) {
    const k = card.dataset.card;
    const q = card.dataset.q;
    revoke(k);
    items.delete(k);
    card.remove();
    setCount(q);
  }

  /** 한 건을 서버에 보낸다 — 성공하면 카드를 치우고, 실패하면 이유를 적고 카드를 그대로 둔다. */
  async function send(card, body, doneText) {
    const ent = items.get(card.dataset.card);
    if (!ent) return;
    cardErr(card, '');
    setBusy(card, true);
    try {
      await api(QUEUES[ent.q].path, { body });
      removeCard(card);
      toast(doneText);
    } catch (e) {
      if (e.code === 'unauthorized') { kicked(); return; }
      if (e.code === 'file_not_deleted') {
        /* 🔴 심사는 이미 반영됐다(다시 보낼 수 없다) — 카드는 치우고, 사진이 서버에 남았다는 사실은 숨기지 않는다 */
        removeCard(card);
        sticky.push(`심사는 반영됐지만 서버가 사진 파일을 지우지 못했습니다. Supabase 대시보드 → Storage → social-private 에서 직접 지워 주세요: ${String((e.data && e.data.path) || '(경로를 받지 못했습니다)').slice(0, 400)}`);
        failBanner();
        return;
      }
      setBusy(card, false);
      cardErr(card, errText(e.code));
    }
  }

  function decide(card, ok) {
    const ent = items.get(card.dataset.card);
    if (!ent) return;
    const { q, item } = ent;
    if (q === 'photos') {
      send(card, { photo_id: item.photo_id, ok }, ok ? '사진을 통과시켰습니다' : '사진을 거절했습니다');
      return;
    }
    const input = $('[data-reason]', card);
    const reason = input ? input.value.trim() : '';
    /* 🔴 돌려보낼 때는 이유가 꼭 있어야 한다 — 학생이 그 글을 보고 다시 낸다 */
    if (!ok && !reason) {
      cardErr(card, '돌려보내는 이유를 적어 주세요. 학생에게 그대로 보입니다.');
      if (input) input.focus();
      return;
    }
    const body = { id: item.id, ok, reason: ok ? '' : reason };
    /* 서류 확인만 — 운영자가 바로잡은 학교 이름을 함께 보낸다(학생이 적은 것과 같으면 그대로 간다) */
    const schoolIn = q === 'docs' ? $('[data-school]', card) : null;
    if (schoolIn) body.school = schoolIn.value.trim();
    send(card, body, ok ? '확인했습니다' : '돌려보냈습니다');
  }

  function reportAct(card, action) {
    const ent = items.get(card.dataset.card);
    if (!ent || !REPORT_ACTIONS.some(([a]) => a === action)) return;
    const it = ent.item;
    const go = () => send(card, { id: it.id, action }, action === 'none' ? '문제없음으로 처리했습니다' : '처리했습니다');
    if (action !== 'ban') { go(); return; }
    ask({
      title: '신고된 사용자를 영구 정지할까요?',
      note: '영구 정지는 이 화면에서 되돌릴 수 없습니다.',
      facts: [['대상', `${TARGET[it.target_type] || it.target_type || '대상'} ${it.target_id == null ? '' : it.target_id}`.trim()], ['신고 이유', it.reason], ['신고된 글', it.file_path ? '' : it.excerpt]],
      goLabel: '영구 정지',
      run: () => { if (document.contains(card)) go(); },
    });
  }

  /* ---------------- 환불 ---------------- */
  function refundMsg(okText, errTextValue) {
    const ok = $('[data-refund-ok]');
    const er = $('[data-refund-err]');
    ok.textContent = okText || ''; ok.hidden = !okText;
    er.textContent = errTextValue || ''; er.hidden = !errTextValue;
  }
  function refundAsk(it) {
    const orderId = it ? String(it.order_id) : $('#so-order').value.trim();
    refundMsg('', '');
    if (!orderId) { refundMsg('', '주문 번호를 넣어 주세요.'); $('#so-order').focus(); return; }
    ask({
      title: '이 주문을 환불할까요?',
      note: '환불은 이 화면에서 되돌릴 수 없습니다. 주문 번호를 한 번 더 확인해 주세요.',
      facts: it ? [['학생', it.nickname], ['금액', it.amount_krw == null ? '' : `${Number(it.amount_krw).toLocaleString('ko-KR')}원`], ['주문 번호', orderId]] : [['주문 번호', orderId]],
      goLabel: '환불',
      run: () => refundGo(orderId),
    });
  }
  /* 끝난 요청은 목록에서 뺀다 — 환불됨 · 이미 사용(서버가 요청 표시를 지웠다) · 환불할 것 없음.
     🔴 결제 취소가 안 된 것(cancel_failed)·답이 늦은 것(timeout)은 남긴다 — 다시 누르면 서버가 이어서 끝낸다 */
  const refundCard = (orderId) => [...document.querySelectorAll('[data-list="refunds"] [data-card]')].find((c) => c.dataset.card === `refunds:${orderId}`);
  function refundDrop(orderId) {
    const card = refundCard(orderId);
    if (card) removeCard(card);
  }
  async function refundGo(orderId) {
    const btn = $('#so-refund-go');
    const input = $('#so-order');
    const busy = refundCard(orderId);
    btn.disabled = true; input.disabled = true;
    if (busy) setBusy(busy, true);
    try {
      const j = await api('/admin/refund', { body: { order_id: orderId } });
      if (j.status === 'refunded') { refundMsg(`환불했습니다 (주문 ${orderId}).`, ''); input.value = ''; refundDrop(orderId); }
      else if (j.status === 'used' || j.status === 'not_paid') { refundMsg('', `${ERR[j.status]} (주문 ${orderId})`); refundDrop(orderId); }
      else refundMsg('', `서버가 알 수 없는 답을 보냈습니다 (${String(j.status).slice(0, 60)}). 환불됐는지 결제사 화면에서 확인해 주세요.`);
    } catch (e) {
      if (e.code === 'unauthorized') { kicked(); return; }
      const say = {
        not_found: '그 주문 번호를 찾지 못했습니다. 번호를 다시 확인해 주세요.',
        bad_request: '주문 번호 꼴이 아닙니다. 영문·숫자·-·_ 로 된 번호를 넣어 주세요.',
        /* 🔴 토큰은 이미 거둬 갔는데 돈이 안 돌아간 상태 — 사람이 결제사에서 마저 해야 한다 */
        cancel_failed: '토큰은 거뒀지만 결제 취소가 되지 않았습니다. 「환불」을 한 번 더 눌러 보고, 그래도 안 되면 포트원 콘솔에서 이 주문의 결제를 직접 취소해 주세요.',
      }[e.code] || errText(e.code);
      refundMsg('', `${say} (주문 ${orderId})`);
    } finally {
      btn.disabled = false; input.disabled = false;
      if (busy && document.contains(busy)) setBusy(busy, false);
    }
  }

  /* ---------------- 확인 창 — 되돌릴 수 없는 일은 무엇에 대한 것인지 보여 주고 한 번 묻는다 ---------------- */
  function ask(o) {
    const sheet = $('#so-ask');
    askRun = o.run;
    if (sheet.hidden) askReturn = document.activeElement;
    sheet.innerHTML = `
      <div class="sheet-head">
        <h3 id="so-ask-title">${esc(o.title)}</h3>
        <button type="button" class="sheet-close" data-ask-close aria-label="닫기">×</button>
      </div>
      ${o.note ? `<p class="muted">${esc(o.note)}</p>` : ''}
      <dl class="so-facts">${(o.facts || []).map(([k, v]) => fact(k, v)).join('')}</dl>
      <div class="btn-row sheet-foot">
        <button type="button" class="btn danger" data-ask-go>${esc(o.goLabel)}</button>
        <button type="button" class="btn" data-ask-cancel data-ask-close>취소</button>
      </div>`;
    sheet.hidden = false;
    $('#so-ask-back').hidden = false;
    $('[data-ask-cancel]', sheet).focus({ preventScroll: true });   // 되돌릴 수 없는 일이라 처음 초점은 「취소」
  }
  function closeAsk() {
    askRun = null;
    $('#so-ask').hidden = true;
    $('#so-ask').replaceChildren();
    $('#so-ask-back').hidden = true;
    if (askReturn && document.contains(askReturn)) askReturn.focus({ preventScroll: true });
    askReturn = null;
  }
  function askKeys(e) {
    const sheet = $('#so-ask');
    if (sheet.hidden) return;
    if (e.key === 'Escape') { e.preventDefault(); closeAsk(); return; }
    if (e.key !== 'Tab') return;
    const f = [...sheet.querySelectorAll('button')].filter((el) => !el.disabled);
    if (!f.length) return;
    const first = f[0];
    const last = f[f.length - 1];
    if (!sheet.contains(document.activeElement)) { e.preventDefault(); first.focus(); return; }
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }

  /* ---------------- 들어가기 · 잠그기 ---------------- */
  function clearScreen() {
    revokeAll();
    items.clear();
    for (const q of Object.keys(QUEUES)) {
      $(`[data-list="${q}"]`).replaceChildren();
      $(`[data-count="${q}"]`).textContent = '0';
    }
    $('#so-order').value = '';
    refundMsg('', '');
    sticky.length = 0;
    failBanner('');
    $('#so-stamp').textContent = '';
    closeAsk();
  }
  function lock(message) {
    key = '';
    store.del();
    clearScreen();
    show('gate');
    gateMsg(message || '');
    $('#so-key').value = '';
    $('#so-key').focus();
  }
  /** 쓰던 열쇠를 서버가 더는 안 받는다 — 지우고 문으로 돌아간다. */
  function kicked() { lock('열쇠가 더 이상 맞지 않습니다. 다시 넣어 주세요.'); }

  async function enter(candidate, fromStore) {
    const btn = $('#so-enter');
    btn.disabled = true;
    btn.textContent = '확인하는 중…';
    gateMsg('');
    if (fromStore) show('gate');       // 서버 답을 기다리는 동안 빈 화면이 아니라 문이 보이게
    try {
      const data = await api('/admin/queue', { key: candidate });
      key = candidate;
      store.set(candidate);            // 🔴 서버가 맞다고 한 열쇠만 남긴다
      $('#so-key').value = '';
      render(data);
      show('app');
    } catch (e) {
      if (fromStore && e.code !== 'unauthorized') {
        /* 열쇠는 전에 확인된 것이고 지금은 서버에 못 닿았을 뿐 — 지우지 않고 다시 누를 수 있게 둔다 */
        key = candidate;
        show('app');
        failBanner(`대기 목록을 불러오지 못했습니다. ${errText(e.code)} 「새로고침」을 눌러 주세요.`);
        return;
      }
      key = '';
      store.del();
      show('gate');
      gateMsg(e.code === 'unauthorized' ? '열쇠가 맞지 않습니다. 다시 확인해 주세요.' : `열쇠를 확인하지 못했습니다. ${errText(e.code)}`);
      $('#so-key').focus();
    } finally {
      btn.disabled = false;
      btn.textContent = '들어가기';
    }
  }

  async function reload() {
    if (!key) return;
    const btn = $('#so-reload');
    btn.disabled = true;
    try {
      const data = await api('/admin/queue');
      failBanner('');
      render(data);
    } catch (e) {
      if (e.code === 'unauthorized') { kicked(); return; }
      failBanner(`대기 목록을 불러오지 못했습니다. ${errText(e.code)}`);
    } finally {
      btn.disabled = false;
    }
  }

  /* ---------------- 이벤트 (인라인 핸들러 없음 — CSP) ---------------- */
  function wire() {
    $('#so-enter').addEventListener('click', () => {
      const v = $('#so-key').value.trim();
      if (!v) { gateMsg('열쇠를 넣어 주세요.'); return; }
      enter(v, false);
    });
    $('#so-key').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); $('#so-enter').click(); } });
    $('#so-lock').addEventListener('click', () => lock(''));
    $('#so-reload').addEventListener('click', reload);
    $('#so-refund-go').addEventListener('click', () => refundAsk());
    $('#so-order').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); refundAsk(); } });

    $('#so-app').addEventListener('click', (e) => {
      const btn = e.target.closest('button');
      const card = btn && btn.closest('[data-card]');
      if (!card) return;
      if (btn.dataset.act === 'view') toggleView(card);
      else if (btn.dataset.act === 'ok') decide(card, true);
      else if (btn.dataset.act === 'reject') decide(card, false);
      else if (btn.dataset.act === 'refund') { const ent = items.get(card.dataset.card); if (ent) refundAsk(ent.item); }
      else if (btn.dataset.action) reportAct(card, btn.dataset.action);
    });

    $('#so-ask').addEventListener('click', (e) => {
      if (e.target.closest('[data-ask-go]')) {
        const run = askRun;
        closeAsk();
        if (run) run();
      } else if (e.target.closest('[data-ask-close]')) closeAsk();
    });
    $('#so-ask-back').addEventListener('click', closeAsk);
    document.addEventListener('keydown', askKeys);
    window.addEventListener('pagehide', revokeAll);
  }

  /* ---------------- 시작 ---------------- */
  function boot() {
    /* 🔴 주소가 비어 있으면 여기서 끝 — 문도 안 보이고 요청도 0건이다 */
    if (!BASE) { show('off'); return; }
    let okUrl = false;
    try { const u = new URL(BASE); okUrl = u.protocol === 'https:' && !u.username && !u.password && !u.search && !u.hash; } catch (e) { /* 주소가 아니다 */ }
    if (!okUrl) {
      $('#so-off-msg').textContent = '커뮤니티 서버 주소가 올바르지 않습니다 (social-config.js 의 endpoint 는 https:// 로 시작하는 주소여야 합니다)';
      show('off');
      return;
    }
    wire();
    const saved = store.get();
    if (saved) { enter(saved, true); return; }
    show('gate');
    $('#so-key').focus();
  }

  boot();
})();
