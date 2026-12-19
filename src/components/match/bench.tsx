"use client";

import { useEffect, useMemo, useState } from "react";
import { validateSubstitution } from "@/lib/domain/engine";
import type { MatchEvent, MatchState, Zone } from "@/lib/domain/types";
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
  onSubstitute: (outId: string, inId: string, force?: boolean) => void;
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

  const onCourt = useMemo(
    () => new Set(Object.values(state.lineups.us).filter(Boolean) as string[]),
    [state.lineups.us],
  );

  const tracker = state.subs[state.currentSet];
  const subsUsed = tracker?.count ?? 0;

  const selectedOnCourt = selectedId ? onCourt.has(selectedId) : false;

  const pendingOut = selectedOnCourt ? selectedId : null;
  const pendingIn =
    inFirst ?? (selectedId && !selectedOnCourt ? selectedId : null);

  const bench = roster.filter((p) => !onCourt.has(p.id));
  const player = (id: string | null) => roster.find((p) => p.id === id);
  const outZone = pendingOut
    ? (([1, 2, 3, 4, 5, 6] as Zone[]).find((z) => state.lineups.us[z] === pendingOut) ?? null)
    : null;
  const subCheck =
    pendingOut && pendingIn
      ? validateSubstitution(
          state,
          rules,
          roster.map((p) => p.id),
          pendingOut,
          pendingIn,
        )
      : null;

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
    if (pendingOut) {
      setInFirst(id);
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
    onSubstitute(pendingOut, pendingIn, Boolean(subCheck && !subCheck.ok));
    reset();
  }

  useEffect(() => {
    if (!pendingOut || !pendingIn) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setInFirst(null);
        onSelect(null);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [pendingOut, pendingIn, onSelect]);

  return (
    <div className="flex h-full flex-col gap-3">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 className="font-display text-[17px] font-semibold text-ink">Banquillo y cambios</h2>
          <p className="text-[11px] text-muted">
            {state.status === "live"
              ? "Toca una jugadora de pista y una del banquillo para cambiarla, o dos de pista para intercambiar posiciones"
              : "Inicia el set para poder cambiar"}
          </p>
        </div>
        <span className="badge badge-neutral shrink-0">
          {subsUsed} {subsUsed === 1 ? "cambio" : "cambios"} en set
        </span>
      </div>

      {(pendingOut || pendingIn) && !(pendingOut && pendingIn) && (
        <div className="animate-rise rounded-md border border-plum bg-plum-soft px-3 py-2 text-[12px] text-plum-ink">
          {pendingOut ? (
            <>
              Sale <strong>{player(pendingOut)?.name}</strong>. Toca quién entra o otra jugadora
              de la pista para intercambiar posición.
            </>
          ) : (
            <>
              Entra <strong>{player(pendingIn)?.name}</strong>. Toca a quién sustituye.
            </>
          )}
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

      {pendingOut && pendingIn && (
        <div
          className="fixed inset-0 z-50 grid place-items-center bg-ink/45 p-4 backdrop-blur-sm"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) reset();
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-label="Confirmar cambio de jugadora"
            className="card w-full max-w-md p-5"
          >
            <p className="eyebrow">Cambio de jugadora</p>
            <h3 className="mt-0.5 font-display text-[20px] font-bold text-ink">
              ¿Confirmar cambio?
            </h3>
            <div className="mt-4 grid grid-cols-[1fr_auto_1fr] items-center gap-2">
              <div className="rounded-md border border-brick/30 bg-brick-soft/40 p-3 text-center">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-brick-ink">
                  Sale
                </p>
                <p className="mt-1 font-display text-[15px] font-bold leading-tight text-ink">
                  {player(pendingOut)?.name}
                </p>
                <p className="mt-0.5 font-mono text-[11px] text-muted">
                  {player(pendingOut)?.number !== undefined
                    ? `#${player(pendingOut)?.number} · Z${outZone ?? "?"}`
                    : `Z${outZone ?? "?"}`}
                </p>
              </div>
              <span className="font-display text-[18px] font-bold text-muted" aria-hidden>
                →
              </span>
              <div className="rounded-md border border-green/40 bg-green-soft/60 p-3 text-center">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-green-ink">
                  Entra
                </p>
                <p className="mt-1 font-display text-[15px] font-bold leading-tight text-ink">
                  {player(pendingIn)?.name}
                </p>
                <p className="mt-0.5 font-mono text-[11px] text-muted">
                  #{player(pendingIn)?.number} · Banquillo
                </p>
              </div>
            </div>

            {subCheck && !subCheck.ok && (
              <p className="mt-3 rounded-md border border-brick bg-brick-soft px-3 py-2 text-[11px] leading-snug text-brick-ink">
                <strong>Aviso:</strong> {subCheck.reason} Puedes registrarlo igualmente si
                necesitas corregir la pista.
              </p>
            )}

            <p className="mt-3 text-[11px] leading-snug text-muted">
              La jugadora que entra ocupará la posición de la que sale y el cambio quedará
              registrado en el acta y las estadísticas.
            </p>

            <div className="mt-4 flex gap-2 border-t border-line pt-3">
              <button type="button" onClick={reset} className="btn btn-outline flex-1">
                Cancelar
              </button>
              <button
                type="button"
                onClick={confirm}
                className="btn btn-primary flex-[1.4]"
              >
                {subCheck && !subCheck.ok ? "Cambiar igualmente" : "Confirmar cambio"}
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
