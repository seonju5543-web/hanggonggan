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
--     (R8 때는 이번 주 무료 횟수의 주 열쇠가 DB 시간대였다 — R10 W12 가 한국 주로 옮겼다 · 아래 2-9 social_week_key)
--
--   ■ R10 P1 서버(synthesis 6절 10번 — RC-09·10·13·14·15 · CH-07·08·09·10·13 · GT-10·11·13·16 · W09·12·13 · 앞 단계 화면이 미뤄 둔 칸)
--     팀(2-6)
--       표   team_posts + mode(online·offline·both) · area(만나는 지역 20자 — 온라인이면 비운다) · 새 team_post_roles(글·역할마다 need·joined — RC-09 역할별 인원) ·
--            team_offers + seen_at(팀장이 처음 본 때) · left_at(받은 뒤 나간 때) · team_cards + activity_ids(찾는 공고 다섯까지)
--       함수 team_post_create(+p_needs · p_mode · p_area — 🔴 옛 9인자는 지운다 · need = 역할별 합) ·
--            team_post_update(고치기 — 🔴 맡은 사람이 있는 역할은 빼거나 그 아래로 줄이지 못한다 need_below · 다 차면 닫고 기다리던 신청을 돌려준다) ·
--            team_post_reopen(닫힌 글 다시 열기 — 다 찼으면 post_full) · team_member_leave(받은 사람이 팀에서 나가기 — 🔴 맡긴 토큰은 오가지 않는다) ·
--            team_offer_seen(받은 사람만 · 처음 본 때만 적는다) · 덮어씀 team_apply · team_offer_answer(🔴 그 역할 자리가 차면 role_full · 잠금은 글 → 신청 → 역할) ·
--            team_card_save(+p_activity_ids — 🔴 옛 5인자는 지운다 · 안 주면 그대로) · 서버만 team_needs_ok · team_activity_ids_ok
--       창   team_posts_v + mode · area · seats(역할별 need·joined) · author_wins(합격 인증 수) · reply_hours(90일 안 답한 신청 대기의 가운데 값 · 세 건부터 · 구간) ·
--                          apply_n · seen_n(🔴 남에게는 세 건부터 — D24) ·
--            team_offers_v + seen(🔴 보낸 사람에게만) · left_at · hold_id(🔴 보낸 사람에게만 — 지갑 「맡긴 토큰」 줄의 짝) ·
--            team_cards_v + activity_ids · reply_hours · 새 team_card_counts_v(공고마다 열린 카드 수 — 내 카드·서로 막은 사이·닫힌 카드는 빼고)
--     대화(2-7)
--       표   room_members + muted · room_messages + deleted_at · 새 room_plans(방 약속 — 때·곳·정한 자리 · 살아 있는 것은 하나)
--       함수 room_mute · room_message_delete(내 말 · 10분 안 — too_late) · room_plan_set(때는 지금 뒤 60일 안 · 곳 20자 · 연락처 거름 · 하루 20) · room_plan_cancel
--       창   rooms_v + muted · last_deleted(마지막 말이 지운 말 — 안 읽은 수에서도 뺀다) · room_messages_v 지운 말은 body null + deleted ·
--            새 room_plans_v(정한 자리 번호 · mine · 🔴 서로 막은 사이가 정한 약속은 거른다)
--     과팅(2-8)
--       표   gating_seats + expires_at(신청·초대 72시간) · ended(expired·host·self·match) ·
--                          host_declined(🔴 끈적 표식 — 주선자가 한 번 거절한 사람은 초대를 거쳐도 같은 글에 다시 못 낸다 · D23) ·
--            gating_profiles + avoid(none·dept·school) · avoid_since · 새 gating_join_codes(친구 부르기 링크 — 48시간 · 한 번)
--       함수 서버만 gating_avoid_pair · 덮어씀 gating_check_seat(피하기 — 주선자·맞은편 앉은 사람) · gating_me(+avoid · avoid_since) ·
--            gating_profile_save(+p_avoid — 🔴 옛 5인자는 지운다 · 안 주면 그대로) · gating_invite · gating_apply(72시간) · gating_invite_answer ·
--            gating_seat_answer(🔴 기한 지난 줄은 -1 — 맡긴 것을 돌려준다) · gating_run_expiry(🔴 자리 만료를 먼저 — 글을 잠그고 상태를 다시 본다) ·
--            gating_try_match · gating_commit_match(피하기 사이는 맺지 않는다) ·
--            gating_join_code_make · gating_join_code_peek · gating_join_code_use(🔴 실패는 모두 cannot_join — 코드가 있는지도 알려 주지 않는다)
--       창   gating_posts_v + my_expires_at · my_ended(🔴 피하기 사이의 열린 글과 앉은 자리 셈도 거른다) ·
--            gating_seats_v + expires_at(신청·초대 줄만 · 🔴 피하기 사이의 앉은 자리는 숨긴다 — 같은 글에 앉은 사람은 본다) · gating_requests_v + matched_at(GT-16)
--     지갑(2-9)
--       표   members + invite_code · token_orders + refund_requested_at
--       함수 서버만 social_week_key(🔴 한국 주 — 월요일 0시) · 덮어씀 ticket_hold · ticket_settle(그 열쇠) · wallet_me(+week_resets_at — 다음 한국 월요일 0시) ·
--            invite_code_me(내 초대 코드 6자) · invite_use_code(받은 코드 넣기 — 학교 확인 14일 안 · 한 번 · 코드 주인은 30일에 열 명까지 토큰을 받는다) ·
--            order_refund_request(쓰지 않은 산 토큰의 환불 요청 **때만** 적는다 — 🔴 결제·환불 API 는 부르지 않는다 · 토큰 그대로 · 시간당 3)
--     탈퇴(2-10) social_ux_forget — 내가 정한 약속 · 만든 부르기 코드를 지운다(social_forget_hooks)
--
--   ■ R10 검토(2026-12-23) — 진짜 Postgres 탐침으로 재현한 셋
--     과팅 부르기 링크 + 피하기 — 호스트 팀 자리는 늘 글쓴이와 같은 학교라, 글쓴이나 링크를 받은 친구가 「같은 학교 피하기」면 peek 는 글을 알려 주는데
--          창이 그 글·자리를 숨겨 친구가 링크를 열어도 「볼 수 없는 글」이었다 → 표 gating_join_codes + peeked_by(처음 연 사람이 코드를 잡는다 — 한 코드 한 사람 · D21) ·
--          잡은 사람에게는 그 글과 **그 팀**의 앉은 자리·셈이 피하기를 넘어 보인다(gating_posts_v · gating_seats_v — 같은 팀은 원래 아는 사이 · 맞은편 팀은 그대로 거른다) ·
--          peek 는 이미 그 글에 앉은 사람(만든 사람이 제 링크를 눌러 본 것)은 잡지 않는다 · use 는 잡은 사람만(남이 잡은 코드는 cannot_join) · 탈퇴하면 잡은 표시를 지운다
--     환불 요청 — 'used' 를 주문마다 따로 재 산 토큰 80개로 55개짜리 주문 둘을 모두 요청할 수 있었다 → 이미 요청한(아직 안 돌려준) 다른 주문의 토큰을 빼고 잰다
--          (돌려주기는 운영자 order_refund 가 그때 다시 잰다 · 워커는 'refunded' 일 때만 결제를 취소한다 — 돈이 더 나가지는 않았다)
--     지원 — 역할마다 자리를 둔 글에 역할 없이 내는 지원을 받지 않는다(bad_role — 받으면 총원만 차고 역할 자리는 비어 보였다 · 앱은 늘 역할을 고른다)
--
--   ■ 다음 단계 몫: 알림(CH-12 · RC-16 — D6 2단계) · 관리자 환불 요청 목록 · 공고 시트 「팀 찾는 사람 n」(창 team_card_counts_v 는 있다 — D18 시안 먼저)
--
-- 🔴 덮어쓰기 규칙
--   · 함수는 같은 서명으로만 바꾼다(create or replace — 권한이 그대로 남는다 · 끝의 권한 블록이 한 번 더 준다). 인자 꼴이 바뀌면 drop 뒤 새로.
--   · 창에 칸을 더할 때는 **끝에 붙인다**(Postgres 는 create or replace view 로 칸을 줄이거나 차례를 바꾸지 못한다).
--     그래서 0011 은 이 파일 뒤에 다시 넣어도 되게 칸이 늘어난 창 둘(cm_boards_v · cm_posts_v)을 지우고 다시 만든다(그 파일의 「5. 창」 머리) ·
--     0012 도 같은 까닭으로 team_offers_v 를 지우고 다시 만든다(R5) · 0009 는 room_members_v 를(R6) · 0013 은 gating_posts_v 를(R7) ·
--     R10 에서 0009 는 rooms_v · room_messages_v 를, 0012 는 team_posts_v · team_cards_v 를, 0013 은 gating_seats_v · gating_requests_v 를 더 지운다.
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
-- 2-6. 팀 모집 P1 — R10 (RC-09 · 10 · 13 · 14 · 15 · R8 검토 맡긴 값 번호)
-- ------------------------------------------------------------

-- 칸 — 학생은 표를 못 쓴다(쓰기는 아래 함수만 · 0012 의 RLS 그대로)
alter table public.team_posts add column if not exists mode text check (mode is null or mode in ('online', 'offline', 'both'));   -- RC-10 진행 방식
alter table public.team_posts add column if not exists area text check (area is null or char_length(area) <= 20);               -- RC-10 지역(오프라인 · 둘 다일 때만)
alter table public.team_offers add column if not exists seen_at timestamptz;   -- RC-14 받은 사람이 처음 본 때(팀장이 지원자 묶음을 열 때)
alter table public.team_offers add column if not exists left_at timestamptz;   -- RC-13 받아들여진 사람이 팀에서 나간 때
alter table public.team_cards add column if not exists activity_ids text[] not null default '{}'
  check (coalesce(array_length(activity_ids, 1), 0) <= 5);                    -- RC-15 찾는 공고(5개까지)

-- 역할마다 자리(RC-09) — 글 하나에 역할 줄 여럿. 옛 글(역할마다 인원을 안 준 글)은 줄이 없고 총원(need · joined)만 쓴다.
create table if not exists public.team_post_roles (
  post_id  bigint not null references public.team_posts on delete cascade,
  role     text not null check (char_length(role) between 1 and 12),
  need     smallint not null check (need between 1 and 10),
  joined   smallint not null default 0 check (joined >= 0),
  primary key (post_id, role)
);
alter table public.team_post_roles enable row level security;
revoke all on table public.team_post_roles from public, anon, authenticated;

-- 역할마다 인원이 맞는가(서버만 · 쓰기·고치기가 같이 쓴다) — 역할 수와 같은 길이 · 한 역할 1~10 · 합 1~10(총원 칸 need 의 범위)
create or replace function public.team_needs_ok(p_roles text[], p_needs integer[]) returns boolean
  language sql immutable set search_path = public as $$
  select coalesce(array_length(p_needs, 1), 0) = coalesce(array_length(p_roles, 1), 0)
     and coalesce(array_length(p_needs, 1), 0) > 0
     and not exists (select 1 from unnest(p_needs) n where n is null or n not between 1 and 10)
     and (select sum(n) from unnest(p_needs) n) between 1 and 10
$$;

-- 모집 글 쓰기 — 0012 의 team_post_create 에 셋째 묶음(역할마다 인원 · 진행 · 지역)을 더한다. 🔴 인자 꼴이 바뀌므로 옛 9인자를 지우고 새로 만든다.
--   p_needs — 역할마다 인원(RC-09 · p_roles 와 같은 차례). 주면 총원(need)은 그 합이다(넘긴 p_need 는 버린다) · 안 주면 옛 꼴 그대로 총원만.
--   p_mode — 'online' · 'offline' · 'both' 또는 비움(bad_mode) · p_area — 20자(bad_area) · 온라인이면 남기지 않는다 · 🔴 연락처 검사에 지역도 넣는다(RC-10).
--   나머지(역할 · 연락처 · 하루 5개 · 값 · 마감 1~60일)는 0012 그대로.
drop function if exists public.team_post_create(text, text, text, text, text[], integer, boolean, integer, integer);
create or replace function public.team_post_create(
  p_activity_id text, p_activity_title text, p_title text, p_body text,
  p_roles text[], p_need integer, p_same_school boolean, p_days integer, p_price integer,
  p_needs integer[] default null, p_mode text default null, p_area text default null
) returns bigint
  language plpgsql security definer set search_path = public as $$
