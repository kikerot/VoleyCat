"use client";

import { useMemo } from "react";
import { useDb } from "@/lib/local/store";
import { computeStats } from "@/lib/domain/stats";
import { getRules } from "@/lib/domain/rules";
import { formatClock } from "@/lib/utils";

interface Aggregate {
  playerId: string;
  setsPlayed: number;
  setsStarted: number;
  timeOnCourtMs: number;
  points: number;
  servesGood: number;
  servesBad: number;
  servesTotal: number;
  aces: number;
}

export default function StatsPage() {
  const db = useDb();
  const roster = db.players;

  const data = useMemo(() => {
    const acc = new Map<string, Aggregate>();
    const lineups = new Map<string, { zones: Record<number, string | null>; count: number }>();
    let sets = 0;

    for (const match of db.matches) {
      if (match.status !== "finished" || match.events.length === 0) continue;
      const stats = computeStats(match.events, getRules(match.rulesId));
      sets += stats.sets.length;

      for (const p of stats.players) {
        const cur =
          acc.get(p.playerId) ??
          ({
            playerId: p.playerId,
            setsPlayed: 0,
            setsStarted: 0,
            timeOnCourtMs: 0,
            points: 0,
            servesGood: 0,
            servesBad: 0,
            servesTotal: 0,
            aces: 0,
          } satisfies Aggregate);
        cur.setsPlayed += p.setsPlayed;
        cur.setsStarted += p.setsStarted;
        cur.timeOnCourtMs += p.timeOnCourtMs;
        cur.points += p.points;
        cur.servesGood += p.servesGood;
        cur.servesBad += p.servesBad;
        cur.servesTotal += p.servesTotal;
        cur.aces += p.aces;
        acc.set(p.playerId, cur);
      }

      for (const l of stats.lineups) {
        const cur = lineups.get(l.signature) ?? { zones: l.zones, count: 0 };
        cur.count += l.count;
        lineups.set(l.signature, cur);
      }
    }

    const players = [...acc.values()].sort((a, b) => b.timeOnCourtMs - a.timeOnCourtMs);
    const bestLineup = [...lineups.values()].sort((a, b) => b.count - a.count)[0] ?? null;
    const mostStarter = [...acc.values()].sort((a, b) => b.setsStarted - a.setsStarted)[0] ?? null;
    const mostMinutes = players[0] ?? null;
    const totals = players.reduce(
      (t, p) => ({
        good: t.good + p.servesGood,
        bad: t.bad + p.servesBad,
        aces: t.aces + p.aces,
      }),
      { good: 0, bad: 0, aces: 0 },
    );
    const serveTotal = totals.good + totals.bad;
    const efficiency = serveTotal > 0 ? Math.round((totals.good / serveTotal) * 1000) / 10 : 0;

    return {
      players,
      sets,
      matches: db.matches.filter(
        (m) => m.status === "finished" && m.events.length > 0,
      ).length,
      bestLineup,
      mostStarter,
      mostMinutes,
      totals,
      efficiency,
    };
  }, [db.matches]);

  const byId = useMemo(() => new Map(roster.map((p) => [p.id, p])), [roster]);
  const name = (id: string | null | undefined) => {
    const p = id ? byId.get(id) : undefined;
    return p ? `#${p.number} ${p.name}` : "—";
  };

  return (
    <div className="flex flex-col gap-4">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="eyebrow">Temporada</p>
          <h1 className="mt-1 font-display text-[28px] font-bold leading-tight text-ink">
            Estadísticas del equipo
          </h1>
          <p className="mt-1 text-[13px] text-muted">
            Sextetos, minutos en pista y balance de saque de los partidos finalizados.
          </p>
        </div>
        <span className="badge badge-plum">
          {data.matches} {data.matches === 1 ? "partido" : "partidos"} · {data.sets}{" "}
          {data.sets === 1 ? "set" : "sets"}
        </span>
      </header>

      <section aria-label="Indicadores clave" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          title="Sexteto inicial más repetido"
          icon={<GroupsIcon />}
          value={
            data.bestLineup ? (
              <span className="tnum font-mono text-[24px] font-bold text-plum">
                {data.bestLineup.count} / {data.sets} sets
              </span>
            ) : (
              <span className="text-[20px] text-muted">—</span>
            )
          }
          detail={
            data.bestLineup
              ? [1, 2, 3, 4, 5, 6]
                  .map((z) => {
                    const p = byId.get(data.bestLineup!.zones[z] ?? "");
                    return p ? `#${p.number}` : "–";
                  })
                  .join(" · ")
              : "Sin sets registrados"
          }
        />

        <KpiCard
          title="Más veces titular"
          icon={<StarIcon />}
          value={
            <span className="font-display text-[18px] font-semibold text-ink">
              {data.mostStarter ? name(data.mostStarter.playerId) : "—"}
            </span>
          }
          detail={
            data.mostStarter
              ? `${data.mostStarter.setsStarted} de ${data.sets} sets en sexteto inicial`
              : "Sin datos"
          }
        />

        <KpiCard
          title="Más minutos en pista"
          icon={<ClockIcon />}
          value={
            <span className="tnum font-mono text-[24px] font-bold text-green">
              {formatClock(data.mostMinutes?.timeOnCourtMs ?? 0)}
            </span>
          }
          detail={
            data.mostMinutes
              ? `${name(data.mostMinutes.playerId)} · ${data.players[1] ? `${name(data.players[1].playerId)} (${formatClock(data.players[1].timeOnCourtMs)})` : "única jugadora"}`
              : "Sin datos"
          }
        />

        <KpiCard
          title="Efectividad de saque"
          icon={<BoltIcon />}
          value={
            <span className="tnum font-mono text-[24px] font-bold text-ink">
              {String(data.efficiency).replace(".", ",")}%
            </span>
          }
          detail={`${data.totals.good} buenos · ${data.totals.bad} malos · ${data.totals.aces} directos`}
        />
      </section>

      <div className="grid grid-cols-12 items-start gap-4">
        <section
          aria-label="Estadísticas por jugadora"
          className="card col-span-12 flex flex-col gap-3 p-4 lg:col-span-9 lg:p-5"
        >
          <header>
            <h2 className="font-display text-[18px] font-semibold text-ink">
              Rendimiento individual y saques
            </h2>
            <p className="text-[12px] text-muted">
              Tiempo acumulado en pista, titularidades y balance de saque.
            </p>
          </header>

          <div className="overflow-x-auto rounded-md border border-line">
            <table className="table min-w-[640px]">
              <thead>
                <tr>
                  <th>Dorsal</th>
                  <th>Jugadora</th>
                  <th className="text-right">Sexteto inicial</th>
                  <th className="text-right">Sets</th>
                  <th className="text-right">Tiempo total</th>
                  <th className="text-right">Saque bueno</th>
                  <th className="text-right">Saque malo</th>
                  <th className="text-right">Directos</th>
                </tr>
              </thead>
              <tbody>
                {data.players.map((row) => {
                  const p = byId.get(row.playerId);
                  if (!p) return null;
                  return (
                    <tr key={row.playerId}>
                      <td className="font-mono font-semibold text-plum">
                        #{String(p.number).padStart(2, "0")}
                      </td>
                      <td className="font-medium text-ink">{p.name}</td>
                      <td className="tnum text-right font-mono">{row.setsStarted}</td>
                      <td className="tnum text-right font-mono">{row.setsPlayed}</td>
                      <td className="tnum text-right font-mono font-semibold">
                        {formatClock(row.timeOnCourtMs)}
                      </td>
                      <td className="tnum text-right font-mono text-green">{row.servesGood}</td>
                      <td className="tnum text-right font-mono text-brick">{row.servesBad}</td>
                      <td className="tnum text-right font-mono">{row.aces}</td>
                    </tr>
                  );
                })}
                {data.players.length === 0 && (
                  <tr>
                    <td colSpan={8} className="py-8 text-center text-muted">
                      Aún no hay partidos finalizados con estadísticas.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>

        <aside
          aria-label="Reglas de juego"
          className="card col-span-12 flex flex-col gap-2 p-4 lg:col-span-3"
        >
          <div className="flex items-center gap-1.5">
            <BookIcon />
            <h2 className="font-display text-[15px] font-semibold text-ink">Reglas de juego</h2>
          </div>
          <ul className="flex flex-col gap-2 text-[11px] leading-relaxed text-muted">
            <li className="rounded-md border border-line bg-surface-2 p-2.5">
              <strong className="text-ink">Red y tanteo:</strong> sistema acción-punto, sets a 25
              con dos de ventaja.
            </li>
            <li className="rounded-md border border-line bg-surface-2 p-2.5">
              <strong className="text-ink">Cambios cerrados:</strong> la suplente solo puede volver
              a cambiarse por la misma jugadora a la que sustituyó. Al cerrar el set se libera.
            </li>
            <li className="rounded-md border border-line bg-surface-2 p-2.5">
              <strong className="text-ink">Rotación:</strong> al recuperar el saque el equipo rota
              una posición en sentido horario (Z2 → Z1).
            </li>
          </ul>
        </aside>
      </div>
    </div>
  );
}

function KpiCard({
  title,
  icon,
  value,
  detail,
}: {
  title: string;
  icon: React.ReactNode;
  value: React.ReactNode;
  detail: string;
}) {
  return (
    <article className="card flex flex-col justify-between gap-2 p-4">
      <header className="flex items-center justify-between gap-2">
        <h2 className="text-[12px] font-semibold text-muted">{title}</h2>
        <span className="text-plum">{icon}</span>
      </header>
      <div>
        <div>{value}</div>
        <p className="mt-1 text-[11px] text-muted">{detail}</p>
      </div>
    </article>
  );
}

function GroupsIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden>
      <circle cx="9" cy="8" r="3.2" />
      <path d="M3.5 20a5.5 5.5 0 0 1 11 0" />
      <path d="M16 5.5a3 3 0 0 1 0 5.6M17.5 20a5.6 5.6 0 0 0-2-4.2" />
    </svg>
  );
}
function StarIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" aria-hidden>
      <path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1-5.4-2.9-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z" />
    </svg>
  );
}
function ClockIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </svg>
  );
}
function BoltIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" aria-hidden>
      <path d="M13 2 4 14h6l-1 8 9-12h-6z" />
    </svg>
  );
}
function BookIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden className="text-plum">
      <path d="M12 6c-1.5-1.4-3.6-2-6-2v14c2.4 0 4.5.6 6 2 1.5-1.4 3.6-2 6-2V4c-2.4 0-4.5.6-6 2z" />
      <path d="M12 6v14" />
    </svg>
  );
}
