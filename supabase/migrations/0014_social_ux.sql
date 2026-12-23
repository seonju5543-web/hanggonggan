-- ============================================================
-- 한대장 — 커뮤니티 재설계의 서버 몫 (2026-12 · 사양 docs/designs/community-research/synthesis.md 5절)
-- ------------------------------------------------------------
-- 0009 ~ 0013 을 먼저 넣는다. 접근 규칙은 그대로다 — **읽기는 창(…_v · security_barrier), 쓰기는 함수(security definer · search_path 고정)**.
-- 학생에게 표 쓰기 권한을 주지 않는다 · 새 함수는 이 파일 끝 권한 블록에 빠짐없이 · 창용 도우미에 계정 번호 둘을 받는 꼴을 열지 않는다(social.md 11절).
--
-- 재설계 단계마다 이 한 파일에 덧붙인다(결정 D9 — '무엇을 바꿨나'를 한눈에). 지금 든 것:
--
--   ■ R4 게시판(BD-02 · 03 · 11 · 15)
--     창   cm_boards_v   + last_post_at  — 게시판의 마지막 새 글 시각(새 글 점 — 남이 쓴 글) · 🔴 학교별 게시판은 내 학교 글만 센다
--          cm_posts_v    + preview       — 목록 미리보기(본문 앞 80자 · 줄바꿈·여러 칸은 빈칸 하나) · 🔴 잠긴 후기는 창이 자른 본문에서만 만든다
--                        + edited        — 쓴 지 1분 넘어 제목·본문을 바꾼 글(「고침」)
--                        comment_count   — 🔴 (R4 검토) 보는 사람 기준 — 서로 막은 사이의 댓글은 세지 않는다(글 화면 「댓글 n」과 같은 수)
--          cm_comments_v (칸은 그대로)    — 차단 자리 · 🔴 방향을 가른다(synthesis 9절 3 — 원안대로면 '나를 차단한 사람'이 드러났다)
--     함수 post_edit                      — 질문 게시판(qna) 글은 남의 답(열림·내려감 — 지운 것 빼고)이 달리면 고치지 못한다(has_comments)
--
--   ■ R4 검토(2026-12-23) — '나를 막은 사실'이 차단 자리 옆에서 새던 길을 막는다(진짜 Postgres 로 재현한 것)
--     덮어쓰는 함수 social_target_visible(0009) — 댓글은 창에 **열린** 줄로 보일 때만 신고·차단 대상(지운 얼굴 줄을 막아 보면 'blocked' 로 바뀌고,
--                                                진짜 지운 이름 댓글을 막으면 차단 목록에 지운 사람 닉네임이 남았다)
--                  comment_accept(0011)        — 막은 사이의 답은 지운 답과 같은 not_found(지운 얼굴 줄을 채택하면 되던 길 · 현상금이 나갔다)
--
--   ■ R5 팀 모집 P0 일부(RC-03 · 04 · 12 · D23 — synthesis 6절 5번 「role · ended_by · reason · answered_at · declined_before」)
--     표   team_offers + role(맡을 역할 · 그 글의 역할 중 하나) · ended_by(끝난 까닭 — sender 거둠 · post 글 닫힘 · forget 탈퇴) ·
--                       reason(거절 까닭 — filled · schedule · role · team · none) · answered_at(받거나 거절한 때)
--     창   team_offers_v + 위 넷(끝에 붙인다 — 0012 가 이 창을 지우고 다시 만든다 · 보낸 사람과 받은 사람에게만 보이는 창 그대로)
--     함수 team_apply(p_post, p_message, p_role default null)          — 🔴 인자가 늘었다(옛 2인자는 지운다) · 역할 확인(bad_role) ·
--                                                                      🔴 이 글의 팀장이 거절한 사람은 다시 못 낸다(declined_before · D23 — 전에는 화면만 막고 서버는 받았다)
--          team_offer_answer(p_offer, p_accept, p_reason default null) — 🔴 인자가 늘었다(옛 2인자는 지운다) · 거절 까닭(bad_reason · 안 고르면 none) · 답한 때 ·
--                                                                      🔴 정원이 차 저절로 닫히면 기다리던 다른 신청을 곧바로 마감으로 끝내고 돌려준다(전에는 72시간 기한까지 묶였다)
--          team_offer_cancel · team_post_close · team_forget(같은 서명) — 끝날 때 ended_by 를 같이 적는다(옛 앱이 깨지지 않게 status 는 cancelled 그대로)
--
--   ■ R6 대화 P0(CH-04 · synthesis 6절 6번 「room_block · room_members_v 칸」)
--     함수 room_block(p_room, p_no)  — 방 메뉴 「참여자」 줄에서 그 방 사람을 자리 번호로 막는다(block_by_target 은 글·말만 가리켜 말 없는 사람을 못 막았다) ·
--                                      🔴 내가 그 방에 있어야 한다(not_member — 방 밖에서는 자리가 있는지도 알려 주지 않는다)
--     창   room_members_v + last_read_id · joined_at · left_at(읽음 「1」 · 들어옴·나감 — CH-07·08 이 쓸 칸) · blocked_by_me(🔴 **내가** 막았나 — 나를 막은 사람은 드러나지 않는다)
--          (끝에 붙인다 — 0009 가 이 창을 지우고 다시 만든다)
--
--   ■ R6 검토(2026-12-23) — 진짜 Postgres 로 재현한 둘
--     창   room_members_v.last_read_id — 🔴 보는 사람이 볼 수 있는 말 중 그 자리 이하의 가장 큰 번호로 깎는다(표의 값 그대로면 나를 막은 사람의 읽은 자리가
--          내가 못 보는 그 사람의 말 번호라 '나를 막았다'가 드러났다 · 읽음 「1」 셈은 같다)
--     덮어쓰는 함수 block_by_target(0009) — 상한(200명) 셈 앞에서 내 회원 행을 잠근다(room_block 도 · 셈-후-넣기라 동시에 두 번 부르면 201 이 됐다)
--
--   ■ R7 과팅 P0(GT-03·04·05 · D23 — synthesis 6절 7번 · 화면이 대부분이고 서버 몫은 셋)
--     덮어쓰는 함수 member_me(0009)    — 끝에 gating(과팅 프로필이 있나 · 참/거짓) — 앱이 프로필 없는 학생에게 과팅 표를 묻지 않는다(GT-05)
--                  gating_apply(0013) — 🔴 이 글의 주선자가 거절한 신청이면 같은 글에 다시 못 낸다(declined_before · D23 — 팀과 같다 · 전에는 화면만 막았다)
--                  gating_seat_answer(0013) — 🔴 (R7 검토) 받기는 주선자도 문턱 셋을 지난 사람이어야 한다(gating_need — 정지 · 학교 확인 기한 지남이면 거절) · 거절은 그대로
--     창   gating_posts_v + my_invited(내 자리가 초대로 생긴 줄인가 — 「거절됐어요」와 「내가 거절한 초대」를 가른다 · 끝에 붙인다 — 0013 이 이 창을 지우고 다시 만든다) ·
--          🔴 host_joined · guest_joined · waiting 을 **보는 사람 기준**으로 깎는다(서로 막은 사이의 자리는 세지 않는다 — 자리판 칸 수와 같은 수 ·
--             R4 comment_count · R6 last_read_id 와 같은 원칙: 표의 수를 그대로 내면 칸은 하나인데 「2/3」이라 '이 글의 누군가가 나를 막았다'가 드러났다) ·
--             (R7 검토) 앉은 사람 셈은 자리 창과 같은 문 — 열린 글이거나 내가 앉은 글일 때만(신고로 내려간 글에서 신청만 한 사람에게 칸은 0 인데 셈만 「2/2」였다)
--
--   ■ R8 지갑 P0(W01 · W05 · D12 — synthesis 6절 8번 「wallet_me used/done · earn_grant 한국 날짜 · 길 없는 규칙 0」)
--     함수 social_day_start(p_at default now()) — 그 시각이 든 **한국 날짜**의 0시(= 전날 UTC 15:00) · 서버만(하루 상한 · 오늘 받은 수가 같은 경계를 쓴다)
--     덮어쓰는 함수 earn_grant(0010)  — 🔴 하루 상한을 한국 날짜로 센다(전에는 24시간 굴러가는 창이라 「자정에 다시」가 거짓이었다 · D12)
--                  wallet_me(0010)   — 받는 법 줄마다 used(오늘 — 한국 날짜 — 그 규칙으로 받은 수) · done(한 번짜리 규칙 — 서버가 'once' 로 주는 학교 확인·첫 로그인 — 을 받았나) ·
--                                      끝에 claims_pending(내 인증·제보 중 확인을 기다리는 수 — 지갑 카드 「확인 중 n ›」) · 나머지 칸은 0010 그대로
--     값   earn_rules 의 길 없는 셋(map.review 가게 리뷰 · map.suggest 장소 제안 · team.done 팀 활동 완료) → tokens 0 — 앱에 할 길이 없다(wallet_me 가 안 보내고 서버도 안 준다 ·
--          길이 생기면 그 단계에서 값을 다시 정한다 — 이 줄이 다시 들어가도 0 으로 돌린다)
--     🔴 이번 주 무료 횟수의 주 열쇠(ticket_hold · ticket_settle · wallet_me 의 'IYYY-IW')는 아직 DB 시간대(UTC 추정)다 — 한국 주(월 0시)로 옮기는 것은 W12(P1) 몫.
--        그래서 앱은 「월요일 0시에 다시」를 쓰지 않는다.
--
--   ■ 다음 단계 몫(synthesis 5절 표 — 단계가 오면 여기 덧붙인다): 팀 모집 P1(team_post_create +needs·mode·area · team_post_update · team_post_reopen ·
--     team_member_leave · team_offer_seen · team_card_save +activity_ids · team_posts_v 신뢰 칸 · team_card_counts_v) ·
--     대화 P1(room_mute · room_message_delete · room_plan_set · room_plan_cancel · rooms_v + muted · 지운 말) · 과팅 P1(gating_invite · gating_run_expiry 72시간 · gating_profile_save 피하기 · 친구 부르기 코드 …) ·
--     지갑 P1(W12 주 열쇠 한국 시간 · week_resets_at · W09 invite_code_me · invite_use_code · W13 order_refund_request · refund_requested_at)
--
-- 🔴 덮어쓰기 규칙
--   · 함수는 같은 서명으로만 바꾼다(create or replace — 권한이 그대로 남는다 · 끝의 권한 블록이 한 번 더 준다). 인자 꼴이 바뀌면 drop 뒤 새로.
--   · 창에 칸을 더할 때는 **끝에 붙인다**(Postgres 는 create or replace view 로 칸을 줄이거나 차례를 바꾸지 못한다).
--     그래서 0011 은 이 파일 뒤에 다시 넣어도 되게 칸이 늘어난 창 둘(cm_boards_v · cm_posts_v)을 지우고 다시 만든다(그 파일의 「5. 창」 머리) ·
--     0012 도 같은 까닭으로 team_offers_v 를 지우고 다시 만든다(R5) · 0009 는 room_members_v 를(R6) · 0013 은 gating_posts_v 를(R7).
--   · 이 파일을 두 번 넣어도 된다(검사 verify-social-sql.mjs [0] 이 0009 → 0014 를 두 바퀴 넣는다).
-- ============================================================

