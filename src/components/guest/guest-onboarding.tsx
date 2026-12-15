"use client";

import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

export const GUEST_ONBOARDING_KEY = "voley.guest.onboarding.v1";

interface Step {
  eyebrow: string;
  title: string;
  body: React.ReactNode;
}

const STEPS: Step[] = [
  {
    eyebrow: "Paso 1",
    title: "Da de alta tus jugadoras",
    body: (
      <>
        <p>
          Empieza creando tu plantilla: escribe el <strong>nombre</strong> de cada jugadora y su{" "}
          <strong>dorsal</strong>. Si dejas el dorsal vacío se asigna el siguiente número libre.
        </p>
        <p>
          Cuando tengas las jugadoras, pulsa <strong>“Completar equipo y abrir la pista”</strong>.
        </p>
      </>
    ),
  },
  {
    eyebrow: "Paso 2",
    title: "Coloca tu sexteto inicial",
    body: (
      <ul className="list-disc space-y-1.5 pl-5">
        <li>
          <strong>Arrastra</strong> cada jugadora a su zona de la pista.
        </li>
        <li>
          O <strong>toca la jugadora y luego la zona</strong>.
        </li>
        <li>
          También puedes <strong>hacer doble click o doble toque</strong> sobre la jugadora para
          colocarla en la siguiente zona libre.
        </li>
      </ul>
    ),
  },
  {
    eyebrow: "Paso 3",
    title: "Inicia el partido",
    body: (
      <>
        <p>
          Cuando el marcador de colocación esté en <strong>6/6</strong>, pulsa{" "}
          <strong>“Iniciar partido”</strong>.
        </p>
        <p>
          Si quieres, escribe el nombre del equipo rival en el marcador antes de empezar.
        </p>
      </>
    ),
  },
  {
    eyebrow: "Paso 4",
    title: "Seguimiento del partido",
    body: (
      <>
        <p>
          Pulsa sobre la <strong>pista simulada</strong> las acciones que ocurran en el partido.
          Antes comprueba quién saca con <strong>“Saque nuestro”</strong> o{" "}
          <strong>“Saque rival”</strong>.
        </p>
        <p className="rounded-md border border-line bg-surface-2 px-3 py-2 text-[12px] text-ink">
          Los puntos se van sumando y las <strong>rotaciones son automáticas</strong>.
        </p>
      </>
    ),
  },
  {
    eyebrow: "Paso 4 · Desde saque propio",
    title: "Acciones sobre la pista",
    body: (
      <>
        <ul className="flex flex-col gap-1.5">
          {[
            ["Pista rival", "Saque bueno y el equipo contrario no consigue devolver."],
            ["Botón “Saque directo”", "Saque sin toque de tu sacadora (directo +1)."],
            ["Fuera de pista contrario", "El saque se fue fuera."],
            ["En la red", "El saque no pasó al otro campo."],
            ["Pisó línea", "Falta de servicio; tiene su propio botón."],
            ["Tu pista", "Tu equipo no pasó la bola: pulsa en tu pista."],
            ["Falta técnica", "Elige el equipo y el tipo de falta desde el modal."],
          ].map(([label, text]) => (
            <li
              key={label}
              className="flex flex-col gap-0.5 rounded-md border border-line bg-surface-2 px-2.5 py-1.5 sm:flex-row sm:items-baseline sm:gap-2"
            >
              <span className="shrink-0 text-[12px] font-semibold text-plum">{label}:</span>
              <span className="text-[12px] leading-snug text-ink">{text}</span>
            </li>
          ))}
        </ul>
        <p className="text-[12px] leading-relaxed text-muted">
          Para cualquier duda o error siempre puedes <strong>deshacer desde el historial</strong> o
          usar el botón de <strong>acción directa</strong> si te descontaste en algún momento.
        </p>
      </>
    ),
  },
];

/** Capa de bienvenida de la pista rápida: se muestra solo la primera vez. */
export function GuestOnboarding({ onClose }: { onClose: () => void }) {
  const [index, setIndex] = useState(0);
  const step = STEPS[index];
  const last = index === STEPS.length - 1;

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Guía para usar la pista rápida"
      className="fixed inset-0 z-[70] flex items-center justify-center overflow-y-auto bg-night/80 p-3 backdrop-blur-sm sm:p-5"
    >
      <section className="animate-pop my-auto w-full max-w-xl rounded-xl border border-night-line bg-surface p-5 text-ink shadow-2xl sm:p-6">
        <header className="flex items-start justify-between gap-3">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-plum">
              Pista rápida · Sin cuenta
            </p>
            <h2 className="mt-1 font-display text-[22px] font-bold leading-tight text-ink sm:text-[25px]">
              {step.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-muted transition-colors hover:bg-surface-3 hover:text-ink"
            aria-label="Cerrar guía"
          >
            ✕
          </button>
        </header>

        <div className="mt-3 flex items-center gap-2">
          <span className="badge badge-plum">{step.eyebrow}</span>
          <div className="flex flex-1 items-center gap-1" aria-hidden>
            {STEPS.map((_, i) => (
              <span
                key={i}
                className={cn(
                  "h-1.5 flex-1 rounded-full transition-colors",
                  i === index ? "bg-plum" : i < index ? "bg-plum/40" : "bg-surface-4",
                )}
              />
            ))}
          </div>
          <span className="font-mono text-[10px] text-muted">
            {index + 1}/{STEPS.length}
          </span>
        </div>

        <div className="mt-4 flex flex-col gap-2.5 text-[13px] leading-relaxed text-ink sm:text-[14px]">
          {step.body}
        </div>

        <footer className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-4">
          <button
            type="button"
            onClick={onClose}
            className="btn btn-ghost min-h-10 px-3 text-[12px]"
          >
            Saltar guía
          </button>
          <div className="flex items-center gap-2">
            {index > 0 && (
              <button
                type="button"
                onClick={() => setIndex((i) => Math.max(0, i - 1))}
                className="btn btn-outline min-h-10 px-3 text-[12px]"
              >
                Anterior
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                if (last) onClose();
                else setIndex((i) => i + 1);
              }}
              className="btn btn-primary min-h-10 px-4 text-[12px]"
            >
              {last ? "Empezar a probar" : "Siguiente"}
            </button>
          </div>
        </footer>
      </section>
    </div>
  );
}
