"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { readGuestRoster } from "@/lib/local/guest";
import { cn } from "@/lib/utils";

export const GUEST_WALKTHROUGH_KEY = "voley.guest.walkthrough.v1";

interface TourStep {
  eyebrow: string;
  title: string;
  body: React.ReactNode;
  /** La guía avanza sola al completar la acción en la pantalla. */
  action?: boolean;
}

const STEPS: TourStep[] = [
  {
    eyebrow: "Paso 1",
    title: "Da de alta tus jugadoras",
    action: true,
    body: (
      <>
        <p>
          Pulsa <strong>“Completar equipo y abrir la pista”</strong>, escribe el{" "}
          <strong>nombre</strong> y el <strong>dorsal</strong> de cada jugadora y pulsa{" "}
          <strong>Añadir</strong>.
        </p>
        <p>
          El dorsal es opcional: si lo dejas vacío se asigna el siguiente libre. Necesitas al
          menos seis; después pulsa <strong>Guardar plantilla</strong>.
        </p>
      </>
    ),
  },
  {
    eyebrow: "Paso 2",
    title: "Coloca tu sexteto inicial",
    action: true,
    body: (
      <p>
        Arrastra cada jugadora a su zona, toca una jugadora y luego una zona, o haz{" "}
        <strong>doble toque</strong> sobre la jugadora para colocarla en la siguiente zona libre.
      </p>
    ),
  },
  {
    eyebrow: "Paso 3",
    title: "Inicia el partido",
    action: true,
    body: (
      <>
        <p>
          Cuando tengas <strong>6/6</strong>, pulsa <strong>Iniciar partido</strong>.
        </p>
        <p>Si quieres, escribe antes el nombre del rival en el marcador.</p>
      </>
    ),
  },
  {
    eyebrow: "Paso 4",
    title: "Indica quién saca",
    action: true,
    body: (
      <>
        <p>
          Comprueba quién saca con <strong>Saque nuestro</strong> o{" "}
          <strong>Saque rival</strong> antes de cada punto.
        </p>
        <p>Los puntos se suman y las rotaciones son automáticas.</p>
      </>
    ),
  },
  {
    eyebrow: "Paso 4 · Seguimiento",
    title: "Pulsa en la pista simulada",
    action: true,
    body: (
      <>
        <p>Pulsa sobre la pista según lo que ocurra en el partido:</p>
        <ul className="mt-1 list-disc space-y-0.5 pl-4">
          <li>
            <strong>Pista rival:</strong> saque bueno y no consiguen devolver.
          </li>
          <li>
            <strong>Fuera de pista contrario:</strong> el saque se fue fuera.
          </li>
          <li>
            <strong>En la red:</strong> el saque no pasó al otro campo.
          </li>
          <li>
            <strong>Pisó línea:</strong> falta de saque, con su propio botón.
          </li>
          <li>
            <strong>Tu pista:</strong> tu equipo no pasó la bola.
          </li>
        </ul>
        <p className="mt-1">
          También tienes <strong>Saque directo +1</strong> y <strong>Falta técnica</strong>.
        </p>
      </>
    ),
  },
  {
    eyebrow: "Saque directo",
    title: "Saque sin toque",
    action: true,
    body: (
      <p>
        <strong>Saque directo +1</strong>: saque que entra sin toque de tu sacadora. Suma el
        punto y rota automáticamente.
      </p>
    ),
  },
  {
    eyebrow: "Ayudas",
    title: "Corrige sin miedo",
    body: (
      <>
        <p>Los puntos se van sumando y las rotaciones son automáticas.</p>
        <p>
          Si te equivocas, <strong>deshaz desde el historial</strong> o ajusta el marcador con{" "}
          <strong>− / +</strong> (acción directa). Para una falta técnica, elige el equipo y el
          tipo en el modal.
        </p>
      </>
    ),
  },
];

function primaryTarget(index: number): string[] {
  switch (index) {
    case 0:
      return [
        '[data-tour="roster-modal"]',
        '[data-tour="open-roster"]',
        '[data-tour="lineup-setup"]',
      ];
    case 1:
      return ['[data-tour="lineup-setup"]', '[data-tour="open-roster"]'];
    case 2:
      return ['[data-tour="lineup-start"]', '[data-tour="lineup-setup"]'];
    case 3:
      return ['[data-tour="serve"]', '[data-tour="toolbar"]', '[data-tour="lineup-start"]'];
    case 4:
      return ['[data-tour="court"]', '[data-tour="scoreboard"]'];
    case 5:
      return ['[data-tour="ace"]', '[data-tour="toolbar"]', '[data-tour="court"]'];
    default:
      return [
        '[data-tour="match-controls"]',
        '[data-tour="court"]',
        '[data-tour="scoreboard"]',
      ];
  }
}

