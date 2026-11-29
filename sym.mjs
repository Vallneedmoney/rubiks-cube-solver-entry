// The 24 whole-cube rotations as cube symmetries, for multi-start search.
//
// A symmetry relabels the cube: the symmetric cube of C under a rotation R
// is the CONJUGATE r^-1 * C * r (r the rotation as a cubie permutation),
// which equals the cube produced by relabelling every move of C's scramble
// by R's face map. That identity was verified against move relabelling for
// all 24 rotations (see the build notes): a plain product C * r is NOT the
// symmetric cube, and mapping a solution back needs the INVERSE face map.
//
// A solution M' of the symmetric cube maps back to a solution of C by
// sending each move through the inverse face map (rotations preserve the
// clockwise sense, so the power is unchanged). Solving the INVERSE cube
// C^-1 as well doubles the views: its solution maps back by reversing the
// move list and inverting each move.
//
// Everything here is pure arithmetic on the kit's cubie model (cube.mjs,
// MIT): no clock, no I/O, no randomness — the search stays deterministic.
import { Cube } from './cube.mjs';

const FACES = 'URFDLB';
const f = (face, n) => 9 * FACES.indexOf(face) + n - 1;
const CORNER_FACELET = [
  [f('U', 9), f('R', 1), f('F', 3)], [f('U', 7), f('F', 1), f('L', 3)],
  [f('U', 1), f('L', 1), f('B', 3)], [f('U', 3), f('B', 1), f('R', 3)],
  [f('D', 3), f('F', 9), f('R', 7)], [f('D', 1), f('L', 9), f('F', 7)],
  [f('D', 7), f('B', 9), f('L', 7)], [f('D', 9), f('R', 9), f('B', 7)],
];
const EDGE_FACELET = [
  [f('U', 6), f('R', 2)], [f('U', 8), f('F', 2)], [f('U', 4), f('L', 2)], [f('U', 2), f('B', 2)],
  [f('D', 6), f('R', 8)], [f('D', 2), f('F', 8)], [f('D', 4), f('L', 8)], [f('D', 8), f('B', 8)],
  [f('F', 6), f('R', 4)], [f('F', 4), f('L', 6)], [f('B', 6), f('L', 4)], [f('B', 4), f('R', 6)],
];
const CORNER_POS = [[1, 1, 1], [-1, 1, 1], [-1, 1, -1], [1, 1, -1], [1, -1, 1], [-1, -1, 1], [-1, -1, -1], [1, -1, -1]];
const EDGE_POS = [[1, 1, 0], [0, 1, 1], [-1, 1, 0], [0, 1, -1], [1, -1, 0], [0, -1, 1], [-1, -1, 0], [0, -1, -1], [1, 0, 1], [-1, 0, 1], [-1, 0, -1], [1, 0, -1]];
const FACE_N = { U: [0, 1, 0], R: [1, 0, 0], F: [0, 0, 1], D: [0, -1, 0], L: [-1, 0, 0], B: [0, 0, -1] };

// Each facelet's cubie position and outward normal, from the kit's tables.
const GEO = new Array(54);
for (let i = 0; i < 8; i++) for (let n = 0; n < 3; n++) GEO[CORNER_FACELET[i][n]] = { pos: CORNER_POS[i], normal: FACE_N[FACES[(CORNER_FACELET[i][n] / 9) | 0]] };
for (let i = 0; i < 12; i++) for (let n = 0; n < 2; n++) GEO[EDGE_FACELET[i][n]] = { pos: EDGE_POS[i], normal: FACE_N[FACES[(EDGE_FACELET[i][n] / 9) | 0]] };
for (let fi = 0; fi < 6; fi++) GEO[9 * fi + 4] = { pos: FACE_N[FACES[fi]], normal: FACE_N[FACES[fi]] };
const key = (p, n) => p.join(',') + '|' + n.join(',');
const GEOKEY = new Map(GEO.map((g, i) => [key(g.pos, g.normal), i]));
const FACELET_CORNER = new Array(54).fill(-1);
const FACELET_EDGE = new Array(54).fill(-1);
for (let i = 0; i < 8; i++) for (let n = 0; n < 3; n++) FACELET_CORNER[CORNER_FACELET[i][n]] = i;
for (let i = 0; i < 12; i++) for (let n = 0; n < 2; n++) FACELET_EDGE[EDGE_FACELET[i][n]] = i;

