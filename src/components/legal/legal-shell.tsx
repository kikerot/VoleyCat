import Image from "next/image";
import Link from "next/link";

interface LegalShellProps {
  title: string;
  updated: string;
  children: React.ReactNode;
}

/** Marco común de las páginas legales públicas. */
export function LegalShell({ title, updated, children }: LegalShellProps) {
  return (
    <div className="min-h-dvh bg-canvas text-ink">
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex w-full max-w-4xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="relative h-9 w-9 shrink-0">
              <Image
                src="/img/voleycat-logo.svg"
                alt="VoleyCat"
                fill
                sizes="36px"
                className="object-contain"
              />
            </span>
            <span className="font-display text-[17px] font-bold uppercase tracking-tight">
              VoleyCat
            </span>
          </Link>
          <nav aria-label="Legal" className="flex flex-wrap items-center gap-3 text-[12px] font-semibold">
            <Link href="/" className="text-muted hover:text-plum">
              Inicio
            </Link>
            <Link href="/pista" className="text-muted hover:text-plum">
              Pista rápida
            </Link>
            <Link href="/terminos" className="text-muted hover:text-plum">
              Términos
            </Link>
            <Link href="/privacidad" className="text-muted hover:text-plum">
              Privacidad
            </Link>
          </nav>
        </div>
      </header>

      <main className="mx-auto w-full max-w-4xl px-4 py-8 sm:px-6">
        <p className="eyebrow">Información legal</p>
        <h1 className="mt-1 font-display text-[30px] font-bold leading-tight text-ink sm:text-[36px]">
          {title}
        </h1>
        <p className="mt-1 text-[12px] text-muted">Última actualización: {updated}</p>

        <article className="card legal mt-5 p-5 sm:p-7">{children}</article>

        <footer className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4 text-[12px] text-muted">
          <span>VoleyCat · Club Voleibol Ontinyent</span>
          <div className="flex flex-wrap gap-4">
            <Link href="/terminos" className="font-semibold text-plum hover:underline">
              Términos y condiciones
            </Link>
            <Link href="/privacidad" className="font-semibold text-plum hover:underline">
              Política de privacidad
            </Link>
            <Link href="/login" className="font-semibold text-plum hover:underline">
              Acceder
            </Link>
          </div>
        </footer>
      </main>
    </div>
  );
}
