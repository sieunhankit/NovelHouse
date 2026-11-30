#!/usr/bin/env node
/**
 * Full static production build pipeline:
 *   1. Content validation
 *   2. Astro static site generation
 *   3. Pagefind client-side search indexing
 *   4. Static build analysis & budget report
 */

import { spawnSync } from 'node:child_process';

const startMs = Date.now();
const isWin = process.platform === 'win32';
const npxCmd = isWin ? 'npx.cmd' : 'npx';

function runStep(label, commandLine, extraEnv = {}) {
  console.log(`\n==> [${label}]`);
  const result = spawnSync(commandLine, {
    stdio: 'inherit',
    shell: true,
    env: {
      ...process.env,
      ...extraEnv,
    },
  });
  if (result.status !== 0) {
    console.error(`\nBuild failed at step: ${label}`);
    process.exit(result.status ?? 1);
  }
}

runStep('1/4 Content Validation', 'node scripts/validate-content.mjs');
runStep('2/4 Astro Static Build', `${npxCmd} astro build`);
runStep(
  '3/4 Pagefind Search Indexing',
  `${npxCmd} pagefind --site dist --output-subdir pagefind`,
);
runStep('4/4 Static Build Report', 'node scripts/build-report.mjs', {
  BUILD_START_MS: String(startMs),
});