declare m public.members := public.member_need(); pid bigint; i integer;
  v_title text := btrim(coalesce(p_title, '')); v_body text := btrim(coalesce(p_body, ''));
  v_price integer := public.ticket_price_ok(p_price);
  v_mode text := nullif(btrim(coalesce(p_mode, '')), ''); v_area text := nullif(btrim(coalesce(p_area, '')), '');
  v_need integer := p_need;
begin
  if not public.team_roles_ok(p_roles) then raise exception 'bad_roles'; end if;
  if p_needs is not null then
    if not public.team_needs_ok(p_roles, p_needs) then raise exception 'bad_needs'; end if;
    select sum(n) into v_need from unnest(p_needs) n;
  end if;
  if v_mode is not null and v_mode not in ('online', 'offline', 'both') then raise exception 'bad_mode'; end if;
  if v_mode = 'online' or v_mode is null then v_area := null; end if;
  if v_area is not null and char_length(v_area) > 20 then raise exception 'bad_area'; end if;
  if public.social_has_contact(v_title || ' ' || v_body || ' ' || array_to_string(coalesce(p_roles, '{}'), ' ') || ' ' || coalesce(v_area, ''), true) then
    raise exception 'contact';
  end if;
  perform public.social_rate('public.team_posts', 'author', m.user_id, 5, 'team_posts');
  insert into public.team_posts (author, nickname, school, activity_id, activity_title, title, body, roles, need, same_school, price, expires_at, mode, area)
    values (m.user_id, m.nickname, m.school, nullif(btrim(coalesce(p_activity_id, '')), ''), nullif(btrim(coalesce(p_activity_title, '')), ''),
            v_title, v_body, coalesce(p_roles, '{}'), v_need, coalesce(p_same_school, false), v_price,
            now() + make_interval(days => least(greatest(coalesce(p_days, 30), 1), 60)), v_mode, v_area)
    returning id into pid;
  if p_needs is not null then
    for i in 1 .. array_length(p_roles, 1) loop
      insert into public.team_post_roles (post_id, role, need) values (pid, p_roles[i], p_needs[i]);
    end loop;
  end if;
  return pid;
end;
$$;

-- 모집 글 고치기(RC-13) — 글쓴이만 · 열린 글이나 마감한 글(신고로 내려간 글은 not_found).
--   🔴 이미 들어온 사람보다 인원을 줄이지 못한다(need_below — 총원 · 역할마다 · 사람이 든 역할은 빼지 못한다).
--   값을 바꿔도 이미 온 신청은 그때 맡긴 값 그대로다(ticket_holds.price) · 마감 날은 그대로(다시 열기가 새로 정한다).
--   🔴 고쳐서 자리가 다 차면(열린 글) 저절로 마감하고 기다리던 신청을 마감으로 끝내 돌려준다(받기로 차는 것과 같은 일 · 잠금 차례 글 → 신청).
--   나머지 검사(역할 · 인원 · 진행 · 지역 · 연락처 · 값)는 쓰기와 같다.
create or replace function public.team_post_update(p_id bigint, p_title text, p_body text, p_roles text[], p_needs integer[], p_mode text, p_area text,
  p_same_school boolean, p_price integer, p_activity_id text, p_activity_title text) returns void
  language plpgsql security definer set search_path = public as $$
declare m public.members := public.member_need(); p public.team_posts; i integer; o record;
  v_title text := btrim(coalesce(p_title, '')); v_body text := btrim(coalesce(p_body, ''));
  v_price integer := public.ticket_price_ok(p_price);
  v_mode text := nullif(btrim(coalesce(p_mode, '')), ''); v_area text := nullif(btrim(coalesce(p_area, '')), '');
  v_need integer;
begin
  select * into p from public.team_posts where id = p_id and author = m.user_id and status in ('open', 'closed') for update;
  if not found then raise exception 'not_found'; end if;
  if not public.team_roles_ok(p_roles) then raise exception 'bad_roles'; end if;
  if p_needs is not null and not public.team_needs_ok(p_roles, p_needs) then raise exception 'bad_needs'; end if;
  if v_mode is not null and v_mode not in ('online', 'offline', 'both') then raise exception 'bad_mode'; end if;
  if v_mode = 'online' or v_mode is null then v_area := null; end if;
  if v_area is not null and char_length(v_area) > 20 then raise exception 'bad_area'; end if;
  if public.social_has_contact(v_title || ' ' || v_body || ' ' || array_to_string(coalesce(p_roles, '{}'), ' ') || ' ' || coalesce(v_area, ''), true) then
    raise exception 'contact';
  end if;
  -- 사람이 든 역할 줄을 빼거나 그 아래로 줄이지 못한다(역할 줄은 글 줄을 잠근 뒤라 바뀌지 않는다)
  if exists (select 1 from public.team_post_roles r where r.post_id = p.id and r.joined > 0
             and (p_needs is null or not (r.role = any (p_roles))
                  or r.joined > p_needs[array_position(p_roles, r.role)])) then
    raise exception 'need_below';
  end if;
  v_need := case when p_needs is not null then (select sum(n) from unnest(p_needs) n) else p.need end;
  if v_need < p.joined then raise exception 'need_below'; end if;
  update public.team_posts set title = v_title, body = v_body, roles = coalesce(p_roles, '{}'), need = v_need, mode = v_mode, area = v_area,
    same_school = coalesce(p_same_school, false), price = v_price,
    activity_id = nullif(btrim(coalesce(p_activity_id, '')), ''), activity_title = nullif(btrim(coalesce(p_activity_title, '')), '')
    where id = p.id;
  if p_needs is not null then
    delete from public.team_post_roles r where r.post_id = p.id and not (r.role = any (p_roles));
    for i in 1 .. array_length(p_roles, 1) loop
      insert into public.team_post_roles (post_id, role, need) values (p.id, p_roles[i], p_needs[i])
        on conflict (post_id, role) do update set need = excluded.need;
    end loop;
  else
    delete from public.team_post_roles r where r.post_id = p.id;
  end if;
  if p.status = 'open' and p.joined >= v_need then
    update public.team_posts set status = 'closed' where id = p.id;
    for o in select id, hold_id from public.team_offers where post_id = p.id and status = 'waiting' for update loop
      update public.team_offers set status = 'cancelled', ended_by = 'post' where id = o.id;
      perform public.ticket_settle(o.hold_id, 'returned');
    end loop;
  end if;
end;
$$;

-- 다시 열기(RC-13) — 마감한 글을 모집 중으로. 글쓴이만 · 신고로 내려간 글(hidden)·열린 글은 not_found · 🔴 자리가 다 찼으면 post_full(나간 사람이 있어야 빈자리).
--   마감 날은 고른 날만큼 새로(1~60일 — 쓰기와 같다).
create or replace function public.team_post_reopen(p_id bigint, p_days integer) returns void
  language plpgsql security definer set search_path = public as $$
declare m public.members := public.member_need(); p public.team_posts;
begin
  select * into p from public.team_posts where id = p_id and author = m.user_id and status = 'closed' for update;
  if not found then raise exception 'not_found'; end if;
  if p.joined >= p.need then raise exception 'post_full'; end if;
  update public.team_posts set status = 'open', expires_at = now() + make_interval(days => least(greatest(coalesce(p_days, 7), 1), 60)) where id = p.id;
end;
$$;

-- 팀에서 나가기(RC-13) — 받아들여진 팀원만(지원으로 들어온 사람 · 영입 제안을 받아 들어온 사람) · 팀장은 나가지 못한다(글을 닫는다).
--   🔴 맡긴 값은 돌아오지 않는다 — 받을 때 이미 쓰였다(누구에게도 가지 않았다 · 0012 ①). 토큰은 오가지 않는다.
--   그 신청 줄에 나간 때 · 글의 총원 −1 · 그 역할 자리 −1 · 팀 방에서 나간다(room_leave 와 같은 일). 잠금 차례는 글 → 신청 → 역할.
create or replace function public.team_member_leave(p_post bigint) returns void
  language plpgsql security definer set search_path = public as $$
declare m public.members := public.member_need(); p public.team_posts; o public.team_offers;
begin
  select * into p from public.team_posts where id = p_post for update;
  if not found or p.author = m.user_id then raise exception 'not_found'; end if;
  select * into o from public.team_offers
    where post_id = p.id and status = 'accepted' and left_at is null
      and ((kind = 'apply' and from_user = m.user_id) or (kind = 'scout' and to_user = m.user_id))
    order by id desc limit 1 for update;
  if not found then raise exception 'not_found'; end if;
  update public.team_offers set left_at = now() where id = o.id;
  update public.team_posts set joined = greatest(joined - 1, 0) where id = p.id;
  if o.role is not null then
    update public.team_post_roles set joined = greatest(joined - 1, 0) where post_id = p.id and role = o.role;
  end if;
  update public.room_members set left_at = now()
    where user_id = m.user_id and left_at is null and room_id in (select r.id from public.rooms r where r.kind = 'team' and r.ref_id = p.id);
end;
$$;

-- 받은 신청을 봤다(RC-14) — 받은 사람만 · 처음 한 번(seen_at 이 빈 줄만) · 팀장이 지원자 묶음을 열 때 앱이 부른다. 바꾼 줄 수를 돌려준다.
--   보낸 사람이 불러도 바뀌는 줄은 0(제 신청을 '봤다'로 꾸밀 수 없다).
create or replace function public.team_offer_seen(p_ids bigint[]) returns integer
  language plpgsql security definer set search_path = public as $$
declare uid uuid := public.social_uid(); n integer;
begin
  if coalesce(array_length(p_ids, 1), 0) > 100 then raise exception 'bad_ids'; end if;
  update public.team_offers set seen_at = now() where id = any (coalesce(p_ids, '{}')) and to_user = uid and seen_at is null;
  get diagnostics n = row_count;
  return n;
end;
$$;

-- 지원(0014 R5 판을 같은 서명으로 덮어쓴다) — 🔴 (RC-09) 그 글이 역할마다 자리를 두었으면 다 찬 역할로는 못 낸다(role_full) · 역할 없이도 못 낸다(bad_role · R10 검토).
--   나머지(마감 · 내 글 · 같은 학교 · 차단 · 대기 하나 · 거절된 사람 declined_before · 역할 확인 · 연락처 · 값 맡기기)는 R5 판 그대로.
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
  -- (R10 검토) 역할마다 자리를 둔 글은 맡을 역할을 골라야 한다 — 역할 없는 지원을 받으면 총원만 차고 역할 자리는 비어 보였다(마감인데 「디자인 0/1」)
  if v_role is null and exists (select 1 from public.team_post_roles r where r.post_id = p_post) then raise exception 'bad_role'; end if;
  if v_role is not null and exists (select 1 from public.team_post_roles r where r.post_id = p_post and r.role = v_role and r.joined >= r.need) then
    raise exception 'role_full';
  end if;
  if public.social_has_contact(coalesce(p_message, ''), true) then raise exception 'contact'; end if;
  hid := public.ticket_hold(m.user_id, 'team_apply', p.price, 'team_post', p_post);
  insert into public.team_offers (kind, post_id, from_user, to_user, message, hold_id, role)
    values ('apply', p_post, m.user_id, p.author, nullif(btrim(coalesce(p_message, '')), ''), hid, v_role) returning id into oid;
  return oid;
end;
$$;

-- 답하기(0014 R5 판을 같은 서명으로 덮어쓴다) — 🔴 (RC-09) 받으면 그 역할 자리 줄을 잠그고 센다(글 → 신청 → 역할 차례) — 다 찼으면 role_full
--   (같은 역할의 대기 둘을 차례로 받으면 둘째는 막힌다 · 그 신청은 기다리는 채 남는다). 역할 자리가 있으면 그 역할 joined +1.
--   나머지(받은 사람만 · 만료 -1 · 거절 까닭 · 방 열기 · 값 쓰기 · 정원이 차면 마감하고 기다리던 신청을 돌려준다)는 R5 판 그대로.
create or replace function public.team_offer_answer(p_offer bigint, p_accept boolean, p_reason text default null) returns bigint
  language plpgsql security definer set search_path = public as $$
declare m public.members := public.member_need(); o public.team_offers; p public.team_posts; rid bigint; newbie uuid; pid bigint; x record;
  r public.team_post_roles; v_reason text := nullif(btrim(coalesce(p_reason, '')), '');