-- ------------------------------------------------------------
-- 1. 창 — R4 게시판
-- ------------------------------------------------------------

-- 게시판 — 0011 그대로 + 끝에 last_post_at(이 게시판에서 내가 볼 수 있는 남의 열린 글 중 가장 늦게 쓴 시각 · 없으면 null).
--   학교별로 갈라 보이는 게시판(partition)은 내 학교 글만 · 나와 서로 막은 사람의 글은 세지 않는다(목록에 안 보이는 글로 점이 켜지면 헛걸음이다) ·
--   🔴 (R4 검토) 내 글도 세지 않는다 — 새 글 점은 남이 쓴 새 글을 알리는 자리다(보고 있지 않은 게시판에 쓰면 내 글로 점이 켜졌다)
create or replace view public.cm_boards_v with (security_barrier = true) as
  select b.id, b.slug, b.name, b.description, b.kind, b.partition, b.qna, b.review, b.ref_board, b.anon_ok,
    b.status, b.reject_reason, b.sort, (b.school is not null) as school_only, (b.created_by = auth.uid()) as mine,
    (select max(p.created_at) from public.cm_posts p
      where p.board_id = b.id and b.status = 'open' and p.status = 'open' and p.author <> auth.uid()
        and (not b.partition or p.school = public.my_school())
        and not exists (select 1 from public.member_blocks x where x.via_anon = p.anon
          and ((x.blocker = auth.uid() and x.blocked = p.author) or (x.blocker = p.author and x.blocked = auth.uid())))) as last_post_at
  from public.cm_boards b
  where (b.status = 'open' and (b.school is null or b.school = public.my_school()) and (not b.partition or public.my_school() is not null))
     or (b.created_by = auth.uid() and b.status in ('pending', 'rejected'));

-- 글 — 0011 그대로(① 글쓴이 번호 없음 · 익명이면 이름·학교 없음 · ③ 합격 후기 본문은 값을 낸 사람·글쓴이에게만) + 끝에 preview · edited.
--   잠겼는가(locked)는 한 번만 셈한다(lk) — 본문 · 잠김 · 미리보기가 같은 판정을 본다(갈라지면 미리보기로 잠긴 본문이 샌다).
--   🔴 (R4 검토) comment_count 는 **보는 사람 기준**(자리·꼴은 그대로) — 표의 칸(열린 댓글 전부)을 그대로 내면 서로 막은 사이의 댓글까지 세어
--      목록 줄 「댓글 3」 · 글 화면 「댓글 2」(그려진 열린 수 · BD-11)가 되고, 아무도 막은 적 없는 학생은 '이 글의 누군가가 나를 막았다'를 안다.
--      열린 댓글 중 막은 사이(어느 쪽이든 · 익명/이름 가름 via_anon 그대로)가 아닌 것만 센다 = cm_comments_v 의 열린 줄 수.
create or replace view public.cm_posts_v with (security_barrier = true) as
  select p.id, p.board_id, b.slug as board_slug, b.name as board_name, b.review,
    case when p.anon then '익명' else p.nickname end as nickname,
    case when p.anon then null else p.school end as school,
    p.anon, p.title,
    case when lk.locked then left(p.body, 40) else p.body end as body,
    lk.locked,
    p.ref_kind, p.ref_id, p.ref_title, p.bounty, p.accepted_id, p.status,
    p.like_count,
    (select count(*) from public.cm_comments c where c.post_id = p.id and c.status = 'open'
      and not exists (select 1 from public.member_blocks y where y.via_anon = c.anon
        and ((y.blocker = auth.uid() and y.blocked = c.author) or (y.blocker = c.author and y.blocked = auth.uid()))))::integer as comment_count,
    (p.best_at is not null) as best, p.bumped_at, p.created_at,
    (p.author = auth.uid()) as mine,
    exists (select 1 from public.cm_votes v where v.post_id = p.id and v.user_id = auth.uid()) as liked,
    exists (select 1 from public.cm_bookmarks k where k.post_id = p.id and k.user_id = auth.uid()) as saved,
    btrim(left(regexp_replace(case when lk.locked then left(p.body, 40) else p.body end, '\s+', ' ', 'g'), 80)) as preview,
    (p.updated_at > p.created_at + interval '1 minute') as edited
  from public.cm_posts p join public.cm_boards b on b.id = p.board_id
  cross join lateral (select (b.review and p.author <> auth.uid()
      and not exists (select 1 from public.unlocks u where u.user_id = auth.uid() and u.key = 'review.read' and u.ref = p.id::text)) as locked) lk
  where (p.status = 'open' and public.cm_board_visible(p.board_id, p.school) and not exists (select 1 from public.member_blocks x where x.via_anon = p.anon and ((x.blocker = auth.uid() and x.blocked = p.author) or (x.blocker = p.author and x.blocked = auth.uid()))))
     or (p.author = auth.uid() and p.status <> 'deleted');

