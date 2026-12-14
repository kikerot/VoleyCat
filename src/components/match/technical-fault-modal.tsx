"use client";

import { useEffect, useState } from "react";
import type { Side } from "@/lib/domain/types";
import { TECHNICAL_FAULTS, type TechnicalFault } from "@/lib/domain/faults";
import { cn } from "@/lib/utils";

interface TechnicalFaultModalProps {
  onClose: () => void;
  onConfirm: (side: Side, fault: TechnicalFault) => void;
}

export function TechnicalFaultModal({ onClose, onConfirm }: TechnicalFaultModalProps) {
  const [side, setSide] = useState<Side>("us");
  const [selected, setSelected] = useState<string>(TECHNICAL_FAULTS[0].id);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const fault =
    TECHNICAL_FAULTS.find((item) => item.id === selected) ?? TECHNICAL_FAULTS[0];

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-ink/45 p-4 backdrop-blur-sm"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-label="Registrar falta técnica"
        className="card flex max-h-[90dvh] w-full max-w-lg flex-col p-5"
      >
        <header className="flex items-start justify-between gap-3">
          <div>
            <p className="eyebrow">Acta</p>
            <h2 className="mt-0.5 font-display text-[20px] font-bold text-ink">
              Falta técnica
            </h2>
            <p className="text-[11px] leading-snug text-muted">
              La falta da el punto al equipo contrario. Si el equipo infractor tenía el saque,
              cambia la posesión y rota.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="grid h-8 w-8 place-items-center rounded-full text-muted hover:bg-surface-3 hover:text-ink"
            aria-label="Cerrar"
          >
            ✕
          </button>
        </header>

        <div className="mt-3">
          <p className="mb-1.5 text-[11px] font-semibold text-ink">Equipo que comete la falta</p>
          <div className="grid grid-cols-2 gap-1.5 rounded-md border border-line bg-surface-3 p-1">
            <button
              type="button"
              onClick={() => setSide("us")}
              className={cn(
                "min-h-9 rounded-[6px] text-[12px] font-semibold transition-colors",
                side === "us" ? "bg-plum text-white" : "text-muted hover:bg-surface-4",
              )}
            >
              Nosotras
            </button>
            <button
              type="button"
              onClick={() => setSide("them")}
              className={cn(
                "min-h-9 rounded-[6px] text-[12px] font-semibold transition-colors",
                side === "them" ? "bg-brick text-white" : "text-muted hover:bg-surface-4",
              )}
            >
              Rival
            </button>
          </div>
        </div>

        <div className="mt-3 min-h-0 flex-1 overflow-y-auto">
          <p className="mb-1.5 text-[11px] font-semibold text-ink">Tipo de falta</p>
          <div className="grid gap-1.5 sm:grid-cols-2">
            {TECHNICAL_FAULTS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setSelected(item.id)}
                className={cn(
                  "rounded-md border px-2.5 py-2 text-left text-[11px] font-semibold transition-colors",
                  selected === item.id
                    ? "border-plum bg-plum-soft text-plum-ink"
                    : "border-line bg-surface-2 text-ink hover:bg-surface-3",
                )}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        <footer className="mt-4 flex gap-2 border-t border-line pt-3">
          <button type="button" onClick={onClose} className="btn btn-outline flex-1">
            Cancelar
          </button>
          <button
            type="button"
            onClick={() => onConfirm(side, fault)}
            className="btn btn-primary flex-[1.4]"
          >
            Registrar falta
          </button>
        </footer>
      </section>
    </div>
  );
}
