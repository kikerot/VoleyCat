"use client";

import Image from "next/image";
import { Maximize2, X } from "lucide-react";
import { useId, useRef } from "react";

export function ScreenshotPreview({ src, label, alt }: { src: string; label: string; alt: string }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        aria-label={`Ampliar captura de ${label.toLowerCase()}`}
        onClick={() => dialog.current?.showModal()}
        className="inline-flex min-h-11 cursor-pointer items-center gap-2 text-sm text-dust hover:text-mint focus-visible:outline-2 focus-visible:outline-mint"
      >
        Ampliar <Maximize2 size={15} aria-hidden />
      </button>
      <dialog
        ref={dialog}
        aria-labelledby={titleId}
        onClick={(event) => {
          if (event.target === event.currentTarget) event.currentTarget.close();
        }}
        className="fixed inset-0 m-auto max-h-[calc(100dvh-1.5rem)] w-fit max-w-[calc(100vw-1.5rem)] overflow-auto overscroll-contain rounded-xl border border-night-line bg-night-2 text-cream backdrop:bg-night/85"
      >
        <div>
          <div className="flex items-center justify-between gap-4 border-b border-night-line px-3 py-1.5 sm:px-4">
            <h4 id={titleId} className="font-display text-sm font-bold">{label}</h4>
            <button
              type="button"
              onClick={() => dialog.current?.close()}
              className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-md px-2 text-sm hover:bg-night-4 hover:text-mint focus-visible:outline-2 focus-visible:outline-mint"
            >
              Cerrar <X size={18} aria-hidden />
            </button>
          </div>
          <Image
            src={src}
            alt={alt}
            width={1280}
            height={840}
            sizes="(min-width: 1280px) 1280px, 96vw"
            className="block h-auto max-h-[calc(100dvh-6rem)] w-auto max-w-full object-contain"
          />
        </div>
      </dialog>
    </>
  );
}
