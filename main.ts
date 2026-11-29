// Rubik's Cube solver for make.fun bounty rubiks-cube-solver-01-run-20261129.
//
// Herbert Kociemba's two-phase algorithm as cubejs 1.3.2 implements it
// (twophase.mjs / cube.mjs, MIT — see LICENSE and NOTICE), run as a
// multi-start search over the cube's symmetries:
//
//   1. Take a FIRST solution (maxLength 22, first: true) — a guaranteed
//      floor: a bare node-budgeted search can spend its budget before
//      completing phase 1+2 and return no solution at all.
//   2. For each of the 24 whole-cube rotations, solve the symmetric cube
//      (and the symmetric cube of the INVERSE cube — the inverse has the
//      same optimal length but the search finds different lengths for it),
//      spending a fixed NODE budget per view, and keep the shortest
//      solution found. Every candidate is verified by replaying it on the
//      original cube before it is kept.
//
// Deterministic: node-counted budgets only — no clock, env, network or
// file reads outside /input and /output — so two runs write identical
// bytes. Local speed is ~20M nodes/s; the grading sandbox (1 CPU) is
// slower, so the per-view budget is sized so the whole set of 10 cubes
// finishes well inside the 60 s wall there (measured ~17 s locally).
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Cube, moveName } from './cube.mjs';
import { initTables, solve } from './twophase.mjs';
import { invertCube, invertMoves, symmetricCube, symmetries } from './sym.mjs';

const I = process.env.MAKEFUN_INPUT_DIR ?? '/input';
const O = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Node budget per symmetric view (48 views per cube: 24 rotations x
// cube/inverse). 750k x 48 = 36M nodes/cube, ~17 s locally for the set.
const NODES_PER_VIEW = 750_000;

const SYMS = symmetries();
initTables();
for (const id of readdirSync(I).sort()) {
  const cube = Cube.fromFacelets(readFileSync(join(I, id, 'cube.txt'), 'utf8').trim());
  if (cube === null) throw new Error(`${id}/cube.txt names no cube`);
  const cinv = invertCube(cube);
  let best = solve(cube, { maxLength: 22, first: true }).moves;
  let bestLen = best.length;
  for (const target of [cube, cinv]) {
    const isInv = target === cinv;
    for (const s of SYMS) {
      const rc = symmetricCube(target, s);
      const r = solve(rc, { maxLength: 22, nodes: NODES_PER_VIEW, first: false });
      if (r.moves !== null && r.moves.length < bestLen) {
        let mapped = r.moves.map((m) => s.backMap[m]);
        if (isInv) mapped = invertMoves(mapped);
        // Verify by replay before keeping: a bad mapping must never ship.
        if (!cube.clone().apply(mapped).isSolved()) throw new Error(`${id}: mapped solution does not solve the cube`);
        best = mapped;
        bestLen = mapped.length;
      }
    }
  }
  mkdirSync(join(O, id), { recursive: true });
  writeFileSync(join(O, id, 'solution.txt'), (best ?? []).map(moveName).join(' ') + '\n');
}
