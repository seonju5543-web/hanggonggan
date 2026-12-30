/* ============================================================
   교내 소식 썸네일 — 사진 고르기·확인·이름 규칙 **한 곳** (2026-10-03 개발자 지시
   "실제 뉴스의 사진을 첨부해와서 해당 사진을 썸네일로 쓸 수 있도록 해").

   이 파일은 **순수 함수만** 둔다(받기·줄이기·쓰기는 collect-news-thumbs.mjs). 관문이 인터넷 없이 부를 수 있게.

   어디서 사진을 찾나 — 글의 상세 화면(또는 규칙의 본문 API)에서 차례로:
     (① 대표 이미지 og:image 는 쓰지 않는다 — 첫 실제 실행에서 그것으로 고른 16건이 모두 학교 로고·공통 사진이었다 · imageCandidates 안의 설명)
     ② 본문 사진(<img>) — 머리·메뉴·바닥(header·nav·footer·aside)을 걷어 낸 본문의 그림만
     ③ 첨부 그림(포스터.jpg 같은 링크) — 본문에 안 넣고 파일로만 붙인 포스터
   🔴 고른 그림이 진짜 사진인지는 **받아서** 본다(sniffImage): 그림 파일 서명 · 가로 160 · 세로 100 이상 · 가로세로 3배 이내.
      아이콘·글머리표·띠 배너는 여기서 떨어진다.
   🔴 **여러 글에 똑같이 나오는 그림은 그 학교의 공통 그림이다**(로고·배너·기본 공유 그림) — 수집 로봇이 학교마다 그림 주소를
      세어(장부 srcSeen) 두 글 이상에서 본 것은 막는다(repeatedSrcs). 이름 낱말(logo 등)은 거들 뿐 그것만 믿지 않는다.
   ============================================================ */
import { createHash } from 'node:crypto';
import { urlKey } from './url-key.mjs';

/* 썸네일 파일 — data/news/ 아래라 소식 로봇·관리자 저장 경로의 `git add data/news` 와 감사 실패 되돌리기에 같이 묶인다.
   이름은 **줄인 그림 바이트의 해시**다 — 서비스워커가 그림을 캐시 우선으로 영영 들고 있으므로(sw.js) 같은 이름에 다른 그림을 쓰면
   설치된 앱은 옛 그림을 계속 보여 준다. 해시 이름은 다시 쓰이지 않고, 두 브랜치가 같은 그림을 만들면 같은 이름이라 병합도 충돌하지 않는다. */
export const THUMB_DIR = 'data/news/img';
export const THUMB_RE = /^data\/news\/img\/[0-9a-f]{16}\.webp$/;
export const thumbName = (buf) => `${THUMB_DIR}/${createHash('sha1').update(buf).digest('hex').slice(0, 16)}.webp`;
/* 정사각 360px (2026-10-03 · 홈 첫 화면 소식 띠 — 카드 사진이 148×104 로 커져 240px 은 화면 밀도 2배에서도 흐렸다).
   옛 240px 사진은 지우지 않고 두었다가 새 사진을 받으면 바꾼다(planQueue 의 '키우기' 줄 · 장부 side) — 받는 동안 카드가 비지 않게. */
export const THUMB_SIDE = 360;
export const THUMB_MAX_BYTES = 90 * 1024;   // 감사가 넘으면 막는다 (WebP 360px 는 보통 20~45KB)
export const IMG_MAX_BYTES = 8 * 1024 * 1024;
export const MIN_W = 160;
export const MIN_H = 100;
export const MAX_RATIO = 3;

/* 장부 열쇠 — 새 글 판정과 같은 열쇠(글 번호가 있으면 글 번호 · 없으면 주소). 같은 제목의 다른 글(목록 표식 주소가 같다)이 사진을 나눠 갖지 않게 */
export const thumbKey = (n) => (n && n.postId ? `post:${n.school}:${n.postId}` : `url:${urlKey(n && n.url)}`);

