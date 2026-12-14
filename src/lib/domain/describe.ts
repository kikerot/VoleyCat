import type { MatchEvent } from "./types";

export type NameResolver = (id?: string | null) => string;

/** Texto legible de una acción del partido, para historial y registro. */
export function describeEvent(event: MatchEvent, name: NameResolver): string {
  switch (event.type) {
    case "match.start":
      return "Inicio del partido";
    case "set.start":
      return `Comienza el set ${event.number} · saque ${event.serving === "us" ? "nuestro" : "rival"}`;
    case "set.end":
      return "Fin de set";
    case "match.end":
      return "Fin del partido";
    case "rally": {
      const r = event.rally;
      const who = r.winner === "us" ? "Punto nuestro" : "Punto rival";
      const faultTeam = r.fault
        ? r.fault.side === "us"
          ? "nuestra"
          : "del rival"
        : "";
      // El error de saque se atribuye siempre a la sacadora (zona 1).
      const serveErrorBy =
        r.cause === "serve-error" && r.serve?.by === "us" && r.serve.playerId
          ? ` de ${name(r.serve.playerId)}`
          : "";
      const cause =
        r.cause === "ace"
          ? "saque directo"
          : r.cause === "attack"
            ? "ataque"
            : r.cause === "block"
              ? "bloqueo"
              : r.cause === "serve-error"
                ? `error de saque${serveErrorBy}`
                : r.cause === "net-touch"
                  ? `falta de red (${faultTeam})`
                  : r.cause === "foot-fault"
                    ? `falta al pisar la línea (${faultTeam})`
                    : r.cause === "technical"
                      ? `falta técnica (${faultTeam})${r.fault?.label ? ` · ${r.fault.label}` : ""}`
                      : "error";
      const scorer = r.scorerId ? ` (${name(r.scorerId)})` : "";
      const serve = r.serve ? ` · saque ${r.serve.quality === "good" ? "bueno" : "malo"}` : "";
      return `${who} · ${cause}${scorer}${serve}`;
    }
    case "rally.attribute":
      return `Punto atribuido a ${name(event.playerId)}`;
    case "rally.ace":
      return event.ace ? "Marcado saque directo" : "Desmarcado saque directo";
    case "rotation":
      return `Rotación ${event.side === "us" ? "nuestra" : "del rival"}`;
    case "serve.set":
      return `Saque asignado ${event.side === "us" ? "a nosotras" : "al rival"}`;
    case "lineup.move":
      return `Posición ajustada: Z${event.from} ↔ Z${event.to}`;
    case "lineup.set":
      return event.playerId
        ? `${name(event.playerId)} colocada en zona ${event.zone}`
        : `Zona ${event.zone} vacía`;
    case "substitution":
      return `Cambio: entra ${name(event.inId)} por ${name(event.outId)}`;
    case "court.switch":
      return "Cambio de campo";
    case "timeout":
      return `Tiempo muerto ${event.side === "us" ? "nuestro" : "del rival"}`;
    case "score.adjust": {
      const base = `Corrección de marcador (${event.delta > 0 ? "+1" : "−1"} ${
        event.side === "us" ? "nosotras" : "rival"
      })`;
      return event.reason ? `${base} · ${event.reason}` : base;
    }
    case "void":
      return "Acción anulada";
    default:
      return "Acción";
  }
}
