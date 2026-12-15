"use client";

import { useMemo, useState } from "react";
import {
  addPlayer,
  removePlayer,
  renameTeam,
  teamPlayers,
  updatePlayer,
  useDb,
  type Player,
  type PlayerPosition,
} from "@/lib/local/store";
import {
  isSeniorCategory,
  playerYearLabel,
  PLAYER_POSITION_OPTIONS,
} from "@/lib/domain/roster";

/** Alta, edición y baja de jugadoras de un equipo concreto. */
export function SquadEditor({
  teamId,
  teamName,
  teamCategory,
}: {
  teamId: string;
  teamName: string;
  teamCategory: string;
}) {
  const db = useDb();
  const players = useMemo(() => teamPlayers(db, teamId), [db, teamId]);
  const senior = isSeniorCategory(teamCategory);

  const [teamNameDraft, setTeamNameDraft] = useState(teamName);
  const [teamError, setTeamError] = useState<string | null>(null);

  const [name, setName] = useState("");
  const [number, setNumber] = useState("");
  const [position, setPosition] = useState<PlayerPosition>("polivalente");
  const [categoryYear, setCategoryYear] = useState<"" | "1" | "2">("");
  const [birthYear, setBirthYear] = useState("");
  const [error, setError] = useState<string | null>(null);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState<{
    name: string;
    number: string;
    position: PlayerPosition;
    categoryYear: "" | "1" | "2";
    birthYear: string;
  }>({
    name: "",
    number: "",
    position: "polivalente",
    categoryYear: "",
    birthYear: "",
  });

  function saveTeamName(event: React.FormEvent) {
    event.preventDefault();
    setTeamError(null);
    const value = teamNameDraft.trim();
    if (!value) return setTeamError("Escribe un nombre para el equipo.");
    renameTeam(teamId, value);
    setTeamNameDraft(value);
  }

  function parseYearFields(
    catYear: "" | "1" | "2",
    yearString: string,
  ): { ok: true; categoryYear: 1 | 2 | null; birthYear: number | null } | { ok: false; error: string } {
    if (senior) {
      const raw = yearString.trim();
      if (!raw) return { ok: true, categoryYear: null, birthYear: null };
      const year = Number(raw);
      if (!Number.isInteger(year) || year < 1900 || year > 2100) {
        return { ok: false, error: "El año de nacimiento debe ser un número de 4 cifras." };
      }
      return { ok: true, categoryYear: null, birthYear: year };
    }
    return {
      ok: true,
      categoryYear: catYear === "1" ? 1 : catYear === "2" ? 2 : null,
      birthYear: null,
    };
  }

  function submit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    const num = Number(number);
    if (!name.trim()) return setError("Escribe el nombre de la jugadora.");
    if (!Number.isInteger(num) || num < 0 || num > 99) {
      return setError("El dorsal debe ser un número entre 0 y 99.");
    }
    const yearFields = parseYearFields(categoryYear, birthYear);
    if (!yearFields.ok) return setError(yearFields.error);
    const result = addPlayer(teamId, {
      name,
      number: num,
      position,
      categoryYear: yearFields.categoryYear,
      birthYear: yearFields.birthYear,
    });
    if (!result.ok) return setError(result.error);
    setName("");
    setNumber("");
    setCategoryYear("");
    setBirthYear("");
  }

  function startEdit(p: Player) {
    setError(null);
    setEditingId(p.id);
    setDraft({
      name: p.name,
      number: String(p.number),
      position: p.position,
      categoryYear: p.categoryYear === 1 ? "1" : p.categoryYear === 2 ? "2" : "",
      birthYear: p.birthYear ? String(p.birthYear) : "",
    });
  }

  function saveEdit(p: Player) {
    setError(null);
    const value = draft.name.trim();
    const num = Number(draft.number);
    if (!value) return setError("Escribe el nombre de la jugadora.");
    if (!Number.isInteger(num) || num < 0 || num > 99) {
      return setError("El dorsal debe ser un número entre 0 y 99.");
    }
    if (players.some((x) => x.id !== p.id && x.number === num)) {
      return setError(`El dorsal ${num} ya está ocupado en este equipo.`);
    }
    const yearFields = parseYearFields(draft.categoryYear, draft.birthYear);
    if (!yearFields.ok) return setError(yearFields.error);
    updatePlayer(p.id, {
      name: value,
      number: num,
      position: draft.position,
      isLibero: draft.position === "libero",
      categoryYear: yearFields.categoryYear,
      birthYear: yearFields.birthYear,
    });
    setEditingId(null);
  }

  function keys(event: React.KeyboardEvent, p: Player) {
    if (event.key === "Enter") {
      event.preventDefault();
      saveEdit(p);
    } else if (event.key === "Escape") {
      event.preventDefault();
      setEditingId(null);
    }
  }

  return (
    <div className="flex flex-col gap-3 rounded-md border border-line bg-surface p-3">
      <form onSubmit={saveTeamName} className="flex flex-wrap items-end gap-2 border-b border-line pb-3">
        <label className="flex min-w-0 flex-1 flex-col">
          <span className="mb-1 text-[11px] font-semibold text-ink">Nombre del equipo</span>
          <input
            value={teamNameDraft}
            onChange={(e) => {
              setTeamNameDraft(e.target.value);
              setTeamError(null);
            }}
            placeholder="Nombre del equipo"
            aria-label={`Nombre del equipo ${teamName}`}
            className="field h-9 min-h-0 text-[13px]"
          />
        </label>
        <button
          type="submit"
          disabled={teamNameDraft.trim() === teamName}
          className="btn btn-soft h-9 min-h-0 px-3 text-[11px] disabled:opacity-50"
        >
          Guardar nombre
        </button>
        {teamError && <p className="w-full text-[11px] text-brick">{teamError}</p>}
      </form>

      <form onSubmit={submit} className="grid grid-cols-12 items-end gap-2">
        <label className="col-span-12 flex flex-col sm:col-span-3">
          <span className="mb-1 text-[11px] font-semibold text-ink">Nombre</span>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Ej. Sofía Cambra"
            className="field h-10 min-h-0 text-[13px]"
          />
        </label>
        <label className="col-span-4 flex flex-col sm:col-span-2">
          <span className="mb-1 text-[11px] font-semibold text-ink">Dorsal</span>
          <input
            value={number}
            onChange={(e) => setNumber(e.target.value)}
            inputMode="numeric"
            placeholder="16"
            className="field h-10 min-h-0 text-center font-mono text-[13px]"
          />
        </label>
        <label className="col-span-8 flex flex-col sm:col-span-3">
          <span className="mb-1 text-[11px] font-semibold text-ink">Posición</span>
          <select
            value={position}
            onChange={(e) => setPosition(e.target.value as PlayerPosition)}
            className="field h-10 min-h-0 px-1.5 text-[12px]"
          >
            {PLAYER_POSITION_OPTIONS.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label}
              </option>
            ))}
          </select>
        </label>
        <label className="col-span-12 flex flex-col sm:col-span-2">
          <span className="mb-1 text-[11px] font-semibold text-ink">
            {senior ? "Nacimiento" : "Año"}
          </span>
          {senior ? (
            <input
              value={birthYear}
              onChange={(e) => setBirthYear(e.target.value.replace(/\D/g, "").slice(0, 4))}
              inputMode="numeric"
              maxLength={4}
              placeholder="2004"
              aria-label="Año de nacimiento"
              className="field h-10 min-h-0 px-1 text-center font-mono text-[12px]"
            />
          ) : (
            <select
              value={categoryYear}
              onChange={(e) => setCategoryYear(e.target.value as "" | "1" | "2")}
              aria-label="Año de categoría"
              className="field h-10 min-h-0 px-1 text-[12px]"
            >
              <option value="">Vacío</option>
              <option value="1">1.er año</option>
              <option value="2">2.º año</option>
            </select>
          )}
        </label>
        <button type="submit" className="btn btn-primary col-span-12 h-10 min-h-0 text-[12px] sm:col-span-2">
          Añadir
        </button>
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
              <th>{senior ? "Nacimiento" : "Año"}</th>
              <th aria-label="Acciones" />
            </tr>
          </thead>
          <tbody>
            {players.map((p) => {
              const editing = editingId === p.id;
              const pos = PLAYER_POSITION_OPTIONS.find((x) => x.id === p.position);
              return (
                <tr key={p.id} className={editing ? "bg-surface-3/70" : undefined}>
                  <td className="w-20 font-mono font-semibold text-plum">
                    {editing ? (
                      <input
                        value={draft.number}
                        onChange={(e) => setDraft((d) => ({ ...d, number: e.target.value }))}
                        onKeyDown={(e) => keys(e, p)}
                        inputMode="numeric"
                        maxLength={2}
                        aria-label={`Dorsal de ${p.name}`}
                        className="field h-8 w-14 min-h-0 px-1 text-center text-[12px]"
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
                          onKeyDown={(e) => keys(e, p)}
                          aria-label={`Nombre de ${p.name}`}
                          className="field h-8 min-h-0 min-w-28 flex-1 px-2 text-[12px]"
                          autoFocus
                        />
                        <select
                          value={draft.position}
                          onChange={(e) =>
                            setDraft((d) => ({ ...d, position: e.target.value as PlayerPosition }))
                          }
                          onKeyDown={(e) => keys(e, p)}
                          aria-label={`Posición de ${p.name}`}
                          className="field h-8 min-h-0 w-28 px-1.5 text-[11px]"
                        >
                          {PLAYER_POSITION_OPTIONS.map((x) => (
                            <option key={x.id} value={x.id}>
                              {x.label}
                            </option>
                          ))}
                        </select>
                      </div>
                    ) : (
                      <>
                        <span className="block text-[13px] font-semibold text-ink">{p.name}</span>
                        <span className="text-[11px] text-muted">{pos?.label ?? p.position}</span>
                      </>
                    )}
                  </td>
                  <td className="w-28">
                    {editing ? (
                      senior ? (
                        <input
                          value={draft.birthYear}
                          onChange={(e) =>
                            setDraft((d) => ({
                              ...d,
                              birthYear: e.target.value.replace(/\D/g, "").slice(0, 4),
                            }))
                          }
                          onKeyDown={(e) => keys(e, p)}
                          inputMode="numeric"
                          maxLength={4}
                          placeholder="Vacío"
                          aria-label={`Año de nacimiento de ${p.name}`}
                          className="field h-8 w-20 min-h-0 px-1 text-center font-mono text-[11px]"
                        />
                      ) : (
                        <select
                          value={draft.categoryYear}
                          onChange={(e) =>
                            setDraft((d) => ({
                              ...d,
                              categoryYear: e.target.value as "" | "1" | "2",
                            }))
                          }
                          onKeyDown={(e) => keys(e, p)}
                          aria-label={`Año de categoría de ${p.name}`}
                          className="field h-8 min-h-0 w-24 px-1 text-[11px]"
                        >
                          <option value="">Vacío</option>
                          <option value="1">1.er año</option>
                          <option value="2">2.º año</option>
                        </select>
                      )
                    ) : (
                      <span className="font-mono text-[11px] text-muted">
                        {playerYearLabel(p, teamCategory)}
                      </span>
                    )}
                  </td>
                  <td className="text-right">
                    {editing ? (
                      <div className="flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => saveEdit(p)}
                          className="grid h-7 w-7 place-items-center rounded text-green hover:bg-green-soft"
                          aria-label={`Guardar cambios de ${p.name}`}
                        >
                          <CheckIcon />
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          className="grid h-7 w-7 place-items-center rounded text-muted hover:bg-surface-4 hover:text-ink"
                          aria-label="Cancelar edición"
                        >
                          <CloseIcon />
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => startEdit(p)}
                          className="grid h-7 w-7 place-items-center rounded text-muted hover:bg-plum-soft hover:text-plum-ink"
                          aria-label={`Editar a ${p.name}`}
                        >
                          <PencilIcon />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (confirm(`¿Quitar a ${p.name} de ${teamName}?`)) removePlayer(p.id);
                          }}
                          className="grid h-7 w-7 place-items-center rounded text-muted hover:bg-brick-soft hover:text-brick-ink"
                          aria-label={`Quitar a ${p.name}`}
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
                <td colSpan={4} className="py-6 text-center text-[12px] text-muted">
                  Este equipo aún no tiene jugadoras.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <p className="text-[10px] text-muted">
        {players.length} {players.length === 1 ? "jugadora" : "jugadoras"} en {teamName}
      </p>
    </div>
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
