#!/bin/bash

# Cloudflare Pages 배포 후 테스트 스크립트
# 배포된 사이트의 주요 기능을 자동으로 테스트

set -e  # Exit on error
set -o pipefail  # Exit on pipe failure

# Colors for output
GREEN='\033[0;32m'
YELLOW='\033[0;33m'
RED='\033[0;31m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# 설정
SITE_URL="https://jot.blogreet.com"
API_BASE="$SITE_URL/api"

# 테스트 결과
TESTS_PASSED=0
TESTS_FAILED=0
TEST_RESULTS=()

echo -e "${YELLOW}════════════════════════════════════════════════════${NC}"
echo -e "${YELLOW}Cloudflare Pages 배포 테스트${NC}"
echo -e "${YELLOW}════════════════════════════════════════════════════${NC}"
echo ""

# 테스트 1: 사이트 접속
echo -e "${GREEN}[테스트 1/5] 사이트 접속 테스트...${NC}"
HTTP_CODE=$(curl -s -o /dev/null -w "%{http_code}" "$SITE_URL")

case $HTTP_CODE in
    200)
        echo -e "${GREEN}✓ 사이트 접속 성공 (HTTP 200)${NC}"
        TEST_RESULTS+=("사이트 접속: PASS")
        ((TESTS_PASSED++))
        ;;
    404)
        echo -e "${RED}✗ 사이트 접속 실패 (HTTP 404)${NC}"
        TEST_RESULTS+=("사이트 접속: FAIL - 404 Not Found")
        ((TESTS_FAILED++))
        ;;
    503)
        echo -e "${RED}✗ 사이트 접속 실패 (HTTP 503)${NC}"
        echo -e "${YELLOW}  (배포 진행 중일 수 있습니다)${NC}"
        TEST_RESULTS+=("사이트 접속: FAIL - 503 Service Unavailable")
        ((TESTS_FAILED++))
        ;;
    *)
        echo -e "${YELLOW}⚠ 사이트 접속: HTTP $HTTP_CODE${NC}"
        TEST_RESULTS+=("사이트 접속: WARN - HTTP $HTTP_CODE")
        ;;
esac
echo ""

# 테스트 2: 로드 시간
echo -e "${GREEN}[테스트 2/5] 로드 시간 테스트...${NC}"
LOAD_TIME=$(curl -s -o /dev/null -w "%{time_total}" "$SITE_URL")

