"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { Play } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Portada con vídeo de presentación.
 *
 * - El balón gira mientras el vídeo carga.
 * - El contenido del hero permanece oculto hasta que el vídeo termina.
 * - El vídeo se reproduce una sola vez; después queda en su último fotograma.
 * - Al aparecer, cada bloque entra desde una dirección distinta.
 */
export function HeroStage({ children }: { children: React.ReactNode }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [ready, setReady] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const [blocked, setBlocked] = useState(false);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    void video
      .play()
      .then(() => setReady(true))
      .catch(() => {
        setReady(true);
        setBlocked(true);
      });
  }, []);

  function onPlaying() {
    setReady(true);
    setBlocked(false);
  }

  function onEnded() {
    setReady(true);
    setRevealed(true);
  }

  function onError() {
    setReady(true);
    setRevealed(true);
  }

  function playFromPoster() {
    const video = videoRef.current;
    if (!video) return;
    setBlocked(false);
    void video
      .play()
      .then(() => setReady(true))
      .catch(() => setBlocked(true));
  }

  return (
    <section
      id="inicio"
      className="relative isolate scroll-mt-16 overflow-hidden border-b border-white/10"
    >
      <div className="relative mx-auto flex min-h-[clamp(25rem,50vw,41.25rem)] max-w-[1280px] flex-col justify-between px-5 pb-8 pt-5">
        <video
          ref={videoRef}
          className={cn(
            "absolute inset-0 -z-20 h-full w-full object-cover object-[center_42%] transition-opacity duration-500",
            ready ? "opacity-100" : "opacity-0",
          )}
          src="/video/hero.mp4"
          poster="/video/hero-poster.jpg"
          preload="auto"
          muted
          playsInline
          autoPlay
          onPlaying={onPlaying}
          onEnded={onEnded}
          onError={onError}
          aria-label="Presentación de VoleyCat"
        />

        <div className="absolute inset-0 -z-10 bg-gradient-to-t from-night via-night/20 to-night/30" />

        {!ready && (
          <div className="absolute inset-0 z-0 grid place-items-center bg-night">
            <div className="flex flex-col items-center gap-3">
              <Image
                src="/img/ball.webp"
                alt=""
                width={72}
                height={72}
                className="animate-spin [animation-duration:1.8s]"
              />
              <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-dust">
                Cargando la pista…
              </span>
            </div>
          </div>
        )}

        {blocked && (
          <button
            type="button"
            onClick={playFromPoster}
            className="absolute inset-0 z-0 grid place-items-center bg-night/45 transition-colors hover:bg-night/35"
            aria-label="Reproducir el vídeo de presentación"
          >
            <span className="inline-flex items-center gap-2 rounded-full bg-mint px-4 py-2 text-[12px] font-bold uppercase tracking-wide text-night">
              <Play size={15} aria-hidden /> Ver presentación
            </span>
          </button>
        )}

        <div
          className={cn(
            "hero-stage-content relative z-10 flex flex-1 flex-col justify-between gap-3",
            revealed ? "hero-revealed" : "pointer-events-none",
          )}
        >
          {children}
        </div>
      </div>
    </section>
  );
}
