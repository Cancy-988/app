// Runs the suite on both sides of UTC, where "one day off" date bugs show up.
// A script, because `TZ=... command` does not work in the Windows shell.
import { execSync } from 'node:child_process';

for (const TZ of ['Asia/Kolkata', 'America/Los_Angeles']) {
  process.stdout.write(`\nRunning tests with TZ=${TZ}\n`);
  execSync('npx vitest run', { stdio: 'inherit', env: { ...process.env, TZ } });
}
