import re

path = r"f:\genmini\jot\components\Community.tsx"

with open(path, 'r', encoding='utf-8', errors='ignore') as f:
    lines = f.readlines()

new_lines = []
for line in lines:
    # Aggressive replacement for the specific Mojibake patterns seen in grep
    line = line.replace("源€遊됱젙", "김봉정")
    line = line.replace("?대?吏€ ?뚯씪留??낅줈??媛€?ν빀?덈떎.", "이미지 파일만 업로드 가능합니다.")
    line = line.replace("?낅줈??以??ㅻ쪟媛€ 諛쒖깮?덉뒿?덈떎.", "업로드 중 오류가 발생했습니다.")
    line = line.replace("紐⑥엫 ?쇱젙 ?ы몴", "모임 일정 투표")
    line = line.replace("醫낅즺 ???먮룞 怨듭? 등록", "종료 시 자동 공지 등록")
    line = line.replace("?? 媛뺣궓??BBQ", "예: 강남역 BBQ")
    line = line.replace("?ы몴 항목", "투표 항목")
    line = line.replace("?쇰줈 ?ъ슜??날짜瑜?紐⑤몢 ?좏깮??二쇱꽭??", "으로 사용할 날짜를 모두 선택해 주세요.")
    line = line.replace("?좏깮???쒖꽌?€濡?", "선택한 순서대로")
    line = line.replace("?ы몴 항목??梨꾩썙吏묐땲??", "투표 항목이 채워집니다.")
    line = line.replace("?ы몴媛€ ?앹꽦?섏뿀?듬땲??", "투표가 생성되었습니다.")
    line = line.replace("?뺣낫媛€ ?놁뒿?덈떎.", "정보가 없습니다.")
    
    # Also clean up any remaining weird ? characters inside Korean-like strings
    # but be careful not to break valid code
    new_lines.append(line)

with open(path, 'w', encoding='utf-8') as f:
    f.writelines(new_lines)

print("Final surgery complete.")