# 로드 시간 분석 (초 단위)
if (( $(echo "$LOAD_TIME < 0.001 | bc -l) )); then
    echo -e "${GREEN}✓ 로드 시간 우수 (< 1s): ${LOAD_TIME}초${NC}"
    TEST_RESULTS+=("로드 시간: PASS (${LOAD_TIME}s)")
    ((TESTS_PASSED++))
elif (( $(echo "$LOAD_TIME < 3.0 | bc -l) )); then
    echo -e "${YELLOW}✓ 로드 시간 양호 (< 3s): ${LOAD_TIME}초${NC}"
    TEST_RESULTS+=("로드 시간: PASS (${LOAD_TIME}s)")
    ((TESTS_PASSED++))
else
    echo -e "${RED}✗ 로드 시간 느림 (≥ 3s): ${LOAD_TIME}초${NC}"
    TEST_RESULTS+=("로드 시간: FAIL (${LOAD_TIME}s)")
    ((TESTS_FAILED++))
fi
echo ""

# 테스트 3: AI 채팅 API
echo -e "${GREEN}[테스트 3/5] AI 채팅 API 테스트...${NC}"
CHAT_RESPONSE=$(curl -s -X POST "$API_BASE/chat" \
    -H "Content-Type: application/json" \
    -d '{"prompt":"안녕","provider":"groq","history":[],"stream":false}' \
    -w "\nHTTP_CODE:%{http_code}\n")

HTTP_CODE=$(echo "$CHAT_RESPONSE" | grep "HTTP_CODE:" | cut -d':' -f2)
RESPONSE_BODY=$(echo "$CHAT_RESPONSE" | sed '/HTTP_CODE:/d')

if [ "$HTTP_CODE" = "200" ]; then
    if echo "$RESPONSE_BODY" | grep -q "error"; then
        echo -e "${RED}✗ API 응답에 에러 포함${NC}"
        TEST_RESULTS+=("AI 채팅 API: FAIL (에러 응답)")
        ((TESTS_FAILED++))
    else
        echo -e "${GREEN}✓ AI 채팅 API 정상 응답${NC}"
        TEST_RESULTS+=("AI 채팅 API: PASS")
        ((TESTS_PASSED++))
    fi
else
    echo -e "${RED}✗ AI 채팅 API 연결 실패 (HTTP $HTTP_CODE)${NC}"
    TEST_RESULTS+=("AI 채팅 API: FAIL (HTTP $HTTP_CODE)")
    ((TESTS_FAILED++))
fi
echo ""

# 테스트 4: 공지사항 API
echo -e "${GREEN}[테스트 4/5] 공지사항 API 테스트...${NC}"
NOTICES_RESPONSE=$(curl -s "$API_BASE/notices" \
    -w "\nHTTP_CODE:%{http_code}\n")

HTTP_CODE=$(echo "$NOTICES_RESPONSE" | grep "HTTP_CODE:" | cut -d':' -f2)

if [ "$HTTP_CODE" = "200" ]; then
    if echo "$NOTICES_RESPONSE" | grep -q "error"; then
        echo -e "${RED}✗ API 응답에 에러 포함${NC}"
        TEST_RESULTS+=("공지사항 API: FAIL (에러 응답)")
        ((TESTS_FAILED++))
    else
        echo -e "${GREEN}✓ 공지사항 API 정상 응답${NC}"
        TEST_RESULTS+=("공지사항 API: PASS")
        ((TESTS_PASSED++))
    fi
else
    echo -e "${RED}✗ 공지사항 API 연결 실패 (HTTP $HTTP_CODE)${NC}"
    TEST_RESULTS+=("공지사항 API: FAIL (HTTP $HTTP_CODE)")
    ((TESTS_FAILED++))
fi
echo ""

# 테스트 5: 투표 API
echo -e "${GREEN}[테스트 5/5] 투표 API 테스트...${NC}"
VOTES_RESPONSE=$(curl -s "$API_BASE/votes" \
    -w "\nHTTP_CODE:%{http_code}\n")

HTTP_CODE=$(echo "$VOTES_RESPONSE" | grep "HTTP_CODE:" | cut -d':' -f2)

if [ "$HTTP_CODE" = "200" ]; then
    if echo "$VOTES_RESPONSE" | grep -q "error"; then
        echo -e "${RED}✗ API 응답에 에러 포함${NC}"
        TEST_RESULTS+=("투표 API: FAIL (에러 응답)")
        ((TESTS_FAILED++))
    else
        echo -e "${GREEN}✓ 투표 API 정상 응답${NC}"
        TEST_RESULTS+=("투표 API: PASS")
        ((TESTS_PASSED++))
    fi
else
    echo -e "${RED}✗ 투표 API 연결 실패 (HTTP $HTTP_CODE)${NC}"
    TEST_RESULTS+=("투표 API: FAIL (HTTP $HTTP_CODE)")
    ((TESTS_FAILED++))
fi
echo ""

# 종합 리포트
echo -e "${YELLOW}════════════════════════════════════════════════${NC}"
echo -e "${YELLOW}테스트 결과 요약${NC}"
echo -e "${YELLOW}════════════════════════════════════════════════${NC}"
echo ""

for result in "${TEST_RESULTS[@]}"; do
    echo -e "$result"
done
echo ""

echo -e "${GREEN}총 테스트: $((TESTS_PASSED + TESTS_FAILED))개${NC}"
echo -e "${GREEN}성공: ${TESTS_PASSED}개${NC}"
echo -e "${RED}실패: ${TESTS_FAILED}개${NC}"
echo ""

# 결과 기반 리턴 코드
if [ $TESTS_FAILED -eq 0 ]; then
    echo -e "${GREEN}✓ 모든 테스트 통과${NC}"
    exit 0
else
    echo -e "${RED}✗ 테스트 실패${NC}"
    exit 1
fi
