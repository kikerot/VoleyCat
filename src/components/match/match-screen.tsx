"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Hourglass } from "lucide-react";
import { useMatch } from "@/hooks/use-match";
import type { NewMatchEvent } from "@/hooks/use-match";
import { useNow } from "@/hooks/use-now";
import { usePreventUnload } from "@/hooks/use-prevent-unload";
import { getRules, checkSetWon, setRuleFor } from "@/lib/domain/rules";
import type { MatchEvent, MatchState, RallyPayload, Side, Zone } from "@/lib/domain/types";
import { countLineups, computeStats } from "@/lib/domain/stats";
import { validateSubstitution } from "@/lib/domain/engine";
import { landingFromTap, opposite, serveQuality, winnerFromTap } from "@/lib/domain/serve";
import { saveMatchEvents, resetMatch } from "@/lib/local/store";
import { pushToServer } from "@/lib/local/sync";
import type { RosterPlayer } from "@/lib/domain/roster";
import { Court, type CourtTapEvent, type CourtFaultEvent } from "./court";
import { Scoreboard } from "./scoreboard";
import { Bench } from "./bench";
import { CourtToolbar } from "./court-toolbar";
import { LineupSetup } from "./lineup-setup";
import { HistoryDrawer } from "./history-drawer";
import { MatchResult } from "./match-result";
import { SetWonAlert } from "./set-won-alert";
import { TechnicalFaultModal } from "./technical-fault-modal";
import type { TechnicalFault } from "@/lib/domain/faults";
import { cn } from "@/lib/utils";

interface MatchScreenProps {
  teamName: string;
  rivalName: string;
  rivalLogo?: string;
  roster: RosterPlayer[];
  rulesId: string;
  /** Solo pista pública; los partidos de cuenta pasan null (se guardan en Supabase). */
  storageKey: string | null;
  matchId?: string;
  initialEvents?: MatchEvent[];
  venue?: "home" | "away";
  onExit: () => void;
  onNewMatch?: () => void;
  /** Exportación del partido (pista rápida); recibe el flujo de eventos final. */
  onExport?: (payload: { state: MatchState; events: MatchEvent[] }) => void;
  /** Aviso en la pantalla de resultado. */
  resultNote?: string;
  exitLabel?: string;
  /** Pista rápida: editar el rival sobre el marcador. */
  onRivalNameChange?: (name: string) => void;
  /** Pista rápida: abrir el modal de plantilla desde el hueco de jugadoras. */
  onAddPlayers?: () => void;
  /** Deja espacio al logo flotante del menú. */
  reserveBrandSpace?: boolean;
}

