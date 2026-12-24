import json

from scripts.export_rulebook import OUTPUT, reference_catalog


def test_bundled_rulebook_matches_authoritative_catalog():
    assert json.loads(OUTPUT.read_text()) == reference_catalog(), (
        "Rulebook snapshot is stale. Run .venv/bin/python scripts/export_rulebook.py"
    )


def test_reference_catalog_has_no_live_or_environment_dependent_metadata():
    assert set(reference_catalog()) == {
        "schemaVersion",
        "pieces",
        "specialAbilities",
        "victoryModes",
        "gambit",
        "popularModes",
        "formations",
        "limits",
    }


def test_movement_diagrams_come_from_the_rule_engine():
    pieces = {piece["type"]: piece for piece in reference_catalog()["pieces"]}

    def marks(piece_type):
        return {(row, col): kind for row, col, kind in pieces[piece_type]["movementDiagram"]["squares"]}

    assert marks("knight") == {
        offset: "both"
        for offset in [(-2, -1), (-2, 1), (-1, -2), (-1, 2), (1, -2), (1, 2), (2, -1), (2, 1)]
    }
    # Rays run to the edge of the drawn window without a King in the way.
    assert len(marks("queen")) == 32 and set(marks("queen").values()) == {"both"}
    assert marks("pawn") == {(-1, 0): "move", (-2, 0): "move", (-1, -1): "capture", (-1, 1): "capture"}
    assert set(marks("diplomat").values()) == {"move"}
    assert "movementDiagram" not in pieces["barricade"]
