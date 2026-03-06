path = r"f:\genmini\jot\components\Community.tsx"

line_fixes = {
    21: "    setIsAdmin(savedUser === '김봉정');",
    143: "      alert('이미지 파일만 업로드 가능합니다.');",
    180: "        alert('업로드 중 오류가 발생했습니다.');",
    410: "                        모임 일정 투표 (종료 시 자동 공지 등록)",
    421: "                          placeholder=\"예: 강남역 BBQ\"",
    540: "                        * 투표 항목으로 사용할 날짜를 모두 선택해 주세요.<br />",
    541: "                        * 선택한 순서대로 투표 항목이 채워집니다.",
    593: "                          alert('투표가 생성되었습니다.');",
    782: "                      <p className=\"text-xs text-gray-400 font-bold mb-1\">총 합계금액</p>",
    795: "                        {selectedReceipt.items || \"상세 내역 정보가 없습니다.\"}"
}

# There are also some in between that might have been partially fixed but still look weird in the grep
# Let's check the grep output for more:
# 306, 317, 341, 358, 391, 428, 440, 463, 473, 549, 560, 570, 575, 714, 735, 748, 762, 769, 777, 793.

more_fixes = {
    306: '                placeholder={noticeType === \'meeting\' ? "모임 추가 안내 사항을 적어주세요" : "모두에게 알릴 소식을 적어주세요"}',
    317: "                  <span className=\"material-icons-round text-sm\">send</span>",
    318: "                  {noticeType === 'meeting' ? '모임 등록' : '등록'}",
    341: "                          <span className=\"text-[10px] text-white/70\">{totalVoters}명 참여</span>",
    358: "                          투표 참여하기",
    391: '                      <label className="text-xs font-bold text-gray-500 mb-1 block">투표 제목</label>',
    428: '                      <label className="text-xs font-bold text-gray-500 mb-2 block">투표 항목</label>',
    440: "                              placeholder={`항목 ${idx + 1}`}",
    463: "                        항목 추가",
    473: "                        날짜 선택 (달력)",
    549: "                            alert('날짜를 선택해 주세요.');",
    560: "                        {selectedDates.length}개 날짜 선택 완료",
    570: "                        alert('투표 제목을 입력하세요.');",
    575: "                        alert('최소 2개의 항목이 필요합니다.');",
    714: "                              <span>자동분석</span>",
    735: '                <p className="text-sm font-bold">등록된 영수증이 없습니다.</p>',
    748: '              <h2 className="font-bold text-lg">영수증 상세</h2>',
    762: '                  영수증 원본',
    769: '                  상세 내역',
    777: '                <img src={selectedReceipt.dataUrl} alt="영수증 원본" className="max-w-full max-h-full rounded-xl shadow-2xl ring-1 ring-white/20" />',
    793: '                      <p className="text-xs text-gray-400 font-bold mb-2">구매 내역 (분석 결과)</p>',
    176: "          alert('영수증이 저장되었습니다. (수동 확인 필요)');"
}

all_fixes = {**line_fixes, **more_fixes}

with open(path, 'r', encoding='utf-8', errors='ignore') as f:
    lines = f.readlines()

for line_num, new_content in all_fixes.items():
    if 1 <= line_num <= len(lines):
        # Keep indentation if possible, but the fixes above already have some
        # Let's just strip and re-indent if we want to be safe, or just use exactly as provided
        # The fixes provided above already match the indentation from view_file roughly.
        lines[line_num - 1] = new_content + "\n"

with open(path, 'w', encoding='utf-8') as f:
    f.writelines(lines)

print("Final cleanup complete.")
