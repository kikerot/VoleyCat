"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";

const REPLAY_DELAY = 9000;

export function SpikeFilm() {
  const poster = "/img/accion-remate.jpg";
  const videoRef = useRef<HTMLVideoElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    const video = videoRef.current;
    const stage = stageRef.current;
    if (!video || !stage || paused) return;

    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let visible = false;
    let replay: ReturnType<typeof setTimeout> | undefined;

    function stopTimer() {
      clearTimeout(replay);
      replay = undefined;
    }

    function start() {
      if (!video || !visible || document.hidden || motion.matches) return;
      if (video.ended) video.currentTime = 0;
      void video.play().catch(() => undefined);
    }

    function schedule() {
      if (replay !== undefined) return;
      replay = setTimeout(() => {
        replay = undefined;
        start();
      }, REPLAY_DELAY);
    }

    function update() {
      if (!video) return;
      if (!visible || document.hidden || motion.matches) {
        stopTimer();
        video.pause();
      } else if (video.ended) {
        schedule();
      } else {
        start();
      }
    }

    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      update();
    }, { threshold: 0.35 });

    observer.observe(stage);
    video.addEventListener("ended", update);
    motion.addEventListener("change", update);
    document.addEventListener("visibilitychange", update);

    return () => {
      stopTimer();
      observer.disconnect();
      video.pause();
      video.removeEventListener("ended", update);
      motion.removeEventListener("change", update);
      document.removeEventListener("visibilitychange", update);
    };
  }, [paused]);

  return (
    <figure className="relative overflow-hidden rounded-xl border border-white/15 bg-night-2">
      <div ref={stageRef} className="aspect-video">
        <video
          ref={videoRef}
          src="/img/voleycat-remate.mp4"
          poster={poster}
          muted
          playsInline
          preload="none"
          aria-label="VoleyCat se prepara, salta y remata por encima de la red"
          className="h-full w-full object-cover motion-reduce:hidden"
        />
        <Image
          src={poster}
          alt="VoleyCat remata por encima de la red"
          width={1376}
          height={768}
          sizes="(min-width: 1024px) 57vw, 100vw"
          className="hidden h-full w-full object-cover motion-reduce:block"
        />
      </div>
      <button
        type="button"
        aria-label={paused ? "Reanudar animación" : "Pausar animación"}
        onClick={() => setPaused(!paused)}
        className="absolute bottom-3 right-3 rounded-full border border-white/30 bg-night/85 px-4 py-2 text-sm text-cream hover:border-mint motion-reduce:hidden"
      >
        {paused ? "Reanudar" : "Pausar"}
      </button>
    </figure>
  );
}
