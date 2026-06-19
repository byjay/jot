const fs = require('fs');
let comm = fs.readFileSync('E:/code-project/jot/components/Community.tsx', 'utf8');

// Add anonymous toggle before the submit button area
const insertBefore = `                <div className="p-4 bg-gray-50 border-t border-gray-100">`;
const anonymousToggle = `                <div className="px-4 py-3 flex items-center justify-between border-t border-gray-100">
                  <div className="flex items-center gap-2">
                    <span className="material-icons-round text-gray-400 text-lg">visibility_off</span>
                    <span className="text-xs font-bold text-gray-600">\uBB34\uAE30\uBA85 \uD22C\uD45C</span>
                    <span className="text-[10px] text-gray-400">(1\uC8FC\uC77C \uD6C4 \uC790\uB3D9\uC885\uB8CC)</span>
                  </div>
                  <button
                    onClick={() => setNewVoteAnonymous(!newVoteAnonymous)}
                    className={\`w-11 h-6 rounded-full transition-all \${newVoteAnonymous ? 'bg-purple-500' : 'bg-gray-300'}\`}
                  >
                    <div className={\`w-5 h-5 bg-white rounded-full shadow transform transition-transform \${newVoteAnonymous ? 'translate-x-5' : 'translate-x-0.5'}\`} />
                  </button>
                </div>
` + insertBefore;

comm = comm.replace(insertBefore, anonymousToggle);
fs.writeFileSync('E:/code-project/jot/components/Community.tsx', comm, 'utf8');
console.log('Anonymous toggle added to vote creation UI');
