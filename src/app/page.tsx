import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArrowDown, ArrowRight, Volleyball } from "lucide-react";
import { LiveHud } from "@/components/home/live-hud";
import { ScreenshotPreview } from "@/components/home/screenshot-preview";
import { SpikeFilm } from "@/components/home/spike-film";
import { LandingNav } from "@/components/home/landing-nav";
import { InstallPwaButton } from "@/components/home/install-pwa-button";

export const metadata: Metadata = {
  title: "VoleyCat · Gestión táctica de voleibol",
  description: "Anota partidos, prepara convocatorias y consulta estadísticas de voleibol desde el banquillo.",
};

const features = [
  {
    id: "partidos",
    label: "Convocatoria",
    phase: "Antes del partido",
    title: "Lleva el sexteto preparado.",
    description: "Elige rival, hora y reglamento. Convoca a las jugadoras disponibles de tu plantilla y coloca el sexteto inicial.",
    image: "/img/landing/convocatoria.webp",
    alt: "Formulario de alta de un partido de ejemplo con rival y jugadoras convocadas",
    href: "/partidos/nuevo",
    action: "Crear un partido",
  },
  {
    id: "pista",
    label: "Pista en vivo",
    phase: "Durante el partido",
    title: "Marca el punto desde la pista.",
    description: "Anota el balón dentro o fuera, controla quién saca y registra rotaciones y cambios sin perder de vista el marcador.",
    image: "/img/landing/pista.webp",
    alt: "Partido de ejemplo con el marcador, las jugadoras colocadas y los controles de saque",
    href: "/pista",
    action: "Probar pista rápida",
  },
  {
    id: "estadisticas",
    label: "Estadísticas",
    phase: "Después del partido",
    title: "Repasa cómo se jugó cada set.",
    description: "Consulta minutos en pista, titularidades y balance de saques por partido, jugadora, equipo o set.",
    image: "/img/landing/estadisticas.webp",
    alt: "Estadísticas de un partido de ejemplo con el resultado, los sets y el balance de saques",
    href: "/estadisticas",
    action: "Ver estadísticas",
  },
];