begin
  if v_reason is not null and v_reason not in ('filled', 'schedule', 'role', 'team', 'none') then raise exception 'bad_reason'; end if;
  select post_id into pid from public.team_offers where id = p_offer and to_user = m.user_id;
  if pid is null then raise exception 'not_found'; end if;
  select * into p from public.team_posts where id = pid for update;
  select * into o from public.team_offers where id = p_offer and to_user = m.user_id for update;
  if not found then raise exception 'not_found'; end if;
  if o.status <> 'waiting' then raise exception 'already_answered'; end if;
  if o.expires_at <= now() then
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
  if o.role is not null then
    select * into r from public.team_post_roles where post_id = p.id and role = o.role for update;
    if found and r.joined >= r.need then raise exception 'role_full'; end if;
  end if;
  newbie := case when o.kind = 'apply' then o.from_user else o.to_user end;
  update public.team_offers set status = 'accepted', answered_at = now() where id = o.id;
  perform public.ticket_settle(o.hold_id, 'consumed');
  rid := public.room_open('team', p.id, p.title);
  perform public.room_add(rid, p.author, null);
  perform public.room_add(rid, newbie, null);
  if o.role is not null then
    update public.team_post_roles set joined = joined + 1 where post_id = p.id and role = o.role;
  end if;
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

-- 「팀 구해요」 카드 저장 — 0012 의 team_card_save 에 찾는 공고(RC-15)를 더한다. 🔴 인자 꼴이 바뀌므로 옛 5인자를 지우고 새로 만든다.
--   p_activity_ids — 공고 번호 5개까지 · 하나 120자까지(bad_activities) · 🔴 안 주면(옛 앱) 걸어 둔 공고를 그대로 둔다(빈 배열을 주면 지운다).
create or replace function public.team_activity_ids_ok(p_ids text[]) returns boolean
  language sql immutable set search_path = public as $$
  select coalesce(array_length(p_ids, 1), 0) <= 5
     and not exists (select 1 from unnest(coalesce(p_ids, '{}')) a where a is null or char_length(a) not between 1 and 120)
$$;
drop function if exists public.team_card_save(text[], text, text, boolean, integer);
create or replace function public.team_card_save(p_roles text[], p_skills text, p_intro text, p_open boolean, p_price integer, p_activity_ids text[] default null) returns void
  language plpgsql security definer set search_path = public as $$
declare m public.members := public.member_need(); v_price integer := public.ticket_price_ok(p_price);
begin
  if not public.team_roles_ok(p_roles) then raise exception 'bad_roles'; end if;
  if p_activity_ids is not null and not public.team_activity_ids_ok(p_activity_ids) then raise exception 'bad_activities'; end if;
  if public.social_has_contact(coalesce(p_skills, '') || ' ' || coalesce(p_intro, ''), true) then raise exception 'contact'; end if;
  insert into public.team_cards (user_id, roles, skills, intro, open, price, activity_ids)
    values (m.user_id, coalesce(p_roles, '{}'), nullif(btrim(coalesce(p_skills, '')), ''), nullif(btrim(coalesce(p_intro, '')), ''), coalesce(p_open, true), v_price,
            coalesce(p_activity_ids, '{}'))
  on conflict (user_id) do update set roles = excluded.roles, skills = excluded.skills, intro = excluded.intro,
    open = excluded.open, price = excluded.price, updated_at = now(),
    activity_ids = case when p_activity_ids is null then public.team_cards.activity_ids else excluded.activity_ids end;
end;
$$;

-- 모집 글 창 — 0012 그대로 + 끝에 일곱(RC-09 · 10 · 14). 🔴 계정 번호를 받는 도우미 없이 창 안 하위 질의로(설계 11절 2).
--   seats — 역할마다 {role, need, joined}(글의 역할 차례 · 옛 글은 빈 배열) · author_wins — 글쓴이의 합격 인증 수 ·
--   reply_hours — 글쓴이가 최근 90일 받은 지원(kind apply)에 답한 시간의 가운데 값을 1·3·6·12·24·72 시간으로 올림 · 답한 지원 3건 아래면 비움 ·
--   apply_n · seen_n — 이 글에 온 지원 수 · 팀장이 본 수 — 🔴 남에게는 3건부터(D24 — 작은 수는 사람을 가리킨다 · 글쓴이에게는 늘).
create or replace view public.team_posts_v with (security_barrier = true) as
  select p.id, p.nickname, p.school, p.activity_id, p.activity_title, p.title, p.body, p.roles, p.need, p.joined,
    p.same_school, p.price, p.status, p.created_at, p.expires_at, (p.author = auth.uid()) as mine,
    (select o.status from public.team_offers o
       where o.post_id = p.id and auth.uid() in (o.from_user, o.to_user) and p.author <> auth.uid()
       order by o.id desc limit 1) as my_offer,
    (select r.id from public.rooms r where r.kind = 'team' and r.ref_id = p.id and public.in_room(r.id)) as room_id,
    (select count(*) from public.team_offers o where o.post_id = p.id and o.to_user = auth.uid() and o.status = 'waiting' and p.author = auth.uid()) as waiting,
    p.mode, p.area,
    (select coalesce(json_agg(json_build_object('role', r.role, 'need', r.need, 'joined', r.joined) order by array_position(p.roles, r.role), r.role), '[]'::json)
       from public.team_post_roles r where r.post_id = p.id) as seats,
    (select count(*) from public.member_badges b where b.user_id = p.author and b.kind = 'win')::integer as author_wins,
    (select case when x.n >= 3 then coalesce((select min(b) from unnest(array[1, 3, 6, 12, 24, 72]) b where b >= x.med), 72) end
       from (select count(*) as n, percentile_cont(0.5) within group (order by extract(epoch from (o.answered_at - o.created_at)) / 3600.0) as med
               from public.team_offers o
              where o.to_user = p.author and o.kind = 'apply' and o.answered_at is not null and o.created_at > now() - interval '90 days') x)::integer as reply_hours,
    (select case when p.author = auth.uid() or count(*) >= 3 then count(*) end from public.team_offers o where o.post_id = p.id and o.kind = 'apply')::integer as apply_n,
    (select case when p.author = auth.uid() or count(*) >= 3 then count(*) filter (where o.seen_at is not null) end
       from public.team_offers o where o.post_id = p.id and o.kind = 'apply')::integer as seen_n
  from public.team_posts p
  where auth.uid() is not null and public.team_post_visible(p);

-- 신청 창 — 0014 R5 판 그대로 + 끝에 셋. seen — 받은 사람이 봤나(🔴 보낸 사람에게만 — 「팀장이 봤어요」) · left_at — 팀에서 나간 때(두 사람 모두) ·
--   hold_id — 맡긴 값 줄 번호(🔴 보낸 사람에게만 — 지갑의 맡긴 토큰 줄이 신청과 정확히 짝지어진다 · R8 검토 · 받은 쪽에는 상대의 지갑 사정을 알리지 않는다)
create or replace view public.team_offers_v with (security_barrier = true) as
  select o.id, o.kind, o.post_id, p.title as post_title, p.activity_title, o.message, o.status, o.created_at, o.expires_at,
    (o.to_user = auth.uid()) as incoming,
    case when o.from_user = auth.uid() then (select h.d_paid + h.d_free from public.ticket_holds h where h.id = o.hold_id) end as held_tokens,
    case when o.from_user = auth.uid() then (select h.free_week is not null from public.ticket_holds h where h.id = o.hold_id) end as held_free,
    om.nickname as other_nickname, om.school as other_school, om.dept as other_dept,
    oc.roles as other_roles, oc.skills as other_skills, oc.intro as other_intro,
    (select count(*) from public.member_badges b where b.user_id = om.user_id and b.kind = 'win') as other_wins,
    o.role, o.ended_by, o.reason, o.answered_at,
    case when o.from_user = auth.uid() then o.seen_at is not null end as seen,
    o.left_at,
    case when o.from_user = auth.uid() then o.hold_id end as hold_id
  from public.team_offers o
  join public.team_posts p on p.id = o.post_id
  join public.members om on om.user_id = case when o.to_user = auth.uid() then o.from_user else o.to_user end
  left join public.team_cards oc on oc.user_id = om.user_id
  where auth.uid() in (o.from_user, o.to_user);

-- 카드 창 — 0012 그대로 + 끝에 둘. activity_ids — 찾는 공고(RC-15) · reply_hours — 카드 주인이 최근 90일 받은 영입 제안(kind scout)에 답한 시간(글과 같은 셈 · 3건부터)
create or replace view public.team_cards_v with (security_barrier = true) as
  select c.id, m.nickname, m.school, m.dept, c.roles, c.skills, c.intro, c.open, c.price, c.updated_at, (c.user_id = auth.uid()) as mine,
    (select count(*) from public.member_badges b where b.user_id = c.user_id and b.kind = 'win') as wins,
    (select coalesce(array_agg(t.title), '{}') from (
       select b.title from public.member_badges b where b.user_id = c.user_id and b.kind = 'win' and b.title is not null
       order by b.id desc limit 3) t) as win_titles,
    c.activity_ids,
    (select case when x.n >= 3 then coalesce((select min(b) from unnest(array[1, 3, 6, 12, 24, 72]) b where b >= x.med), 72) end
       from (select count(*) as n, percentile_cont(0.5) within group (order by extract(epoch from (o.answered_at - o.created_at)) / 3600.0) as med
               from public.team_offers o
              where o.to_user = c.user_id and o.kind = 'scout' and o.answered_at is not null and o.created_at > now() - interval '90 days') x)::integer as reply_hours
  from public.team_cards c join public.members m on m.user_id = c.user_id
  where c.user_id = auth.uid()
     or (c.open and public.i_am_member() and not exists (select 1 from public.member_blocks x where x.via_anon = false and ((x.blocker = auth.uid() and x.blocked = c.user_id) or (x.blocker = c.user_id and x.blocked = auth.uid())))
         and m.nickname is not null and m.verify_until >= current_date
         and (m.status = 'ok' or (m.suspended_until is not null and m.suspended_until < now())));

-- 공고마다 「팀 찾는 사람 n」(RC-15) — 카드 창과 같은 거르기(열린 카드 · 막은 사이 · 학교 확인 기한 · 정지) · 🔴 내 카드는 내게 세지 않는다.
create or replace view public.team_card_counts_v with (security_barrier = true) as
  select a.activity_id, count(*)::integer as cards
  from public.team_cards c
  join public.members m on m.user_id = c.user_id
  cross join lateral unnest(c.activity_ids) as a(activity_id)
  where auth.uid() is not null and public.i_am_member() and c.open and c.user_id <> auth.uid()
    and m.nickname is not null and m.verify_until >= current_date
    and (m.status = 'ok' or (m.suspended_until is not null and m.suspended_until < now()))
    and not exists (select 1 from public.member_blocks x where x.via_anon = false and ((x.blocker = auth.uid() and x.blocked = c.user_id) or (x.blocker = c.user_id and x.blocked = auth.uid())))
  group by a.activity_id;

-- ------------------------------------------------------------
-- 2-7. 대화 P1 — R10 (CH-09 약속 · CH-10 알림 끄기 · CH-13 내 말 지우기)
-- ------------------------------------------------------------
alter table public.room_members add column if not exists muted boolean not null default false;   -- CH-10 이 방 알림을 껐나(내 줄)
alter table public.room_messages add column if not exists deleted_at timestamptz;                 -- CH-13 보낸 사람이 지운 때(본문은 서버에 남는다 — 신고·분쟁)

-- 약속(CH-09) — 방에 지금 약속 하나(앞 약속은 닫힌다 · 바꾼 기록이 남는다). 정한 사람은 방 자리 번호로(창은 계정 번호 대신 set_no).
create table if not exists public.room_plans (
  id            bigint generated always as identity primary key,
  room_id       bigint not null references public.rooms on delete cascade,
  at            timestamptz not null,
  place         text check (place is null or char_length(place) <= 20),
  set_by        uuid not null references auth.users on delete cascade,
  set_no        smallint not null,
  created_at    timestamptz not null default now(),
  cancelled_at  timestamptz
);
create index if not exists room_plans_room on public.room_plans (room_id, id);
alter table public.room_plans enable row level security;
revoke all on table public.room_plans from public, anon, authenticated;

