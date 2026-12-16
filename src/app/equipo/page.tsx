"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { TeamEditor } from "@/components/team/team-editor";
import {
  deleteTeam,
  isPlayedMatch,
  useDb,
  type Team,
} from "@/lib/local/store";
import { genderLabel, levelLabel, levelNeedsProvince, provinceLabel } from "@/lib/domain/competitions";
import { cn } from "@/lib/utils";

/** Equipos del club en una tabla, con alta, edición y borrado. */
export default function TeamsPage() {
  const db = useDb();
  const router = useRouter();
  const [creating, setCreating] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);

  const counts = useMemo(() => {
    const players = new Map<string, number>();
    const played = new Map<string, number>();
    for (const p of db.players) if (p.active) players.set(p.teamId, (players.get(p.teamId) ?? 0) + 1);
    for (const m of db.matches) if (isPlayedMatch(m)) played.set(m.teamId, (played.get(m.teamId) ?? 0) + 1);
    return { players, played };
  }, [db.players, db.matches]);

  const teams = [...db.teams].sort((a, b) => a.name.localeCompare(b.name, "es"));

  return (
    <div className="flex flex-col gap-4">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="eyebrow">Club</p>
          <h1 className="mt-1 font-display text-[28px] font-bold leading-tight text-ink">Equipos</h1>
          <p className="mt-1 text-[13px] text-muted">
            Pulsa Editar para abrir el detalle del equipo: datos, categoría, plantilla y rivales.
          </p>
        </div>
        <button type="button" onClick={() => setCreating(true)} className="btn btn-primary h-10 min-h-0 px-4 text-[12px]">
          + Nuevo equipo
        </button>
      </header>

      <section aria-label="Equipos del club" className="card overflow-hidden p-0">
        {teams.length === 0 ? (
          <div className="flex flex-col items-center gap-3 px-4 py-10 text-center">
            <p className="font-display text-[19px] font-semibold text-ink">Aún no hay equipos</p>
            <p className="text-[12px] text-muted">Crea el primero y elige su categoría, nivel y grupo.</p>
            <button type="button" onClick={() => setCreating(true)} className="btn btn-primary h-10 min-h-0 px-4 text-[12px]">
              + Nuevo equipo
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="table w-full min-w-[720px]">
              <thead>
                <tr>
                  <th>Equipo</th>
                  <th>Categoría</th>
                  <th>Competición</th>
                  <th>Grupo</th>
                  <th className="text-right">Jugadoras</th>
                  <th className="text-right">Partidos</th>
                  <th className="text-right">Acciones</th>
                </tr>
              </thead>
              <tbody>
                {teams.map((t) => {
                  const played = counts.played.get(t.id) ?? 0;
                  const active = db.activeTeamId === t.id;
                  return (
                    <tr key={t.id}>
                      <td>
                        <Link href={`/equipo/${t.id}`} className="font-semibold text-ink hover:text-plum">
                          {t.name}
                        </Link>
                        {active && <span className="badge badge-green ml-2 align-middle">Activo</span>}
                      </td>
                      <td>{[t.category, genderLabel(t.gender)].filter(Boolean).join(" ")}</td>
                      <td>{competitionText(t)}</td>
                      <td>{groupText(t)}</td>
                      <td className="tnum text-right">{counts.players.get(t.id) ?? 0}</td>
                      <td className="tnum text-right">{played}</td>
                      <td>
                        <div className="flex justify-end gap-1.5">
                          {confirmDelete === t.id ? (
                            <>
                              <button
                                type="button"
                                onClick={() => {
                                  deleteTeam(t.id);
                                  setConfirmDelete(null);
                                }}
                                className="btn btn-danger h-8 min-h-0 px-2.5 text-[11px]"
                              >
                                Sí, eliminar
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDelete(null)}
                                className="btn btn-ghost h-8 min-h-0 px-2.5 text-[11px]"
                              >
                                Cancelar
                              </button>
                            </>
                          ) : (
                            <>
                              <Link href={`/equipo/${t.id}`} className="btn btn-soft h-8 min-h-0 px-2.5 text-[11px]">
                                Editar
                              </Link>
                              <button
                                type="button"
                                disabled={played > 0}
                                title={
                                  played > 0
                                    ? "No se puede eliminar: tiene partidos jugados"
                                    : "Eliminar equipo y su plantilla"
                                }
                                onClick={() => setConfirmDelete(t.id)}
                                className={cn("btn btn-outline h-8 min-h-0 px-2.5 text-[11px]", played === 0 && "text-brick")}
                              >
                                Eliminar
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
      <p className="text-[11px] text-muted">
        Solo se pueden eliminar los equipos sin partidos jugados. Al eliminar un equipo se borran su plantilla y
        sus partidos sin empezar; los rivales se mantienen para el resto de equipos de la categoría.
      </p>

      {creating && (
        <TeamEditor
          onClose={() => setCreating(false)}
          onCreated={(team) => router.push(`/equipo/${team.id}`)}
        />
      )}
    </div>
  );
}

function competitionText(team: Team): string {
  const c = team.competition;
  if (!c) return "—";
  return `${levelLabel(c.level)} · ${c.name}`;
}

function groupText(team: Team): string {
  const c = team.competition;
  if (!c) return "—";
  const province = c.province && levelNeedsProvince(c.level) ? provinceLabel(c.province) : "";
  return [province, c.group].filter(Boolean).join(" · ") || "—";
}
