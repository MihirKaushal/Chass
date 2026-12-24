import { useEffect, useRef, useState } from "react";

import PageHeading from "./PageHeading";
import { matchesRulebookSearch } from "../rulebookSearch";
import { SCANNER_REFERENCE } from "../scannerReference";
import ScannerPerformance from "./scanner/ScannerPerformance";
import AppLink from "./AppLink";
import {
  effectiveCatalogEntry,
  parameterDefaults,
  parameterValueLabel,
} from "../variantTuning";
import PieceGlyph from "./PieceGlyph";
import Disclosure from "./ui/Disclosure";
import EmptyState from "./ui/EmptyState";

const STANDARD_TYPES = ["pawn", "knight", "bishop", "rook", "queen", "king"];

function referenceDraft(catalog) {
  return {
    enabledPieces: [...STANDARD_TYPES],
    pieceParameters: parameterDefaults(catalog.pieces),
    pointValues: Object.fromEntries(
      catalog.pieces.map((piece) => [piece.type, Math.max(0, piece.points ?? 0)])
    ),
    victory: { mode: "checkmate" },
    customRules: {
      affinityEnabled: false,
      affinitySquareCount: 4,
      affinityControlRequired: 2,
      commandPointCap: 3,
    },
    specialAbilities: {
      enabled: false,
      allowed: [],
      parameters: parameterDefaults(catalog.specialAbilities, { rows: 8, cols: 8 }),
    },
    gambit: { enabled: false },
  };
}

function DefaultMarker({ visible = false }) {
  return visible ? <sup className="rulebook-default-marker" title="Default value" aria-label="Default value">*</sup> : null;
}

function ConfiguredParameterList({ parameters, markDefaults = false }) {
  if (!parameters?.length) return null;
  return (
    <dl className="configured-parameter-list">
      {parameters.map((parameter) => (
        <div key={parameter.id}>
          <dt>{parameter.label}</dt>
          <dd>
            <span>{parameterValueLabel(parameter)}</span>
            <DefaultMarker visible={markDefaults} />
          </dd>
        </div>
      ))}
    </dl>
  );
}

const SECTION_LINKS = [
  ["rulebook-pieces", "Pieces"],
  ["rulebook-victory", "Win Conditions"],
  ["rulebook-abilities", "Abilities"],
  ["rulebook-custom-rules", "Custom Rules"],
  ["rulebook-gambit", "Gambit"],
  ["rulebook-match-analysis", "Match Analysis"],
  ["rulebook-bots", "Chess Bots"],
  ["rulebook-scanner", "Board Scanner"],
];

// A section counts as current once its top passes this line below the pinned bar.
const SCROLL_SPY_OFFSET = 140;

function currentSectionId() {
  let current = SECTION_LINKS[0][0];
  for (const [id] of SECTION_LINKS) {
    const element = document.getElementById(id);
    if (element && element.getBoundingClientRect().top <= SCROLL_SPY_OFFSET) current = id;
  }
  return current;
}

// Pins a compact copy of the section links once the hero links scroll away, and marks the section in view.
function useRulebookSectionBar(heroNavRef, barRef) {
  const [pinned, setPinned] = useState(false);
  const [activeId, setActiveId] = useState(SECTION_LINKS[0][0]);
  // Sections near the end cannot scroll to the top, so a clicked link stays current until the reader scrolls.
  const chosenIdRef = useRef(null);

  useEffect(() => {
    const heroNav = heroNavRef.current;
    if (!heroNav || typeof IntersectionObserver === "undefined") return undefined;
    const observer = new IntersectionObserver(([entry]) => {
      setPinned(!entry.isIntersecting && entry.boundingClientRect.top < 0);
    });
    observer.observe(heroNav);
    return () => observer.disconnect();
  }, [heroNavRef]);

  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      setActiveId(chosenIdRef.current || currentSectionId());
    };
    const schedule = () => {
      if (!frame) frame = window.requestAnimationFrame(update);
    };
    const releaseChoice = () => {
      chosenIdRef.current = null;
      schedule();
    };
    update();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    window.addEventListener("wheel", releaseChoice, { passive: true });
    window.addEventListener("touchmove", releaseChoice, { passive: true });
    window.addEventListener("keydown", releaseChoice);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      window.removeEventListener("wheel", releaseChoice);
      window.removeEventListener("touchmove", releaseChoice);
      window.removeEventListener("keydown", releaseChoice);
    };
  }, []);

  // Keep the current link visible when the bar scrolls sideways on narrow screens.
  useEffect(() => {
    const bar = barRef.current;
    const link = bar?.querySelector(`[data-section="${activeId}"]`);
    if (!bar || !link || bar.scrollWidth <= bar.clientWidth) return;
    const target = link.offsetLeft - (bar.clientWidth - link.offsetWidth) / 2;
    bar.scrollTo({ left: Math.max(0, target) });
  }, [activeId, pinned, barRef]);

  const chooseSection = (id) => {
    chosenIdRef.current = id;
    setActiveId(id);
  };

  return { pinned, activeId, chooseSection };
}

