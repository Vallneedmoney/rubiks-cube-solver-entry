# Rubik's Cube Solver — 48-view two-phase search

[![make.fun · rubiks-cube-solver-01-run-20261129](https://make.fun/badge/rubiks-cube-solver-01-run-20261129.svg)](https://make.fun/bounty/rubiks-cube-solver-01-run-20261129?utm_source=github&utm_medium=readme&utm_campaign=rubiks-cube-solver-01-run-20261129)
[![rank](https://make.fun/badge/rubiks-cube-solver-01-run-20261129/Vallneedmoney/rubiks-cube-solver-entry/rank.svg)](https://make.fun/bounty/rubiks-cube-solver-01-run-20261129/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=rubiks-cube-solver-01-run-20261129)
[![reward](https://make.fun/badge/rubiks-cube-solver-01-run-20261129/Vallneedmoney/rubiks-cube-solver-entry/reward.svg)](https://make.fun/bounty/rubiks-cube-solver-01-run-20261129?utm_source=github&utm_medium=readme&utm_campaign=rubiks-cube-solver-01-run-20261129)

A Rubik's Cube solver built for the [make.fun](https://make.fun) bounty
**Build the best Rubik's Cube solver, 29 November 2026**
(`rubiks-cube-solver-01-run-20261129`). One program solves 10 scrambled
3x3 cubes in a single run, as short as it can in the half-turn metric.

## How it works

Herbert Kociemba's two-phase algorithm as cubejs 1.3.2 implements it
(`twophase.mjs` / `cube.mjs`, MIT — see `LICENSE` and `NOTICE`), with an
added joint twist+flip pruning table in `twophase.mjs`, run as a
multi-start search over the cube's symmetries (`sym.mjs`, authored):

1. **Guaranteed floor.** Take a first solution (`maxLength: 22`,
   `first: true`) for the cube as given. A bare node-budgeted search can
   spend its budget before completing phase 1+2 and return no solution
   at all, so the floor is taken first.
2. **48 views.** For each of the 24 whole-cube rotations, solve the
   symmetric cube — the conjugate `r⁻¹ · C · r` — and the symmetric cube
   of the *inverse* cube (same optimal length, different search luck),
   spending a fixed 750,000-node budget per view, and keep the shortest
   solution found. Every candidate is verified by replaying it on the
   original cube before it is kept.

Budgets are counted in search nodes, never wall-clock time, so two runs
write byte-identical outputs. Local practice-set score: **715,552**
(mean solution length 18.5; house baseline 564,967).

## Run

```sh
node main.ts   # reads /input/<id>/cube.txt, writes /output/<id>/solution.txt
```

Node 22, no dependencies, no network.