const ENT = { amp: '&', quot: '"', apos: "'", lt: '<', gt: '>', nbsp: ' ', '#39': "'", '#34': '"', '#38': '&' };
/* 엔티티 풀기 — 범위 밖 숫자(&#99999999;)는 글자 그대로 둔다(리뷰 12차: fromCodePoint 가 던져 글 하나의 후보가 통째로 사라졌다) */
const decode = (s) => String(s || '').replace(/&(amp|quot|apos|lt|gt|nbsp|#39|#34|#38);/gi, (m, k) => ENT[k.toLowerCase()] ?? m)
  .replace(/&#(\d+);/g, (m, d) => { const n = Number(d); return n >= 0 && n <= 0x10ffff ? String.fromCodePoint(n) : m; });
function attr(tag, name) {
  const m = String(tag).match(new RegExp(`\\s${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i'));
  return m ? decode(m[1] ?? m[2] ?? m[3] ?? '').trim() : '';
}
/* 상대 주소를 글 화면 기준으로 펴고 http(s) 만 남긴다 (data:·javascript:·blob: 은 버린다).
   `;jsessionid=…` 는 뗀다 — 쿠키 없는 로봇에게 JSP 사이트가 요청마다 다른 세션 번호를 붙여, 같은 기본 그림이 글마다 다른 주소로 보여
   '여러 글에 같은 그림' 판정을 피해 갔다(리뷰 12차 · 모든 글이 학교 로고를 썸네일로 받았다). */
export function absImg(u, base) {
  const s = String(u || '').trim();
  if (!s || /^(?:data|javascript|blob|about):/i.test(s)) return '';
  try { const x = new URL(s, base); return /^https?:$/.test(x.protocol) ? x.href.replace(/;jsessionid=[^?#/]*/gi, '') : ''; } catch { return ''; }
}

/* 그림 주소·이름표가 장식처럼 생겼나 — 로고·아이콘·단추·빈 그림·공유 단추. **거드는 신호**일 뿐(진짜 판정은 받아서 크기·여러 글 반복).
   🔴 **파일 이름**과 몇 개의 분명한 폴더 이름만 본다 — 학교 CMS 는 진짜 사진도 /file/·/attach/·/upload/ 아래 둔다(그 낱말로 막으면 본문 사진이 다 빠진다).
   🔴 '카카오·인스타·배너·기본' 같은 낱말 하나로 막지 않는다(리뷰 12차) — `KakaoTalk_20261002_….jpg` 는 카톡으로 받은 **진짜 사진**이고
      `…_festival_banner.jpg` 는 행사 포스터다. SNS 는 '단추·아이콘' 꼴(sns_kakao · kakao_icon)일 때만 장식이다. 띠 배너는 가로세로 비율이, 사이트 배너는 여러 글 반복이 잡는다. */
/* 2026-10-29 — 장학 본문 그림(elig-targets isDecorativeImage)도 이 규칙을 쓴다. 유료 자격 읽기 전수에서 받힌 장식 9장의 이름: 접근성 인증 마크(wa_logo·2025-wa-logo·
   img-footer-wa2026·webacc·cuk_webmark·ft_mk2)·챗봇(kw_chatbot_icon2)·기념 엠블럼(120emblem — 숫자 뒤라 앞 경계에 숫자도)·머리 띠(sub_title3444) */
const CHROME_FILE = /(?:^|[_.\-]|\d)(?:logo|logos|emblem|symbol|icon|icons|ico|btn|button|bullet|arrow|blank|spacer|loading|loader|spinner|favicon|noimg|noimage|no_image|no-image|og_?default|ogimage|default_?(?:img|image|og|thumb)|(?:img|image|thumb)_?default|wa|webacc|webmark|mark|mk|ft|footer|chatbot|sub_?title)(?:[_.\-0-9]|$)/i;
const SNS_FILE = /(?:^|[_.\-])(?:(?:sns|share)[_\-]?(?:kakao\w*|facebook|fb|twitter|tw|insta\w*|youtube|naver|blog|band|link|url|copy)|(?:kakao|kakaotalk|kakaostory|facebook|fb|twitter|instagram|insta|youtube|naver|band|blog)[_\-]?(?:ico|icon|btn|logo|share|sns))(?:[_.\-0-9]|$)/i;
const CHROME_DIR = /\/(?:logo|logos|icon|icons|ico|btn|button|banner|banners|bnr|sns|emoticon|emoji)\//i;
export function looksChrome(src, alt = '', cls = '') {
  let path = '';
  try { path = new URL(String(src)).pathname; } catch { path = String(src).split('?')[0]; }
  const raw = path.split('/').pop() || '';
  let file = raw;
  try { file = decodeURIComponent(raw); } catch { /* 날것의 '%'·EUC-KR 바이트 — 풀지 않고 그대로 본다 (리뷰 12차: 여기서 던져 글 하나의 후보가 통째로 사라졌다) */ }
  file = file.toLowerCase();
  return CHROME_FILE.test(file) || SNS_FILE.test(file) || CHROME_DIR.test(path) || /(?:^|\s)(?:logo|icon|ico|btn|sns|share)\b/i.test(cls)
    || /^(?:로고|아이콘|단추|버튼|공유|프린트|인쇄|닫기|검색|.*\s로고)$/.test(String(alt).trim());
}

/* 머리·메뉴·바닥·옆칸·스크립트를 걷어 낸 본문.
   🔴 **짝을 세어** 바깥 상자째 지운다 (리뷰 12차) — 정규식 하나로는 `<div id="header"><div class="inner">…` 처럼 안에 같은 태그가 든 머리를 못 지워
      머리의 그림(학교 상징·배너 5장)이 후보를 다 써 버리고 진짜 사진은 열어 보지도 못했다.
   상자 이름은 **낱말 하나로 시작하는 것만**(header·header-wrap · has-header 는 아님) — 본문을 감싼 상자를 통째로 지우지 않게. */
const CHROME_BOX = /^(?:header|gnb|lnb|snb|footer|foot|quick|quickmenu|sitemap|familysite|family-site|util|skip|skipnav|breadcrumb|location|sns|share|banner|popup|sub-?visual|sub_visual|top-?visual|top-?banner)(?:[-_].*)?$/i;
function removeBalanced(html, isChromeOpen) {
  let s = html; let from = 0; let guard = 0;
  const open = /<(header|nav|footer|aside|div|section|ul)\b[^>]*>/gi;
  while (guard++ < 400) {
    open.lastIndex = from;
    const m = open.exec(s);
    if (!m) break;
    if (!isChromeOpen(m[1].toLowerCase(), m[0])) { from = m.index + m[0].length; continue; }
    const tag = m[1].toLowerCase();
    const re = new RegExp(`<(/?)${tag}\\b[^>]*>`, 'gi'); re.lastIndex = m.index + m[0].length;
    let depth = 1; let end = -1; let t;
    while ((t = re.exec(s)) !== null) { if (/\/>$/.test(t[0])) continue; depth += t[1] ? -1 : 1; if (depth === 0) { end = re.lastIndex; break; } }
    if (end < 0) { from = m.index + m[0].length; continue; }   // 닫히지 않은 상자는 건드리지 않는다
    s = s.slice(0, m.index) + ' ' + s.slice(end);
    from = m.index;
  }
  return s;
}
function stripChrome(html) {
  const s = String(html || '').replace(/<!--[\s\S]*?-->/g, ' ').replace(/<(script|style|template)\b[\s\S]*?<\/\1>/gi, ' ');
  return removeBalanced(s, (tag, open) => {
    if (/^(?:header|nav|footer|aside)$/.test(tag)) return true;
    const names = `${attr(open, 'id')} ${attr(open, 'class')}`.split(/\s+/).filter(Boolean);
    return names.some((x) => CHROME_BOX.test(x));
  });
}

/* 글 화면 HTML → 후보 그림 [{ src, from:'og'|'body'|'attach', alt }] (차례가 곧 우선순위 · 같은 주소는 한 번) */
export function imageCandidates(html, base) {
  const src = String(html || '');
  const out = []; const seen = new Set();
  const self = String(base || '').split('#')[0];
  const push = (u, from, alt = '', cls = '') => {
    try {
      const a = absImg(u, base);
      if (!a || seen.has(a)) return;
      seen.add(a);
      if (a.split('#')[0] === self) return;                       // 글 화면 자신(href="#" 첨부 글자) — 그림이 아니다
      if (/\.svg(?:$|\?)/i.test(a)) return;                    // 벡터(로고·아이콘이 대부분)는 사진이 아니다
      if (looksChrome(a, alt, cls)) return;
      out.push({ src: a, from, alt: String(alt || '').slice(0, 80) });
    } catch { /* 후보 하나가 이상해도 나머지 후보는 산다 */ }
  };
  /* 🔴 대표 이미지(og:image · twitter:image)는 **후보가 아니다** (2026-10-03 첫 실제 실행 · dry) — 그것으로 고른 16건이 **16건 모두** 학교 로고·공통 캠퍼스 사진이었다
     (계명 main_thumb · 서울과기대 meta_img · 가톨릭 thumbnail · 세종·홍익 img-meta · 성균관 skku_s · 국민 sns-seo …). 학교 CMS 는 글마다 대표 이미지를 정하지 않는다.
     글마다 정하는 CMS(워드프레스류)는 그 그림이 본문에도 있어 ② 가 잡는다. 본문·첨부로 고른 13건은 모두 그 글의 포스터·사진이었다. */
  /* ② 본문 사진 — 늦게 싣는 그림(data-src·data-original)은 그 주소가 진짜다 */
  const body = stripChrome(src);
  for (const m of body.matchAll(/<img\b[^>]*>/gi)) {
    const t = m[0];
    const w = Number(attr(t, 'width')); const h = Number(attr(t, 'height'));
    if ((w && w < 120) || (h && h < 80)) continue;              // 적힌 크기가 작으면 아이콘이다 (적힌 게 없으면 받아서 잰다)
    const lazy = attr(t, 'data-src') || attr(t, 'data-original') || attr(t, 'data-lazy-src') || attr(t, 'data-url');
    const plain = attr(t, 'src');
    push(lazy || plain, 'body', attr(t, 'alt'), attr(t, 'class'));
  }
  /* ③ 첨부 그림 — 링크 글자나 주소가 그림 파일 이름인 것 (내려받기 주소라도 받아 보면 그림인지 안다) */
  for (const m of body.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/gi)) {
    const text = decode(m[2].replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
    const href = attr(m[0].slice(0, m[0].indexOf('>') + 1), 'href');
    if (/\.(?:jpe?g|png|webp|gif)(?:\s*\(|\s*\[|\s*$)/i.test(text) || /\.(?:jpe?g|png|webp|gif)(?:$|\?)/i.test(href)) push(href, 'attach', text);
  }
  return out;
}

/* 본문이 JSON 인 규칙(서강 BbsData · 중앙 BoardViewData) — 문자열 값 가운데 HTML 조각은 HTML 로, 그림 주소처럼 생긴 값은 후보로 */
export function jsonImageCandidates(json, base) {
  const htmls = []; const urls = [];
  const walk = (v, k, d) => {
    if (d > 6 || v == null) return;
    if (typeof v === 'string') {
      if (/<img\b/i.test(v)) htmls.push(v);
      /* 이미 **주소인 값**만(http·// · /로 시작) — 파일 이름만 든 칸(orignlFileNm·streFileNm)을 글 주소에 붙여 지어 부르지 않는다(리뷰 12차 · 주소 유추 금지) */
      else if (/(?:image|img|thumb|photo|file)/i.test(k || '') && /^(?:https?:\/\/|\/)/i.test(v.trim()) && /\.(?:jpe?g|png|webp|gif)(?:$|\?)/i.test(v)) urls.push(v);
      return;
    }
    if (Array.isArray(v)) { v.forEach((x) => walk(x, k, d + 1)); return; }
    if (typeof v === 'object') for (const [kk, vv] of Object.entries(v)) walk(vv, kk, d + 1);
  };
  walk(json, '', 0);
  const out = imageCandidates(htmls.join('\n'), base);
  const seen = new Set(out.map((c) => c.src));
  for (const u of urls) { try { const a = absImg(u, base); if (a && !seen.has(a) && !looksChrome(a)) { seen.add(a); out.push({ src: a, from: 'body', alt: '' }); } } catch { /* 하나가 이상해도 나머지는 산다 */ } }
  return out;
}

/* 받은 바이트가 정말 그림인가 · 크기는 — 파일 머리만 읽는다(외부 도구 없이 관문이 잴 수 있게). JPEG·PNG·GIF·WebP 만. */
export function sniffImage(buf) {
  const b = Buffer.isBuffer(buf) ? buf : Buffer.from(buf || []);
  if (b.length < 24) return null;
  if (b[0] === 0x89 && b.toString('latin1', 1, 4) === 'PNG') return { type: 'png', width: b.readUInt32BE(16), height: b.readUInt32BE(20) };
  if (b.toString('latin1', 0, 4) === 'GIF8') return { type: 'gif', width: b.readUInt16LE(6), height: b.readUInt16LE(8) };
  if (b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP') {
    const chunk = b.toString('latin1', 12, 16);
    if (chunk === 'VP8 ' && b.length >= 30) return { type: 'webp', width: b.readUInt16LE(26) & 0x3fff, height: b.readUInt16LE(28) & 0x3fff };
    if (chunk === 'VP8L' && b.length >= 25) { const v = b.readUInt32LE(21); return { type: 'webp', width: (v & 0x3fff) + 1, height: ((v >> 14) & 0x3fff) + 1 }; }
    if (chunk === 'VP8X' && b.length >= 30) return { type: 'webp', width: b.readUIntLE(24, 3) + 1, height: b.readUIntLE(27, 3) + 1 };
    return null;
  }
  if (b[0] === 0xff && b[1] === 0xd8) {
    let i = 2;
    while (i + 9 < b.length) {
      if (b[i] !== 0xff) { i += 1; continue; }
      const mk = b[i + 1];
      if (mk === 0xd8 || mk === 0x01 || (mk >= 0xd0 && mk <= 0xd7) || mk === 0xff) { i += mk === 0xff ? 1 : 2; continue; }
      const len = b.readUInt16BE(i + 2);
      if ((mk >= 0xc0 && mk <= 0xcf) && mk !== 0xc4 && mk !== 0xc8 && mk !== 0xcc) return { type: 'jpeg', width: b.readUInt16BE(i + 7), height: b.readUInt16BE(i + 5) };
      if (len < 2) return null;
      i += 2 + len;
    }
    return null;
  }
  return null;
}

/* 썸네일로 쓸 만한 그림인가 — 사진 크기(가로 160·세로 100 이상)·가로세로 3배 이내(띠 배너·세로 줄 배제)·너무 작은 파일 배제 */
export function photoProblem(info, bytes) {
  if (!info) return '그림 파일이 아님';
  if (bytes < 3000) return `파일이 너무 작음 (${bytes}바이트)`;
  if (info.width < MIN_W || info.height < MIN_H) return `그림이 작음 (${info.width}×${info.height})`;
  const r = Math.max(info.width / info.height, info.height / info.width);
  if (r > MAX_RATIO) return `가로세로가 치우침 (${info.width}×${info.height} · 띠 배너로 보임)`;
  return '';
}

/* 학교마다 **두 글 이상**에서 본 그림 주소 = 공통 그림(로고·배너·기본 공유 그림) — 사진이 아니다.
   seen: { 그림주소: [글 열쇠…] } (장부 srcSeen[학교]) */
export function repeatedSrcs(seen) {
  const out = new Set();
  for (const [src, keys] of Object.entries(seen || {})) if (new Set(keys).size >= 2) out.add(src);
  return out;
}

/* 카드가 그릴 썸네일 경로인가 — 로봇이 만든 해시 이름만(그 밖의 값은 그리지 않는다 · 앱과 감사가 같은 꼴을 본다) */
export const isThumbPath = (p) => THUMB_RE.test(String(p || ''));

/* ── 장부 (collector/news-thumbs.json) ─────────────────────────────────────────────
   { posts: { 글열쇠: { at, school, file?, src?, from? } | { at, school, none } | { at, school, err, tries } },
     srcSeen: { 학교: { 그림주소: [글열쇠…] } } }
   ok(file)·none 은 다시 받지 않는다. err 는 하루 뒤 다시(최대 MAX_TRIES). 파일이 사라진 ok 는 다시 받는다. */
export const RETRY_DAYS = 1;
export const MAX_TRIES = 3;
export const LEDGER_KEEP_DAYS = 60;
export const emptyLedger = () => ({ posts: {}, srcSeen: {}, commonFiles: {} });

/* 관리자가 사진을 뺀 글인가 — 지금 열쇠 또는 **글 번호가 붙기 전의 주소 열쇠**(리뷰 12차: 나중에 규칙이 글 번호를 달면 열쇠가 바뀌어 뺀 사진이 돌아왔다).
   목록 표식 주소(#n-제목)는 같은 제목의 다른 글과 같아 주소 열쇠로 보지 않는다. */
export function optedOut(n, noThumb) {
  if (!noThumb || !noThumb.size) return false;
  if (noThumb.has(thumbKey(n))) return true;
  return !!(n && n.postId && !/#n-/.test(String(n.url || '')) && noThumb.has(`url:${urlKey(n.url)}`));
}

/* 그림의 색 몫 — QR 코드·글자뿐인 문서 그림 가르기 (리뷰 12차 · 2026-10-03 두 번째 실제 실행 84장을 눈으로 보고 정했다).
   🔴 정보량(엔트로피)으로 가르지 않는다 — 실측: 단색 디자인 행사 포스터(1.5)가 JPEG 로 저장한 QR(1.6~2.6)보다 낮아 포스터가 먼저 떨어졌다.
   🔴 작게 줄일 때 섞지 않는다(가장 가까운 점 · 160px) — 섞으면 QR 의 칸이 회색이 된다.
   rgb: 줄인 그림의 RGB 바이트(3바이트씩) → { black, white, colour } 몫(색 있음 = 채널 차 24 이상 · 그 밖에서 어두움 70 미만 / 밝음 190 넘음) */
export function monoParts(rgb) {
  const b = rgb || []; let bk = 0; let wh = 0; let col = 0; let n = 0;
  for (let i = 0; i + 2 < b.length; i += 3) {
    n += 1;
    const r = b[i]; const g = b[i + 1]; const bl = b[i + 2];
    if (Math.max(r, g, bl) - Math.min(r, g, bl) >= 24) { col += 1; continue; }
    const l = (r + g + bl) / 3;
    if (l < 70) bk += 1; else if (l > 190) wh += 1;
  }
  return n ? { black: bk / n, white: wh / n, colour: col / n } : { black: 0, white: 0, colour: 0 };
}
/* QR — 검정·흰색이 둘 다 넉넉하고 그 둘이 거의 전부. 실측: QR 합 90~100% / 사진 합 7~79%(밤 사진 검정 77%) — 첫 기준 95% 는 전남 QR(검정 29·흰 61)을 놓쳤다 */
export const looksLikeQr = (p) => !!(p && p.black >= 0.15 && p.white >= 0.15 && p.black + p.white >= 0.88);
/* 글자뿐인 문서 그림(공문·표를 그림으로 붙인 것) — 흰 바탕 80% 이상 · 색 8% 미만. 카드 72px 에서 회색 얼룩일 뿐 사진이 아니다.
   실측 84장: 문서 14장이 흰 80~96% · 색 0~7% / 연한 행사 포스터(동국 학습상담·헌혈버스)는 색 8% 이상이라 산다 */
export const looksLikeTextPage = (p) => !!(p && p.white >= 0.8 && p.colour < 0.08);

/* 글 화면이 정말 그 글인가 — 제목의 한 토막(앞·가운데·뒤 10자 중 하나)이 화면 글자에 있어야 한다 (두 번째 실제 실행: 서버 오류 화면의 「서버 에러 발생」 그림이 썸네일이 됐다).
   제목 앞 번호(「9 2026학년도…」)·꼬리표 차이를 견디려고 토막 셋 중 하나만 맞으면 된다. 짧은 제목(6자 미만)은 대조하지 않는다. */
export function pageHasTitle(text, title) {
  const flat = (s) => String(s || '').replace(/[\s\p{P}\p{S}]+/gu, '');
  const strip = (s) => String(s || '').replace(/<script\b[\s\S]*?<\/script\b[^>]*>|<style\b[\s\S]*?<\/style\b[^>]*>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/&[a-z#0-9]+;/gi, ' ');
  /* 제목은 두 가지로 대조한다(하나라도 맞으면 그 글 화면) — ① 글자 그대로: 「<HUFS 사회봉사단>」의 꺾쇠는 글자다(꼬리표로 보고 지워 진짜 글 화면을 오류 화면으로 봤다 · 2026-12-02 한국외대)
     ② 꼬리표처럼 생긴 것을 걷은 것(예전 판): JSON 글 화면은 꺾쇠를 그대로 두어 화면 쪽에서도 걷히고, 「<공지>」 같은 목록 머리는 글 화면에 없다.
     걷은 제목이 6자 미만이면(짧은 제목) 대조하지 않는다(예전 그대로) */
  const stripped = flat(strip(title)).replace(/^\d+/, '');
  if (stripped.length < 6) return true;
  const page = flat(strip(text));
  const seg = (core) => { const w = Math.min(10, core.length); const mid = Math.max(0, Math.floor(core.length / 2) - Math.floor(w / 2)); return [core.slice(0, w), core.slice(mid, mid + w), core.slice(-w)]; };
  return [...seg(flat(title).replace(/^\d+/, '')), ...seg(stripped)].some((x) => x && page.includes(x));
}

/* 제목 대조 판(pageHasTitle) — 판이 오르면 「제목이 없음」으로 멈춘 글을 한 번 다시 본다(운영 원칙 7 소급 · 장부 맨 위 titleCheckV 로 한 번만).
   v2(2026-12-02): 제목 속 꺾쇠를 글자로 본다 — 한국외대 「<…>」 제목 소식 글이 세 번 실패로 멈춰 사진·요약이 영영 안 붙고 있었다(리뷰 12-02).
   소식 사진·소식 요약·활동 포스터 세 로봇이 장부를 읽은 뒤 부른다 */
export const TITLE_CHECK_V = 2;
export function retryTitleMisses(ledger) {
  if (!ledger || (ledger.titleCheckV || 1) >= TITLE_CHECK_V) return 0;
  let n = 0;
  for (const e of Object.values(ledger.posts || {})) if (e && e.err && /제목이 없음/.test(e.err)) { e.tries = 0; n += 1; }
  ledger.titleCheckV = TITLE_CHECK_V;
  return n;
}
const dayDiff = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 86400000);

/* 이번 실행에 사진을 찾아볼 글 — 숨김·사진 빼기(noThumb)는 건너뛰고, 새 글부터, 학교마다 돌아가며(한 학교를 몰아치지 않게) perSchool 까지 */
export function planQueue(items, ledger, opts = {}) {
  const today = opts.today; const per = opts.perSchool ?? 6;
  const noThumb = opts.noThumb || new Set(); const exists = opts.fileExists || (() => true);
  const want = [];
  const grow = [];   // 키우기 — 옛 크기(side 없음 = 240)로 받은 사진을 지금 크기로 다시 받는다 · 새 글 다음 차례 · 실패하면 옛 사진을 그대로 둔다
  for (const n of items) {
    if (!n || !n.url || !n.school || n.hidden) continue;
    const k = thumbKey(n);
    if (optedOut(n, noThumb)) continue;
    const e = ledger.posts[k];
    if (e && e.file && exists(e.file)) {
      if ((e.side || 240) < THUMB_SIDE && !(e.growAt && today && dayDiff(e.growAt, today) < RETRY_DAYS) && (e.growTries || 0) < MAX_TRIES) grow.push(n);
      continue;
    }
    if (e && e.none) continue;
    if (e && e.err && ((e.tries || 1) >= MAX_TRIES || (today && dayDiff(e.at, today) < RETRY_DAYS))) continue;
    want.push(n);
  }
  want.sort((a, b) => String(b.foundAt || '').localeCompare(String(a.foundAt || '')) || String(b.postedAt || '').localeCompare(String(a.postedAt || '')));
  const roundRobin = (list) => {
    const bySchool = new Map();
    for (const n of list) { if (!bySchool.has(n.school)) bySchool.set(n.school, []); const l = bySchool.get(n.school); if (l.length < per) l.push(n); }
    const lanes = [...bySchool.values()]; const out = [];
    for (let i = 0; lanes.some((l) => i < l.length); i += 1) for (const l of lanes) if (i < l.length) out.push(l[i]);
    return out;
  };
  grow.sort((a, b) => String(b.foundAt || '').localeCompare(String(a.foundAt || '')) || String(b.postedAt || '').localeCompare(String(a.postedAt || '')));
  const out = roundRobin(want);
  /* 키우기는 새 글 뒤에 — 학교마다 새 글과 합쳐 per 를 넘지 않게(한 학교를 몰아치지 않는 규칙 그대로) */
  const used = new Map(); for (const n of out) used.set(n.school, (used.get(n.school) || 0) + 1);
  return out.concat(roundRobin(grow.filter((n) => (used.get(n.school) || 0) < per)).filter((n) => { const c = (used.get(n.school) || 0); if (c >= per) return false; used.set(n.school, c + 1); return true; }).map((n) => ({ ...n, grow: true })));
}

/* 글 화면에서 본 그림 주소를 학교별로 센다 — 두 글 이상에서 보면 공통 그림 */
export function recordPage(ledger, school, key, srcs) {
  const m = (ledger.srcSeen[school] ||= {});
  for (const s of new Set(srcs || [])) { const l = (m[s] ||= []); if (!l.includes(key) && l.length < 3) l.push(key); }
}
export const blockedFor = (ledger, school) => repeatedSrcs(ledger.srcSeen[school]);

/* **줄인 그림이 같은 파일**(바이트 해시가 같다)인 글이 한 학교에 둘이면 그것도 공통 그림이다 (리뷰 12차) — 주소가 달라도
   (CDN 주소·요청마다 바뀌는 꼬리) 같은 그림이면 같은 파일 이름이 나온다. commonFiles[학교] 에 적어 두고 다시 쓰지 않는다. */
export const isCommonFile = (ledger, school, file) => !!(ledger.commonFiles && (ledger.commonFiles[school] || []).includes(file));
export function markCommonFile(ledger, school, file) {
  const l = ((ledger.commonFiles ||= {})[school] ||= []);
  if (!l.includes(file)) l.push(file);
}
/* 이 학교에서 file 을 이미 쓰는 다른 글이 있나 */
export const fileTwins = (ledger, school, file, key) => Object.entries(ledger.posts).filter(([k, e]) => k !== key && e.school === school && e.file === file).map(([k]) => k);

/* 공통 그림으로 드러난 것을 이미 썸네일로 받은 글 — 장부에서 지워 다시 찾게 한다(되돌린 열쇠 목록) */
export function revokeRepeated(ledger, school) {
  const bad = blockedFor(ledger, school); const out = [];
  for (const [k, e] of Object.entries(ledger.posts)) if (e.school === school && e.file && (bad.has(e.src) || isCommonFile(ledger, school, e.file))) { delete ledger.posts[k]; out.push(k); }
  return out;
}

/* 소급 — 장부를 실린 글 전부에 다시 입힌다(병합·합치기가 thumb 칸을 떨어뜨려도 다음 실행이 되살린다 · 사진 빼기는 지운다).
   docs: [{ doc: { items } }] · 바뀐 글 수를 돌려준다 */
export function applyThumbs(docs, ledger, opts = {}) {
  const noThumb = opts.noThumb || new Set(); const exists = opts.fileExists || (() => true);
  let changed = 0;
  for (const d of docs) {
    d.changed = d.changed || false;
    for (const n of d.doc.items || []) {
      const k = thumbKey(n); const e = ledger.posts[k];
      const want = e && e.file && isThumbPath(e.file) && !optedOut(n, noThumb) && exists(e.file) && !isCommonFile(ledger, n.school, e.file) ? e.file : undefined;
      if (n.thumb === want) continue;
      if (want) n.thumb = want; else delete n.thumb;
      d.changed = true; changed += 1;
    }
  }
  return changed;
}

/* 장부 다듬기 — 실린 글이 아닌 열쇠는 LEDGER_KEEP_DAYS 뒤 지운다. 그림 주소 셈은 실린 글 것만 남기되, 공통 그림(두 글 이상)은 막는 목록으로 남긴다 */
export function pruneLedger(ledger, liveKeys, today) {
  for (const [k, e] of Object.entries(ledger.posts)) if (!liveKeys.has(k) && today && dayDiff(e.at, today) > LEDGER_KEEP_DAYS) delete ledger.posts[k];
  for (const [school, m] of Object.entries(ledger.srcSeen)) {
    for (const [src, keys] of Object.entries(m)) {
      if (new Set(keys).size >= 2) { m[src] = [...new Set(keys)].slice(0, 2); continue; }
      const kept = keys.filter((k) => liveKeys.has(k));
      if (kept.length) m[src] = kept; else delete m[src];
    }
    if (!Object.keys(m).length) delete ledger.srcSeen[school];
  }
  /* 공통 파일 목록은 막는 목록이라 남긴다(학교당 짧다) */
  ledger.commonFiles ||= {};
}
