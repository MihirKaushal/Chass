import { useId } from "react";

// Custom pieces are drawn to sit beside the classic Unicode glyphs as one set:
// each stands on the same pedestal, White is a pale body with a dark outline,
// and Black is solid with its inner details cut out, exactly like ♖ and ♜.
// Shapes use a 64-unit grid; "body" paths are filled silhouettes drawn back to
// front, and "details" are inner lines or dots (`dot: true`) drawn on top.
const BASE = "M13.5 56.5h37a2 2 0 0 0 2-2v-1a4 4 0 0 0-4-4h-33a4 4 0 0 0-4 4v1a2 2 0 0 0 2 2Z";

function collar(y, half = 9.5) {
  return `M${32 - half} ${y}h${half * 2}a2 2 0 0 1 0 4h-${half * 2}a2 2 0 0 1 0-4Z`;
}

function circle(cx, cy, r) {
  return `M${cx} ${cy - r}a${r} ${r} 0 1 1 0 ${r * 2}a${r} ${r} 0 1 1 0-${r * 2}Z`;
}

const CUSTOM_PIECE_ART = {
  // A royal onion dome marked with the Maharani's star.
  maharani: {
    body: [
      BASE,
      "M20.5 49.5C22.5 43 25.5 38.5 27 34h10c1.5 4.5 4.5 9 6.5 15.5Z",
      collar(30, 10.5),
      "M24.5 30C15 27 15 17.5 24 13 28 11 31 9 32 6c1 3 4 5 8 7 9 4.5 9 14-.5 17Z",
      circle(32, 4.4, 2.2),
    ],
    details: [
      { d: "M32 14.5l1.7 4.6 4.6 1.7-4.6 1.7L32 27.2l-1.7-4.7-4.6-1.7 4.6-1.7Z", dot: true },
      { d: "M25.5 43.5h13" },
    ],
  },
  // A wheeled siege frame with a loaded throwing arm.
  catapult: {
    body: [
      "M22 44l9-19h4l9 19h-5.5L33 31l-5.5 13Z",
      "M16.8 34.4L43.8 14.4l2.4 3.2-27 20Z",
      "M40.5 13.5c1.5 4.5 7 6 10.5 2.5Z",
      circle(47, 9.5, 4),
      "M12 42h40a2.5 2.5 0 0 1 0 5H12a2.5 2.5 0 0 1 0-5Z",
      circle(19, 50, 6.5),
      circle(45, 50, 6.5),
    ],
    details: [
      { d: circle(19, 50, 1.8), dot: true },
      { d: circle(45, 50, 1.8), dot: true },
      { d: circle(32.2, 27.5, 1.5), dot: true },
    ],
  },
  // A neutral stone wall.
  barricade: {
    body: ["M12 15h40a3 3 0 0 1 3 3v35a3 3 0 0 1-3 3H12a3 3 0 0 1-3-3V18a3 3 0 0 1 3-3Z"],
    details: [{ d: "M9 26.5h46M9 38h46M21 15v11.5M43 15v11.5M32 26.5V38M20 38v18M44 38v18" }],
  },
  // A hypnotic spiral medallion on a stand.
  hypnotizer: {
    body: [BASE, "M24 49.5c2-6 4-10 4.5-15h7c.5 5 2.5 9 4.5 15Z", collar(31.5, 8), circle(32, 18, 13)],
    details: [{ d: "M31 18a2 2 0 0 1 4 0a4 4 0 0 1-8 0a6 6 0 0 1 12 0a8 8 0 0 1-16 0" }],
  },
  // A protective shield bearing an olive branch: it cannot capture or be captured.
  diplomat: {
    body: [
      BASE,
      "M25 49.5c1.5-3 3-5 3.5-8h7c.5 3 2 5 3.5 8Z",
      "M32 6.5c5.5 3 11 4.2 15.5 4.2 0 15.5-4 25.5-15.5 31.8C20.5 36.2 16.5 26.2 16.5 10.7c4.5 0 10-1.2 15.5-4.2Z",
    ],
    details: [
      { d: "M27 35c2.5-7 5.5-13.5 10-21" },
      {
        d: "M29.3 29c-4.2-.2-6.6-2.6-7.3-5.6 3.8.1 6.3 2.2 7.3 5.6ZM32.3 22.6c-3.8-1-5.4-3.8-5.4-6.8 3.5.7 5.5 3.3 5.4 6.8ZM31 27.6c3.6-1.3 6.5-.5 8.4 1.8-3.4 1.4-6.4.6-8.4-1.8ZM34.3 21c3.2-1.9 6.3-1.6 8.6.4-3 2-6.2 1.8-8.6-.4Z",
        dot: true,
      },
    ],
  },
  // A rounded head with a bite taken out of it: it consumes other pieces.
  cannibal: {
    body: [
      BASE,
      "M23 49.5c1-7 4-11.5 6-15h6c2 3.5 5 8 6 15Z",
      collar(30.5, 8),
      "M31 8A3.2 3.2 0 0 0 33.6 12.9 3.2 3.2 0 0 0 38.3 15.6 3.2 3.2 0 0 0 43 18 11 11 0 1 1 31 8Z",
    ],
    details: [{ d: "M27 43.5h10" }],
  },
  // An elephant head in profile, the way the Knight is a horse head.
  elephant: {
    body: [
      BASE,
      "M21.5 49.5c1-4 3-7.5 5.5-10h13c2.5 2.5 4.5 6 5.5 10Z",
      "M30 8.5C37 7.5 43 10 45.5 14 50 14 53 18 53 25 53 33 48.5 38.5 42 40H27C24.5 38 22.5 35.5 21 33 19 36 17.5 40 16.5 44 16 46.5 14.5 48.5 12 48.5 9.5 48.5 8.5 46 10 44.5 10 38 11 30 13 24 15 15 21 9.5 30 8.5Z",
    ],
    details: [
      { d: "M42.5 13.5c-3.5 7-4 16-1.5 24.5" },
      { d: circle(25.5, 19.5, 1.8), dot: true },
      { d: "M23.5 34c.3 3.5 2.5 5.8 6 6.6" },
    ],
  },
};

