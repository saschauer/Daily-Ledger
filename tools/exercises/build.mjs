// Builds public/data/exercises.json from free-exercise-db (Unlicense / public domain).
// Usage: node tools/exercises/build.mjs <path to free-exercise-db checkout>
// The commit is pinned in tools/exercises/pin.json; images are dropped (not cleared for reuse).
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { execSync } from 'node:child_process';

const repo = process.argv[2];
const pin = JSON.parse(readFileSync(new URL('./pin.json', import.meta.url)));
const head = execSync('git rev-parse HEAD', { cwd: repo }).toString().trim();
if (head !== pin.commit) throw new Error(`free-exercise-db is at ${head}, pinned ${pin.commit}. Review the diff, then update pin.json.`);

const raw = readFileSync(`${repo}/dist/exercises.json`);
const flags = JSON.parse(readFileSync(new URL('./flags.json', import.meta.url)));
const list = JSON.parse(raw).map((e) => ({
  id: e.id, name: e.name, category: e.category, equipment: e.equipment ?? 'other',
  level: e.level, force: e.force ?? null, mechanic: e.mechanic ?? null,
  primary: e.primaryMuscles, secondary: e.secondaryMuscles, steps: e.instructions,
  ...(flags[e.id] ? { flag: flags[e.id] } : {}),
}));
const out = {
  source: 'free-exercise-db by yuhonas (https://github.com/yuhonas/free-exercise-db), Unlicense',
  commit: pin.commit,
  sourceSha256: createHash('sha256').update(raw).digest('hex'),
  count: list.length,
  exercises: list,
};
writeFileSync(new URL('../../public/data/exercises.json', import.meta.url), JSON.stringify(out));
console.log(`wrote ${list.length} exercises from ${pin.commit}`);