-- 댓글 — 칸은 0011 그대로. 바뀐 것은 차단과 열리지 않은 줄(BD-11):
--   · 전에는 막은 사이의 댓글을 걸러 내기만 해서 **그 댓글에 남이 단 답글까지** 화면에서 사라졌다(앱은 맨 윗댓글 밑에 답글을 그린다).
--   · 이제 막은 사이의 댓글도 **내게 보이는 열린 답글이 있을 때만** 자리를 남긴다 — 🔴 방향을 가른다(synthesis 9절 3):
--       내가 막은 사람 → status 'blocked'(「차단한 사람의 댓글이에요」 — 내 차단 목록에 있는 사람이라 새로 드러나는 것이 없다)
--       나를 막은 사람 → status 'deleted'(지운 댓글과 같은 얼굴 — 'blocked' 로 두면 내 목록에 없는 사람의 차단 자리가 떠 **차단당한 사실이 드러난다**)
--     두 경우 다 글자·이름을 비우고 글쓴이 표시를 지운다 · 내가 막은 사람의 줄은 채택 표시도 지운다.
--     🔴 (R4 검토) 나를 막은 사람의 **채택된 답**은 'hidden'(내려간 댓글 얼굴) + 채택 표시 그대로 — 채택된 답은 지울 수 없어서(comment_delete 'accepted' ·
--        탈퇴는 행째 지운다) 'deleted' 로 두면 글의 accepted_id 가 가리키는 '채택된 지운 댓글'이라는 있을 수 없는 꼴로 꾸민 자리임이 드러났다.
--        신고로 내려간 채택 답(status hidden · 채택 그대로)과 같은 꼴이다.
--   · 열리지 않은 줄(지운·내려간 댓글)은 이름도 글쓴이 표시도 비운다(누가 지웠는지 남기지 않는다 · 나를 막은 사람의 얼굴과도 같아진다) ·
--     익명/이름 가름(via_anon)은 그대로 — 익명으로 막은 것은 이름 댓글에 번지지 않는다.
--   · 답글이 있느냐는 **내게 보이는 열린 답글**만 센다(제 댓글에 제가 단 답글 · 막은 사이의 답글로는 자리가 서지 않는다).
--   · 🔴 이 얼굴 줄을 가리키는 서버 함수도 진짜 지운 줄과 같게 대한다 — 신고·차단(social_target_visible)·채택(comment_accept)은 아래 2절.
create or replace view public.cm_comments_v with (security_barrier = true) as
  select c.id, c.post_id, c.parent_id,
    case when c.status <> 'open' or bk.mine_blocks or bk.blocks_me then '' else c.body end as body,
    case when c.status <> 'open' or bk.mine_blocks or bk.blocks_me then ''
         when c.author = p.author then '글쓴이'
         when c.anon then '익명' || c.anon_no::text else c.nickname end as name,
    (c.author = p.author and c.status = 'open' and not bk.mine_blocks and not bk.blocks_me) as by_author,
    case when c.status <> 'open' then c.status when bk.mine_blocks then 'blocked'
         when bk.blocks_me then (case when p.accepted_id = c.id then 'hidden' else 'deleted' end) else c.status end as status,
    c.created_at,
    (c.author = auth.uid()) as mine,
    (p.accepted_id = c.id and not bk.mine_blocks) as accepted
  from public.cm_comments c join public.cm_posts p on p.id = c.post_id
  cross join lateral (select
      exists (select 1 from public.member_blocks x where x.via_anon = c.anon and x.blocker = auth.uid() and x.blocked = c.author) as mine_blocks,
      exists (select 1 from public.member_blocks x where x.via_anon = c.anon and x.blocker = c.author and x.blocked = auth.uid()) as blocks_me) bk
  where public.cm_post_visible(c.post_id)
    and ((c.status = 'open' and not bk.mine_blocks and not bk.blocks_me)
         or exists (select 1 from public.cm_comments r
                    where r.parent_id = c.id and r.status = 'open'
                      and not exists (select 1 from public.member_blocks y where y.via_anon = r.anon
                        and ((y.blocker = auth.uid() and y.blocked = r.author) or (y.blocker = r.author and y.blocked = auth.uid())))));

-- ------------------------------------------------------------
-- 2. 학생이 부르는 함수 — R4 게시판
-- ------------------------------------------------------------

-- 글 고치기(0011 의 post_edit 을 같은 서명으로 덮어쓴다) — 🔴 질문 게시판(qna)의 글은 남의 답이 달리면 고치지 못한다(BD-15).
--   답이 달린 뒤 질문을 바꿔 답을 엉뚱하게 만들 수 있었다(현상금 글은 지우기만 막혀 있었다). 지운 답은 세지 않는다 · 신고로 내려간 답은 센다.
--   현상금 글 지우기(post_delete)와 같은 셈 — 댓글 수 칸(comment_count)을 믿지 않고 지금 센다(그 칸은 내려간 답을 세지 않는다 · 리뷰 7번).
create or replace function public.post_edit(p_id bigint, p_title text, p_body text) returns void
  language plpgsql security definer set search_path = public as $$
declare m public.members := public.member_need(); p public.cm_posts; v_title text := btrim(coalesce(p_title, '')); v_body text := btrim(coalesce(p_body, ''));
begin
  if public.social_has_contact(v_title || ' ' || v_body, false) then raise exception 'contact'; end if;
  select * into p from public.cm_posts where id = p_id and author = m.user_id and status = 'open' for update;
  if not found then raise exception 'not_found'; end if;
  if exists (select 1 from public.cm_boards b where b.id = p.board_id and b.qna)
     and exists (select 1 from public.cm_comments c where c.post_id = p.id and c.author <> m.user_id and c.status <> 'deleted') then
    raise exception 'has_comments';
  end if;
  update public.cm_posts set title = v_title, body = v_body where id = p_id;
end;
$$;

-- 답 채택(0011 의 comment_accept 를 같은 서명으로 덮어쓴다 · R4 검토) — 🔴 막은 사이(어느 쪽이든 · via_anon 가름)의 답은 지운 답과 같은 not_found.
--   0014 창은 나를 막은 사람의 답을 지운 댓글 얼굴로 준다 — 그 줄을 채택해 보면 되고(현상금이 나갔다) 진짜 지운 줄은 not_found 라, 함수의 대답으로 '나를 막았다'가 드러났다.
--   내가 막은 사람의 답도 화면에는 「차단한 사람의 댓글이에요」 자리뿐이다 — 채택하려면 차단을 푼다. 나머지는 0011 그대로.
create or replace function public.comment_accept(p_comment bigint) returns void
  language plpgsql security definer set search_path = public as $$
declare uid uuid := public.social_uid(); c public.cm_comments; p public.cm_posts; b public.cm_boards;
begin
  select * into c from public.cm_comments where id = p_comment and status = 'open';
  if not found then raise exception 'not_found'; end if;
  select * into p from public.cm_posts where id = c.post_id for update;
  select * into b from public.cm_boards where id = p.board_id;
  if p.author <> uid then raise exception 'not_author'; end if;
  -- 🔴 (R4 검토) 막은 사이의 답 = 지운 답(글쓴이 확인 뒤에 묻는다 — 글쓴이가 아닌 사람에게는 막은 사이든 아니든 not_author 하나라 이 대답으로 가를 것이 없다)
  if public.is_blocked_item(uid, c.author, c.anon) then raise exception 'not_found'; end if;
  if p.status <> 'open' then raise exception 'not_found'; end if;   -- 지웠거나 내려간 글의 답은 채택하지 못한다(현상금을 돌려받은 뒤일 수 있다 — 리뷰 7번)
  if not b.qna then raise exception 'bounty_off'; end if;
  if p.accepted_id is not null then raise exception 'already_answered'; end if;
  if c.author = uid then raise exception 'own_target'; end if;
  update public.cm_posts set accepted_id = c.id where id = p.id;
  if p.bounty > 0 then perform public.wallet_add(c.author, 0, p.bounty, 'bounty', 'post:' || p.id, 'bounty_to:' || p.id); end if;
  perform public.earn_grant(c.author, 'answer.accepted', 'comment:' || c.id);
end;
$$;

-- ------------------------------------------------------------
-- 2-1. 서버만 부르는 도우미 — R4 검토
-- ------------------------------------------------------------

-- 신고·차단하려는 것이 내게 보이는가(0009 의 social_target_visible 을 같은 서명으로 덮어쓴다 — 서버만 · 신고 report_create · 차단 block_by_target 이 부른다).
--   🔴 댓글은 창(cm_comments_v)에 **열린** 줄로 보일 때만 대상이다. 0014 창은 지운·내려간 댓글과 막은 사이의 댓글을 답글이 있으면 자리(글자·이름 없음)로 내주는데,
--      그 자리를 가리켜 ① 막으면 나를 막은 사람의 얼굴('deleted')이 'blocked' 로 바뀌어 '나를 막았다'가 드러났고 ② 진짜 지운 이름 댓글을 막으면
--      차단 목록(my_blocks_v)에 지운 사람의 닉네임이 남았다(창이 비운 이름이 이 길로 샜다) ③ 막힌 사람이 나를 막은 사람의 살아 있는 댓글을 신고할 수 있었다.
--      자리 줄은 화면에도 신고·차단 단추가 없다 — 이제 서버도 진짜 지운 줄과 똑같이 not_found. 나머지 갈래는 0009 그대로.
create or replace function public.social_target_visible(p_type text, p_id bigint) returns boolean
  language plpgsql stable security definer set search_path = public as $$
