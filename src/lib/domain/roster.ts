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
