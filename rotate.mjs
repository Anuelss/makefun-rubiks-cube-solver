// Whole-cube rotations: solve the cube as seen from a different axis, then map the
// solution moves back. Verified against Cube.isSolved() on the practice cubes.
//
// A bare rotation moves the centres, which fromFacelets rejects, so the rotated
// facelet string is also relabelled by the same rotation: S''[p] = rho(S[rho^-1(p)]),
// where rho acts on face letters too. S'' is a valid cube state, solved iff S is.
// A solution M'' for S'' maps back to a solution for S by a fixed face map; the
// candidate maps are tried in order and the one that solves S (checked with
// isSolved) wins, so a wrong derivation cannot ship a wrong answer.
import { Cube } from './cube.mjs';

const FACES = 'URFDLB';
// 3D coords of each facelet position, from cube.mjs's net (rows top-to-bottom,
// cols left-to-right as the face is seen from outside, U up).
function faceletPos(face, r, c) {
  switch (face) {
    case 'U': return [c - 1, 1, r - 1];
    case 'D': return [c - 1, -1, 1 - r];
    case 'F': return [c - 1, 1 - r, 1];
    case 'B': return [1 - c, 1 - r, -1];
    case 'R': return [1, 1 - r, 1 - c];
    case 'L': return [-1, 1 - r, c - 1];
    default: throw new Error(face);
  }
}
const NORMALS = { U: [0, 1, 0], R: [1, 0, 0], F: [0, 0, 1], D: [0, -1, 0], L: [-1, 0, 0], B: [0, 0, -1] };
const key = ([x, y, z]) => `${x},${y},${z}`;
// A facelet is identified by its 3D position AND its normal: the corner point
// (1,1,1) holds three facelets (U9, R1, F3). A rotation moves both.
const POSNORM_TO_INDEX = new Map();
for (let f = 0; f < 6; f++) {
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 3; c++) {
      POSNORM_TO_INDEX.set(key(faceletPos(FACES[f], r, c)) + '|' + key(NORMALS[FACES[f]]), f * 9 + r * 3 + c);
    }
  }
}
function posNormIndex(q, n) {
  const i = POSNORM_TO_INDEX.get(key(q) + '|' + key(n));
  if (i === undefined) throw new Error('bad rotated facelet ' + key(q) + '|' + key(n));
  return i;
}

// Rotations as (x,y,z) maps. id: identity. rx: F->U (about x, -90deg). rz: R->U (about z, +90deg).
export const ROTATIONS = {
  id: ([x, y, z]) => [x, y, z],
  rx: ([x, y, z]) => [x, z, -y],
  rz: ([x, y, z]) => [-y, x, z],
};

// The face letter rho sends `letter` to (rho applied to its normal).
function rhoLetter(rho, letter) {
  const n = rho(NORMALS[letter]);
  return Object.keys(NORMALS).find((k) => key(NORMALS[k]) === key(n));
}
// Compose two face-letter maps: apply a, then b.
function composeFaceMaps(a, b) {
  const out = {};
  for (const f of FACES) out[f] = b[a[f]];
  return out;
}
// Face-letter map of rho, and its inverse and square.
export function faceMaps(rho) {
  const m = {};
  for (const f of FACES) m[f] = rhoLetter(rho, f);
  const inv = {};
  for (const f of FACES) inv[m[f]] = f;
  return { map: m, inv, sq: composeFaceMaps(m, m), sqInv: composeFaceMaps(inv, inv) };
}

// Rotate + relabel a facelet string by rho.
export function rotateFacelets(facelets, rho) {
  const old = facelets.split('');
  const neu = new Array(54);
  for (let f = 0; f < 6; f++) {
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 3; c++) {
        const p = faceletPos(FACES[f], r, c);
        const q = rho(p);
        neu[posNormIndex(q, rho(NORMALS[FACES[f]]))] = rhoLetter(rho, old[f * 9 + r * 3 + c]);
      }
    }
  }
  return neu.join('');
}

function mapMoves(moves, faceMap) {
  return moves.map((m) => FACES.indexOf(faceMap[FACES[(m / 3) | 0]]) * 3 + (m % 3));
}

// Solve `cube` via a rotated view: rotate+relabel, solve with fn, map moves back.
// Tries the candidate face maps (identity, rho^-1, rho^-2, rho) and returns the first
// whose mapped moves solve the original cube (verified with isSolved).
export function solveRotated(cube, rho, fn) {
  const facelets = cube.toFacelets();
  const rot = rotateFacelets(facelets, rho);
  const rcube = Cube.fromFacelets(rot);
  if (!rcube) throw new Error('rotation produced an invalid cube');
  const res = fn(rcube);
  if (!res.moves) return res;
  const { map, inv, sq, sqInv } = faceMaps(rho);
  const candidates = [
    ['id', (x) => x],
    ['rho^-2', (ms) => mapMoves(ms, sqInv)],
    ['rho^-1', (ms) => mapMoves(ms, inv)],
    ['rho', (ms) => mapMoves(ms, map)],
    ['rho^2', (ms) => mapMoves(ms, sq)],
  ];
  for (const [name, f] of candidates) {
    const moves = f(res.moves);
    const check = cube.clone();
    check.apply(moves);
    if (check.isSolved()) return { ...res, moves, via: name };
  }
  // No candidate map verified: report no solution from this axis rather than
  // failing the whole run (the caller falls back to the safety-net solution).
  console.error(`rotate: no candidate move map verified for axis, returning no solution`);
  return { ...res, moves: null };
}