declare v text; col text := 'id'; cond text := ''; ok boolean;
begin
  case p_type
    when 'post'        then v := 'public.cm_posts_v';
    when 'comment'     then v := 'public.cm_comments_v'; cond := ' and status = ''open''';
    when 'team_post'   then v := 'public.team_posts_v';
    when 'gating_post' then v := 'public.gating_posts_v';
    when 'message'     then v := 'public.room_messages_v';
    when 'board'       then v := 'public.cm_boards_v';
    when 'photo'       then v := 'public.gating_seats_v'; col := 'photo_id';
    else return false;
  end case;
  if to_regclass(v) is null then return false; end if;
  execute format('select exists (select 1 from %s where %I = $1%s)', v, col, cond) into ok using p_id;
  return coalesce(ok, false);
end;
$$;

-- ------------------------------------------------------------
-- 2-2. 팀 모집 — R5 (RC-03 · RC-04 · RC-12 · D23)
-- ------------------------------------------------------------

-- 신청 한 건의 칸 넷 — 학생은 표를 못 쓴다(쓰기는 아래 함수만 · 0012 의 RLS 그대로) · 읽기는 team_offers_v(보낸 사람 · 받은 사람만)
alter table public.team_offers add column if not exists role text check (role is null or char_length(role) between 1 and 12);                         -- RC-03 맡을 역할
alter table public.team_offers add column if not exists ended_by text check (ended_by is null or ended_by in ('sender', 'post', 'forget'));             -- RC-04 끝난 까닭
alter table public.team_offers add column if not exists reason text check (reason is null or reason in ('filled', 'schedule', 'role', 'team', 'none')); -- RC-12 거절 까닭
alter table public.team_offers add column if not exists answered_at timestamptz;                                                                      -- RC-12 받거나 거절한 때

-- 지원 — 0012 의 team_apply 에 셋째 인자(맡을 역할)를 더한다. 🔴 인자 꼴이 바뀌므로 옛 2인자를 지우고 새로 만든다(남으면 2인자 부름이 갈리지 않고 · 옛 꼴이 새 규칙 없이 열린 채 남는다).
--   역할 — 비우면 없음(역할 없는 글 · 옛 앱) · 적으면 그 글이 찾는 역할 중 하나여야 한다(bad_role — 자리 수는 RC-09 의 몫).
--   🔴 이 글의 팀장이 내 지원을 거절했으면 같은 글에 다시 못 낸다(declined_before · D23). 영입 제안을 내가 거절한 것은 막지 않는다(내 결정이다).
--   나머지(마감 · 내 글 · 같은 학교 · 차단 · 대기 하나 · 연락처 · 그 글의 값을 맡긴다)는 0012 그대로.
drop function if exists public.team_apply(bigint, text);
create or replace function public.team_apply(p_post bigint, p_message text, p_role text default null) returns bigint
  language plpgsql security definer set search_path = public as $$
declare m public.members := public.member_need(); p public.team_posts; oid bigint; hid bigint;
  v_role text := nullif(btrim(coalesce(p_role, '')), '');
begin
  select * into p from public.team_posts where id = p_post for update;
  if not found or p.status <> 'open' or p.expires_at <= now() then raise exception 'post_closed'; end if;
  if p.author = m.user_id then raise exception 'own_target'; end if;
  if p.same_school and p.school <> m.school then raise exception 'other_school'; end if;
  if public.is_blocked_pair(m.user_id, p.author) then raise exception 'blocked'; end if;
  if exists (select 1 from public.team_offers where post_id = p_post and status in ('waiting', 'accepted')
             and ((from_user = m.user_id and to_user = p.author) or (from_user = p.author and to_user = m.user_id))) then
    raise exception 'offer_exists';
  end if;
  if exists (select 1 from public.team_offers where post_id = p_post and kind = 'apply' and from_user = m.user_id and status = 'declined') then
    raise exception 'declined_before';
  end if;
  if v_role is not null and not (v_role = any (p.roles)) then raise exception 'bad_role'; end if;
  if public.social_has_contact(coalesce(p_message, ''), true) then raise exception 'contact'; end if;
  hid := public.ticket_hold(m.user_id, 'team_apply', p.price, 'team_post', p_post);
  insert into public.team_offers (kind, post_id, from_user, to_user, message, hold_id, role)
    values ('apply', p_post, m.user_id, p.author, nullif(btrim(coalesce(p_message, '')), ''), hid, v_role) returning id into oid;
  return oid;
end;
$$;

-- 답하기 — 0012 의 team_offer_answer 에 셋째 인자(거절 까닭)를 더한다. 🔴 인자 꼴이 바뀌므로 옛 2인자를 지우고 새로 만든다.
--   거절 — 까닭은 정해진 낱말 하나(bad_reason · 안 고르면 none — 「말하지 않을게요」) · 받기에는 까닭을 붙이지 않는다(넘겨도 버린다) · 받거나 거절하면 답한 때를 적는다.
--   🔴 (R5) 받아서 자리가 다 차 글이 저절로 닫히면, 기다리던 다른 신청은 마감으로 끝내고(ended_by post) 맡긴 값을 곧바로 돌려준다 —
--      전에는 닫힌 글에 묶인 채 72시간 기한을 기다렸다(team_post_close 와 같은 일 · 잠금 차례는 글 → 신청 그대로).
--   나머지(받은 사람만 · 만료면 -1 · 방 열기 · 값 쓰기)는 0012 그대로.
drop function if exists public.team_offer_answer(bigint, boolean);
create or replace function public.team_offer_answer(p_offer bigint, p_accept boolean, p_reason text default null) returns bigint
  language plpgsql security definer set search_path = public as $$
declare m public.members := public.member_need(); o public.team_offers; p public.team_posts; rid bigint; newbie uuid; pid bigint; x record;
  v_reason text := nullif(btrim(coalesce(p_reason, '')), '');
begin
  if v_reason is not null and v_reason not in ('filled', 'schedule', 'role', 'team', 'none') then raise exception 'bad_reason'; end if;
  -- 잠그는 차례는 글 → 신청(글을 닫는 함수와 같은 차례 — 엇갈리면 서로를 기다린다)
  select post_id into pid from public.team_offers where id = p_offer and to_user = m.user_id;
  if pid is null then raise exception 'not_found'; end if;
  select * into p from public.team_posts where id = pid for update;
  select * into o from public.team_offers where id = p_offer and to_user = m.user_id for update;
  if not found then raise exception 'not_found'; end if;
  if o.status <> 'waiting' then raise exception 'already_answered'; end if;
  if o.expires_at <= now() then
    -- 🔴 여기서 오류를 내면 위 두 줄이 함께 되돌려진다(만료 처리가 스스로 지워진다 — 리뷰 15번). 오류 대신 -1 을 돌려준다(앱이 '기한이 지났다'고 말한다).
    update public.team_offers set status = 'expired' where id = o.id;
    perform public.ticket_settle(o.hold_id, 'returned');
    return -1;
  end if;
  if not coalesce(p_accept, false) then
    update public.team_offers set status = 'declined', reason = coalesce(v_reason, 'none'), answered_at = now() where id = o.id;
    perform public.ticket_settle(o.hold_id, 'returned');
    return null;
  end if;
  if p.status <> 'open' or p.joined >= p.need then raise exception 'post_closed'; end if;
  newbie := case when o.kind = 'apply' then o.from_user else o.to_user end;
  update public.team_offers set status = 'accepted', answered_at = now() where id = o.id;
  perform public.ticket_settle(o.hold_id, 'consumed');
  rid := public.room_open('team', p.id, p.title);
  perform public.room_add(rid, p.author, null);
  perform public.room_add(rid, newbie, null);
  update public.team_posts set joined = joined + 1,
    status = case when joined + 1 >= need then 'closed' else status end where id = p.id;
  if p.joined + 1 >= p.need then
    for x in select id, hold_id from public.team_offers where post_id = p.id and status = 'waiting' for update loop
      update public.team_offers set status = 'cancelled', ended_by = 'post' where id = x.id;
      perform public.ticket_settle(x.hold_id, 'returned');
    end loop;
  end if;
  return rid;
end;
$$;

-- 거두기(0012 같은 서명) — 끝난 까닭 sender
create or replace function public.team_offer_cancel(p_offer bigint) returns void
  language plpgsql security definer set search_path = public as $$