-- 방 알림 끄기·켜기(CH-10) — 내 줄만 · 지금 그 방에 있어야 한다(not_member — 남의 방은 바뀌는 줄 0). 앱이 점·합계에서 끈 방을 뺀다.
create or replace function public.room_mute(p_room bigint, p_on boolean) returns void
  language plpgsql security definer set search_path = public as $$
declare uid uuid := public.social_uid();
begin
  update public.room_members set muted = coalesce(p_on, false) where room_id = p_room and user_id = uid and left_at is null;
  if not found then raise exception 'not_member'; end if;
end;
$$;

-- 내 말 지우기(CH-13) — 내 말 · 보낸 지 10분 안 · 지금 그 방에 있어야 한다 · 닫힌 방은 안 된다. 창은 본문을 비우고 「지움」을 단다(모두에게서).
--   🔴 본문은 서버에 남긴다(운영자만 — 신고 대비 · 지운 말도 신고할 수 있다: 줄이 창에 남는다). 이미 지운 말이면 아무 일도 없다.
create or replace function public.room_message_delete(p_id bigint) returns void
  language plpgsql security definer set search_path = public as $$
declare uid uuid := public.social_uid(); x public.room_messages;
begin
  perform public.member_need();
  select * into x from public.room_messages where id = p_id and sender = uid and status = 'open' for update;
  if not found then raise exception 'not_found'; end if;
  if not public.is_room_member(x.room_id, uid) then raise exception 'not_member'; end if;
  if exists (select 1 from public.rooms r where r.id = x.room_id and r.closed_at is not null) then raise exception 'room_closed'; end if;
  if x.deleted_at is not null then return; end if;
  if x.created_at < now() - interval '10 minutes' then raise exception 'too_late'; end if;
  update public.room_messages set deleted_at = now() where id = x.id;
end;
$$;

-- 약속 정하기·바꾸기(CH-09) — 그 방 사람 누구나 · 닫힌 방 안 된다 · 지금부터 60일 안(bad_time) · 장소 20자(bad_place) · 🔴 장소에 연락처 못 적는다(contact) ·
--   하루 스무 번(rate:plans). 방 줄을 잠근 뒤 앞 약속을 닫고 새 줄(동시에 둘이 정해도 지금 약속은 하나).
create or replace function public.room_plan_set(p_room bigint, p_at timestamptz, p_place text) returns bigint
  language plpgsql security definer set search_path = public as $$
declare m public.members := public.member_need(); me public.room_members; pid bigint; v_place text := nullif(btrim(coalesce(p_place, '')), '');
begin
  select * into me from public.room_members where room_id = p_room and user_id = m.user_id and left_at is null;
  if not found then raise exception 'not_member'; end if;
  perform 1 from public.rooms where id = p_room for update;
  if exists (select 1 from public.rooms r where r.id = p_room and r.closed_at is not null) then raise exception 'room_closed'; end if;
  if p_at is null or p_at <= now() or p_at > now() + interval '60 days' then raise exception 'bad_time'; end if;
  if v_place is not null and char_length(v_place) > 20 then raise exception 'bad_place'; end if;
  if public.social_has_contact(coalesce(v_place, ''), true) then raise exception 'contact'; end if;
  perform public.social_rate('public.room_plans', 'set_by', m.user_id, 20, 'plans');
  update public.room_plans set cancelled_at = now() where room_id = p_room and cancelled_at is null;
  insert into public.room_plans (room_id, at, place, set_by, set_no) values (p_room, p_at, v_place, m.user_id, me.no) returning id into pid;
  return pid;
end;
$$;

-- 약속 지우기(CH-09) — 그 방 사람 누구나 · 지금 약속이 없으면 not_found.
create or replace function public.room_plan_cancel(p_room bigint) returns void
  language plpgsql security definer set search_path = public as $$
declare uid uuid := public.social_uid();
begin
  perform public.member_need();
  if not public.is_room_member(p_room, uid) then raise exception 'not_member'; end if;
  update public.room_plans set cancelled_at = now() where room_id = p_room and cancelled_at is null;
  if not found then raise exception 'not_found'; end if;
end;
$$;

-- 방 목록 — 0009 그대로 + 끝에 둘(CH-10 · CH-13). 바뀐 것: 마지막 말이 지운 말이면 본문을 비운다 · 🔴 안 읽은 수에서 지운 말은 뺀다(알릴 것이 없다).
--   muted — 내가 이 방 알림을 껐나 · last_deleted — 마지막 말을 지웠나(목록 줄 「지운 말이에요」)
create or replace view public.rooms_v with (security_barrier = true) as
  select r.id, r.kind, r.ref_id, r.title, r.created_at, r.closed_at, me.no as my_no, me.side as my_side,
    (select count(*) from public.room_members x where x.room_id = r.id and x.left_at is null) as people,
    case when lm.deleted_at is null then lm.body end as last_body, lm.created_at as last_at, lm.id as last_id, (lm.sender = auth.uid()) as last_mine,
    (select count(*) from public.room_messages m
       where m.room_id = r.id and m.id > me.last_read_id and m.sender <> auth.uid() and m.status = 'open' and m.deleted_at is null
         and not exists (select 1 from public.member_blocks x where x.via_anon = false and ((x.blocker = auth.uid() and x.blocked = m.sender) or (x.blocker = m.sender and x.blocked = auth.uid())))) as unread,
    me.muted, (lm.deleted_at is not null) as last_deleted
  from public.rooms r
  join public.room_members me on me.room_id = r.id and me.user_id = auth.uid() and me.left_at is null
  left join lateral (
    select m.id, m.body, m.created_at, m.sender, m.deleted_at from public.room_messages m
    where m.room_id = r.id and m.status = 'open' and not exists (select 1 from public.member_blocks x where x.via_anon = false and ((x.blocker = auth.uid() and x.blocked = m.sender) or (x.blocker = m.sender and x.blocked = auth.uid())))
    order by m.id desc limit 1
  ) lm on true;

-- 방 말 — 0009 그대로 + 끝에 deleted(CH-13). 지운 말은 본문을 비운다(자리 · 시각 · 보낸 자리 번호는 남는다 — 「지운 말이에요」).
create or replace view public.room_messages_v with (security_barrier = true) as
  select m.id, m.room_id, m.sender_no, case when m.deleted_at is null then m.body end as body, m.created_at, (m.sender = auth.uid()) as mine,
    (m.deleted_at is not null) as deleted
  from public.room_messages m
  where public.in_room(m.room_id) and m.status = 'open'
    and not exists (select 1 from public.member_blocks x where x.via_anon = false and ((x.blocker = auth.uid() and x.blocked = m.sender) or (x.blocker = m.sender and x.blocked = auth.uid())));

-- 약속 창(CH-09) — 그 방에 지금 있는 사람만 · 정한 사람은 자리 번호로 · 🔴 막은 사이(어느 쪽이든)가 정한 약속은 거른다(말 창과 같은 원칙 —
--   정한 사람의 자리 번호가 나를 막은 사람을 가리키지 않게). 닫힌 약속도 낸다(바꾼 기록 — 앱이 지금 약속은 cancelled_at 이 빈 마지막 줄로 본다).
create or replace view public.room_plans_v with (security_barrier = true) as
  select p.id, p.room_id, p.at, p.place, p.set_no, p.created_at, p.cancelled_at, (p.set_by = auth.uid()) as mine
  from public.room_plans p
  where public.in_room(p.room_id)
    and not exists (select 1 from public.member_blocks x where x.via_anon = false and ((x.blocker = auth.uid() and x.blocked = p.set_by) or (x.blocker = p.set_by and x.blocked = auth.uid())));

-- ------------------------------------------------------------
-- 2-8. 과팅 P1 — R10 (GT-10 72시간 기한 · GT-11 친구 부르기 링크 · GT-13 피하기 · GT-16 맺어진 때 · D23 초대 우회)
-- ------------------------------------------------------------
alter table public.gating_seats add column if not exists expires_at timestamptz;   -- GT-10 신청·초대의 답 기한(72시간)
alter table public.gating_seats add column if not exists ended text check (ended is null or ended in ('expired', 'host', 'self', 'match'));   -- 끝난 까닭(내 신청·초대가 왜 끝났나)
-- 🔴 (D23 · R7 검토) 주선자가 이 사람의 신청을 거절했나 — **한 번 서면 지우지 않는다**. 거절된 자리 줄을 같은 팀원이 초대로 다시 쓰고 그 사람이 초대를 거절하면
--    줄의 상태·초대한 사람이 바뀌어 '주선자가 거절했다'가 사라졌다(다시 신청이 됐다). declined_before 는 이 칸만 본다(기한 만료는 거절이 아니다).
alter table public.gating_seats add column if not exists host_declined boolean not null default false;
alter table public.gating_profiles add column if not exists avoid text not null default 'none' check (avoid in ('none', 'dept', 'school'));   -- GT-13 피하기
alter table public.gating_profiles add column if not exists avoid_since timestamptz;   -- 피하기를 켠 때(「12.07부터」)

-- 친구 부르기 링크 코드(GT-11 · D21) — 한 코드 한 자리(쓰면 끝) · 48시간 · 앉은 사람이 자기 팀 자리로만 만든다. 표는 서버만(학생 권한 없음).
create table if not exists public.gating_join_codes (
  code        text primary key,
  post_id     bigint not null references public.gating_posts on delete cascade,
  side        text not null check (side in ('host', 'guest')),
  made_by     uuid not null references auth.users on delete cascade,
  created_at  timestamptz not null default now(),
  expires_at  timestamptz not null default now() + interval '48 hours',
  used_at     timestamptz
);
create index if not exists gating_join_codes_maker on public.gating_join_codes (made_by, created_at);
-- (R10 검토) 링크를 처음 연 사람(peek) — 그 사람이 코드를 잡는다(한 코드 한 사람 · D21). 잡은 사람에게는 피하기를 넘어 그 글과 그 팀의 앉은 자리가 보인다
--   (호스트 팀은 늘 글쓴이와 같은 학교 — 「같은 학교 피하기」면 창이 링크를 받은 친구에게서 글을 숨겨 「볼 수 없는 글」이었다)
alter table public.gating_join_codes add column if not exists peeked_by uuid references auth.users on delete set null;
alter table public.gating_join_codes enable row level security;
revoke all on table public.gating_join_codes from public, anon, authenticated;

-- 피하는 사이인가(GT-13) — 🔴 서버만(계정 번호 둘을 받는다 — 학생에게 열면 남의 학교·학과 관계를 캐묻는 길 · synthesis 9절 4 · social.md 11절 2).
--   같은 학교이고 둘 중 하나가 「같은 학교 피하기」이거나, 같은 학교 같은 학과이고 둘 중 하나가 「같은 학과 피하기」면 참.
--   창은 이 함수를 부르지 못한다(창 안의 함수는 읽는 사람 권한으로 돈다) — 창에는 같은 조건을 풀어 쓴다.
create or replace function public.gating_avoid_pair(a uuid, b uuid) returns boolean
  language sql stable security definer set search_path = public as $$
  select exists (
    select 1
      from public.members ma join public.gating_profiles ga on ga.user_id = ma.user_id,
           public.members mb join public.gating_profiles gb on gb.user_id = mb.user_id
     where ma.user_id = a and mb.user_id = b and a <> b and ma.school = mb.school
       and ('school' in (ga.avoid, gb.avoid)
            or ('dept' in (ga.avoid, gb.avoid) and coalesce(ma.dept, '') = coalesce(mb.dept, ''))))
$$;

-- 앉을 수 있는 사람인가(0013 의 gating_check_seat 를 같은 서명으로 덮어쓴다 · 서버만) — 🔴 (GT-13) 피하는 사이면 not_ready
--   (글쓴이 · 맞은편 팀에 앉은 사람 누구와도 — 성사되면 한 방에서 만난다 · 같은 팀 자리는 원래 같은 학교 친구라 보지 않는다 · 까닭을 가려 말하지 않는다).
--   나머지(준비 · 차단 · 팀마다 성별·학교 · 학팅·과팅 규칙)는 0013 그대로.
create or replace function public.gating_check_seat(p public.gating_posts, p_uid uuid, p_side text) returns void
  language plpgsql stable security definer set search_path = public as $$
