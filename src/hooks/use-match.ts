"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { replay } from "@/lib/domain/engine";
import type { RulesProfile } from "@/lib/domain/rules";
import type { MatchEvent } from "@/lib/domain/types";

type DistributiveOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never;
export type NewMatchEvent = DistributiveOmit<MatchEvent, "id" | "seq" | "at"> & { at?: number };

export interface UseMatchOptions {
  /**
   * Clave de localStorage. Solo la usa la pista pública; los partidos de una
   * cuenta pasan `null` porque se guardan en Supabase (ver lib/local/store).
   */
  storageKey?: string | null;
  rules: RulesProfile;
  /** Eventos ya guardados (al reabrir un partido). */
  initialEvents?: MatchEvent[];
}

/**
 * Motor local del partido.
 *
 * El estado NUNCA se muta: se guarda el flujo de eventos y se recalcula.
 * Así "deshacer" es simplemente anular el último evento y todo (marcador,
 * rotaciones, tiempos) queda consistente.
 */
export function useMatch({ storageKey = "voley.match.v1", rules, initialEvents }: UseMatchOptions) {
  const [events, setEvents] = useState<MatchEvent[]>([]);
  const [hydrationDone, setHydrationDone] = useState(false);
  const hydrated = hydrationDone;

  useEffect(() => {
    // Patrón SSR-safe: el almacenamiento solo existe en el cliente, así que se
    // lee tras el montaje. El partido se muestra con "Cargando…" hasta entonces.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setEvents(() => {
      if (initialEvents && initialEvents.length > 0) return initialEvents;
      if (!storageKey) return [];
      try {
        const raw = window.localStorage.getItem(storageKey);
        if (raw) return JSON.parse(raw) as MatchEvent[];
      } catch {
        // almacenamiento no disponible: el partido sigue en memoria
      }
      return [];
    });
    setHydrationDone(true);
    // Solo al montar: initialEvents es el punto de partida.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!hydrated || !storageKey) return;
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(events));
    } catch {
      // sin persistencia
    }
  }, [events, hydrated, storageKey]);

  const state = useMemo(() => replay(events, rules), [events, rules]);

  const append = useCallback((event: NewMatchEvent) => {
    setEvents((prev) => {
      const at = event.at ?? Date.now();
      return [
        ...prev,
        {
          ...event,
          id: crypto.randomUUID(),
          seq: prev.length + 1,
          at,
        } as MatchEvent,
      ];
    });
  }, []);

  const appendMany = useCallback((list: NewMatchEvent[]) => {
    setEvents((prev) => {
      const base = prev.length;
      const now = Date.now();
      return [
        ...prev,
        ...list.map(
          (event, i) =>
            ({
              ...event,
              id: crypto.randomUUID(),
              seq: base + i + 1,
              at: event.at ?? now + i,
            }) as MatchEvent,
        ),
      ];
    });
  }, []);

  const lastAction = useMemo(() => {
    const voided = new Set(
      events.filter((e) => e.type === "void").map((e) => (e as { targetId: string }).targetId),
    );
    return [...events].reverse().find((e) => e.type !== "void" && !voided.has(e.id)) ?? null;
  }, [events]);

  const undo = useCallback(() => {
    if (!lastAction) return;
    append({ type: "void", targetId: lastAction.id, reason: "Deshacer" });
  }, [append, lastAction]);

  const reset = useCallback(() => {
    setEvents([]);
  }, []);

  return { events, state, append, appendMany, undo, reset, lastAction, hydrated };
}