declare uid uuid := public.social_uid(); o public.team_offers;
begin
  select * into o from public.team_offers where id = p_offer and from_user = uid and status = 'waiting' for update;
  if not found then raise exception 'not_found'; end if;
  update public.team_offers set status = 'cancelled', ended_by = 'sender' where id = o.id;
  perform public.ticket_settle(o.hold_id, 'returned');
end;
$$;

-- 마감(0012 같은 서명) — 기다리던 지원·제안은 끝난 까닭 post 로 끝내고 맡긴 값을 돌려준다.
--   🔴 고리는 for update 로 잡는다(R5 검토) — 같은 순간 지원자가 거두면(team_offer_cancel 이 그 줄을 쥔 채) 잠금이 풀린 뒤 상태를 다시 재서
--      이미 끝난 줄은 건너뛴다. 없으면 거둔 줄의 끝난 까닭 sender 를 post 로 덮어써 지원자 화면이 「거둠」 대신 「글이 마감됨」이 됐다(값은 ticket_settle 이 한 번만 돌려준다)
create or replace function public.team_post_close(p_id bigint) returns void
  language plpgsql security definer set search_path = public as $$
declare uid uuid := public.social_uid(); o record;
begin
  update public.team_posts set status = 'closed' where id = p_id and author = uid and status = 'open';
  if not found then raise exception 'not_found'; end if;
  for o in select id, hold_id from public.team_offers where post_id = p_id and status = 'waiting' for update loop
    update public.team_offers set status = 'cancelled', ended_by = 'post' where id = o.id;
    perform public.ticket_settle(o.hold_id, 'returned');
  end loop;
end;
$$;

-- 탈퇴(0012 같은 서명 · 서버만 — social_forget_me 가 부른다) — 기다리던 것을 끝난 까닭 forget 으로 돌려준 뒤 그 사람의 신청·카드·글을 지운다.
--   ⚠️ 지금은 그 사람이 낀 신청 줄을 곧바로 지우므로 forget 은 상대 화면에 남지 않는다 — 줄을 남기는 쪽으로 바꾸면 상대가 「상대가 떠남」을 본다(앱 TM_OFFER_LABEL)
create or replace function public.team_forget(p_uid uuid) returns void
  language plpgsql security definer set search_path = public as $$
declare o record;
begin
  for o in select id, hold_id from public.team_offers where status = 'waiting' and p_uid in (from_user, to_user) loop
    update public.team_offers set status = 'cancelled', ended_by = 'forget' where id = o.id;
    perform public.ticket_settle(o.hold_id, 'returned');
  end loop;
  delete from public.team_offers where from_user = p_uid or to_user = p_uid;
  delete from public.team_cards where user_id = p_uid;
  delete from public.team_posts where author = p_uid;
end;
$$;

-- 내가 보냈거나 받은 지원·제안 — 0012 그대로 + 끝에 role · ended_by · reason · answered_at.
--   보는 사람은 그대로 그 신청의 두 사람뿐(where auth.uid() in (from_user, to_user)) — 거절 까닭은 거절된 사람과 거절한 팀장만 본다.
--   '이 사람이 전에 거절됐나'(declined_before)는 칸으로 내지 않는다 — 그 사람에게는 자기 신청 줄(거절됨)이 이미 보이고, 남에게는 아무것도 안 보인다.
create or replace view public.team_offers_v with (security_barrier = true) as
  select o.id, o.kind, o.post_id, p.title as post_title, p.activity_title, o.message, o.status, o.created_at, o.expires_at,
    (o.to_user = auth.uid()) as incoming,
    case when o.from_user = auth.uid() then (select h.d_paid + h.d_free from public.ticket_holds h where h.id = o.hold_id) end as held_tokens,
    case when o.from_user = auth.uid() then (select h.free_week is not null from public.ticket_holds h where h.id = o.hold_id) end as held_free,
    om.nickname as other_nickname, om.school as other_school, om.dept as other_dept,
    oc.roles as other_roles, oc.skills as other_skills, oc.intro as other_intro,
    (select count(*) from public.member_badges b where b.user_id = om.user_id and b.kind = 'win') as other_wins,
    o.role, o.ended_by, o.reason, o.answered_at
  from public.team_offers o
  join public.team_posts p on p.id = o.post_id
  join public.members om on om.user_id = case when o.to_user = auth.uid() then o.from_user else o.to_user end
  left join public.team_cards oc on oc.user_id = om.user_id
  where auth.uid() in (o.from_user, o.to_user);

-- ------------------------------------------------------------
-- 2-3. 대화 — R6 (CH-04 방 메뉴의 사람 차단 · CH-07·08 이 쓸 참여자 칸)
-- ------------------------------------------------------------

-- 방 사람을 자리 번호로 막는다(방 메뉴 「참여자」 줄의 「차단」 두 번 · CH-04). 학생이 부른다.
--   block_by_target(0009)은 글·댓글·말·사진만 가리켜서, 방에서 아직 말하지 않은 사람은 막을 길이 없었다.
--   계정 번호는 앱에 나가지 않는다 — 그 방의 자리 번호(room_members.no · room_members_v 가 보이는 것)로만 가리킨다.
--   · 🔴 내가 그 방에 지금 있어야 한다(not_member) — 방 밖 사람에게는 그 자리가 있는지 없는지도 알려 주지 않는다(자리 번호를 찍어 캐묻는 길).
--     나간 방에서도 못 한다(나간 사람은 그 방을 못 본다 — in_room 과 같은 문).
--   · 나간 사람은 막을 수 있다 — 나간 뒤에도 그 사람의 말은 방에 남는다(참여자 줄에서는 숨지만 말 메뉴의 신고 시트 「이 사람 차단」과 같은 일).
--   · 이름 차단(via_anon false — 대화는 닉네임으로 말한다 · 익명 글로 막은 차단과 갈린다) · 이름표는 그 방에서 보이던 닉네임(차단 목록 my_blocks_v 에 그대로).
--   · 이미 막은 사람이면 아무 일도 없다(상한과도 상관없이) · 막으면 room_messages_v · rooms_v(안 읽은 수 · 마지막 말)가 그 사람의 말을 거른다 — 양쪽 다(0009 창 그대로 · 읽을 때 거른다).
--   · 200명 상한은 block_by_target 과 같다(rate:blocks). 🔴 (R6 검토) 셈 앞에서 내 회원 행을 잠근다 — 셈-후-넣기라 같은 사람이 동시에 두 번 부르면
--     (두 기기 · 두 번 누름) 둘 다 199 를 세고 넣어 201 이 됐다. 뒤의 부름은 앞 판이 끝날 때까지 기다렸다가 새로 센다(block_by_target 도 같은 행을 잠근다 — 아래).
--   인자 번호는 integer — 다른 함수의 자리·인원 인자(p_size …)와 같은 꼴(표의 칸이 smallint 여도 부르기 쉽게).
create or replace function public.room_block(p_room bigint, p_no integer) returns void
  language plpgsql security definer set search_path = public as $$
declare m public.members := public.member_need(); uid uuid := m.user_id; who uuid; lbl text;
begin
  if not public.is_room_member(p_room, uid) then raise exception 'not_member'; end if;
  select user_id, nickname into who, lbl from public.room_members where room_id = p_room and no = p_no;
  if who is null then raise exception 'not_found'; end if;
  if who = uid then raise exception 'own_target'; end if;
  if exists (select 1 from public.member_blocks where blocker = uid and blocked = who and not via_anon) then return; end if;
  perform 1 from public.members where user_id = uid for update;   -- 상한 셈을 줄 세운다(위 · 검사 [6-1] 두 연결 엇갈림)
  if (select count(*) from public.member_blocks where blocker = uid) >= 200 then raise exception 'rate:blocks'; end if;
  insert into public.member_blocks (blocker, blocked, label, via_anon)
    values (uid, who, coalesce(nullif(btrim(lbl), ''), '익명'), false)
    on conflict (blocker, blocked, via_anon) do nothing;
end;
$$;

-- 차단 — 0009 그대로 + 🔴 (R6 검토) 상한 셈 앞에서 내 회원 행을 잠근다(room_block 과 같은 행 · 같은 상한 — 둘이 엇갈려도 200명을 넘지 않게).
--   같은 서명으로 덮어쓴다(권한이 그대로 남는다 · 끝의 권한 블록이 한 번 더 준다). 바꿀 때는 이 파일 쪽을 고친다.
create or replace function public.block_by_target(p_type text, p_id bigint) returns void
  language plpgsql security definer set search_path = public as $$
