/**
 * Catálogo de competiciones de pista de la temporada 2026-27 (RFEVB y FVBCV).
 *
 * Fuente: fvbcv.com/competiciones y todovoleibol.com (consultado en diciembre de 2026).
 * Las competiciones, divisiones y grupos son los publicados. La provincia de cada grupo
 * no la publica la federación: se ha deducido por los pueblos de los equipos
 * (`verified: false`). Si no se pudo deducir, el grupo admite las tres provincias.
 */

export type TeamGender = "F" | "M";

export const TEAM_GENDERS: { id: TeamGender; label: string }[] = [
  { id: "F", label: "Femenino" },
  { id: "M", label: "Masculino" },
];

export type CompetitionLevel = "nacional" | "autonomico" | "provincial" | "zonal" | "municipal";

export const COMPETITION_LEVELS: { id: CompetitionLevel; label: string; hint: string }[] = [
  { id: "nacional", label: "Nacional", hint: "Ligas de la RFEVB. Eliges liga y grupo; no hay provincia." },
  {
    id: "autonomico",
    label: "Autonómico",
    hint: "1ª División de la FVBCV: grupo único para toda la Comunitat (en cantera, Autonómico y Permanencia Norte/Sur).",
  },
  {
    id: "provincial",
    label: "Provincial",
    hint: "2ª División: grupos que casi coinciden con una provincia. Eliges provincia y se acota el grupo.",
  },
  { id: "zonal", label: "Zonal", hint: "3ª División y Rendimiento: grupos por comarcas. Eliges provincia y luego grupo." },
  { id: "municipal", label: "Municipal", hint: "Juegos Deportivos Municipales de València, fuera de la liga federada." },
];

export type Province = "A" | "CS" | "V";

export const PROVINCES: { id: Province; label: string }[] = [
  { id: "A", label: "Alicante" },
  { id: "CS", label: "Castellón" },
  { id: "V", label: "Valencia" },
];

const ALL: Province[] = ["A", "CS", "V"];

export interface CompetitionGroup {
  name: string;
  /** Provincias que cubre el grupo. Vacío en ligas nacionales. */
  provinces: Province[];
  /** Zona aproximada (comarcas), si se conoce. */
  zone?: string;
  /** true si el dato sale tal cual de la federación. */
  verified: boolean;
}

export interface Competition {
  id: string;
  category: string;
  gender: TeamGender;
  level: CompetitionLevel;
  name: string;
  groups: CompetitionGroup[];
}

/** Competición elegida para un equipo (se guarda copiada para que no dependa del catálogo). */
export interface TeamCompetition {
  level: CompetitionLevel;
  /** id del catálogo; null si es una competición escrita a mano. */
  competitionId: string | null;
  name: string;
  province?: Province | null;
  group?: string | null;
}

const g = (name: string, provinces: Province[], zone?: string, verified = false): CompetitionGroup => ({
  name,
  provinces,
  zone,
  verified,
});
const national = (...names: string[]) => names.map((n) => g(n, [], undefined, true));
const single = () => [g("Grupo único", ALL, "Toda la Comunitat", true)];
const unknown = (count: number) =>
  Array.from({ length: count }, (_, i) => g(`Grupo ${i + 1}`, ALL, "Provincia por confirmar"));
const pending = () => [g("Grupo por confirmar", ALL)];
const jdm = () => [g("Liga municipal", ["V"], "Ciudad de València")];

type Row = [category: string, gender: TeamGender, level: CompetitionLevel, name: string, groups: CompetitionGroup[]];

