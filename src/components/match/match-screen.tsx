"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useMatch } from "@/hooks/use-match";
import { useNow } from "@/hooks/use-now";
import { getRules } from "@/lib/domain/rules";
import type { MatchEvent, RallyPayload, Side, Zone } from "@/lib/domain/types";
import { countLineups, computeStats } from "@/lib/domain/stats";
import { validateSubstitution } from "@/lib/domain/engine";
import { landingFromTap, opposite, serveQuality, winnerFromTap } from "@/lib/domain/serve";
import { saveMatchEvents } from "@/lib/local/store";
import { pushToServer } from "@/lib/local/sync";
import type { RosterPlayer } from "@/lib/domain/roster";
import { Court, type CourtTapEvent } from "./court";
import { Scoreboard } from "./scoreboard";
import { Bench } from "./bench";
import { CourtToolbar } from "./court-toolbar";
import { LineupSetup } from "./lineup-setup";
import { HistoryDrawer } from "./history-drawer";
import { MatchResult } from "./match-result";

interface MatchScreenProps {
  teamName: string;
  rivalName: string;
  roster: RosterPlayer[];
  rulesId: string;
  storageKey: string;
  matchId?: string;
  initialEvents?: MatchEvent[];
  venue?: "home" | "away";
  onExit: () => void;
  onNewMatch?: () => void;
}

export function MatchScreen({
  teamName,
  rivalName,
  roster,
  rulesId,
  storageKey,
  matchId,
  initialEvents,
  venue = "home",
  onExit,
  onNewMatch,
}: MatchScreenProps) {
  const rules = useMemo(() => getRules(rulesId), [rulesId]);
  const { events, state, append, appendMany, undo, lastAction, hydrated } = useMatch({
    storageKey,
    rules,
    initialEvents,
  });
  const now = useNow(state.status === "live");

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [serving, setServing] = useState<Side>("us");
  const [aceMode, setAceMode] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [confirmEnd, setConfirmEnd] = useState(false);

  const nextSet = state.history.length + 1;
  const inSetup = state.status === "setup" || state.status === "set-break";

  // Persistencia offline: cada evento se guarda en el almacén local.
  useEffect(() => {
    if (!matchId || !hydrated) return;
    const status =
      state.status === "finished" ? "finished" : state.status === "setup" ? "setup" : "live";
    saveMatchEvents(matchId, events, status);
  }, [matchId, events, hydrated, state.status]);

  // Al cerrar el partido, se intenta subir a Postgres en segundo plano.
  useEffect(() => {
    if (state.status !== "finished" || !hydrated) return;
    void pushToServer();
  }, [state.status, hydrated]);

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

  const substitute = useCallback(
    (outId: string, inId: string) => {
      const check = validateSubstitution(
        state,
        rules,
        roster.map((p) => p.id),
        outId,
        inId,
      );
      if (!check.ok) {
        setToast(check.reason);
        return;
      }
      append({ type: "substitution", outId, inId, position: check.position });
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
      const ace =
        server === "us" && aceMode && quality === "good" && landing === "opponent-court";

      const cause: RallyPayload["cause"] =
        winner === server ? (ace ? "ace" : "attack") : quality === "bad" ? "serve-error" : "error";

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
                ace,
              }
            : undefined,
      };

      append({ type: "rally", rally });
      setAceMode(false);
    },
    [aceMode, append, state.lineups.us, state.serving, state.status],
  );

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
        venue={venue}
        onAdjust={(side, delta) => append({ type: "score.adjust", side, delta })}
        onEndSet={() => append({ type: "set.end" })}
        onSwitchCourt={() => append({ type: "court.switch" })}
        onEndMatch={() => setConfirmEnd(true)}
        onExit={onExit}
      />

      <div className="mt-3 grid grid-cols-12 items-stretch gap-3">
        {/* Pista */}
        <section
          aria-label="Pista interactiva de voleibol"
          className="card col-span-12 flex flex-col gap-3 p-3 lg:col-span-8"
        >          <CourtToolbar
            state={state}
            serving={state.serving}
            aceMode={aceMode}
            stats={{
              good: stats.servesGood,
              bad: stats.servesBad,
              aces: stats.aces,
            }}
            onRotate={(side) => append({ type: "rotation", side })}
            onSetServing={(side) => append({ type: "serve.set", side })}
            onToggleAce={() => setAceMode((v) => !v)}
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
            onMove={(from: Zone, to: Zone) => append({ type: "lineup.move", from, to })}
            onPlayerTap={(id) => setSelectedId((prev) => (prev === id ? null : id))}
            onEmptyTap={(zone: Zone) => {
              if (!selectedId || !inSetup) return;
              append({ type: "lineup.set", zone, playerId: selectedId });
              setSelectedId(null);
            }}
          />

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-2">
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
                className="btn btn-ghost min-h-9 px-2.5 text-[12px]"
              >
                Historial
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
        <aside className="card col-span-12 p-3 lg:col-span-4 lg:max-h-[calc(100dvh-10rem)] lg:overflow-y-auto">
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
            />
          ) : (
            <Bench
              state={state}
              rules={rules}
              roster={roster}
              events={events}
              playerStats={playerStats}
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

      {confirmEnd && (
        <ConfirmEnd
          onCancel={() => setConfirmEnd(false)}
          onConfirm={() => {
            append({ type: "match.end" });
            setConfirmEnd(false);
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

function UndoIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
      <path d="M9 14 4 9l5-5" />
      <path d="M4 9h11a5 5 0 0 1 0 10h-3" />
    </svg>
  );
}

export type { MatchEvent };
