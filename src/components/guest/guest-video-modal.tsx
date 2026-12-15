"use client";

import { useEffect } from "react";

export const GUEST_VIDEO_KEY = "voley.guest.video-seen.v1";

/** Vídeo explicativo de la pista rápida: se muestra al entrar por primera vez. */
export function GuestVideoModal({ onClose }: { onClose: () => void }) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Vídeo de explicación de la pista rápida"
      className="fixed inset-0 z-[70] flex items-center justify-center overflow-y-auto bg-night/70 p-3 backdrop-blur-sm sm:p-5"
    >
      <section className="animate-pop my-auto w-full max-w-3xl rounded-xl border border-line bg-surface p-4 text-ink shadow-2xl sm:p-5">
        <header className="mb-3 flex items-start justify-between gap-3">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-plum">
              Pista rápida · Sin cuenta
            </p>
            <h2 className="mt-0.5 font-display text-[20px] font-bold leading-tight text-ink sm:text-[24px]">
              Cómo funciona la pista
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar vídeo"
            className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-muted transition-colors hover:bg-surface-3 hover:text-ink"
          >
            ✕
          </button>
        </header>

        <video
          src="/video/pista-explicacion.mp4"
          poster="/video/pista-explicacion-poster.jpg"
          controls
          autoPlay
          playsInline
          preload="metadata"
          className="aspect-video w-full rounded-lg border border-line bg-night object-contain"
        >
          Tu navegador no permite reproducir el vídeo de explicación.
        </video>

        <footer className="mt-4 flex flex-wrap items-center justify-between gap-2">
          <p className="text-[11px] leading-snug text-muted">
            Alta de jugadoras, sexteto inicial, inicio del partido y seguimiento de cada acción
            desde saque propio.
          </p>
          <button
            type="button"
            onClick={onClose}
            className="btn btn-primary min-h-10 px-4 text-[12px]"
          >
            Empezar a probar
          </button>
        </footer>
      </section>
    </div>
  );
}