export function MatchScreen({
  teamName,
  rivalName,
  rivalLogo,
  roster,
  rulesId,
  storageKey,
  matchId,
  initialEvents,
  venue = "home",
  onExit,
  onNewMatch,
  onExport,
  resultNote,
  exitLabel,
  onRivalNameChange,
  onAddPlayers,
  reserveBrandSpace,
}: MatchScreenProps) {
  const rules = useMemo(() => getRules(rulesId), [rulesId]);
  const { events, state, append, appendMany, undo, reset, lastAction, hydrated } = useMatch({
    storageKey,
    rules,
    initialEvents,
  });
  const now = useNow(state.status === "live");

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [serving, setServing] = useState<Side>("us");
  const [toast, setToast] = useState<string | null>(null);
  const [confirmEnd, setConfirmEnd] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [swapConfirm, setSwapConfirm] = useState<{ a: string; b: string } | null>(null);
  const [technicalOpen, setTechnicalOpen] = useState(false);
  const [timeoutOpen, setTimeoutOpen] = useState(false);
  const [draftScore, setDraftScore] = useState<{ us: number; them: number } | null>(null);
  const [alertOpen, setAlertOpen] = useState(false);
  const [dismissedSetScore, setDismissedSetScore] = useState<string | null>(null);

  const nextSet = state.history.length + 1;
  const inSetup = state.status === "setup" || state.status === "set-break";

  // Evita recargas accidentales mientras hay un partido con datos en curso.
  // Cubre tanto la pista pública como los partidos de una cuenta.
  usePreventUnload(
    state.status === "live" ||
      state.status === "set-break" ||
      (state.status === "setup" && events.length > 0),
  );

  // Aviso de set finalizado (sin cerrarlo): la mesa puede corregir el marcador.
  const setRule = setRuleFor(rules, Math.max(1, state.currentSet));
  const setScoreKey = `${state.currentSet}:${state.score.us}-${state.score.them}`;
  const setWonNow =
    state.status === "live" &&
    (checkSetWon(setRule, state.score, "us") || checkSetWon(setRule, state.score, "them"));
  const alertScore = draftScore ?? state.score;
  const alertStillWon =
    checkSetWon(setRule, alertScore, "us") || checkSetWon(setRule, alertScore, "them");
  const alertVisible =
    state.status === "live" &&
    (alertOpen || (setWonNow && dismissedSetScore !== setScoreKey));

  // Cada acción de la pista se guarda en el almacén de la cuenta, que la sube
  // a Supabase al momento (y la reintenta si no hay red).
  useEffect(() => {
    if (!matchId || !hydrated) return;
    const status =
      state.status === "finished" ? "finished" : state.status === "setup" ? "setup" : "live";
    saveMatchEvents(matchId, events, status);
  }, [matchId, events, hydrated, state.status]);

  // Al cerrar un partido de cuenta se fuerza la subida sin esperar.
  useEffect(() => {
    if (!matchId || state.status !== "finished" || !hydrated) return;
    void pushToServer();
  }, [matchId, state.status, hydrated]);

  useEffect(() => {
    if (!toast) return;
    const id = window.setTimeout(() => setToast(null), 3200);
    return () => window.clearTimeout(id);
  }, [toast]);

  const stats = useMemo(() => computeStats(events, rules, now), [events, rules, now]);
  const playerStats = useMemo(
    () => Object.fromEntries(stats.players.map((p) => [p.playerId, p])),
    [stats.players],
  );
  const playerMinutes = useMemo(
    () => Object.fromEntries(stats.players.map((p) => [p.playerId, p.timeOnCourtMs])),
    [stats.players],
  );

  const suggestions = useMemo(() => {
    const voided = new Set(
      events.filter((e) => e.type === "void").map((e) => (e as { targetId: string }).targetId),
    );
    return countLineups(events, voided).map((l) => ({ zones: l.zones, count: l.count }));
  }, [events]);

  const startSet = useCallback(() => {
    const lineup = state.lineups.us;
    if (Object.values(lineup).filter(Boolean).length !== 6) return;
    if (state.status === "setup") {
      appendMany([
        { type: "match.start", lineupUs: lineup, serving },
        { type: "set.start", number: 1, lineupUs: lineup, serving },
      ]);
    } else {
      append({ type: "set.start", number: nextSet, lineupUs: lineup, serving });
    }
    setServing(serving === "us" ? "them" : "us");
  }, [append, appendMany, nextSet, serving, state.lineups.us, state.status]);

  const playerZone = useCallback(
    (id: string): Zone | null =>
      ([1, 2, 3, 4, 5, 6] as Zone[]).find((z) => state.lineups.us[z] === id) ?? null,
    [state.lineups.us],
  );

  function handlePlayerTap(id: string) {
    if (inSetup) {
      setSelectedId((prev) => (prev === id ? null : id));
      return;
    }
    const onCourt = Object.values(state.lineups.us).filter(Boolean) as string[];
    if (
      selectedId &&
      selectedId !== id &&
      onCourt.includes(selectedId) &&
      onCourt.includes(id)
    ) {
      setSwapConfirm({ a: selectedId, b: id });
      return;
    }
    setSelectedId((prev) => (prev === id ? null : id));
  }

  function confirmSwap() {
    if (!swapConfirm) return;
    const from = playerZone(swapConfirm.a);
    const to = playerZone(swapConfirm.b);
    if (from && to && from !== to) {
      append({ type: "lineup.move", from, to });
    }
    setSwapConfirm(null);
    setSelectedId(null);
  }

  function cancelSwap() {
    setSwapConfirm(null);
    setSelectedId(null);
  }

  useEffect(() => {
    if (!swapConfirm) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setSwapConfirm(null);
        setSelectedId(null);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [swapConfirm]);

  const substitute = useCallback(
    (outId: string, inId: string, force = false) => {
      const check = validateSubstitution(
        state,
        rules,
        roster.map((p) => p.id),
        outId,
        inId,
      );
      if (!check.ok && !force) {
        setToast(check.reason);
        return;
      }
      const position = ([1, 2, 3, 4, 5, 6] as Zone[]).find(
        (z) => state.lineups.us[z] === outId,
      );
      if (!position) {
        setToast("La jugadora que sale no está en la pista.");
        return;
      }
      if (!roster.some((p) => p.id === inId) || Object.values(state.lineups.us).includes(inId)) {
        setToast("La jugadora que entra no está disponible.");
        return;
      }
      append({ type: "substitution", outId, inId, position });
    },
    [append, roster, rules, state],
  );

  /** Un toque en la pista registra el punto al instante. */
  const handleBallTap = useCallback(
    (tap: CourtTapEvent) => {
      if (state.status !== "live") return;
      const server = state.serving;
      const winner = tap.kind === "net" ? opposite(server) : winnerFromTap(tap);
      const landing = landingFromTap(tap, server);
      const quality = serveQuality(landing);

      const cause: RallyPayload["cause"] =
        winner === server ? "attack" : quality === "bad" ? "serve-error" : "error";

      const rally: RallyPayload = {
        winner,
        cause,
        landing,
        spotZone: tap.kind === "in" ? tap.zone : tap.kind === "net" ? "net" : "out",
        errorBy: cause === "serve-error" ? server : undefined,
        scorerId: server === "us" && winner === "us" ? state.lineups.us[1] : null,
        // Solo se registran nuestros saques (el rival no tiene plantilla).
        serve:
          server === "us"
            ? {
                by: "us",
                playerId: state.lineups.us[1],
                landing,
                quality,
                ace: false,
              }
            : undefined,
      };

      append({ type: "rally", rally });
    },
    [append, state.lineups.us, state.serving, state.status],
  );

  /**
   * Saque directo: anota el punto a quien tiene el saque.
   * Si sacamos nosotras, +1 nuestro; si saca el rival, +1 suyo.
   */
  const recordAce = useCallback(() => {
    if (state.status !== "live") return;
    const server = state.serving;
    append({
      type: "rally",
      rally: {
        winner: server,
        cause: "ace",
        landing: "opponent-court",
        spotZone: 6,
        scorerId: server === "us" ? state.lineups.us[1] : null,
        serve: {
          by: server,
          playerId: server === "us" ? state.lineups.us[1] : null,
          landing: "opponent-court",
          quality: "good",
          ace: true,
        },
      },
    });
  }, [append, state.lineups.us, state.serving, state.status]);

  /**
   * Falta de red o línea de saque: el punto va al equipo contrario y el motor
   * decide si hay cambio de saque y rotación.
   */
  const recordFault = useCallback(
    (fault: CourtFaultEvent) => {
      if (state.status !== "live") return;
      const winner = opposite(fault.side);
      const serve =
        fault.kind === "foot" && fault.side === "us" && state.serving === "us"
          ? {
              by: "us" as Side,
              playerId: state.lineups.us[1],
              landing: "own-out" as const,
              quality: "bad" as const,
              ace: false,
            }
          : undefined;
      append({
        type: "rally",
        rally: {
          winner,
          cause: fault.kind === "foot" ? "foot-fault" : "net-touch",
          fault: { side: fault.side, kind: fault.kind },
          serve,
        },
      });
    },
    [append, state.lineups.us, state.serving, state.status],
  );

  /** Falta técnica: punto al contrario y, si sacaba, cambio de saque y rotación. */
  const recordTechnical = useCallback(
    (side: Side, fault: TechnicalFault) => {
      if (state.status !== "live") return;
      append({
        type: "rally",
        rally: {
          winner: opposite(side),
          cause: "technical",
          fault: { side, kind: "technical", type: fault.id, label: fault.label },
        },
      });
      setTechnicalOpen(false);
    },
    [append, state.status],
  );

  /** Correcciones pendientes del aviso, como eventos de marcador. */
  function setCorrections(finalUs: number, finalThem: number): NewMatchEvent[] {
    const list: NewMatchEvent[] = [];
    const dUs = finalUs - state.score.us;
    const dThem = finalThem - state.score.them;
    for (let i = 0; i < Math.abs(dUs); i += 1) {
      list.push({
        type: "score.adjust",
        side: "us",
        delta: dUs > 0 ? 1 : -1,
        reason: "Corrección final de set",
      });
    }
    for (let i = 0; i < Math.abs(dThem); i += 1) {
      list.push({
        type: "score.adjust",
        side: "them",
        delta: dThem > 0 ? 1 : -1,
        reason: "Corrección final de set",
      });
    }
    return list;
  }

  function adjustDraft(side: Side, delta: 1 | -1) {
    setAlertOpen(true);
    setDraftScore((prev) => {
      const base = prev ?? state.score;
      return { ...base, [side]: Math.max(0, base[side] + delta) };
    });
  }

  /** Seguir jugando: aplica la corrección al partido y continúa el set. */
  function followFromAlert() {
    const list = setCorrections(alertScore.us, alertScore.them);
    if (list.length > 0) appendMany(list);
    setDismissedSetScore(`${state.currentSet}:${alertScore.us}-${alertScore.them}`);
    setAlertOpen(false);
    setDraftScore(null);
  }

  /** Cerrar set: aplica la corrección y cierra el set. */
  function closeSetFromAlert() {
    const list = setCorrections(alertScore.us, alertScore.them);
    appendMany([...list, { type: "set.end" }]);
    setAlertOpen(false);
    setDraftScore(null);
    setDismissedSetScore(null);
  }

  /** Resetear la pista: marcador a cero, sexteto vacío e historial borrado. */
  function resetCourt() {
    reset();
    setSelectedId(null);
    setDraftScore(null);
    setAlertOpen(false);
    setDismissedSetScore(null);
    setConfirmEnd(false);
    setConfirmReset(false);
    setHistoryOpen(false);
    setServing("us");
    if (matchId) {
      resetMatch(matchId);
      void pushToServer();
    }
  }

  const ballActive = state.status === "live";
  const serverPlayerId = state.serving === "us" ? state.lineups.us[1] : null;

  if (!hydrated) {
    return (
      <div className="grid min-h-dvh place-items-center">
        <span className="flex items-center gap-3 text-muted">
          <span className="h-2 w-2 animate-pulse rounded-full bg-plum" />
          Cargando partido…
        </span>
      </div>
    );
  }

  if (state.status === "finished") {
    return (
      <MatchResult
        state={state}
        rules={rules}
        events={events}
        roster={roster}
        teamName={teamName}
        rivalName={rivalName}
        now={now}
        onExit={onExit}
        exitLabel={exitLabel}
        note={resultNote}
        reserveBrandSpace={reserveBrandSpace}
        onExport={onExport ? () => onExport({ state, events }) : undefined}
        onReopen={() => {
          if (lastAction?.type === "match.end") undo();
          else setToast("El partido terminó por marcador; usa Deshacer en el último punto.");
        }}
        onReset={onNewMatch ?? onExit}
      />
    );
  }

  return (
    <div className="mx-auto w-full max-w-[1320px] px-3 py-3 pb-6 md:px-4">
      <Scoreboard
        state={state}
        rules={rules}
        now={now}
        ourName={teamName}
        theirName={rivalName}
        rivalLogo={rivalLogo}
        venue={venue}
        onAdjust={(side, delta) => append({ type: "score.adjust", side, delta })}
        onEndSet={() => append({ type: "set.end" })}
        onSwitchCourt={() => append({ type: "court.switch" })}
        onEndMatch={() => setConfirmEnd(true)}
        onRivalNameChange={onRivalNameChange}
        reserveBrandSpace={reserveBrandSpace}
      />

      <div className="mt-3 grid grid-cols-12 items-stretch gap-3 lg:grid-cols-[minmax(0,7fr)_minmax(0,3fr)]">
        {/* Pista */}
        <section
          aria-label="Pista interactiva de voleibol"
          className="card col-span-12 flex flex-col gap-3 p-3 lg:col-span-1"
        >          <CourtToolbar
            state={state}
            serving={state.serving}
            onRotate={(side) => append({ type: "rotation", side })}
            onSetServing={(side) => append({ type: "serve.set", side })}
            onAce={recordAce}
            onTechnicalFault={() => setTechnicalOpen(true)}
            onTimeout={() => setTimeoutOpen(true)}
          />

          <Court
            lineup={state.lineups.us}
            players={roster}
            switched={state.courtSwitched}
            serving={state.serving}
            ballActive={ballActive}
            moveActive={inSetup}
            selectedId={selectedId}
            playerTime={playerMinutes}
            onBallTap={handleBallTap}
            onFault={recordFault}
            onMove={(from: Zone, to: Zone) => append({ type: "lineup.move", from, to })}
            onPlayerTap={handlePlayerTap}
            onEmptyTap={(zone: Zone) => {
              if (!selectedId || !inSetup) return;
              append({ type: "lineup.set", zone, playerId: selectedId });
              setSelectedId(null);
            }}
          />

          <div
            data-tour="match-controls"
            className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-2"
          >
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={undo}
                disabled={!lastAction}
                className="btn btn-outline min-h-9 px-2.5 text-[12px]"
              >
                <UndoIcon /> Deshacer
              </button>
              <button
                type="button"
                onClick={() => setHistoryOpen(true)}
                className="btn btn-history min-h-9 px-2.5 text-[12px]"
              >
                <Hourglass size={14} aria-hidden /> Historial
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="btn btn-reset min-h-9 px-2.5 text-[12px]"
              >
                <ResetIcon /> Resetear pista
              </button>
            </div>
            <p className="text-[11px] text-muted">
              {state.status === "live"
                ? `Saca ${state.serving === "us" ? "nosotras" : "el rival"}${
                    serverPlayerId ? ` · #${roster.find((p) => p.id === serverPlayerId)?.number ?? ""}` : ""
                  }`
                : state.status === "set-break"
                  ? `Set ${state.history.length} cerrado · prepara el siguiente`
                  : "Coloca el sexteto inicial"}
            </p>
          </div>
        </section>

        {/* Banquillo / preparación */}
        <aside className="card col-span-12 p-3 lg:col-span-1 lg:max-h-[calc(100dvh-10rem)] lg:overflow-y-auto">
          {inSetup ? (
            <LineupSetup
              title={state.status === "setup" ? "Sexteto inicial" : `Set ${nextSet}`}
              subtitle={
                state.status === "setup"
                  ? "Coloca seis jugadoras y decide el saque inicial."
                  : "Puedes rotar o cambiar el sexteto antes de sacar."
              }
              lineup={state.lineups.us}
              roster={roster}
              serving={serving}
              suggestions={suggestions}
              onChangeServing={setServing}
              onSet={(zone, playerId) => append({ type: "lineup.set", zone, playerId })}
              onStart={startSet}
              selected={selectedId}
              onSelect={setSelectedId}
              startLabel={state.status === "setup" ? "Iniciar partido" : `Empezar set ${nextSet}`}
              onAddPlayers={state.status === "setup" ? onAddPlayers : undefined}
            />
          ) : (
            <Bench
              state={state}
              rules={rules}
              roster={roster}
              events={events}
              playerStats={playerStats}
              serveStats={{
                good: stats.servesGood,
                bad: stats.servesBad,
                aces: stats.aces,
              }}
              selectedId={selectedId}
              onSelect={setSelectedId}
              onSubstitute={substitute}
            />
          )}
        </aside>
      </div>

      {historyOpen && (
        <HistoryDrawer
          events={events}
          roster={roster}
          onClose={() => setHistoryOpen(false)}
          onUndo={undo}
          canUndo={Boolean(lastAction)}
        />
      )}

      {alertVisible && (
        <SetWonAlert
          setNumber={state.currentSet}
          score={alertScore}
          target={setRule.points}
          stillWon={alertStillWon}
          onAdjust={adjustDraft}
          onEndSet={closeSetFromAlert}
          onDismiss={followFromAlert}
        />
      )}

      {confirmEnd && (
        <ConfirmEnd
          onCancel={() => setConfirmEnd(false)}
          onConfirm={() => {
            append({ type: "match.end" });
            setConfirmEnd(false);
          }}
        />
      )}

      {swapConfirm && (() => {
        const a = roster.find((p) => p.id === swapConfirm.a);
        const b = roster.find((p) => p.id === swapConfirm.b);
        const za = playerZone(swapConfirm.a);
        const zb = playerZone(swapConfirm.b);
        return (
          <div
            className="fixed inset-0 z-50 grid place-items-center bg-ink/45 p-4 backdrop-blur-sm"
            onMouseDown={(event) => {
              if (event.target === event.currentTarget) cancelSwap();
            }}
          >
            <section
              role="dialog"
              aria-modal="true"
              aria-label="Confirmar cambio de posición"
              className="card animate-pop w-full max-w-md p-5"
            >
              <p className="eyebrow">Ajustar sexteto</p>
              <h3 className="mt-0.5 font-display text-[20px] font-bold text-ink">
                ¿Intercambiar posiciones?
              </h3>
              <p className="mt-1 text-[11px] leading-snug text-muted">
                Corrige la colocación del sexteto sin cambiar quién está en pista ni el
                marcador. El intercambio queda en el historial y se puede deshacer.
              </p>
              <div className="mt-4 grid grid-cols-[1fr_auto_1fr] items-center gap-2">
                <div className="rounded-md border border-line bg-surface-2 p-3 text-center">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-muted">
                    Z{za ?? "?"}
                  </p>
                  <p className="mt-1 font-display text-[15px] font-bold leading-tight text-ink">
                    {a?.name ?? "—"}
                  </p>
                  <p className="mt-0.5 font-mono text-[11px] text-muted">
                    {a ? `#${a.number}` : ""}
                  </p>
                </div>
                <span className="font-display text-[18px] font-bold text-muted" aria-hidden>
                  ↔
                </span>
                <div className="rounded-md border border-line bg-surface-2 p-3 text-center">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-muted">
                    Z{zb ?? "?"}
                  </p>
                  <p className="mt-1 font-display text-[15px] font-bold leading-tight text-ink">
                    {b?.name ?? "—"}
                  </p>
                  <p className="mt-0.5 font-mono text-[11px] text-muted">
                    {b ? `#${b.number}` : ""}
                  </p>
                </div>
              </div>
              <div className="mt-4 flex gap-2 border-t border-line pt-3">
                <button type="button" onClick={cancelSwap} className="btn btn-outline flex-1">
                  Cancelar
                </button>
                <button type="button" onClick={confirmSwap} className="btn btn-primary flex-[1.4]">
                  Intercambiar posiciones
                </button>
              </div>
            </section>
          </div>
        );
      })()}

      {confirmReset && (
        <ConfirmReset
          persisted={Boolean(matchId)}
          onCancel={() => setConfirmReset(false)}
          onConfirm={resetCourt}
        />
      )}

      {technicalOpen && (
        <TechnicalFaultModal
          onClose={() => setTechnicalOpen(false)}
          onConfirm={recordTechnical}
        />
      )}

      {timeoutOpen && (
        <TimeoutModal
          timeouts={state.timeouts}
          onClose={() => setTimeoutOpen(false)}
          onConfirm={(side) => {
            append({ type: "timeout", side });
            setToast(`Tiempo muerto ${side === "us" ? "nuestro" : "del rival"} registrado`);
            setTimeoutOpen(false);
          }}
        />
      )}

      {toast && (
        <div className="pointer-events-none fixed left-1/2 top-20 z-40 -translate-x-1/2 animate-rise">
          <div className="rounded-full border border-line bg-surface px-4 py-2 text-[13px] text-ink shadow-lg">
            {toast}
          </div>
        </div>
      )}
    </div>
  );
}

