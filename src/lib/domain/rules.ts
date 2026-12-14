import type { Side } from "./types";

/**
 * El reglamento se guarda como snapshot dentro de cada partido.
 * Cambiar los perfiles no altera partidos ya jugados ni sus estadísticas.
 */

export interface SetRule {
  /** Puntos para ganar el set. */
  points: number;
  /** Ventaja mínima. */
  winBy: number;
  /** Punto límite (tope duro). null = sin límite, hay que ganar por 2. */
  cap: number | null;
}

export interface RulesProfile {
  id: string;
  name: string;
  description: string;
  maxSets: number;
  setsToWin: number;
  /** true = se juegan todos los sets aunque el partido esté decidido. */
  playAllSets: boolean;
  sets: SetRule[];
  subs: {
    /** Sustituciones por equipo y set. FIVB = 6. */
    maxPerSet: number;
    /**
     * "same-pair": una suplente solo puede ser reemplazada por la titular a la
     * que sustituyó (regla 15.6 FIVB).
     */
    reentry: "same-pair" | "free";
    libero: boolean;
  };
  courtSwitch: {
    afterEachSet: boolean;
    /** En el set decisivo, cambio de campo al llegar a N puntos. null = no. */
    decisiveSetPoint: number | null;
  };
  roster: { min: number; max: number };
}

export const RULES_PROFILES: Record<string, RulesProfile> = {
  "fivb-senior": {
    id: "fivb-senior",
    name: "Federado · mejor de 5 (5.º a 15)",
    description:
      "Sets 1-4 a 25 puntos y el quinto a 15, siempre con 2 de ventaja. 6 cambios por set y líbero.",
    maxSets: 5,
    setsToWin: 3,
    playAllSets: false,
    sets: [
      { points: 25, winBy: 2, cap: null },
      { points: 25, winBy: 2, cap: null },
      { points: 25, winBy: 2, cap: null },
      { points: 25, winBy: 2, cap: null },
      { points: 15, winBy: 2, cap: null },
    ],
    subs: { maxPerSet: 6, reentry: "same-pair", libero: true },
    courtSwitch: { afterEachSet: true, decisiveSetPoint: 8 },
    roster: { min: 6, max: 14 },
  },
  "alevin-federado": {
    id: "alevin-federado",
    name: "Federado · 3 sets a 25",
    description:
      "Tres sets obligatorios a 25 puntos con 2 de ventaja. Cambio de campo en el punto 13 del tercero.",
    maxSets: 3,
    setsToWin: 2,
    playAllSets: true,
    sets: [
      { points: 25, winBy: 2, cap: null },
      { points: 25, winBy: 2, cap: null },
      { points: 25, winBy: 2, cap: null },
    ],
    subs: { maxPerSet: 6, reentry: "same-pair", libero: false },
    courtSwitch: { afterEachSet: true, decisiveSetPoint: 13 },
    roster: { min: 4, max: 12 },
  },
  "alevin-jeeb": {
    id: "alevin-jeeb",
    name: "JEEB · 3 sets a 25",
    description:
      "Tres sets obligatorios a 25 con 2 de ventaja, 4 jugadoras mínimo y 12 en acta. Sin líbero.",
    maxSets: 3,
    setsToWin: 2,
    playAllSets: true,
    sets: [
      { points: 25, winBy: 2, cap: null },
      { points: 25, winBy: 2, cap: null },
      { points: 25, winBy: 2, cap: null },
    ],
    subs: { maxPerSet: 6, reentry: "same-pair", libero: false },
    courtSwitch: { afterEachSet: true, decisiveSetPoint: 13 },
    roster: { min: 4, max: 12 },
  },
};

export const DEFAULT_RULES_ID = "fivb-senior";

export function getRules(id: string | null | undefined): RulesProfile {
  return RULES_PROFILES[id ?? DEFAULT_RULES_ID] ?? RULES_PROFILES[DEFAULT_RULES_ID];
}

export function setRuleFor(rules: RulesProfile, setNumber: number): SetRule {
  return rules.sets[Math.min(Math.max(setNumber, 1), rules.sets.length) - 1];
}

export function isDecidingSet(rules: RulesProfile, setNumber: number): boolean {
  return rules.maxSets > 1 && setNumber === rules.maxSets;
}

/** ¿Con este marcador queda ganado el set? */
export function checkSetWon(
  rule: SetRule,
  score: { us: number; them: number },
  side: Side,
): boolean {
  const own = score[side];
  const other = score[side === "us" ? "them" : "us"];
  if (own < rule.points) return false;
  if (own - other < rule.winBy) return false;
  if (rule.cap !== null && own > rule.cap) return false;
  return true;
}

export function matchIsOver(
  rules: RulesProfile,
  setsWon: { us: number; them: number },
  playedSets: number,
): boolean {
  if (setsWon.us >= rules.setsToWin || setsWon.them >= rules.setsToWin) {
    if (!rules.playAllSets) return true;
  }
  return playedSets >= rules.maxSets;
}

/** Ventaja de dos con punto límite opcional, para mostrar "punto de set". */
export function isSetPoint(
  rules: RulesProfile,
  setNumber: number,
  score: { us: number; them: number },
  side: Side,
): boolean {
  return checkSetWon(setRuleFor(rules, setNumber), { ...score, [side]: score[side] + 1 }, side);
}
