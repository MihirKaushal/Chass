import { useEffect, useRef, useState } from "react";
import { preferenceSeat, readGamePreferences, saveGamePreferences } from "../gamePreferences";
import { browserLocalStorage } from "../recentGames";

// Matches the longest piece slide so the board turns once the move has landed.
export const AUTO_FLIP_DELAY_MS = 320;

function autoFlipDelayMs() {
  if (typeof window === "undefined") return 0;
  return window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ? 0 : AUTO_FLIP_DELAY_MS;
}

export default function useGamePreferences(gameId, game, session) {
  const context = {
    gameId,
    mode: game?.mode || session?.mode || "local",
    color: session?.color || game?.bot?.humanColor || null,
  };
  const key = preferenceSeat(context);
  const [saved, setSaved] = useState(() => ({ key, ...readGamePreferences(browserLocalStorage(), context) }));
  // Mode/seat may arrive after the initial request. Never overwrite stored
  // preferences with temporary defaults while the game is loading.
  const preferences = saved.key === key ? saved : { key, ...readGamePreferences(browserLocalStorage(), context) };
  const [boardFlipped, setBoardFlipped] = useState(preferences.flipped);

  useEffect(() => {
    setBoardFlipped(readGamePreferences(browserLocalStorage(), context).flipped);
  }, [key, game?.phase]);

  // After a move, wait for the piece to finish sliding before turning the board
  // to the next player. Loading, restarting, or resuming a game turns it at once.
  const lastTurnRef = useRef(null);
  useEffect(() => {
    const turn = {
      key,
      phase: game?.phase,
      player: game?.currentPlayer,
      epoch: game?.historyPagination?.epoch,
    };
    const previous = lastTurnRef.current;
    lastTurnRef.current = turn;
    if (game?.phase !== "play" || !preferences.autoFlip) return undefined;
    const flipped = game.currentPlayer === "black";
    const followsMove = previous
      && previous.key === turn.key
      && previous.phase === "play"
      && previous.epoch === turn.epoch
      && previous.player !== turn.player;
    if (!followsMove || autoFlipDelayMs() === 0) {
      setBoardFlipped(flipped);
      return undefined;
    }
    const timer = window.setTimeout(() => setBoardFlipped(flipped), autoFlipDelayMs());
    return () => window.clearTimeout(timer);
  }, [key, game?.phase, game?.currentPlayer, game?.historyPagination?.epoch, preferences.autoFlip]);

  const update = (patch) => {
    const next = { ...preferences, flipped: boardFlipped, ...patch };
    setSaved(next);
    saveGamePreferences(browserLocalStorage(), context, next);
  };
  return {
    boardFlipped, setBoardFlipped,
    autoBoardFlipEnabled: preferences.autoFlip,
    matchAnalysisEnabled: preferences.analysis,
    flipBoard: () => {
      update({ flipped: !boardFlipped });
      setBoardFlipped(!boardFlipped);
    },
    toggleAutoFlip: () => update({ autoFlip: !preferences.autoFlip }),
    toggleAnalysis: () => update({ analysis: !preferences.analysis }),
  };
}
