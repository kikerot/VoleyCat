"use client";

import type { MatchEvent, Lineup } from "@/lib/domain/types";
import type { RosterPlayer } from "@/lib/domain/roster";

export const GUEST_SIM_KEY = "voley.guest.sim-seen.v1";
export const GUEST_SIM_STORAGE_KEY = "voley.guest.sim.v1";

/** Plantilla de ejemplo para la simulación inicial de la pista rápida. */
export const SIM_ROSTER: RosterPlayer[] = [
  { id: "sim-1", name: "Aina", number: 1, position: "polivalente", isLibero: false },
  { id: "sim-2", name: "Giulia", number: 2, position: "polivalente", isLibero: false },
  { id: "sim-3", name: "Ainhoa", number: 4, position: "polivalente", isLibero: false },
  { id: "sim-4", name: "Irune", number: 7, position: "polivalente", isLibero: false },
  { id: "sim-5", name: "Leire", number: 11, position: "polivalente", isLibero: false },
  { id: "sim-6", name: "Iria", number: 14, position: "polivalente", isLibero: false },
];

export const SIM_RIVAL_NAME = "CV Gandía C";

/** Eventos iniciales: sexteto colocado y set 1 en juego, listo para probar. */
export function makeSimEvents(): MatchEvent[] {
  const now = Date.now();
  const lineupUs: Lineup = {
    1: "sim-1",
    2: "sim-2",
    3: "sim-3",
    4: "sim-4",
    5: "sim-5",
    6: "sim-6",
  };
  return [
    {
      id: crypto.randomUUID(),
      seq: 1,
      at: now - 45000,
      type: "match.start",
      lineupUs,
      serving: "us",
    },
    {
      id: crypto.randomUUID(),
      seq: 2,
      at: now - 40000,
      type: "set.start",
      number: 1,
      lineupUs,
      serving: "us",
    },
  ];
}

const STEPS: { n: string; title: string; detail: string }[] = [
  {
    n: "1",
    title: "Da de alta tus jugadoras",
    detail: "Nombre y dorsal (opcional: se asigna el siguiente libre). Pulsa “Completar equipo y abrir la pista”.",
  },
  {
    n: "2",
    title: "Coloca tu sexteto inicial",
    detail: "Arrastra a su zona, toca jugadora + zona o doble toque para colocarla en la siguiente libre.",
  },
  {
    n: "3",
    title: "Inicia el partido",
    detail: "Con el sexteto en 6/6 pulsa “Iniciar partido”. Puedes escribir el rival en el marcador.",
  },
  {
    n: "4",
    title: "Seguimiento del partido",
    detail: "Elige “Saque nuestro” o “Saque rival” y pulsa en la pista simulada las acciones que ocurran.",
  },
];

const SERVE_ACTIONS: { label: string; text: string }[] = [
  { label: "Pista rival", text: "Saque bueno y el equipo contrario no consigue devolver." },
  { label: "Saque directo +1", text: "Saque directo, sin toque de tu sacadora." },
  { label: "Fuera de pista contrario", text: "El saque se fue fuera." },
  { label: "En la red", text: "El saque no pasó al otro campo." },
  { label: "Pisó línea", text: "Falta de servicio: tiene su propio botón." },
  { label: "Tu pista", text: "Tu equipo no pasó la bola: pulsa en tu pista." },
  { label: "Falta técnica", text: "Elige el equipo y el tipo de falta en el modal." },
];

interface SimulationGuideProps {
  onExit: () => void;
  onRestart: () => void;
}

/** Guía integrada en la propia pantalla (sin capa oscura) para la simulación inicial. */
export function SimulationGuide({ onExit, onRestart }: SimulationGuideProps) {
  return (
    <section
      aria-label="Guía de la simulación de la pista rápida"
      className="rounded-xl border border-line bg-surface p-3 shadow-sm"
    >
      <header className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex min-w-0 flex-col gap-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="badge badge-green">Simulación</span>
            <h2 className="font-display text-[16px] font-bold leading-tight text-ink">
              Así funciona la pista rápida
            </h2>
          </div>
          <p className="text-[11px] leading-snug text-muted">
            Es una pista de ejemplo con seis jugadoras ya colocadas y el set en juego. Pulsa las
            acciones en la pista para ver cómo se anotan los puntos y rotan las jugadoras. No se
            guarda en tu cuenta.
          </p>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={onRestart}
            className="btn btn-outline min-h-8 px-2.5 text-[11px]"
          >
            Reiniciar ejemplo
          </button>
          <button
            type="button"
            onClick={onExit}
            className="btn btn-primary min-h-8 px-3 text-[11px]"
          >
            Empezar con mi equipo
          </button>
        </div>
      </header>

      <ol className="mt-2.5 grid gap-1.5 sm:grid-cols-2 xl:grid-cols-4">
        {STEPS.map((s) => (
          <li
            key={s.n}
            className="flex items-start gap-2 rounded-md border border-line bg-surface-2 p-2"
          >
            <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-plum font-mono text-[11px] font-bold text-white">
              {s.n}
            </span>
            <div className="min-w-0">
              <p className="text-[11.5px] font-semibold leading-tight text-ink">{s.title}</p>
              <p className="mt-0.5 text-[10.5px] leading-snug text-muted">{s.detail}</p>
            </div>
          </li>
        ))}
      </ol>

      <div className="mt-2 rounded-md border border-line bg-surface-2 px-2.5 py-2">
        <p className="text-[11px] font-semibold text-ink">Desde saque propio</p>
        <ul className="mt-1 grid gap-x-3 gap-y-0.5 text-[10.5px] leading-snug text-muted sm:grid-cols-2 xl:grid-cols-3">
          {SERVE_ACTIONS.map((a) => (
            <li key={a.label}>
              <span className="font-semibold text-ink">{a.label}:</span> {a.text}
            </li>
          ))}
        </ul>
        <p className="mt-1.5 text-[10.5px] leading-snug text-muted">
          Los puntos se van sumando y las rotaciones son automáticas. Para cualquier duda o error
          siempre puedes <strong className="text-ink">deshacer desde el historial</strong> o marcar
          el botón de <strong className="text-ink">acción directa</strong> (− / +) si te
          descontaste en algún momento.
        </p>
      </div>
    </section>
  );
}
