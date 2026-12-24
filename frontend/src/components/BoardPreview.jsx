import PieceGlyph from "./PieceGlyph";

// A decorative thumbnail of a starting layout; the surrounding control carries the accessible name.
export default function BoardPreview({ rows, cols, placements = [], pieces = [], className = "" }) {
  const symbols = new Map(pieces.map((piece) => [piece.type, piece.symbols || {}]));
  const occupied = new Map(placements.map((placement) => [`${placement.row},${placement.col}`, placement]));
  const squares = [];
  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      const placement = occupied.get(`${row},${col}`);
      squares.push(
        <span key={`${row},${col}`} className={(row + col) % 2 === 0 ? "light" : "dark"}>
          {placement ? (
            <PieceGlyph
              type={placement.type}
              color={placement.color}
              symbol={symbols.get(placement.type)?.[placement.color]}
            />
          ) : null}
        </span>
      );
    }
  }
  return (
    <span
      className={`board-preview ${className}`.trim()}
      style={{ "--preview-rows": rows, "--preview-cols": cols }}
      aria-hidden="true"
    >
      {squares}
    </span>
  );
}
