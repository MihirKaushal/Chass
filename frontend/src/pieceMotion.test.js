import assert from "node:assert/strict";
import test from "node:test";

import { MAX_ANIMATED_PIECES, boardPieceMoves, slideDuration } from "./pieceMotion.js";

const empty = (rows = 8, cols = 8) => Array.from({ length: rows }, () => Array(cols).fill(null));
const place = (board, row, col, pieceId) => {
  board[row][col] = { pieceId, type: "pawn", color: "white" };
  return board;
};

test("a moved piece is found by identity, including a capture", () => {
  const before = place(place(empty(), 6, 4, "e-pawn"), 4, 3, "d-pawn");
  const after = place(empty(), 4, 3, "e-pawn");
  assert.deepEqual(boardPieceMoves(before, after), [
    { pieceId: "e-pawn", from: { row: 6, col: 4 }, to: { row: 4, col: 3 } },
  ]);
});

test("castling slides both the king and the rook", () => {
  const before = place(place(empty(), 7, 4, "king"), 7, 7, "rook");
  const after = place(place(empty(), 7, 6, "king"), 7, 5, "rook");
  assert.deepEqual(boardPieceMoves(before, after).map((move) => move.pieceId).sort(), ["king", "rook"]);
});

test("unchanged positions, new games, and resized boards do not animate", () => {
  const board = place(empty(), 6, 4, "e-pawn");
  assert.deepEqual(boardPieceMoves(board, structuredClone(board)), []);
  assert.deepEqual(boardPieceMoves(board, board), []);
  assert.deepEqual(boardPieceMoves(board, place(empty(10, 8), 5, 4, "e-pawn")), []);
  assert.deepEqual(boardPieceMoves(null, board), []);

  const before = empty();
  const after = empty();
  for (let col = 0; col <= MAX_ANIMATED_PIECES; col += 1) {
    place(before, 6, col, `pawn-${col}`);
    place(after, 4, col, `pawn-${col}`);
  }
  assert.deepEqual(boardPieceMoves(before, after), []);
});

test("slides scale with distance within a short window", () => {
  assert.equal(slideDuration({ row: 0, col: 0 }, { row: 0, col: 1 }), 172);
  assert.ok(slideDuration({ row: 0, col: 0 }, { row: 7, col: 7 }) <= 280);
});