declare m public.members; g public.gating_profiles; first public.members;
begin
  if not public.gating_ready(p_uid) then raise exception 'not_ready'; end if;
  select * into m from public.members where user_id = p_uid;
  select * into g from public.gating_profiles where user_id = p_uid;
  if public.is_blocked_pair(p_uid, p.author) then raise exception 'blocked'; end if;
  if (p_side = 'guest' and public.gating_avoid_pair(p_uid, p.author))
     or exists (select 1 from public.gating_seats s where s.post_id = p.id and s.status = 'joined' and s.side <> p_side and s.user_id <> p_uid
                  and public.gating_avoid_pair(p_uid, s.user_id)) then
    raise exception 'not_ready';
  end if;
  if p_side = 'host' then
    if g.gender <> p.gender then raise exception 'side_gender'; end if;
    if m.school <> p.school then raise exception 'side_school'; end if;
  else
    if g.gender = p.gender then raise exception 'side_gender'; end if;
    select mm.* into first from public.gating_seats s join public.members mm on mm.user_id = s.user_id
      where s.post_id = p.id and s.side = 'guest' and s.status = 'joined' order by s.id limit 1;
    if found and first.school <> m.school then raise exception 'side_school'; end if;
    if p.mode = 'hakting' and m.school = p.school then raise exception 'same_school'; end if;
    if p.mode = 'gwating' and m.school = p.school and coalesce(m.dept, '') = coalesce(p.dept, '') then raise exception 'same_dept'; end if;
  end if;
end;
$$;

-- 내 과팅 프로필 — 0013 의 gating_me 를 같은 서명으로 덮어쓴다 + 피하기 · 켠 때(GT-13).
create or replace function public.gating_me() returns json
  language plpgsql stable security definer set search_path = public as $$
declare uid uuid := public.social_uid(); g public.gating_profiles;
begin
  select * into g from public.gating_profiles where user_id = uid;
  if not found then return null; end if;
  return json_build_object('gender', g.gender, 'class_year', g.class_year, 'intro', g.intro, 'tags', g.tags,
    'photo_path', g.photo_path, 'photo_status', g.photo_status, 'avoid', g.avoid, 'avoid_since', g.avoid_since);
end;
$$;

-- 과팅 프로필 저장 — 0013 의 gating_profile_save 에 피하기(p_avoid)를 더한다. 🔴 인자 꼴이 바뀌므로 옛 5인자를 지우고 새로 만든다.
--   p_avoid — 'none' · 'dept' · 'school'(bad_avoid) · 🔴 안 주면(옛 앱) 그대로 둔다 · 켜거나 바꾸면 켠 때를 새로 적는다(끄면 비운다).
--   나머지(성인 확인 · 사진 주소 · 태그 · 연락처 · 성별은 처음 한 번 · 사진을 바꾸면 다시 확인)는 0013 그대로.
drop function if exists public.gating_profile_save(text, integer, text, text[], text);
create or replace function public.gating_profile_save(p_gender text, p_class_year integer, p_intro text, p_tags text[], p_photo_path text, p_avoid text default null) returns void
  language plpgsql security definer set search_path = public as $$
declare m public.members := public.member_need(); g public.gating_profiles; v_intro text := nullif(btrim(coalesce(p_intro, '')), '');
  v_avoid text := nullif(btrim(coalesce(p_avoid, '')), '');
begin
  if m.adult_at is null then raise exception 'need_adult'; end if;
  if v_avoid is not null and v_avoid not in ('none', 'dept', 'school') then raise exception 'bad_avoid'; end if;
  if p_photo_path is not null and p_photo_path not like 'gating/' || m.user_id::text || '/%' then raise exception 'bad_path'; end if;
  if coalesce(array_length(p_tags, 1), 0) > 5 or exists (select 1 from unnest(coalesce(p_tags, '{}')) t where char_length(t) not between 1 and 10) then
    raise exception 'bad_tags';
  end if;
  if public.social_has_contact(coalesce(v_intro, '') || ' ' || array_to_string(coalesce(p_tags, '{}'), ' '), true) then raise exception 'contact'; end if;
  select * into g from public.gating_profiles where user_id = m.user_id for update;
  if not found then
    if p_gender is null or p_gender not in ('남', '여') then raise exception 'bad_gender'; end if;
    insert into public.gating_gender_locks (idv_hash, gender) values (m.idv_hash, p_gender) on conflict (idv_hash) do nothing;
    if (select gender from public.gating_gender_locks where idv_hash = m.idv_hash) <> p_gender then raise exception 'gender_fixed'; end if;
    insert into public.gating_profiles (user_id, gender, class_year, intro, tags, photo_path, photo_status, avoid, avoid_since)
      values (m.user_id, p_gender, p_class_year, v_intro, coalesce(p_tags, '{}'), p_photo_path,
              case when p_photo_path is null then 'none' else 'pending' end,
              coalesce(v_avoid, 'none'), case when coalesce(v_avoid, 'none') <> 'none' then now() end);
    return;
  end if;
  if p_gender is not null and p_gender <> g.gender then raise exception 'gender_fixed'; end if;
  update public.gating_profiles set class_year = p_class_year, intro = v_intro, tags = coalesce(p_tags, '{}'),
    photo_path = p_photo_path,
    photo_status = case when p_photo_path is null then 'none'
                        when p_photo_path is distinct from g.photo_path then 'pending' else g.photo_status end,
    avoid = coalesce(v_avoid, g.avoid),
    avoid_since = case when v_avoid is null or v_avoid = g.avoid then g.avoid_since when v_avoid = 'none' then null else now() end,
    updated_at = now()
    where user_id = m.user_id;
end;
$$;

-- 초대(0013 같은 서명) — 🔴 (GT-10) 답 기한 72시간 · 다시 초대하면 기한·끝난 까닭을 새로(주선자가 거절한 표식 host_declined 는 그대로 — D23).
--   나머지(앉은 사람만 · 부를 수 없는 까닭을 가리는 한 답 · 팀 자리 수 · 거절·물린 줄만 다시 쓴다)는 0013 그대로.
create or replace function public.gating_invite(p_post bigint, p_nickname text) returns bigint
  language plpgsql security definer set search_path = public as $$
declare g public.gating_profiles := public.gating_need(); p public.gating_posts; me public.gating_seats; who uuid; sid bigint;
begin
  select * into p from public.gating_posts where id = p_post and status = 'open' for update;
  if not found then raise exception 'post_closed'; end if;
  select * into me from public.gating_seats where post_id = p_post and user_id = g.user_id and status = 'joined';
  if not found then raise exception 'not_member'; end if;
  select user_id into who from public.members where lower(nickname) = lower(btrim(coalesce(p_nickname, '')));
  if who = g.user_id then raise exception 'own_target'; end if;
  begin
    if who is null or public.is_blocked_pair(g.user_id, who) then raise exception 'x'; end if;
    perform public.gating_check_seat(p, who, me.side);
  exception when others then
    raise exception 'cannot_invite';
  end;
  if (select count(*) from public.gating_seats where post_id = p_post and side = me.side and status in ('joined', 'invited')) >= p.size then
    raise exception 'side_full';
  end if;
  insert into public.gating_seats (post_id, side, user_id, status, invited_by, expires_at) values (p_post, me.side, who, 'invited', g.user_id, now() + interval '72 hours')
    on conflict (post_id, user_id) do update set side = excluded.side, status = 'invited', invited_by = excluded.invited_by,
      expires_at = excluded.expires_at, ended = null
      where public.gating_seats.status in ('declined', 'left')
    returning id into sid;
  if sid is null then raise exception 'seat_exists'; end if;
  return sid;
end;
$$;

-- 초대에 답하기(0013 같은 서명) — 🔴 (GT-10) 기한이 지났으면 만료로 끝내고 -1(오류로 내면 만료 처리가 함께 되돌려진다 — team_offer_answer 와 같다) ·
--   거절은 끝난 까닭 self(내가 거절한 초대 — 다시 신청할 수 있다). 나머지(잠금 차례 글 → 자리 · 앉을 수 있는가 · 빈 자리 · 성사)는 0013 그대로.
create or replace function public.gating_invite_answer(p_seat bigint, p_accept boolean) returns bigint
  language plpgsql security definer set search_path = public as $$
declare g public.gating_profiles := public.gating_need(); s public.gating_seats; p public.gating_posts; pid bigint;
begin
  select post_id into pid from public.gating_seats where id = p_seat and user_id = g.user_id;
  if pid is null then raise exception 'not_found'; end if;
  select * into p from public.gating_posts where id = pid for update;
  select * into s from public.gating_seats where id = p_seat and user_id = g.user_id and status = 'invited' for update;
  if not found then raise exception 'not_found'; end if;
  if s.expires_at is not null and s.expires_at <= now() then
    update public.gating_seats set status = 'declined', ended = 'expired' where id = s.id;
    return -1;
  end if;
  if not coalesce(p_accept, false) then
    update public.gating_seats set status = 'declined', ended = 'self' where id = s.id;
    return null;
  end if;
  if p.status <> 'open' then raise exception 'post_closed'; end if;
  perform public.gating_check_seat(p, g.user_id, s.side);
  if public.gating_joined(p.id, s.side) >= p.size then raise exception 'side_full'; end if;
  update public.gating_seats set status = 'joined', expires_at = null where id = s.id;
  return public.gating_try_match(p.id);
end;
$$;

-- 자리 신청(0014 R7 판을 같은 서명으로 덮어쓴다) — 🔴 (GT-10) 답 기한 72시간 · 🔴 (D23 · R7 검토) 다시 못 내는 것은 **주선자가 거절한 표식**(host_declined)이 선 사람뿐 —
--   기한이 지나 끝난 신청 · 내가 거절한 초대 · 물린 자리는 다시 낼 수 있다. 나머지(문턱 · 열린 글 · 내 글 · 같은 팀 자리 · 앉을 수 있는가 · 빈 자리 · 대기 하나 · 값 맡기기)는 R7 판 그대로.
create or replace function public.gating_apply(p_post bigint, p_side text) returns bigint
  language plpgsql security definer set search_path = public as $$
declare g public.gating_profiles := public.gating_need(); p public.gating_posts; sid bigint; hid bigint;
begin
  if p_side not in ('host', 'guest') then raise exception 'bad_side'; end if;
  select * into p from public.gating_posts where id = p_post and status = 'open' and expires_at > now() for update;
  if not found then raise exception 'post_closed'; end if;
  if p.author = g.user_id then raise exception 'own_target'; end if;
  if p_side = 'host' and not p.open_mates then raise exception 'mates_closed'; end if;
  if exists (select 1 from public.gating_seats where post_id = p_post and user_id = g.user_id and host_declined) then
    raise exception 'declined_before';
  end if;
  perform public.gating_check_seat(p, g.user_id, p_side);
  if public.gating_joined(p_post, p_side) >= p.size then raise exception 'side_full'; end if;
  if exists (select 1 from public.gating_seats where post_id = p_post and user_id = g.user_id and status in ('joined', 'applied', 'invited')) then
    raise exception 'seat_exists';
  end if;
  hid := public.ticket_hold(g.user_id, 'gating_join', p.price, 'gating_post', p_post);
  insert into public.gating_seats (post_id, side, user_id, status, hold_id, expires_at) values (p_post, p_side, g.user_id, 'applied', hid, now() + interval '72 hours')
    on conflict (post_id, user_id) do update set side = excluded.side, status = 'applied', hold_id = excluded.hold_id, invited_by = null,
      expires_at = excluded.expires_at, ended = null
    returning id into sid;
  return sid;
end;
$$;

-- 신청에 답하기(0014 R7 판을 같은 서명으로 덮어쓴다) — 🔴 (GT-10) 기한이 지났으면 받든 거절하든 만료로 끝내 값을 돌려주고 -1 ·
--   거절은 끝난 까닭 host + 🔴 주선자가 거절한 표식(host_declined — 지우지 않는다 · D23). 나머지(받기만 문턱 · 잠금 차례 · 주선자만 · 앉을 수 있는가 · 빈 자리 · 성사)는 R7 판 그대로.
create or replace function public.gating_seat_answer(p_seat bigint, p_accept boolean) returns bigint
  language plpgsql security definer set search_path = public as $$
