#!/bin/bash

set -e
set -o pipefail

GREEN='\033[0;32m'
YELLOW='\033[0;33m'
RED='\033[0;31m'
NC='\033[0m'

SITE_URL="https://jot.blogreet.com"
ACCOUNT_ID="65a3e734c27681a2734f87c0c5721ccb"
API_TOKEN="${CLOUDFLARE_API_TOKEN:-}"
PROJECT_NAME="jot"

if [ -z "$API_TOKEN" ]; then
    echo -e "${RED}CLOUDFLARE_API_TOKEN is not set.${NC}"
    echo -e "${YELLOW}Example:${NC}"
    echo -e "  export CLOUDFLARE_API_TOKEN='your_token_here'"
    exit 1
fi

echo -e "${YELLOW}========================================${NC}"
echo -e "${YELLOW}Cloudflare Pages Direct API Deploy${NC}"
echo -e "${YELLOW}========================================${NC}"
echo ""

echo -e "${GREEN}[1/2] Building app...${NC}"
npm run build
echo -e "${GREEN}Build complete${NC}"
echo ""

echo -e "${GREEN}[2/2] Deploying to Cloudflare Pages...${NC}"
PROJECT_ID=$(curl -s -X GET "https://api.cloudflare.com/client/v4/accounts/$ACCOUNT_ID/pages" \
    -H "Authorization: Bearer $API_TOKEN" \
    -H "Content-Type: application/json" \
    | jq -r '.result[0].id' 2>/dev/null)

if [ $? -ne 0 ] || [ -z "$PROJECT_ID" ] || [ "$PROJECT_ID" = "null" ]; then
    echo -e "${RED}Failed to resolve Cloudflare Pages project ID.${NC}"
    exit 1
fi

DEPLOY_RESPONSE=$(curl -s -X POST "https://api.cloudflare.com/client/v4/accounts/$ACCOUNT_ID/pages/projects/$PROJECT_ID/deployments" \
    -H "Authorization: Bearer $API_TOKEN" \
    -F "dist=@" \
    -H "Content-Type: multipart/form-data" \
    | jq '.' 2>/dev/null)

if [ $? -ne 0 ]; then
    echo -e "${RED}Deployment failed.${NC}"
    echo "$DEPLOY_RESPONSE" | jq -r 'if .errors then .errors[] else "Deployment failed"'
    exit 1
fi

DEPLOY_SUCCESS=$(echo "$DEPLOY_RESPONSE" | jq -r '.success == true' 2>/dev/null)
if [ "$DEPLOY_SUCCESS" != "true" ]; then
    echo -e "${RED}Deployment was not successful.${NC}"
    echo "$DEPLOY_RESPONSE"
    exit 1
fi

echo ""
echo -e "${YELLOW}========================================${NC}"
echo -e "${GREEN}Deployment complete${NC}"
echo -e "${YELLOW}Pages preview URL: https://$PROJECT_NAME.pages.dev${NC}"
echo -e "${YELLOW}Canonical site URL: $SITE_URL${NC}"
echo -e "${YELLOW}========================================${NC}"
