"use client";

import { useMemo, useState } from "react";
import { validateSubstitution } from "@/lib/domain/engine";
import type { MatchEvent, MatchState } from "@/lib/domain/types";
import type { RulesProfile } from "@/lib/domain/rules";
import type { RosterPlayer } from "@/lib/domain/roster";
import type { PlayerStats } from "@/lib/domain/stats";
import { describeEvent } from "@/lib/domain/describe";
import { formatClock } from "@/lib/utils";
import { cn } from "@/lib/utils";

interface BenchProps {
  state: MatchState;
  rules: RulesProfile;
  roster: RosterPlayer[];
  events: MatchEvent[];
  playerStats: Record<string, PlayerStats>;
  serveStats: { good: number; bad: number; aces: number };
  onSubstitute: (outId: string, inId: string) => void;
  /** Selección compartida con la pista. */
  selectedId: string | null;
  onSelect: (id: string | null) => void;
}

/**
 * Cambios en cualquier orden:
 *  - tocar jugadora en pista → tocar suplente
 *  - tocar suplente → tocar jugadora en pista
 * Regla 15.6: la suplente solo puede volver a salir por su titular.
 */
export function Bench({
  state,
  rules,
  roster,
  events,
  playerStats,
  serveStats,
  onSubstitute,
  selectedId,
  onSelect,
}: BenchProps) {
  const [inFirst, setInFirst] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const onCourt = useMemo(
    () => new Set(Object.values(state.lineups.us).filter(Boolean) as string[]),
    [state.lineups.us],
  );

  const tracker = state.subs[state.currentSet];
  const subsUsed = tracker?.count ?? 0;

  const selectedOnCourt = selectedId ? onCourt.has(selectedId) : false;

  /** Pareja de un cambio previo en el set: solo esa jugadora puede entrar/salir. */
  const forcedPartner = (id: string | null): string | null => {
    if (!id) return null;
    const pair = tracker?.pairs.find((p) => p.outId === id || p.inId === id);
    if (!pair) return null;
    const other = pair.outId === id ? pair.inId : pair.outId;
    const onCourtNow = onCourt.has(id);
    if (onCourtNow && !onCourt.has(other)) return other;
    if (!onCourtNow && onCourt.has(other)) return other;
    return null;
  };

  // Si se toca una jugadora con cambio previo, la pareja queda fijada por reglamento.
  const forcedIn = selectedOnCourt ? forcedPartner(selectedId) : null;
  const forcedOut = !selectedOnCourt && inFirst ? forcedPartner(inFirst) : null;

  const pendingOut = forcedOut ?? (selectedOnCourt ? selectedId : null);
  const pendingIn =
    forcedIn ?? inFirst ?? (selectedId && !selectedOnCourt ? selectedId : null);

  const bench = roster.filter((p) => !onCourt.has(p.id));
  const player = (id: string | null) => roster.find((p) => p.id === id);

  const nameOf = (id?: string | null) => {
    const p = id ? roster.find((x) => x.id === id) : undefined;
    return p ? `#${p.number} ${p.name}` : "—";
  };

  const locks = useMemo(() => {
    const pairs = tracker?.pairs ?? [];
    const seen = new Set<string>();
    const list: { a: string; b: string }[] = [];
    for (const p of pairs) {
      const key = [p.outId, p.inId].sort().join("|");
      if (seen.has(key)) continue;
      seen.add(key);
      list.push({ a: p.outId, b: p.inId });
    }
    return list;
  }, [tracker]);

  const recent = useMemo(() => {
    const voided = new Set(
      events.filter((e) => e.type === "void").map((e) => (e as { targetId: string }).targetId),
    );
    return events
      .filter((e) => e.type !== "void" && !voided.has(e.id))
      .slice(-5)
      .reverse()
      .map((e) => ({ id: e.id, text: describeEvent(e, nameOf) }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [events, roster]);

  /** Pareja cerrada de una jugadora: con quién debe volver a cambiar. */
  function lockedPartner(id: string): string | null {
    if (!tracker) return null;
    // Suplente que entró → solo puede salir por su titular.
    const asIn = tracker.pairs.find((p) => p.inId === id);
    if (asIn) return asIn.outId;
    // Titular que salió → solo puede volver por su suplente.
    const asOut = tracker.pairs.find((p) => p.outId === id);
    if (asOut && (tracker.exits[id] ?? 0) >= 1) return asOut.inId;
    return null;
  }

  function pickBench(id: string) {
    setError(null);
    if (pendingOut) {
      const check = validateSubstitution(
        state,
        rules,
        roster.map((p) => p.id),
        pendingOut,
        id,
      );
      if (check.ok) {
        setInFirst(id);
        return;
      }
      setError(check.reason);
      return;
    }
    setInFirst((prev) => (prev === id ? null : id));
    onSelect(null);
  }

  function reset() {
    setInFirst(null);
    onSelect(null);
  }

  function confirm() {
    if (!pendingOut || !pendingIn) return;
    onSubstitute(pendingOut, pendingIn);
    reset();
  }

  return (
    <div className="flex h-full flex-col gap-3">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 className="font-display text-[17px] font-semibold text-ink">Banquillo y cambios</h2>
          <p className="text-[11px] text-muted">
            {state.status === "live"
              ? "Toca jugadora en pista y suplente (en cualquier orden)"
              : "Inicia el set para poder cambiar"}
          </p>
        </div>
        <span className="badge badge-neutral shrink-0">
          {subsUsed} {subsUsed === 1 ? "cambio" : "cambios"} en set
        </span>
      </div>

      {error && (
        <div className="animate-rise rounded-md border border-brick bg-brick-soft px-3 py-2 text-[12px] text-brick-ink">
          {error}
        </div>
      )}

      {(pendingOut || pendingIn) && !(pendingOut && pendingIn) && (
        <div className="animate-rise rounded-md border border-plum bg-plum-soft px-3 py-2 text-[12px] text-plum-ink">
          {pendingOut ? (
            <>
              Sale <strong>{player(pendingOut)?.name}</strong>. Toca quién entra.
            </>
          ) : (
            <>
              Entra <strong>{player(pendingIn)?.name}</strong>. Toca a quién sustituye.
            </>
          )}
        </div>
      )}

      {pendingOut && pendingIn && (
        <div className="animate-rise space-y-2 rounded-md border border-green bg-green-soft/60 p-3">
          <p className="text-[12px] text-green-ink">
            <strong>{player(pendingIn)?.name}</strong> entra por{" "}
            <strong>{player(pendingOut)?.name}</strong>
          </p>
          <div className="flex gap-2">
            <button
              type="button"
              className="btn btn-secondary h-10 flex-1 text-[13px]"
              onClick={confirm}
            >
              Confirmar cambio
            </button>
            <button type="button" className="btn btn-outline h-10 px-3 text-[13px]" onClick={reset}>
              Cancelar
            </button>
          </div>
        </div>
      )}

      <div className="min-h-0 flex flex-1 flex-col gap-3 overflow-y-auto pr-0.5">
        {/* Suplentes en dos columnas */}
        <ul className="grid gap-1.5 sm:grid-cols-2">
          {bench.length === 0 && (
            <li className="rounded-md border border-dashed border-line px-3 py-4 text-center text-[12px] text-muted sm:col-span-2">
              Todo el equipo está en pista.
            </li>
          )}
          {bench.map((p) => {
            const active = pendingIn === p.id;
            const partner = lockedPartner(p.id);
            const time = playerStats[p.id]?.timeOnCourtMs ?? 0;
            return (
              <li key={p.id}>
                <button
                  type="button"
                  onClick={() => pickBench(p.id)}
                  className={cn(
                    "flex w-full items-center gap-2 rounded-md border px-2 py-1.5 text-left transition-colors",
                    active
                      ? "border-plum bg-plum-soft"
                      : "border-line bg-surface-2 hover:bg-surface-3",
                  )}
                >
                  <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-plum font-mono text-[12px] font-semibold text-white">
                    {p.number}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center justify-between gap-1">
                      <span className="truncate text-[12px] font-semibold text-ink">{p.name}</span>
                      <span className="tnum shrink-0 font-mono text-[10px] text-muted">
                        {formatClock(time)}
                      </span>
                    </span>
                    <span
                      className={cn(
                        "badge mt-0.5 px-1.5 py-0 text-[9px]",
                        partner ? "badge-brick" : "badge-neutral",
                      )}
                    >
                      {partner ? `Solo ↔ #${player(partner)?.number ?? "?"}` : "Disponible"}
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>

        {/* Parejas de cambio cerradas en el set */}
        <div className="rounded-md border border-line bg-surface-2 p-2.5">
          <p className="mb-1.5 text-[11px] font-semibold text-ink">
            Parejas de cambio cerradas (set actual)
          </p>
          <div className="flex flex-wrap gap-1">
            {locks.length === 0 ? (
              <span className="text-[11px] text-muted">Ningún cambio registrado en este set.</span>
            ) : (
              locks.map((l) => (
                <span key={`${l.a}-${l.b}`} className="badge badge-neutral font-mono">
                  #{player(l.a)?.number ?? "?"} ↔ #{player(l.b)?.number ?? "?"}
                </span>
              ))
            )}
          </div>
        </div>

        {/* Resumen de saques del partido */}
        <div className="rounded-md border border-line bg-surface-2 p-2.5">
          <p className="mb-1.5 text-[11px] font-semibold text-ink">Resumen de saques</p>
          <div className="flex flex-wrap gap-1.5">
            <span className="badge badge-green">
              Buenos: <span className="tnum font-mono">{serveStats.good}</span>
            </span>
            <span className="badge badge-brick">
              Malos: <span className="tnum font-mono">{serveStats.bad}</span>
            </span>
            <span className="badge badge-plum">
              Directos: <span className="tnum font-mono">{serveStats.aces}</span>
            </span>
          </div>
        </div>

        {/* Últimas acciones */}
        <div className="flex min-h-0 flex-1 flex-col gap-1 border-t border-line pt-2">
          <p className="text-[11px] font-semibold text-ink">Últimas acciones</p>
          <ul className="max-h-40 overflow-y-auto">
            {recent.length === 0 && (
              <li className="py-2 text-[11px] text-muted">Sin acciones todavía.</li>
            )}
            {recent.map((r) => (
              <li
                key={r.id}
                className="border-b border-line/60 py-1.5 text-[11px] leading-snug text-muted last:border-0"
              >
                {r.text}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