declare uid uuid := public.social_uid(); s public.gating_seats; p public.gating_posts; pid bigint;
begin
  if coalesce(p_accept, false) then perform public.gating_need(); end if;
  select post_id into pid from public.gating_seats where id = p_seat;
  if pid is null then raise exception 'not_found'; end if;
  select * into p from public.gating_posts where id = pid for update;
  if p.author <> uid then raise exception 'not_author'; end if;
  select * into s from public.gating_seats where id = p_seat and status = 'applied' for update;
  if not found then raise exception 'not_found'; end if;
  if s.expires_at is not null and s.expires_at <= now() then
    update public.gating_seats set status = 'declined', ended = 'expired' where id = s.id;
    perform public.ticket_settle(s.hold_id, 'returned');
    return -1;
  end if;
  if not coalesce(p_accept, false) then
    update public.gating_seats set status = 'declined', ended = 'host', host_declined = true where id = s.id;
    perform public.ticket_settle(s.hold_id, 'returned');
    return null;
  end if;
  if p.status <> 'open' then raise exception 'post_closed'; end if;
  perform public.gating_check_seat(p, s.user_id, s.side);
  if public.gating_joined(p.id, s.side) >= p.size then raise exception 'side_full'; end if;
  update public.gating_seats set status = 'joined', expires_at = null where id = s.id;
  return public.gating_try_match(p.id);
end;
$$;

-- 성사(0013 같은 서명 · 서버만) — 기다리던 신청·초대를 끝낼 때 끝난 까닭 match 를 적는다. 나머지는 0013 그대로.
create or replace function public.gating_try_match(p_post bigint) returns bigint
  language plpgsql security definer set search_path = public as $$
declare p public.gating_posts; s record; rid bigint;
begin
  select * into p from public.gating_posts where id = p_post for update;
  if p.status <> 'open' then return null; end if;
  if public.gating_joined(p_post, 'host') < p.size or public.gating_joined(p_post, 'guest') < p.size then return null; end if;
  update public.gating_posts set status = 'matched' where id = p_post;
  perform public.ticket_settle(p.hold_id, 'consumed');
  rid := public.room_open('gating', p_post, p.size || ':' || p.size || ' ' || case when p.mode = 'hakting' then '학팅' else '과팅' end);
  for s in select * from public.gating_seats where post_id = p_post order by id loop
    if s.status = 'joined' then
      perform public.ticket_settle(s.hold_id, 'consumed');
      perform public.room_add(rid, s.user_id, s.side);
    elsif s.status in ('applied', 'invited') then
      update public.gating_seats set status = 'declined', ended = 'match' where id = s.id;
      perform public.ticket_settle(s.hold_id, 'returned');
    end if;
  end loop;
  return rid;
end;
$$;

-- 만료 정리(0013 같은 서명 · 서버만 — 워커가 10분마다) — 🔴 (GT-10) 72시간 지난 신청·초대를 먼저 끝낸다(끝난 까닭 expired · 맡긴 값 반환).
--   🔴 잠금 차례는 글 → 자리(성사와 엇갈리면 글 줄을 기다린다) · 잠근 뒤 상태를 **다시 재서** 이미 끝난 자리는 건너뛴다(성사가 먼저 끝냈으면 끝난 까닭 match 그대로 ·
--   값은 ticket_settle 이 한 번만 돌려준다). 나머지(기한 지난 글 · 요청 · 30일 말 없는 방 · 하루 지난 인증 번호)는 0013 그대로.
create or replace function public.gating_run_expiry() returns void
  language plpgsql security definer set search_path = public as $$
declare r record; h bigint;
begin
  perform public.social_service_only();
  for r in select s.id, s.post_id from public.gating_seats s where s.status in ('applied', 'invited') and s.expires_at <= now() order by s.post_id, s.id loop
    perform 1 from public.gating_posts where id = r.post_id for update;
    update public.gating_seats set status = 'declined', ended = 'expired'
      where id = r.id and status in ('applied', 'invited') and expires_at <= now() returning hold_id into h;
    if found then perform public.ticket_settle(h, 'returned'); end if;
  end loop;
  for r in select id from public.gating_posts where status in ('open', 'hidden') and expires_at <= now() loop
    perform public.gating_refund_post(r.id, 'closed');
  end loop;
  update public.gating_requests set status = 'expired' where status = 'waiting' and expires_at <= now();
  update public.rooms set closed_at = now()
    where closed_at is null and created_at < now() - interval '30 days'
      and not exists (select 1 from public.room_messages m where m.room_id = rooms.id and m.created_at > now() - interval '30 days');
  delete from public.school_verifications where sent_at < now() - interval '1 day';
end;
$$;

-- 자동 매칭 확정(0013 같은 서명 · 서버만) — 🔴 (GT-13) 피하는 사이면 맺지 않는다(avoided — 워커도 짝 고르기에서 빼지만 확정이 한 번 더 막는다). 나머지는 0013 그대로.
create or replace function public.gating_commit_match(a bigint, b bigint) returns bigint
  language plpgsql security definer set search_path = public as $$
declare ra public.gating_requests; rb public.gating_requests; rid bigint;
begin
  perform public.social_service_only();
  select * into ra from public.gating_requests where id = a for update;
  select * into rb from public.gating_requests where id = b for update;
  if ra.status <> 'waiting' or rb.status <> 'waiting' then raise exception 'already_matched'; end if;
  if ra.user_id = rb.user_id then raise exception 'same_user'; end if;
  if public.gating_avoid_pair(ra.user_id, rb.user_id) then raise exception 'avoided'; end if;
  insert into public.rooms (kind, title) values ('gating_match', ra.headcount || ':' || rb.headcount || ' 매칭') returning id into rid;
  perform public.room_add(rid, ra.user_id, 'host');
  perform public.room_add(rid, rb.user_id, 'guest');
  insert into public.gating_matches (req_a, req_b, user_a, user_b, room_id) values (a, b, ra.user_id, rb.user_id, rid);
  update public.gating_requests set status = 'matched' where id in (a, b);
  return rid;
end;
$$;

-- 친구 부르기 링크 만들기(GT-11) — 그 글에 앉은 사람만(not_member) · 열린 글 · 하루 스무 개(rate:join_codes) · 내 팀에 빈자리가 있어야(side_full).
--   코드는 맞히기 어려운 32자(uuid 글자) — 주소에는 코드만 싣는다(글 내용·학교 없음). 48시간 · 한 코드 한 자리.
create or replace function public.gating_join_code_make(p_post bigint) returns text
  language plpgsql security definer set search_path = public as $$
declare g public.gating_profiles := public.gating_need(); p public.gating_posts; me public.gating_seats; v_code text;
begin
  select * into p from public.gating_posts where id = p_post and status = 'open' and expires_at > now();
  if not found then raise exception 'post_closed'; end if;
  select * into me from public.gating_seats where post_id = p_post and user_id = g.user_id and status = 'joined';
  if not found then raise exception 'not_member'; end if;
  perform public.social_rate('public.gating_join_codes', 'made_by', g.user_id, 20, 'join_codes');
  if (select count(*) from public.gating_seats where post_id = p_post and side = me.side and status in ('joined', 'invited')) >= p.size then
    raise exception 'side_full';
  end if;
  v_code := replace(gen_random_uuid()::text, '-', '');
  insert into public.gating_join_codes (code, post_id, side, made_by) values (v_code, p_post, me.side, g.user_id);
  return v_code;
end;
$$;

-- 링크를 연 친구에게 그 글·팀을 알려 준다(GT-11) — {post, side} 또는 비움. 🔴 앉을 수 없으면(성별 · 학교 · 차단 · 피하기 · 지난 · 쓴 · 틀린 코드 · 닫힌 글 ·
--   남이 잡은 코드 · 이미 그 글에 앉은 사람) 같은 빈 답(까닭을 가린다 — D21).
--   🔴 (R10 검토) 처음 연 사람이 코드를 잡는다(peeked_by — 한 코드 한 사람) — 잡은 사람에게 창이 그 글·그 팀 자리를 보인다(피하기를 넘어 · 위 표 주석).
--   이미 그 글에 앉은 사람(만든 사람이 제 링크를 눌러 본 것)은 잡지 않는다 — 잡으면 정작 친구가 못 쓴다. 잠금은 코드 줄 하나(둘이 동시에 열어도 한 사람만 잡는다).
create or replace function public.gating_join_code_peek(p_code text) returns json
  language plpgsql security definer set search_path = public as $$
declare g public.gating_profiles := public.gating_need(); c public.gating_join_codes; p public.gating_posts;
begin
  select * into c from public.gating_join_codes where code = btrim(coalesce(p_code, '')) and used_at is null and expires_at > now() for update;
  if not found or (c.peeked_by is not null and c.peeked_by <> g.user_id) then return null; end if;
  select * into p from public.gating_posts where id = c.post_id and status = 'open' and expires_at > now();
  if not found then return null; end if;
  if not exists (select 1 from public.gating_seats where post_id = p.id and user_id = c.made_by and status = 'joined') then return null; end if;
  if exists (select 1 from public.gating_seats where post_id = p.id and user_id = g.user_id and status in ('joined', 'applied', 'invited')) then return null; end if;
  begin
    perform public.gating_check_seat(p, g.user_id, c.side);
  exception when others then
    return null;
  end;
  if c.peeked_by is null then update public.gating_join_codes set peeked_by = g.user_id where code = c.code; end if;
  return json_build_object('post', p.id, 'side', c.side);
end;
$$;

-- 링크로 같은 팀 자리에 앉기(GT-11) — 값 없음(초대와 같다 · 친구가 자기 계정으로 누르는 것이 동의) · 🔴 한 코드 한 자리(쓰면 끝) ·
--   🔴 어느 단계든 안 되면 cannot_join 하나(까닭을 가린다 — D21 · gating_invite 의 cannot_invite 와 같은 원칙 · 남이 잡은 코드도). 마지막 자리면 성사 방 번호를 돌려준다.
--   잠금 차례는 코드 → 글 → 자리(코드 줄을 먼저 잡아 같은 코드를 둘이 동시에 써도 하나만 앉는다 · 글 → 자리는 다른 함수와 같다).
create or replace function public.gating_join_code_use(p_code text) returns bigint
  language plpgsql security definer set search_path = public as $$
declare g public.gating_profiles := public.gating_need(); c public.gating_join_codes; p public.gating_posts; sid bigint;
begin
  select * into c from public.gating_join_codes where code = btrim(coalesce(p_code, '')) for update;
  -- (R10 검토) 남이 먼저 연(잡은) 코드는 못 쓴다 — 링크가 밖으로 퍼져도 처음 연 사람 하나만(D21)
  if not found or c.used_at is not null or c.expires_at <= now() or (c.peeked_by is not null and c.peeked_by <> g.user_id) then raise exception 'cannot_join'; end if;
  select * into p from public.gating_posts where id = c.post_id for update;
  if p.status <> 'open' or p.expires_at <= now() then raise exception 'cannot_join'; end if;
  if not exists (select 1 from public.gating_seats where post_id = p.id and user_id = c.made_by and status = 'joined') then raise exception 'cannot_join'; end if;
  begin
    perform public.gating_check_seat(p, g.user_id, c.side);
  exception when others then
    raise exception 'cannot_join';
  end;
  if public.gating_joined(p.id, c.side) >= p.size then raise exception 'cannot_join'; end if;
  if exists (select 1 from public.gating_seats where post_id = p.id and user_id = g.user_id and status in ('joined', 'applied', 'invited')) then
    raise exception 'cannot_join';
  end if;
  insert into public.gating_seats (post_id, side, user_id, status, invited_by) values (p.id, c.side, g.user_id, 'joined', c.made_by)
    on conflict (post_id, user_id) do update set side = excluded.side, status = 'joined', invited_by = excluded.invited_by, hold_id = null,
      expires_at = null, ended = null
      where public.gating_seats.status in ('declined', 'left')
    returning id into sid;
  if sid is null then raise exception 'cannot_join'; end if;
  update public.gating_join_codes set used_at = now() where code = c.code;
  return public.gating_try_match(p.id);
end;
$$;

