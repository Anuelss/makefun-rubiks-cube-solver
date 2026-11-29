// Rubik's Cube solver entry for rubiks-cube-solver-01-run-20261129.
//
// Strategy: Herbert Kociemba's two-phase algorithm (cubejs 1.3.2, MIT — see NOTICE),
// driven two ways and combined, all under fixed NODE budgets so two runs agree
// byte for byte (the wall clock is never read):
//   1. Improvement: a total-length search (solveShort in twophase.mjs) that runs one
//      phase-1 depth-first search capped at phase-1 depth 12 and tries phase 2 at
//      every subgroup state it reaches, keeping the shortest solution found. It runs
//      on up to three axes of the cube (U/D, F/B, R/L as the phase-1 axis, via
//      rotate.mjs), stopping once a solution of 19 moves or fewer is found.
//   2. Safety net, only if the improvement finds nothing: the house-style first
//      solution of at most 22 moves, which always answers every cube.
// A global node budget of 550M (about 33s of search locally) bounds the whole set;
// per cube at most 120M. If a budget runs out, the best solution found so far stands.
// Every rotated-axis solution is verified against the cube before it is written.
//
// Usage (as the grader runs it): node /bot/main.ts, reading /input/<id>/cube.txt
// and writing /output/<id>/solution.txt. Locally:
//   MAKEFUN_INPUT_DIR=practice/input MAKEFUN_OUTPUT_DIR=out node main.ts
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Cube, moveName } from './cube.mjs';
import { initTables, solve, solveShort } from './twophase.mjs';
import { ROTATIONS, solveRotated } from './rotate.mjs';

const I = process.env.MAKEFUN_INPUT_DIR ?? '/input';
const O = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Deterministic budgets, in search nodes (never the clock).
const GLOBAL_NODES = 550_000_000;
const PER_CUBE_NODES = 120_000_000;
const STOP_AT = 19;
const D1CAP = 12;
const MAX_TOTAL = 20;

initTables();
let remaining = GLOBAL_NODES;
for (const id of readdirSync(I).sort()) {
  const cube = Cube.fromFacelets(readFileSync(join(I, id, 'cube.txt'), 'utf8').trim());
  if (cube === null) throw new Error(`${id}/cube.txt names no cube`);
  let best = null;
  if (cube.isSolved()) {
    best = [];
  } else {
    // Improve: total-length search on up to three axes, best first.
    let budget = Math.min(PER_CUBE_NODES, remaining);
    for (const rho of [ROTATIONS.id, ROTATIONS.rx, ROTATIONS.rz]) {
      if (best && best.length <= STOP_AT) break;
      if (budget <= 0) break;
      let r;
      try {
        r = solveRotated(cube, rho, (rc) => solveShort(rc, { maxTotal: MAX_TOTAL, d1cap: D1CAP, nodes: budget }));
      } catch (e) {
        console.error(`${id}: axis search failed: ${e.message}`);
        break;
      }
      budget -= r.nodes;
      remaining -= r.nodes;
      if (r.moves && (!best || r.moves.length < best.length)) best = r.moves;
    }
    // Safety net, only if the improvement found nothing: the house-style first
    // solution of at most 22 moves, which always answers the cube.
    if (!best) {
      const fb = solve(cube, { maxLength: 22, first: true });
      remaining -= fb.nodes;
      if (fb.moves) best = fb.moves;
    }
  }
  mkdirSync(join(O, id), { recursive: true });
  writeFileSync(join(O, id, 'solution.txt'), (best ?? []).map(moveName).join(' ') + '\n');
}
