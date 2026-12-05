// 보안 모듈 테스트 러너: esbuild로 TS를 묶어 Node에서 실행한다.
// 사용: node scripts/run-tests.mjs
import { build } from 'esbuild';
import { mkdir, rm } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import path from 'node:path';

const root = process.cwd();
const outDir = path.join(root, '.tmp', 'tests');
const tests = ['tests/session.test.ts', 'tests/kakao-callback.test.ts'];

await rm(outDir, { recursive: true, force: true });
await mkdir(outDir, { recursive: true });

let failed = 0;
for (const entry of tests) {
  const outfile = path.join(outDir, `${path.basename(entry, '.ts')}.mjs`);
  await build({
    entryPoints: [path.join(root, entry)],
    bundle: true,
    platform: 'node',
    format: 'esm',
    outfile,
    logLevel: 'error',
  });
  try {
    await import(pathToFileURL(outfile).href);
  } catch (error) {
    failed += 1;
    console.error(`✗ ${entry}`);
    console.error(error?.message || error);
  }
}

if (failed) {
  console.error(`\n${failed}개 테스트 파일 실패`);
  process.exit(1);
}
console.log('\n모든 보안 테스트 통과');
