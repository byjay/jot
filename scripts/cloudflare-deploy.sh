#!/bin/bash

# Cloudflare Pages Deployment Script
# GitHub Actions 또는 수동 실행을 위한 스크립트

set -e  # Exit on error
set -o pipefail  # Exit on pipe failure

# Colors for output
GREEN='\033[0;32m'
YELLOW='\033[0;33m'
RED='\033[0;31m'
NC='\033[0m' # No Color

echo -e "${YELLOW}════════════════════════════════════════════════════${NC}"
echo -e "${YELLOW}Cloudflare Pages 배포 자동화 스크립트${NC}"
echo -e "${YELLOW}════════════════════════════════════════════════════${NC}"
echo ""

# Step 1: 빌드
echo -e "${GREEN}[1/4] 빌드 중...${NC}"
npm run build
if [ $? -ne 0 ]; then
    echo -e "${RED}빌드 실패${NC}"
    exit 1
fi
echo -e "${GREEN}✓ 빌드 완료${NC}"
echo ""

# Step 2: Git 커밋 체크
echo -e "${GREEN}[2/4] Git 상태 확인...${NC}"
if [ -n "$(git status --porcelain)" ]; then
    echo -e "${YELLOW}커밋할 변경사항 없음${NC}"
    echo -e "${YELLOW}GitHub Actions를 통해 배포됩니다.${NC}"
    echo -e "${YELLOW}git push를 수행하세요.${NC}"
    echo ""
    echo -e "${GREEN}GitHub Actions 트리거:${NC}"
    echo -e "  1. https://github.com/YOUR_USERNAME/jot/actions/workflows/deploy.yml"
    echo -e "  2. 또는 CLI로 실행: gh workflow run deploy.yml"
    exit 0
fi

echo -e "${GREEN}✓ 변경사항 있음${NC}"

# Step 3: 커밋 메시지 작성
echo -e "${GREEN}[3/4] 커밋 메시지 작성...${NC}"
read -p "커밋 메시지: " COMMIT_MESSAGE"

# Step 4: Git 커밋
echo -e "${GREEN}[4/4] Git 커밋...${NC}"
git add .
git commit -m "$COMMIT_MESSAGE"
if [ $? -ne 0 ]; then
    echo -e "${RED}커밋 실패${NC}"
    exit 1
fi
echo -e "${GREEN}✓ 커밋 완료${NC}"
echo ""

# Step 5: Git 푸쉬
echo -e "${GREEN}[5/4] GitHub에 푸쉬...${NC}"
git push origin main
if [ $? -ne 0 ]; then
    echo -e "${RED}푸쉬 실패${NC}"
    exit 1
fi
echo -e "${GREEN}✓ 푸쉬 완료${NC}"
echo ""

# Step 6: 배포 대기
echo -e "${GREEN}[6/6] Cloudflare Pages 배포 대기...${NC}"
echo -e "${YELLOW}최대 3분 대기 (GitHub Actions 실행 시간)${NC}"

# GitHub Actions 실행 대기 (최대 30초, 2초 간격 체크)
for i in {1..15}; do
    # GitHub Actions 상태 확인
    RUNS=$(gh run list --workflow=deploy.yml --limit 1 --json 2>/dev/null)
    if [ $? -eq 0 ]; then
        # 현재 실행 중인 워크플로우 확인
        RUNNING=$(echo "$RUNS" | jq -r '.[0].status' 2>/dev/null)
        if [ "$RUNING" = "in_progress" ] || [ "$RUNNING" = "queued" ]; then
            echo -e "${GREEN}✓ 배포 워크플로우 실행 중...${NC}"
            break
        fi
    fi

    echo -ne "\r[${YELLOW}대기 중... $i/15${NC}" >&1
    sleep 2
done

# 배포 완료 대기 (추가 대기)
echo -e "${GREEN}배포 완료를 기다리는 중...${NC}"
sleep 30

# Step 7: 배포 확인
echo -e "${GREEN}[7/7] 배포 상태 확인...${NC}"
sleep 5

# GitHub Actions 완료 확인
RUNS=$(gh run list --workflow=deploy.yml --limit 1 --json 2>/dev/null)
if [ $? -ne 0 ]; then
    echo -e "${RED}배포 상태 확인 실패${NC}"
    echo -e "${YELLOW}직접 확인하세요: https://dash.cloudflare.com/${NC}"
    exit 1
fi

RUNNING=$(echo "$RUNS" | jq -r '.[0].status' 2>/dev/null)
if [ "$RUNNING" != "completed" ]; then
    echo -e "${RED}배포 실패 또는 진행 중${NC}"
    echo -e "${YELLOW}상태: $RUNNING${NC}"
    echo -e "${YELLOW}확인: https://github.com/YOUR_USERNAME/jot/actions${NC}"
    exit 1
fi

echo -e "${GREEN}✓ 배포 완료!${NC}"
echo ""

# 배포 정보 출력
echo -e "${YELLOW}══════════════════════════════════════════════════${NC}"
echo -e "${GREEN}배포된 사이트: https://jot.blogreet.com/${NC}"
echo -e "${GREEN}배포 시간: $(date '+%Y-%m-%d %H:%M:%S')${NC}"
echo -e "${YELLOW}══════════════════════════════════════════════════${NC}"
