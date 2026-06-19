const fs = require('fs');
let c = fs.readFileSync('E:\\code-project\\jot\\components\\Community.tsx', 'utf8');

// Fix vote click handler to cache admin password
c = c.replace(
  /onClick=\{?\(\) => \{\s*setSelectedVote\(vote\);\s*setShowVote\(true\);\s*\}\}?/,
  `onClick={async () => {
                            if (isAdmin) {
                              const pw = await getVerifiedAdminPassword({ promptMessage: '관리자 비밀번호를 입력하세요.' });
                              if (pw) setCachedAdminPw(pw);
                            }
                            setSelectedVote(vote);
                            setShowVote(true);
                          }}`
);

// Fix vote button text for closed votes
c = c.replace(
  /<span className="material-icons-round text-lg">touch_app<\/span>\s*투표 참여하기/,
  `<span className="material-icons-round text-lg">{vote.active ? 'touch_app' : 'bar_chart'}</span>
                          {vote.active ? '투표 참여하기' : '결과 보기'}`
);

// Add closed badge and fix active indicator
c = c.replace(
  /<span className="w-1\.5 h-1\.5 bg-green-400 rounded-full animate-pulse"><\/span>/,
  `{vote.active ? <span className="w-1.5 h-1.5 bg-green-400 rounded-full animate-pulse"></span> : <span className="text-[9px] font-black bg-red-400/30 px-2 py-0.5 rounded-full">종료</span>}`
);

fs.writeFileSync('E:\\code-project\\jot\\components\\Community.tsx', c, 'utf8');
console.log('Done');
