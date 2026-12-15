"use client";

/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { useMemo, useRef, useState } from "react";
import {
  createTeam,
  deleteTeam,
  getActiveTeam,
  saveClub,
  setActiveTeam,
  useDb,
  TEAM_CATEGORIES,
  type Club,
  type TeamCategory,
} from "@/lib/local/store";
import { SquadEditor } from "@/components/club/squad-editor";
import { cn } from "@/lib/utils";

export default function ClubPage() {
  const db = useDb();
  const club = db.club ?? null;
  const teams = db.teams;
  const activeTeam = getActiveTeam(db);

  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [savedNote, setSavedNote] = useState<string | null>(null);

  const [teamName, setTeamName] = useState("");
  const [category, setCategory] = useState<TeamCategory>("Alevín");
  const [teamError, setTeamError] = useState<string | null>(null);

  const counts = useMemo(() => {
    const map = new Map<string, number>();
    for (const player of db.players) {
      map.set(player.teamId, (map.get(player.teamId) ?? 0) + 1);
    }
    return map;
  }, [db.players]);

  function addTeam(event: React.FormEvent) {
    event.preventDefault();
    setTeamError(null);
    if (!teamName.trim()) return setTeamError("Escribe un nombre para el equipo.");
    if (teams.some((t) => t.name.toLowerCase() === teamName.trim().toLowerCase())) {
      return setTeamError("Ya existe un equipo con ese nombre.");
    }
    const team = createTeam(teamName, category);
    setExpandedId(team.id);
    setTeamName("");
  }

  return (
    <div className="flex flex-col gap-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="eyebrow">Administración</p>
          <h1 className="mt-1 font-display text-[28px] font-bold leading-tight text-ink">
            Club y equipos
          </h1>
          <p className="mt-1 text-[13px] text-muted">
            Configura el club, su logo y los equipos por categoría. El equipo activo es el que
            usan Partido en vivo, Alta y Estadísticas.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {savedNote && <span className="badge badge-green">{savedNote}</span>}
          <span className="badge badge-neutral">{teams.length} equipos</span>
          {activeTeam && <span className="badge badge-green">Activo: {activeTeam.name}</span>}
        </div>
      </header>

      <div className="grid grid-cols-12 items-start gap-4">
        {/* Club */}
        <div className="col-span-12 flex flex-col gap-4 lg:order-2 lg:col-span-5">
          {club ? (
            <ClubForm key={club.id} club={club} onSaved={() => setSavedNote("Club guardado")} />
          ) : (
            <ClubForm key="nuevo" club={null} onSaved={() => setSavedNote("Club guardado")} />
          )}
        </div>

        {/* Equipos */}
        <section
          aria-label="Equipos del club"
          className="card col-span-12 flex flex-col gap-4 p-4 lg:order-1 lg:col-span-7 lg:p-5"
        >
          <header className="flex items-center justify-between gap-2">
            <h2 className="font-display text-[19px] font-semibold text-ink">Equipos del club</h2>
            <span className="badge badge-plum">{teams.length}</span>
          </header>

          <ul className="flex flex-col gap-2">
            {teams.map((team) => {
              const active = activeTeam?.id === team.id;
              const expanded = expandedId === team.id;
              const count = counts.get(team.id) ?? 0;
              return (
                <li
                  key={team.id}
                  className={cn(
                    "rounded-md border bg-surface-2",
                    active ? "border-green" : "border-line",
                  )}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 p-3">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-md bg-plum text-white">
                        <BallIcon />
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-[13px] font-semibold text-ink">{team.name}</p>
                        <p className="text-[11px] text-muted">
                          {team.category} · {count} {count === 1 ? "jugadora" : "jugadoras"}
                        </p>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-1.5">
                      {active ? (
                        <span className="badge badge-green">Activo</span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setActiveTeam(team.id)}
                          className="btn btn-outline h-8 min-h-0 px-2.5 text-[11px]"
                        >
                          Activar
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setExpandedId(expanded ? null : team.id)}
                        className="btn btn-soft h-8 min-h-0 px-2.5 text-[11px]"
                        aria-expanded={expanded}
                      >
                        Jugadoras
                      </button>
                      {teams.length > 1 && (
                        <button
                          type="button"
                          onClick={() => {
                            if (confirm(`¿Eliminar el equipo "${team.name}" y sus jugadoras?`)) {
                              deleteTeam(team.id);
                              if (expandedId === team.id) setExpandedId(null);
                            }
                          }}
                          className="grid h-8 w-8 place-items-center rounded text-muted hover:bg-brick-soft hover:text-brick-ink"
                          aria-label={`Eliminar ${team.name}`}
                        >
                          <CloseIcon />
                        </button>
                      )}
                    </div>
                  </div>

                  {expanded && (
                    <div className="border-t border-line p-3">
                      <SquadEditor
                        teamId={team.id}
                        teamName={team.name}
                        teamCategory={team.category}
                      />
                    </div>
                  )}
                </li>
              );
            })}
            {teams.length === 0 && (
              <li className="rounded-md border border-dashed border-line px-3 py-6 text-center text-[12px] text-muted">
                Crea el primer equipo del club.
              </li>
            )}
          </ul>

          <form
            onSubmit={addTeam}
            className="flex flex-col gap-2 rounded-md border border-line bg-surface-2 p-3"
          >
            <p className="text-[11px] font-semibold text-ink">Añadir equipo</p>
            <div className="grid grid-cols-12 gap-2">
              <label className="col-span-12 flex flex-col sm:col-span-7">
                <span className="mb-1 text-[10px] uppercase tracking-wider text-fog">Nombre</span>
                <input
                  value={teamName}
                  onChange={(e) => setTeamName(e.target.value)}
                  placeholder="Ej. VAO Alevín A"
                  className="field h-10 min-h-0 text-[13px]"
                />
              </label>
              <label className="col-span-12 flex flex-col sm:col-span-5">
                <span className="mb-1 text-[10px] uppercase tracking-wider text-fog">
                  Categoría
                </span>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as TeamCategory)}
                  className="field h-10 min-h-0 px-2 text-[13px]"
                >
                  {TEAM_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            {teamError && <p className="text-[11px] text-brick">{teamError}</p>}
            <button type="submit" className="btn btn-primary h-10 min-h-0 text-[12px]">
              Añadir equipo
            </button>
          </form>

          <div className="flex items-center justify-between gap-2 border-t border-line pt-3">
            <span className="text-[11px] text-muted">Plantilla y cuerpo técnico del activo</span>
            <Link
              href="/equipo"
              className="text-[11px] font-semibold text-plum underline-offset-2 hover:underline"
            >
              Ir a Equipos →
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  Club: logo y datos                                                        */
/* -------------------------------------------------------------------------- */

function ClubForm({ club, onSaved }: { club: Club | null; onSaved: () => void }) {
  const [name, setName] = useState(club?.name ?? "");
  const [locality, setLocality] = useState(club?.locality ?? "");
  const [venue, setVenue] = useState(club?.venue ?? "");
  const [logo, setLogo] = useState(club?.logo ?? "");
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  async function onFile(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setError(null);
    if (!file.type.startsWith("image/")) {
      setError("El logo debe ser una imagen (PNG, JPG, SVG…).");
      return;
    }
    try {
      setLogo(await resizeLogo(file));
      setSaved(false);
    } catch {
      setError("No se pudo leer la imagen.");
    }
  }

  function submit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    if (!name.trim()) return setError("Escribe el nombre del club.");
    saveClub({ name, logo, locality, venue });
    setSaved(true);
    onSaved();
  }

  return (
    <form onSubmit={submit} className="card flex flex-col gap-4 p-4 lg:p-5">
      <header className="flex items-center justify-between gap-2">
        <h2 className="font-display text-[19px] font-semibold text-ink">Datos del club</h2>
        <span className="text-[11px] text-muted">
          {saved ? <span className="font-semibold text-green">Guardado</span> : "Solo texto y logo"}
        </span>
      </header>

      <div className="flex flex-wrap items-center gap-4 rounded-md border border-line bg-surface-2 p-3">
        <div className="grid h-24 w-24 shrink-0 place-items-center overflow-hidden rounded-lg border border-line bg-surface">
          {logo ? (
            <img src={logo} alt="Logo del club" className="h-full w-full object-contain" />
          ) : (
            <img
              src="/img/crest.png"
              alt="Escudo por defecto"
              className="h-20 w-20 object-contain"
            />
          )}
        </div>
        <div className="flex min-w-0 flex-col gap-1.5">
          <p className="text-[12px] font-semibold text-ink">Logo del club</p>
          <p className="text-[11px] text-muted">
            PNG o JPG. Se recorta a 256 px y se guarda en tu cuenta.
          </p>
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="btn btn-soft h-9 min-h-0 px-3 text-[11px]"
            >
              Subir logo
            </button>
            {logo && (
              <button
                type="button"
                onClick={() => {
                  setLogo("");
                  setSaved(false);
                }}
                className="btn btn-outline h-9 min-h-0 px-3 text-[11px]"
              >
                Quitar
              </button>
            )}
          </div>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            onChange={onFile}
            className="hidden"
            aria-label="Subir logo del club"
          />
        </div>
      </div>

      <div className="grid grid-cols-12 gap-3">
        <label className="col-span-12 flex flex-col sm:col-span-7">
          <span className="label">Nombre del club</span>
          <input
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              setSaved(false);
            }}
            placeholder="Ej. Club Voleibol VAO Ontinyent"
            className="field"
          />
        </label>
        <label className="col-span-12 flex flex-col sm:col-span-5">
          <span className="label">Localidad</span>
          <input
            value={locality}
            onChange={(e) => {
              setLocality(e.target.value);
              setSaved(false);
            }}
            placeholder="Ej. Ontinyent, Valencia"
            className="field"
          />
        </label>
        <label className="col-span-12 flex flex-col">
          <span className="label">Sede / Pabellón</span>
          <input
            value={venue}
            onChange={(e) => {
              setVenue(e.target.value);
              setSaved(false);
            }}
            placeholder="Ej. Pavelló Poliesportiu Municipal"
            className="field"
          />
        </label>
      </div>

      {error && (
        <p className="rounded-md border border-brick bg-brick-soft px-3 py-2 text-[12px] text-brick-ink">
          {error}
        </p>
      )}

      <div className="flex items-center justify-between gap-2 border-t border-line pt-3">
        <p className="text-[11px] text-muted">
          El logo aparece en la cabecera de la aplicación.
        </p>
        <button type="submit" className="btn btn-primary min-h-10 px-4 text-[12px]">
          Guardar club
        </button>
      </div>
    </form>
  );
}

/** Recorta el logo a 256 px y lo devuelve como data URL PNG. */
async function resizeLogo(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const max = 256;
  const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("canvas");
  ctx.clearRect(0, 0, width, height);
  ctx.drawImage(bitmap, 0, 0, width, height);
  bitmap.close?.();

  return canvas.toDataURL("image/png");
}

function BallIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 3c3 3.5 3 14.5 0 18M3.5 9.5c4 1 13 1 17 0M4.3 16c4-1 11-3 15.4-6" />
    </svg>
  );
}
function CloseIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" aria-hidden>
      <path d="M6 6l12 12M18 6 6 18" />
    </svg>
  );
}
