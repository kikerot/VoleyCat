"use client";

import writeXlsxFile, { type Row } from "write-excel-file/browser";
import readXlsxFile from "read-excel-file/browser";
import { computeStats } from "@/lib/domain/stats";
import type { MatchEvent, MatchState } from "@/lib/domain/types";
import type { RulesProfile } from "@/lib/domain/rules";
import type { PlayerPosition, RosterPlayer } from "@/lib/domain/roster";
import { formatClock } from "@/lib/utils";

/**
 * Intercambio Excel entre la pista rápida pública y el historial de una cuenta.
 *
 * El libro lleva tres hojas: Resumen (legible), Plantilla y Eventos. La hoja de
 * eventos guarda el flujo completo, así el partido importado conserva marcador,
 * rotaciones, cambios y estadísticas sin recalcular nada a mano.
 */

export const GUEST_WORKBOOK_FORMAT = "voleycat-pista-v1";

const META = "#F3E8F4";
const INK = "#2B0B2E";

function header(value: string): Row[number] {
  return { value, fontWeight: "bold", backgroundColor: META, textColor: INK };
}

function title(value: string): Row[number] {
  return { value, fontWeight: "bold", fontSize: 14, textColor: INK };
}

function slug(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .toLowerCase();
}

export interface GuestExportInput {
  teamName: string;
  rivalName: string;
  rules: RulesProfile;
  state: MatchState;
  events: MatchEvent[];
  roster: RosterPlayer[];
}

