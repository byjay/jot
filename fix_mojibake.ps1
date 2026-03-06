$path = "f:\genmini\jot\components\Community.tsx"
$content = Get-Content $path -Raw -Encoding UTF8

$replacements = @{
    "源€遊됱젙" = "김봉정"
    "?대?吏€ ?뚯씪留??낅줈??媛€?ν빀?덈떎." = "이미지 파일만 업로드 가능합니다."
    "?곸닔利앹씠 ?€?λ릺?덉뒿?덈떎. (?섎룞 ?뺤씤 ?ꩲ슂)" = "영수증이 저장되었습니다. (수동 확인 필요)"
    "?낅줈??以??ㅻ쪟媛€ 諛쒖깮?덉뒿?덈떎." = "업로드 중 오류가 발생했습니다."
    "紐⑥엫 異붽? ?덈궡 ?ы빆???곸뼱二쇱꽭??" = "모임 추가 안내 사항을 적어주세요"
    "紐⑤몢?먭쾶 ?뚮┫ ?뚯떇???곸뼱二쇱꽭??" = "모두에게 알릴 소식을 적어주세요"
    "紐⑥엫 ?깅줉" = "모임 등록"
    "紐⑥엫 ?쇱젙 ?ы몴 (醫낅즺 ???먣젣 怨듭? ?깅줉)" = "모임 일정 투표 (종료 시 자동 공지 등록)"
    "?ы몴 ?쒕ぉ" = "투표 제목"
    "?ы몴 ??ぉ" = "투표 항목"
    "??ぉ 異붽?" = "항목 추가"
    "?좎쭨 ?좏깮 (?щ젰)" = "날짜 선택 (달력)"
    "?ы몴 李몄뿬?섍린" = "투표 참여하기"
    "?먮룞遺꾩꽍" = "자동분석"
    "?μ냼:" = "장소:"
    "?곸닔利앹긽?몃젅" = "영수증 상세"
    "?곸꽭 ?덈ぉ" = "상세 내역"
}

foreach ($key in $replacements.Keys) {
    $content = $content.Replace($key, $replacements[$key])
}

# Special handling for strings with ? that might be interpreted differently
# Or just use the line matches if the tool strings matched partially
$content = $content -replace '\?대\?吏€ \?뚯씪留\?\?\?낅줈\?\? 媛\?ν빀\?덈떎\.', '이미지 파일만 업로드 가능합니다.'
$content = $content -replace '\?낅줈\?\? 以\?\?ㅻ쪟媛\? 諛쒖깮\?덉뒿\?덈떎\.', '업로드 중 오류가 발생했습니다.'

Set-Content $path $content -Encoding UTF8