export default function LandingPage() {
  return (
    <div className="min-h-dvh bg-night text-cream selection:bg-mint selection:text-night">
      <header className="sticky top-0 z-40 border-b border-white/10 bg-night/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-[1280px] items-center justify-between gap-3 px-5">
          <Brand />
          <LandingNav />
          <div className="flex items-center gap-2">
            <Link href="/login" className="hidden rounded-full px-4 py-2 text-sm font-semibold hover:bg-white/10 sm:inline-flex">Entrar</Link>
            <Link href="/pista" className="btn rounded-full bg-mint px-4 text-sm text-night hover:bg-[#a8efa1]">
              Probar la pista <ArrowRight size={16} aria-hidden />
            </Link>
          </div>
        </div>
      </header>

      <main>
        <section id="inicio" className="relative isolate scroll-mt-16 overflow-hidden border-b border-white/10">
          <div className="relative mx-auto flex min-h-[clamp(25rem,50vw,41.25rem)] max-w-[1280px] flex-col justify-between px-5 pb-8 pt-5">
            <Image
              src="/img/hero-camiseta-clara.jpg"
              alt="VoleyCat con la camiseta del Club Voleibol Ontinyent y dorsal 17"
              fill
              preload
              sizes="(min-width: 1280px) 1280px, 100vw"
              className="-z-20 object-cover object-[center_42%]"
            />
            <div className="absolute inset-0 -z-10 bg-gradient-to-t from-night via-night/20 to-night/30" />
            <div className="flex flex-wrap items-start justify-between gap-3">
              <span className="inline-flex items-center gap-2 rounded-full border border-night-line bg-night-2/90 px-3 py-1 font-mono text-[10px] uppercase tracking-wide text-cream/85">
                <Volleyball size={13} className="text-mint" aria-hidden />
                VAO Ontinyent
              </span>
              <div className="ml-auto"><LiveHud /></div>
            </div>
            <div className="flex flex-col gap-6 pt-12 lg:flex-row lg:items-end lg:justify-between">
              <div className="min-w-0">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 font-mono text-[10px] uppercase tracking-wide">
                  <p className="text-cream/90">Est. 2026 · Gestión táctica de banquillo en tablet</p>
                  <a href="#remate" className="inline-flex min-h-8 items-center gap-1 text-mint hover:underline">
                    Desliza para ver la app <ArrowDown size={12} aria-hidden />
                  </a>
                </div>
                <h1 className="font-display text-[clamp(2.85rem,11vw,8.5rem)] font-extrabold uppercase leading-[0.82] tracking-[-0.035em] text-mint">VoleyCat</h1>
              </div>
              <InstallPwaButton />
            </div>
          </div>
        </section>

        <section id="remate" className="scroll-mt-16 border-b border-white/10 bg-night-2 px-5 py-8 lg:py-10">
          <div className="mx-auto grid max-w-[1280px] items-center gap-6 md:grid-cols-[5fr_7fr] lg:gap-10">
            <div className="grid gap-3">
              <p className="font-mono text-[10px] uppercase tracking-wide text-mint">Series 01 · Por qué VoleyCat</p>
              <h2 className="max-w-[17ch] font-display text-[clamp(1.75rem,3.55vw,2.75rem)] font-bold uppercase leading-[1.05] tracking-tight">
                Cada set<br />
                cuenta. Cada<br />
                saque se mide.
              </h2>
              <p className="max-w-[47ch] text-sm leading-relaxed text-cream/90">
                Diseñada para entrenadoras y delegadas a pie de pista. Controla rotaciones,
                cambios reglamentarios por pareja, tiempos de cada jugadora y estadísticas de saque desde la pista táctil.
              </p>
              <ul className="flex flex-wrap gap-1.5 text-[10px] font-semibold">
                <li className="rounded-full border border-rose/35 bg-plum px-2.5 py-0.5 text-plum-soft">Red alevín 2,10 m</li>
                <li className="rounded-full border border-night-line bg-night-4 px-2.5 py-0.5">Tablet horizontal</li>
              </ul>
            </div>
            <SpikeFilm />
          </div>
        </section>

        <section id="modulos" aria-labelledby="product-heading" className="scroll-mt-16">
          <header className="mx-auto max-w-[1280px] px-5 pt-14 md:pt-20">
            <h2 id="product-heading" className="max-w-[16ch] text-balance font-display text-[clamp(2.35rem,6.6vw,5.75rem)] font-bold uppercase leading-[0.96] tracking-[-0.04em]">
              Un partido, de principio a fin.
            </h2>
            <nav aria-label="Etapas del partido" className="mt-7 border-y border-night-line">
              <ol className="grid grid-cols-3 divide-x divide-night-line">
                {features.map(({ id, phase }, index) => (
                  <li key={id} className="min-w-0">
                    <a href={`#${id}`} className="flex min-h-14 flex-wrap items-center gap-x-3 gap-y-1 px-2 py-2 text-sm leading-tight font-semibold hover:bg-night-3 hover:text-mint focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-mint sm:px-4">
                      <span className="font-mono text-xs tabular-nums text-mint">0{index + 1}</span>
                      <span>{phase}</span>
                    </a>
                  </li>
                ))}
              </ol>
            </nav>
          </header>

          {features.map((feature) => {
            const isCourt = feature.id === "pista";

            return (
              <article
                key={feature.id}
                id={feature.id}
                aria-labelledby={`${feature.id}-heading`}
                className={`scroll-mt-16 border-b border-night-line ${isCourt ? "bg-green-ink" : ""}`}
              >
                <div className={`mx-auto grid max-w-[1280px] items-center gap-7 px-5 py-10 md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] md:gap-12 md:py-16 ${isCourt ? "lg:grid-cols-[minmax(0,1fr)_minmax(0,2.1fr)]" : ""}`}>
                  <div className="flex flex-col items-start">
                    <h3 id={`${feature.id}-heading`} className="max-w-[20ch] text-balance font-display text-[clamp(1.85rem,3.8vw,3.6rem)] font-bold leading-[1.07] tracking-tight">
                      {feature.title}
                    </h3>
                    <p className={`mt-4 max-w-[43ch] text-base leading-relaxed ${isCourt ? "text-green-soft" : "text-dust"}`}>{feature.description}</p>
                    <Link
                      href={feature.href}
                      className={`mt-5 inline-flex min-h-11 items-center gap-2 rounded-full px-4 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-mint ${isCourt ? "bg-mint text-night hover:bg-green-soft" : "border border-white/25 text-cream hover:border-mint hover:text-mint"}`}
                    >
                      {feature.action} <ArrowRight size={16} aria-hidden />
                    </Link>
                  </div>
                  <figure className="min-w-0 overflow-hidden rounded-xl border border-white/20 bg-night-2 shadow-[0_16px_34px_-20px_#000a]">
                    <Image
                      src={feature.image}
                      alt={feature.alt}
                      width={1280}
                      height={840}
                      sizes={isCourt ? "(min-width: 1280px) 808px, (min-width: 1024px) 66vw, (min-width: 768px) 56vw, 94vw" : "(min-width: 1280px) 715px, (min-width: 768px) 56vw, 94vw"}
                      className="h-auto w-full"
                    />
                    <figcaption className="flex flex-wrap items-center justify-between gap-x-2 border-t border-white/15 px-3 sm:px-4">
                      <span className="py-2 text-sm font-semibold text-cream">{feature.label}</span>
                      <ScreenshotPreview src={feature.image} label={feature.label} alt={feature.alt} />
                    </figcaption>
                  </figure>
                </div>
              </article>
            );
          })}
        </section>
      </main>

      <footer className="border-t border-white/10 bg-night-3 px-5 py-8">
        <div className="mx-auto flex max-w-[1280px] flex-wrap items-center justify-between gap-5">
          <Brand />
          <nav aria-label="Información legal" className="flex flex-wrap items-center gap-4 text-sm text-cream/80">
            <Link href="/terminos" className="hover:text-mint">
              Términos y condiciones
            </Link>
            <Link href="/privacidad" className="hover:text-mint">
              Política de privacidad
            </Link>
          </nav>
          <Link href="/login" className="inline-flex min-h-11 items-center gap-2 rounded-full border border-white/20 px-4 text-sm font-semibold hover:border-mint hover:text-mint">
            Entrar en mi cuenta <ArrowRight size={16} aria-hidden />
          </Link>
        </div>
      </footer>
    </div>
  );
}

function Brand() {
  return (
    <Link href="#inicio" className="flex min-w-0 items-center gap-2.5">
      <span aria-hidden className="size-10 shrink-0 bg-mint mask-[url(/img/voleycat-logo.svg)] mask-contain mask-center mask-no-repeat" />
      <span className="font-display text-lg font-bold uppercase tracking-tight">VoleyCat</span>
    </Link>
  );
}
