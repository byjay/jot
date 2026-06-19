const fs = require('fs');
const readline = require('readline');

const logPath = 'C:\\Users\\FREE\\.gemini\\antigravity\\brain\\156fa71e-e1e4-4bef-9427-8147d8e36b3c\\.system_generated\\logs\\transcript.jsonl';

const rl = readline.createInterface({
  input: fs.createReadStream(logPath),
  output: process.stdout,
  terminal: false
});

rl.on('line', (line) => {
  try {
    const obj = JSON.parse(line);
    if (obj.step_index >= 514 && obj.step_index <= 520) {
      console.log(`--- STEP ${obj.step_index} (${obj.type}) ---`);
      if (obj.thinking) console.log('THINKING:', obj.thinking);
      if (obj.content) console.log('CONTENT:', obj.content.substring(0, 1000));
      if (obj.tool_calls) console.log('TOOL CALLS:', JSON.stringify(obj.tool_calls, null, 2));
    }
  } catch (e) {
    // ignore parse error
  }
});
