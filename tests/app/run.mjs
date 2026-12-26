// Stage 2: runs the job files one after the other (one browser at a time) and counts the checks.
// node tests/app/run.mjs            all        node tests/app/run.mjs 02 05       only those that start with 02 or 05
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url)), dir = root + 'tests/app/jobs/', only = process.argv.slice(2);
fs.mkdirSync(root + '.look/tester', { recursive: true });
let bad = 0;
for (const f of fs.readdirSync(dir).filter(f => !only.length || only.some(o => f.startsWith(o)))) {
  const r = spawnSync('node', ['tools/look.js', dir + f], { cwd: root, encoding: 'utf8', env: { ...process.env, LOOK_TMP: root + '.look' } });
  const out = r.stdout.trim(), fail = r.status !== 0 || /^(FAIL|ERROR|JS |NOT FOUND|TIMEOUT|error )/m.test(out) || !/no errors|messages:/.test(out);
  if (fail) bad++;
  console.log(`${fail ? 'BAD ' : 'good'} ${f}\n${out.replace(/^/gm, '     ')}${r.stderr ? '\n     ' + r.stderr.slice(0, 300) : ''}`);
}
console.log(bad ? `${bad} jobs need a look` : 'all good');
process.exit(bad ? 1 : 0);