const ROWS: Row[] = [
  // Nacional (RFEVB)
  ["Sénior", "M", "nacional", "Superliga Masculina", national("Grupo único")],
  ["Sénior", "M", "nacional", "Superliga 2 Masculina", national("Grupo A", "Grupo B", "Grupo C")],
  ["Sénior", "M", "nacional", "1ª División Masculina", national("Grupo A", "Grupo B", "Grupo C", "Grupo D")],
  ["Sénior", "F", "nacional", "Liga Iberdrola", national("Grupo único")],
  ["Sénior", "F", "nacional", "Superliga 2 Femenina", national("Grupo A", "Grupo B", "Grupo C")],
  ["Sénior", "F", "nacional", "1ª División Femenina", national("Grupo A", "Grupo B", "Grupo C", "Grupo D")],
  // Autonómico (FVBCV)
  ["Sénior", "M", "autonomico", "1ª División Sénior Masculina", single()],
  ["Sénior", "F", "autonomico", "1ª División Sénior Femenina", single()],
  ["Júnior", "M", "autonomico", "Júnior Masculina", [g("Grupo único", ALL, "Toda la Comunitat")]],
  ["Júnior", "F", "autonomico", "Júnior Femenina", [g("Grupo único", ALL, "Toda la Comunitat")]],
  ["Juvenil", "M", "autonomico", "1ª División Juvenil Masculina", single()],
  ["Juvenil", "F", "autonomico", "1ª División Juvenil Femenina", single()],
  ["Cadete", "M", "autonomico", "1ª División Cadete Masculina", single()],
  [
    "Cadete",
    "F",
    "autonomico",
    "1ª División Cadete Femenina",
    [
      g("Autonómico", ALL, "Fase por el título", true),
      g("Permanencia Norte", ["V", "CS"], "Norte", true),
      g("Permanencia Sur", ["A"], "Sur", true),
    ],
  ],
  [
    "Infantil",
    "F",
    "autonomico",
    "1ª División Infantil Femenina",
    [
      g("Autonómico", ALL, "Fase por el título", true),
      g("Permanencia Norte", ["V", "CS"], "Norte", true),
      g("Permanencia Sur", ["A"], "Sur", true),
    ],
  ],
  ["Infantil", "M", "autonomico", "Rendimiento Infantil Masculino", [g("Grupo único", ALL, "Toda la Comunitat")]],
  // Provincial (2ª División)
  [
    "Sénior",
    "M",
    "provincial",
    "2ª División Sénior Masculina",
    [
      g("Grupo 1", ["V", "CS"], "Valencia norte y Castellón"),
      g("Grupo 2", ["V"], "Valencia centro y sur"),
      g("Grupo 3", ["A"], "Alicante"),
    ],
  ],
  ["Sénior", "F", "provincial", "2ª División Sénior Femenina", unknown(2)],
  [
    "Juvenil",
    "M",
    "provincial",
    "2ª División Juvenil Masculina",
    [
      g("Grupo 1", ["V", "CS"], "Valencia y Castellón"),
      g("Grupo 2", ["V"], "Valencia"),
      g("Grupo 3", ["A"], "Alicante"),
    ],
  ],
  ["Juvenil", "F", "provincial", "2ª División Juvenil Femenina", unknown(2)],
  ["Cadete", "F", "provincial", "2ª División Cadete Femenina", unknown(2)],
  ["Infantil", "F", "provincial", "2ª División Infantil Femenina", unknown(2)],
  // Zonal (3ª División y Rendimiento)
  ["Sénior", "F", "zonal", "3ª División Sénior Femenina", pending()],
  ["Juvenil", "F", "zonal", "3ª División Juvenil Femenina", unknown(6)],
  [
    "Cadete",
    "F",
    "zonal",
    "3ª División Cadete Femenina",
    [
      g("Grupo 1", ["V", "CS"], "Valencia y Vinaròs"),
      g("Grupo 2", ["V"], "Safor, Costera y Vall d'Albaida"),
      g("Grupo 3", ["A"], "Alicante y Marina Baixa"),
      g("Grupo 4", ["A"], "Elche y Vega Baja"),
    ],
  ],
  [
    "Cadete",
    "F",
    "zonal",
    "Rendimiento Cadete Femenino Zonal",
    [
      g("Grupo 1", ["CS", "V"], "Castellón y Valencia norte"),
      g("Grupo 2", ["V"], "Área metropolitana de València"),
      g("Grupo 3", ["V"], "Safor y Ribera"),
      g("Grupo 4", ["A"], "Alicante y Marina Baixa"),
      g("Grupo 5", ["A"], "Alicante y Elche"),
      g("Grupo 6", ["A"], "Vega Baja"),
    ],
  ],
  ["Cadete", "M", "zonal", "Rendimiento Cadete Masculino Zonal", pending()],
  [
    "Infantil",
    "F",
    "zonal",
    "Rendimiento Infantil Femenino Zonal",
    [
      g("Grupo 1", ["CS"], "Castellón"),
      g("Grupo 2", ["V"], "Camp de Túria y Horta Nord"),
      g("Grupo 3", ["V"], "València ciudad y Horta Sud"),
      g("Grupo 4", ["V"], "Safor, Ribera y Vall d'Albaida"),
      g("Grupo 5", ["A"], "L'Alacantí norte y Marina Baixa"),
      g("Grupo 6", ["A"], "Alicante, San Vicente y Villena"),
      g("Grupo 7", ["A"], "Elche y Alicante"),
      g("Grupo 8", ["A"], "Vega Baja y Torrevieja"),
    ],
  ],
  ["Infantil", "M", "zonal", "Iniciación Rendimiento Infantil Masculino Zonal", pending()],
  [
    "Alevín",
    "F",
    "zonal",
    "Rendimiento Alevín Femenino",
    [
      g("Grupo 1", ["CS", "V"], "Castellón y Valencia norte"),
      g("Grupo 2", ["V", "CS"], "Valencia y Vila-real"),
      g("Grupo 3", ["V"], "València y Horta"),
      g("Grupo 4", ["V"], "Horta Sud"),
      g("Grupo 5", ["V"], "Ribera"),
      ...[6, 7, 8, 9, 10].map((i) => g(`Grupo ${i}`, ALL, "Provincia por confirmar")),
    ],
  ],
  ["Alevín", "M", "zonal", "Rendimiento Alevín Masculino", pending()],
  // Municipal
  ["Juvenil", "F", "municipal", "JDM València Juvenil", jdm()],
  ["Juvenil", "M", "municipal", "JDM València Juvenil", jdm()],
  ["Cadete", "F", "municipal", "JDM València Cadete", jdm()],
  ["Cadete", "M", "municipal", "JDM València Cadete", jdm()],
  ["Infantil", "F", "municipal", "JDM València Infantil", jdm()],
  ["Infantil", "M", "municipal", "JDM València Infantil", jdm()],
];

