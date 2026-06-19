const fs = require('fs');
let comm = fs.readFileSync('E:/code-project/jot/components/Community.tsx', 'utf8');

// 1. Add anonymous state
comm = comm.replace(
  "const [newVoteLocation, setNewVoteLocation] = useState('');",
  "const [newVoteLocation, setNewVoteLocation] = useState('');\n  const [newVoteAnonymous, setNewVoteAnonymous] = useState(false);"
);
console.log('1. anonymous state added');

// 2. Add anonymous field to POST body
comm = comm.replace(
  `isMeetingVote: newVoteIsMeeting,
                            meetingLocation: newVoteLocation`,
  `isMeetingVote: newVoteIsMeeting,
                            meetingLocation: newVoteLocation,
                            anonymous: newVoteAnonymous`
);
console.log('2. anonymous in POST body');

// 3. Reset anonymous on submit
comm = comm.replace(
  "setNewVoteIsMeeting(false);\n                          setNewVoteLocation('');",
  "setNewVoteIsMeeting(false);\n                          setNewVoteLocation('');\n                          setNewVoteAnonymous(false);"
);
console.log('3. anonymous reset on submit');

fs.writeFileSync('E:/code-project/jot/components/Community.tsx', comm, 'utf8');
console.log('Community.tsx vote creation updated');
