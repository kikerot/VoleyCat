"use client";

import { useEffect, useState } from "react";

/** Reloj de UI. Se detiene si `active` es false para no repintar en balde. */
export function useNow(active = true, intervalMs = 1000): number {
  const [now, setNow] = useState(0);

  useEffect(() => {
    if (!active) return;
    const raf = requestAnimationFrame(() => setNow(Date.now()));
    const id = window.setInterval(() => setNow(Date.now()), intervalMs);
    return () => {
      cancelAnimationFrame(raf);
      window.clearInterval(id);
    };
  }, [active, intervalMs]);

  return now;
}
