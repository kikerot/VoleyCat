"use client";

import { useEffect } from "react";

/**
 * Pide confirmación del navegador antes de recargar o cerrar la pestaña.
 *
 * El texto del diálogo lo controla el navegador; nosotros solo activamos el
 * aviso cuando hay un partido con datos que se perderían.
 */
export function usePreventUnload(enabled: boolean) {
  useEffect(() => {
    if (!enabled || typeof window === "undefined") return;

    const handler = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      // Necesario para navegadores antiguos basados en Chromium.
      event.returnValue = "";
      return "";
    };

    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [enabled]);
}
