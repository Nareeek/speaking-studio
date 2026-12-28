import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

async function load(filename) {
  const bytes = await readFile(new URL(filename, import.meta.url));
  const { module, instance } = await WebAssembly.instantiate(bytes);
  assert.deepEqual(WebAssembly.Module.imports(module), []);
  return instance.exports;
}

const progression = await load("./progression.wasm");
const rival = await load("./rival.wasm");
for (const [xp, level, floor, next] of [
  [-5, 1, 0, 100], [0, 1, 0, 100], [99, 1, 0, 100],
  [100, 2, 100, 225], [224, 2, 100, 225], [225, 3, 225, 375],
  [375, 4, 375, 550],
]) {
  assert.equal(progression.level_for_xp(xp), level);
  assert.equal(progression.level_floor_xp(xp), floor);
  assert.equal(progression.next_level_xp(xp), next);
}
for (const xp of [999, 10000, 100000, 2000000000]) {
  const floor = progression.level_floor_xp(xp);
  const next = progression.next_level_xp(xp);
  assert(floor <= xp && xp < next);
  assert.equal(progression.level_for_xp(next), progression.level_for_xp(xp) + 1);
}
assert.equal(progression.review_days(0, 0), 0);
assert.equal(progression.review_days(4, 0), 0);
assert.equal(progression.review_days(0, 2), 1);
assert.equal(progression.review_days(1, 2), 3);
assert.equal(progression.review_days(-20, 2), 1);
assert.equal(progression.review_days(20, 3), 120);
assert.equal(progression.review_days(2, 1), 3);
assert.equal(progression.review_days(2, 3), 10);
assert.equal(rival.rival_move(0, 0, 0), 0);
assert.equal(rival.rival_move(1, 0, 0), 1);
assert.equal(rival.rival_move(0, 2, 0), 2);
assert.equal(rival.rival_move(1, 2, 1), 3);
assert.equal(rival.rival_tier(1, 0, 3), 1);
assert.equal(rival.rival_tier(5, 0, 0), 3);
assert.equal(rival.rival_tier(5, 3, 0), 4);
assert.equal(rival.rival_tier(5, 0, 2), 2);
assert.equal(rival.rival_tier(30, 9, 0), 5);
console.log("Native WebAssembly progression, review scheduling and rival decisions passed.");
