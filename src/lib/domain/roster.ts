/** Tipos de plantilla compartidos por la UI del partido. */

export type PlayerPosition =
  | "polivalente"
  | "colocadora"
  | "opuesta"
  | "central"
  | "receptora"
  | "libero";

export interface RosterPlayer {
  id: string;
  name: string;
  number: number;
  /** Posición de referencia; no condiciona las reglas. */
  position: PlayerPosition;
  isLibero?: boolean;
}

export const PLAYER_POSITION_OPTIONS: { id: PlayerPosition; label: string }[] = [
  { id: "polivalente", label: "Polivalente" },
  { id: "colocadora", label: "Colocadora" },
  { id: "opuesta", label: "Opuesta" },
  { id: "central", label: "Central" },
  { id: "receptora", label: "Receptora" },
  { id: "libero", label: "Líbero" },
];

export const SENIOR_CATEGORY = "Sénior";

export function isSeniorCategory(category?: string | null): boolean {
  return category === SENIOR_CATEGORY;
}

/** Texto corto del año de categoría o año de nacimiento. */
export function playerYearLabel(
  player: { categoryYear?: number | null; birthYear?: number | null },
  category?: string | null,
): string {
  if (isSeniorCategory(category)) {
    return player.birthYear ? String(player.birthYear) : "—";
  }
  if (player.categoryYear === 1) return "1.er año";
  if (player.categoryYear === 2) return "2.º año";
  return "—";
}
