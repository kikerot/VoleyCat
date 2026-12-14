import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { LiveHud } from "@/components/home/live-hud";

export const metadata: Metadata = {
  title: "VoleyCat · Gestión táctica de voleibol",
  description:
    "Control de partido, rotaciones, cambios reglamentarios y estadísticas de saque para el VAO Ontinyent.",
};

/** Imágenes del club (extraídas de la maqueta). */
const IMG = {
  crest: "/img/crest.png",
  hero: "/img/hero-camiseta-clara.jpg",
  remate: "/img/accion-remate.jpg",
};

const NAV = [
  { href: "#pista", label: "01 PISTA EN VIVO" },
  { href: "#partidos", label: "02 PARTIDOS" },
  { href: "#equipos", label: "03 EQUIPOS" },
  { href: "#estadisticas", label: "04 ESTADÍSTICAS" },
];

export default function LandingPage() {
  return (
    <div className="min-h-dvh scroll-smooth bg-night text-cream selection:bg-mint selection:text-night">
      {/* Cabecera */}
      <header className="sticky top-0 z-40 border-b border-night-line bg-night/95 backdrop-blur">
        <div className="mx-auto flex h-16 w-full max-w-[1280px] items-center justify-between gap-4 px-5">
          <Link href="#inicio" className="flex items-center gap-2.5">
            <span className="relative h-11 w-11 shrink-0">
              <Image
                src={IMG.crest}
                alt="Escudo del Club Voleibol Ontinyent"
                fill
                sizes="44px"
                className="object-contain"
                priority
              />
            </span>
            <span className="font-display text-[20px] font-extrabold uppercase tracking-tight text-cream">
              VoleyCat
            </span>
          </Link>

          <nav
            aria-label="Secciones de la aplicación"
            className="hidden items-center gap-0.5 rounded-full border border-night-line bg-night-2 px-3 py-1 lg:flex"
          >
            {NAV.map((item) => (
              <a
                key={item.href}
                href={item.href}
                className="flex min-h-8 items-center px-2.5 font-mono text-[11px] tracking-wide text-cream/80 transition-colors hover:text-mint"
              >
                {item.label}
              </a>
            ))}
          </nav>

          <div className="flex items-center gap-2">
            <span className="hidden items-center gap-1.5 rounded-full border border-night-line bg-night-2 px-3 py-1.5 font-mono text-[10px] uppercase tracking-wider text-dust sm:flex">
              <span className="h-1.5 w-1.5 rounded-full bg-mint" />
              Sin cuenta · sin registro
            </span>
            <Link
              href="/login"
              className="hidden min-h-10 items-center rounded-full border border-night-line bg-night-2 px-4 text-[13px] font-semibold text-cream transition-colors hover:bg-night-4 sm:inline-flex"
            >
              Entrar
            </Link>
            <Link
              href="/pista"
              className="btn min-h-10 rounded-full bg-mint px-4 text-[13px] text-[#0B2A10] hover:bg-[#8BE98C]"
            >
              Acceso a pista
              <ArrowIcon />
            </Link>
          </div>
        </div>
      </header>

      <main>
        {/* Hero */}
        <section
          id="inicio"
          aria-label="Presentación de VoleyCat"
          className="relative overflow-hidden border-b border-night-line bg-night"
        >
          <div className="relative mx-auto flex min-h-[660px] w-full max-w-[1280px] flex-col justify-between px-5 pb-6 pt-5">
            {/* Imagen del hero */}
            <div className="absolute inset-0 z-0">
              <div className="absolute inset-0">
                <Image
                  src={IMG.hero}
                  alt="VoleyCat con la camiseta clara de la nueva equipación del Club Voleibol Ontinyent y el dorsal 17"
                  fill
                  priority
                  sizes="100vw"
                  className="object-cover object-[center_42%]"
                />
              </div>
              <div className="absolute inset-0 bg-gradient-to-t from-night via-night/25 to-night/45" />
              <div className="absolute inset-0 bg-gradient-to-r from-night/70 via-transparent to-night/25" />
            </div>

            {/* HUD superior */}
            <div className="relative z-10 flex flex-col-reverse items-start justify-between gap-4 sm:flex-row sm:items-start">
              <span className="inline-flex items-center gap-2 rounded-full border border-night-line bg-night-2/90 px-3 py-1.5 font-mono text-[10px] uppercase tracking-[0.14em] text-cream/85 backdrop-blur">
                <BallIcon />
                VAO Ontinyent
              </span>
              <LiveHud />
            </div>

            {/* Cierre del hero */}
            <div className="relative z-10 flex flex-col gap-2 pt-24">
              <div className="flex flex-wrap items-center justify-between gap-3 font-mono text-[10px] uppercase tracking-[0.14em]">
                <p className="text-cream/75">Est. 2026 · Gestión táctica de banquillo en tablet</p>
                <a href="#modulos" className="text-mint hover:underline">
                  Desliza para ver la app ↓
                </a>
              </div>
              <h1 className="select-none font-display text-[clamp(56px,13vw,136px)] font-extrabold uppercase leading-[0.82] tracking-[-0.03em] text-mint">
                VoleyCat
              </h1>
            </div>
          </div>
        </section>

        {/* Manifiesto */}
        <section
          aria-label="Filosofía de juego"
          className="border-b border-night-line bg-night-3 px-5 py-12"
        >
          <div className="mx-auto grid w-full max-w-[1280px] grid-cols-12 items-center gap-8">
            <div className="col-span-12 flex flex-col gap-4 lg:col-span-5">
              <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-mint">
                Series 01 · Por qué VoleyCat
              </span>
              <h2 className="font-display text-[clamp(28px,4vw,44px)] font-bold uppercase leading-[1.02] tracking-tight text-cream">
                Cada set cuenta. Cada saque se mide.
              </h2>
              <p className="max-w-prose text-[15px] leading-relaxed text-dust">
                Diseñada para entrenadoras y delegadas a pie de pista. Controla rotaciones,
                cambios reglamentarios por pareja, tiempos reales de cada jugadora y estadísticas
                de saque con un solo toque en la pista.
              </p>
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <Chip tone="rose">Red 2,10 m</Chip>
                <Chip tone="mint">Next.js 16 + PostgreSQL</Chip>
                <Chip>Tablet horizontal</Chip>
              </div>
            </div>

            <div className="col-span-12 overflow-hidden rounded-lg border border-night-line bg-night-2 lg:col-span-7">
              <Image
                src={IMG.remate}
                alt="VoleyCat rematando la asistencia por encima de la red con la equipación del Club Voleibol Ontinyent"
                width={1376}
                height={768}
                sizes="(min-width: 1024px) 58vw, 100vw"
                className="h-auto w-full"
              />
              <div className="flex items-center justify-between gap-2 border-t border-night-line px-4 py-2.5 font-mono text-[10px] uppercase tracking-wider text-dust">
                <span>Sexteto inicial · rotación horaria</span>
                <span className="text-mint">Z1 → Z6</span>
              </div>
            </div>
          </div>
        </section>

        {/* Módulos */}
        <section id="modulos" aria-label="Módulos de la aplicación" className="bg-night px-5 py-12">
          <div className="mx-auto flex w-full max-w-[1280px] flex-col gap-6">
            <header className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-mint">
                  Playbook · lo que ofrece la app
                </span>
                <h2 className="mt-1 font-display text-[clamp(22px,3vw,30px)] font-bold leading-tight text-cream">
                  Cuatro pantallas conectadas para todo el partido
                </h2>
              </div>
              <Link
                href="/pista"
                className="inline-flex min-h-10 items-center gap-2 rounded-full border border-night-line bg-night-2 px-4 text-[13px] font-semibold text-cream transition-colors hover:bg-night-4"
              >
                Probar pista rápida
                <ExternalIcon />
              </Link>
            </header>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <ModuleCard
                id="pista"
                number="01 · PISTA EN VIVO"
                accent="mint"
                icon={<BallIcon />}
                title="Pista táctil con arrastrar, rotar y balón fuera"
                body="Sitúa a las seis jugadoras con drag & drop, pulsa dentro o en las bandas exteriores para anotar puntos y clasificar saques buenos, malos o directos, rota con un botón y aplica cambios cerrados por pareja en cada set."
                footer="Cronómetro por set y jugadora"
                action={{ href: "/pista", label: "Abrir pista rápida", tone: "mint" }}
              />
              <ModuleCard
                id="partidos"
                number="02 · ALTA DE PARTIDO"
                accent="rose"
                icon={<NoteIcon />}
                title="Convocatoria, rival, horario y localía"
                body="Crea cada encuentro eligiendo el equipo rival, la hora de inicio (la final se registra automáticamente al cerrar el partido), si juegas como local o visitante y las jugadoras convocadas."
                footer="Hasta 14 jugadoras en acta"
                action={{ href: "/partidos/nuevo", label: "Ir a alta de partido", tone: "rose" }}
              />
              <ModuleCard
                id="equipos"
                number="03 · EQUIPOS Y RIVALES"
                accent="rose"
                icon={<GroupsIcon />}
                title="Plantilla propia y catálogo rápido de rivales"
                body="Administración abierta para dar de alta a tus jugadoras con nombre y número de dorsal, junto con el registro ágil de equipos contrarios únicamente por su nombre."
                footer="Gestión directa sin barreras"
                action={{ href: "/equipo", label: "Gestionar equipos", tone: "ghost" }}
              />
              <ModuleCard
                id="estadisticas"
                number="04 · ESTADÍSTICAS"
                accent="mint"
                icon={<ChartIcon />}
                title="Sexteto inicial, minutos jugados y saques"
                body="Consulta el sexteto inicial más repetido, qué jugadoras suman más titularidades y minutos por set o partido total, y el balance completo de saques buenos, malos y directos."
                footer="Datos guardados en PostgreSQL"
                action={{ href: "/estadisticas", label: "Ver estadísticas", tone: "ghost" }}
              />
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-night-line bg-night-3 px-5 py-8">
        <div className="mx-auto flex w-full max-w-[1280px] flex-wrap items-center justify-between gap-5">
          <div className="flex items-center gap-3">
            <span className="relative h-10 w-10 shrink-0">
              <Image
                src={IMG.crest}
                alt="Escudo del Club Voleibol Ontinyent"
                fill
                sizes="40px"
                className="object-contain"
              />
            </span>
            <div>
              <p className="font-display text-[15px] font-semibold text-cream">
                VoleyCat · VAO Ontinyent
              </p>
              <p className="text-[12px] text-dust">
                Control de partido, rotaciones y estadísticas en Next.js 16 y PostgreSQL.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/login"
              className="inline-flex min-h-11 items-center rounded-full border border-night-line bg-night-2 px-5 text-[13px] font-semibold text-cream transition-colors hover:bg-night-4"
            >
              Entrar en mi cuenta
            </Link>
            <Link
              href="/pista"
              className="inline-flex min-h-11 items-center gap-2 rounded-full bg-mint px-5 text-[13px] font-semibold text-[#0B2A10] transition-colors hover:bg-[#8BE98C]"
            >
              Pista rápida
              <BallIcon />
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  Piezas                                                                    */
/* -------------------------------------------------------------------------- */

function ModuleCard({
  id,
  number,
  accent,
  icon,
  title,
  body,
  footer,
  action,
}: {
  id: string;
  number: string;
  accent: "mint" | "rose";
  icon: React.ReactNode;
  title: string;
  body: string;
  footer: string;
  action: { href: string; label: string; tone: "mint" | "rose" | "ghost" };
}) {
  return (
    <article
      id={id}
      className="flex h-full scroll-mt-24 flex-col justify-between gap-4 rounded-lg border border-night-line bg-night-2 p-5"
    >
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between gap-2">
          <span
            className={`font-mono text-[12px] font-semibold tracking-wide ${
              accent === "mint" ? "text-mint" : "text-rose"
            }`}
          >
            {number}
          </span>
          <span className={accent === "mint" ? "text-mint" : "text-rose"}>{icon}</span>
        </div>
        <h3 className="font-display text-[19px] font-semibold leading-tight text-cream">{title}</h3>
        <p className="text-[13px] leading-relaxed text-dust">{body}</p>
      </div>

      <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-night-line pt-4">
        <span className="font-mono text-[10px] uppercase tracking-wider text-dust">{footer}</span>
        <Link
          href={action.href}
          className={
            action.tone === "mint"
              ? "inline-flex min-h-10 items-center gap-2 rounded-full bg-mint px-4 text-[13px] font-semibold text-[#0B2A10] transition-colors hover:bg-[#8BE98C]"
              : action.tone === "rose"
                ? "inline-flex min-h-10 items-center gap-2 rounded-full bg-rose px-4 text-[13px] font-semibold text-night transition-colors hover:bg-[#FFC6F1]"
                : "inline-flex min-h-10 items-center gap-2 rounded-full border border-night-line bg-night-3 px-4 text-[13px] font-semibold text-cream transition-colors hover:bg-night-4"
          }
        >
          {action.label}
          <ArrowIcon />
        </Link>
      </footer>
    </article>
  );
}

function Chip({ children, tone }: { children: React.ReactNode; tone?: "mint" | "rose" }) {
  return (
    <span
      className={
        tone === "mint"
          ? "rounded-full bg-[#005315] px-3 py-1 text-[11px] font-semibold text-[#C8FFC1]"
          : tone === "rose"
            ? "rounded-full bg-plum px-3 py-1 text-[11px] font-semibold text-plum-soft"
            : "rounded-full border border-night-line bg-night-4 px-3 py-1 text-[11px] font-semibold text-cream"
      }
    >
      {children}
    </span>
  );
}

function ArrowIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M4 12h15M13 6l6 6-6 6" />
    </svg>
  );
}
function BallIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 3c3 3.5 3 14.5 0 18M3.5 9.5c4 1 13 1 17 0M4.3 16c4-1 11-3 15.4-6" />
    </svg>
  );
}
function NoteIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden>
      <rect x="4" y="3.5" width="16" height="17" rx="2.5" />
      <path d="M8 8h8M8 12h8M8 16h5" />
    </svg>
  );
}
function GroupsIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden>
      <circle cx="9" cy="8" r="3.2" />
      <path d="M3.5 20a5.5 5.5 0 0 1 11 0" />
      <path d="M16 5.5a3 3 0 0 1 0 5.6M17.5 20a5.6 5.6 0 0 0-2-4.2" />
    </svg>
  );
}
function ChartIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden>
      <path d="M4 20V10M10 20V4M16 20v-7M22 20H2" />
    </svg>
  );
}
function ExternalIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M14 4h6v6M20 4l-8 8M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" />
    </svg>
  );
}
