/** Faltas técnicas habituales en voleibol federado. */
export const TECHNICAL_FAULTS = [
  { id: "rotation", label: "Rotación incorrecta" },
  { id: "double-touch", label: "Doble toque" },
  { id: "four-touches", label: "Cuatro toques" },
  { id: "held-ball", label: "Balón retenido" },
  { id: "back-row-attack", label: "Ataque de zagueras" },
  { id: "back-row-block", label: "Bloqueo de zagueras" },
  { id: "libero", label: "Falta de líbero" },
  { id: "delay", label: "Retrasar el juego" },
  { id: "substitution", label: "Sustitución incorrecta" },
  { id: "conduct", label: "Conducta antideportiva" },
] as const;

export type TechnicalFault = (typeof TECHNICAL_FAULTS)[number];
