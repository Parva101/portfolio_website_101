// A closed opening: White sees its own half and little else. White pieces are Parva's work; black pieces wait in the fog.

export type Kind = "k" | "q" | "r" | "b" | "n" | "p";
export type Side = "w" | "b";
export type Piece = { kind: Kind; side: Side; file: number; rank: number; projectId?: string };

const sq = (s: string) => ({ file: s.charCodeAt(0) - 97, rank: Number(s[1]) - 1 });

const white: [Kind, string, string][] = [
  ["k", "g1", "governance"],
  ["q", "d1", "mia"],
  ["r", "a1", "tds"],
  ["r", "f1", "solara"],
  ["b", "e2", "video-search"],
  ["b", "d2", "adaptivetoken"],
  ["n", "c3", "fog"],
  ["n", "f3", "skychain"],
  ["p", "a3", "intellihire"],
  ["p", "b4", "donna"],
  ["p", "c4", "video2dataset"],
  ["p", "d3", "swincxr"],
  ["p", "e4", "accesscheck"],
  ["p", "f2", "clarity"],
  ["p", "g3", "sheetcopilot"],
  ["p", "h3", "diarization"],
];

const black: [Kind, string][] = [
  ["k", "g8"], ["q", "d8"], ["r", "a8"], ["r", "f8"], ["b", "c8"], ["b", "e7"],
  ["n", "b8"], ["n", "f6"], ["p", "a7"], ["p", "b7"], ["p", "c6"], ["p", "d6"],
  ["p", "e5"], ["p", "f7"], ["p", "g6"], ["p", "h6"],
];

export const pieces: Piece[] = [
  ...white.map(([kind, s, projectId]) => ({ kind, side: "w" as Side, ...sq(s), projectId })),
  ...black.map(([kind, s]) => ({ kind, side: "b" as Side, ...sq(s) })),
];

export const squareName = (file: number, rank: number) =>
  String.fromCharCode(97 + file) + (rank + 1);

/**
 * Fog-of-War visibility: White sees the squares its pieces stand on and every
 * square they could legally move to, captures included. There is no check.
 */
export function whiteVision(all: Piece[]): boolean[] {
  const at = new Map<number, Piece>();
  for (const p of all) at.set(p.rank * 8 + p.file, p);
  const seen = new Array(64).fill(false);
  const on = (f: number, r: number) => f >= 0 && f < 8 && r >= 0 && r < 8;
  const mark = (f: number, r: number) => (seen[r * 8 + f] = true);

  const slide = (p: Piece, dirs: number[][], max = 8) => {
    for (const [df, dr] of dirs) {
      for (let i = 1; i <= max; i++) {
        const f = p.file + df * i;
        const r = p.rank + dr * i;
        if (!on(f, r)) break;
        const occ = at.get(r * 8 + f);
        if (occ?.side === "w") break;
        mark(f, r);
        if (occ) break;
      }
    }
  };

  const straight = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  const diagonal = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
  const jumps = [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]];

  for (const p of all) {
    if (p.side !== "w") continue;
    mark(p.file, p.rank);
    switch (p.kind) {
      case "r": slide(p, straight); break;
      case "b": slide(p, diagonal); break;
      case "q": slide(p, [...straight, ...diagonal]); break;
      case "k": slide(p, [...straight, ...diagonal], 1); break;
      case "n": slide(p, jumps, 1); break;
      case "p": {
        const r1 = p.rank + 1;
        if (on(p.file, r1) && !at.has(r1 * 8 + p.file)) {
          mark(p.file, r1);
          const r2 = p.rank + 2;
          if (p.rank === 1 && !at.has(r2 * 8 + p.file)) mark(p.file, r2);
        }
        for (const df of [-1, 1]) {
          const f = p.file + df;
          if (on(f, r1) && at.get(r1 * 8 + f)?.side === "b") mark(f, r1);
        }
        break;
      }
    }
  }
  return seen;
}

export const pieceName: Record<Kind, string> = {
  k: "King", q: "Queen", r: "Rook", b: "Bishop", n: "Knight", p: "Pawn",
};
