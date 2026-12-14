"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  addPlayer,
  createOpponent,
  getActiveTeam,
  removeOpponent,
  removePlayer,
  renameOpponent,
  renameTeam,
  teamPlayers,
  updatePlayer,
  updateTeamStaff,
  useDb,
  type Player,
  type PlayerPosition,
  type Team,
} from "@/lib/local/store";
import { computeStats } from "@/lib/domain/stats";
import { getRules } from "@/lib/domain/rules";
import { PLAYER_POSITION_OPTIONS } from "@/lib/domain/roster";
import { formatClock } from "@/lib/utils";
import { cn } from "@/lib/utils";

const POSITIONS = PLAYER_POSITION_OPTIONS;

/** En alevín aún no hay especialización: todas rotan por todas las posiciones. */
const POSITION_HINT: Partial<Record<PlayerPosition, string>> = {
  polivalente: "Sin posición fija: juega donde toque en la rotación.",
  libero: "Solo defensa; no saca, no bloquea ni remata por encima de la red.",
};

export default function TeamPage() {
  const db = useDb();
  const team = getActiveTeam(db);
  const players = useMemo(() => (team ? teamPlayers(db, team.id) : []), [db, team]);

  const [name, setName] = useState("");
  const [number, setNumber] = useState("");
  const [position, setPosition] = useState<PlayerPosition>("polivalente");
  const [error, setError] = useState<string | null>(null);
  const [editingTeam, setEditingTeam] = useState(false);
  const [teamName, setTeamName] = useState(team?.name ?? "");

  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState<{
    name: string;
    number: string;
    position: PlayerPosition;
  }>({ name: "", number: "", position: "polivalente" });

  const [rivalName, setRivalName] = useState("");
  const [editingRival, setEditingRival] = useState<string | null>(null);
  const [rivalDraft, setRivalDraft] = useState("");

  /** Totales de temporada por jugadora. */
  const totals = useMemo(() => {
    const acc = new Map<string, { sets: number; ms: number; points: number }>();
    for (const match of db.matches) {
      if (match.teamId !== team?.id) continue;
      if (match.events.length === 0) continue;
      const stats = computeStats(match.events, getRules(match.rulesId));
      for (const p of stats.players) {
        const current = acc.get(p.playerId) ?? { sets: 0, ms: 0, points: 0 };
        current.sets += p.setsPlayed;
        current.ms += p.timeOnCourtMs;
        current.points += p.points;
        acc.set(p.playerId, current);
      }
    }
    return acc;
  }, [db.matches, team?.id]);

  const matchesByOpponent = useMemo(() => {
    const acc = new Map<string, number>();
    for (const m of db.matches) acc.set(m.opponentId, (acc.get(m.opponentId) ?? 0) + 1);
    return acc;
  }, [db.matches]);

  const sortedRivals = [...db.opponents].sort((a, b) => a.name.localeCompare(b.name));

  if (!team) {
    return <p className="py-10 text-center text-muted">No hay equipo configurado.</p>;
  }

  function submitPlayer(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const num = Number(number);
    if (!name.trim()) return setError("Escribe el nombre de la jugadora.");
    if (!Number.isInteger(num) || num < 0 || num > 99) {
      return setError("El dorsal debe ser un número entre 0 y 99.");
    }
    const result = addPlayer(team!.id, { name, number: num, position });
    if (!result.ok) return setError(result.error);
    setName("");
    setNumber("");
  }

  function submitRival(e: React.FormEvent) {
    e.preventDefault();
    if (!rivalName.trim()) return;
    createOpponent(rivalName);
    setRivalName("");
  }

  function startEdit(p: Player) {
    setError(null);
    setEditingId(p.id);
    setDraft({ name: p.name, number: String(p.number), position: p.position });
  }

  function cancelEdit() {
    setEditingId(null);
    setError(null);
  }

  function saveEdit(p: Player) {
    setError(null);
    const name = draft.name.trim();
    const number = Number(draft.number);

    if (!name) return setError("Escribe el nombre de la jugadora.");
    if (!Number.isInteger(number) || number < 0 || number > 99) {
      return setError("El dorsal debe ser un número entre 0 y 99.");
    }
    if (players.some((x) => x.id !== p.id && x.number === number)) {
      return setError(`El dorsal ${number} ya está ocupado en este equipo.`);
    }

    updatePlayer(p.id, {
      name,
      number,
      position: draft.position,
      isLibero: draft.position === "libero",
    });
    setEditingId(null);
  }

  function rowKeys(event: React.KeyboardEvent, p: Player) {
    if (event.key === "Enter") {
      event.preventDefault();
      saveEdit(p);
    } else if (event.key === "Escape") {
      event.preventDefault();
      cancelEdit();
    }
  }

  return (
    <div className="grid grid-cols-12 items-start gap-4">
      {/* Mi equipo */}
      <section aria-label="Plantilla" className="card col-span-12 flex flex-col gap-4 p-4 lg:col-span-7 lg:p-5">
        <header className="flex items-start justify-between gap-3">
          {editingTeam ? (
            <form
              className="flex min-w-0 flex-1 items-center gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                if (teamName.trim()) renameTeam(team.id, teamName.trim());
                setEditingTeam(false);
              }}
            >
              <input
                value={teamName}
                onChange={(e) => setTeamName(e.target.value)}
                className="field font-display text-[18px] font-semibold"
                autoFocus
              />
              <button type="submit" className="btn btn-primary h-11 px-3 text-[12px]">
                Guardar
              </button>
            </form>
          ) : (
            <div>
              <h1 className="font-display text-[24px] font-bold leading-tight text-ink">
                Mi equipo · {team.name}
              </h1>
              <p className="mt-0.5 text-[12px] text-muted">
                Alta de jugadoras con nombre y número de dorsal.
              </p>
              <button
                type="button"
                onClick={() => {
                  setTeamName(team.name);
                  setEditingTeam(true);
                }}
                className="mt-1 text-[11px] font-semibold text-plum underline-offset-2 hover:underline"
              >
                Editar nombre
              </button>
              <Link
                href="/club"
                className="ml-2 mt-1 inline-block text-[11px] font-semibold text-muted underline-offset-2 hover:text-ink hover:underline"
              >
                Cambiar de equipo
              </Link>
            </div>
          )}
          <span className="badge badge-green shrink-0">{players.length} jugadoras</span>
        </header>

        <StaffForm key={team.id} team={team} />

        <form
          onSubmit={submitPlayer}
          className="grid grid-cols-12 items-end gap-2 rounded-md border border-line bg-surface-2 p-3"
        >
          <label className="col-span-12 flex flex-col sm:col-span-4">
            <span className="mb-1 text-[11px] font-semibold text-ink">Nombre de jugadora</span>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ej. Sofía Cambra"
              className="field"
            />
          </label>
          <label className="col-span-4 flex flex-col sm:col-span-2">
            <span className="mb-1 text-[11px] font-semibold text-ink">Dorsal</span>
            <input
              value={number}
              onChange={(e) => setNumber(e.target.value)}
              inputMode="numeric"
              placeholder="16"
              className="field text-center font-mono"
            />
          </label>
          <label className="col-span-8 flex flex-col sm:col-span-3">
            <span className="mb-1 text-[11px] font-semibold text-ink">Posición</span>
            <select
              value={position}
              onChange={(e) => setPosition(e.target.value as PlayerPosition)}
              className="field px-2"
            >
              {POSITIONS.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label}
                </option>
              ))}
            </select>
          </label>
          <button type="submit" className="btn btn-primary col-span-12 sm:col-span-3">
            Añadir
          </button>
          <p className="col-span-12 text-[10px] leading-snug text-muted">
            {POSITION_HINT[position] ?? "Especialización orientativa; no condiciona el juego."}
          </p>
        </form>

        {error && (
          <p className="rounded-md border border-brick bg-brick-soft px-3 py-2 text-[12px] text-brick-ink">
            {error}
          </p>
        )}

        <div className="overflow-x-auto rounded-md border border-line">
          <table className="table">
            <thead>
              <tr>
                <th>Dorsal</th>
                <th>Jugadora</th>
                <th className="text-right">Sets</th>
                <th className="text-right">Minutos</th>
                <th aria-label="Acciones" />
              </tr>
            </thead>
            <tbody>
              {players.map((p) => {
                const t = totals.get(p.id);
                const pos = POSITIONS.find((x) => x.id === p.position);
                const editing = editingId === p.id;

                return (
                  <tr key={p.id} className={editing ? "bg-surface-3/70" : undefined}>
                    <td className="font-mono font-semibold text-plum">
                      {editing ? (
                        <input
                          value={draft.number}
                          onChange={(e) => setDraft((d) => ({ ...d, number: e.target.value }))}
                          onKeyDown={(e) => rowKeys(e, p)}
                          inputMode="numeric"
                          maxLength={2}
                          aria-label={`Dorsal de ${p.name}`}
                          className="field h-9 w-16 min-h-0 px-2 text-center font-mono text-[12px]"
                        />
                      ) : (
                        `#${String(p.number).padStart(2, "0")}`
                      )}
                    </td>

                    <td>
                      {editing ? (
                        <div className="flex items-center gap-1.5">
                          <input
                            value={draft.name}
                            onChange={(e) => setDraft((d) => ({ ...d, name: e.target.value }))}
                            onKeyDown={(e) => rowKeys(e, p)}
                            aria-label={`Nombre de ${p.name}`}
                            className="field h-9 min-h-0 min-w-32 flex-1 px-2 text-[12px]"
                            autoFocus
                          />
                          <select
                            value={draft.position}
                            onChange={(e) =>
                              setDraft((d) => ({
                                ...d,
                                position: e.target.value as PlayerPosition,
                              }))
                            }
                            onKeyDown={(e) => rowKeys(e, p)}
                            aria-label={`Posición de ${p.name}`}
                            className="field h-9 min-h-0 w-28 px-1.5 text-[11px]"
                          >
                            {POSITIONS.map((x) => (
                              <option key={x.id} value={x.id}>
                                {x.label}
                              </option>
                            ))}
                          </select>
                        </div>
                      ) : (
                        <>
                          <span className="block font-semibold text-ink">{p.name}</span>
                          <span className="text-[11px] text-muted">{pos?.label ?? p.position}</span>
                        </>
                      )}
                    </td>

                    <td className="tnum text-right font-mono">{t?.sets ?? 0}</td>
                    <td className="tnum text-right font-mono">{formatClock(t?.ms ?? 0)}</td>
                    <td className="text-right">
                      {editing ? (
                        <div className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => saveEdit(p)}
                            className="grid h-7 w-7 place-items-center rounded text-green transition-colors hover:bg-green-soft"
                            aria-label={`Guardar cambios de ${p.name}`}
                            title="Guardar"
                          >
                            <CheckIcon />
                          </button>
                          <button
                            type="button"
                            onClick={cancelEdit}
                            className="grid h-7 w-7 place-items-center rounded text-muted transition-colors hover:bg-surface-4 hover:text-ink"
                            aria-label="Cancelar edición"
                            title="Cancelar"
                          >
                            <CloseIcon />
                          </button>
                        </div>
                      ) : (
                        <div className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => startEdit(p)}
                            className="grid h-7 w-7 place-items-center rounded text-muted transition-colors hover:bg-plum-soft hover:text-plum-ink"
                            aria-label={`Editar a ${p.name}`}
                            title="Editar"
                          >
                            <PencilIcon />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              if (confirm(`¿Quitar a ${p.name} de la plantilla?`)) removePlayer(p.id);
                            }}
                            className="grid h-7 w-7 place-items-center rounded text-muted transition-colors hover:bg-brick-soft hover:text-brick-ink"
                            aria-label={`Quitar a ${p.name}`}
                            title="Quitar"
                          >
                            <CloseIcon />
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
              {players.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-muted">
                    Añade la primera jugadora.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Rivales */}
      <section aria-label="Equipos rivales" className="card col-span-12 flex flex-col gap-4 p-4 lg:col-span-5 lg:p-5">
        <header>
          <h2 className="font-display text-[19px] font-semibold text-ink">Equipos rivales</h2>
          <p className="mt-0.5 text-[12px] text-muted">
            Registro simplificado: solo nombre de equipo, sin plantilla de jugadoras.
          </p>
        </header>

        <form
          onSubmit={submitRival}
          className="flex items-end gap-2 rounded-md border border-line bg-surface-2 p-3"
        >
          <label className="flex flex-1 flex-col">
            <span className="mb-1 text-[11px] font-semibold text-ink">Nombre del equipo rival</span>
            <input
              value={rivalName}
              onChange={(e) => setRivalName(e.target.value)}
              placeholder="Ej. CV Paterna"
              className="field"
            />
          </label>
          <button type="submit" className="btn btn-primary shrink-0 px-3">
            Dar de alta
          </button>
        </form>

        <ul className="flex flex-col gap-2">
          {sortedRivals.map((o) => {
            const count = matchesByOpponent.get(o.id) ?? 0;
            return (
              <li
                key={o.id}
                className="flex items-center justify-between gap-2 rounded-md border border-line bg-surface-2 px-3 py-2.5"
              >
                {editingRival === o.id ? (
                  <form
                    className="flex min-w-0 flex-1 items-center gap-1.5"
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (rivalDraft.trim()) renameOpponent(o.id, rivalDraft.trim());
                      setEditingRival(null);
                    }}
                  >
                    <input
                      value={rivalDraft}
                      onChange={(e) => setRivalDraft(e.target.value)}
                      className="field h-9 min-h-9"
                      autoFocus
                    />
                    <button type="submit" className="btn btn-primary h-9 px-2 text-[11px]">
                      OK
                    </button>
                  </form>
                ) : (
                  <>
                    <span className="flex min-w-0 items-center gap-2">
                      <ShieldIcon />
                      <span className="truncate text-[14px] font-medium text-ink">{o.name}</span>
                    </span>
                    <span className="flex shrink-0 items-center gap-2">
                      <span className="text-[11px] text-muted">
                        {count} {count === 1 ? "partido" : "partidos"}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingRival(o.id);
                          setRivalDraft(o.name);
                        }}
                        className="text-[11px] text-muted hover:text-ink"
                      >
                        Editar
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (confirm(`¿Eliminar a ${o.name} de rivales?`)) removeOpponent(o.id);
                        }}
                        className="text-[11px] text-muted hover:text-brick"
                      >
                        ✕
                      </button>
                    </span>
                  </>
                )}
              </li>
            );
          })}
          {sortedRivals.length === 0 && (
            <li className="rounded-md border border-dashed border-line px-3 py-6 text-center text-[12px] text-muted">
              Añade el primer rival para poder crear partidos.
            </li>
          )}
        </ul>
      </section>
    </div>
  );
}

