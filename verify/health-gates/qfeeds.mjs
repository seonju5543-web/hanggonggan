/* 「로봇·도구 점검 관문」 qfeeds 묶음 — 소식·재단·대외활동 글 품질 (2026-10-05 대대적 점검)
   잰다:
     ① 미래 게시일 (news-1): 아주대 「어학졸업인증 …(~2027.1.22)」이 게시일 2027-01-22 로 실려 홈 소식 띠 맨 앞에 붙어 있었다 —
        발행이 새 글·실린 글 구분 없이 오늘보다 뒤인 게시일을 비운다(news-kind.mjs clearFuturePosted · newsFloor 앞)
     ② 재단 새 공고 — 마감 지난 글 (collect-09 · api-01 · app2-F6): 송파 상반기 06-24·음성 09-18 이 몇 달 떠 있었다 —
        마감 다음 날까지만(CLOSED_KEEP_DAYS 와 같은 뜻) · 제목 머리 [마감] 표식 · 마감 칸 없는 옛 글은 원문 기간 줄에서 같은 판독기로 채운다 ·
        회차가 둘 이상인 기간 줄은 마지막 회차의 끝으로(마감 칸이 없어도 · 줄 끝에서 잘린 끝은 그 글자로 가능한 가장 늦은 날 · 달도 못 읽으면 안 지운다 ·
        마감 칸은 채우지 않는다 · 날짜 하나뿐인 발표·면접 단계는 회차가 아니다 · feeds-R2 · 리뷰 2026-10-11) ·
        소급 도구(tools/refilter-feeds.mjs)는 임시 폴더에서 진짜로 돌린다
     ③ 합집합 병합기 (app2-F7): .gitattributes 에 merge=jsonunion 이라 적은 파일마다 **병합기를 진짜로 돌려** 규칙이 있는지 본다 ·
        활동 피드는 학교 없는 글을 상한으로 자르지 않는다 · 재단 피드는 합친 뒤 발행 거름을 다시 건다(로봇이 뺀 지난 글을 되살리지 않는다) ·
        seen-activities 는 이른 날짜
     ④ 활동 자격 (api-06): 납작한 표의 `대상연령 : 만 20세 이상 ~ 만 39세 이하, 만 40세 이상` 이 범위 하나로 읽혀 45세가 미달(틀린 미달) ·
        개인정보 처리 안내문이 자격 자리에 — activity-excerpts.mjs eligLineOk 한 곳 · 실린 글 sanitizeElig · 브라우저 장부 mergeBrowserResults
     ⑤ 뺀 게시판의 소식 (news-4): 경북 boardUrl 을 포토뉴스 → 학사공지로 바꾼 뒤 포토뉴스 글이 바닥 4건 자리에 남았다 —
        새 글에 게시판 열쇠(src) · 이번에 본 글은 열쇠를 고쳐 단다 · 지금 출처에 없는 게시판의 글은 발행에서 뺀다(news-board-rules.mjs dropRetiredBoards) ·
        진짜 소식 로봇을 임시 폴더에서 예산 0(게시판을 안 두드린다)으로 돌려 발행만 잰다
     ⑥ 합격·선발 결과 글 (news-12): 「최종 합격자 알림」·「선발 결과 안내」·「선정 결과」·「최종 결과 발표」 6건이 소식으로 실렸다 — news-kind.mjs NOT_NEWS
     ⑦ 소식 장부 정리 (news-13): seen-news.json 이 지우는 곳 없이 하루 70~80 열쇠씩 자랐다 — news-kind.mjs pruneSeen(90일 · 실린 글·다시 본 글 · 읽은 게시판만) ·
        진짜 소식 로봇을 이 컴퓨터 안의 가짜 게시판(127.0.0.1)으로 돌려 ⑤ 의 열쇠 달기와 같이 잰다
     ⑧ 재단 게시판 찾기 로봇의 실패 이유 (api-10): '홈페이지 못 엶 (fetch failed)' 28곳이 무엇 때문인지 몰랐다 — fetch-board.mjs netReason 을 불러 쓴다
     ⑨ 활동 상한 (api-11): foundAt 순으로 잘라 오래 열린 API 글이 잘렸다 '새 글'로 돌아올 수 있었다 — open-api-map.mjs actKeepDate · capActivities
     ⑩ 소식 썸네일 sharp 판 고정 (news-11) — collect-news.yml
     ⑪ 공공 API 서버 묶음 (api-08): 공공데이터포털 장애의 재시도 쉼이 6분 예산 하나를 먹어 멀쩡한 온통청년까지 ❌ 가 될 수 있었다 —
        서버 묶음끼리 동시에 · 묶음 안 차례 · 결과는 API_SOURCES 순서(open-api-map.mjs runSourceGroups) · 진짜 로봇을 열쇠 없이 임시 폴더에서
     ⑫ robots.txt 를 누가 묻나 (api-13 · 지금 정책 유지): 대외활동·재단 출처는 학교 사이트라도 지키고 학교 장학·소식 게시판은 묻지 않는다 — 머리말과 배선이 같은지
     ⑬ 같은 이름 다른 소식 (feeds-R1): 항공대 「대학 캠퍼스 방송 촬영 안내」 9-30·10-07 두 글이 제목 소급(폭 없는 공백 제거) 뒤 제목 열쇠 하나로 합쳐져 옛 글이 지워졌다 —
        news-board-rules.mjs newsDistinct 한 곳(진짜 주소 둘이 다른 글을 가리키고 게시일도 다르면 다른 글 · 휘발 값만 다르면 같은 글) · 진짜 소식 로봇(예산 0)과 git 병합기를 돌려 잰다 ·
        반대쪽(리뷰 2026-10-11): 이화 상세 주소의 목록 상태 값 no= 는 같은 글에서도 실행마다 바뀐다 — 게시일이 같으면 주소가 달라도 한 건(두 벌로 실려 옛 글 10건을 밀어냈다)
   🔴 표본(고정 예시)만 잰다 — data/·collector/ 장부를 읽어 단정하지 말 것(verify/health-gates.mjs 머리말). */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { spawnSync, spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { stripComments, stripYamlComments, cleanEnv } from './gate.mjs';
import { sandbox } from './bodies.mjs';
import { clearFuturePosted, newsFloor, isNewsRow, pruneSeen, SEEN_KEEP_DAYS } from '../../collector/news-kind.mjs';
import { activityKind } from '../../collector/activity-kind.mjs';
import { isAttachmentEntry } from '../../collector/attachment-link.mjs';
import { dropReason as extDropReason, fillDeadlineFromHint, tidyExternal } from '../../collector/external-clean.mjs';
import { activityDetails, eligLineOk, sanitizeElig } from '../../collector/activity-excerpts.mjs';
import { boardKey, dropRetiredBoards, newsDistinct, collapseSamePost } from '../../collector/news-board-rules.mjs';
import { urlKey, dedupeNotices } from '../../collector/url-key.mjs';
import { netReason } from '../../collector/fetch-board.mjs';
import { actKeepDate, capActivities, runSourceGroups, API_SOURCES } from '../../collector/open-api-map.mjs';

const require = createRequire(import.meta.url);
const src = (root, rel) => stripComments(fs.readFileSync(new URL(rel, root), 'utf8'));
/* a 가 b 보다 앞에 있다(둘 다 있어야 참) */
const before = (s, a, b) => { const i = s.indexOf(a); const j = s.indexOf(b); return i >= 0 && j >= 0 && i < j; };

export default async function qfeeds(eq, ctx) {
  const root = ctx.root;
  const newsSrc = src(root, 'collector/collect-news.mjs');
  const collectSrc = src(root, 'collector/collect.mjs');

  /* ── ① 미래 게시일 ── */
  {
    const items = [{ postedAt: '2027-01-22', foundAt: '2026-10-01' }, { postedAt: '2026-10-04', foundAt: '2026-10-02' }, { foundAt: '2026-10-03' }];
    const n = clearFuturePosted(items, '2026-10-04');
    eq('① 오늘보다 뒤인 게시일만 비운다 — 오늘 글·게시일 없는 글은 그대로 · 지운 개수',
      [n, items.map((i) => i.postedAt || '-')], [1, ['-', '2026-10-04', '-']]);
    /* 같은 학교 글 다섯 — 미래 게시일 글이 바닥 4건의 '게시일 1위'로 남지 않는다 */
    const mk = () => [
      { school: '가대학교', title: '어학졸업인증 (~2027.1.22)', postedAt: '2027-01-22', foundAt: '2026-08-20' },
      { school: '가대학교', title: 'b', postedAt: '2026-10-03', foundAt: '2026-10-03' },
      { school: '가대학교', title: 'c', postedAt: '2026-10-02', foundAt: '2026-10-02' },
      { school: '가대학교', title: 'd', postedAt: '2026-10-01', foundAt: '2026-10-01' },
      { school: '가대학교', title: 'e', postedAt: '2026-09-30', foundAt: '2026-09-30' },
    ];
    const raw = mk();
    const keptRaw = [...newsFloor(raw, 4)].map((i) => i.title);
    const fixed = mk();
    clearFuturePosted(fixed, '2026-10-04');
    const kept = [...newsFloor(fixed, 4)].map((i) => i.title);
    eq('  (대조) 비우지 않으면 미래 게시일 글이 바닥 4건 첫째로 남는다', keptRaw[0], '어학졸업인증 (~2027.1.22)');
    eq('  비운 뒤엔 바닥 4건이 진짜 최근 글 넷이다 (미래 글은 수집일 08-20 로 맨 뒤)', kept, ['b', 'c', 'd', 'e']);
    eq('  소식 로봇이 발행 때 newsFloor 보다 먼저 KST 날짜로 부른다',
      before(newsSrc, 'clearFuturePosted(all, todayStr())', 'newsFloor(all'), true);
  }

  /* ── ② 재단 새 공고 — 마감 지난 글 ── */
  {
    const T = '2026-10-04';
    const D = (o) => extDropReason(tidyExternal(o), T);
    eq('② 마감이 이틀 넘게 지난 재단 글은 뺀다 · 이유 글자에 숫자가 없다(집계가 옛 글로 뭉치지 않게)',
      D({ title: '2026년 군민평생 장학생 선발 공고', deadline: '2026-09-18' }), '마감 지남');
    eq('  마감 다음 날까지는 남긴다 (CLOSED_KEEP_DAYS) · 남은 마감 · 마감 모름',
      [D({ title: '2026년 하반기 송파구인재육성장학재단 장학생 선발 공고', deadline: '2026-10-03' }),
        D({ title: '2026년 하반기 송파구인재육성장학재단 장학생 선발 공고', deadline: '2026-10-10' }),
        D({ title: '2026년 하반기 송파구인재육성장학재단 장학생 선발 공고' })], [null, null, null]);
    eq('  제목 머리 마감 표식은 뺀다 · [마감임박] 은 남긴다',
      [!!D({ title: "[마감] '원거리 진학 대학생 주거 장학금' 대상자 모집" }), !!D({ title: '(모집마감) 2026 장학생 모집' }), D({ title: '[마감임박] 2026 장학생 모집 공고' })],
      [true, true, null]);
    const fake = (t) => (/9\.\s*18/.test(t) ? '2026-09-18' : null);
    const a = { title: 'x', deadlineHint: '신청기간 : 2026. 8. 31.(월) ～ 9. 18.(금)' };
    const b = { title: 'y', deadline: '2026-10-30', deadlineHint: '신청기간 : 2026. 8. 31.(월) ～ 9. 18.(금)' };
    const c = { title: 'z', deadlineHint: '문의 : 장학팀' };
    eq('  마감 칸 없는 옛 글은 원문 기간 줄에서 채운다 · 이미 있는 마감·못 읽는 줄은 그대로',
      [fillDeadlineFromHint(a, fake), a.deadline, fillDeadlineFromHint(b, fake), b.deadline, fillDeadlineFromHint(c, fake), c.deadline || null],
      [true, '2026-09-18', false, '2026-10-30', false, null]);
    eq('  수집 로봇이 발행 때 거름(map(tidyExternal)) 앞에서 수집과 같은 판독기로 채운다',
      before(collectSrc, 'fillDeadlineFromHint(n, (t) => activityExcerpts(t).deadline)', 'ext.items = ext.items.map(tidyExternal)'), true);

    /* 회차가 둘 이상인 기간 줄 (feeds-R2) — 마감 칸은 판독기가 읽은 1차 끝(09-15 · 10-05)이다. 마지막 회차의 끝으로 본다 */
    const R2 = '신청기간: 1차 2026. 9. 1. ~ 9. 15. / 2차 2026. 10. 1. ~ 10. 31.';
    const R2b = '접수기간 - 1차(6종) : 2026. 10. 1.(화) ~ 10. 5.(금) 18:00 - 2차(3종) : 2026. 10. 13.(월) ~ 10. 30.(금)';
    const PAST = '접수기간 - 1차 : 2026. 3. 3.(화) ~ 3. 20.(금) - 2차 : 2026. 3. 23.(월) ~ 4. 3.(금)';
    const CUT = '접수기간 - 1차(6종) : 2026. 3. 3.(화) ~ 3. 20.(금) 18:00 - 2차(3종) : 2026. 3. 23.(월) ~ 3.';
    const G = (deadline, deadlineHint, today = T) => extDropReason(tidyExternal({ title: '2026년 장학생 선발 공고', deadline, deadlineHint }), today);
    eq('  회차 둘 — 1차가 지나도 2차가 열려 있으면 남긴다 · 회차가 모두 지나면 뺀다 · 2차 끝 다음 날까지는 남긴다',
      [G('2026-09-15', R2), G('2026-10-05', R2b, '2026-10-12'), G('2026-03-20', PAST), G('2026-09-15', R2, '2026-11-02'), G('2026-09-15', R2, '2026-11-01')],
      [null, null, '마감 지남', '마감 지남', null]);
    /* 줄 끝(80자)에서 잘린 끝 날짜 (리뷰 2026-10-11) — 김해 상반기 `… 2차(3종) : 2026. 3. 23.(월) ~ 3.` 은 마감 칸 없이 실려 있었다.
       못 읽는다고 남기면 3월 공고가 수집일 60일까지 홈에 뜬다 → 그 글자로 가능한 가장 늦은 날(상한)로 판정한다 */
    const OPEN = (tail) => `접수기간 - 1차 : 2026. 9. 1.(화) ~ 9. 15.(화) - 2차 : 2026. 9. 28.(월)${tail}`;
    eq('  잘린 끝은 상한으로 — 「~ 3.」은 3월 말일까지라 회차가 모두 지났다(마감 칸이 없어도 뺀다) · 「~ 2026.10.2」는 10-29 까지(다음 날까지 남기고 그 뒤 뺀다)',
      [G('2026-03-20', CUT), G(undefined, CUT), G('2026-09-15', OPEN(' ~ 2026.10.2'), '2026-10-30'), G('2026-09-15', OPEN(' ~ 2026.10.2'), '2026-10-31')],
      ['마감 지남', '마감 지남', null, '마감 지남']);
    eq('  2차가 아직 열려 있는데 끝이 잘렸으면 남긴다 — 「~ 10.」(10월 말일까지) · 「~ 10. 2」(10-29) · 달을 못 읽는 「~」·「~ 1」 · 「~」 앞에서 잘린 칸',
      [G('2026-09-15', OPEN(' ~ 10.')), G('2026-09-15', OPEN(' ~ 10. 2')), G('2026-09-15', OPEN(' ~')), G('2026-09-15', OPEN(' ~ 1')), G('2026-09-15', OPEN(''))],
      [null, null, null, null, null]);
    /* 날짜가 딸린 선발 단계 (리뷰 2026-10-11) — 발표·면접은 날짜 하나뿐이라 접수 회차가 아니다. 세면 끝을 못 읽어 영영 안 지웠다 */
    const STAGE1 = '신청기간: 2026. 9. 1.(월) ~ 9. 15.(월) 1차 서류심사 결과발표: 9. 22. 2차 면접: 9. 26.';
    const STAGE2 = '접수: 2026. 9. 1. ~ 9. 15. / 1차 발표: 9. 20. / 2차 면접: 9. 25.';
    eq('  날짜 없는 「1차 서류전형 > 2차 면접」 · 날짜 하나뿐인 「1차 … 결과발표: 9. 22. 2차 면접: 9. 26.」·「1차 발표 / 2차 면접」은 회차 줄이 아니다(마감 칸으로 뺀다)',
      [G('2026-09-18', '접수 기간 : 2026. 9. 1. ~ 9. 18. 선발 방법 : 1차 서류전형 > 2차 면접'), G('2026-09-15', STAGE1), G('2026-09-15', STAGE2)],
      ['마감 지남', '마감 지남', '마감 지남']);
    const cut = { title: 'k', deadlineHint: CUT };
    eq('  회차가 둘 이상인 줄은 마감 칸을 채우지 않는다(판독기가 1차 끝을 읽어 학생 화면에 「마감」으로 보인다)',
      [fillDeadlineFromHint(cut, () => '2026-03-20'), 'deadline' in cut], [false, false]);

    /* 소급 도구(tools/refilter-feeds.mjs)를 임시 폴더에서 진짜로 돌린다 — 날짜는 오늘과 상관없게(2020·2099) */
    const sb = sandbox(root, 'hdj-qfeeds-refilter-');
    try {
      sb.write('tools/refilter-feeds.mjs', fs.readFileSync(new URL('tools/refilter-feeds.mjs', root)));
      sb.write('collector/extracted/notices-text.json', []);   // 마감 판독기(extract-excerpts.mjs)가 불러올 때 읽는 두 파일 — 빈 표본
      sb.write('data/registered.json', { items: [] });
      const EXT = { updatedAt: '2026-10-01', items: [
        { title: '군민평생 장학생 선발 공고', url: 'https://a.example.or.kr/1', host: '음성군장학회', deadline: '2020-09-18' },
        { title: '영동군민장학생 선발 알림', url: 'https://a.example.or.kr/2', host: '영동군', deadlineHint: '신청기간 : 2020. 8. 31.(월) ～ 2020. 9. 18.(금)' },
        { title: "[마감] '원거리 진학 대학생 주거 장학금' 대상자 모집", url: 'https://a.example.or.kr/3', host: '고속도로장학재단' },
        { title: '하반기 장학생 선발 공고', url: 'https://a.example.or.kr/4', host: '송파구', deadline: '2099-12-31' },
        { title: '상반기 장학생 선발 공고', url: 'https://a.example.or.kr/5', host: '김해시', deadlineHint: '접수기간 - 1차(6종) : 2020. 3. 3.(화) ~ 3. 20.(금) 18:00 - 2차(3종) : 2020. 3. 23.(월) ~ 3.' },
        { title: '상반기 장학생 선발 공고', url: 'https://a.example.or.kr/6', host: '김해시', deadlineHint: '접수기간 - 1차(6종) : 2099. 3. 3.(화) ~ 3. 20.(금) 18:00 - 2차(3종) : 2099. 3. 23.(월) ~ 3.' },
      ] };
      sb.write('data/external.json', JSON.stringify(EXT, null, 1));
      const dry = sb.run('tools/refilter-feeds.mjs');
      const unchanged = sb.read('data/external.json') === JSON.stringify(EXT, null, 1);
      const w = sb.run('tools/refilter-feeds.mjs', ['--write']);
      const out = sb.json('data/external.json');
      eq('  [소급 도구] 보기만 하면 안 쓴다 · --write 면 마감 지남(칸·기간 줄 · 잘린 회차 줄)·마감 표식을 빼고 열린 글만(회차 줄엔 마감 칸을 안 채운다) · 로봇과 같은 저장 꼴',
        [dry.status, unchanged, w.status, (out?.items || []).map((n) => n.url.slice(-1)), (out?.items || []).find((n) => n.url.endsWith('/6'))?.deadline ?? null,
          sb.read('data/external.json') === JSON.stringify(out, null, 1)],
        [0, true, 0, ['4', '6'], null, true]);
    } finally { sb.done(); }
  }

  /* ── ③ 합집합 병합기 ── */
  {
    const merger = fileURLToPath(new URL('tools/merge-json-union.mjs', root));
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hdj-qfeeds-merge-'));
    /* 병합 도구가 불리는 꼴 그대로: base ours theirs <경로> — ours 에 결과를 쓴다 */
    const merge = (rel, base, ours, theirs) => {
      const f = (n, x) => { const p = path.join(dir, n); fs.writeFileSync(p, JSON.stringify(x, null, 1)); return p; };
      const o = f('o.json', ours);
      const r = spawnSync(process.execPath, [merger, f('b.json', base), o, f('t.json', theirs), rel], { encoding: 'utf8', env: cleanEnv() });
      let out = null;
      try { out = JSON.parse(fs.readFileSync(o, 'utf8')); } catch { /* 못 읽음 */ }
      return { status: r.status, err: r.stderr || '', out };
    };
    try {
      const ga = fs.readFileSync(new URL('.gitattributes', root), 'utf8');
      const declared = [...ga.matchAll(/^(\S+)\s+merge=jsonunion\b/gm)].map((m) => m[1].replace(/\*/g, 'x'));
      const bad = declared.map((rel) => [rel, merge(rel, {}, {}, {})]).filter(([, r]) => r.status !== 0 || /규칙 없는 파일/.test(r.err))
        .map(([rel, r]) => `${rel} (종료 ${r.status})`);
      eq(`③ 합집합이라 적은 파일(${declared.length}개)마다 병합기를 돌리면 합친다 — 규칙 없는 파일이 없다`, [declared.length >= 10, bad], [true, []]);

      const nat = (side, n) => Array.from({ length: n }, (_, i) => ({ url: `https://act.example.kr/${side}/${i}`, title: `${side} 글 ${i}`, foundAt: `2026-10-0${1 + (i % 3)}` }));
      const acts = merge('data/activities.json', {}, { updatedAt: '2026-10-03', items: nat('a', 60) }, { updatedAt: '2026-10-04', items: nat('b', 60) });
      eq('  활동 피드 — 학교 없는 전국 글 60+60 을 합치면 120 (학교 열쇠 하나로 묶여 40건에 잘리지 않는다) · 날짜는 늦은 쪽',
        [acts.status, (acts.out?.items || []).length, acts.out?.updatedAt], [0, 120, '2026-10-04']);

      const ext = merge('data/external.json', {},
        { updatedAt: '2026-10-03', items: [{ url: 'https://e.example.or.kr/1', title: '하반기 장학생 선발 공고', host: '가재단', deadline: '2026-10-30' }] },
        { updatedAt: '2026-10-04', items: [
          { url: 'https://e.example.or.kr/2', title: '군민평생 장학생 선발 공고', host: '나장학회', deadline: '2026-09-18' },
          { url: 'https://e.example.or.kr/3', title: "[마감] '주거 장학금' 대상자 모집", host: '다재단' },
        ] });
      eq('  재단 피드 — 합친 뒤 발행 거름을 다시 건다: 마감 지난 글·[마감] 표식 글은 되살아나지 않고 열린 글은 남는다',
        [ext.status, (ext.out?.items || []).map((n) => n.url.slice(-1))], [0, ['1']]);

      const seen = merge('collector/seen-activities.json', {}, { 'https://x/1': '2026-10-01' }, { 'https://x/1': '2026-10-03', 'https://x/2': '2026-10-04' });
      eq('  seen-activities — 같은 열쇠는 이른 날짜를 남긴다(늦은 날짜면 같은 글을 새 글로 다시 담는다)',
        [seen.status, seen.out], [0, { 'https://x/1': '2026-10-01', 'https://x/2': '2026-10-04' }]);
    } finally { fs.rmSync(dir, { recursive: true, force: true }); }
  }

  /* ── ④ 활동 자격 — 여러 갈래 나이·개인정보 안내문 ── */
  {
    const T = '2026년 테스트 교육 참가자 모집 공고';
    const body = (age) => [T, '대상', '대학생, 일반인', '대상연령', age].join('\n');
    const many = activityDetails(body('만 20세 이상 ~ 만 39세 이하, 만 40세 이상'), T).eligibilityLines;
    const one = activityDetails(body('만 19세 이상 ~ 만 34세 이하'), T).eligibilityLines;
    eq('④ 납작한 표의 여러 갈래 나이 줄은 자격 줄로 쓰지 않는다(틀린 미달) · 대상 줄은 남는다 · 갈래 하나면 남는다(대조)',
      [many.some((l) => /대상연령/.test(l)), many.includes('대상 : 대학생, 일반인'), one.some((l) => /대상연령 : 만 19세 이상 ~ 만 34세 이하/.test(l))], [false, true, true]);
    const PRIV = '신청 시 요청하는 정보(개인정보포함)는 사업운영기관에서 관리되오니 이점 반드시 유의하여 주시기 바랍니다.';
    const AGES = '대상연령 : 만 20세 이상 ~ 만 39세 이하, 만 40세 이상';
    eq('  eligLineOk — 개인정보 안내문·여러 갈래 나이는 아니다 · 자격 이름표 줄·갈래 하나 나이는 맞다',
      [eligLineOk(PRIV), eligLineOk(AGES), eligLineOk('참가자격 : 만 19~34세 대한민국 국민'), eligLineOk('○ 연령 : 만 19세 이상')], [false, false, true, true]);
    /* 이미 실린 글 — 발행 때 같은 거름 · 사람이 넣은 줄은 그대로 · 비면 칸과 출처 표식을 지운다 */
    const a = { eligibilityLines: [PRIV, AGES, '대상 : 대학생'], eligibilityFrom: '브라우저 본문' };
    const b = { eligibilityLines: [PRIV], eligibilityFrom: '브라우저 본문' };
    const c = { eligibilityLines: [AGES], eligibilityFrom: '관리자 2026-10-05' };
    eq('  sanitizeElig — 실린 글을 거른다 · 비면 칸·출처 표식을 지운다 · 관리자 줄은 건드리지 않는다',
      [sanitizeElig(a), a.eligibilityLines, sanitizeElig(b), 'eligibilityLines' in b, 'eligibilityFrom' in b, sanitizeElig(c), c.eligibilityLines],
      [true, ['대상 : 대학생'], true, false, false, false, [AGES]]);
    /* 브라우저 장부에 이미 적힌 옛 줄도 합칠 때 거른다 — 남는 줄이 없으면 합치지 않는다 */
    const prevLib = process.env.ACTIVITY_DOCS_AS_LIB;
    process.env.ACTIVITY_DOCS_AS_LIB = '1';   // 본편이 돌지 않게(불러오는 순간 data/activities.json 을 고친다)
    const AD = await import('../../collector/activity-docs.mjs');
    if (prevLib === undefined) delete process.env.ACTIVITY_DOCS_AS_LIB; else process.env.ACTIVITY_DOCS_AS_LIB = prevLib;
    const acts = { items: [{ url: 'u', title: 't' }, { url: 'v', title: 's' }] };
    const got = AD.mergeBrowserResults(acts, { u: { lines: [PRIV, AGES, '대상 : 대학생'], from: '브라우저 본문' }, v: { lines: [PRIV], from: '브라우저 본문' } });
    eq('  mergeBrowserResults — 장부의 옛 줄도 거른다 · 다 걸러지면 합치지 않는다',
      [got, acts.items[0].eligibilityLines, 'eligibilityLines' in acts.items[1]], [1, ['대상 : 대학생'], false]);
    eq('  수집 로봇이 발행 때 실린 글 전부에 sanitizeElig 를 건다', /acts\.items\.forEach\(sanitizeElig\)/.test(collectSrc), true);

    /* 소급 도구 — 활동 피드도 같은 함수로 */
    const sb = sandbox(root, 'hdj-qfeeds-refilter-act-');
    try {
      sb.write('tools/refilter-feeds.mjs', fs.readFileSync(new URL('tools/refilter-feeds.mjs', root)));
      sb.write('collector/extracted/notices-text.json', []);
      sb.write('data/registered.json', { items: [] });
      sb.write('data/external.json', JSON.stringify({ updatedAt: '2026-10-01', items: [] }, null, 1));
      const ACTS = { updatedAt: '2026-10-01', items: [{ url: 'https://k.example/1', title: 't', eligibilityLines: [AGES, '대상 : 대학생'] }, { url: 'https://k.example/2', title: 's', eligibilityLines: ['대상 : 청년'] }] };
      sb.write('data/activities.json', JSON.stringify(ACTS, null, 1));
      const w = sb.run('tools/refilter-feeds.mjs', ['--write']);
      const out = sb.json('data/activities.json');
      eq('  [소급 도구] 활동 피드 자격 줄도 같은 거름 · 로봇과 같은 저장 꼴',
        [w.status, (out?.items || []).map((n) => n.eligibilityLines), sb.read('data/activities.json') === JSON.stringify(out, null, 1)],
        [0, [['대상 : 대학생'], ['대상 : 청년']], true]);
    } finally { sb.done(); }
  }

  /* ── ⑤ 출처에서 뺀 게시판의 글은 다음 발행에서 빠진다 ── */
  {
    const A = 'https://ga.example.ac.kr/photo/list.do';
    const B = 'https://ga.example.ac.kr/notice/list.do';
    const live = new Map([['가대학교', new Set([boardKey(B)])]]);
    const items = [
      { school: '가대학교', url: 'https://ga.example.ac.kr/photo/view.do?no=1', title: '옛 게시판 글', src: boardKey(A) },
      { school: '가대학교', url: 'https://ga.example.ac.kr/notice/view.do?no=2', title: '지금 게시판 글', src: boardKey(B) },
      { school: '가대학교', url: 'https://ga.example.ac.kr/x/view.do?no=3', title: '열쇠 없는 옛 글' },
      { school: '가대학교', url: 'https://ga.example.ac.kr/photo/view.do?no=4', title: '두 게시판에 걸친 글', src: boardKey(A) },
    ];
    const seenNow = new Map([[urlKey('https://ga.example.ac.kr/photo/view.do?no=4'), boardKey(B)]]);
    const out = dropRetiredBoards(items, live, seenNow);
    eq('⑤ 옛 게시판 글은 빠진다 · 지금 게시판 글·열쇠 없는 옛 글은 남는다 · 이번에 지금 게시판 목록에서 다시 본 글은 열쇠를 고쳐 달고 남는다',
      [out.map((n) => n.title), items[3].src === boardKey(B)], [['지금 게시판 글', '열쇠 없는 옛 글', '두 게시판에 걸친 글'], true]);
    eq('  열쇠는 주소 대신 8자 · 주소 같음 규칙(canonUrl)을 따른다', [boardKey(B).length, boardKey(B) === boardKey(`${B}#top`)], [8, true]);
    eq('  소식 로봇 — 새 글에 열쇠를 달고 · 이번에 본 글은 열쇠를 고쳐 적고 · 발행에서 dropUnserved 뒤 · newsFloor 앞에 거른다',
      [/it\.src = boardKey\(s\.boardUrl\)/.test(newsSrc), /srcByUrl\.set\(urlKey\(i\.url\), boardKey\(s\.boardUrl\)\)/.test(newsSrc),
        before(newsSrc, 'all = dropUnserved(all)', 'dropRetiredBoards(all, liveBoards, srcByUrl)') && before(newsSrc, 'dropRetiredBoards(all, liveBoards, srcByUrl)', 'newsFloor(all')],
      [true, true, true]);

    /* 진짜 소식 로봇을 임시 폴더에서 — 예산 0 이라 게시판을 하나도 두드리지 않고 발행만 돈다(인터넷 없음).
       실려 있던 글: 뺀 게시판(A) 글 · 지금 게시판(B) 글 · 열쇠 없는 옛 글(앞날 게시일) */
    const sb = sandbox(root, 'hdj-qfeeds-news-');
    try {
      const SCHOOL = '경북대학교';
      const key = require('../../match-engine.js').noticeFileKey(SCHOOL);
      const today = new Date(Date.now() + 9 * 3600000).toISOString().slice(0, 10);
      const KA = 'https://www.knu.example.ac.kr/photo/list.do';
      const KB = 'https://www.knu.example.ac.kr/notice/list.do';
      sb.write('collector/news-sources.json', { sources: [{ school: SCHOOL, campus: '', boardUrl: KB }] });
      sb.write('collector/news-config.json', {});
      sb.write(`data/news/${key}.json`, { school: SCHOOL, updatedAt: today, items: [
        { school: SCHOOL, campus: '', url: 'https://www.knu.example.ac.kr/photo/view.do?no=1', title: '포토뉴스 합동소방훈련 실시', src: boardKey(KA), foundAt: today },
        { school: SCHOOL, campus: '', url: 'https://www.knu.example.ac.kr/notice/view.do?no=2', title: '2학기 수강신청 정정 안내', src: boardKey(KB), foundAt: today },
        { school: SCHOOL, campus: '', url: 'https://www.knu.example.ac.kr/x/view.do?no=3', title: '도서관 열람실 운영시간 변경 안내', foundAt: today, postedAt: '2099-01-22' },
      ] });
      const r = sb.run('collector/collect-news.mjs', [], { NEWS_BUDGET_MS: '0' });
      const doc = sb.json(`data/news/${key}.json`);
      const by = Object.fromEntries((doc?.items || []).map((n) => [n.url.slice(-1), n]));
      eq('  [소식 로봇 실행] 게시판을 안 두드리고 끝난다 · 뺀 게시판 글은 빠지고 지금 게시판·열쇠 없는 글은 남는다 · 앞날 게시일은 비운다',
        [r.status, Object.keys(by).sort(), by['3'] ? ('postedAt' in by['3']) : 'missing', /오늘보다 뒤인 게시일 1건/.test(sb.read('collector/news-report.md') || '')],
        [0, ['2', '3'], false, true]);
      if (r.status !== 0) console.log(r.out.slice(-800));
    } finally { sb.done(); }
  }

  /* ── ⑥ 소식 — 합격·선발 결과 글은 안 싣는다 ── */
  {
    const K = new RegExp((collectSrc.match(/const KEYWORDS = \/(.+?)\/;/) || [])[1]);
    const opts = { scholarship: K, activityKind, isAttachmentEntry };
    const row = (title) => isNewsRow({ title, url: 'https://u.example.ac.kr/1' }, opts);
    const RESULTS = [
      '[홍보실]2026학년도 2학기 학생 홍보대사(영상·디자인) 최종 합격자 알림',
      '[대학교육혁신원] 2026학년도 2학기 제1기 학생 서포터즈 「MJ IN:US(이너스)」 최종 합격자 안내',
      '[학생지원팀] 2026학년도 2학기 KAU 사회봉사단 선발 결과 안내',
      '[IC-PBL교수학습센터] 2026학년도 글로벌 IC-PBL 프런티어 최종 결과 발표',
      '[4단계BK21대학원혁신사업] 2026학년도 대학원생 우수논문상 선정 결과',
      '[4단계BK21대학원혁신사업] 2026 PKNU 우수 연구실(Proud Lab) 선정 결과',
    ];
    eq('⑥ 합격자 알림·안내 · 선발/선정 결과 · 최종 결과 발표는 소식으로 싣지 않는다 (실린 6건 제목 그대로)', RESULTS.map(row), RESULTS.map(() => false));
    eq('  경기 일정 및 결과 · 검사 결과 안내 · 담화문은 싣는다 (결과 안내 전반을 막지 않는다)',
      ['[체육지원팀] 아이스하키부 경기 일정 및 결과 안내', '2026학년도 2학기 교직 적성 및 인성검사(1차) 결과 안내', '총장 담화문'].map(row), [true, true, true]);
    eq('  KEYWORDS 를 수집기 소스에서 읽었다(장학 그물)', K.test('국가장학금 신청'), true);
  }

  /* ── ⑦ 소식 장부 정리 ── */
  {
    const seen = { a: '2026-06-01', b: '2026-06-01', c: '2026-09-30', 'post:가대학교:1': '2026-06-01' };
    const n = pruneSeen(seen, '2026-10-04', { keep: new Set(['b']), canDrop: (k) => !k.startsWith('post:') });
    eq('⑦ 90일 넘게 지난 열쇠만 지운다 · 지금 실린 글/이번에 본 글(keep)·지울 수 없는 게시판의 열쇠(canDrop)는 남긴다',
      [n, Object.keys(seen).sort()], [1, ['b', 'c', 'post:가대학교:1']]);
    const postedMax = Number((newsSrc.match(/NEWS_POSTED_MAX_DAYS = Number\(process\.env\.NEWS_POSTED_MAX_DAYS \|\| (\d+)\)/) || [])[1]);
    eq(`  장부 기한(${SEEN_KEEP_DAYS}일)은 게시일 상한(${postedMax}일)보다 길다 — 짧으면 목록 첫 쪽의 옛 글이 새 글로 다시 실린다`, SEEN_KEEP_DAYS > postedMax && postedMax > 0, true);
    eq('  소식 로봇은 발행 뒤에 장부를 정리해 쓴다 (실린 글·이번에 본 글은 keep)',
      before(newsSrc, 'publishBySchool(all', 'pruneSeen(seen, todayStr()') && before(newsSrc, 'pruneSeen(seen, todayStr()', 'fs.writeFileSync(seenPath') && /keep: touched/.test(newsSrc), true);

    /* 진짜 소식 로봇을 임시 폴더에서 — 이 컴퓨터 안의 가짜 게시판(127.0.0.1)만 읽는다(학교 사이트를 두드리지 않는다).
       ⑤ 의 새 글 열쇠 · 다시 본 글의 열쇠 고쳐 달기와 ⑦ 의 장부 정리(읽은 게시판의 열쇠만)를 한 번에 잰다 */
    const kst = (d = 0) => new Date(Date.now() + 9 * 3600000 - d * 86400000).toISOString().slice(0, 10);
    const dot = (d) => kst(d).replace(/-/g, '.');
    const rows = [[11, '2학기 수강신청 정정 안내', 1], [12, '도서관 열람실 운영시간 변경 안내', 2], [13, '기숙사 동계 입사 일정 안내', 3]];
    const html = `<html><body><ul class="board">${rows.map(([no, t, d]) => `<li><a href="/view?no=${no}">${t}</a> <span class="date">${dot(d)}</span></li>`).join('')}</ul></body></html>`;
    const srv = http.createServer((q, r) => { r.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); r.end(/^\/notice\/list/.test(q.url) ? html : '<html></html>'); });
    await new Promise((res) => srv.listen(0, '127.0.0.1', res));
    const base = `http://127.0.0.1:${srv.address().port}`;
    const sb = sandbox(root, 'hdj-qfeeds-news2-');
    try {
      const SCHOOL = '서울대학교';
      const key = require('../../match-engine.js').noticeFileKey(SCHOOL);
      const BOARD = `${base}/notice/list`;
      const OLD = `${base}/photo/list`;
      sb.write('collector/news-sources.json', { sources: [{ school: SCHOOL, campus: '', boardUrl: BOARD }] });
      sb.write('collector/news-config.json', {});
      sb.write('collector/seen-news.json', {
        [`${base}/view?no=11`]: '2026-01-01', [`${base}/old?no=1`]: '2026-01-01', 'https://other.example.ac.kr/x?no=9': '2026-01-01', [`post:${SCHOOL}:77`]: '2026-01-01',
      });
      sb.write(`data/news/${key}.json`, { school: SCHOOL, updatedAt: kst(1), items: [
        { school: SCHOOL, campus: '', url: `${base}/view?no=11`, title: '2학기 수강신청 정정 안내', src: boardKey(OLD), foundAt: kst(1) },
        { school: SCHOOL, campus: '', url: `${base}/view?no=5`, title: '포토뉴스 합동소방훈련 실시', src: boardKey(OLD), foundAt: kst(1) },
      ] });
      const r = await new Promise((res) => {
        const p = spawn(process.execPath, [sb.abs('collector/collect-news.mjs')], { cwd: sb.dir, env: cleanEnv({ NEWS_BUDGET_MS: '60000', NEWS_BOARD_HARD_MS: '20000' }) });
        let out = '';
        p.stdout.on('data', (d) => { out += d; }); p.stderr.on('data', (d) => { out += d; });
        const t = setTimeout(() => p.kill('SIGKILL'), 40000);
        p.on('close', (code) => { clearTimeout(t); res({ status: code, out }); });
      });
      const doc = sb.json(`data/news/${key}.json`);
      const items = (doc?.items || []).map((n) => [n.url.replace(base, ''), n.src === boardKey(BOARD)]).sort();
      const led = sb.json('collector/seen-news.json') || {};
      eq('  [소식 로봇 · 가짜 게시판] 새 글 둘에 지금 게시판 열쇠 · 다시 본 글은 열쇠를 고쳐 달고 남고 · 뺀 게시판 글은 빠진다',
        [r.status, items], [0, [['/view?no=11', true], ['/view?no=12', true], ['/view?no=13', true]]]);
      eq('  [소식 로봇 · 가짜 게시판] 장부 — 읽은 게시판의 오래된 열쇠(주소·글 번호)만 지우고 못 읽은 게시판의 열쇠·다시 본 글의 열쇠는 남긴다',
        [`${base}/old?no=1` in led, `post:${SCHOOL}:77` in led, 'https://other.example.ac.kr/x?no=9' in led, `${base}/view?no=11` in led, `${base}/view?no=12` in led],
        [false, false, true, true, true]);
      if (r.status !== 0) console.log(r.out.slice(-1200));
    } finally { sb.done(); srv.close(); }
  }

  /* ── ⑧ 찾기 로봇은 실패 원인 코드를 적는다 ── */
  {
    const fb = src(root, 'collector/find-boards.mjs');
    eq('⑧ 재단 게시판 찾기 로봇이 fetch-board.mjs 의 netReason 을 불러 쓴다 · 옛 꼴(e.message || e.name)이 없다',
      [/import \{ netReason \} from '\.\/fetch-board\.mjs'/.test(fb), /못 엶 \(\$\{e\.message/.test(fb), (fb.match(/못 엶 \(\$\{netReason\(e\)\}\)/g) || []).length], [true, false, 2]);
    const e = new TypeError('fetch failed'); e.cause = { code: 'UND_ERR_CONNECT_TIMEOUT' };
    eq('  netReason — fetch failed 의 원인 코드를 편다', /UND_ERR_CONNECT_TIMEOUT/.test(netReason(e)), true);
    /* 진짜 찾기 로봇을 임시 폴더에서 — 이 컴퓨터의 닫힌 포트를 홈페이지로 주면 연결 거절 코드가 probe.why 에 적힌다(밖으로 나가지 않는다) */
    const tmp = http.createServer();
    await new Promise((res) => tmp.listen(0, '127.0.0.1', res));
    const port = tmp.address().port;
    await new Promise((res) => tmp.close(res));
    const sb = sandbox(root, 'hdj-qfeeds-find-');
    try {
      sb.write('collector/external-sources.json', { sources: [{ host: '가재단', home: `http://127.0.0.1:${port}/`, boardUrl: '' }] });
      const r = sb.run('collector/find-boards.mjs', [], { FIND_BOARDS_MS: '20000' }, 30000);
      const why = sb.json('collector/external-sources.json')?.sources?.[0]?.probe?.why || '';
      eq('  [찾기 로봇 실행] 홈페이지를 못 열면 원인 코드(ECONNREFUSED)를 적는다 — \'fetch failed\' 만 적지 않는다', [r.status, /ECONNREFUSED/.test(why), why !== '홈페이지 못 엶 (fetch failed)'], [0, true, true]);
    } finally { sb.done(); }
  }

  /* ── ⑨ 활동 상한은 오늘 API 가 준 글을 자르지 않는다 ── */
  {
    /* 넘겨받는 순서 = 수집 로봇의 foundAt 내림차순. foundAt 순으로 앞 둘을 자르면(옛 slice) API 글이 빠진다 */
    const items = [
      { title: '어제 본 게시판 글', foundAt: '2026-10-03' },
      { title: '보름 전 게시판 글', foundAt: '2026-09-20' },
      { title: '두 달 열린 정책(API)', api: 'youthPolicy', foundAt: '2026-08-01', seenAt: '2026-10-04' },
      { title: '석 달 전 게시판 글', foundAt: '2026-07-01' },
    ];
    eq('⑨ 상한은 살아 있는 날(API 글은 seenAt)로 고르고 · 순서는 넘겨받은 foundAt 순 그대로 (오늘 API 가 준 글을 자르지 않는다)',
      capActivities(items, 2).map((n) => n.title), ['어제 본 게시판 글', '두 달 열린 정책(API)']);
    eq('  actKeepDate — API 글은 seenAt · 게시판 글은 foundAt · 상한보다 적으면 그대로',
      [actKeepDate(items[2]), actKeepDate(items[0]), capActivities(items, 5).length], ['2026-10-04', '2026-10-03', 4]);
    eq('  수집 로봇의 60일 거름과 상한이 같은 날짜(actKeepDate)를 쓴다',
      [/acts\.items = acts\.items\.filter\(\(n\) => \(actKeepDate\(n\) \|\| '9999'\) >= cutoff\)/.test(collectSrc), /acts\.items = capActivities\(acts\.items, ACT_CAP, /.test(collectSrc), /acts\.items\.slice\(0, ACT_CAP\)/.test(collectSrc)],   // 2026-11-25 — 상한에 「보이는가」 판정이 붙었다(숨김 글은 상한 밖 · 대외활동 유료 관문)
      [true, true, false]);
  }

  /* ── ⑩ 소식 썸네일 단계의 sharp 판 고정 ── */
  {
    const wf = stripYamlComments(fs.readFileSync(new URL('.github/workflows/collect-news.yml', root), 'utf8'));
    eq('⑩ 소식 썸네일 단계가 sharp 를 판을 정해 받는다 (판 없이 받으면 새 판이 Node 20 을 빼는 날 썸네일이 조용히 멈춘다)',
      [/npm i sharp@\d/.test(wf), /npm i sharp(?![@\w-])/.test(wf)], [true, false]);
  }

  /* ── ⑪ 포털 장애가 온통청년 예산을 먹지 않는다 ── */
  {
    const order = ['kstartup', 'vol1365', 'youthContent', 'youthPolicy'];
    const host = { kstartup: 'data.go.kr', vol1365: 'data.go.kr', youthContent: 'youthcenter', youthPolicy: 'youthcenter' };
    const t0 = Date.now();
    const doneAt = {};
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    const run = async (src) => {
      if (host[src] === 'data.go.kr') { await wait(150); doneAt[src] = Date.now() - t0; throw new Error(`${src} 포털 장애`); }
      await wait(10); doneAt[src] = Date.now() - t0; return { result: { ok: true }, lines: [src] };
    };
    const outs = await runSourceGroups(order, (s) => host[s], run);
    eq('⑪ 서버 묶음끼리는 동시에 — 포털이 150ms 씩 붙잡혀도 온통청년 둘이 포털 첫째보다 먼저 끝난다',
      Math.max(doneAt.youthContent, doneAt.youthPolicy) < doneAt.kstartup, true);
    eq('  돌려주는 순서는 order 그대로(끝난 순서가 아니다) · 던진 출처만 error · 묶음 안은 차례(1365 는 K-Startup 뒤)',
      [outs.map((o) => (o.error ? 'error' : o.lines[0])), doneAt.vol1365 >= doneAt.kstartup + 100], [['error', 'error', 'youthContent', 'youthPolicy'], true]);
    eq('  API_SOURCES 출처마다 서버 묶음(host)이 있다 · 청년콘텐츠가 청년정책보다 먼저(같은 묶음 안 차례)',
      [Object.values(API_SOURCES).every((x) => x.host), Object.keys(API_SOURCES).indexOf('youthContent') < Object.keys(API_SOURCES).indexOf('youthPolicy')], [true, true]);
    const oa = src(root, 'collector/open-api.mjs');
    eq('  공공 API 로봇이 runSourceGroups 로 돌고 · 결과·리포트 줄을 API_SOURCES 순서로 채운다',
      [/await runSourceGroups\(order, \(src\) => API_SOURCES\[src\]\.host, runSource\)/.test(oa), /order\.forEach\(\(src, i\) => \{[\s\S]{0,600}results\[src\] = o\.result;\s*lines\.push\(\.\.\.o\.lines\);/.test(oa)], [true, true]);
    /* 진짜 로봇을 임시 폴더에서 — 열쇠가 없으면 네 출처 모두 건너뛰고(밖으로 안 나간다) 리포트 줄은 API_SOURCES 순서 */
    const sb = sandbox(root, 'hdj-qfeeds-api-');
    try {
      sb.write('collector/extracted/notices-text.json', []);
      sb.write('data/registered.json', { items: [] });
      const r = sb.run('collector/open-api.mjs', ['--dry-run'], { DATA_GO_KR_KEY: '', YOUTHCENTER_KEY: '', YOUTHCENTER_CONTENT_KEY: '' });
      const names = [...r.out.matchAll(/^- ⏸ \*\*(.+?)\*\*/gm)].map((m) => m[1]);
      eq('  [공공 API 로봇 실행] 열쇠 없으면 넷 다 건너뛰고 · 리포트 줄은 API_SOURCES 순서 · 미리보기는 파일을 안 쓴다',
        [r.status, names, sb.exists('data/activities.json') || sb.exists('collector/open-api-report.md')], [0, Object.values(API_SOURCES).map((x) => x.name), false]);
    } finally { sb.done(); }
  }

  /* ── ⑫ robots.txt 를 누가 묻나 (정책 유지 — 갈림을 잠근다) ── */
  {
    const rb = fs.readFileSync(new URL('collector/robots.mjs', root), 'utf8');
    const head = rb.slice(0, rb.indexOf('*/'));   // 첫 주석(머리말)만
    eq('⑫ robots.mjs 머리말에 정책이 적혀 있다 — 대외활동·재단 출처는 학교 사이트라도 지키고 · 학교 장학·소식 게시판은 묻지 않는다',
      [/대외활동·재단 출처는 학교 사이트에 있어도/.test(head), /장학 게시판/.test(head) && /소식 게시판/.test(head) && /묻지 않는다/.test(head)], [true, true]);
    eq('  배선이 정책과 같다 — 장학 수집기는 활동·재단 출처만 묻고(역할로 가른다) · 소식 로봇은 묻지 않는다',
      [/if \(\(isAct \|\| isExt\) && !\(await robotsAllows\(s\.boardUrl\)\)\)/.test(collectSrc), /robotsAllows|robots\.mjs/.test(newsSrc)], [true, false]);
    /* 활동 포스터 사본(2026-12-02 학교 · 12-03 공공·재단 개발자 결정) — 글 하나의 그 주소는 안 묻고 다른 주소는 묻는다. 머리말에 적혀 있고 로봇이 그 판정 함수(askRobots)로 가른다 */
    const posterSrc = fs.readFileSync(new URL('collector/act-posters.mjs', root), 'utf8');
    eq('  ⑫ 활동 포스터 사본은 머리말에 적힌 대로 — 글 하나의 그 주소(학교·공공·재단)는 안 묻는다(askRobots) · 다른 주소는 묻는다 · 스위치(posterRobots)',
      [/활동 포스터 사본[\s\S]{0,120}글 하나의 \*\*그 주소[\s\S]{0,200}공공·재단 사이트도/.test(head), /const pageExempt = !askRobots\(n, n\.url, ROBOTS_MODE, SCHOOL_SITES\);\s+if \(!pageExempt && !\(await robotsAllows\(n\.url\)\)\)/.test(posterSrc), /posterRobots/.test(head)], [true, true, true]);
  }

  /* ── ⑬ 같은 이름으로 되풀이되는 소식은 다른 글이다 (feeds-R1) ── */
  {
    const KAU = (seq) => `https://kau.example.ac.kr/kaulife/notice.php?code=s1101&page=&mode=read&seq=${seq}`;
    const KMU = (ref, uid) => `https://www.kmu.example.ac.kr/uni/main/page.jsp?pageNo=1&pagePrvNxt=1&pageRef=${ref}&pageOrder=0&cmd=2&parm_bod_uid=${uid}&mnu_uid=143&`;
    const LIST = 'https://u.example.ac.kr/board/list.do';
    const S = '한국항공대학교';
    const a = { school: S, url: KAU(11303), title: '대학 캠퍼스 방송 촬영 안내', postedAt: '2026-10-07' };
    const b = { school: S, url: KAU(11243), title: '대학 캠퍼스 방송 촬영 안내', postedAt: '2026-09-30' };
    eq('⑬ newsDistinct — 진짜 주소 둘이 다른 글(seq)을 가리키고 게시일도 다르면 다른 글 · 휘발 값(pageRef)만 다르면 같은 글 · 같은 게시판 체계의 글 번호(목록+번호 ↔ 상세)는 같은 글',
      [newsDistinct(a, b), newsDistinct({ url: KMU(271262, 271221) }, { url: KMU(271232, 271221) }),
        newsDistinct({ url: 'https://www.snue.example.ac.kr/snue/na/ntt/selectNttList.do?mi=1309&bbsId=1082&nttId=55339' }, { url: 'https://www.snue.example.ac.kr/snue/na/ntt/selectNttInfo.do?mi=1309&bbsId=1082&nttSn=55339' })],
      [true, false, false]);
    /* 이화형 (리뷰 2026-10-11) — 상세 주소의 no= 는 목록 상태 값이라 같은 글(articleNo)에서도 실행마다 바뀐다(371 → 365). 주소 열쇠(urlKey)는 그 값을 몰라
       '다른 글'로 보면 같은 글이 두 벌 실린다. 게시일이 같거나 없으면 '다른 글'이라 단정하지 않는다(제목 열쇠로 합친다) */
    const EW = (no) => `https://www.ewha.example.ac.kr/ewha/news/notice.do?mode=view&articleNo=367207&article.offset=0&articleLimit=10&no=${no}`;
    const e1 = { school: '이화여자대학교', url: EW(365), title: '[학부] 2026학년도 제2학기 영어 및 정보인증제 신청 안내', postedAt: '2026-10-01' };
    const e2 = { ...e1, url: EW(371) };
    eq('  게시일이 같거나 없으면 주소가 달라도 다른 글이라 단정하지 않는다 — 이화 같은 글(articleNo 같음 · no=365·371) · 같은 날 같은 이름 · 게시일 없는 같은 이름',
      [newsDistinct(e1, e2), newsDistinct({ ...a, postedAt: '2026-10-07' }, { ...b, postedAt: '2026-10-07' }), newsDistinct({ ...a, postedAt: undefined }, { ...b, postedAt: undefined })],
      [false, false, false]);
    eq('  목록 표식(#n-)은 예전대로 — 같은 표식은 글 번호로만 가르고 · 표식과 진짜 주소는 제목 열쇠로 합친다 · 글 번호가 같으면 주소가 달라도 같은 글',
      [newsDistinct({ url: `${LIST}#n-a`, postId: '41' }, { url: `${LIST}#n-a`, postId: '42' }), newsDistinct({ url: `${LIST}#n-a` }, { url: KAU(1) }),
        newsDistinct({ url: KAU(1), postId: '7' }, { url: KAU(2), postId: '7' })],
      [true, false, false]);
    /* 발행과 같은 차례(collapseSamePost → dedupeNotices) — 제목 소급(폭 없는 공백 제거) 뒤에도 두 글이 남는다 */
    const pub = (items) => dedupeNotices(collapseSamePost(items), { distinct: newsDistinct });
    eq('  [발행 차례] 같은 제목 · 다른 seq 두 글은 둘 다 남는다 · pageRef 만 다른 계명대 짝은 하나로 합친다 · no= 만 다른 이화 같은 글은 한 건',
      [pub([a, b]).length, pub([{ school: '계명대학교', url: KMU(271262, 271221), title: 'ISIC 국제학생증 발급 이벤트 안내' }, { school: '계명대학교', url: KMU(271232, 271221), title: 'ISIC 국제학생증 발급' }]).length,
        pub([e2, e1]).length],
      [2, 1, 1]);

    /* 진짜 소식 로봇을 임시 폴더에서 — 예산 0(게시판을 안 두드린다)으로 발행만. 9-30 글의 제목 머리 폭 없는 공백은 소급이 지운다 */
    const sb = sandbox(root, 'hdj-qfeeds-news3-');
    try {
      const kst = (d = 0) => new Date(Date.now() + 9 * 3600000 - d * 86400000).toISOString().slice(0, 10);
      const keyOf = require('../../match-engine.js').noticeFileKey;
      sb.write('collector/news-sources.json', { sources: [
        { school: S, campus: '', boardUrl: 'https://kau.example.ac.kr/kaulife/notice.php?code=s1101' },
        { school: '계명대학교', campus: '', boardUrl: 'https://www.kmu.example.ac.kr/uni/main/page.jsp?mnu_uid=143' },
        { school: '이화여자대학교', campus: '', boardUrl: 'https://www.ewha.example.ac.kr/ewha/news/notice.do' },
      ] });
      sb.write('collector/news-config.json', {});
      sb.write(`data/news/${keyOf(S)}.json`, { school: S, updatedAt: kst(1), items: [
        { school: S, campus: '', url: KAU(11303), title: '대학 캠퍼스 방송 촬영 안내', foundAt: kst(3), postedAt: kst(4) },
        { school: S, campus: '', url: KAU(11243), title: '​대학 캠퍼스 방송 촬영 안내', foundAt: kst(10), postedAt: kst(11) },
      ] });
      sb.write(`data/news/${keyOf('계명대학교')}.json`, { school: '계명대학교', updatedAt: kst(1), items: [
        { school: '계명대학교', campus: '', url: KMU(271262, 271221), title: '2026학년도 2학기 ISIC 국제학생증(하나카드) 발급 이벤트 안내', foundAt: kst(2) },
        { school: '계명대학교', campus: '', url: KMU(271232, 271221), title: '2026학년도 2학기 ISIC 국제학생증(하나카드) 발급', foundAt: kst(3) },
      ] });
      /* 이화 — 지난 실행이 no=365 판을, 이번 실행이 no=371 판을 실은 꼴(같은 글 · 같은 게시일) */
      sb.write(`data/news/${keyOf('이화여자대학교')}.json`, { school: '이화여자대학교', updatedAt: kst(1), items: [
        { ...e2, campus: '', foundAt: kst(1), postedAt: kst(5) },
        { ...e1, campus: '', foundAt: kst(4), postedAt: kst(5) },
      ] });
      const r = sb.run('collector/collect-news.mjs', [], { NEWS_BUDGET_MS: '0' });
      const kau = (sb.json(`data/news/${keyOf(S)}.json`)?.items || []);
      const kmu = (sb.json(`data/news/${keyOf('계명대학교')}.json`)?.items || []);
      const ewha = (sb.json(`data/news/${keyOf('이화여자대학교')}.json`)?.items || []);
      eq('  [소식 로봇 실행] 항공대 같은 이름 두 글(seq 11303·11243)이 발행 뒤 둘 다 남고 제목은 소급돼 같다 · 계명대 pageRef 만 다른 짝은 한 건 · 이화 no= 만 다른 같은 글은 한 건',
        [r.status, kau.map((n) => n.url.split('seq=')[1]).sort(), [...new Set(kau.map((n) => n.title))], kmu.length, ewha.length],
        [0, ['11243', '11303'], ['대학 캠퍼스 방송 촬영 안내'], 1, 1]);
      if (r.status !== 0) console.log(r.out.slice(-800));
    } finally { sb.done(); }

    /* git 병합기도 같은 잣대(newsDistinct) — 두 쪽에 하나씩 있는 같은 이름 다른 글을 둘 다 남긴다 */
    const merger = fileURLToPath(new URL('tools/merge-json-union.mjs', root));
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hdj-qfeeds-merge2-'));
    try {
      const f = (n, x) => { const p = path.join(dir, n); fs.writeFileSync(p, JSON.stringify(x, null, 1)); return p; };
      const o = f('o.json', { school: S, updatedAt: '2026-10-07', items: [{ ...a, foundAt: '2026-10-07' }] });
      const m = spawnSync(process.execPath, [merger, f('b.json', {}), o, f('t.json', { school: S, updatedAt: '2026-10-01', items: [{ ...b, foundAt: '2026-10-01' }] }), 'data/news/n1as48ix.json'], { encoding: 'utf8', env: cleanEnv() });
      let got = null;
      try { got = JSON.parse(fs.readFileSync(o, 'utf8')).items.map((n) => n.url.split('seq=')[1]); } catch { /* 못 읽음 */ }
      eq('  [병합기 실행] 소식 파일 — 같은 제목 · 다른 seq 두 글을 둘 다 남긴다', [m.status, got], [0, ['11303', '11243']]);
      /* 이화 — 두 쪽이 같은 글을 no= 만 다른 주소로 들고 있으면 한 건 */
      const o2 = f('o2.json', { school: '이화여자대학교', updatedAt: '2026-10-07', items: [{ ...e2, foundAt: '2026-10-07' }] });
      const m2 = spawnSync(process.execPath, [merger, f('b2.json', {}), o2, f('t2.json', { school: '이화여자대학교', updatedAt: '2026-10-05', items: [{ ...e1, foundAt: '2026-10-05' }] }), 'data/news/n1tk2q9m.json'], { encoding: 'utf8', env: cleanEnv() });
      let got2 = null;
      try { got2 = JSON.parse(fs.readFileSync(o2, 'utf8')).items.length; } catch { /* 못 읽음 */ }
      eq('  [병합기 실행] 소식 파일 — no= 만 다른 이화 같은 글(같은 게시일)은 한 건', [m2.status, got2], [0, 1]);
    } finally { fs.rmSync(dir, { recursive: true, force: true }); }
  }
}
