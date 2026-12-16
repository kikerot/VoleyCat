"use client";

import { useEffect, useState } from "react";
import { CategoryPicker } from "@/components/team/category-picker";
import {
  createTeam,
  setActiveTeam,
  updateTeam,
  useDb,
  type Team,
  type TeamCategoryInput,
} from "@/lib/local/store";

/**
 * Ventana de alta y edición de equipo: nombre y selector de categoría
 * (categoría, sexo, nivel, competición, provincia y grupo).
 * Sin `team` da de alta uno nuevo y lo deja como equipo activo.
 */
export function TeamEditor({
  team,
  onClose,
  onCreated,
}: {
  team?: Team | null;
  onClose: () => void;
  /** Se llama tras dar de alta un equipo nuevo. */
  onCreated?: (team: Team) => void;
}) {
  const db = useDb();
  const [name, setName] = useState(team?.name ?? "");
  const [category, setCategory] = useState<TeamCategoryInput>(
    team
      ? { category: team.category, gender: team.gender ?? null, competition: team.competition ?? null }
      : { category: "Alevín" },
  );
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const clean = name.trim();
    if (!clean) return setError("Escribe un nombre para el equipo.");
    const key = clean.toLocaleLowerCase("es");
    if (db.teams.some((t) => t.id !== team?.id && t.name.trim().toLocaleLowerCase("es") === key)) {
      return setError("Ya existe un equipo con ese nombre.");
    }
    if (category.competition && !category.competition.name.trim()) {
      return setError("Escribe el nombre de la competición o elige una de la lista.");
    }
    if (team) {
      updateTeam(team.id, { name: clean, ...category });
    } else {
      const created = createTeam(clean, category);
      setActiveTeam(created.id);
      onClose();
      onCreated?.(created);
      return;
    }
    onClose();
  }

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-ink/45 p-4 backdrop-blur-sm"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <form
        role="dialog"
        aria-modal="true"
        aria-label={team ? "Editar equipo" : "Nuevo equipo"}
        onSubmit={submit}
        className="card flex max-h-[90dvh] w-full max-w-lg flex-col p-5"
      >
        <header className="flex items-start justify-between gap-3">
          <div>
            <p className="eyebrow">Equipos</p>
            <h2 className="mt-0.5 font-display text-[20px] font-bold text-ink">
              {team ? "Editar equipo" : "Nuevo equipo"}
            </h2>
            <p className="text-[11px] leading-snug text-muted">
              Los equipos de la misma categoría comparten rivales.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="grid h-8 w-8 place-items-center rounded-full text-muted hover:bg-surface-3 hover:text-ink"
            aria-label="Cerrar"
          >
            ✕
          </button>
        </header>

        <div className="mt-3 flex min-h-0 flex-col gap-3 overflow-y-auto pr-1">
          <label className="flex flex-col">
            <span className="label">Nombre del equipo</span>
            <input
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                setError(null);
              }}
              placeholder="Ej. VAO Alevín A"
              className="field"
              autoFocus
            />
          </label>
          <CategoryPicker
            value={category}
            onChange={(next) => {
              setCategory(next);
              setError(null);
            }}
          />
        </div>

        {error && <p className="mt-2 text-[11px] text-brick">{error}</p>}

        <footer className="mt-4 flex justify-end gap-2 border-t border-line pt-3">
          <button type="button" onClick={onClose} className="btn btn-ghost h-10 min-h-0 px-3 text-[12px]">
            Cancelar
          </button>
          <button type="submit" className="btn btn-primary h-10 min-h-0 px-4 text-[12px]">
            {team ? "Guardar cambios" : "Crear equipo"}
          </button>
        </footer>
      </form>
    </div>
  );
}