function TimeoutModal({
  timeouts,
  onClose,
  onConfirm,
}: {
  timeouts: { us: number; them: number };
  onClose: () => void;
  onConfirm: (side: Side) => void;
}) {
  const [side, setSide] = useState<Side>("us");

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-ink/45 p-4 backdrop-blur-sm"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-label="Registrar tiempo muerto"
        className="card animate-pop w-full max-w-sm p-5"
      >
        <header className="flex items-start justify-between gap-3">
          <div>
            <p className="eyebrow">Acta</p>
            <h2 className="mt-0.5 font-display text-[20px] font-bold text-ink">
              Tiempo muerto
            </h2>
            <p className="text-[11px] leading-snug text-muted">
              Indica qué equipo lo solicita. Quedará registrado en el historial del partido.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="grid h-8 w-8 place-items-center rounded-full text-muted hover:bg-surface-3 hover:text-ink"
            aria-label="Cerrar"
          >
            ✕
          </button>
        </header>

        <div className="mt-4">
          <p className="mb-1.5 text-[11px] font-semibold text-ink">Equipo que lo pide</p>
          <div className="grid grid-cols-2 gap-1.5 rounded-md border border-line bg-surface-3 p-1">
            <button
              type="button"
              onClick={() => setSide("us")}
              className={cn(
                "min-h-10 rounded-[6px] text-[12px] font-semibold transition-colors",
                side === "us" ? "bg-plum text-white" : "text-muted hover:bg-surface-4",
              )}
            >
              Nosotras
              <span className="ml-1 font-mono text-[10px] opacity-80">({timeouts.us})</span>
            </button>
            <button
              type="button"
              onClick={() => setSide("them")}
              className={cn(
                "min-h-10 rounded-[6px] text-[12px] font-semibold transition-colors",
                side === "them" ? "bg-brick text-white" : "text-muted hover:bg-surface-4",
              )}
            >
              Rival
              <span className="ml-1 font-mono text-[10px] opacity-80">({timeouts.them})</span>
            </button>
          </div>
        </div>

        <div className="mt-4 flex gap-2 border-t border-line pt-3">
          <button type="button" onClick={onClose} className="btn btn-outline flex-1">
            Cancelar
          </button>
          <button
            type="button"
            onClick={() => onConfirm(side)}
            className="btn btn-primary flex-[1.4]"
          >
            Registrar tiempo muerto
          </button>
        </div>
      </section>
    </div>
  );
}

