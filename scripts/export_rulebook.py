"""Generate offline Rulebook and Customizer data from the authoritative Python catalog."""

import argparse
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from backend.catalog import catalog_payload  # noqa: E402
from backend.models.schemas import CreateGameRequest  # noqa: E402
from backend.rules.engine import RuleEngine  # noqa: E402
from backend.services.game_service import (  # noqa: E402
    _piece_catalog_for_request,
    _starting_state_for_configuration_validation,
)

OUTPUT = ROOT / "frontend/src/generated/rulebookCatalog.json"

CLASSIC_TYPES = ["pawn", "knight", "bishop", "rook", "queen", "king"]
# The piece sits alone at the center of an 11x11 board. Both Kings stay outside
# the drawn window and off every line through the center, so nothing blocks a ray.
DIAGRAM_BOARD = 11
DIAGRAM_CENTER = 5
DIAGRAM_RADIUS = 4
DIAGRAM_KINGS = {"white": (10, 2), "black": (0, 8)}


def _diagram_state(engine: RuleEngine, piece_type: str):
    layout = [
        {"row": row, "col": col, "type": "king", "color": color}
        for color, (row, col) in DIAGRAM_KINGS.items()
        if not (piece_type == "king" and color == "white")
    ]
    layout.append({
        "row": DIAGRAM_CENTER,
        "col": DIAGRAM_CENTER,
        "type": piece_type,
        "color": "white",
    })
    request = CreateGameRequest.model_validate({
        "mode": "local",
        "boardRows": DIAGRAM_BOARD,
        "boardCols": DIAGRAM_BOARD,
        "configuration": {
            "schemaVersion": 2,
            "presetId": "custom",
            "formationId": "custom",
            "enabledPieces": sorted({*CLASSIC_TYPES, piece_type}),
            "initialLayout": layout,
            "victory": {"mode": "checkmate"},
            "specialAbilities": {"enabled": False, "allowed": []},
            "gambit": {"enabled": False},
        },
    })
    return _starting_state_for_configuration_validation(
        request, _piece_catalog_for_request(request), engine
    )


def movement_diagram(engine: RuleEngine, piece_type: str) -> dict | None:
    """Legal moves and attacked squares for a lone White piece, from the Rule Engine."""
    state = _diagram_state(engine, piece_type)
    center = (DIAGRAM_CENTER, DIAGRAM_CENTER)
    moves = {
        (move.to_row - DIAGRAM_CENTER, move.to_col - DIAGRAM_CENTER)
        for move in engine.get_valid_moves_for_color(state, "white")
        if (move.from_row, move.from_col) == center
    }
    attacks = {
        (row - DIAGRAM_CENTER, col - DIAGRAM_CENTER)
        for row, col in engine.generate_piece_attacks(state, *center)
    }
    squares = []
    for offset in sorted(moves | attacks):
        if max(abs(offset[0]), abs(offset[1])) > DIAGRAM_RADIUS:
            continue
        kind = "both" if offset in moves and offset in attacks else (
            "move" if offset in moves else "capture"
        )
        squares.append([offset[0], offset[1], kind])
    return {"radius": DIAGRAM_RADIUS, "squares": squares} if squares else None


def reference_catalog():
    # No live engine availability, game state, or environment-dependent metadata.
    catalog = catalog_payload()
    engine = RuleEngine()
    for piece in catalog["pieces"]:
        # Neutral pieces such as the Barricade have no moves of their own to draw.
        if piece.get("color") == "neutral" or piece["type"] == "barricade":
            continue
        diagram = movement_diagram(engine, piece["type"])
        if diagram:
            piece["movementDiagram"] = diagram
    return catalog


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args()
    content = json.dumps(reference_catalog(), indent=2, ensure_ascii=True) + "\n"
    if args.check:
        if not OUTPUT.exists() or OUTPUT.read_text() != content:
            parser.exit(
                1, "Rulebook snapshot is stale. Run .venv/bin/python scripts/export_rulebook.py\n"
            )
    else:
        OUTPUT.parent.mkdir(parents=True, exist_ok=True)
        OUTPUT.write_text(content)


if __name__ == "__main__":
    main()