/** Genera y descarga el .xlsx del partido de pista rápida. */
export async function exportGuestMatch(input: GuestExportInput): Promise<void> {
  const { teamName, rivalName, rules, state, events, roster } = input;
  const stats = computeStats(events, rules, Date.now());
  const startedAt = state.matchStartedAt ?? events[0]?.at ?? Date.now();

  const summary: Row[] = [
    [title("VoleyCat · Pista rápida")],
    [],
    [header("Dato"), header("Valor")],
    ["Formato", GUEST_WORKBOOK_FORMAT],
    ["Equipo", teamName],
    ["Rival", rivalName],
    ["Fecha", new Date(startedAt).toISOString()],
    ["Reglamento", rules.id],
    ["Reglamento (nombre)", rules.name],
    ["Sets", `${state.setsWon.us}-${state.setsWon.them}`],
    ["Puntos nosotras", stats.totalPoints],
    ["Puntos rival", stats.totalPointsThem],
    ["Saques buenos", stats.servesGood],
    ["Saques malos", stats.servesBad],
    ["Saques directos", stats.aces],
    ["Duración total", formatClock(stats.totalDurationMs)],
    [],
    ["Nota", "Partido de pista rápida. No se ha guardado en ninguna cuenta."],
    ["Importación", "Partidos → Importar Excel (dentro de una cuenta) para añadirlo al historial."],
  ];

  const setsSheet: Row[] = [
    [header("Set"), header("Nosotras"), header("Rival"), header("Ganador"), header("Duración")],
    ...state.history.map((s) => [
      s.number,
      s.ourScore,
      s.theirScore,
      s.winner === "us" ? teamName : s.winner === "them" ? rivalName : "—",
      formatClock(s.durationMs),
    ]),
  ];

  const rosterSheet: Row[] = [
    [
      header("Id"),
      header("Dorsal"),
      header("Nombre"),
      header("Posición"),
      header("Líbero"),
    ],
    ...[...roster]
      .sort((a, b) => a.number - b.number)
      .map((p) => [
        p.id,
        p.number,
        p.name,
        p.position,
        p.isLibero ? "Sí" : "No",
      ]),
  ];

  const eventsSheet: Row[] = [
    [header("Id"), header("Seq"), header("At (ms)"), header("Fecha"), header("Tipo"), header("Payload")],
    ...events.map((event) => {
      const { id, seq, at, type, ...payload } = event as MatchEvent & Record<string, unknown>;
      return [
        id,
        seq,
        at,
        new Date(at).toISOString(),
        type,
        JSON.stringify(payload),
      ] as Row;
    }),
  ];

  const blob = await writeXlsxFile(
    [
      { sheet: "Resumen", data: summary, columns: [{ width: 24 }, { width: 64 }] },
      {
        sheet: "Plantilla",
        data: rosterSheet,
        columns: [{ width: 38 }, { width: 10 }, { width: 28 }, { width: 16 }, { width: 10 }],
      },
      { sheet: "Sets", data: setsSheet, columns: [{ width: 8 }, { width: 14 }, { width: 14 }, { width: 26 }, { width: 14 }] },
      {
        sheet: "Eventos",
        data: eventsSheet,
        columns: [
          { width: 38 },
          { width: 8 },
          { width: 16 },
          { width: 24 },
          { width: 18 },
          { width: 90 },
        ],
        stickyRowsCount: 1,
      },
    ],
    { worker: false },
  ).toBlob();

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  const stamp = new Date(startedAt).toISOString().slice(0, 10);
  link.href = url;
  link.download = `voleycat-${slug(teamName)}-vs-${slug(rivalName)}-${stamp}.xlsx`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export interface ParsedGuestPlayer {
  id: string;
  name: string;
  number: number;
  position: PlayerPosition;
  isLibero: boolean;
}

export interface ParsedGuestWorkbook {
  teamName: string;
  rivalName: string;
  rulesId: string;
  players: ParsedGuestPlayer[];
  events: MatchEvent[];
}

type Cell = string | number | boolean | Date | null;

function text(value: Cell): string {
  return value == null ? "" : String(value).trim();
}

const POSITIONS: PlayerPosition[] = [
  "polivalente",
  "colocadora",
  "opuesta",
  "central",
  "receptora",
  "libero",
];

export class WorkbookError extends Error {}

/** Lee y valida el .xlsx exportado por la pista rápida. */
export async function parseGuestWorkbook(file: File): Promise<ParsedGuestWorkbook> {
  let sheets: { sheet: string; data: Cell[][] }[];
  try {
    sheets = (await readXlsxFile(file)) as unknown as { sheet: string; data: Cell[][] }[];
  } catch {
    throw new WorkbookError("No se pudo leer el archivo. ¿Es un Excel .xlsx?");
  }

  const byName = new Map(sheets.map((s) => [s.sheet.trim().toLowerCase(), s.data]));
  const summary = byName.get("resumen");
  const roster = byName.get("plantilla");
  const eventsSheet = byName.get("eventos");

  if (!summary || !roster || !eventsSheet) {
    throw new WorkbookError(
      "El libro no tiene el formato de VoleyCat (faltan las hojas Resumen, Plantilla o Eventos).",
    );
  }

  const info = new Map<string, string>();
  for (const row of summary) {
    const key = text(row?.[0]);
    if (!key) continue;
    info.set(key, text(row?.[1]));
  }
  if (info.get("Formato") !== GUEST_WORKBOOK_FORMAT) {
    throw new WorkbookError("El archivo no ha sido exportado por la pista rápida de VoleyCat.");
  }

  const rivalName = info.get("Rival") ?? "";
  const teamName = info.get("Equipo") ?? "Mi equipo";
  const rulesId = info.get("Reglamento") ?? "";

  const players: ParsedGuestPlayer[] = [];
  for (const row of roster.slice(1)) {
    const id = text(row?.[0]);
    const number = Number(row?.[1]);
    const name = text(row?.[2]);
    if (!id || !name || !Number.isFinite(number)) continue;
    const rawPosition = text(row?.[3]).toLowerCase() as PlayerPosition;
    players.push({
      id,
      name,
      number,
      position: POSITIONS.includes(rawPosition) ? rawPosition : "polivalente",
      isLibero: /^s[ií]$/i.test(text(row?.[4])),
    });
  }
  if (players.length < 6) {
    throw new WorkbookError("El archivo no contiene una plantilla válida (mínimo 6 jugadoras).");
  }

  const events: MatchEvent[] = [];
  for (const row of eventsSheet.slice(1)) {
    const id = text(row?.[0]);
    const seq = Number(row?.[1]);
    const at = Number(row?.[2]);
    const type = text(row?.[4]);
    const payload = text(row?.[5]);
    if (!id || !type || !Number.isFinite(seq) || !Number.isFinite(at)) continue;
    try {
      events.push({
        id,
        seq,
        at,
        type,
        ...(JSON.parse(payload || "{}") as Record<string, unknown>),
      } as MatchEvent);
    } catch {
      throw new WorkbookError(`El evento ${seq} no se pudo interpretar.`);
    }
  }
  if (events.length === 0) {
    throw new WorkbookError("El archivo no contiene eventos de partido.");
  }

  events.sort((a, b) => a.seq - b.seq);

  return { teamName, rivalName, rulesId, players, events };
}
