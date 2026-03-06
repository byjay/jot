import re

path = r"f:\genmini\jot\components\Community.tsx"

# Map of corrupted fragments to correct Korean
replacements = {
    r"源€遊됱젙": "김봉정",
    r"\?대\?吏€ \?뚯씪留\?\?\?낅줈\?\? 媛\?ν빀\?덈떎\.": "이미지 파일만 업로드 가능합니다.",
    r"\?곸닔利앹씠 \?€\?λ릺\?덉뒿\?덈떎\. \(\?섎룞 \?뺤씤 \?ꩲ슂\)": "영수증이 저장되었습니다. (수동 확인 필요)",
    r"\?낅줈\?\? 以\?\?\ㅻ쪟媛\? 諛쒖깮\?덉뒿\?덈떎\.": "업로드 중 오류가 발생했습니다.",
    r"紐⑥엫 異붽\? \?덈궡 \?ы빆\?\?\?\곸뼱二쇱꽭\?\?": "모임 추가 안내 사항을 적어주세요",
    r"紐⑤몢\?먭쾶 \?뚮┫ \?뚯떇\?\?\?\곸뼱二쇱꽭\?\?": "모두에게 알릴 소식을 적어주세요",
    r"紐⑥엫 \?깅줉": "모임 등록",
    r"\?깅줉": "등록", # Note: This might match part of other garbled strings, but we'll see
    r"紐⑥엫 \?쇱젙 \?ы몴 \(醫낅즺 \?\?\?먣젣 怨듭\? \?깅줉\)": "모임 일정 투표 (종료 시 자동 공지 등록)",
    r"\?ы몴 \?쒕ぉ": "투표 제목",
    r"\?ы몴 \?ぉ": "투표 항목", # Match both ??ぉ and versions with different middle chars
    r"\?\?ぉ 異붽\?": "항목 추가",
    r"\?좎쭨 \?좏깮 \(\?щ젰\)": "날짜 선택 (달력)",
    r"\?ы몴 李몄뿬\?섍린": "투표 참여하기",
    r"\?먮룞遺곹꽍": "자동분석",
    r"\?먮룞遺먩꽍": "자동분석",
    r"\?먮룞遺꾩꽍": "자동분석",
    r"\?μ냼:": "장소:",
    r"\?곸닔利앹긽\?몃젅": "영수증 상세",
    r"\?곸꽭 \?덈ぉ": "상세 내역",
    r"援щℓ \?댁뿭 \(遺꾩꽍 寃곌낵\)": "구매 내역 (분석 결과)",
    r"\?곸꽭 \?덈ぉ \?뺣낫媛\? \?놁뒿\?덈떎\.": "상세 내역 정보가 없습니다."
}

# The strings in the file might have '?' characters that are literal question marks 
# or they might be something else rendered as ?.
# I'll read the file as bytes to be sure.

with open(path, 'rb') as f:
    content_bytes = f.read()

# Since we suspect Mojibake, let's try to interpret the bytes as CP949 or UTF-8 and fix.
try:
    content = content_bytes.decode('utf-8')
except UnicodeDecodeError:
    content = content_bytes.decode('cp949', errors='ignore')

# Handle the specific strings
for k, v in replacements.items():
    content = re.sub(k, v, content)

# Also handle common Mojibake markers specifically for "항목" and "제목"
content = content.replace("??ぉ", "항목")
content = content.replace("?ы몴", "투표")
content = content.replace("?좎쭨", "날짜")

with open(path, 'w', encoding='utf-8') as f:
    f.write(content)

print("Cleanup complete.")