const applyMat = (M, v) => [0, 1, 2].map((r) => M[r][0] * v[0] + M[r][1] * v[1] + M[r][2] * v[2]);
const det3 = (M) => M[0][0] * (M[1][1] * M[2][2] - M[1][2] * M[2][1]) - M[0][1] * (M[1][0] * M[2][2] - M[1][2] * M[2][0]) + M[0][2] * (M[1][0] * M[2][1] - M[1][1] * M[2][0]);
const transpose = (M) => [[M[0][0], M[1][0], M[2][0]], [M[0][1], M[1][1], M[2][1]], [M[0][2], M[1][2], M[2][2]]];

/** All 24 rotation matrices: signed permutation matrices with det +1. */
export function rotationMatrices() {
  const out = [];
  const perms = [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]];
  for (const p of perms) for (let s = 0; s < 8; s++) {
    const M = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
    for (let r = 0; r < 3; r++) M[r][p[r]] = (s >> r) & 1 ? -1 : 1;
    if (det3(M) === 1) out.push(M);
  }
  return out;
}

// The rotation as a cubie permutation (cp/co/ep/eo), built from the
// facelet permutation: for each NEW position `to`, the OLD position `from`
// whose stickers land there, and the orientation change (the facelet order
// around a corner is cyclic, so the twist is an additive shift).
function rotationCubie(M) {
  const perm = new Array(54);
  for (let i = 0; i < 54; i++) perm[i] = GEOKEY.get(key(applyMat(M, GEO[i].pos), applyMat(M, GEO[i].normal)));
  const inv = new Array(54);
  for (let i = 0; i < 54; i++) inv[perm[i]] = i;
  const cp = new Array(8);
  const co = new Array(8);
  for (let to = 0; to < 8; to++) {
    const from = FACELET_CORNER[inv[CORNER_FACELET[to][0]]];
    cp[to] = from;
    co[to] = CORNER_FACELET[to].indexOf(perm[CORNER_FACELET[from][0]]);
  }
  const ep = new Array(12);
  const eo = new Array(12);
  for (let to = 0; to < 12; to++) {
    const from = FACELET_EDGE[inv[EDGE_FACELET[to][0]]];
    ep[to] = from;
    eo[to] = perm[EDGE_FACELET[from][0]] === EDGE_FACELET[to][0] ? 0 : 1;
  }
  return new Cube({ cp, co, ep, eo });
}

const prod = (A, B) => A.clone().cornerMultiply(B).edgeMultiply(B);

/**
 * The 24 symmetries. Each entry: { rot, rotInv, backMap }.
 * - symmetricCube(cube, s) = r^-1 * cube * r, the cube under the symmetry.
 * - backMap maps a move of the symmetric cube back to a move of the
 *   original cube (inverse face map, same power).
 */
export function symmetries() {
  return rotationMatrices().map((M) => {
    const faceMap = {};
    for (const face of FACES) {
      const nn = applyMat(M, FACE_N[face]);
      faceMap[face] = [...FACES].find((g) => FACE_N[g].join() === nn.join());
    }
    const invFaceMap = {};
    for (const face of FACES) invFaceMap[faceMap[face]] = face;
    const backMap = new Array(18);
    for (let m = 0; m < 18; m++) backMap[m] = FACES.indexOf(invFaceMap[FACES[(m / 3) | 0]]) * 3 + (m % 3);
    return { rot: rotationCubie(M), rotInv: rotationCubie(transpose(M)), backMap };
  });
}

/** The symmetric cube of `cube` under `sym` (conjugation r^-1 * cube * r). */
export function symmetricCube(cube, sym) {
  return prod(prod(sym.rotInv, cube), sym.rot);
}

/** The inverse cube (undoes `cube`): swap the cubie permutations. */
export function invertCube(c) {
  const cp = new Array(8), co = new Array(8), ep = new Array(12), eo = new Array(12);
  for (let i = 0; i < 8; i++) { cp[c.cp[i]] = i; co[c.cp[i]] = (3 - c.co[i]) % 3; }
  for (let i = 0; i < 12; i++) { ep[c.ep[i]] = i; eo[c.ep[i]] = c.eo[i]; }
  return new Cube({ cp, co, ep, eo });
}

/** The inverse of one move number (U <-> U', U2 stays U2). */
export const invMove = (m) => (m % 3 === 0) ? m + 2 : (m % 3 === 2) ? m - 2 : m;

/** Invert a whole move list: reverse order, invert each move. */
export const invertMoves = (moves) => moves.map(invMove).reverse();
