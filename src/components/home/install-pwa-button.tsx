"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { ArrowDownToLine, X } from "lucide-react";

interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

/** Botón de instalación de la PWA con instrucciones cuando el navegador no ofrece el diálogo. */
export function InstallPwaButton() {
  const [promptEvent, setPromptEvent] = useState<InstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [ios, setIos] = useState(false);

  useEffect(() => {
    const standalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      Boolean((navigator as Navigator & { standalone?: boolean }).standalone);
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setInstalled(standalone);
    setIos(/iphone|ipad|ipod/i.test(navigator.userAgent));

    const onPrompt = (event: Event) => {
      event.preventDefault();
      setPromptEvent(event as InstallPromptEvent);
    };
    const onInstalled = () => {
      setInstalled(true);
      setPromptEvent(null);
    };

    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  async function install() {
    if (installed) return;
    if (!promptEvent) {
      setHelpOpen(true);
      return;
    }

    await promptEvent.prompt();
    const choice = await promptEvent.userChoice;
    if (choice.outcome === "accepted") setInstalled(true);
    setPromptEvent(null);
  }

  return (
    <>
      <button
        type="button"
        onClick={() => void install()}
        disabled={installed}
        aria-label={installed ? "VoleyCat instalada" : "Instalar VoleyCat, offline y gratis"}
        className="group inline-flex shrink-0 items-center gap-3 rounded-xl border border-mint/35 bg-night-2/90 px-3 py-2.5 text-left backdrop-blur transition-colors hover:border-mint hover:bg-night-3 disabled:cursor-default disabled:border-white/15 disabled:bg-night-2/70"
      >
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-mint">
          <Image
            src="/img/voleycat-logo.svg"
            alt=""
            width={28}
            height={28}
            className="h-7 w-7 object-contain"
          />
        </span>
        <span className="min-w-0">
          <span className="block font-display text-[13px] font-bold leading-tight text-cream">
            {installed ? "App instalada" : "Instalar VoleyCat"}
          </span>
          <span className="block font-mono text-[9px] uppercase tracking-[0.12em] text-mint">
            Offline y gratis
          </span>
        </span>
        {!installed && (
          <ArrowDownToLine
            size={16}
            aria-hidden
            className="ml-1 shrink-0 text-mint transition-transform group-hover:translate-y-0.5"
          />
        )}
      </button>

      {helpOpen && (
        <div
          className="fixed inset-0 z-50 grid place-items-center bg-night/75 p-4 backdrop-blur-sm"
          onClick={(event) => {
            if (event.target === event.currentTarget) setHelpOpen(false);
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-label="Cómo instalar VoleyCat"
            className="w-full max-w-sm rounded-xl border border-night-line bg-night-2 p-5 text-cream shadow-2xl"
          >
            <header className="flex items-start justify-between gap-3">
              <div>
                <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-mint">
                  VoleyCat
                </p>
                <h2 className="mt-1 font-display text-[19px] font-bold">Instalar la app</h2>
              </div>
              <button
                type="button"
                onClick={() => setHelpOpen(false)}
                className="grid h-8 w-8 place-items-center rounded-full text-dust hover:bg-night-3 hover:text-cream"
                aria-label="Cerrar"
              >
                <X size={16} aria-hidden />
              </button>
            </header>

            <p className="mt-3 text-[12px] leading-relaxed text-dust">
              {ios
                ? "En iPhone o iPad: abre el botón Compartir del navegador y elige «Añadir a pantalla de inicio»."
                : "Abre el menú del navegador y elige «Instalar aplicación» o «Añadir a pantalla de inicio». En Chrome o Edge también aparece el icono de instalar en la barra de direcciones."}
            </p>
            <p className="mt-2 text-[12px] leading-relaxed text-dust">
              Una vez instalada, VoleyCat se abre como una app y puede funcionar{" "}
              <strong className="text-cream">sin conexión</strong>. Es{" "}
              <strong className="text-cream">gratis</strong>.
            </p>

            <button
              type="button"
              onClick={() => setHelpOpen(false)}
              className="mt-4 inline-flex min-h-10 w-full items-center justify-center rounded-full bg-mint px-4 text-[12px] font-bold uppercase tracking-wide text-night hover:bg-green-soft"
            >
              Entendido
            </button>
          </section>
        </div>
      )}
    </>
  );
}
