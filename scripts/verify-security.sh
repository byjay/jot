#!/bin/sh
# 배포 후 보안 회귀 검증: sh scripts/verify-security.sh https://jot-staging.pages.dev
set -u
BASE=${1:-https://jot-staging.pages.dev}
fail=0

check_status() { # 이름, 기대, 경로, 메서드
  status=$(curl -s -o /tmp/vs-body -w '%{http_code}' -X "${4:-GET}" "$BASE$3")
  if [ "$2" = "$status" ]; then
    printf 'ok   %-46s %s\n' "$1" "$status"
  else
    printf 'FAIL %-46s 기대=%s 실제=%s\n' "$1" "$2" "$status"
    fail=$((fail + 1))
  fi
}

check_contains() { # 이름, 찾을 문자열, 경로
  body=$(curl -s "$BASE$3")
  case "$body" in
    *"$2"*) printf 'ok   %-46s 포함\n' "$1" ;;
    *) printf 'FAIL %-46s 누락: %s\n' "$1" "$2"; fail=$((fail + 1)) ;;
  esac
}

check_status_json_guard() { # 이름, 경로
  out=$(curl -s -w '\n%{http_code}' "$BASE$2")
  status=$(printf '%s' "$out" | tail -n1)
  body=$(printf '%s' "$out" | sed '$d')
  if [ "$status" = "401" ]; then
    printf 'ok   %-46s 401\n' "$1"
  else
    case "$body" in
      *'<!DOCTYPE'*) printf 'FAIL %-46s %s (SPA 폴백)\n' "$1" "$status"; fail=$((fail + 1)) ;;
      *) printf 'FAIL %-46s %s (데이터 노출 의심)\n' "$1" "$status"; fail=$((fail + 1)) ;;
    esac
  fi
}

echo "== 무세션 읽기 차단 =="
for path in /api/ledger /api/notices /api/meeting-splits /api/receipts /api/bootstrap /api/members /api/claims /api/votes /api/events; do
  check_status_json_guard "무세션 GET $path" "$path"
done
check_status "무세션 GET /api/logs (관리자)" 401 /api/logs

echo "== 세션 프로브 =="
check_status "GET /api/auth/me (미인증)" 200 /api/auth/me
check_contains "GET /api/auth/me 미인증 응답" '"authenticated":false' /api/auth/me

echo "== 구 인증·하드코딩 비번 =="
check_status "POST /api/auth (폐기됨)" 410 /api/auth POST
admin_status=$(curl -s -o /tmp/vs-admin -w '%{http_code}' -X POST -H 'Content-Type: application/json' -d '{"password":"0000"}' "$BASE/api/auth/admin")
if [ "$admin_status" = "401" ]; then
  printf 'ok   %-46s 401\n' "POST /api/auth/admin 잘못된 비번"
else
  printf 'FAIL %-46s 기대=401 실제=%s\n' "POST /api/auth/admin 잘못된 비번" "$admin_status"
  fail=$((fail + 1))
fi

echo "== 무세션 쓰기 차단 =="
for path in /api/ledger /api/notices /api/meeting-splits /api/receipts /api/claims /api/votes /api/events; do
  check_status "무세션 POST $path" 401 "$path" POST
done
check_status "무세션 POST /api/ledger/import" 401 /api/ledger/import POST

echo "== 카카오 OAuth =="
loc=$(curl -s -o /dev/null -D - "$BASE/auth/kakao/login" | tr -d '\r' | sed -n 's/^[Ll]ocation: //p')
case "$loc" in
  *kauth.kakao.com*oauth/authorize*) printf 'ok   %-46s 302 kauth.kakao.com\n' "GET /auth/kakao/login" ;;
  *) printf 'FAIL %-46s %s\n' "GET /auth/kakao/login" "${loc:-없음}"; fail=$((fail + 1)) ;;
esac
cb=$(curl -s -o /dev/null -D - "$BASE/auth/kakao/callback?code=x&state=y" | tr -d '\r' | sed -n 's/^[Ll]ocation: //p')
case "$cb" in
  *invalid_state*) printf 'ok   %-46s state 검증\n' "GET /auth/kakao/callback" ;;
  *) printf 'FAIL %-46s %s\n' "GET /auth/kakao/callback" "${cb:-없음}"; fail=$((fail + 1)) ;;
esac

echo "== 우리은행 웹훅 서명 =="
check_status "POST /api/woori-webhook 서명 없음" 401 /api/woori-webhook POST
check_status "POST /api/woori-webhook 잘못된 서명" 401 /api/woori-webhook POST

echo "== 공개 번들 비밀값 부재 =="
bundle=$(curl -s "$BASE/" | grep -o '/assets/index-[A-Za-z0-9_-]*\.js' | head -1)
if [ -n "$bundle" ]; then
  js=$(curl -s "$BASE$bundle")
  case "$js" in
    *'"2239"'*) printf 'FAIL %-46s 번들에 2239\n' "하드코딩 비밀번호"; fail=$((fail + 1)) ;;
    *) printf 'ok   %-46s 없음\n' "하드코딩 비밀번호 2239" ;;
  esac
  case "$js" in
    *kakao_login*) printf 'FAIL %-46s 번들에 kakao_login\n' "우회 파라미터"; fail=$((fail + 1)) ;;
    *) printf 'ok   %-46s 없음\n' "우회 파라미터 kakao_login" ;;
  esac
  case "$js" in
    *ADMIN_PASSWORD*) printf 'FAIL %-46s 번들에 ADMIN_PASSWORD\n' "비밀번호 참조"; fail=$((fail + 1)) ;;
    *) printf 'ok   %-46s 없음\n' "ADMIN_PASSWORD 참조" ;;
  esac
else
  printf 'FAIL 번들 경로를 찾지 못함\n'; fail=$((fail + 1))
fi

echo
if [ "$fail" -eq 0 ]; then
  echo "전부 통과"
else
  echo "실패 $fail 건"
  exit 1
fi