export const CUSTOM_PIECE_TYPES = Object.freeze(Object.keys(CUSTOM_PIECE_ART));

function ArtDetail({ detail, color }) {
  return detail.dot
    ? <path d={detail.d} className="piece-art-dot" fill={color} />
    : <path d={detail.d} className="piece-art-line" stroke={color} />;
}

function CustomPieceMark({ type, solid }) {
  const art = CUSTOM_PIECE_ART[type];
  const maskId = `piece-cutout-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const bodies = art.body.map((d) => <path key={d} d={d} />);

  if (solid) {
    return (
      <svg viewBox="0 0 64 64" aria-hidden="true" focusable="false">
        <mask id={maskId} maskUnits="userSpaceOnUse" x="-8" y="-8" width="80" height="80">
          <rect x="-8" y="-8" width="80" height="80" fill="#fff" />
          {art.details.map((detail) => <ArtDetail key={detail.d} detail={detail} color="#000" />)}
        </mask>
        <g className="piece-art-body" mask={`url(#${maskId})`}>{bodies}</g>
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 64 64" aria-hidden="true" focusable="false">
      <g className="piece-art-body">{bodies}</g>
      {art.details.map((detail) => <ArtDetail key={detail.d} detail={detail} color="currentColor" />)}
    </svg>
  );
}

function PieceGlyph({ piece, type, color, symbol, className = "" }) {
  const pieceType = type || piece?.type;
  const pieceColor = color || piece?.color || "neutral";
  const fallback = symbol || piece?.symbol || piece?.icon || "?";
  const custom = Object.hasOwn(CUSTOM_PIECE_ART, pieceType);
  const classes = [
    "piece-glyph",
    custom ? "piece-glyph-custom" : "piece-glyph-classic",
    `piece-glyph-${pieceColor}`,
    className,
  ].filter(Boolean).join(" ");

  return (
    <span className={classes} aria-hidden="true">
      {custom ? <CustomPieceMark type={pieceType} solid={pieceColor === "black"} /> : fallback}
    </span>
  );
}

export default PieceGlyph;
