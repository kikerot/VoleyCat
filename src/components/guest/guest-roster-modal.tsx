"use client";

import { useState } from "react";
import { PLAYER_POSITION_OPTIONS, type PlayerPosition } from "@/lib/domain/roster";
import { nextGuestNumber, type GuestPlayer } from "@/lib/local/guest";
import { cn } from "@/lib/utils";

interface GuestRosterModalProps {
  initial: GuestPlayer[];
  onClose: () => void;
  onSave: (players: GuestPlayer[]) => void;
}

const MAX_PLAYERS = 14;

/**
 * Completar la plantilla de la pista rápida. Los cambios se preparan en local y
 * solo se guardan al aceptar; al cerrar, la plantilla aparece en la pista.
 */
export function GuestRosterModal({ initial, onClose, onSave }: GuestRosterModalProps) {
  const [draft, setDraft] = useState<GuestPlayer[]>(initial);
  const [name, setName] = useState("");
  const [number, setNumber] = useState(() => String(nextGuestNumber(initial)));
  const [position, setPosition] = useState<PlayerPosition>("polivalente");
  const [error, setError] = useState<string | null>(null);

  function add(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    if (draft.length >= MAX_PLAYERS) {
      setError(`El acta admite un máximo de ${MAX_PLAYERS} jugadoras.`);
      return;
    }
    const value = name.trim();
    if (!value) {
      setError("Escribe el nombre de la jugadora.");
      return;
    }
    const num = Number(number);
    if (!Number.isInteger(num) || num < 1 || num > 99) {
      setError("El dorsal debe ser un número entre 1 y 99.");
      return;
    }
    if (draft.some((p) => p.number === num)) {
      setError(`El dorsal ${num} ya está ocupado en esta plantilla.`);
      return;
    }
    const next: GuestPlayer[] = [
      ...draft,
      {
        id: crypto.randomUUID(),
        name: value,
        number: num,
        position,
        isLibero: position === "libero",
      },
    ].sort((a, b) => a.number - b.number);
    setDraft(next);
    setName("");
    setNumber(String(nextGuestNumber(next)));
    setPosition("polivalente");
  }

  function remove(id: string) {
    const next = draft.filter((p) => p.id !== id);
    setDraft(next);
    setNumber(String(nextGuestNumber(next)));
  }

  function accept() {
    onSave([...draft].sort((a, b) => a.number - b.number));
    onClose();
  }

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-ink/45 p-4 backdrop-blur-sm">
      <div
        data-tour="roster-modal"
        className="card flex max-h-[90dvh] w-full max-w-2xl flex-col p-4 sm:p-5"
      >
        <header className="flex items-start justify-between gap-3">
          <div>
            <p className="eyebrow">Pista rápida</p>
            <h2 className="mt-0.5 font-display text-[20px] font-bold text-ink">
              Completar equipo
            </h2>
            <p className="text-[11px] leading-snug text-muted">
              Estas jugadoras se guardan en este dispositivo para las próximas pistas.
            </p>
          </div>
          <span
            className={cn(
              "badge shrink-0",
              draft.length >= 6 ? "badge-green" : "badge-neutral",
            )}
          >
            {draft.length}/{MAX_PLAYERS}
          </span>
        </header>

        <form onSubmit={add} className="mt-4 grid grid-cols-12 items-end gap-2">
          <label className="col-span-12 flex flex-col sm:col-span-5">
            <span className="mb-1 text-[11px] font-semibold text-ink">Nombre</span>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ej. Sofía Cambra"
              className="field h-10 min-h-0 text-[13px]"
              autoFocus
            />
          </label>
          <label className="col-span-4 flex flex-col sm:col-span-2">
            <span className="mb-1 text-[11px] font-semibold text-ink">Dorsal</span>
            <input
              value={number}
              onChange={(e) => setNumber(e.target.value)}
              inputMode="numeric"
              className="field h-10 min-h-0 text-center font-mono text-[13px]"
            />
          </label>
          <label className="col-span-8 flex flex-col sm:col-span-3">
            <span className="mb-1 text-[11px] font-semibold text-ink">Posición</span>
            <select
              value={position}
              onChange={(e) => setPosition(e.target.value as PlayerPosition)}
              className="field h-10 min-h-0 px-1.5 text-[12px]"
            >
              {PLAYER_POSITION_OPTIONS.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label}
                </option>
              ))}
            </select>
          </label>
          <button type="submit" className="btn btn-primary col-span-12 h-10 min-h-0 text-[12px] sm:col-span-2">
            Añadir
          </button>
        </form>

        {error && (
          <p className="mt-2 rounded-md border border-brick bg-brick-soft px-3 py-2 text-[12px] text-brick-ink">
            {error}
          </p>
        )}

        <div className="mt-3 min-h-0 flex-1 overflow-y-auto rounded-md border border-line">
          {draft.length === 0 ? (
            <p className="px-3 py-8 text-center text-[12px] text-muted">
              Añade al menos seis jugadoras para abrir la pista.
            </p>
          ) : (
            <ul className="divide-y divide-line/60">
              {draft.map((p) => (
                <li key={p.id} className="flex items-center gap-2.5 px-3 py-2">
                  <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-plum font-mono text-[12px] font-semibold text-white">
                    {p.number}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13px] font-semibold text-ink">
                      {p.name}
                    </span>
                    <span className="text-[10px] uppercase tracking-wider text-muted">
                      {PLAYER_POSITION_OPTIONS.find((o) => o.id === p.position)?.label ??
                        "Polivalente"}
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={() => remove(p.id)}
                    className="text-[11px] text-muted transition-colors hover:text-brick"
                    aria-label={`Quitar a ${p.name}`}
                  >
                    Quitar
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <footer className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3">
          <p className="text-[11px] text-muted">
            {draft.length < 6
              ? `Faltan ${6 - draft.length} jugadoras para el sexteto.`
              : "Equipo listo para abrir la pista."}
          </p>
          <div className="flex gap-2">
            <button type="button" onClick={onClose} className="btn btn-outline h-10 px-3 text-[12px]">
              Cancelar
            </button>
            <button
              type="button"
              onClick={accept}
              data-tour="roster-save"
              className="btn btn-primary h-10 px-4 text-[12px]"
            >
              Guardar plantilla
            </button>
          </div>
        </footer>
      </div>
    </div>
  );
}
