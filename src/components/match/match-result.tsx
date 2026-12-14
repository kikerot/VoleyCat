"use client";

import { useMemo } from "react";
import { computeStats } from "@/lib/domain/stats";
import type { MatchEvent, MatchState } from "@/lib/domain/types";
import type { RulesProfile } from "@/lib/domain/rules";
import type { RosterPlayer } from "@/lib/domain/roster";
import { cn, formatClock } from "@/lib/utils";

interface MatchResultProps {
  state: MatchState;
  rules: RulesProfile;
  events: MatchEvent[];
  roster: RosterPlayer[];
  teamName: string;
  rivalName: string;
  now: number;
  onExit: () => void;
  onReopen: () => void;
  onReset: () => void;
  /** Texto del botón de salida (p. ej. "Volver a pista rápida"). */
  exitLabel?: string;
  /** Aviso bajo la cabecera (partidos sin cuenta, importados…). */
  note?: string;
  /** Exportación a Excel; solo la pista rápida la ofrece. */
  onExport?: () => void;
  /** Deja hueco al logo flotante del menú. */
  reserveBrandSpace?: boolean;
}

export function MatchResult({
  state,
  rules,
  events,
  roster,
  teamName,
  rivalName,
  now,
  onExit,
  onReopen,
  onReset,
  exitLabel = "Volver a partidos",
  note,
  onExport,
  reserveBrandSpace,
}: MatchResultProps) {
  const stats = useMemo(() => computeStats(events, rules, now), [events, rules, now]);
  const byId = useMemo(() => new Map(roster.map((p) => [p.id, p])), [roster]);
  const won = state.setsWon.us > state.setsWon.them;

  return (
    <div className="mx-auto flex w-full max-w-[1100px] flex-col gap-4 px-4 py-5">
      <div className={cn("flex items-center justify-between", reserveBrandSpace && "pl-12")}>
        <button className="btn btn-outline h-10 px-3 text-[12px]" onClick={onExit}>
          ← {exitLabel}
        </button>
        <div className="flex flex-wrap justify-end gap-2">
          <button className="btn btn-outline h-10 px-3 text-[12px]" onClick={onReopen}>
            Reabrir
          </button>
          {onExport && (
            <button className="btn btn-soft h-10 px-3 text-[12px]" onClick={onExport}>
              Exportar a Excel
            </button>
          )}
          <button className="btn btn-primary h-10 px-3 text-[12px]" onClick={onReset}>
            Nuevo partido
          </button>
        </div>
      </div>

      {note && (
        <p className="rounded-md border border-plum/30 bg-plum-soft px-3 py-2 text-[12px] leading-snug text-plum-ink">
          {note}
        </p>
      )}

      <header className="card overflow-hidden">
        <div className={cn("h-1.5 w-full", won ? "bg-green" : "bg-brick")} />
        <div className="p-5 text-center">
          <p className="eyebrow">{won ? "Victoria" : "Derrota"}</p>
          <h1 className="mt-1 font-display text-[26px] font-bold text-ink">{teamName}</h1>
          <p className="text-[12px] text-muted">vs {rivalName}</p>
          <div className="mt-4 flex items-center justify-center gap-6">
            <span className="tnum font-mono text-[56px] font-bold leading-none text-plum">
              {state.setsWon.us}
            </span>
            <span className="text-2xl text-muted">–</span>
            <span className="tnum font-mono text-[56px] font-bold leading-none text-brick">
              {state.setsWon.them}
            </span>
          </div>
          <p className="mt-3 text-[12px] text-muted">
            {state.matchStartedAt && state.matchEndedAt
              ? `Duración total ${formatClock(state.matchEndedAt - state.matchStartedAt)}`
              : `Duración ${formatClock(stats.totalDurationMs)}`}
          </p>
        </div>
      </header>

      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Kpi label="Puntos" value={stats.totalPoints} />
        <Kpi
          label="Saques buenos"
          value={`${stats.servesGood}/${stats.servesTotal}`}
          tone="green"
        />
        <Kpi label="Saques malos" value={stats.servesBad} tone="brick" />
        <Kpi label="Directos" value={stats.aces} tone="plum" />
      </section>

      <section className="card p-4">
        <h2 className="font-display text-[15px] font-semibold text-ink">Sets</h2>
        <div className="mt-2 overflow-hidden rounded-md border border-line">
          <table className="table">
            <thead>
              <tr>
                <th>Set</th>
                <th className="text-center">{teamName}</th>
                <th className="text-center">{rivalName}</th>
                <th className="text-right">Duración</th>
              </tr>
            </thead>
            <tbody>
              {state.history.map((s) => (
                <tr key={s.number}>
                  <td className="font-mono text-muted">{s.number}</td>
                  <td
                    className={cn(
                      "tnum text-center font-mono font-bold",
                      s.winner === "us" ? "text-green" : "text-ink",
                    )}
                  >
                    {s.ourScore}
                  </td>
                  <td
                    className={cn(
                      "tnum text-center font-mono font-bold",
                      s.winner === "them" ? "text-brick" : "text-ink",
                    )}
                  >
                    {s.theirScore}
                  </td>
                  <td className="tnum text-right font-mono text-[12px] text-muted">
                    {formatClock(s.durationMs)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="card p-4">
        <h2 className="font-display text-[15px] font-semibold text-ink">Jugadoras</h2>
        <p className="mb-3 text-[11px] text-muted">
          Ordenadas por tiempo en pista. Los tiempos se calculan solos desde los cambios.
        </p>
        <div className="overflow-x-auto rounded-md border border-line">
          <table className="table min-w-[560px]">
            <thead>
              <tr>
                <th>#</th>
                <th>Jugadora</th>
                <th className="text-center">Sets</th>
                <th className="text-center">Titular</th>
                <th className="text-right">Tiempo</th>
                <th className="text-center">Pts</th>
                <th className="text-center">Saque +/−</th>
              </tr>
            </thead>
            <tbody>
              {stats.players.map((p) => {
                const player = byId.get(p.playerId);
                if (!player) return null;
                return (
                  <tr key={p.playerId}>
                    <td className="font-mono font-semibold text-plum">#{player.number}</td>
                    <td className="text-ink">{player.name}</td>
                    <td className="tnum text-center font-mono">{p.setsPlayed}</td>
                    <td className="tnum text-center font-mono">{p.setsStarted}</td>
                    <td className="tnum text-right font-mono font-semibold text-ink">
                      {formatClock(p.timeOnCourtMs)}
                    </td>
                    <td className="tnum text-center font-mono font-semibold text-plum">{p.points}</td>
                    <td className="text-center font-mono text-[12px]">
                      <span className="text-green">{p.servesGood}</span>
                      <span className="text-muted">/</span>
                      <span className="text-brick">{p.servesBad}</span>
                    </td>
                  </tr>
                );
              })}
              {stats.players.length === 0 && (
                <tr>
                  <td colSpan={7} className="py-6 text-center text-muted">
                    Sin datos de jugadoras.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {stats.lineups.length > 0 && (
        <section className="card p-4">
          <h2 className="mb-3 font-display text-[15px] font-semibold text-ink">
            Sextetos iniciales
          </h2>
          <ul className="space-y-2">
            {stats.lineups.slice(0, 3).map((l, i) => (
              <li
                key={l.signature}
                className={cn(
                  "flex flex-wrap items-center gap-2 rounded-md border px-3 py-2",
                  i === 0 ? "border-green bg-green-soft/40" : "border-line bg-surface-2",
                )}
              >
                <span className="badge badge-neutral font-mono">{l.count}×</span>
                {[1, 2, 3, 4, 5, 6].map((z) => {
                  const id = l.zones[z as 1];
                  const p = byId.get(id ?? "");
                  return (
                    <span
                      key={z}
                      className="rounded bg-surface px-1.5 py-0.5 font-mono text-[11px] text-ink ring-1 ring-line"
                    >
                      {p ? `#${p.number}` : "–"}
                    </span>
                  );
                })}
                {i === 0 && (
                  <span className="ml-auto text-[10px] font-semibold uppercase tracking-wider text-green">
                    más repetido
                  </span>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

function Kpi({
  label,
  value,
  tone,
}: {
  label: string;
  value: string | number;
  tone?: "green" | "brick" | "plum";
}) {
  return (
    <div className="card p-4">
      <p className="eyebrow">{label}</p>
      <p
        className={cn(
          "tnum mt-1 font-mono text-[26px] font-bold",
          tone === "green" && "text-green",
          tone === "brick" && "text-brick",
          tone === "plum" && "text-plum",
          !tone && "text-ink",
        )}
      >
        {value}
      </p>
    </div>
  );
}
