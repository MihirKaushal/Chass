"""Chass! code sample: configurable validation and isolated move simulation.

Excerpt, not a standalone chess engine. Run from the repository root:
    .venv/bin/python -m pytest docs/code_samples/test_move_validation.py

The selected method bodies below are copied from backend/rules/engine.py and
backend/rules/builtin_rules.py. Subclass names, registration, and the test are
presentation scaffolding; inherited code supplies rule ordering, movement,
attack detection, and other rules. Models and effect helpers remain dependencies.
Rule ordering validates bounds/presence before rules index the board.
Simulation is an internal helper, not an alternative to move validation.
"""
from __future__ import annotations

from collections.abc import Iterable

import pytest

from backend.catalog import build_default_piece_definitions
from backend.models import Board, GameState, Move, Piece, RuleSetting
from backend.rules.base import Rule, RuleContext, ValidationResult
from backend.rules.builtin_rules import CheckRule
from backend.rules.engine import RuleEngine
from backend.rules.variant_system import (
    direct_king_capture_allowed,
    process_end_of_turn_effects,
    trigger_power_of_love,
    uses_royal_safety,
)


class CheckRuleExcerpt(CheckRule):
    """The king-safety validator; other lifecycle hooks are inherited."""

    def validate(
        self,
        state: GameState,
        move: Move,
        helper,
        params: dict,
    ) -> ValidationResult:
        source_piece = state.board.grid[move.from_row][move.from_col]
        if source_piece is None:
            return ValidationResult(is_valid=False, reason="No piece found at source square")

        if not uses_royal_safety(state):
            return ValidationResult(is_valid=True)

        target_piece = state.board.grid[move.to_row][move.to_col]
        if (
            target_piece is not None
            and target_piece.type == "king"
            and not direct_king_capture_allowed(state)
        ):
            return ValidationResult(
                is_valid=False,
                reason="Illegal move: kings cannot be captured directly",
            )

        simulated_state = helper.simulate_move_for_validation(state, move)
        if helper.is_king_in_check(simulated_state, source_piece.color):
            return ValidationResult(
                is_valid=False,
                reason="Illegal move: your king would remain in check",
            )

        return ValidationResult(is_valid=True)


class RuleEngineExcerpt(RuleEngine):
    """Selected engine methods, with existing dependencies retained."""

    def __init__(self) -> None:
        super().__init__()
        self._rules[CheckRuleExcerpt.id] = CheckRuleExcerpt()

    def _rule_settings_map(self, state: GameState) -> dict[str, RuleSetting]:
        return {setting.id: setting for setting in state.rules}

    def _iter_enabled_rules(self, state: GameState) -> Iterable[tuple[Rule, RuleSetting]]:
        settings_map = self._rule_settings_map(state)
        for rule in self.available_rules():
            setting = settings_map.get(
                rule.id,
                RuleSetting(
                    id=rule.id,
                    enabled=self._default_enabled.get(rule.id, True),
                    params={},
                ),
            )
            if not rule.can_disable or setting.enabled:
                yield rule, setting

    def _apply_base_move(self, state: GameState, move: Move) -> tuple[RuleContext, Piece]:
        moving_piece = state.board.grid[move.from_row][move.from_col]
        target_piece = state.board.grid[move.to_row][move.to_col]
        if moving_piece is None:
            raise ValueError("No piece found at source square")

        moved_piece_was_unmoved = not moving_piece.has_moved
        original_piece_type = moving_piece.type
        state.board.grid[move.from_row][move.from_col] = None
        moving_piece.has_moved = True
        state.board.grid[move.to_row][move.to_col] = moving_piece
        return (
            RuleContext(
                moved_piece=moving_piece,
                target_piece=target_piece,
                simulated=False,
                metadata={
                    "moved_piece_was_unmoved": moved_piece_was_unmoved,
                    "original_piece_type": original_piece_type,
                },
            ),
            moving_piece,
        )

    def simulate_move_for_validation(self, state: GameState, move: Move) -> GameState:
        simulated = state.clone()
        context, moving_piece = self._apply_base_move(simulated, move)
        context.simulated = True
        for rule, setting in self._iter_enabled_rules(simulated):
            if rule.apply_in_simulation:
                rule.apply(simulated, move, context, self, setting.params)
        if context.captures:
            trigger_power_of_love(simulated, context.captures)
        process_end_of_turn_effects(simulated, moving_piece.color)
        return simulated

    def validate_move(self, state: GameState, move: Move) -> ValidationResult:
        if state.phase != "play":
            return ValidationResult(
                is_valid=False,
                reason="Pieces can move only after setup is complete.",
            )
        for rule, setting in self._iter_enabled_rules(state):
            validation = rule.validate(state, move, self, setting.params)
            if not validation.is_valid:
                return validation
        return ValidationResult(is_valid=True)


@pytest.mark.parametrize("engine_type", [RuleEngine, RuleEngineExcerpt])
def test_pinned_rook_validation_preserves_live_state(engine_type):
    engine = engine_type()
    board = Board(rows=8, cols=8, grid=[[None] * 8 for _ in range(8)])
    # White's e2 rook shields its e1 king from Black's e8 rook.
    for row, col, kind, color in (
        (7, 4, "king", "white"),
        (6, 4, "rook", "white"),
        (0, 4, "rook", "black"),
        (0, 0, "king", "black"),
    ):
        board.grid[row][col] = Piece(type=kind, color=color)
    state = GameState(
        id="sample-pinned-rook",
        board=board,
        rules=engine.default_rule_settings(),
        piece_definitions=build_default_piece_definitions(),
    )
    before = state.model_dump(mode="json")

    sideways = Move(fromRow=6, fromCol=4, toRow=6, toCol=5)  # e2-f2
    result = engine.validate_move(state, sideways)
    assert not result.is_valid
    assert result.reason == "Illegal move: your king would remain in check"
    assert state.model_dump(mode="json") == before

    forward = Move(fromRow=6, fromCol=4, toRow=5, toCol=4)  # e2-e3
    assert engine.validate_move(state, forward).is_valid
    simulated = engine.simulate_move_for_validation(state, forward)
    assert simulated.board.grid[6][4] is None
    assert simulated.board.grid[5][4].type == "rook"
    assert simulated.board.grid[5][4].has_moved
    assert not engine.is_king_in_check(simulated, "white")
    assert state.model_dump(mode="json") == before

    # Rule settings can relax king safety without changing move orchestration.
    next(setting for setting in state.rules if setting.id == "check").enabled = False
    assert engine.validate_move(state, sideways).is_valid
