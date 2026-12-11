// Headless tests for the v1.0 polish (Assignment 7): changes made because of the
// Assignment 6 playtest action items.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Grid } from '../js/grid.js';
import { reinforcementDefs } from '../js/reinforce.js';
import { freshMemory, recordRun } from '../js/memory.js';
import { findPath } from '../js/astar.js';
import { MAP, REINFORCE_RULES, REINFORCE_IDS } from '../js/config.js';

const grid = new Grid(MAP);
const fromStart = ([x, y]) => Math.hypot(x - grid.start.x, y - grid.start.y);

// ---------------------------------------------------------------- item 3: first added guard further from the start

test('reinforcements: every post is at least minFromStart from the start, even if the player is always caught near it', () => {
  const shortest = findPath(grid, grid.start, grid.exit).path.map((c) => [c.x, c.y]);
  const base = { time: 4, decoys: [], watchPoints: {} };
  const memories = [freshMemory(grid)];
  // Players caught and spotted 2 to 7 cells along the shortest way out, close to the start.
  for (let k = 2; k <= 7; k++) {
    const mem = freshMemory(grid);
    const at = shortest[k];
    for (let n = 1; n <= 3; n++) {
      recordRun(mem, grid, { ...base, n, params: mem.params, outcome: 'caught', route: shortest.slice(0, k + 1),
        detections: [{ x: at[0], y: at[1], t: 2 }] });
    }
    memories.push(mem);
  }
  for (const mem of memories) {
    const defs = reinforcementDefs(grid, mem, REINFORCE_IDS.length);
    assert.equal(defs.length, REINFORCE_IDS.length, 'the map still fits every reinforcement');
    for (const d of defs) {
      assert.ok(fromStart(d.route[0]) >= REINFORCE_RULES.minFromStart, `${d.id} posted at (${d.route[0]}), ${fromStart(d.route[0]).toFixed(1)} cells from the start`);
    }
  }
  assert.ok(REINFORCE_RULES.minFromStart >= 8, 'posts keep at least 8 cells from the start');
});
