import test from 'node:test';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';

const run = promisify(execFile), script = fileURLToPath(new URL('./zone-check.ts', import.meta.url));
// Nepal, no summer time, half-hour summer time, midnight clock changes, both ends of the date line.
const zones = ['Asia/Kathmandu', 'UTC', 'Europe/Berlin', 'America/New_York', 'Australia/Lord_Howe', 'America/Santiago', 'Africa/Cairo', 'Pacific/Kiritimati', 'Pacific/Pago_Pago'];

test('days change at midnight on the wall, in every zone', { concurrency: true }, async (t: any) => {
  await Promise.all(zones.map(TZ => t.test(TZ, () => run(process.execPath, ['--no-warnings', script], { env: { ...process.env, TZ, NODE_TEST_CONTEXT: '' } }))));
});