function findTarget(index: number): HTMLElement | null {
  for (const selector of primaryTarget(index)) {
    const el = document.querySelector<HTMLElement>(selector);
    if (el) return el;
  }
  return null;
}

interface Box {
  top: number;
  left: number;
  width: number;
  height: number;
}

/** Recorrido guiado interactivo de la pista rápida (primera visita). */
export function GuestWalkthrough() {
  const [active, setActive] = useState(false);
  const [index, setIndex] = useState(0);
  const [box, setBox] = useState<Box | null>(null);
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null);
  const tipRef = useRef<HTMLDivElement>(null);
  const scrolledFor = useRef(-1);

  const finish = useCallback(() => {
    window.localStorage.setItem(GUEST_WALKTHROUGH_KEY, "seen");
    setActive(false);
  }, []);

  // Primera visita: activar el recorrido.
  useEffect(() => {
    if (window.localStorage.getItem(GUEST_WALKTHROUGH_KEY)) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setActive(true);
  }, []);

  // Seguimiento del objetivo y avance automático al completar cada acción.
  useEffect(() => {
    if (!active) return;
    let timer = 0;

    const tick = () => {
      const modal = document.querySelector('[data-tour="roster-modal"]');

      if (index === 0 && !modal && readGuestRoster().length >= 6) {
        setIndex(1);
        setBox(null);
        return;
      }
      if (index === 1) {
        const start = document.querySelector<HTMLButtonElement>('[data-tour="lineup-start"]');
        if (start && !start.disabled) {
          setIndex(2);
          setBox(null);
          return;
        }
      }
      if (index === 2 && document.querySelector('[data-tour="serve"] button:not(:disabled)')) {
        setIndex(3);
        setBox(null);
        return;
      }

      const el = findTarget(index);
      if (!el) return;
      const r = el.getBoundingClientRect();
      const next = {
        top: Math.round(r.top),
        left: Math.round(r.left),
        width: Math.round(r.width),
        height: Math.round(r.height),
      };
      setBox((prev) =>
        prev &&
        prev.top === next.top &&
        prev.left === next.left &&
        prev.width === next.width &&
        prev.height === next.height
          ? prev
          : next,
      );
    };

    tick();
    timer = window.setInterval(tick, 250);
    window.addEventListener("resize", tick);
    window.addEventListener("scroll", tick, true);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("resize", tick);
      window.removeEventListener("scroll", tick, true);
    };
  }, [active, index]);

  // Al cambiar de paso, asegurar que el objetivo se ve.
  useEffect(() => {
    if (!active || scrolledFor.current === index) return;
    const el = findTarget(index);
    if (!el) return;
    scrolledFor.current = index;
    const r = el.getBoundingClientRect();
    if (r.top < 10 || r.bottom > window.innerHeight - 10) {
      el.scrollIntoView({ block: "center", inline: "nearest", behavior: "smooth" });
    }
  }, [active, index]);

  // Posición del bocadillo junto al objetivo.
  useEffect(() => {
    if (!active || !box) return;
    let raf = 0;
    raf = window.requestAnimationFrame(() => {
      const el = tipRef.current;
      if (!el) return;
      const tw = el.offsetWidth;
      const th = el.offsetHeight;
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const margin = 14;
      let left: number;
      let top: number;

      const spaceRight = vw - box.left - box.width;
      const spaceLeft = box.left;
      const spaceBelow = vh - box.top - box.height;
      const spaceAbove = box.top;

      if (spaceRight >= tw + margin && box.width < vw * 0.62) {
        left = box.left + box.width + margin;
        top = Math.max(margin, Math.min(box.top, vh - th - margin));
      } else if (spaceLeft >= tw + margin && box.width < vw * 0.62) {
        left = box.left - tw - margin;
        top = Math.max(margin, Math.min(box.top, vh - th - margin));
      } else if (spaceBelow >= th + margin) {
        left = Math.max(margin, Math.min(box.left + box.width / 2 - tw / 2, vw - tw - margin));
        top = box.top + box.height + margin;
      } else if (spaceAbove >= th + margin) {
        left = Math.max(margin, Math.min(box.left + box.width / 2 - tw / 2, vw - tw - margin));
        top = box.top - th - margin;
      } else {
        left = Math.max(margin, Math.min(box.left + box.width / 2 - tw / 2, vw - tw - margin));
        top = Math.max(margin, vh - th - margin);
      }
      setPos({ top, left });
    });
    return () => window.cancelAnimationFrame(raf);
  }, [active, box]);

  // Avance por acción: saque, pista y saque directo.
  useEffect(() => {
    if (!active) return;
    let timer = 0;
    const onClick = (event: MouseEvent) => {
      const target = event.target as Element | null;
      if (!target) return;
      if (index === 3 && target.closest('[data-tour="serve"]')) {
        window.clearTimeout(timer);
        timer = window.setTimeout(() => {
          setIndex(4);
          setBox(null);
        }, 220);
      } else if (index === 4 && target.closest('[data-tour="court"]')) {
        window.clearTimeout(timer);
        timer = window.setTimeout(() => {
          setIndex(5);
          setBox(null);
        }, 700);
      } else if (index === 5 && target.closest('[data-tour="ace"]')) {
        window.clearTimeout(timer);
        timer = window.setTimeout(() => {
          setIndex(6);
          setBox(null);
        }, 520);
      }
    };
    document.addEventListener("click", onClick, true);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("click", onClick, true);
    };
  }, [active, index]);

  // Esc cierra el recorrido.
  useEffect(() => {
    if (!active) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") finish();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [active, finish]);

  if (!active) return null;

  const step = STEPS[index];
  const last = index === STEPS.length - 1;
  const spotlight = box
    ? {
        top: Math.max(0, box.top - 6),
        left: Math.max(0, box.left - 6),
        width: box.width + 12,
        height: box.height + 12,
      }
    : null;

  return (
    <div className="pointer-events-none fixed inset-0 z-[80]" aria-live="polite">
      {spotlight && (
        <>
          <div
            className="pointer-events-none fixed rounded-xl border-2 border-mint"
            style={{
              top: spotlight.top,
              left: spotlight.left,
              width: spotlight.width,
              height: spotlight.height,
              boxShadow: "0 0 0 9999px rgba(24,15,22,0.72)",
            }}
            aria-hidden
          />
          <div
            className="pointer-events-none fixed rounded-xl ring-4 ring-mint/35"
            style={{
              top: spotlight.top,
              left: spotlight.left,
              width: spotlight.width,
              height: spotlight.height,
            }}
            aria-hidden
          />
        </>
      )}

      <section
        ref={tipRef}
        role="dialog"
        aria-modal="false"
        aria-label={`Guía: ${step.title}`}
        className="pointer-events-auto fixed max-h-[calc(100dvh-24px)] w-[370px] max-w-[calc(100vw-20px)] overflow-y-auto rounded-xl border border-night-line bg-surface p-4 text-ink shadow-2xl"
        style={{
          top: pos?.top ?? 12,
          left: pos?.left ?? 12,
          visibility: pos && box ? "visible" : "hidden",
        }}
      >
          <header className="flex items-start justify-between gap-2">
            <div>
              <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-plum">
                {step.eyebrow} · {index + 1}/{STEPS.length}
              </p>
              <h3 className="mt-0.5 font-display text-[17px] font-bold leading-tight text-ink">
                {step.title}
              </h3>
            </div>
            <button
              type="button"
              onClick={finish}
              aria-label="Cerrar guía"
              className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-muted hover:bg-surface-3 hover:text-ink"
            >
              ✕
            </button>
          </header>

          <div className="mt-2 flex flex-col gap-1.5 text-[12px] leading-snug text-ink">
            {step.body}
          </div>

          {step.action && (
            <p className="mt-2.5 rounded-md bg-green-soft px-2.5 py-1.5 text-[10.5px] font-semibold text-green-ink">
              La guía avanza cuando lo hagas en la pantalla.
            </p>
          )}

          <footer className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3">
            <button
              type="button"
              onClick={finish}
              className="text-[11px] font-semibold text-muted hover:text-ink"
            >
              Saltar guía
            </button>
            <div className="flex items-center gap-1.5">
              {index > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setIndex((i) => Math.max(0, i - 1));
                    setBox(null);
                  }}
                  className="btn btn-outline min-h-8 px-2.5 text-[11px]"
                >
                  Anterior
                </button>
              )}
              {last ? (
                <button
                  type="button"
                  onClick={finish}
                  className="btn btn-primary min-h-8 px-3 text-[11px]"
                >
                  Empezar a jugar
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setIndex((i) => Math.min(STEPS.length - 1, i + 1));
                    setBox(null);
                  }}
                  className={cn(
                    "btn min-h-8 px-3 text-[11px]",
                    step.action ? "btn-outline" : "btn-primary",
                  )}
                >
                  Siguiente
                </button>
              )}
            </div>
          </footer>
      </section>
    </div>
  );
}
