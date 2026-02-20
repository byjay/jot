#!/bin/bash

# Cloudflare Pages Deployment Script (Cloudflare API 방식)
# GitHub Actions를 사용하지 않고 Cloudflare API 직접 호출하여 배포

set -e  # Exit on error
set -o pipefail  # Exit on pipe failure

# Colors for output
GREEN='\033[0;32m'
YELLOW='\033[0;33m'
RED='\033[0;31m'
NC='\033[0m' # No Color

# 설정
SITE_URL="https://jot.blogreet.com"
ACCOUNT_ID="65a3e734c27681a2734f87c0c5721ccb"
API_TOKEN="${CLOUDFLARE_API_TOKEN:-}"
PROJECT_NAME="jot"

# 필수 환경 변수 체크
if [ -z "$API_TOKEN" ]; then
    echo -e "${RED}❌ CLOUDFLARE_API_TOKEN 환경 변수가 설정되어 있지 않습니다.${NC}"
    echo -e "${YELLOW}사용법:${NC}"
    echo -e "  export CLOUDFLARE_API_TOKEN='your_token_here'"
    echo -e "${YELLOW}또는:${NC}"
    echo -e "  curl https://dash.cloudflare.com/profile/api-tokens"
    echo ""
    echo -e "${YELLOW}그 후 다시 실행하세요.${NC}"
    exit 1
fi

echo -e "${YELLOW}══════════════════════════════════════════════${NC}"
echo -e "${YELLOW}Cloudflare Pages API 배포 (Direct API 방식)${NC}"
echo -e "${YELLOW}════════════════════════════════════════════════NC}"
echo ""

# Step 1: 빌드
echo -e "${GREEN}[1/5] 빌드 중...${NC}"
npm run build
if [ $? -ne 0 ]; then
    echo -e "${RED}❌ 빌드 실패${NC}"
    exit 1
fi
echo -e "${GREEN}✓ 빌드 완료${NC}"
echo ""

# Step 2: Cloudflare Pages 배포 (API 직접 호출)
echo -e "${GREEN}[2/5] Cloudflare Pages 배포 중...${NC}"

# 프로젝트 생성 확인
PROJECT_ID=$(curl -s -X GET "https://api.cloudflare.com/client/v4/accounts/$ACCOUNT_ID/pages" \
    -H "Authorization: Bearer $API_TOKEN" \
    -H "Content-Type: application/json" \
    | jq -r '.result[0].id' 2>/dev/null)

if [ $? -ne 0 ] || [ -z "$PROJECT_ID" ]; then
    echo -e "${RED}❌ 프로젝트 ID 조회 실패${NC}"
    echo -e "${YELLOW}API 토큰 또는 계정 ID를 확인하세요.${NC}"
    exit 1
fi

echo -e "${BLUE}✓ 프로젝트 ID: $PROJECT_ID${NC}"

# 배포 (프로젝트 생성 또는 기존 프로젝트 사용)
DEPLOY_RESPONSE=$(curl -s -X POST "https://api.cloudflare.com/client/v4/accounts/$ACCOUNT_ID/pages/projects/$PROJECT_ID/deployments" \
    -H "Authorization: Bearer $API_TOKEN" \
    -F "dist=@" \
    -H "Content-Type: multipart/form-data" \
    | jq '.' 2>/dev/null)

if [ $? -ne 0 ]; then
    echo -e "${RED}❌ 배포 실패${NC}"
    echo "$DEPLOY_RESPONSE" | jq -r 'if .errors then .errors[] else "배포 완료"'
    exit 1
fi

echo -e "${GREEN}✓ 배포 완료!${NC}"

# 배포 결과 파싱
DEPLOY_SUCCESS=$(echo "$DEPLOY_RESPONSE" | jq -r '.success == true' 2>/dev/null)
if [ "$DEPLOY_SUCCESS" == "true" ]; then
    echo -e "${YELLOW}배포된 URL: https://$PROJECT_NAME.pages.dev${NC}"
else
    echo -e "${YELLOW}배포 실패: $DEPLOY_RESPONSE${NC}"
    exit 1
fi

echo ""
echo -e "${YELLOW}══════════════════════════════════════════════${NC}"
echo -e "${GREEN}✓ 배포 성공!${NC}"
echo -e "${YELLOW}사이트 URL: https://jot.pages.dev${NC}"
echo -e "${YELLOW}════════════════════════════════════════════════════════${NC}"
