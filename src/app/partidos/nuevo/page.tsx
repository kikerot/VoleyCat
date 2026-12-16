"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { createMatch, getActiveTeam, teamOpponents, teamPlayers, useDb } from "@/lib/local/store";
import { DEFAULT_RULES_ID, RULES_PROFILES } from "@/lib/domain/rules";import type { Venue } from "@/lib/domain/types";
import { replay } from "@/lib/domain/engine";
import { getRules } from "@/lib/domain/rules";
import { formatDate, formatTime } from "@/lib/utils";
import { cn } from "@/lib/utils";

function todayInput() {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function nowInput() {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export default function NewMatchPage() {
  const router = useRouter();
  const db = useDb();
  const team = getActiveTeam(db);
  const players = useMemo(() => (team ? teamPlayers(db, team.id) : []), [db, team]);

  /** Convocatorias por jugadora: cuenta todos los partidos del equipo, empezados o no. */
  const callups = useMemo(() => {
    const map = new Map<string, number>();
    for (const match of db.matches) {
      if (match.deletedAt) continue;
      if (team && match.teamId !== team.id) continue;
      for (const id of match.rosterIds) map.set(id, (map.get(id) ?? 0) + 1);
    }
    return map;
  }, [db.matches, team]);

  const [opponentId, setOpponentId] = useState<string | null>(null);
  const rivals = useMemo(() => (team ? teamOpponents(db, team) : []), [db, team]);
  const rivalId =
    (opponentId && rivals.some((o) => o.id === opponentId) ? opponentId : null) ??
    rivals[0]?.id ??
    "";
  const [date, setDate] = useState(todayInput);
  const [time, setTime] = useState(nowInput);
  const [venue, setVenue] = useState<Venue>("home");
  const [rulesId, setRulesId] = useState(DEFAULT_RULES_ID);
  // null = convocatoria completa (por defecto). Se materializa al tocar.
  const [picked, setPicked] = useState<string[] | null>(null);
  const selected = picked ?? players.map((p) => p.id);
  const [error, setError] = useState<string | null>(null);

  const profile = RULES_PROFILES[rulesId] ?? RULES_PROFILES[DEFAULT_RULES_ID];
  const rosterMin = profile.roster.min;
  const rosterMax = profile.roster.max;
  const countOk = selected.length >= rosterMin && selected.length <= rosterMax;
  const missing = Math.max(0, rosterMin - selected.length);

  const recent = useMemo(
    () =>
      [...db.matches]
        .filter((m) => !m.deletedAt)
        .sort((a, b) => b.scheduledAt.localeCompare(a.scheduledAt))
        .slice(0, 4)
        .map((m) => ({
          match: m,
          state: replay(m.events, getRules(m.rulesId)),
          opponent: db.opponents.find((o) => o.id === m.opponentId),
        })),
    [db.matches, db.opponents],
  );

  function toggle(id: string) {
    const base = selected;
    setPicked(base.includes(id) ? base.filter((x) => x !== id) : [...base, id]);
  }

  function submit(e?: React.FormEvent, openCourt = true) {
    e?.preventDefault();
    setError(null);
    if (!team) return setError("No hay equipo.");
    if (!rivalId) return setError("Selecciona un rival.");
    if (!countOk) {
      return setError(
        selected.length < rosterMin
          ? `Convoca al menos ${rosterMin} jugadoras.`
          : `Este reglamento permite un máximo de ${rosterMax} en acta.`,
      );
    }
    const match = createMatch({
      teamId: team.id,
      opponentId: rivalId,
      venue,
      scheduledAt: new Date(`${date}T${time}`).toISOString(),
      rulesId,
      rosterIds: selected,
    });
    router.push(openCourt ? `/partidos/${match.id}` : "/partidos");
  }

  return (
    <div className="grid grid-cols-12 items-start gap-4">
      <form
        onSubmit={submit}
        className="card col-span-12 flex flex-col gap-4 p-4 lg:col-span-8 lg:p-5"
      >
        <header className="flex items-start justify-between gap-3 border-b border-line pb-3">
          <div>
            <h1 className="font-display text-[24px] font-bold leading-tight text-ink">
              Alta de partido
            </h1>
            <p className="mt-0.5 text-[12px] text-muted">
              Configura el rival, la hora, la condición de local o visitante y las jugadoras
              convocadas.
            </p>
          </div>
          <span className="badge badge-green shrink-0 whitespace-nowrap">
            VAO Ontinyent
          </span>
        </header>

        <div className="grid grid-cols-12 gap-3">
          <label className="col-span-12 flex flex-col sm:col-span-6">
            <span className="label">Equipo rival</span>
            <select
              value={rivalId}
              onChange={(e) => setOpponentId(e.target.value)}
              className="field"
            >
              {rivals.length === 0 && (
                <option value="">Sin rivales de {team?.category ?? "esta categoría"}</option>
              )}
              {rivals.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.name}
                </option>
              ))}
            </select>
          </label>

          <label className="col-span-6 flex flex-col sm:col-span-3">
            <span className="label">Fecha</span>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="field font-mono"
            />
          </label>

          <label className="col-span-6 flex flex-col sm:col-span-3">
            <span className="label">Hora inicio</span>
            <input
              type="time"
              value={time}
              onChange={(e) => setTime(e.target.value)}
              className="field font-mono"
            />
          </label>

          <div className="col-span-12 flex flex-col sm:col-span-6">
            <span className="label">Condición del partido</span>
            <div className="grid grid-cols-2 gap-1 rounded-md border border-line bg-surface-3 p-1">
              {(["home", "away"] as Venue[]).map((v) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => setVenue(v)}
                  className={cn(
                    "min-h-9 rounded-[6px] text-[13px] font-semibold transition-colors",
                    venue === v
                      ? v === "home"
                        ? "bg-plum text-white"
                        : "bg-brick text-white"
                      : "text-muted hover:bg-surface-4",
                  )}
                >
                  {v === "home" ? "Local" : "Visitante"}
                </button>
              ))}
            </div>
          </div>

          <label className="col-span-12 flex flex-col sm:col-span-6">
            <span className="label">Reglamento</span>
            <select
              value={rulesId}
              onChange={(e) => setRulesId(e.target.value)}
              className="field"
            >
              {Object.values(RULES_PROFILES).map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </select>
          </label>

          <div className="col-span-12">
            <span className="label">Hora de finalización</span>
            <div className="flex min-h-11 items-center justify-between rounded-md border border-line bg-surface-2 px-3">
              <span className="text-[12px] text-muted">
                Se marcará automáticamente al finalizar el partido
              </span>
              <span className="font-mono text-[12px] text-muted">--:--</span>
            </div>
            <p className="mt-1.5 text-[11px] text-muted">{profile.description}</p>
          </div>
        </div>

        <div className="flex flex-col gap-3 border-t border-line pt-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-[16px] font-semibold text-ink">
                Convocatoria de jugadoras
              </h2>
              <p className="text-[11px] text-muted">
                Mínimo {rosterMin} · máximo {rosterMax} en acta.
              </p>
            </div>
            <span className={countOk ? "badge badge-green" : "badge badge-brick"}>
              {selected.length} / {players.length} convocadas
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {players.map((p) => {
              const on = selected.includes(p.id);
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => toggle(p.id)}
                  className={cn(
                    "flex min-h-12 items-center justify-between gap-2 rounded-md border px-2.5 py-2 text-left transition-colors",
                    on
                      ? "border-plum bg-plum-soft text-plum-ink"
                      : "border-line bg-surface-2 text-muted hover:bg-surface-3",
                  )}
                >
                  <span className="flex min-w-0 items-center gap-2">
                    <span
                      className={cn(
                        "grid h-8 w-8 shrink-0 place-items-center rounded-full font-mono text-[12px] font-semibold",
                        on
                          ? "bg-plum text-white"
                          : "border border-line bg-surface text-muted",
                      )}
                    >
                      {p.number}
                    </span>
                    <span className="truncate text-[12px] font-semibold">{p.name}</span>
                    <span
                      className={cn(
                        "shrink-0 rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold",
                        on ? "bg-plum/10 text-plum-ink" : "bg-surface text-muted",
                      )}
                      title={`Convocada en ${callups.get(p.id) ?? 0} ${(callups.get(p.id) ?? 0) === 1 ? "partido" : "partidos"}`}
                    >
                      {callups.get(p.id) ?? 0}
                    </span>
                  </span>
                  <CheckIcon checked={on} />
                </button>
              );
            })}
          </div>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setPicked(players.map((p) => p.id))}
              className="btn btn-ghost h-9 px-3 text-[12px]"
            >
              Todas
            </button>
            <button
              type="button"
              onClick={() => setPicked([])}
              className="btn btn-ghost h-9 px-3 text-[12px]"
            >
              Ninguna
            </button>
          </div>
        </div>

        {error && (
          <p className="rounded-md border border-brick bg-brick-soft px-3 py-2 text-[12px] text-brick-ink">
            {error}
          </p>
        )}

        <footer className="flex flex-wrap items-center justify-end gap-2 border-t border-line pt-3">
          <Link href="/partidos" className="btn btn-outline">
            Ver partidos
          </Link>
          <button
            type="button"
            onClick={() => submit(undefined, false)}
            className="btn btn-outline"
            disabled={!countOk}
            title={
              countOk
                ? "Crear el partido y volver a Partido en vivo sin abrir la pista"
                : selected.length < rosterMin
                  ? `Convoca al menos ${rosterMin} jugadoras`
                  : `Máximo ${rosterMax} jugadoras en acta`
            }
          >
            Crear sin ir a la pista
          </button>
          <button
            type="submit"
            className="btn btn-primary"
            disabled={!countOk}
            title={
              countOk
                ? "Crear el partido y abrir la pista"
                : selected.length < rosterMin
                  ? `Convoca al menos ${rosterMin} jugadoras`
                  : `Máximo ${rosterMax} jugadoras en acta`
            }
          >
            <CheckIcon checked />
            {countOk
              ? "Crear y abrir pista"
              : selected.length < rosterMin
                ? `Falta${missing === 1 ? "" : "n"} ${missing} jugadora${missing === 1 ? "" : "s"}`
                : `Máximo ${rosterMax} en acta`}
          </button>
        </footer>
      </form>

      <aside className="col-span-12 flex flex-col gap-3 lg:col-span-4">
        <h2 className="font-display text-[16px] font-semibold text-ink">Partidos registrados</h2>

        {recent.length === 0 && (
          <div className="card p-4 text-[12px] text-muted">
            Aún no hay partidos. El primero que crees aparecerá aquí.
          </div>
        )}

        {recent.map(({ match, state, opponent }) => {
          const finished = match.status === "finished";
          return (
            <article key={match.id} className="card flex flex-col gap-2 p-3.5">
              <header className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <h3 className="truncate font-display text-[15px] font-semibold text-ink">
                    vs {opponent?.name ?? "Rival"}
                  </h3>
                  <p className="text-[11px] text-muted">
                    {formatDate(match.scheduledAt)} · {formatTime(match.scheduledAt)} ·{" "}
                    {match.venue === "home" ? "Local" : "Visitante"}
                  </p>
                </div>
                <span
                  className={cn(
                    "badge shrink-0",
                    finished ? "badge-neutral" : match.status === "live" ? "badge-green" : "badge-plum",
                  )}
                >
                  {finished ? "Finalizado" : match.status === "live" ? "En juego" : "Preparado"}
                </span>
              </header>
              <p className="text-[12px] text-ink">
                {finished
                  ? `${state.setsWon.us > state.setsWon.them ? "Victoria" : "Derrota"} ${state.setsWon.us}-${state.setsWon.them}`
                  : `${match.rosterIds.length} jugadoras convocadas`}
              </p>
              <footer className="border-t border-line pt-2">
                <Link
                  href={`/partidos/${match.id}`}
                  className="btn btn-outline h-8 w-full px-2 text-[11px]"
                >
                  {finished ? "Ver estadísticas" : "Abrir en pista"}
                </Link>
              </footer>
            </article>
          );
        })}
      </aside>
    </div>
  );
}

function CheckIcon({ checked }: { checked: boolean }) {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      className={checked ? "text-plum" : "text-muted"}
    >
      {checked ? (
        <>
          <rect x="3" y="3" width="18" height="18" rx="3" />
          <path d="m7.5 12 3 3 6-6" />
        </>
      ) : (
        <rect x="3" y="3" width="18" height="18" rx="3" />
      )}
    </svg>
  );
}
