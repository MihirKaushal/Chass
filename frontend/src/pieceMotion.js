// Moves between two board snapshots are found by piece identity, so the same
// rule covers your own moves, opponent and bot replies, castling, takebacks, and
// a rejected optimistic move returning to its square.

// A turn moves at most a few pieces (castling moves two). More than this means a
// new game, a restart, or a resumed position, which should simply appear.
export const MAX_ANIMATED_PIECES = 4;

function piecePositions(board) {
  const positions = new Map();
  board?.forEach((row, rowIndex) => row?.forEach((piece, colIndex) => {
    if (piece?.pieceId) positions.set(piece.pieceId, { row: rowIndex, col: colIndex });
  }));
  return positions;
}

export function boardPieceMoves(previousBoard, nextBoard) {
  if (!previousBoard || !nextBoard || previousBoard === nextBoard) return [];
  if (
    previousBoard.length !== nextBoard.length
    || previousBoard[0]?.length !== nextBoard[0]?.length
  ) return [];
  const before = piecePositions(previousBoard);
  const moves = [];
  for (const [pieceId, to] of piecePositions(nextBoard)) {
    const from = before.get(pieceId);
    if (from && (from.row !== to.row || from.col !== to.col)) moves.push({ pieceId, from, to });
  }
  return moves.length <= MAX_ANIMATED_PIECES ? moves : [];
}

// Longer moves take slightly longer so every slide reads at a similar speed.
export function slideDuration(from, to) {
  const distance = Math.hypot(to.row - from.row, to.col - from.col);
  return Math.round(Math.min(280, 150 + distance * 22));
}
