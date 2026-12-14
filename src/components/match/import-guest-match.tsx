"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { getActiveTeam, importGuestMatch, useDb } from "@/lib/local/store";
import { pushToServer } from "@/lib/local/sync";
import {
  parseGuestWorkbook,
  WorkbookError,
  type ParsedGuestWorkbook,
} from "@/lib/export/guest-excel";
import { getRules } from "@/lib/domain/rules";
import { replay } from "@/lib/domain/engine";

interface ImportSummary {
  matchId: string;
  rival: string;
  addedPlayers: number;
  adjustedNumbers: { name: string; original: number; assigned: number }[];
  sets: string;
}

/** Importa un partido exportado por la pista rápida pública al historial. */
export function ImportGuestMatch() {
  const db = useDb();
  const team = getActiveTeam(db);
  const inputRef = useRef<HTMLInputElement>(null);

  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [summary, setSummary] = useState<ImportSummary | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);

  function reset() {
    setError(null);
    setSummary(null);
    setFileName(null);
    setBusy(false);
  }

  async function importFile(file: File) {
    setBusy(true);
    setError(null);
    setSummary(null);
    setFileName(file.name);
    try {
      if (!team) throw new WorkbookError("No hay equipo activo. Crea o activa un equipo primero.");
      const parsed: ParsedGuestWorkbook = await parseGuestWorkbook(file);
      const rules = getRules(parsed.rulesId);
      const importedState = replay(parsed.events, rules);
      const result = importGuestMatch({
        teamId: team.id,
        opponentName: parsed.rivalName || "Rival",
        rulesId: rules.id,
        scheduledAt: parsed.events[0]
          ? new Date(parsed.events[0].at).toISOString()
          : new Date().toISOString(),
        players: parsed.players,
        events: parsed.events,
      });
      const lastSet = importedState.history.length;
      setSummary({
        matchId: result.match.id,
        rival: result.opponent.name,
        addedPlayers: result.addedPlayers,
        adjustedNumbers: result.adjustedNumbers,
        sets: `${lastSet} set${lastSet === 1 ? "" : "s"} cerrado${lastSet === 1 ? "" : "s"}`,
      });
      void pushToServer();
    } catch (cause) {
      setError(
        cause instanceof WorkbookError
          ? cause.message
          : cause instanceof Error
            ? cause.message
            : "No se pudo importar el archivo.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => {
          reset();
          setOpen(true);
        }}
        className="btn btn-outline"
      >
        <UploadIcon /> Importar Excel
      </button>

      {open && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-ink/45 p-4 backdrop-blur-sm">
          <div className="card w-full max-w-lg p-5">
            <header className="flex items-start justify-between gap-3">
              <div>
                <p className="eyebrow">Historial</p>
                <h2 className="mt-0.5 font-display text-[20px] font-bold text-ink">
                  Importar desde pista rápida
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="grid h-8 w-8 place-items-center rounded-full text-muted hover:bg-surface-3 hover:text-ink"
                aria-label="Cerrar"
              >
                ✕
              </button>
            </header>

            <p className="mt-2 text-[12px] leading-relaxed text-muted">
              Sube el Excel exportado al terminar un partido en la pista rápida pública. Se añadirá
              al historial de <span className="font-semibold text-ink">{team?.name ?? "tu equipo"}</span>{" "}
              con su marcador y estadísticas.
            </p>

            <div className="mt-3 rounded-md border border-line bg-surface-2 p-3">
              <p className="text-[11px] font-semibold text-ink">Equipo activo</p>
              <p className="text-[12px] text-muted">{team?.name ?? "Sin equipo activo"}</p>
              <p className="mt-1 text-[10px] text-muted">
                Las jugadoras que no existan se darán de alta en este equipo.
              </p>
            </div>

            <div className="mt-4">
              <input
                ref={inputRef}
                type="file"
                accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void importFile(file);
                  e.target.value = "";
                }}
              />
              <button
                type="button"
                disabled={busy}
                onClick={() => inputRef.current?.click()}
                className="btn btn-primary w-full"
              >
                <UploadIcon />
                {busy ? "Importando…" : "Elegir archivo .xlsx"}
              </button>
              {fileName && !summary && (
                <p className="mt-2 truncate text-center font-mono text-[10px] text-muted">{fileName}</p>
              )}
            </div>

            {error && (
              <p className="mt-3 rounded-md border border-brick bg-brick-soft px-3 py-2 text-[12px] text-brick-ink">
                {error}
              </p>
            )}

            {summary && (
              <div className="mt-4 rounded-md border border-green/40 bg-green-soft p-3">
                <p className="font-display text-[15px] font-semibold text-green-ink">
                  Partido importado
                </p>
                <p className="mt-0.5 text-[12px] text-green-ink">
                  vs {summary.rival} · {summary.sets}
                </p>
                <p className="text-[11px] text-green-ink/90">
                  {summary.addedPlayers > 0
                    ? `${summary.addedPlayers} jugadora${summary.addedPlayers === 1 ? "" : "s"} añadida${
                        summary.addedPlayers === 1 ? "" : "s"
                      } a la plantilla.`
                    : "Todas las jugadoras ya estaban en la plantilla."}
                </p>
                {summary.adjustedNumbers.length > 0 && (
                  <p className="mt-1 text-[10px] text-green-ink/80">
                    Dorsales ajustados:{" "}
                    {summary.adjustedNumbers
                      .map((a) => `${a.name} ${a.original}→${a.assigned}`)
                      .join(", ")}
                    .
                  </p>
                )}
                <div className="mt-3 flex gap-2">
                  <Link
                    href={`/partidos/${summary.matchId}`}
                    className="btn btn-outline h-9 flex-1 px-3 text-[12px]"
                  >
                    Ver estadísticas
                  </Link>
                  <button
                    type="button"
                    onClick={() => setOpen(false)}
                    className="btn btn-primary h-9 flex-1 px-3 text-[12px]"
                  >
                    Cerrar
                  </button>
                </div>
              </div>
            )}

            {!summary && (
              <p className="mt-3 text-[10px] leading-snug text-muted">
                Formato admitido: libro generado por VoleyCat (hojas Resumen, Plantilla y Eventos).
              </p>
            )}
          </div>
        </div>
      )}
    </>
  );
}

function UploadIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M12 16V4M7 9l5-5 5 5" />
      <path d="M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3" />
    </svg>
  );
}
