"use client";

import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

const SECTIONS = [
  { id: "partidos", label: "Convocatoria" },
  { id: "pista", label: "Pista en vivo" },
  { id: "estadisticas", label: "Estadísticas" },
];

/** Menú superior de la landing con la sección visible resaltada. */
export function LandingNav() {
  const [active, setActive] = useState<string | null>(null);

  useEffect(() => {
    let frame = 0;

    const update = () => {
      frame = 0;
      // Se marca la sección que ocupa la franja superior de la pantalla. Al
      // llegar al final de la página la última sección puede no tocar el
      // borde superior, así que se usa un punto de referencia algo más abajo.
      const offset = 88;
      const probe = Math.max(offset, Math.min(window.innerHeight * 0.34, 340));
      let current: string | null = null;
      for (const section of SECTIONS) {
        const element = document.getElementById(section.id);
        if (!element) continue;
        const rect = element.getBoundingClientRect();
        if (rect.top <= probe && rect.bottom > probe) current = section.id;
      }
      setActive(current);
    };

    const onScroll = () => {
      if (frame) return;
      frame = window.requestAnimationFrame(update);
    };

    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, []);

  return (
    <nav
      aria-label="Secciones de la aplicación"
      className="hidden items-center gap-1 rounded-full border border-white/15 px-1.5 py-1.5 lg:flex"
    >
      {SECTIONS.map((section) => {
        const isActive = active === section.id;
        return (
          <a
            key={section.id}
            href={`#${section.id}`}
            onClick={() => setActive(section.id)}
            aria-current={isActive ? "location" : undefined}
            className={cn(
              "rounded-full px-3 py-1.5 text-sm font-semibold transition-colors",
              isActive
                ? "bg-mint text-night"
                : "text-cream/80 hover:bg-white/10 hover:text-mint",
            )}
          >
            {section.label}
          </a>
        );
      })}
    </nav>
  );
}
