#!/usr/bin/env node
// npm test: builds the app, then runs every test in this folder one after another.
// On Linux without a screen it uses xvfb-run (sudo apt install xvfb).
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const tests = ['guard.test.js', 'smoke.js', 'update-test.js', 'maths.test.js', 'icons.test.js', 'security.test.js'];
const needX = process.platform === 'linux' && !process.env.DISPLAY;
const run = (cmd, args) => spawnSync(cmd, args, { stdio: 'inherit', cwd: path.join(here, '..') }).status;

if (run(process.execPath, ['make-app.mjs']) !== 0) process.exit(1);
let failed = 0;
for (const t of tests) {
  console.log(`\n=== ${t}`);
  const code = needX
    ? run('xvfb-run', ['-a', process.execPath, path.join(here, t)])
    : run(process.execPath, [path.join(here, t)]);
  if (code !== 0) failed++;
}
console.log(failed ? `\n${failed} test file(s) failed` : '\nall tests passed');
process.exit(failed ? 1 : 0);