declare m public.members := public.member_need(); uid uuid := m.user_id; who uuid; lbl text; anon boolean := false;
begin
  if not public.social_target_visible(p_type, p_id) then raise exception 'not_found'; end if;
  who := public.social_target_author(p_type, p_id);
  if who = uid then raise exception 'own_target'; end if;
  perform 1 from public.members where user_id = uid for update;   -- 상한 셈을 줄 세운다(room_block 과 같은 행)
  if (select count(*) from public.member_blocks where blocker = uid) >= 200 then raise exception 'rate:blocks'; end if;
  if p_type = 'post' then
    select p.anon, p.nickname into anon, lbl from public.cm_posts p where p.id = p_id;
  elsif p_type = 'comment' then
    select c.anon, c.nickname into anon, lbl from public.cm_comments c where c.id = p_id;
  else
    select nickname into lbl from public.members where user_id = who;
  end if;
  -- 익명 글이면 이름을 남기지 않는다(막은 사람이 목록에서 글쓴이를 알아내면 안 된다) · 그 차단은 익명 글에만 듣는다
  if coalesce(anon, false) then lbl := '익명'; end if;
  insert into public.member_blocks (blocker, blocked, label, via_anon) values (uid, who, coalesce(lbl, '익명'), coalesce(anon, false))
    on conflict (blocker, blocked, via_anon) do nothing;
end;
$$;

-- 방 사람 — 0009 그대로(자리 번호 · 닉네임 · 학교 · 과팅 팀 · 나인가 · 나갔나) + 끝에 넷.
--   last_read_id · joined_at · left_at — 읽음 「1」(CH-07 · D15 과팅 방에도) · 들어옴·나감 줄(CH-08)이 쓸 칸. 보는 사람은 그대로 **그 방에 지금 있는 사람**뿐(in_room) —
--     다른 방 사람의 읽은 자리·들어온 때는 안 보인다(한 줄도).
--   🔴 (R6 검토) last_read_id 는 **보는 사람이 볼 수 있는 말 중 그 자리 이하의 가장 큰 번호**로 깎는다(없으면 0). 표의 값을 그대로 주면 나를 막은 사람이
--     말할 때(room_send 가 제 읽은 자리를 그 말 번호로 올린다) 그 번호가 내 말 창(막은 사이는 양쪽 다 거른다)에 없는 번호가 되어 — 내가 막지 않았는데
--     못 보는 말이 있다 = '그 사람이 나를 막았다'가 드러났다(진짜 Postgres 로 재현 · 검사 [6-1]). 내 말(늘 보인다)을 읽었나는 깎기 전과 같다 —
--     'X ≤ 그 사람의 자리' 이면 X 가 볼 수 있는 말이라 깎은 자리도 X 이상이다(읽음 「1」 셈이 그대로).
--   blocked_by_me — 🔴 **내가** 이 사람을 (이름으로) 막았나. 참여자 줄이 「차단」 단추 대신 「차단함」을 보이는 데 쓴다
--     (이름을 blocked 로 두지 않는다 — 창에 계정 번호 칸이 없다는 검사 [1] 이 member_blocks 의 계정 번호 칸 이름으로 잰다).
--     나를 막은 사람은 어디에도 싣지 않는다(막힌 사람의 창에서는 늘 거짓 — 차단 자리의 방향 가름과 같은 원칙 · synthesis 9절 3).
--   🔴 칸은 끝에 붙인다 — 0009 가 이 파일 뒤에 다시 들어가도 되게 그 파일이 이 창을 지우고 만든다(검사 [0] 두 바퀴).
create or replace view public.room_members_v with (security_barrier = true) as
  select m.room_id, m.no, m.nickname, m.school, m.side, (m.user_id = auth.uid()) as me, (m.left_at is not null) as gone,
    coalesce((select max(x.id) from public.room_messages x
       where x.room_id = m.room_id and x.id <= m.last_read_id and x.status = 'open'
         and not exists (select 1 from public.member_blocks b where b.via_anon = false
                           and ((b.blocker = auth.uid() and b.blocked = x.sender) or (b.blocker = x.sender and b.blocked = auth.uid())))), 0)::bigint as last_read_id,
    m.joined_at, m.left_at,
    exists (select 1 from public.member_blocks x where not x.via_anon and x.blocker = auth.uid() and x.blocked = m.user_id) as blocked_by_me
  from public.room_members m
  where public.in_room(m.room_id);

-- ------------------------------------------------------------
-- 2-4. 과팅 — R7 (GT-03·04·05 · D23)
-- ------------------------------------------------------------

-- 내 확인 상태 — 0009 의 member_me 를 같은 서명으로 덮어쓴다 + 끝에 gating(과팅 프로필이 있나 · 참/거짓 · GT-05).
--   앱은 이 칸이 거짓이면 과팅 표(gating_posts_v …)를 묻지 않는다 — 전에는 성인 확인만 보고 새 소식(60초마다)이 빈 창을 물었다 · 과팅 탭의 문턱 카드도 이 칸으로 바로 그린다.
--   본인 행에 대한 참/거짓 하나라 새로 드러나는 것이 없다(프로필의 내용은 gating_me 가 따로 준다). 나머지 칸은 0009 그대로 — 바꿀 때는 이 파일 쪽을 고친다.
create or replace function public.member_me() returns json
  language plpgsql stable security definer set search_path = public as $$
declare uid uuid := public.social_uid(); m public.members; d public.verify_docs;
begin
  select * into m from public.members where user_id = uid;
  select * into d from public.verify_docs where user_id = uid order by id desc limit 1;
  return json_build_object(
    'member', case when m.user_id is null then null else json_build_object(
      'nickname', m.nickname, 'school', m.school, 'dept', m.dept, 'via', m.verified_via,
      'verified_at', m.verified_at, 'verify_until', m.verify_until, 'expired', m.verify_until < current_date,
      'adult', m.adult_at is not null,
      'suspended', m.status = 'suspended' and (m.suspended_until is null or m.suspended_until >= now()),
      'suspended_until', m.suspended_until, 'nick_changed_at', m.nick_changed_at,
      'gating', exists (select 1 from public.gating_profiles g where g.user_id = uid)) end,
    'doc', case when d.id is null then null else json_build_object(
      'id', d.id, 'kind', d.kind, 'school', d.school, 'status', d.status, 'reason', d.reason, 'created_at', d.created_at) end
  );
end;
$$;

-- 자리 신청 — 0013 의 gating_apply 를 같은 서명으로 덮어쓴다. 🔴 이 글의 주선자가 거절한 신청이면 같은 글에 다시 못 낸다(declined_before · D23 — 팀 team_apply 와 같다).
--   전에는 화면만 막고 서버는 받았다(on conflict 로 거절된 자리를 다시 'applied' 로 돌렸다 — 거절해도 같은 사람이 값을 맡기고 또 신청했다).
--   주선자가 거절한 신청 = 내 자리 줄이 declined 이고 초대로 생긴 줄이 아니다(invited_by 없음 — 신청은 invited_by 를 비운다 · 성사가 남은 신청을 거절한 줄은 글이 닫혀 어차피 못 낸다).
--   막지 않는 것 — 내가 거절한 초대(invited_by 있음 · 내 결정이다) · 내가 물린 자리(left — 물린 사람은 다시 신청할 수 있다 · 검사 [6] 「다시 신청」) ·
--   거절된 뒤 앉은 팀이 그 사람을 초대하는 길(gating_invite — 앉은 팀의 결정).
--   나머지(문턱 셋 gating_need · 열린 글 · 내 글 · 같은 팀 자리 · 앉을 수 있는 사람 · 빈 자리 · 대기 하나 · 그 글의 값을 맡긴다 · 잠금 차례 글 → 자리)는 0013 그대로.
create or replace function public.gating_apply(p_post bigint, p_side text) returns bigint
  language plpgsql security definer set search_path = public as $$