function slug(text: string): string {
  return text
    .replace(/ª/g, "a")
    .replace(/º/g, "o")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

export const COMPETITIONS: Competition[] = ROWS.map(([category, gender, level, name, groups]) => ({
  id: `2026-27/${slug(name)}/${gender.toLowerCase()}`,
  category,
  gender,
  level,
  name,
  groups,
}));

export function getCompetition(id: string | null | undefined): Competition | undefined {
  return id ? COMPETITIONS.find((c) => c.id === id) : undefined;
}

/** Competiciones del catálogo para una categoría y sexo. */
export function competitionsFor(category: string, gender: TeamGender | null | undefined): Competition[] {
  if (!gender) return [];
  return COMPETITIONS.filter((c) => c.category === category && c.gender === gender);
}

/** ¿Este nivel pide provincia? */
export function levelNeedsProvince(level: CompetitionLevel): boolean {
  return level === "provincial" || level === "zonal";
}

export function levelLabel(level: CompetitionLevel): string {
  return COMPETITION_LEVELS.find((l) => l.id === level)?.label ?? level;
}

export function provinceLabel(province: Province | null | undefined): string {
  return PROVINCES.find((p) => p.id === province)?.label ?? "";
}

export function genderLabel(gender: TeamGender | null | undefined): string {
  return gender === "F" ? "femenino" : gender === "M" ? "masculino" : "";
}

/** Línea corta para mostrar bajo el nombre del equipo. */
export function describeTeamCategory(team: {
  category: string;
  gender?: TeamGender | null;
  competition?: TeamCompetition | null;
}): string {
  const head = [team.category, genderLabel(team.gender)].filter(Boolean).join(" ");
  const c = team.competition;
  if (!c) return head;
  const parts = [head, levelLabel(c.level), c.name];
  if (c.province && levelNeedsProvince(c.level)) parts.push(provinceLabel(c.province));
  if (c.group) parts.push(c.group);
  return parts.filter(Boolean).join(" · ");
}
