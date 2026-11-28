#!/usr/bin/env bash
# 관리자 페이지 빌드 — Cloudflare Pages의 '빌드 명령'이 이 파일을 실행한다.
#   빌드 명령      : bash _admin/build.sh
#   빌드 출력 폴더 : _admin/dist
#
# 하는 일은 하나뿐이다: **앱1·로봇이 쓰는 원본 코드를 그대로 가져다 놓는 것.**
# 관리자 화면이 쓰는 등록 규칙·주소 정규화·접수 채널 판정·양식 렌더링은 전부 원본이 따로 있고,
# 여기서 베껴 쓰면 언젠가 서로 달라진다(CLAUDE.md가 경고하는 '로봇과 감사가 어긋나는' 문제).
# 그래서 복사는 빌드 때마다 자동으로 하고, 사람이 손으로 옮기지 않는다.

set -euo pipefail
cd "$(dirname "$0")/.."          # 저장소 최상위에서 실행

OUT="_admin/dist"
rm -rf "$OUT"
mkdir -p "$OUT/vendor"

# 화면 자체 (_headers는 Cloudflare가 응답 헤더로 실어 보내는 보안 설정)
cp _admin/index.html _admin/admin.css _admin/admin.js _admin/_headers "$OUT/"
# 아침 지표 (2026-11-15 · 은서) — 이용 횟수·앱 오류·로봇 경보를 한 화면에. Supabase 설정과 지문 규칙은 원본을 그대로 옮긴다(베끼지 않는다)
cp _admin/morning.html _admin/morning.js _admin/morning-off.js "$OUT/"
cp supabase-config.js "$OUT/vendor/supabase-config.js"
cp usage-report.js "$OUT/vendor/usage-report.js"
# 커뮤니티 심사 (2026-11-28) — 학생증·적립 증빙·게시판 신청·신고·과팅 사진을 확인하는 화면. 서버 주소는 social-config.js 한 곳(비면 꺼짐)
cp _admin/social.html _admin/social.js _admin/social-config.js "$OUT/"

# 검색엔진 수집 차단 (주소가 검색으로 새지 않게 — 잠금은 Cloudflare Access가 한다)
printf 'User-agent: *\nDisallow: /\n' > "$OUT/robots.txt"

# ── 공용 원본 ────────────────────────────────────────────────
# 접수 채널 판정(submitChannelLabel·hasFormAttachment) 등
# 🔴 data.js 가 전역으로 부르는 이웃이다 — 같이 안 옮기면 채널 판정이 조용히
#    "모름"으로만 떨어진다(2026-09-13 사고 계열: 부르는 이웃까지 옮긴다).
cp apply-channel.js "$OUT/vendor/apply-channel.js"
cp data.js "$OUT/vendor/data.js"
# 양식 문서 생성(renderFormDoc·FORM_DOC_CSS)
cp forms.js "$OUT/vendor/forms.js"
# 질문 설계기 — 양식별 질문 개수(클릭/입력/합계)를 화면과 감사가 같은 규칙으로 센다
cp form-plan.js "$OUT/vendor/form-plan.js"
# 공고 주소 정규화 (ES 모듈이라 브라우저에서 그대로 import 된다)
# 🔴 이 파일이 또 부르는 것까지 함께 옮겨야 한다 — 아래 '빠진 이웃' 검사가 강제한다.
cp collector/url-key.mjs "$OUT/vendor/url-key.mjs"
cp collector/deadline-hint.mjs "$OUT/vendor/deadline-hint.mjs"

# 저장된 공고 원문을 등록 공고와 잇는 규칙 (2026-09-13)
#   화면이 '이 공고의 원문이 저장소에 있는가'를 스스로 판단하면 로봇·발췌기와 갈라진다.
#   🔴 이 파일도 이웃 둘을 부른다 — 아래 '빠진 이웃' 검사가 빠뜨림을 잡는다.
cp collector/notice-source.mjs "$OUT/vendor/notice-source.mjs"
cp collector/canon-url.mjs "$OUT/vendor/canon-url.mjs"
cp collector/page-boilerplate.mjs "$OUT/vendor/page-boilerplate.mjs"

# 관리자 수정 한 건이 '무엇을 바꾸는가' 를 정하는 규칙 (2026-09-14)
#   🔴 화면의 '반영 전 전후 대조' 와 저장소(tools/admin-apply.mjs)가 **같은 파일**을 봐야 한다.
#      베끼면 미리보기가 거짓말을 한다(화면은 '1,2' 를 보내고 저장소는 [1,2] 로 넣는다).
cp tools/edit-diff.mjs "$OUT/vendor/edit-diff.mjs"
# 대외활동·공모전 종류 두 가지 — 로봇(collect.mjs)·관문·관리자 화면이 같은 파일을 본다 (2026-09-29)
cp collector/activity-kind.mjs "$OUT/vendor/activity-kind.mjs"
# 교내 소식 갈래 목록 (2026-09-30) — 관리자 「소식」 탭이 갈래 버튼을 그릴 때 쓴다 (베끼지 않는다)
cp collector/news-kind.mjs "$OUT/vendor/news-kind.mjs"
# 원문 링크 이름 한 곳 (2026-10-04) — 「할 일 › 원문 링크 손볼 것」이 학생이 지금 보는 이름을 앱과 **같은 함수**로 보여 준다.
#   고전 스크립트(전역 함수)라 index.html 이 <script src> 로 싣는다 — entry-rules.js(가짜 module 을 만든다)보다 먼저.
cp source-link.js "$OUT/vendor/source-link.js"
# 관리자가 넣는 원문 주소를 받아도 되는가 — 저장소(tools/admin-apply.mjs linkFix)와 같은 파일 (2026-10-04)
cp collector/link-fix.mjs "$OUT/vendor/link-fix.mjs"

# 등록 규칙 — Node용 파일이라 브라우저에서 읽히도록 앞뒤만 감싼다.
# (내용은 손대지 않는다. 규칙이 바뀌면 다음 빌드에 그대로 따라온다)
{
  printf '/* 원본: verify/entry-rules.cjs — build.sh가 브라우저용으로 감쌌습니다. 직접 고치지 마세요. */\n'
  printf 'var module = { exports: {} };\nvar exports = module.exports;\n'
  cat verify/entry-rules.cjs
  printf '\nwindow.ENTRY_RULES = module.exports;\n'
} > "$OUT/vendor/entry-rules.js"

# ── 빠진 이웃 검사 (2026-09-13 실사고) ──────────────────────────
# 🔴 규칙은 verify/verify-admin-vendor.js 하나다 — 여기에 베끼지 말 것.
#    CI(verify-ui.yml)도 같은 파일을 부른다. 두 벌이 되면 갈라진다.
#    빌드를 실패시키는 이유: Cloudflare 는 빌드가 실패하면 **옛 판을 그대로 둔다**.
#    깨진 화면(버튼이 안 눌리는 화면)을 내보내는 것보다 낫다.
# ⚠️ 위에서 이미 저장소 최상위로 `cd` 했으므로 **그냥 상대 경로**를 쓴다.
#    여기서 `$(dirname "$0")` 를 다시 쓰면 _admin/ 안에서 `bash build.sh` 로 부를 때
#    경로가 한 칸 더 올라가 저장소 밖을 가리킨다(감사에서 잡혔다).
node verify/verify-admin-vendor.js "$OUT" || exit 1

echo "빌드 완료 → $OUT"
ls -la "$OUT" "$OUT/vendor"