declare g public.gating_profiles := public.gating_need(); p public.gating_posts; sid bigint; hid bigint;
begin
  if p_side not in ('host', 'guest') then raise exception 'bad_side'; end if;
  select * into p from public.gating_posts where id = p_post and status = 'open' and expires_at > now() for update;
  if not found then raise exception 'post_closed'; end if;
  if p.author = g.user_id then raise exception 'own_target'; end if;
  if p_side = 'host' and not p.open_mates then raise exception 'mates_closed'; end if;
  if exists (select 1 from public.gating_seats where post_id = p_post and user_id = g.user_id and status = 'declined' and invited_by is null) then
    raise exception 'declined_before';
  end if;
  perform public.gating_check_seat(p, g.user_id, p_side);
  if public.gating_joined(p_post, p_side) >= p.size then raise exception 'side_full'; end if;
  if exists (select 1 from public.gating_seats where post_id = p_post and user_id = g.user_id and status in ('joined', 'applied', 'invited')) then
    raise exception 'seat_exists';
  end if;
  hid := public.ticket_hold(g.user_id, 'gating_join', p.price, 'gating_post', p_post);
  insert into public.gating_seats (post_id, side, user_id, status, hold_id) values (p_post, p_side, g.user_id, 'applied', hid)
    on conflict (post_id, user_id) do update set side = excluded.side, status = 'applied', hold_id = excluded.hold_id, invited_by = null
    returning id into sid;
  return sid;
end;
$$;

-- 신청에 답하기 — 0013 의 gating_seat_answer 를 같은 서명으로 덮어쓴다. 🔴 (R7 검토) **받기**는 주선자도 문턱 셋(학교 확인 · 기한 · 정지 아님 · 닉네임 · 성인 · 과팅 프로필)을
--   지난 사람이어야 한다(gating_need). 전에는 social_uid() 만 봐서, 이용이 정지됐거나 학교 확인 기한이 지난 주선자(창 gating_posts_v 에는 글이 0줄)도
--   자리 번호로 이 함수를 바로 부르면 신청을 받아 앉히고 성사까지 만들었다(신청자들이 맡긴 값이 쓰인다 — 진짜 Postgres 탐침으로 재현).
--   **거절**은 그대로 둔다 — 신청자의 값을 돌려주는 일이라 정지된 주선자도 할 수 있어야 한다(자리 물리기 · 글 닫기와 같다).
--   나머지(잠금 차례 글 → 자리 · 주선자만 · 신청한 자리만 · 앉을 수 있는 사람 gating_check_seat · 빈 자리 · 성사)는 0013 그대로 — 바꿀 때는 이 파일 쪽을 고친다.
create or replace function public.gating_seat_answer(p_seat bigint, p_accept boolean) returns bigint
  language plpgsql security definer set search_path = public as $$
declare uid uuid := public.social_uid(); s public.gating_seats; p public.gating_posts; pid bigint;
begin
  if coalesce(p_accept, false) then perform public.gating_need(); end if;
  select post_id into pid from public.gating_seats where id = p_seat;
  if pid is null then raise exception 'not_found'; end if;
  select * into p from public.gating_posts where id = pid for update;   -- 글 → 자리(0013 gating_invite_answer 의 🔴)
  if p.author <> uid then raise exception 'not_author'; end if;
  select * into s from public.gating_seats where id = p_seat and status = 'applied' for update;
  if not found then raise exception 'not_found'; end if;
  if not coalesce(p_accept, false) then
    update public.gating_seats set status = 'declined' where id = s.id;
    perform public.ticket_settle(s.hold_id, 'returned');
    return null;
  end if;
  if p.status <> 'open' then raise exception 'post_closed'; end if;
  perform public.gating_check_seat(p, s.user_id, s.side);
  if public.gating_joined(p.id, s.side) >= p.size then raise exception 'side_full'; end if;
  update public.gating_seats set status = 'joined' where id = s.id;
  return public.gating_try_match(p.id);
end;
$$;

-- 과팅 글 — 0013 그대로(칸 · 보이는 글) + 끝에 my_invited. 바뀐 것 둘:
--   · my_invited — 내 자리 줄이 초대로 생겼나(나에 대한 칸 — my_status · my_side · my_seat 과 같은 꼴 · 남의 자리는 싣지 않는다).
--     앱이 「거절됐어요」(주선자가 거절한 신청 — 위 declined_before)와 「내가 거절한 초대」(다시 신청할 수 있다)를 가른다.
--   · 🔴 host_joined · guest_joined · waiting 은 **보는 사람 기준** — 서로 막은 사이(이름 차단 via_anon false · 어느 쪽이든)의 자리는 세지 않는다.
--     자리 창(gating_seats_v)이 그 자리를 빼므로, 표의 수를 그대로 내면 자리판에 칸은 하나인데 묶음 제목은 「2/3」이라
--     아무도 막은 적 없는 학생이 '이 글에 앉은 누군가가 나를 막았다'를 알았다(R4 comment_count · R6 last_read_id 와 같은 원칙 · 검사 [6-2]).
--     서버 함수(성사 · 빈 자리 셈)는 이 칸이 아니라 표를 센다(gating_joined) — 깎은 수는 보이는 데만 쓴다.
--   · 🔴 (R7 검토) 앉은 사람 셈의 문도 자리 창과 같다 — 열린 글이거나 내가 앉은 글일 때만 센다(자리 창은 그 밖에서 앉은 칸을 안 준다 ·
--     신고로 내려간 글에서 신청·초대만 한 사람에게 칸은 0 인데 셈만 「2/2」였다 — 탐침 · 검사 [6-2]).
--   🔴 칸은 끝에 붙인다 — 0013 이 이 파일 뒤에 다시 들어가도 되게 그 파일이 이 창을 지우고 만든다(검사 [0] 두 바퀴) · 칸의 꼴(integer · bigint)은 0013 그대로.
create or replace view public.gating_posts_v with (security_barrier = true) as
  select p.id, p.nickname, p.school, p.dept, p.gender, p.mode, p.size, p.open_mates, p.when_pref, p.area, p.body, p.price,
    p.status, p.created_at, p.expires_at, (p.author = auth.uid()) as mine,
    (select count(*)::integer from public.gating_seats s where s.post_id = p.id and s.side = 'host' and s.status = 'joined'
       and (p.status = 'open' or exists (select 1 from public.gating_seats me where me.post_id = p.id and me.user_id = auth.uid() and me.status = 'joined'))
       and not exists (select 1 from public.member_blocks x where x.via_anon = false and ((x.blocker = auth.uid() and x.blocked = s.user_id) or (x.blocker = s.user_id and x.blocked = auth.uid())))) as host_joined,
    (select count(*)::integer from public.gating_seats s where s.post_id = p.id and s.side = 'guest' and s.status = 'joined'
       and (p.status = 'open' or exists (select 1 from public.gating_seats me where me.post_id = p.id and me.user_id = auth.uid() and me.status = 'joined'))
       and not exists (select 1 from public.member_blocks x where x.via_anon = false and ((x.blocker = auth.uid() and x.blocked = s.user_id) or (x.blocker = s.user_id and x.blocked = auth.uid())))) as guest_joined,
    (select s.status from public.gating_seats s where s.post_id = p.id and s.user_id = auth.uid()) as my_status,
    (select s.side from public.gating_seats s where s.post_id = p.id and s.user_id = auth.uid()) as my_side,
    (select s.id from public.gating_seats s where s.post_id = p.id and s.user_id = auth.uid()) as my_seat,
    (select r.id from public.rooms r where r.kind = 'gating' and r.ref_id = p.id and public.in_room(r.id)) as room_id,
    (select count(*) from public.gating_seats s where s.post_id = p.id and s.status = 'applied' and p.author = auth.uid()
       and not exists (select 1 from public.member_blocks x where x.via_anon = false and ((x.blocker = auth.uid() and x.blocked = s.user_id) or (x.blocker = s.user_id and x.blocked = auth.uid())))) as waiting,
    (select s.invited_by is not null from public.gating_seats s where s.post_id = p.id and s.user_id = auth.uid()) as my_invited
  from public.gating_posts p
  where public.i_am_gating_ready()
    and ((p.status = 'open' and p.expires_at > now() and not exists (select 1 from public.member_blocks x where x.via_anon = false and ((x.blocker = auth.uid() and x.blocked = p.author) or (x.blocker = p.author and x.blocked = auth.uid()))))
         or exists (select 1 from public.gating_seats s where s.post_id = p.id and s.user_id = auth.uid() and s.status in ('joined', 'applied', 'invited')));

-- ------------------------------------------------------------
-- 2-5. 지갑 — R8 (W01 · W05 · D12)
-- ------------------------------------------------------------

-- 하루의 시작 — 그 시각이 든 **한국 날짜**(Asia/Seoul)의 0시 = 전날 UTC 15:00. 서버만 부른다(아래 earn_grant 의 하루 상한 · wallet_me 의 오늘 받은 수 —
--   둘이 같은 경계를 써야 화면의 「오늘 2번」과 서버의 막음이 엇갈리지 않는다). 시각을 받는 꼴은 검사가 경계 두 시각(UTC 14:59:59 · 15:00:00)을 넣어 재려는 것(계정 번호는 받지 않는다).
create or replace function public.social_day_start(p_at timestamptz default now()) returns timestamptz
  language sql stable set search_path = public as $$
  select (date_trunc('day', (coalesce(p_at, now()) at time zone 'Asia/Seoul'))) at time zone 'Asia/Seoul'
