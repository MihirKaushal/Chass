import { useEffect, useRef, useState } from "react";

import { onlinePlayerStatus, onlinePlayerSummary, roomLabel } from "../playHeader";
import { lichessAnalysisUrl } from "../positionExport";
import SiteNavLinks from "./SiteNavLinks";
import Button from "./ui/Button";
import StatusBadge from "./ui/StatusBadge";

function title(value) {
  return value ? value.replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase()) : "";
}

function VolumeIcon({ muted, volume }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d="M5 9v6h4l5 4V5L9 9H5Z" />
      {muted || volume === 0 ? (
        <>
          <path d="m17 9 5 5M22 9l-5 5" />
        </>
      ) : (
        <>
          <path d="M17 9.5a4 4 0 0 1 0 5" />
          {volume > 0.45 ? <path d="M19.5 7a7.5 7.5 0 0 1 0 10" /> : null}
        </>
      )}
    </svg>
  );
}

function TopNav({
  onReset,
  onResign,
  canResign = false,
  onOfferDraw,
  canOfferDraw = false,
  onTakeBack,
  canTakeBack = false,
  fen = null,
  onCopyFen,
  onHome,
  onCustomize,
  gameStatus,
  winner,
  onFlipBoard,
  onToggleAutoBoardFlip,
  autoBoardFlipEnabled,
  onToggleMatchAnalysis,
  matchAnalysisEnabled,
  matchAnalysisAvailable,
  canReset,
  mode,
  playerColor,
  presence,
  gameReady,
  variant,
  phase,
  bot,
  soundVolume = 0.7,
  soundMuted = false,
  onSoundVolumeChange,
  onToggleSoundMuted,
}) {
  const [settingsOpen, setSettingsOpen] = useState(false);
  const settingsRef = useRef(null);
  const settingsTriggerRef = useRef(null);
  const onlineStatus = onlinePlayerStatus(playerColor, presence, gameReady);
  const volumePercentage = Math.round(soundVolume * 100);
  const statusLabel =
    phase === "lobby"
      ? "Waiting for player"
      : phase === "ability_selection"
        ? "Ability selection"
        : phase === "deployment"
          ? "Hidden deployment"
          : phase === "handoff"
            ? "Private handoff"
            : winner
              ? `${title(winner)} won`
              : title(gameStatus || "active");

  useEffect(() => {
    if (!settingsOpen) return undefined;

    settingsRef.current?.querySelector('[role^="menuitem"]:not(:disabled)')?.focus();
    const closeOnOutsideClick = (event) => {
      if (!settingsRef.current?.contains(event.target)) {
        setSettingsOpen(false);
      }
    };
    const closeOnEscape = (event) => {
      if (event.key === "Escape") {
        setSettingsOpen(false);
        settingsTriggerRef.current?.focus();
      }
    };
    document.addEventListener("pointerdown", closeOnOutsideClick);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutsideClick);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [settingsOpen]);

  const runSetting = (action) => {
    action();
    setSettingsOpen(false);
    settingsTriggerRef.current?.focus();
  };

  const handleMenuKeyDown = (event) => {
    if (event.target.matches('input[type="range"]')) return;
    if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) return;
    const items = [...event.currentTarget.querySelectorAll('[role^="menuitem"]:not(:disabled)')];
    if (!items.length) return;
    event.preventDefault();
    const currentIndex = items.indexOf(document.activeElement);
    if (event.key === "Home") {
      items[0].focus();
    } else if (event.key === "End") {
      items[items.length - 1].focus();
    } else {
      const direction = event.key === "ArrowDown" ? 1 : -1;
      const nextIndex = (currentIndex + direction + items.length) % items.length;
      items[nextIndex].focus();
    }
  };

  return (
    <header className="top-nav">
      <button type="button" className="brand-block brand-button" onClick={onHome}>
        <strong>Chass!</strong>
        <span>Build the rules. Play the board.</span>
      </button>

      <nav className="tab-nav" aria-label="Game sections">
        <SiteNavLinks tabs onHome={onHome} onCustomize={onCustomize} />
      </nav>

      <div className="game-hud">
        {mode === "online" ? (
          <span
            className={`online-player-summary connection-${onlineStatus.connection || "spectator"}`}
            aria-label={onlinePlayerSummary(playerColor, presence, gameReady)}
            aria-live="polite"
          >
            {onlineStatus.role === "spectator" ? (
              <span>You are spectating this online room.</span>
            ) : (
              <>
                <span>
                  You are playing as <strong className={`player-color-token ${onlineStatus.playerColor}`}>{title(onlineStatus.playerColor)}</strong>.
                </span>
                <span>
                  <strong className={`player-color-token ${onlineStatus.opponentColor}`}>{title(onlineStatus.opponentColor)}</strong>{" "}
                  {onlineStatus.connection === "waiting" ? (
                    <>has not joined.</>
                  ) : (
                    <>is <strong className={`connection-label ${onlineStatus.connection}`}>{onlineStatus.connection}</strong>.</>
                  )}
                </span>
              </>
            )}
          </span>
        ) : null}
        {mode === "bot" && bot ? (
          <span className="bot-player-summary" aria-label={`You are playing ${title(bot.humanColor)} against the estimated ${bot.targetElo} Elo bot.`}>
            <span>
              You are <strong className={`player-color-token ${bot.humanColor}`}>{title(bot.humanColor)}</strong>.
            </span>
            <span>
              <strong>Estimated {bot.targetElo}</strong> bot plays {title(bot.botColor)}.
            </span>
          </span>
        ) : null}
        {/* During play the strip above the board names the side to move, so the header only carries other states. */}
        {phase === "play" && !winner ? null : (
          <span className="turn-banner">
            <i aria-hidden="true" />
            {statusLabel}
          </span>
        )}
        {phase === "play" && !winner && gameStatus !== "active" ? (
          <StatusBadge tone="info" className="status-chip">
            {title(gameStatus)}
          </StatusBadge>
        ) : null}
        <StatusBadge className="mode-chip">
          {roomLabel(mode)}
        </StatusBadge>
      </div>

      <div className="play-settings" ref={settingsRef}>
        <button
          ref={settingsTriggerRef}
          type="button"
          className={`play-settings-trigger ${settingsOpen ? "is-open" : ""}`}
          aria-label="Game settings"
          aria-haspopup="menu"
          aria-expanded={settingsOpen}
          aria-controls="play-settings-menu"
          title="Game settings"
          onClick={() => setSettingsOpen((open) => !open)}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.09a2 2 0 0 1 1 1.74v.5a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.38a2 2 0 0 0-.73-2.73l-.15-.09a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2Z" />
            <circle cx="12" cy="12" r="3" />
          </svg>
        </button>
        {settingsOpen ? (
          <div
            id="play-settings-menu"
            className="play-settings-menu"
            role="menu"
            aria-label="Game settings"
            onKeyDown={handleMenuKeyDown}
          >
            <Button
              size="small"
              variant={matchAnalysisEnabled ? "primary" : "secondary"}
              role="menuitemcheckbox"
              aria-checked={matchAnalysisEnabled}
              disabled={!matchAnalysisAvailable}
              onClick={() => runSetting(onToggleMatchAnalysis)}
            >
              Match Analysis: {matchAnalysisAvailable ? (matchAnalysisEnabled ? "On" : "Off") : "Unavailable"}
            </Button>
            <Button size="small" variant="secondary" role="menuitem" onClick={() => runSetting(onFlipBoard)}>
              Flip board
            </Button>
            <Button
              size="small"
              variant={autoBoardFlipEnabled ? "primary" : "secondary"}
              role="menuitemcheckbox"
              aria-checked={autoBoardFlipEnabled}
              onClick={() => runSetting(onToggleAutoBoardFlip)}
            >
              Auto flip: {autoBoardFlipEnabled ? "On" : "Off"}
            </Button>
            {fen ? (
              <>
                <div role="separator" className="play-settings-separator" />
                <Button variant="secondary" size="small" role="menuitem" onClick={() => runSetting(onCopyFen)}>
                  Copy FEN
                </Button>
                <a
                  className="ui-button ui-button--secondary ui-button--small secondary"
                  role="menuitem"
                  href={lichessAnalysisUrl(fen)}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => setSettingsOpen(false)}
                >
                  <span className="ui-button-content">Analyze on Lichess</span>
                </a>
              </>
            ) : null}
            {canTakeBack || canOfferDraw || canReset || canResign ? (
              <div role="separator" className="play-settings-separator" />
            ) : null}
            {canTakeBack ? (
              <Button variant="secondary" size="small" role="menuitem" onClick={() => runSetting(onTakeBack)}>
                Take back move
              </Button>
            ) : null}
            {canOfferDraw ? (
              <Button variant="secondary" size="small" role="menuitem" onClick={() => runSetting(onOfferDraw)}>
                Offer a draw
              </Button>
            ) : null}
            {canReset ? (
              <Button variant="secondary" size="small" role="menuitem" onClick={() => runSetting(onReset)}>
                {mode === "bot"
                  ? "Restart game"
                  : variant === "gambit" ? "Request new setup" : "Request restart"}
              </Button>
            ) : null}
            {canResign ? (
              <Button variant="danger" size="small" role="menuitem" onClick={() => runSetting(onResign)}>
                Resign
              </Button>
            ) : null}
            <div className={`play-volume-control ${soundMuted ? "is-muted" : ""}`.trim()}>
              <button
                type="button"
                className="sound-mute-button"
                role="menuitemcheckbox"
                aria-checked={soundMuted}
                aria-label={soundMuted ? "Unmute game sounds" : "Mute game sounds"}
                title={soundMuted ? "Unmute game sounds" : "Mute game sounds"}
                onClick={onToggleSoundMuted}
              >
                <VolumeIcon muted={soundMuted} volume={soundVolume} />
              </button>
              <label className="sound-volume-field">
                <span>
                  <b>Volume</b>
                  <output>{soundMuted ? "Muted" : `${volumePercentage}%`}</output>
                </span>
                <input
                  type="range"
                  min="0"
                  max="100"
                  step="1"
                  value={volumePercentage}
                  style={{ "--sound-volume": `${volumePercentage}%` }}
                  aria-label="Game sound volume"
                  aria-valuetext={soundMuted ? `Muted at ${volumePercentage}%` : `${volumePercentage}%`}
                  onChange={(event) => onSoundVolumeChange(Number(event.target.value) / 100)}
                />
              </label>
            </div>
          </div>
        ) : null}
      </div>
    </header>
  );
}

export default TopNav;