function ConfirmEnd({ onCancel, onConfirm }: { onCancel: () => void; onConfirm: () => void }) {
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-ink/40 p-4 backdrop-blur-sm">
      <div className="card animate-pop w-full max-w-sm p-5">
        <h3 className="font-display text-lg font-semibold text-ink">¿Finalizar el partido?</h3>
        <p className="mt-1 text-[13px] text-muted">
          Se cerrará el set en juego y se guardarán todas las estadísticas. Podrás reabrirlo con
          Deshacer.
        </p>
        <div className="mt-4 flex gap-2">
          <button className="btn btn-outline flex-1" onClick={onCancel}>
            Cancelar
          </button>
          <button className="btn btn-danger flex-1" onClick={onConfirm}>
            Finalizar partido
          </button>
        </div>
      </div>
    </div>
  );
}

function ConfirmReset({
  persisted,
  onCancel,
  onConfirm,
}: {
  persisted: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-ink/40 p-4 backdrop-blur-sm">
      <div className="card animate-pop w-full max-w-sm p-5">
        <h3 className="font-display text-lg font-semibold text-ink">¿Resetear la pista?</h3>
        <p className="mt-1 text-[13px] text-muted">
          Se pondrán a cero el marcador, los sets, los cambios y el historial de este partido. Las
          jugadoras convocadas se mantienen para volver a colocarlas en el sexteto.
        </p>
        {persisted && (
          <p className="mt-2 text-[11px] text-brick">
            También se borrará el historial guardado en el servidor.
          </p>
        )}
        <div className="mt-4 flex gap-2">
          <button className="btn btn-outline flex-1" onClick={onCancel}>
            Cancelar
          </button>
          <button className="btn btn-danger flex-1" onClick={onConfirm}>
            Resetear pista
          </button>
        </div>
      </div>
    </div>
  );
}

function ResetIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M3 12a9 9 0 1 0 3-6.7" />
      <path d="M3 4v5h5" />
    </svg>
  );
}

function UndoIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
      <path d="M9 14 4 9l5-5" />
      <path d="M4 9h11a5 5 0 0 1 0 10h-3" />
    </svg>
  );
}

export type { MatchEvent };
