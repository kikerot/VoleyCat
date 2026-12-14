"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Menu, X } from "lucide-react";
import { cn } from "@/lib/utils";

export interface FloatingMenuItem {
  label: string;
  href?: string;
  onClick?: () => void;
}

interface FloatingLogoMenuProps {
  title: string;
  subtitle?: string;
  items: FloatingMenuItem[];
}

/**
 * Logo flotante que abre el menú de la pista sin ocupar una barra superior.
 * Deja libre la esquina para que el marcador pueda empezar arriba.
 */
export function FloatingLogoMenu({ title, subtitle, items }: FloatingLogoMenuProps) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-label={open ? "Cerrar menú" : "Abrir menú"}
        aria-expanded={open}
        aria-controls="pista-menu"
        className={cn(
          "fixed left-3 top-3 z-[45] grid h-10 w-10 place-items-center rounded-full border bg-surface shadow-lg transition-colors",
          open ? "border-plum bg-plum-soft" : "border-line hover:bg-surface-2",
        )}
      >
        <span className="relative h-7 w-7">
          <Image
            src="/img/voleycat-logo.svg"
            alt="VoleyCat"
            fill
            sizes="28px"
            className="object-contain"
          />
        </span>
        <span className="absolute -bottom-1 -right-1 grid h-4 w-4 place-items-center rounded-full bg-plum text-white">
          {open ? <X size={10} aria-hidden /> : <Menu size={10} aria-hidden />}
        </span>
      </button>

      {open && (
        <>
          <div
            className="fixed inset-0 z-40 bg-ink/15 backdrop-blur-[1px]"
            onClick={() => setOpen(false)}
            aria-hidden
          />
          <nav
            id="pista-menu"
            aria-label="Menú de la pista"
            className="fixed left-3 top-16 z-[45] w-64 overflow-hidden rounded-xl border border-line bg-surface p-1.5 shadow-2xl"
          >
            <div className="border-b border-line px-2.5 pb-2 pt-1.5">
              <p className="font-display text-[14px] font-semibold text-ink">{title}</p>
              {subtitle && <p className="text-[10px] text-muted">{subtitle}</p>}
            </div>
            <ul className="mt-1 flex flex-col">
              {items.map((item) => (
                <li key={item.label}>
                  {item.href ? (
                    <Link
                      href={item.href}
                      onClick={() => setOpen(false)}
                      className="flex min-h-9 items-center rounded-md px-2.5 text-[12px] font-semibold text-ink hover:bg-surface-2"
                    >
                      {item.label}
                    </Link>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setOpen(false);
                        item.onClick?.();
                      }}
                      className="flex min-h-9 w-full items-center rounded-md px-2.5 text-left text-[12px] font-semibold text-ink hover:bg-surface-2"
                    >
                      {item.label}
                    </button>
                  )}
                </li>
              ))}
            </ul>
          </nav>
        </>
      )}
    </>
  );
}