function StaffForm({ team }: { team: Team }) {
  const [coach, setCoach] = useState(team.coach ?? "");
  const [assistant, setAssistant] = useState(team.assistant ?? "");
  const [saved, setSaved] = useState(false);

  function submit(event: React.FormEvent) {
    event.preventDefault();
    updateTeamStaff(team.id, { coach: coach.trim(), assistant: assistant.trim() });
    setSaved(true);
  }

  return (
    <form
      onSubmit={submit}
      className="grid grid-cols-12 items-end gap-2 rounded-md border border-line bg-surface-2 p-3"
    >
      <div className="col-span-12 flex items-center justify-between gap-2">
        <span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-fog">
          Cuerpo técnico
        </span>
        <span className="text-[10px] text-muted">
          {saved ? <span className="font-semibold text-green">Guardado</span> : "Solo texto"}
        </span>
      </div>

      <label className="col-span-12 flex flex-col sm:col-span-5">
        <span className="mb-1 text-[11px] font-semibold text-ink">Entrenadora</span>
        <input
          value={coach}
          onChange={(e) => {
            setCoach(e.target.value);
            setSaved(false);
          }}
          placeholder="Nombre de la entrenadora"
          className="field"
        />
      </label>

      <label className="col-span-12 flex flex-col sm:col-span-5">
        <span className="mb-1 text-[11px] font-semibold text-ink">Asistente</span>
        <input
          value={assistant}
          onChange={(e) => {
            setAssistant(e.target.value);
            setSaved(false);
          }}
          placeholder="Nombre del asistente"
          className="field"
        />
      </label>

      <button type="submit" className="btn btn-outline col-span-12 sm:col-span-2">
        Guardar
      </button>
    </form>
  );
}

function ShieldIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden className={cn("shrink-0 text-brick")}>
      <path d="M12 3 5 6v5c0 4.2 3 7.6 7 9 4-1.4 7-4.8 7-9V6z" />
    </svg>
  );
}

function PencilIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M4 20h4l10.5-10.5a2.1 2.1 0 0 0-3-3L5 17v3Z" />
      <path d="m13.5 6.5 3 3" />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="m5 12 5 5L20 6" />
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