$$;

-- 적립(0010 의 earn_grant 를 같은 서명으로 덮어쓴다 · 서버만) — 🔴 하루 상한을 **한국 날짜**로 센다(D12 · W05).
--   전에는 24시간 굴러가는 창(created_at > now() - 24시간)이라 「오늘 다 받았어요」 뒤 다시 받을 수 있는 때가 받은 시각마다 달랐다(화면이 「자정에 다시」라고 쓰면 거짓) ·
--   이제 한국 0시에 풀린다(social_day_start).
--   🔴 셈-후-넣기 상한이라 셈 앞에서 그 사람의 지갑 행을 잠근다(R6 검토 약속 — room_block · block_by_target 과 같은 꼴): 같은 사람에게 같은 규칙의 적립이 동시에 둘 오면
--      (워커 재시도 · 두 운영자 승인) 둘 다 상한 전의 수를 세고 넣어 하루 상한을 넘었다. 뒤의 것은 앞 판이 끝날 때까지 기다렸다가 새로 센다(검사 [3-1] 두 연결 엇갈림).
--   나머지(규칙 값 0 이면 안 줌 · ref 하나에 한 번 · 준 수를 돌려줌)는 0010 그대로 — 바꿀 때는 이 파일 쪽을 고친다.
create or replace function public.earn_grant(p_uid uuid, p_rule text, p_ref text) returns integer
  language plpgsql security definer set search_path = public as $$
declare r public.earn_rules; n integer;
begin
  select * into r from public.earn_rules where key = p_rule;
  if not found or r.tokens = 0 then return 0; end if;
  if r.per_day > 0 then
    insert into public.wallets (user_id) values (p_uid) on conflict (user_id) do nothing;
    perform 1 from public.wallets where user_id = p_uid for update;   -- 하루 상한 셈을 줄 세운다(위)
    select count(*) into n from public.token_ledger
      where user_id = p_uid and reason = 'earn:' || p_rule and created_at >= public.social_day_start(now());
    if n >= r.per_day then return 0; end if;
  end if;
  if public.wallet_add(p_uid, 0, r.tokens, 'earn:' || p_rule, p_ref, 'earn:' || p_rule || ':' || p_uid::text || ':' || coalesce(p_ref, '')) then
    return r.tokens;
  end if;
  return 0;
end;
$$;

-- 지갑 한 번에(0010 의 wallet_me 를 같은 서명으로 덮어쓴다 · 학생) — 받는 법 줄(earn)마다 칸 둘 · 끝에 확인 중 수:
--   used — 오늘(한국 날짜 · social_day_start) 그 규칙으로 받은 수 — 「하루 5번 · 오늘 2번」 · 「오늘 다 받았어요」(earn_grant 의 하루 상한과 같은 경계)
--   done — **한 번짜리** 규칙을 받았나 — 「받았어요」. 한 번짜리 = 서버가 ref 'once' 로 주는 규칙(학교 확인 0009 · 첫 로그인 0010).
--          🔴 per_day 0 은 '상한 없음'이지 '한 번'이 아니다(합격 인증·제보는 인증마다 준다 — claim:<번호>) → 장부의 idem('earn:<규칙>:<나>:once')으로 가른다.
--   claims_pending — 내가 올린 인증·제보 중 확인을 기다리는 수(지갑 카드의 「확인 중 n ›」 · W01)
--   나머지(잔액 · 맡긴 것 · 종류마다 이번 주 무료 · 값표 · 받는 법은 값이 0 보다 큰 규칙만 · 묶음 · 배지)는 0010 그대로 — 🔴 이번 주 무료의 주 열쇠는 아직 'IYYY-IW'(W12 몫).
create or replace function public.wallet_me() returns json
  language plpgsql stable security definer set search_path = public as $$
declare uid uuid := public.social_uid(); w public.wallets; d0 timestamptz := public.social_day_start(now());
begin
  select * into w from public.wallets where user_id = uid;
  return json_build_object(
    'paid', coalesce(w.paid, 0), 'free', coalesce(w.free, 0),
    'held', (select count(*) from public.ticket_holds where user_id = uid and status = 'held'),
    'held_tokens', (select coalesce(sum(d_paid + d_free), 0) from public.ticket_holds where user_id = uid and status = 'held'),
    'kinds', (select coalesce(json_agg(json_build_object('kind', k.kind, 'label', k.label, 'weekly_free', k.weekly_free,
                'default_price', k.default_price,
                'free_left', greatest(k.weekly_free - coalesce((select u.used from public.ticket_free_uses u
                   where u.user_id = uid and u.kind = k.kind and u.week = to_char(now(), 'IYYY-IW')), 0), 0)) order by k.kind), '[]'::json)
              from public.ticket_kinds k),
    'prices', (select coalesce(json_object_agg(key, tokens), '{}'::json) from public.token_prices),
    'earn', (select coalesce(json_agg(json_build_object('key', r.key, 'tokens', r.tokens, 'per_day', r.per_day, 'label', r.label,
                'used', (select count(*) from public.token_ledger l where l.user_id = uid and l.reason = 'earn:' || r.key and l.created_at >= d0),
                'done', exists (select 1 from public.token_ledger l where l.idem = 'earn:' || r.key || ':' || uid::text || ':once'))
              order by r.tokens desc, r.key), '[]'::json)
             from public.earn_rules r where r.tokens > 0),
    'packs', (select coalesce(json_agg(json_build_object('key', key, 'tokens', tokens, 'price_krw', price_krw, 'label', label) order by price_krw), '[]'::json)
              from public.token_packs where active),
    'badges', (select count(*) from public.member_badges where user_id = uid),
    'claims_pending', (select count(*) from public.earn_claims c where c.user_id = uid and c.status = 'pending')
  );
end;
$$;

-- 길 없는 적립 셋 — 앱에 할 길이 없다(가게 리뷰: 학생지도에 리뷰 쓰기가 없다 · 장소 제안: 올리기 종류에 없다 · 팀 활동 완료: 주는 함수가 없다 — wallet-ux-compare 2절).
--   값 0 이면 wallet_me 가 보내지 않고(where tokens > 0) earn_grant 도 주지 않는다 → 지갑의 「토큰 받는 법」에 누를 수 없는 줄이 서지 않는다.
--   🔴 길이 생기는 단계에서 이 줄을 고치고 값을 다시 정한다(0010 의 seed 는 on conflict do nothing 이라 이 파일이 다시 들어가면 0 으로 돌아간다)
update public.earn_rules set tokens = 0 where key in ('map.review', 'map.suggest', 'team.done') and tokens <> 0;

-- ------------------------------------------------------------
-- 3. 권한 — 이 파일이 만들거나 덮어쓴 것
-- ------------------------------------------------------------
revoke all on table public.cm_boards_v, public.cm_posts_v, public.cm_comments_v, public.team_offers_v, public.room_members_v, public.gating_posts_v from public, anon, authenticated;
grant select on table public.cm_boards_v, public.cm_posts_v, public.cm_comments_v, public.team_offers_v, public.room_members_v, public.gating_posts_v to authenticated;

do $$
declare
  -- 학생이 부른다 — 단계마다 여기에 이름을 더한다(빠지면 Supabase 기본값 '모두 실행'이 남는다 · 검사 [1] 이 잡는다)
  client_fns text[] := array['post_edit', 'comment_accept', 'team_apply', 'team_offer_answer', 'team_offer_cancel', 'team_post_close', 'room_block', 'block_by_target',
    'member_me', 'gating_apply', 'gating_seat_answer', 'wallet_me'];
  -- 서버만(도우미) — 덮어써도 권한은 남지만 이 파일만 넣었을 때도 닫혀 있게 한 번 더(학생·anon 실행 금지)
  server_fns text[] := array['social_target_visible', 'team_forget', 'social_day_start', 'earn_grant'];
  f record;
begin
  for f in select p.oid::regprocedure as sig, p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and p.proname = any (client_fns || server_fns) loop
    execute format('revoke all on function %s from public, anon, authenticated', f.sig);
    execute format('grant execute on function %s to service_role', f.sig);
    if f.proname = any (client_fns) then execute format('grant execute on function %s to authenticated', f.sig); end if;
  end loop;
end $$;