-- 과팅 글 창 — 0014 R7 판 그대로 + 끝에 둘(GT-10) · 🔴 (GT-13) 피하기 조건을 창 안에 풀어 쓴다(도우미 없이):
--   · 열린 글 — 글쓴이와 내가 피하는 사이면 안 보인다(내가 앉은 글은 그대로 — 아래 둘째 갈래)
--   · 앉은 사람 셈(host_joined · guest_joined) — 나와 피하는 사이의 자리는 세지 않는다(자리 창이 그 칸을 빼므로 · 칸 수 = 셈 — R7 원칙) · 내가 그 글에 앉았으면 센다
--   · (R10 검토) 부르기 링크를 잡은 사람(peek — gating_join_codes.peeked_by)에게는 그 글이 피하기를 넘어 보이고 · 그 팀(코드의 자리 쪽)의 앉은 사람 셈도 센다
--   my_expires_at — 내 신청·초대의 답 기한(신청·초대 줄만) · my_ended — 내 자리가 왜 끝났나(expired 답이 없어 돌아옴 · host 거절됨 · self 내가 거절 · match 성사로 끝남)
--   🔴 모두에게 보이는 칸은 늘지 않는다(둘 다 '나'에 대한 칸 — GT-19 미리 보기 그대로).
create or replace view public.gating_posts_v with (security_barrier = true) as
  select p.id, p.nickname, p.school, p.dept, p.gender, p.mode, p.size, p.open_mates, p.when_pref, p.area, p.body, p.price,
    p.status, p.created_at, p.expires_at, (p.author = auth.uid()) as mine,
    (select count(*)::integer from public.gating_seats s join public.members sm on sm.user_id = s.user_id join public.gating_profiles sg on sg.user_id = s.user_id
      where s.post_id = p.id and s.side = 'host' and s.status = 'joined'
       and (p.status = 'open' or exists (select 1 from public.gating_seats me where me.post_id = p.id and me.user_id = auth.uid() and me.status = 'joined'))
       and not exists (select 1 from public.member_blocks x where x.via_anon = false and ((x.blocker = auth.uid() and x.blocked = s.user_id) or (x.blocker = s.user_id and x.blocked = auth.uid())))
       and (s.user_id = auth.uid() or exists (select 1 from public.gating_seats me where me.post_id = p.id and me.user_id = auth.uid() and me.status = 'joined')
            or exists (select 1 from public.gating_join_codes jc where jc.post_id = p.id and jc.side = s.side and jc.peeked_by = auth.uid() and jc.used_at is null and jc.expires_at > now())
            or not (vw.school = sm.school and ('school' in (vw.avoid, sg.avoid) or ('dept' in (vw.avoid, sg.avoid) and coalesce(vw.dept, '') = coalesce(sm.dept, '')))))) as host_joined,
    (select count(*)::integer from public.gating_seats s join public.members sm on sm.user_id = s.user_id join public.gating_profiles sg on sg.user_id = s.user_id
      where s.post_id = p.id and s.side = 'guest' and s.status = 'joined'
       and (p.status = 'open' or exists (select 1 from public.gating_seats me where me.post_id = p.id and me.user_id = auth.uid() and me.status = 'joined'))
       and not exists (select 1 from public.member_blocks x where x.via_anon = false and ((x.blocker = auth.uid() and x.blocked = s.user_id) or (x.blocker = s.user_id and x.blocked = auth.uid())))
       and (s.user_id = auth.uid() or exists (select 1 from public.gating_seats me where me.post_id = p.id and me.user_id = auth.uid() and me.status = 'joined')
            or exists (select 1 from public.gating_join_codes jc where jc.post_id = p.id and jc.side = s.side and jc.peeked_by = auth.uid() and jc.used_at is null and jc.expires_at > now())
            or not (vw.school = sm.school and ('school' in (vw.avoid, sg.avoid) or ('dept' in (vw.avoid, sg.avoid) and coalesce(vw.dept, '') = coalesce(sm.dept, '')))))) as guest_joined,
    (select s.status from public.gating_seats s where s.post_id = p.id and s.user_id = auth.uid()) as my_status,
    (select s.side from public.gating_seats s where s.post_id = p.id and s.user_id = auth.uid()) as my_side,
    (select s.id from public.gating_seats s where s.post_id = p.id and s.user_id = auth.uid()) as my_seat,
    (select r.id from public.rooms r where r.kind = 'gating' and r.ref_id = p.id and public.in_room(r.id)) as room_id,
    (select count(*) from public.gating_seats s where s.post_id = p.id and s.status = 'applied' and p.author = auth.uid()
       and not exists (select 1 from public.member_blocks x where x.via_anon = false and ((x.blocker = auth.uid() and x.blocked = s.user_id) or (x.blocker = s.user_id and x.blocked = auth.uid())))) as waiting,
    (select s.invited_by is not null from public.gating_seats s where s.post_id = p.id and s.user_id = auth.uid()) as my_invited,
    (select s.expires_at from public.gating_seats s where s.post_id = p.id and s.user_id = auth.uid() and s.status in ('applied', 'invited')) as my_expires_at,
    (select s.ended from public.gating_seats s where s.post_id = p.id and s.user_id = auth.uid()) as my_ended
  from public.gating_posts p
  left join lateral (select vm.school, vm.dept, vg.avoid from public.members vm join public.gating_profiles vg on vg.user_id = vm.user_id where vm.user_id = auth.uid()) vw on true
  where public.i_am_gating_ready()
    and ((p.status = 'open' and p.expires_at > now() and not exists (select 1 from public.member_blocks x where x.via_anon = false and ((x.blocker = auth.uid() and x.blocked = p.author) or (x.blocker = p.author and x.blocked = auth.uid())))
          and (p.author = auth.uid() or exists (select 1 from public.gating_join_codes jc where jc.post_id = p.id and jc.peeked_by = auth.uid() and jc.used_at is null and jc.expires_at > now())
               or not exists (select 1 from public.members am join public.gating_profiles ag on ag.user_id = am.user_id
                where am.user_id = p.author and am.school = vw.school
                  and ('school' in (vw.avoid, ag.avoid) or ('dept' in (vw.avoid, ag.avoid) and coalesce(am.dept, '') = coalesce(vw.dept, ''))))))
         or exists (select 1 from public.gating_seats s where s.post_id = p.id and s.user_id = auth.uid() and s.status in ('joined', 'applied', 'invited')));

-- 자리 창 — 0013 그대로 + 끝에 expires_at(신청·초대 줄만 — 앉은 자리는 비움 · 모두에게 보이는 칸은 늘지 않는다 GT-19) ·
--   🔴 (GT-13) 앉은 자리는 나와 피하는 사이면 안 보인다(내 자리 · 내가 함께 앉은 글은 그대로 — 같은 팀은 원래 아는 사이) · 신청·초대 줄은 당사자(주선자 · 부른 사람 · 본인)에게 그대로.
--   (R10 검토) 부르기 링크를 잡은 사람에게는 그 팀(코드의 자리 쪽)의 앉은 자리가 피하기를 넘어 보인다 — 앉을 팀은 원래 아는 사이(맞은편 팀은 그대로 거른다).
create or replace view public.gating_seats_v with (security_barrier = true) as
  select s.id, s.post_id, s.side, s.status, m.nickname, m.school, m.dept, g.class_year, (s.user_id = auth.uid()) as mine,
    public.gating_can_open(s.user_id) as opened,
    case when public.gating_can_open(s.user_id) then g.intro end as intro,
    case when public.gating_can_open(s.user_id) then g.tags end as tags,
    case when public.gating_can_open(s.user_id) and (g.photo_status = 'approved' or s.user_id = auth.uid()) then g.photo_path end as photo_path,
    (g.photo_status = 'approved') as has_photo, g.photo_id,
    case when s.status in ('applied', 'invited') then s.expires_at end as expires_at
  from public.gating_seats s
  join public.gating_posts p on p.id = s.post_id
  join public.members m on m.user_id = s.user_id
  join public.gating_profiles g on g.user_id = s.user_id
  left join lateral (select vm.school, vm.dept, vg.avoid from public.members vm join public.gating_profiles vg on vg.user_id = vm.user_id where vm.user_id = auth.uid()) vw on true
  where public.i_am_gating_ready()
    and not exists (select 1 from public.member_blocks x where x.via_anon = false and ((x.blocker = auth.uid() and x.blocked = s.user_id) or (x.blocker = s.user_id and x.blocked = auth.uid())))
    and (s.user_id = auth.uid()
      or (s.status = 'joined' and (p.status = 'open' or exists (
            select 1 from public.gating_seats me where me.post_id = p.id and me.user_id = auth.uid() and me.status = 'joined'))
          and (exists (select 1 from public.gating_seats me where me.post_id = p.id and me.user_id = auth.uid() and me.status = 'joined')
               or exists (select 1 from public.gating_join_codes jc where jc.post_id = p.id and jc.side = s.side and jc.peeked_by = auth.uid() and jc.used_at is null and jc.expires_at > now())
               or not (vw.school = m.school and ('school' in (vw.avoid, g.avoid) or ('dept' in (vw.avoid, g.avoid) and coalesce(vw.dept, '') = coalesce(m.dept, ''))))))
      or (s.status = 'applied' and p.author = auth.uid())
      or (s.status = 'invited' and s.invited_by = auth.uid()));

-- 자동 매칭 창 — 0013 그대로 + 끝에 matched_at(GT-16 — 맺어진 때 · 기다리는 요청은 비움)
create or replace view public.gating_requests_v with (security_barrier = true) as
  select r.id, r.headcount, r.want_school, r.when_pref, r.status, r.created_at, r.expires_at,
    (select x.room_id from public.gating_matches x where x.req_a = r.id or x.req_b = r.id limit 1) as room_id,
    (select x.created_at from public.gating_matches x where x.req_a = r.id or x.req_b = r.id limit 1) as matched_at
  from public.gating_requests r where r.user_id = auth.uid();

-- ------------------------------------------------------------
-- 2-9. 지갑 P1 — R10 (W12 한국 주 · W09 초대 코드 · W13 환불 요청)
-- ------------------------------------------------------------
alter table public.members add column if not exists invite_code text unique check (invite_code is null or invite_code ~ '^[A-HJ-NP-Z2-9]{6}$');   -- W09 내 초대 코드
alter table public.token_orders add column if not exists refund_requested_at timestamptz;   -- W13 학생이 환불을 요청한 때(돌려주기는 운영자가 확인한 뒤 서버 order_refund)

-- 이번 주 열쇠 — 그 시각이 든 **한국 주**('IYYY-IW' · 월요일 0시 KST에 바뀐다 · D12 · W12). 서버만(시각을 받는 꼴은 검사가 경계 두 시각을 넣으려는 것).
create or replace function public.social_week_key(p_at timestamptz default now()) returns text
  language sql stable set search_path = public as $$
  select to_char(coalesce(p_at, now()) at time zone 'Asia/Seoul', 'IYYY-IW')
$$;

-- 값 맡기기(0010 의 ticket_hold 를 같은 서명으로 덮어쓴다 · 서버만) — 🔴 (W12) 이번 주 무료의 주 열쇠를 한국 주로(전에는 DB 시간대 — 월요일 0~9시 KST에 주가 엇갈려
--   「월요일 0시에 다시」가 틀렸다). 나머지(값 0 이면 없음 · 무료 먼저 · 받은 토큰 먼저 · 장부 'hold:')는 0010 그대로.
create or replace function public.ticket_hold(p_uid uuid, p_kind text, p_price integer, p_ref_type text, p_ref_id bigint) returns bigint
  language plpgsql security definer set search_path = public as $$
declare hid bigint; k public.ticket_kinds; w public.wallets; use_free integer; use_paid integer; wk text := public.social_week_key(now());
begin
  select * into k from public.ticket_kinds where kind = p_kind;
  if not found then raise exception 'bad_kind'; end if;
  if p_price is null or p_price < 0 then raise exception 'bad_price'; end if;
  if p_price = 0 then return null; end if;
  if k.weekly_free > 0 then
    insert into public.ticket_free_uses (user_id, week, kind, used) values (p_uid, wk, p_kind, 1)
      on conflict (user_id, week, kind) do update set used = public.ticket_free_uses.used + 1
      where public.ticket_free_uses.used < k.weekly_free;
    if found then
      insert into public.ticket_holds (user_id, kind, ref_type, ref_id, price, free_week)
        values (p_uid, p_kind, p_ref_type, p_ref_id, p_price, wk) returning id into hid;
      return hid;
    end if;
  end if;
  insert into public.wallets (user_id) values (p_uid) on conflict (user_id) do nothing;
  select * into w from public.wallets where user_id = p_uid for update;
  if w.paid + w.free < p_price then raise exception 'no_tokens'; end if;
  use_free := least(w.free, p_price);
  use_paid := p_price - use_free;
  insert into public.ticket_holds (user_id, kind, ref_type, ref_id, price, d_paid, d_free)
    values (p_uid, p_kind, p_ref_type, p_ref_id, p_price, use_paid, use_free) returning id into hid;
  insert into public.token_ledger (user_id, d_paid, d_free, reason, ref, idem)
    values (p_uid, -use_paid, -use_free, 'hold:' || p_kind, p_ref_type || ':' || p_ref_id::text, 'hold:' || hid::text);
  update public.wallets set paid = paid - use_paid, free = free - use_free, updated_at = now() where user_id = p_uid;
  return hid;
