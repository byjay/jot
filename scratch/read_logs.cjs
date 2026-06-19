const fs = require('fs');
const readline = require('readline');
const path = require('path');

const logPath = 'C:\\Users\\FREE\\.gemini\\antigravity\\brain\\156fa71e-e1e4-4bef-9427-8147d8e36b3c\\.system_generated\\logs\\transcript.jsonl';

if (!fs.existsSync(logPath)) {
  console.log('Log file not found at: ' + logPath);
  process.exit(1);
}

const rl = readline.createInterface({
  input: fs.createReadStream(logPath),
  output: process.stdout,
  terminal: false
});

rl.on('line', (line) => {
  if (line.includes('06.') || line.includes('6월') || line.includes('06-') || line.includes('06/')) {
    // 너무 긴 라인은 생략하고 매칭되는 키워드 주변만 출력
    const index = line.indexOf('06.');
    const start = Math.max(0, index - 100);
    const end = Math.min(line.length, index + 200);
    console.log('MATCH:', line.substring(start, end));
  }
});
