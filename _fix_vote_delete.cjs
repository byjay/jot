const fs = require('fs');
let c = fs.readFileSync('E:\\code-project\\jot\\components\\Community.tsx', 'utf8');
c = c.replace(/\r\n/g, '\n');

// Add delete button on the vote card (top-right corner) for admin
const oldCard = `<div className="absolute top-0 right-0 p-4 opacity-20 scale-150 group-hover:rotate-12 transition-transform">
                        <span className="material-icons-round text-6xl">how_to_vote</span>
                      </div>`;

const newCard = `<div className="absolute top-0 right-0 p-4 opacity-20 scale-150 group-hover:rotate-12 transition-transform">
                        <span className="material-icons-round text-6xl">how_to_vote</span>
                      </div>
                      {isAdmin && (
                        <button
                          onClick={async (e) => {
                            e.stopPropagation();
                            if (!confirm(vote.title + ' 투표를 삭제하시겠습니까?')) return;
                            const pw = await getVerifiedAdminPassword({ forcePrompt: true, promptMessage: '삭제하려면 관리자 비밀번호를 입력하세요.' });
                            if (!pw) return;
                            try {
                              await fetch('/api/votes?id=' + vote.id + '&admin=true', {
                                method: 'DELETE', headers: { Authorization: pw }
                              });
                              fetchVotes();
                            } catch { alert('삭제 실패'); }
                          }}
                          className="absolute top-3 right-3 z-20 w-8 h-8 flex items-center justify-center rounded-full bg-white/20 hover:bg-red-500/80 text-white/60 hover:text-white transition-all"
                        >
                          <span className="material-icons-round text-base">delete</span>
                        </button>
                      )}`;

if (c.includes(oldCard)) {
  c = c.replace(oldCard, newCard);
  console.log('Delete button added to vote card');
} else {
  console.log('ERROR: vote card pattern not found');
}

fs.writeFileSync('E:\\code-project\\jot\\components\\Community.tsx', c, 'utf8');
console.log('Done');
