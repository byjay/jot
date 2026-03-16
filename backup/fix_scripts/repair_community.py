path = r"f:\genmini\jot\components\Community.tsx"

with open(path, 'r', encoding='utf-8', errors='ignore') as f:
    lines = f.readlines()

# 1. Remove the "every other line is empty" issue if it exists
new_lines = []
for i in range(len(lines)):
    if lines[i].strip() == "" and i > 0 and lines[i-1].strip() != "":
        continue
    new_lines.append(lines[i])

# 2. But looking at the output, it's more likely every line has an extra newline
# Let's just filter out ALL purely empty lines and we'll add back logical ones later
# or better:
filtered_lines = []
for i, line in enumerate(lines):
    if line.strip() == "":
        # Only keep if the next line is NOT empty (to avoid triples)
        # but let's be simpler:
        continue
    filtered_lines.append(line.rstrip() + "\n")

# 3. Detect and remove the duplicated block. 
# It seems the file starts with the imports and then starts again or has weird partials.
# Based on Total Lines (1681), it's definitely duplicated.
# Let's find where the second "import React" or the second "interface CommunityProps" starts.

final_content = "".join(filtered_lines)
# Find the first and second occurrence of "export default function Community"
first_pos = final_content.find("export default function Community")
second_pos = final_content.find("export default function Community", first_pos + 1)

if second_pos != -1:
    # It's duplicated. Let's keep the first part up to the second export, 
    # but we need the imports too.
    # Actually, let's just keep the part that is NOT corrupted.
    # Lines with '源€遊됱젙' are the corrupted ones.
    pass

# Simplified: The file is likely [Clean Part 1][Corrupted Part 2].
# Let's just find the first '源€遊됱젙' and remove the block around it if it's a duplicate.

# WAIT, let's just do a string replacement for the Mojibake first on the WHOLE content
# then deal with duplicates.

replacements = {
    "源€遊됱젙": "김봉정",
    "?대?吏€ ?뚯씪留??낅줈??媛€?ν빀?덈떎.": "이미지 파일만 업로드 가능합니다.",
    "?곸닔利앹씠 ?€?λ릺?덉뒿?덈떎. (?섎룞 ?뺤씤 ?ꩲ슂)": "영수증이 저장되었습니다. (수동 확인 필요)",
    "?낅줈??以??ㅻ쪟媛€ 諛쒖깮?덉뒿?덈떎.": "업로드 중 오류가 발생했습니다.",
    "紐⑥엫 異붽? ?덈궡 ?ы빆???곸뼱二쇱꽭??": "모임 추가 안내 사항을 적어주세요",
    "紐⑤몢?먭쾶 ?뚮┫ ?뚯떇???곸뼱二쇱꽭??": "모두에게 알릴 소식을 적어주세요",
    "紐⑥엫 ?깅줉": "모임 등록",
    "紐⑥엫 ?쇱젙 ?ы몴 (醫낅즺 ???먣젣 怨듭? ?깅줉)": "모임 일정 투표 (종료 시 자동 공지 등록)",
    "?ы몴 ?쒕ぉ": "투표 제목",
    "?ы몴 ??ぉ": "투표 항목",
    "??ぉ 異붽?": "항목 추가",
    "?좎쭨 ?좏깮 (?щ젰)": "날짜 선택 (달력)",
    "?ы몴 李몄뿬?섍린": "투표 참여하기",
    "?먮룞遺꾩꽍": "자동분석",
    "?μ냼:": "장소:",
    "?곸닔利앹긽?몃젅": "영수증 상세",
    "?곸꽭 ?덈ぉ": "상세 내역",
    "援щℓ ?댁뿭 (遺꾩꽍 寃곌낵)": "구매 내역 (분석 결과)",
    "紐⑥엫 ?쇱젙 ?ы몴 (醫낅즺 ???먮룞 怨듭? ?깅줉)": "모임 일정 투표 (종료 시 자동 공지 등록)",
    "?ы몴媛€ ?앹꽦?섏뿀?듬땲??": "투표가 생성되었습니다.",
    "?뺣낫媛€ ?놁뒿?덈떎.": "정보가 없습니다."
}

for k, v in replacements.items():
    final_content = final_content.replace(k, v)

# Now, detect duplication more accurately
# If the file has two "import React", split it.
parts = final_content.split("import React")
if len(parts) > 2:
    # Keep the first part (imports) + the rest of the first part
    final_content = "import React" + parts[1]

with open(path, 'w', encoding='utf-8') as f:
    f.write(final_content)

print("Repair complete.")
