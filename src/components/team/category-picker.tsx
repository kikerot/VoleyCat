"use client";

import {
  COMPETITION_LEVELS,
  PROVINCES,
  TEAM_GENDERS,
  competitionsFor,
  getCompetition,
  levelNeedsProvince,
  type CompetitionLevel,
  type Province,
  type TeamCompetition,
  type TeamGender,
} from "@/lib/domain/competitions";
import { TEAM_CATEGORIES, type TeamCategoryInput } from "@/lib/local/store";
import { cn } from "@/lib/utils";

/** Valor especial del desplegable para escribir la competición a mano. */
const OTHER = "__otra__";

/**
 * Selector de categoría de un equipo: categoría por edad, sexo, nivel,
 * competición y, según el nivel, provincia y grupo. Solo ofrece las
 * combinaciones que existen en el catálogo de la temporada.
 */
export function CategoryPicker({
  value,
  onChange,
}: {
  value: TeamCategoryInput;
  onChange: (value: TeamCategoryInput) => void;
}) {
  const { category, gender } = value;
  const competition = value.competition ?? null;
  const available = competitionsFor(category, gender);
  const levels = COMPETITION_LEVELS.filter((l) => available.some((c) => c.level === l.id));
  const level = competition?.level ?? null;
  const inLevel = level ? available.filter((c) => c.level === level) : [];
  const catalog = getCompetition(competition?.competitionId);
  const isOther = !!competition && !catalog;
  const needsProvince = !!catalog && levelNeedsProvince(catalog.level);
  const province = competition?.province ?? null;
  const groups = catalog
    ? catalog.groups.filter((g) => !needsProvince || (province && g.provinces.includes(province)))
    : [];
  const group = catalog?.groups.find((g) => g.name === competition?.group);

  function set(next: Partial<TeamCategoryInput>) {
    onChange({ ...value, ...next });
  }

  /** Rellena provincia y grupo cuando solo hay una opción posible. */
  function withDefaults(next: TeamCompetition): TeamCompetition {
    const c = getCompetition(next.competitionId);
    if (!c) return { ...next, province: null, group: next.group ?? null };
    let prov = levelNeedsProvince(c.level) ? next.province ?? null : null;
    if (levelNeedsProvince(c.level)) {
      const provs = PROVINCES.filter((p) => c.groups.some((g) => g.provinces.includes(p.id)));
      if (!prov || !provs.some((p) => p.id === prov)) prov = provs.length === 1 ? provs[0].id : prov;
      if (prov && !provs.some((p) => p.id === prov)) prov = null;
    }
    const options = c.groups.filter((g) => !levelNeedsProvince(c.level) || (prov && g.provinces.includes(prov)));
    const keep = options.find((g) => g.name === next.group);
    return {
      ...next,
      province: prov,
      group: keep ? keep.name : options.length === 1 ? options[0].name : null,
    };
  }

  function pickCategory(next: string) {
    set({ category: next, competition: null });
  }

  function pickGender(next: TeamGender) {
    set({ gender: next, competition: null });
  }

  function pickLevel(next: CompetitionLevel) {
    const first = available.find((c) => c.level === next);
    if (!first) return;
    set({
      competition: withDefaults({ level: next, competitionId: first.id, name: first.name }),
    });
  }

  function pickCompetition(id: string) {
    if (!level) return;
    if (id === OTHER) {
      set({ competition: { level, competitionId: null, name: "", province: null, group: null } });
      return;
    }
    const c = getCompetition(id);
    if (c) set({ competition: withDefaults({ level, competitionId: c.id, name: c.name, province }) });
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col">
        <span className="label">Categoría</span>
        <Segmented
          options={TEAM_CATEGORIES.map((c) => ({ id: c, label: c }))}
          value={category}
          onChange={pickCategory}
        />
      </div>

      <div className="flex flex-col">
        <span className="label">Sexo</span>
        <Segmented options={TEAM_GENDERS} value={gender ?? null} onChange={pickGender} />
      </div>

      {gender && (
        <div className="flex flex-col">
          <span className="label">Nivel</span>
          {levels.length > 0 ? (
            <>
              <Segmented
                options={COMPETITION_LEVELS.map((l) => ({
                  id: l.id,
                  label: l.label,
                  disabled: !levels.some((x) => x.id === l.id),
                }))}
                value={level}
                onChange={pickLevel}
              />
              <p className="mt-1 text-[11px] text-muted">
                {level
                  ? COMPETITION_LEVELS.find((l) => l.id === level)?.hint
                  : "Elige en qué nivel compite. Puedes dejarlo vacío y completarlo más tarde."}
              </p>
            </>
          ) : (
            <p className="text-[11px] text-muted">
              No hay competición federada de {category} {gender === "F" ? "femenino" : "masculino"} en el
              catálogo. Puedes guardar el equipo solo con la categoría.
            </p>
          )}
        </div>
      )}

      {level && (
        <label className="flex flex-col">
          <span className="label">Competición</span>
          <select
            value={isOther ? OTHER : (competition?.competitionId ?? "")}
            onChange={(e) => pickCompetition(e.target.value)}
            className="field px-2"
          >
            {inLevel.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
            <option value={OTHER}>Otra competición (escribir)</option>
          </select>
        </label>
      )}

      {isOther && competition && (
        <div className="grid grid-cols-12 gap-2">
          <label className="col-span-12 flex flex-col sm:col-span-8">
            <span className="label">Nombre de la competición</span>
            <input
              value={competition.name}
              onChange={(e) => set({ competition: { ...competition, name: e.target.value } })}
              placeholder="Ej. Liga comarcal"
              className="field"
            />
          </label>
          <label className="col-span-12 flex flex-col sm:col-span-4">
            <span className="label">Grupo</span>
            <input
              value={competition.group ?? ""}
              onChange={(e) => set({ competition: { ...competition, group: e.target.value || null } })}
              placeholder="Opcional"
              className="field"
            />
          </label>
        </div>
      )}

      {needsProvince && catalog && competition && (
        <div className="flex flex-col">
          <span className="label">Provincia</span>
          <Segmented
            options={PROVINCES.map((p) => ({
              id: p.id,
              label: p.label,
              disabled: !catalog.groups.some((g) => g.provinces.includes(p.id)),
            }))}
            value={province}
            onChange={(p: Province) =>
              set({ competition: withDefaults({ ...competition, province: p, group: null }) })
            }
          />
        </div>
      )}

      {catalog && competition && (!needsProvince || province) && groups.length > 0 && (
        <label className="flex flex-col">
          <span className="label">Grupo</span>
          <select
            value={competition.group ?? ""}
            onChange={(e) => set({ competition: { ...competition, group: e.target.value || null } })}
            className="field px-2"
          >
            {groups.length > 1 && <option value="">Elige grupo</option>}
            {groups.map((g) => (
              <option key={g.name} value={g.name}>
                {g.zone ? `${g.name} · ${g.zone}` : g.name}
              </option>
            ))}
          </select>
          {group && !group.verified && catalog.level !== "nacional" && (
            <span className="mt-1 text-[11px] text-muted">
              La federación no publica la provincia de cada grupo; la zona es orientativa.
            </span>
          )}
        </label>
      )}
    </div>
  );
}

function Segmented<T extends string>({
  options,
  value,
  onChange,
}: {
  options: { id: T; label: string; disabled?: boolean }[];
  value: T | null;
  onChange: (value: T) => void;
}) {
  return (
    <div className="flex flex-wrap gap-1 rounded-md border border-line bg-surface-3 p-1">
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          aria-pressed={value === o.id}
          disabled={o.disabled}
          onClick={() => onChange(o.id)}
          className={cn(
            "min-h-9 flex-1 rounded-[6px] px-2 text-[13px] font-semibold transition-colors",
            value === o.id ? "bg-plum text-white" : "text-muted hover:bg-surface-4",
            o.disabled && "cursor-not-allowed opacity-40 hover:bg-transparent",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
