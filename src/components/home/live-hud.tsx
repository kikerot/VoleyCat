"use client";

import { useEffect, useState } from "react";

interface Scenario {
  set: number;
  us: number;
  them: number;
  setsUs: number;
  setsThem: number;
  seconds: number;
}

/** Estado inicial estable para que servidor y cliente pinten lo mismo. */
const DEFAULT: Scenario = {
  set: 3,
  us: 18,
  them: 15,
  setsUs: 2,
  setsThem: 0,
  seconds: 9 * 60 + 42,
};

function randomScenario(): Scenario {
  const setsUs = Math.floor(Math.random() * 3);
  const setsThem = Math.floor(Math.random() * 3);
  const set = Math.min(5, setsUs + setsThem + 1);
  const us = 8 + Math.floor(Math.random() * 16);
  const them = 6 + Math.floor(Math.random() * 16);

  return {
    set,
    us,
    them,
    setsUs,
    setsThem,
    seconds: 2 * 60 + Math.floor(Math.random() * 12 * 60),
  };
}

/**
 * Tarjeta decorativa del hero. No lee ningún partido real: muestra un marcador
 * de demostración aleatorio que avanza como si estuviera en juego.
 */
export function LiveHud() {
  const [scenario, setScenario] = useState<Scenario>(DEFAULT);

  useEffect(() => {
    // Aleatorio solo en cliente para no romper la hidratación.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setScenario(randomScenario());
  }, []);

  useEffect(() => {
    const id = window.setInterval(() => {
      setScenario((prev) => ({ ...prev, seconds: prev.seconds + 1 }));
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  const target = scenario.set === 5 ? 15 : 25;
  const progress = Math.min(100, Math.round((scenario.us / target) * 100));
  const clock = `${String(Math.floor(scenario.seconds / 60)).padStart(2, "0")}:${String(
    scenario.seconds % 60,
  ).padStart(2, "0")}`;

  return (
    <aside
      aria-label="Marcador de demostración"
      className="w-full max-w-[270px] rounded-lg border border-night-line bg-night-4 p-4 shadow-lg"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-dust">
          Set 0{scenario.set} · En juego
        </span>
        <span className="flex items-center gap-1">
          <span className="h-2 w-2 rounded-full bg-mint" />
          <span className="h-2 w-2 rounded-full bg-plum-deep" />
        </span>
      </div>

      <div className="mt-1 flex items-baseline justify-between gap-3">
        <span className="tnum font-mono text-[30px] font-bold leading-none text-mint">{clock}</span>
        <span className="tnum font-mono text-[22px] font-bold leading-none text-cream">
          {scenario.us}–{scenario.them}
        </span>
      </div>

      <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-night-line">
        <div
          className="h-full rounded-full bg-mint transition-all duration-500"
          style={{ width: `${progress}%` }}
        />
      </div>

      <div className="mt-2 flex items-center justify-between font-mono text-[10px] uppercase tracking-wider text-dust">
        <span>VoleyCat</span>
        <span className="tnum shrink-0">
          Sets {scenario.setsUs}–{scenario.setsThem}
        </span>
      </div>

      <p className="mt-1 font-mono text-[9px] uppercase tracking-wider text-mint/70">
        Marcador de demostración
      </p>
    </aside>
  );
}