end;
$$;

-- 정산(0010 의 ticket_settle 을 같은 서명으로 덮어쓴다 · 서버만) — 🔴 (W12) 무료 횟수는 **같은 한국 주** 안에 돌아올 때만 되살린다. 나머지는 0010 그대로.
create or replace function public.ticket_settle(p_hold bigint, p_outcome text) returns void
  language plpgsql security definer set search_path = public as $$
declare h public.ticket_holds;
begin
  if p_hold is null then return; end if;
  if p_outcome not in ('consumed', 'returned') then raise exception 'bad_outcome'; end if;
  select * into h from public.ticket_holds where id = p_hold for update;
  if not found or h.status <> 'held' then return; end if;
  update public.ticket_holds set status = p_outcome, settled_at = now() where id = p_hold;
  if p_outcome <> 'returned' then return; end if;
  if h.free_week is not null then
    update public.ticket_free_uses set used = greatest(used - 1, 0)
      where user_id = h.user_id and kind = h.kind and week = h.free_week and h.free_week = public.social_week_key(now());
    return;
  end if;
  insert into public.token_ledger (user_id, d_paid, d_free, reason, ref, idem)
    values (h.user_id, h.d_paid, h.d_free, 'release:' || h.kind, h.ref_type || ':' || h.ref_id::text, 'release:' || h.id::text);
  insert into public.wallets (user_id, paid, free) values (h.user_id, h.d_paid, h.d_free)
    on conflict (user_id) do update set paid = public.wallets.paid + excluded.paid, free = public.wallets.free + excluded.free, updated_at = now();
end;
$$;

-- 지갑 한 번에(0014 R8 판을 같은 서명으로 덮어쓴다) — 🔴 (W12) 이번 주 무료를 한국 주 열쇠로 센다 + 끝에 week_resets_at(다음 한국 월요일 0시 — 다 쓴 줄 「월요일 0시에 다시」).
--   나머지(잔액 · 맡긴 것 · 종류마다 남은 무료 · 값표 · 받는 법 used/done · 묶음 · 배지 · 확인 중 수)는 R8 판 그대로.
create or replace function public.wallet_me() returns json
  language plpgsql stable security definer set search_path = public as $$
declare uid uuid := public.social_uid(); w public.wallets; d0 timestamptz := public.social_day_start(now()); wk text := public.social_week_key(now());
begin
  select * into w from public.wallets where user_id = uid;
  return json_build_object(
    'paid', coalesce(w.paid, 0), 'free', coalesce(w.free, 0),
    'held', (select count(*) from public.ticket_holds where user_id = uid and status = 'held'),
    'held_tokens', (select coalesce(sum(d_paid + d_free), 0) from public.ticket_holds where user_id = uid and status = 'held'),
    'kinds', (select coalesce(json_agg(json_build_object('kind', k.kind, 'label', k.label, 'weekly_free', k.weekly_free,
                'default_price', k.default_price,
                'free_left', greatest(k.weekly_free - coalesce((select u.used from public.ticket_free_uses u
                   where u.user_id = uid and u.kind = k.kind and u.week = wk), 0), 0)) order by k.kind), '[]'::json)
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
    'claims_pending', (select count(*) from public.earn_claims c where c.user_id = uid and c.status = 'pending'),
    'week_resets_at', (date_trunc('week', now() at time zone 'Asia/Seoul') + interval '7 days') at time zone 'Asia/Seoul'
  );
end;
$$;

-- 내 초대 코드(W09 · D13) — 처음 부를 때 만든다(6자 · 0·O·1·I 없음 · 닉네임·계정 번호에서 만들지 않는다 · 겹치면 다시) · 이후 같은 코드.
create or replace function public.invite_code_me() returns text
  language plpgsql security definer set search_path = public as $$
declare m public.members := public.member_need(); v text; i integer; abc text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
begin
  if m.invite_code is not null then return m.invite_code; end if;
  for i in 1 .. 20 loop
    select string_agg(substr(abc, 1 + floor(random() * 32)::integer, 1), '') into v from generate_series(1, 6);
    begin
      update public.members set invite_code = v where user_id = m.user_id and invite_code is null;
      if not found then select invite_code into v from public.members where user_id = m.user_id; end if;
      return v;
    exception when unique_violation then
      -- 남이 쓰는 코드 — 다시 만든다
    end;
  end loop;
  raise exception 'try_again';
end;
$$;

-- 받은 초대 코드 넣기(W09 · D13) — 0010 의 invite_use(닉네임)와 같은 검사: 학교 확인 14일 안(invite_late) · 한 사람 한 번(invite_used) · 자기 코드 아님 ·
--   초대한 사람이 30일에 받는 적립은 열 번까지. 코드는 대문자·빈칸을 가리지 않는다. 받는 쪽은 앱이 학교 확인 순간 한 번 부른다(이 기기에 적어 둔 링크 코드).
--   🔴 0015 가 돌려주는 꼴을 바꾼다(void → text) — 이 파일을 다시 넣을 때 막히지 않게 먼저 지운다(0015 도 이어서 다시 넣는다)
drop function if exists public.invite_use_code(text);
create or replace function public.invite_use_code(p_code text) returns void
  language plpgsql security definer set search_path = public as $$
declare m public.members := public.member_need(); who uuid;
begin
  if m.verified_at < now() - interval '14 days' then raise exception 'invite_late'; end if;
  select user_id into who from public.members where invite_code = upper(btrim(coalesce(p_code, '')));
  if who is null then raise exception 'not_found'; end if;
  if who = m.user_id then raise exception 'own_target'; end if;
  begin
    insert into public.member_invites (invitee, inviter) values (m.user_id, who);
  exception when unique_violation then
    raise exception 'invite_used';
  end;
  if (select count(*) from public.member_invites where inviter = who and created_at > now() - interval '30 days') <= 10 then
    perform public.earn_grant(who, 'invite', md5(m.user_id::text));
  end if;
end;
$$;

-- 환불 요청(W13 · D14 · 결제를 켜기 전 필수) — 내 주문(not_found) · 결제된 것(not_paid) · 🔴 그 주문으로 산 토큰이 그대로 있어야(used — 지금 산 것 − 이미 요청한 다른 주문 몫 ≥ 그 주문 개수 · R10 검토) ·
--   한 시간 세 번(rate:refunds — 지갑 줄을 잠그고 센다). 🔴 때만 적는다 — 토큰·장부는 그대로(돌려주기는 운영자가 확인한 뒤 서버 order_refund + 결제사 취소 · 워커 /admin/refund).
--   이미 요청한 주문이면 already. 이용이 정지된 학생도 요청할 수 있다(돈의 일 — 로그인만 본다).
--   잠금 차례는 주문 → 지갑(서버 order_refund 와 같은 차례 — 엇갈리면 서로를 기다린다).
create or replace function public.order_refund_request(p_order text) returns text
  language plpgsql security definer set search_path = public as $$
declare uid uuid := public.social_uid(); o public.token_orders; w public.wallets;
begin
  select * into o from public.token_orders where id = btrim(coalesce(p_order, '')) and user_id = uid for update;
  if not found then raise exception 'not_found'; end if;
  insert into public.wallets (user_id) values (uid) on conflict (user_id) do nothing;
  select * into w from public.wallets where user_id = uid for update;
  if o.status <> 'paid' then raise exception 'not_paid'; end if;
  if o.refund_requested_at is not null then return 'already'; end if;
  -- (R10 검토) 이미 요청한(아직 안 돌려준) 다른 주문의 토큰을 빼고 잰다 — 주문마다 따로 재면 산 토큰 80개로 55개짜리 둘을 모두 요청할 수 있었다
  if coalesce(w.paid, 0) - coalesce((select sum(x.tokens) from public.token_orders x
       where x.user_id = uid and x.id <> o.id and x.status = 'paid' and x.refund_requested_at is not null), 0) < o.tokens then raise exception 'used'; end if;
  if (select count(*) from public.token_orders where user_id = uid and refund_requested_at > now() - interval '1 hour') >= 3 then raise exception 'rate:refunds'; end if;
  update public.token_orders set refund_requested_at = now() where id = o.id;
  return 'requested';
end;
$$;

-- ------------------------------------------------------------
-- 2-10. 탈퇴 — R10 이 만든 표 중 계정 표의 연쇄로 안 지워지는 것(social_forget_me 는 계정을 지우지 않는다)
-- ------------------------------------------------------------
-- 약속(정한 사람) · 친구 부르기 코드(만든 사람)를 지운다 · 남의 코드를 잡아 둔 표시(peeked_by)를 비운다. 서버만(social_forget_me 가 social_forget_hooks 로 부른다).
create or replace function public.social_ux_forget(p_uid uuid) returns void
  language plpgsql security definer set search_path = public as $$
begin
  delete from public.room_plans where set_by = p_uid;
  delete from public.gating_join_codes where made_by = p_uid;
  update public.gating_join_codes set peeked_by = null where peeked_by = p_uid;   -- (R10 검토) 남이 만든 코드를 잡아 둔 표시
end;
$$;
insert into public.social_forget_hooks (fn) values ('public.social_ux_forget'::regproc) on conflict do nothing;

-- ------------------------------------------------------------
-- 3. 권한 — 이 파일이 만들거나 덮어쓴 것
-- ------------------------------------------------------------
revoke all on table public.cm_boards_v, public.cm_posts_v, public.cm_comments_v, public.team_offers_v, public.room_members_v, public.gating_posts_v,
  public.team_posts_v, public.team_cards_v, public.team_card_counts_v, public.rooms_v, public.room_messages_v, public.room_plans_v,
  public.gating_seats_v, public.gating_requests_v from public, anon, authenticated;
grant select on table public.cm_boards_v, public.cm_posts_v, public.cm_comments_v, public.team_offers_v, public.room_members_v, public.gating_posts_v,
  public.team_posts_v, public.team_cards_v, public.team_card_counts_v, public.rooms_v, public.room_messages_v, public.room_plans_v,
  public.gating_seats_v, public.gating_requests_v to authenticated;

do $$
declare
  -- 학생이 부른다 — 단계마다 여기에 이름을 더한다(빠지면 Supabase 기본값 '모두 실행'이 남는다 · 검사 [1] 이 잡는다)
  client_fns text[] := array['post_edit', 'comment_accept', 'team_apply', 'team_offer_answer', 'team_offer_cancel', 'team_post_close', 'room_block', 'block_by_target',
    'member_me', 'gating_apply', 'gating_seat_answer', 'wallet_me',
    -- R10 P1 서버
    'team_post_create', 'team_post_update', 'team_post_reopen', 'team_member_leave', 'team_offer_seen', 'team_card_save',
    'room_mute', 'room_message_delete', 'room_plan_set', 'room_plan_cancel',
    'gating_me', 'gating_profile_save', 'gating_invite', 'gating_invite_answer', 'gating_join_code_make', 'gating_join_code_peek', 'gating_join_code_use',
    'invite_code_me', 'invite_use_code', 'order_refund_request'];
  -- 서버만(도우미) — 덮어써도 권한은 남지만 이 파일만 넣었을 때도 닫혀 있게 한 번 더(학생·anon 실행 금지)
  --   🔴 gating_avoid_pair 는 계정 번호 둘을 받는다 — 여기(서버만)에서 빼면 학생이 남의 학교·학과 관계를 캐묻는다(synthesis 9절 4)
  server_fns text[] := array['social_target_visible', 'team_forget', 'social_day_start', 'earn_grant',
    'team_needs_ok', 'team_activity_ids_ok', 'gating_avoid_pair', 'gating_check_seat', 'gating_try_match', 'gating_run_expiry', 'gating_commit_match',
    'social_week_key', 'ticket_hold', 'ticket_settle', 'social_ux_forget'];
  f record;
begin
  for f in select p.oid::regprocedure as sig, p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and p.proname = any (client_fns || server_fns) loop
    execute format('revoke all on function %s from public, anon, authenticated', f.sig);
    execute format('grant execute on function %s to service_role', f.sig);
    if f.proname = any (client_fns) then execute format('grant execute on function %s to authenticated', f.sig); end if;
  end loop;
end $$;
