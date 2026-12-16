"use client";

import { useMemo, useRef, useState } from "react";
import {
  addPlayer,
  addTeamLink,
  createOpponent,
  createTeam,
  getActiveTeam,
  removeOpponent,
  removePlayer,
  removeTeamLink,
  renameOpponent,
  updateTeam,
  setActiveTeam,
  setOpponentCategory,
  setOpponentLogo,
  teamOpponents,
  teamPlayers,
  uncategorizedOpponents,
  updatePlayer,
  updateTeamStaff,
  useDb,
  TEAM_CATEGORIES,
  categoryKey,
  type Player,
  type PlayerPosition,
  type Team,
  type TeamCategoryInput,
} from "@/lib/local/store";
import { describeTeamCategory, genderLabel } from "@/lib/domain/competitions";
import { CategoryPicker } from "@/components/team/category-picker";
import { computeStats } from "@/lib/domain/stats";
import { getRules } from "@/lib/domain/rules";
import {
  isSeniorCategory,
  playerYearLabel,
  PLAYER_POSITION_OPTIONS,
} from "@/lib/domain/roster";
import { formatClock } from "@/lib/utils";
import { cn } from "@/lib/utils";
import { resizeLogo } from "@/lib/image";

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
  const [categoryYear, setCategoryYear] = useState<"" | "1" | "2">("");
  const [birthYear, setBirthYear] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [editingTeam, setEditingTeam] = useState(false);
  const [teamName, setTeamName] = useState(team?.name ?? "");
  const [teamCategory, setTeamCategory] = useState<TeamCategoryInput>({ category: "Alevín" });

  const [newTeamName, setNewTeamName] = useState("");
  const [newTeamCategory, setNewTeamCategory] = useState<TeamCategoryInput>({ category: "Alevín" });
  const [newTeamError, setNewTeamError] = useState<string | null>(null);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState<{
    name: string;
    number: string;
    position: PlayerPosition;
    categoryYear: "" | "1" | "2";
    birthYear: string;
  }>({ name: "", number: "", position: "polivalente", categoryYear: "", birthYear: "" });

  const [rivalName, setRivalName] = useState("");
  const [editingRival, setEditingRival] = useState<string | null>(null);
  const [rivalDraft, setRivalDraft] = useState("");
  const [rivalCategoryDraft, setRivalCategoryDraft] = useState("");
  const [rivalError, setRivalError] = useState<string | null>(null);
  const [logoRivalId, setLogoRivalId] = useState<string | null>(null);
  const logoInputRef = useRef<HTMLInputElement>(null);

  async function onRivalLogoFile(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    const targetId = logoRivalId;
    event.target.value = "";
    setLogoRivalId(null);
    if (!file || !targetId) return;
    setRivalError(null);
    if (!file.type.startsWith("image/")) {
      setRivalError("El logo debe ser una imagen (PNG, JPG, SVG…).");
      return;
    }
    try {
      setOpponentLogo(targetId, await resizeLogo(file));
    } catch {
      setRivalError("No se pudo leer la imagen.");
    }
  }

  /** Totales de temporada por jugadora. */
  const totals = useMemo(() => {
    const acc = new Map<string, { sets: number; ms: number; points: number }>();
    for (const match of db.matches) {
      if (match.deletedAt) continue;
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
    for (const m of db.matches) {
      if (m.deletedAt) continue;
      acc.set(m.opponentId, (acc.get(m.opponentId) ?? 0) + 1);
    }
    return acc;
  }, [db.matches]);

  const sortedRivals = team ? teamOpponents(db, team) : [];
  const unassignedRivals = uncategorizedOpponents(db);
  /** Otros equipos de la misma categoría, que comparten estos rivales. */
  const sameCategoryTeams = team
    ? db.teams.filter((t) => t.id !== team.id && categoryKey(t.category) === categoryKey(team.category))
    : [];
  /** Categorías a las que se puede mover un rival: las del club primero. */
  const categoryOptions: string[] = [];
  for (const c of [...db.teams.map((t) => t.category), ...TEAM_CATEGORIES]) {
    if (!categoryOptions.some((x) => categoryKey(x) === categoryKey(c))) categoryOptions.push(c);
  }

  function switchTeam(id: string) {
    if (id === team?.id) return;
    setActiveTeam(id);
    setEditingTeam(false);
    setEditingId(null);
    setEditingRival(null);
    setError(null);
    setRivalError(null);
  }

  if (!team) {
    return <p className="py-10 text-center text-muted">No hay equipo configurado.</p>;
  }

  const senior = isSeniorCategory(team.category);

  function parseYearFields(
    catYear: "" | "1" | "2",
    yearString: string,
  ):
    | { ok: true; categoryYear: 1 | 2 | null; birthYear: number | null }
    | { ok: false; error: string } {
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

  function submitTeam(e: React.FormEvent) {
    e.preventDefault();
    setNewTeamError(null);
    if (!newTeamName.trim()) return setNewTeamError("Escribe un nombre para el equipo.");
    if (db.teams.some((t) => t.name.toLowerCase() === newTeamName.trim().toLowerCase())) {
      return setNewTeamError("Ya existe un equipo con ese nombre.");
    }
    const created = createTeam(newTeamName, newTeamCategory);
    setNewTeamName("");
    setNewTeamCategory({ category: newTeamCategory.category });
    setNewTeamError(null);
    switchTeam(created.id);
  }

  function submitPlayer(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!name.trim()) return setError("Escribe el nombre de la jugadora.");
    let num: number | null = null;
    if (number.trim() !== "") {
      num = Number(number);
      if (!Number.isInteger(num) || num < 0 || num > 99) {
        return setError("El dorsal debe ser un número entre 0 y 99.");
      }
    }
    const yearFields = parseYearFields(categoryYear, birthYear);
    if (!yearFields.ok) return setError(yearFields.error);
    const result = addPlayer(team!.id, {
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

  function submitRival(e: React.FormEvent) {
    e.preventDefault();
    if (!rivalName.trim()) return;
    createOpponent(rivalName, team!.category);
    setRivalName("");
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
    const yearFields = parseYearFields(draft.categoryYear, draft.birthYear);
    if (!yearFields.ok) return setError(yearFields.error);

    updatePlayer(p.id, {
      name,
      number,
      position: draft.position,
      isLibero: draft.position === "libero",
      categoryYear: yearFields.categoryYear,
      birthYear: yearFields.birthYear,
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
      {/* Selector de equipo */}
      <nav aria-label="Equipos del club" className="col-span-12 flex flex-col gap-2">
        <p className="eyebrow">Equipos del club · {db.teams.length}</p>
        <div className="flex flex-wrap gap-2" role="tablist">
          {db.teams.map((t) => {
            const active = t.id === team.id;
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => switchTeam(t.id)}
                className={cn(
                  "flex min-h-11 flex-col items-start rounded-md border px-3 py-1.5 text-left transition-colors",
                  active
                    ? "border-green bg-surface text-ink shadow-sm"
                    : "border-line bg-surface-2 text-muted hover:border-plum hover:text-ink",
                )}
              >
                <span className="text-[13px] font-semibold leading-tight">{t.name}</span>
                <span className="text-[11px] leading-tight">
                  {[t.category, genderLabel(t.gender)].filter(Boolean).join(" ")}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Mi equipo */}
      <section aria-label="Plantilla" className="card col-span-12 flex flex-col gap-4 p-4 lg:col-span-7 lg:p-5">
        <header className="flex items-start justify-between gap-3">
          {editingTeam ? (
            <form
              className="flex min-w-0 flex-1 flex-col gap-3"
              onSubmit={(e) => {
                e.preventDefault();
                updateTeam(team.id, { name: teamName, ...teamCategory });
                setEditingTeam(false);
              }}
            >
              <label className="flex flex-col">
                <span className="label">Nombre del equipo</span>
                <input
                  value={teamName}
                  onChange={(e) => setTeamName(e.target.value)}
                  className="field font-display text-[18px] font-semibold"
                  autoFocus
                />
              </label>
              <CategoryPicker value={teamCategory} onChange={setTeamCategory} />
              <div className="flex gap-2">
                <button type="submit" className="btn btn-primary h-11 px-3 text-[12px]">
                  Guardar
                </button>
                <button
                  type="button"
                  onClick={() => setEditingTeam(false)}
                  className="btn btn-ghost h-11 px-3 text-[12px]"
                >
                  Cancelar
                </button>
              </div>
            </form>
          ) : (
            <div>
              <h1 className="font-display text-[24px] font-bold leading-tight text-ink">
                Mi equipo · {team.name}
              </h1>
              <p className="mt-0.5 text-[13px] font-semibold text-plum">
                {describeTeamCategory(team)}
              </p>
              <p className="mt-0.5 text-[12px] text-muted">
                Alta de jugadoras con nombre y número de dorsal.
              </p>
              <button
                type="button"
                onClick={() => {
                  setTeamName(team.name);
                  setTeamCategory({
                    category: team.category,
                    gender: team.gender ?? null,
                    competition: team.competition ?? null,
                  });
                  setEditingTeam(true);
                }}
                className="mt-1 text-[11px] font-semibold text-plum underline-offset-2 hover:underline"
              >
                Editar equipo
              </button>
            </div>
          )}
          <span className="badge badge-green shrink-0">{players.length} jugadoras</span>
        </header>

        <StaffForm key={team.id} team={team} />

        <form
          onSubmit={submitPlayer}
          className="grid grid-cols-12 items-end gap-2 rounded-md border border-line bg-surface-2 p-3"
        >
          <label className="col-span-12 flex flex-col sm:col-span-3">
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
              placeholder="Auto"
              aria-label="Dorsal (vacío para asignar el siguiente libre)"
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
                className="field px-1 text-center font-mono text-[12px]"
              />
            ) : (
              <select
                value={categoryYear}
                onChange={(e) => setCategoryYear(e.target.value as "" | "1" | "2")}
                aria-label="Año de categoría"
                className="field px-1 text-[12px]"
              >
                <option value="">Vacío</option>
                <option value="1">1.er año</option>
                <option value="2">2.º año</option>
              </select>
            )}
          </label>
          <button type="submit" className="btn btn-primary col-span-12 sm:col-span-2">
            Añadir
          </button>
          <p className="col-span-12 text-[10px] leading-snug text-muted">
            {POSITION_HINT[position] ?? "Especialización orientativa; no condiciona el juego."}{" "}
            Si dejas el dorsal vacío se asigna el siguiente número libre.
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
                <th>{senior ? "Nacimiento" : "Año"}</th>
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
                            onKeyDown={(e) => rowKeys(e, p)}
                            inputMode="numeric"
                            maxLength={4}
                            placeholder="Vacío"
                            aria-label={`Año de nacimiento de ${p.name}`}
                            className="field h-9 w-20 min-h-0 px-1 text-center font-mono text-[11px]"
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
                            onKeyDown={(e) => rowKeys(e, p)}
                            aria-label={`Año de categoría de ${p.name}`}
                            className="field h-9 min-h-0 w-24 px-1 text-[11px]"
                          >
                            <option value="">Vacío</option>
                            <option value="1">1.er año</option>
                            <option value="2">2.º año</option>
                          </select>
                        )
                      ) : (
                        <span className="font-mono text-[11px] text-muted">
                          {playerYearLabel(p, team.category)}
                        </span>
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
                  <td colSpan={6} className="py-8 text-center text-muted">
                    Añade la primera jugadora.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Enlaces, rivales y alta de equipos */}
      <div className="col-span-12 flex flex-col gap-4 lg:col-span-5">
      <LinksCard team={team} />
      <section aria-label="Equipos rivales" className="card flex flex-col gap-4 p-4 lg:p-5">
        <header>
          <h2 className="font-display text-[19px] font-semibold text-ink">
            Equipos rivales · {team.category}
          </h2>
          <p className="mt-0.5 text-[12px] text-muted">
            {sameCategoryTeams.length > 0
              ? `Compartidos con ${sameCategoryTeams.map((t) => t.name).join(", ")} (misma categoría).`
              : "Solo para los equipos de esta categoría."}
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

        <input
          ref={logoInputRef}
          type="file"
          accept="image/*"
          onChange={onRivalLogoFile}
          className="hidden"
          aria-label="Subir logo del equipo rival"
        />
        {rivalError && (
          <p className="rounded-md border border-brick bg-brick-soft px-3 py-2 text-[11px] text-brick-ink">
            {rivalError}
          </p>
        )}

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
                      if (rivalCategoryDraft && categoryKey(rivalCategoryDraft) !== categoryKey(o.category)) {
                        setOpponentCategory(o.id, rivalCategoryDraft);
                      }
                      setEditingRival(null);
                    }}
                  >
                    <input
                      value={rivalDraft}
                      onChange={(e) => setRivalDraft(e.target.value)}
                      className="field h-9 min-h-9"
                      autoFocus
                    />
                    <select
                      value={rivalCategoryDraft}
                      onChange={(e) => setRivalCategoryDraft(e.target.value)}
                      aria-label={`Categoría de ${o.name}`}
                      className="field h-9 min-h-9 w-auto shrink-0 px-2 text-[12px]"
                    >
                      {categoryOptions.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                    <button type="submit" className="btn btn-primary h-9 px-2 text-[11px]">
                      OK
                    </button>
                  </form>
                ) : (
                  <>
                    <span className="flex min-w-0 items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setLogoRivalId(o.id);
                          logoInputRef.current?.click();
                        }}
                        title={o.logo ? "Cambiar logo" : "Subir logo"}
                        aria-label={
                          o.logo
                            ? `Cambiar logo de ${o.name}`
                            : `Subir logo de ${o.name}`
                        }
                        className="grid h-11 w-11 shrink-0 place-items-center overflow-hidden rounded-md border border-line bg-surface p-1 text-muted transition-colors hover:border-plum hover:text-plum"
                      >
                        {o.logo ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={o.logo}
                            alt={`Logo de ${o.name}`}
                            className="h-full w-full object-contain"
                          />
                        ) : (
                          <ShieldIcon />
                        )}
                      </button>
                      <span className="min-w-0">
                        <span className="block truncate text-[14px] font-medium text-ink">
                          {o.name}
                        </span>
                        <span className="text-[11px] text-muted">
                          {count} {count === 1 ? "partido" : "partidos"}
                        </span>
                      </span>
                    </span>
                    <span className="flex shrink-0 items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setLogoRivalId(o.id);
                          logoInputRef.current?.click();
                        }}
                        className="text-[11px] text-muted hover:text-plum"
                      >
                        {o.logo ? "Cambiar logo" : "Logo"}
                      </button>
                      {o.logo && (
                        <button
                          type="button"
                          onClick={() => setOpponentLogo(o.id, null)}
                          className="text-[11px] text-muted hover:text-brick"
                        >
                          Quitar logo
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setEditingRival(o.id);
                          setRivalDraft(o.name);
                          setRivalCategoryDraft(
                            categoryOptions.find(
                              (c) => categoryKey(c) === categoryKey(o.category ?? team.category),
                            ) ?? team.category,
                          );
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
              Añade el primer rival de {team.category} para poder crear partidos.
            </li>
          )}
        </ul>

        {unassignedRivals.length > 0 && (
          <div className="flex flex-col gap-2 rounded-md border border-dashed border-line p-3">
            <p className="text-[11px] text-muted">
              Rivales sin categoría (de antes de separar rivales por categoría). Asígnalos a la
              categoría que corresponda:
            </p>
            <ul className="flex flex-col gap-1.5">
              {unassignedRivals.map((o) => (
                <li key={o.id} className="flex items-center justify-between gap-2">
                  <span className="truncate text-[13px] text-ink">{o.name}</span>
                  <button
                    type="button"
                    onClick={() => setOpponentCategory(o.id, team.category)}
                    className="btn btn-soft h-8 min-h-0 shrink-0 px-2.5 text-[11px]"
                  >
                    Añadir a {team.category}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      <section aria-label="Añadir equipo" className="card flex flex-col gap-3 p-4 lg:p-5">
        <header>
          <h2 className="font-display text-[19px] font-semibold text-ink">Añadir equipo</h2>
          <p className="mt-0.5 text-[12px] text-muted">
            Aparecerá arriba, junto al resto de equipos del club.
          </p>
        </header>
        <form onSubmit={submitTeam} className="grid grid-cols-12 items-end gap-2">
          <label className="col-span-12 flex flex-col">
            <span className="mb-1 text-[11px] font-semibold text-ink">Nombre</span>
            <input
              value={newTeamName}
              onChange={(e) => {
                setNewTeamName(e.target.value);
                setNewTeamError(null);
              }}
              placeholder="Ej. VAO Alevín A"
              className="field h-10 min-h-0 text-[13px]"
            />
          </label>
          <div className="col-span-12">
            <CategoryPicker value={newTeamCategory} onChange={setNewTeamCategory} />
          </div>
          {newTeamError && (
            <p className="col-span-12 text-[11px] text-brick">{newTeamError}</p>
          )}
          <button type="submit" className="btn btn-primary col-span-12 h-10 min-h-0 text-[12px]">
            Añadir equipo
          </button>
        </form>
      </section>
      </div>
    </div>
  );
}

function LinksCard({ team }: { team: Team }) {
  const [label, setLabel] = useState("");
  const [url, setUrl] = useState("");
  const [error, setError] = useState<string | null>(null);
  const links = team.links ?? [];

  function submit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    const result = addTeamLink(team.id, { label, url });
    if (!result.ok) return setError(result.error);
    setLabel("");
    setUrl("");
  }

  return (
    <section aria-label="Enlaces interesantes" className="card flex flex-col gap-3 p-4 lg:p-5">
      <header>
        <h2 className="font-display text-[19px] font-semibold text-ink">Enlaces interesantes</h2>
        <p className="mt-0.5 text-[12px] text-muted">
          Recursos útiles del equipo: federación, clasificaciones, vídeos…
        </p>
      </header>

      <form onSubmit={submit} className="grid grid-cols-12 items-end gap-2">
        <label className="col-span-12 flex flex-col sm:col-span-5">
          <span className="mb-1 text-[11px] font-semibold text-ink">Texto</span>
          <input
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            placeholder="Ej. Clasificación"
            maxLength={80}
            className="field h-10 min-h-0 text-[13px]"
          />
        </label>
        <label className="col-span-12 flex flex-col sm:col-span-7">
          <span className="mb-1 text-[11px] font-semibold text-ink">URL</span>
          <input
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://…"
            inputMode="url"
            className="field h-10 min-h-0 text-[13px]"
          />
        </label>
        {error && <p className="col-span-12 text-[11px] text-brick">{error}</p>}
        <button type="submit" className="btn btn-primary col-span-12 h-10 min-h-0 text-[12px]">
          Añadir enlace
        </button>
      </form>

      {links.length > 0 ? (
        <ul className="flex flex-col gap-2">
          {links.map((link) => (
            <li
              key={link.id}
              className="flex items-center justify-between gap-2 rounded-md border border-line bg-surface-2 px-3 py-2"
            >
              <a
                href={link.url}
                target="_blank"
                rel="noreferrer"
                className="flex min-w-0 items-center gap-2 text-[13px] font-semibold text-plum underline-offset-2 hover:underline"
              >
                <LinkIcon />
                <span className="truncate">{link.label}</span>
              </a>
              <button
                type="button"
                onClick={() => removeTeamLink(team.id, link.id)}
                className="shrink-0 text-[11px] text-muted hover:text-brick"
                aria-label={`Quitar enlace ${link.label}`}
              >
                ✕
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="rounded-md border border-dashed border-line px-3 py-4 text-center text-[12px] text-muted">
          Todavía no hay enlaces.
        </p>
      )}
    </section>
  );
}

function LinkIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden className="shrink-0">
      <path d="M10 13a5 5 0 0 0 7.1 0l2-2a5 5 0 0 0-7.1-7.1l-1.1 1.1" />
      <path d="M14 11a5 5 0 0 0-7.1 0l-2 2A5 5 0 0 0 12 20.1l1.1-1.1" />
    </svg>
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