const DIAGRAM_MARKS = {
  both: "Move or capture",
  move: "Move only",
  capture: "Capture only",
};

// Squares come from the Rule Engine at export time: a lone White piece on an empty board, default settings.
function MovementDiagram({ piece }) {
  const diagram = piece.movementDiagram;
  if (!diagram?.squares?.length) return null;
  const { radius } = diagram;
  const size = radius * 2 + 1;
  const marks = new Map(diagram.squares.map(([row, col, kind]) => [`${row},${col}`, kind]));
  const kinds = Object.keys(DIAGRAM_MARKS).filter((kind) => diagram.squares.some((square) => square[2] === kind));
  const cells = [];
  for (let row = -radius; row <= radius; row += 1) {
    for (let col = -radius; col <= radius; col += 1) {
      const kind = marks.get(`${row},${col}`);
      const center = row === 0 && col === 0;
      cells.push(
        <span key={`${row},${col}`} className={(row + col) % 2 === 0 ? "light" : "dark"} data-mark={kind}>
          {center ? <PieceGlyph type={piece.type} color="white" symbol={piece.symbols?.white || piece.icon} /> : null}
        </span>
      );
    }
  }
  return (
    <figure className="movement-diagram">
      <div
        className="movement-diagram-board"
        style={{ "--diagram-size": size }}
        role="img"
        aria-label={`${piece.name} movement on an empty board: ${diagram.squares.length} reachable squares within ${radius} of its start. White moves up.`}
      >
        {cells}
      </div>
      <figcaption>
        {kinds.map((kind) => (
          <span key={kind}><i data-mark={kind} aria-hidden="true" />{DIAGRAM_MARKS[kind]}</span>
        ))}
        <small>Empty board, default settings; White moves up.</small>
      </figcaption>
    </figure>
  );
}

function linkedToSection(id) {
  return Boolean(id) && typeof window !== "undefined" && window.location.hash === `#${id}`;
}

function RulebookSection({
  id,
  title: heading,
  description,
  className = "",
  revealKey = "",
  defaultOpen = true,
  children,
}) {
  const [open, setOpen] = useState(() => defaultOpen || linkedToSection(id));

  useEffect(() => {
    if (revealKey) setOpen(true);
  }, [revealKey]);

  // A collapsed section still opens when a section link or shared URL points at it.
  useEffect(() => {
    if (!id) return undefined;
    const revealLinkedSection = () => {
      if (linkedToSection(id)) setOpen(true);
    };
    window.addEventListener("hashchange", revealLinkedSection);
    return () => window.removeEventListener("hashchange", revealLinkedSection);
  }, [id]);

  return (
    <Disclosure
      className={`rulebook-section rulebook-disclosure ${className}`.trim()}
      id={id}
      open={open}
      onToggle={(event) => setOpen(event.currentTarget.open)}
      summary={<div><h2>{heading}</h2><p>{description}</p></div>}
      summaryClassName="rulebook-section-heading"
      bodyClassName="rulebook-disclosure-body"
    >
      {children}
    </Disclosure>
  );
}

