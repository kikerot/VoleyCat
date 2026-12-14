"use client";

import type { Side } from "@/lib/domain/types";
import { cn } from "@/lib/utils";

interface SetWonAlertProps {
  setNumber: number;
  /** Marcador propuesto (se aplica al salir del aviso). */
  score: { us: number; them: number };
  target: number;
  /** ¿El marcador propuesto sigue ganando el set? */
  stillWon: boolean;
  onAdjust: (side: Side, delta: 1 | -1) => void;
  onEndSet: () => void;
  onDismiss: () => void;
}

/**
 * Aviso al alcanzar los puntos del set con 2 de ventaja. No modifica el
 * partido hasta que se confirma: la corrección se aplica al seguir jugando
 * (queda registrada como corrección final de set) o al cerrar el set.
 */
export function SetWonAlert({
  setNumber,
  score,
  target,
  stillWon,
  onAdjust,
  onEndSet,
  onDismiss,
}: SetWonAlertProps) {
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-ink/45 p-4 backdrop-blur-sm">
      <div className="card w-full max-w-md p-5">
        <p className="eyebrow">Set {setNumber}</p>
        <h3 className="mt-1 font-display text-[22px] font-bold text-ink">Set finalizado</h3>
        <p className="mt-1 text-[12px] text-muted">
          Alcanzados {target} puntos con 2 de ventaja. Ajusta el marcador si no coincide con la
          mesa oficial: la corrección se aplica al confirmar.
        </p>

        <div className="mt-4 flex items-center justify-center gap-5 rounded-md border border-line bg-surface-2 py-3">
          <div className="text-center">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-fog">Nosotras</p>
            <p className="tnum font-mono text-[36px] font-bold leading-none text-green">
              {score.us}
            </p>
          </div>
          <span className="text-xl text-muted">–</span>
          <div className="text-center">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-fog">Rival</p>
            <p className="tnum font-mono text-[36px] font-bold leading-none text-brick">
              {score.them}
            </p>
          </div>
        </div>

        <div className="mt-2 flex justify-center">
          <span
            className={cn(
              "badge",
              stillWon ? "badge-green" : "badge-neutral",
            )}
          >
            {stillWon
              ? "Con este marcador se cierra el set"
              : "Con este marcador el set sigue en juego"}
          </span>
        </div>

        <div className="mt-3 grid grid-cols-2 gap-2">
          <div className="rounded-md border border-line bg-surface p-2">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-fog">
              Corregir nosotras
            </p>
            <div className="mt-1.5 flex gap-1.5">
              <button
                type="button"
                onClick={() => onAdjust("us", -1)}
                className="btn btn-outline h-9 flex-1 px-2 font-mono text-[13px]"
                aria-label="Restar un punto a nosotras"
              >
                −1
              </button>
              <button
                type="button"
                onClick={() => onAdjust("us", 1)}
                className="btn btn-outline h-9 flex-1 px-2 font-mono text-[13px]"
                aria-label="Sumar un punto a nosotras"
              >
                +1
              </button>
            </div>
          </div>
          <div className="rounded-md border border-line bg-surface p-2">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-fog">
              Corregir rival
            </p>
            <div className="mt-1.5 flex gap-1.5">
              <button
                type="button"
                onClick={() => onAdjust("them", -1)}
                className="btn btn-outline h-9 flex-1 px-2 font-mono text-[13px] text-brick"
                aria-label="Restar un punto al rival"
              >
                −1
              </button>
              <button
                type="button"
                onClick={() => onAdjust("them", 1)}
                className="btn btn-outline h-9 flex-1 px-2 font-mono text-[13px] text-brick"
                aria-label="Sumar un punto al rival"
              >
                +1
              </button>
            </div>
          </div>
        </div>

        <div className="mt-4 flex gap-2">
          <button type="button" className="btn btn-outline flex-1" onClick={onDismiss}>
            Seguir jugando
          </button>
          <button type="button" className="btn btn-primary flex-[1.4]" onClick={onEndSet}>
            Cerrar set
          </button>
        </div>
        <p className="mt-2 text-center text-[10px] leading-snug text-muted">
          Seguir jugando aplica la corrección (queda registrada como corrección final de set) y
          continúa. Cerrar set la aplica y termina el set.
        </p>
      </div>
    </div>
  );
}
