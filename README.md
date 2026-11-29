# Rubik's Cube solver — make.fun entry

Builds the shortest Rubik's Cube solution it can within a fixed search budget,
using Herbert Kociemba's two-phase algorithm.

## How it works

- **Engine** (`cube.mjs`, `twophase.mjs`): Kociemba's two-phase algorithm as
  cubejs 1.3.2 implements it (MIT, see `NOTICE`), plus `solveShort`, a
  total-length search added for this entry: one phase-1 depth-first search
  capped at phase-1 depth 12, trying phase 2 at every subgroup state it
  reaches and keeping the shortest solution found.
- **Axes** (`rotate.mjs`): the search runs on up to three axes of the cube
  (U/D, F/B, R/L as the phase-1 axis), because the two-phase search's quality
  depends on the axis. Each axis's solution is mapped back and verified
  against the original cube before it is used. It stops once a solution of 19
  moves or fewer is found.
- **Safety net**: if the improvement finds nothing for a cube, it falls back
  to the house-style first solution of at most 22 moves, so every cube is
  always answered.
- **Determinism**: every budget is a fixed count of search nodes, never the
  clock; the program reads no clock, no environment, and no file outside
  `/bot`, `/input`, `/output`. Two runs produce byte-identical output.
- **Budgets**: 550M search nodes for the whole set of 10 cubes (about 33s
  locally), at most 120M per cube. If a budget runs out, the best solution
  found so far stands.

## Results on the practice set

| | score |
|---|---|
| House baseline (two-phase 1.0.0, first solution ≤ 22) | 564,967 |
| This entry (grade-local, process driver, 2026-11-29) | **697,616** |

Solution lengths on the practice set: 16, 19, 16, 20, 19, 20, 20, 19, 20, 20
(all 10 answered, passed, two runs byte-identical; each run ~33s of the 60s wall).

## Layout

- `main.ts` — entry point: reads `/input/<id>/cube.txt`, writes
  `/output/<id>/solution.txt`.
- `cube.mjs` — the cubie model (cubejs, MIT).
- `twophase.mjs` — coordinates, pruning tables, `solve` (cubejs) and
  `solveShort` (this entry's total-length search).
- `rotate.mjs` — whole-cube rotations for the three phase-1 axes.
- `LICENSE`, `NOTICE` — MIT licence and upstream attribution.

## Run locally

```sh
MAKEFUN_INPUT_DIR=practice/input MAKEFUN_OUTPUT_DIR=out node main.ts
```

Node 22+ (erasable TypeScript only, Node built-in modules only).
