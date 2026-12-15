"use client";

import Link from "next/link";
import { useMemo } from "react";
import { deleteMatch, useDb } from "@/lib/local/store";
import { replay } from "@/lib/domain/engine";
import { getRules } from "@/lib/domain/rules";
import { ImportGuestMatch } from "@/components/match/import-guest-match";
import { formatDate, formatTime } from "@/lib/utils";
import { cn } from "@/lib/utils";

export default function MatchesPage() {
  const db = useDb();

  const rows = useMemo(
    () =>
      [...db.matches]
        .filter((m) => !m.deletedAt)
        .sort((a, b) => b.scheduledAt.localeCompare(a.scheduledAt))
        .map((m) => ({
          match: m,
          state: replay(m.events, getRules(m.rulesId)),
          opponent: db.opponents.find((o) => o.id === m.opponentId),
          convocadas: m.rosterIds.length,
        })),
    [db.matches, db.opponents],
  );

  const live = rows.filter(
    (r) => r.match.status === "live" || r.match.status === "setup",
  );
  const finished = rows.filter((r) => r.match.status === "finished");

  return (
    <div className="flex flex-col gap-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="eyebrow">Control de banquillo</p>
          <h1 className="mt-1 font-display text-[28px] font-bold leading-tight text-ink">
            Partidos
          </h1>
          <p className="mt-1 text-[13px] text-muted">
            Abre un partido para anotar en pista o revisa los resultados guardados.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <ImportGuestMatch />
          <Link href="/partidos/nuevo" className="btn btn-primary">
            <PlusIcon /> Alta de partido
          </Link>
        </div>
      </header>

      {live.length > 0 && (
        <section className="flex flex-col gap-3">
          <h2 className="font-display text-[15px] font-semibold text-ink">En curso</h2>
          <div className="grid gap-3 md:grid-cols-2">
            {live.map(({ match, state, opponent, convocadas }) => (
              <article key={match.id} className="card flex flex-col gap-3 p-4">
                <header className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 flex-col gap-1">
                    <div className="flex min-w-0 items-center gap-1.5">
                      <MatchLogos
                        clubLogo={db.club?.logo}
                        rivalLogo={opponent?.logo}
                        rivalName={opponent?.name ?? "Rival"}
                      />
                      <h3 className="truncate font-display text-[17px] font-semibold text-ink">
                        {opponent?.name ?? "Rival"}
                      </h3>
                    </div>
                    <p className="text-[12px] text-muted">
                      {formatDate(match.scheduledAt)} · {formatTime(match.scheduledAt)} ·{" "}
                      {match.venue === "home" ? "Local" : "Visitante"}
                    </p>
                  </div>
                  <span className={cn("badge", match.status === "live" ? "badge-green" : "badge-plum")}>
                    {match.status === "live" ? "En juego" : "Sin empezar"}
                  </span>
                </header>

                <p className="text-[13px] text-ink">
                  {convocadas} jugadoras convocadas ·{" "}
                  {state.history.length > 0
                    ? `Set ${state.currentSet} (${state.setsWon.us}-${state.setsWon.them})`
                    : "Set 1 por comenzar"}
                </p>

                <div className="flex items-center justify-between gap-2 border-t border-line pt-3">
                  <span className="tnum font-mono text-[15px] font-semibold text-ink">
                    {state.score.us} – {state.score.them}
                  </span>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        if (
                          confirm(
                            "¿Seguro que quieres eliminar este partido? Dejará de mostrarse y de contar en estadísticas. El superadmin podrá recuperarlo.",
                          )
                        )
                          deleteMatch(match.id);
                      }}
                      className="btn btn-ghost h-9 px-2 text-[12px]"
                    >
                      Eliminar
                    </button>
                    <Link href={`/partidos/${match.id}`} className="btn btn-primary h-9 px-3 text-[12px]">
                      Abrir en pista
                    </Link>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}

      <section className="flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-[15px] font-semibold text-ink">
            Partidos registrados
          </h2>
          <span className="badge badge-neutral">{finished.length} finalizados</span>
        </div>

        {finished.length === 0 ? (
          <div className="card p-8 text-center">
            <p className="text-[14px] text-ink">Todavía no hay partidos finalizados.</p>
            <p className="mt-1 text-[12px] text-muted">
              Crea un partido, anota en pista y aquí aparecerá su resultado con las estadísticas.
            </p>
            <Link href="/partidos/nuevo" className="btn btn-soft mt-4">
              Crear el primero
            </Link>
          </div>
        ) : (
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {finished.map(({ match, state, opponent, convocadas }) => {
              const won = state.setsWon.us > state.setsWon.them;
              return (
                <article key={match.id} className="card flex flex-col gap-3 p-4">
                  <header className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 flex-col gap-1">
                      <div className="flex min-w-0 items-center gap-1.5">
                        <MatchLogos
                          clubLogo={db.club?.logo}
                          rivalLogo={opponent?.logo}
                          rivalName={opponent?.name ?? "Rival"}
                        />
                        <h3 className="truncate font-display text-[16px] font-semibold text-ink">
                          {opponent?.name ?? "Rival"}
                        </h3>
                      </div>
                      <p className="text-[11px] text-muted">
                        {formatDate(match.scheduledAt)} · {formatTime(match.scheduledAt)} ·{" "}
                        {match.venue === "home" ? "Local" : "Visitante"}
                      </p>
                    </div>
                    <span className={cn("badge", won ? "badge-green" : "badge-brick")}>
                      {won ? "Victoria" : "Derrota"}
                    </span>
                  </header>

                  <div className="flex items-center justify-between gap-2 rounded-md border border-line bg-surface-2 px-3 py-2">
                    <span className="tnum font-mono text-[22px] font-bold text-plum">
                      {state.setsWon.us}
                    </span>
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-muted">
                      sets
                    </span>
                    <span className="tnum font-mono text-[22px] font-bold text-brick">
                      {state.setsWon.them}
                    </span>
                  </div>

                  <p className="text-[12px] text-muted">{convocadas} jugadoras convocadas</p>

                  <div className="flex items-center justify-between gap-2 border-t border-line pt-2">
                    <button
                      type="button"
                      onClick={() => {
                        if (
                          confirm(
                            "¿Seguro que quieres eliminar este partido? Dejará de mostrarse y de contar en estadísticas. El superadmin podrá recuperarlo.",
                          )
                        )
                          deleteMatch(match.id);
                      }}
                      className="text-[11px] text-muted hover:text-brick"
                    >
                      Eliminar
                    </button>
                    <Link
                      href={`/partidos/${match.id}`}
                      className="btn btn-outline h-8 px-2.5 text-[11px]"
                    >
                      Ver estadísticas
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}

/** Logo del club propietario VS logo del rival (si existe). */
function MatchLogos({
  clubLogo,
  rivalLogo,
  rivalName,
}: {
  clubLogo?: string;
  rivalLogo?: string;
  rivalName: string;
}) {
  return (
    <span className="flex shrink-0 items-center gap-1.5">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={clubLogo || "/img/crest.png"}
        alt="Logo de nuestro equipo"
        className="h-8 w-8 shrink-0 object-contain"
      />
      {rivalLogo && (
        <>
          <span className="font-mono text-[10px] font-bold uppercase tracking-wide text-muted">
            VS
          </span>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={rivalLogo}
            alt={`Logo de ${rivalName}`}
            className="h-8 w-8 shrink-0 object-contain"
          />
        </>
      )}
    </span>
  );
}

function PlusIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden>
      <path d="M12 5v14M5 12h14" />
    </svg>
  );
}