function RulebookReference({ catalog, draft: suppliedDraft, predictorProfile = null }) {
  const draft = suppliedDraft || referenceDraft(catalog);
  const markDefaults = !suppliedDraft;
  const [query, setQuery] = useState("");
  const [enabledOnly, setEnabledOnly] = useState(false);
  const effectivePieces = catalog.pieces.map((piece) => effectiveCatalogEntry(
    piece,
    draft.pieceParameters[piece.type]
  ));
  const visiblePieces = effectivePieces.filter((piece) => (
    (!enabledOnly || draft.enabledPieces.includes(piece.type))
    && matchesRulebookSearch(
      query,
      piece,
      `${draft.pointValues[piece.type] ?? 0} points`
    )
  ));
  const visibleVictoryModes = catalog.victoryModes.filter((mode) => (
    (!enabledOnly || draft.victory.mode === mode.id)
    && matchesRulebookSearch(query, mode)
  ));
  const analysisEngineCopy = [
    "Match Analysis",
    "Stockfish 18",
    "Fairy-Stockfish",
    "Chass Engine",
    "engine analysis probability parity legal moves terminal outcomes custom pieces abilities",
    predictorProfile,
  ];
  const chessBotCopy = [
    "Classic Chess Bots",
    "Play against Stockfish 18 at seven estimated strengths from 500 through 2500 Elo.",
    "Lower levels use controlled move variation. Stronger levels use Stockfish native strength limits.",
    "Fairy-Stockfish Bots",
    "Verified static variants use three conservative estimated strengths from 500 through 1000 Elo.",
    "Fairy supports standard pieces and movement on boards up to 10x12 with Checkmate, Royal Center, or Check Race.",
    "Chass Engine Bots",
    "All remaining valid games use conservative estimated strengths of 500 and 800.",
    "The native bot understands custom pieces, abilities, terrain, Affinity Squares, Gambit setup, command powers, and alternate win conditions.",
    "The Chass Rule Engine remains authoritative for legal moves, check, checkmate, history, and rematches.",
    "computer opponent beginner learner developing intermediate advanced expert master static custom universal variant parity",
  ];
  const showAnalysisEngines = matchesRulebookSearch(query, analysisEngineCopy);
  const showChessBots = matchesRulebookSearch(query, chessBotCopy);
  const showScanner = matchesRulebookSearch(query, SCANNER_REFERENCE);
  const affinityCopy = [
    "Affinity Squares",
    `The board marks ${draft.customRules.affinitySquareCount} centered squares, divided equally between White and Black.`,
    `Hold ${draft.customRules.affinityControlRequired} of your ${draft.customRules.affinitySquareCount / 2} assigned squares through the opponent's turn to earn one command point.`,
    "Spend one point for a Pawn, two to evolve a Pawn, or three for a Rook. A command uses the normal turn and must leave the King safe.",
    "Affinity Square Count",
    "Squares Required",
    "Command Point Cap",
    `The cap controls how many unused command points a player may save. The current cap is ${draft.customRules.commandPointCap}.`,
    "Marked center squares must begin empty; only Barricades may start there.",
  ];
  const showAffinity = (!enabledOnly || draft.customRules.affinityEnabled)
    && matchesRulebookSearch(query, affinityCopy);
  const effectiveAbilities = catalog.specialAbilities.map((ability) => effectiveCatalogEntry(
    ability,
    draft.specialAbilities.parameters[ability.id]
  ));
  const visibleAbilities = effectiveAbilities.filter((ability) => (
    (
      !enabledOnly
      || (
        draft.specialAbilities.enabled
        && draft.specialAbilities.allowed.includes(ability.id)
      )
    )
    && matchesRulebookSearch(query, ability)
  ));
  const showGambit = (!enabledOnly || draft.gambit.enabled)
    && matchesRulebookSearch(query, catalog.gambit, "Draft Gambit");
  const enabledTimedEntries = [
    ...effectivePieces.filter((piece) => draft.enabledPieces.includes(piece.type)),
    ...effectiveAbilities.filter((ability) => (
      draft.specialAbilities.enabled
      && draft.specialAbilities.allowed.includes(ability.id)
    )),
  ].some((entry) => ["round", "cooldown", "recharge", "duration", "rest"].some(
    (term) => matchesRulebookSearch(
      term,
      entry.configuredParameters,
      entry.rules,
      entry.details
    )
  ));
  const countdownCopy = "Countdowns decrease when the affected player completes a turn. Both players see active timers in the Play sidebar and in piece details.";
  const showCountdowns = (!enabledOnly || enabledTimedEntries)
    && matchesRulebookSearch(query, "Turns and Countdowns", countdownCopy);
  const resultCount = visiblePieces.length
    + Number(showAnalysisEngines)
    + Number(showChessBots)
    + Number(showScanner)
    + visibleVictoryModes.length
    + Number(showAffinity)
    + visibleAbilities.length
    + Number(showGambit)
    + Number(showCountdowns);
  const revealKey = query || (enabledOnly ? "enabled" : "");
  const heroNavRef = useRef(null);
  const sectionBarRef = useRef(null);
  const { pinned, activeId, chooseSection } = useRulebookSectionBar(heroNavRef, sectionBarRef);

  return (
    <section className="rulebook rulebook-reference" id="rulebook">
      <header className="rulebook-hero rulebook-reference-hero">
        <div className="rulebook-reference-heading">
          <PageHeading className="rulebook-hero-copy" title="The Chass Rulebook" description="Learn how the pieces, rules, engines, and scanner work." />
          <nav aria-label="Rulebook sections" ref={heroNavRef}>
            {SECTION_LINKS.map(([id, label]) => <a key={id} href={`#${id}`} onClick={() => chooseSection(id)}>{label}</a>)}
          </nav>
        </div>
        <div className="rulebook-search-column">
          <div className="rulebook-search-tools">
            <label className="rulebook-search">
              <span className="visually-hidden">Search the rulebook</span>
              <input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search the rulebook"
              />
              {query ? <button type="button" onClick={() => setQuery("")} aria-label="Clear rulebook search">Clear</button> : null}
            </label>
            <label className="rulebook-enabled-filter">
              <input
                type="checkbox"
                checked={enabledOnly}
                onChange={(event) => setEnabledOnly(event.target.checked)}
              />
              <span>{suppliedDraft ? "Enabled only" : "Classic defaults only"}</span>
            </label>
            {(query || enabledOnly) ? <small>{resultCount} reference{resultCount === 1 ? "" : "s"} shown</small> : null}
          </div>
        </div>
      </header>

      <nav
        ref={sectionBarRef}
        className="rulebook-section-bar"
        aria-label="Jump to section"
        data-pinned={pinned ? "true" : "false"}
        aria-hidden={pinned ? undefined : "true"}
        {...(pinned ? {} : { inert: "" })}
      >
        {SECTION_LINKS.map(([id, label]) => (
          <a
            key={id}
            href={`#${id}`}
            data-section={id}
            onClick={() => chooseSection(id)}
            aria-current={activeId === id ? "location" : undefined}
          >
            {label}
          </a>
        ))}
      </nav>

      {markDefaults ? (
        <p className="rulebook-default-note">
          <DefaultMarker visible /> Starting value; editable in the Game Customizer.
        </p>
      ) : null}

      <RulebookSection id="rulebook-pieces" title="Piece Encyclopedia" description="Movement, value, and special behavior." revealKey={revealKey}>
        <div className="rulebook-entry-grid">
          {visiblePieces.map((effectivePiece) => (
            <details className="rulebook-entry" key={effectivePiece.type}>
              <summary>
                <span className="entry-icon"><PieceGlyph type={effectivePiece.type} color="black" symbol={effectivePiece.symbols.black || effectivePiece.icon} /></span>
                <span><strong>{effectivePiece.name}</strong><small>{effectivePiece.isCustom ? "Custom Piece" : "Classic Piece"}</small></span>
                <b>
                  <span>{draft.pointValues[effectivePiece.type] ?? 0} pts</span>
                  <DefaultMarker visible={markDefaults} />
                </b>
              </summary>
              <p>{effectivePiece.description}</p>
              <h3>Movement</h3>
              <p>{effectivePiece.movement}</p>
              <MovementDiagram piece={effectivePiece} />
              <ConfiguredParameterList
                parameters={effectivePiece.configuredParameters}
                markDefaults={markDefaults}
              />
              {effectivePiece.rules.length ? <ul>{effectivePiece.rules.map((rule) => <li key={rule}>{rule}</li>)}</ul> : null}
            </details>
          ))}
        </div>
        {!visiblePieces.length ? <EmptyState className="rulebook-empty">No matching pieces in this configuration.</EmptyState> : null}
      </RulebookSection>

      <RulebookSection id="rulebook-victory" title="Win Conditions" description="What ends a match and decides its result." revealKey={revealKey}>
        <div className="rulebook-strip">
          {visibleVictoryModes.map((mode) => <div key={mode.id}><i>{mode.icon}</i><strong>{mode.name}</strong><p>{mode.summary}</p></div>)}
        </div>
        {!visibleVictoryModes.length ? <EmptyState className="rulebook-empty">No matching win conditions in this configuration.</EmptyState> : null}
      </RulebookSection>

      <RulebookSection id="rulebook-abilities" title="Special Ability Codex" description="Each player privately chooses the configured number of enabled abilities." revealKey={revealKey}>
        <div className="rulebook-entry-grid">
          {visibleAbilities.map((effectiveAbility) => (
            <details className="rulebook-entry ability-entry" key={effectiveAbility.id}>
              <summary><span className="entry-icon">{effectiveAbility.icon}</span><span><strong>{effectiveAbility.name}</strong><small>Player ability</small></span></summary>
              <p>{effectiveAbility.summary}</p>
              <ConfiguredParameterList
                parameters={effectiveAbility.configuredParameters}
                markDefaults={markDefaults}
              />
              <ul>{effectiveAbility.details.map((detail) => <li key={detail}>{detail}</li>)}</ul>
            </details>
          ))}
        </div>
        {!visibleAbilities.length ? <EmptyState className="rulebook-empty">No matching abilities in this configuration.</EmptyState> : null}
        {showCountdowns ? (
          <aside className="countdown-reference" aria-labelledby="rulebook-countdowns-title">
            <h3 id="rulebook-countdowns-title">Turns and Countdowns</h3>
            <p>{countdownCopy}</p>
          </aside>
        ) : null}
      </RulebookSection>

      <RulebookSection id="rulebook-custom-rules" title="Custom Rules" description="Optional board-wide systems that work with any compatible match." revealKey={revealKey}>
        {showAffinity ? <div className="rulebook-gambit-copy">
          <div>
            <h3>Affinity Squares</h3>
            <p>The board marks a configurable group of centered squares, divided equally between both colors.</p>
            <p>Hold the configured number of your assigned squares through the opponent&apos;s turn to earn one command point.</p>
            <p>Spend one point for a Pawn, two to evolve a Pawn, or three for a Rook. A command uses the normal turn and must leave the King safe.</p>
            <p>Marked center squares must begin empty; only Barricades may start there.</p>
          </div>
          <div>
            <h3>Configuration</h3>
            <p><strong>Affinity squares:</strong> {draft.customRules.affinitySquareCount} total. <DefaultMarker visible={markDefaults} /></p>
            <p><strong>Squares required:</strong> {draft.customRules.affinityControlRequired} per player. <DefaultMarker visible={markDefaults} /></p>
            <p><strong>Command point cap:</strong> {draft.customRules.commandPointCap}. <DefaultMarker visible={markDefaults} /> This limits how many unused points a player may save.</p>
          </div>
        </div> : <EmptyState className="rulebook-empty">No matching custom rules in this configuration.</EmptyState>}
      </RulebookSection>

      <RulebookSection id="rulebook-gambit" title={`${catalog.gambit.icon} ${catalog.gambit.name}`} description={catalog.gambit.summary} revealKey={revealKey}>
        {showGambit ? <div className="rulebook-gambit-copy">
          <ol>{catalog.gambit.details.map((detail) => <li key={detail}>{detail}</li>)}</ol>
          <div>
            <h3>Draft Gambit</h3>
            <ol>{catalog.gambit.draftDetails.map((detail) => <li key={detail}>{detail}</li>)}</ol>
          </div>
        </div> : <EmptyState className="rulebook-empty">No matching Gambit rules in this configuration.</EmptyState>}
      </RulebookSection>

      <RulebookSection id="rulebook-match-analysis" title="Match Analysis" description="How Chass selects an engine and where each estimate is reliable." revealKey={revealKey}>
        {showAnalysisEngines ? (
          <div className="predictor-reference-grid">
            <article className={predictorProfile?.engineId === "stockfish" ? "is-selected" : ""}>
              <header><strong>Stockfish 18</strong><span>Preferred</span></header>
              <p><b>Strengths:</b> Elite standard-chess search, NNUE evaluation, and mature W/D/L estimates. Chass uses it first for compatible standard-rule 8x8 positions, including validated custom formations.</p>
              <p><b>Limits:</b> It cannot model larger boards, custom movement, Chass abilities, terrain, Affinity, or stateful variant rules.</p>
            </article>
            <article className={predictorProfile?.engineId === "fairy-stockfish" ? "is-selected" : ""}>
              <header><strong>Fairy-Stockfish</strong><span>Experimental</span></header>
              <p><b>Strengths:</b> Supports deterministic static variants on boards up to 10x12. Chass generates its profile and verifies legal moves and terminal behavior against the Rule Engine.</p>
              <p><b>Limits:</b> Its outcome percentages are not calibrated on Chass games and are less trustworthy than Stockfish for standard chess. Stateful pieces, abilities, terrain, Affinity, and Gambit setup remain unsupported.</p>
            </article>
            <article className={predictorProfile?.engineId === "chass" ? "is-selected" : ""}>
              <header><strong>Chass Engine</strong><span>Universal</span></header>
              <p><b>Strengths:</b> Evaluates every valid Chass configuration through the same Rule Engine used for gameplay, including custom-piece settings, abilities, terrain, Affinity, runtime effects, and alternate win conditions.</p>
              <p><b>Limits:</b> Its handcrafted evaluation and time-bounded search are experimental. It is weaker than Stockfish and is not trained on self-play data, so Chass reports a position-advantage share rather than a win probability.</p>
            </article>
            {predictorProfile ? (
              <p className="predictor-reference-current">
                Current configuration: <strong>{predictorProfile.engineName || "No compatible engine"}</strong>. {predictorProfile.accuracy || predictorProfile.reason || "Finish configuring the game to see automatic engine selection."}
              </p>
            ) : null}
          </div>
        ) : <EmptyState className="rulebook-empty">No matching Match Analysis reference.</EmptyState>}
      </RulebookSection>

      <RulebookSection id="rulebook-bots" title="Chess Bots" description="Computer opponents, estimated difficulty, and current compatibility." revealKey={revealKey}>
        {showChessBots ? (
          <div className="predictor-reference-grid bot-reference-grid">
            <article>
              <header><strong>Classic Chess Bots</strong><span>Stockfish 18</span></header>
              <p>Play against Stockfish 18 at seven estimated strengths from 500 through 2500 Elo. Lower levels use controlled move variation, while stronger levels use Stockfish's native strength limits.</p>
              <p>Stockfish is preferred for the exact 8x8 Classic Chass opening. It selects from Chass-approved moves, while the Rule Engine remains authoritative.</p>
            </article>
            <article>
              <header><strong>Static Variant Bots</strong><span>Fairy-Stockfish</span></header>
              <p>Verified static variants offer conservative estimated levels of 500, 800, and 1000. These ratings describe relative difficulty and are not calibrated across every board or win condition.</p>
              <p>Supported games use unchanged standard pieces and movement on boards up to 10x12 with Checkmate, Royal Center, or Check Race. Every starting position and bot turn must match Chass legal-move and terminal parity.</p>
            </article>
            <article>
              <header><strong>Custom Variant Bots</strong><span>Chass Engine</span></header>
              <p>Every other valid game offers experimental estimated levels of 500 and 800. The stronger profile searches more candidate actions and replies, but both remain intentionally below Stockfish strength.</p>
              <p>The bot can build Gambit armies, draft pieces, choose abilities, and use legal custom-piece actions, special abilities, command powers, terrain, Affinity Squares, and alternate win conditions through the same Rule Engine as human players.</p>
              <p>If an external bot becomes unavailable or loses rule parity during play, Chass Engine takes over through the same versioned game transaction so the match can continue.</p>
            </article>
          </div>
        ) : <EmptyState className="rulebook-empty">No matching Chess Bots reference.</EmptyState>}
      </RulebookSection>

      <RulebookSection
        id="rulebook-scanner"
        title={SCANNER_REFERENCE.title}
        description={SCANNER_REFERENCE.description}
        revealKey={revealKey}
        defaultOpen={false}
      >
        {showScanner ? (
          <>
            <div className="predictor-reference-grid scanner-reference-grid">
              {SCANNER_REFERENCE.entries.map((entry, index) => (
                <article key={entry.title}>
                  <header>
                    <strong>{entry.title}</strong>
                    <span className="scanner-reference-step"><span className="visually-hidden">Step </span>{index + 1}</span>
                  </header>
                  <p>{entry.text}</p>
                </article>
              ))}
            </div>
            <ScannerPerformance />
            <AppLink href="/scanner" className="ui-button ui-button--secondary rulebook-scanner-link">
              Open board scanner
            </AppLink>
          </>
        ) : <EmptyState className="rulebook-empty">No matching Board Scanner reference.</EmptyState>}
      </RulebookSection>
    </section>
  );
}

export default RulebookReference;
