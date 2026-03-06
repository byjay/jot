import os

path = r"f:\genmini\jot\components\Community.tsx"

# The most stable way is to fix the existing file by removing lines that are outside of the intended structure.
with open(path, 'r', encoding='utf-8', errors='ignore') as f:
    lines = f.readlines()

new_lines = []
for line in lines:
    # Remove the misplaced/duplicated lines that are causing syntax errors
    # or that still have Mojibake.
    clean_line = line.strip()
    
    # These lines are definitely outside the component or duplicated
    if clean_line == "setIsAdmin(savedUser === '김봉정');":
        continue
    if clean_line == "setIsAdmin(savedUser === '源€遊됱젙');":
        continue
    if clean_line == "setIsAdmin(savedUser === '김봉정');":
        continue
        
    line = line.replace("源€遊됱젙", "김봉정")
    line = line.replace("?대?吏€ ?뚯씪留??낅줈??媛€?ν빀?덈떎.", "이미지 파일만 업로드 가능합니다.")
    line = line.replace("?낅줈??以??ㅻ쪟媛€ 諛쒖깮?덉뒿?덈떎.", "업로드 중 오류가 발생했습니다.")
    line = line.replace("紐⑥엫 ?쇱젙 ?ы몴", "모임 일정 투표")
    line = line.replace("醫낅즺 ???먮룞 怨듭? 등록", "종료 시 자동 공지 등록")
    line = line.replace("?? 媛뺣궓??BBQ", "예: 강남역 BBQ")
    line = line.replace("?ы몴 항목", "투표 항목")
    line = line.replace("?ы몴 제목", "투표 제목")
    line = line.replace("?ы몴 李몄뿬?섍린", "투표 참여하기")
    line = line.replace("?먮룞遺꾩꽍", "자동분석")
    line = line.replace("?μ냼:", "장소:")
    line = line.replace("?곸닔利앹긽?몃젅", "영수증 상세")
    line = line.replace("?곸꽭 ?덈ぉ", "상세 내역")
    line = line.replace("?뺣낫媛€ ?놁뒿?덈떎.", "정보가 없습니다.")
    line = line.replace("紐⑥엫 異붽? ?덈궡 ?ы빆???곸뼱二쇱꽭??", "모임 추가 안내 사항을 적어주세요")
    line = line.replace("紐⑤몢?먭쾶 ?뚮┫ ?뚯떇???곸뼱二쇱꽭??", "모두에게 알릴 소식을 적어주세요")
    line = line.replace("紐⑥엫 ?깅줉", "모임 등록")
    line = line.replace("?깅줉", "등록")
    line = line.replace("?ы몴 ??ぉ", "투표 항목")
    line = line.replace("??ぉ 異붽?", "항목 추가")
    line = line.replace("?좎쭨 ?좏깮 (?щ젰)", "날짜 선택 (달력)")
    line = line.replace("?ы몴媛€ ?앹꽦?섏뿀?듬땲??", "투표가 생성되었습니다.")
    
    new_lines.append(line)

with open(path, 'w', encoding='utf-8') as f:
    f.writelines(new_lines)

print("Final cleanup and structural fix complete.")
