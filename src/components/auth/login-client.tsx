"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { useAuth, type SessionUser } from "@/components/auth/auth-provider";
import { BallGame } from "./ball-game";
import { cn } from "@/lib/utils";

type Mode = "login" | "register";

export function LoginClient() {
  const router = useRouter();
  const params = useSearchParams();
  const next = params.get("next") || "/partidos";
  const { user, loading, setUser } = useAuth();

  const [mode, setMode] = useState<Mode>("login");
  const [identifier, setIdentifier] = useState("");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [remember, setRemember] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [touches, setTouches] = useState(0);
  const [best, setBest] = useState(0);
  const [status, setStatus] = useState("Balón en juego");
  const [requestSent, setRequestSent] = useState<string | null>(null);

  // Con sesión activa no tiene sentido quedarse en el login.
  useEffect(() => {
    if (!loading && user?.status === "active") router.replace(next);
  }, [loading, user, next, router]);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setBusy(true);

    const endpoint = mode === "login" ? "/api/auth/login" : "/api/auth/register";
    const payload =
      mode === "login"
        ? { identifier, password, remember }
        : { username, email, password, remember };

    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const body = (await response.json()) as {
        user?: SessionUser;
        error?: string;
        pending?: boolean;
        message?: string;
      };

      if (mode === "register" && response.ok && body.pending) {
        setRequestSent(body.message ?? "La administración está gestionando el alta.");
        setBusy(false);
        return;
      }

      if (!response.ok || !body.user) {
        setError(body.error ?? "No se pudo completar la operación.");
        setBusy(false);
        return;
      }

      setUser(body.user);
      router.replace(next);
    } catch {
      setError("Sin conexión con el servidor de cuentas.");
      setBusy(false);
    }
  }

  function switchMode(target: Mode) {
    setMode(target);
    setError(null);
    setPassword("");
    setRequestSent(null);
  }

  return (
    <div className="relative min-h-dvh overflow-hidden bg-night text-cream">
      <BallGame
        onStats={(t, b) => {
          setTouches(t);
          setBest(b);
        }}
        onStatus={setStatus}
      />

      {/* Cabecera */}
      <header className="pointer-events-none relative z-20 flex items-center justify-between gap-4 px-5 py-4">
        <Link
          href="/"
          className="pointer-events-auto inline-flex items-center gap-2 rounded-full border border-night-line bg-night-2/90 px-3 py-1.5 text-cream transition-colors hover:bg-night-3"
        >
          <ArrowLeft />
          <span aria-hidden className="size-7 shrink-0 bg-mint mask-[url(/img/voleycat-logo.svg)] mask-contain mask-center mask-no-repeat" />
          <span className="font-display text-[15px] font-bold uppercase tracking-tight">
            VoleyCat
          </span>
        </Link>

        <aside
          aria-label="Contador de toques"
          className="flex items-center gap-4 rounded-lg border border-night-line bg-night-4/95 px-4 py-2 shadow-lg"
        >
          <div className="flex flex-col">
            <span className="font-mono text-[9px] uppercase tracking-wider text-dust">
              Toques seguidos
            </span>
            <span className="tnum font-mono text-[26px] font-bold leading-none text-mint">
              {touches}
            </span>
          </div>
          <div className="h-9 w-px bg-night-line" />
          <div className="flex flex-col">
            <span className="font-mono text-[9px] uppercase tracking-wider text-dust">Récord</span>
            <span className="tnum font-mono text-[16px] font-semibold leading-none text-rose">
              {best}
            </span>
          </div>
          <p className="hidden max-w-36 border-l border-night-line pl-4 text-[11px] leading-snug text-dust sm:block">
            Haz toques al balón antes de entrar. Si toca el suelo, el contador vuelve a cero.
          </p>
        </aside>
      </header>

      {/* Tarjeta de acceso */}
      <main className="pointer-events-none relative z-20 flex min-h-[calc(100dvh-88px)] items-center justify-center px-5 pb-16 pt-4">
        <section
          aria-label="Acceso al banquillo"
          data-ball-keepout
          className="pointer-events-auto w-full max-w-md rounded-xl border border-night-line bg-night-2/95 p-6 shadow-2xl backdrop-blur sm:p-8"
        >
          <header className="flex items-center gap-4">
            <span role="img" aria-label="VoleyCat" className="size-14 shrink-0 bg-mint mask-[url(/img/voleycat-logo.svg)] mask-contain mask-center mask-no-repeat" />
            <div>
              <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-mint">
                VAO ONTINYENT
              </span>
              <h1 className="mt-0.5 font-display text-[24px] font-bold leading-tight text-cream">
                {requestSent
                  ? "Alta solicitada"
                  : mode === "login"
                    ? "Acceso al banquillo"
                    : "Crear cuenta"}
              </h1>
            </div>
          </header>

          {requestSent && (
            <div className="mt-6 flex flex-col gap-4">
              <div className="rounded-lg border border-mint/40 bg-mint/10 p-4">
                <p className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.16em] text-mint">
                  <CheckCircle /> Solicitud enviada
                </p>
                <h2 className="mt-1 font-display text-[19px] font-bold text-cream">
                  La administración está gestionando el alta
                </h2>
                <p className="mt-1.5 text-[12px] leading-relaxed text-dust">{requestSent}</p>
                {email && (
                  <p className="mt-2 truncate font-mono text-[11px] text-cream/90">{email}</p>
                )}
              </div>
              <p className="text-[11px] leading-relaxed text-dust">
                Puedes cerrar esta pestaña. Cuando tu cuenta esté aprobada entra con tu correo o
                usuario y la contraseña que acabas de elegir.
              </p>
              <button
                type="button"
                onClick={() => switchMode("login")}
                className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-full border border-night-line bg-night-3 px-5 text-[12px] font-bold uppercase tracking-wide text-cream transition-colors hover:bg-night-4"
              >
                Volver al acceso
              </button>
            </div>
          )}

          <form
            onSubmit={submit}
            className={cn("mt-6 flex flex-col gap-4", requestSent && "hidden")}
          >
            {mode === "register" && (
              <label className="flex flex-col gap-1.5">
                <span className="text-[12px] font-semibold text-cream">Usuario</span>
                <input
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  required
                  minLength={3}
                  maxLength={24}
                  autoComplete="username"
                  placeholder="entrenadora"
                  className="min-h-11 rounded-md border border-night-line bg-night px-3 text-[14px] text-cream outline-none transition-colors placeholder:text-dust/60 focus:border-mint"
                />
              </label>
            )}

            <label className="flex flex-col gap-1.5">
              <span className="text-[12px] font-semibold text-cream">
                {mode === "login" ? "Correo o usuario" : "Correo electrónico"}
              </span>
              <input
                value={mode === "login" ? identifier : email}
                onChange={(e) =>
                  mode === "login" ? setIdentifier(e.target.value) : setEmail(e.target.value)
                }
                required
                type={mode === "login" ? "text" : "email"}
                autoComplete={mode === "login" ? "username" : "email"}
                placeholder={mode === "login" ? "entrenadora@vaoontinyent.es" : "tu@correo.com"}
                className="min-h-11 rounded-md border border-night-line bg-night px-3 text-[14px] text-cream outline-none transition-colors placeholder:text-dust/60 focus:border-mint"
              />
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="text-[12px] font-semibold text-cream">Contraseña</span>
              <span className="relative flex items-center">
                <input
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  minLength={mode === "register" ? 8 : undefined}
                  type={showPassword ? "text" : "password"}
                  autoComplete={mode === "login" ? "current-password" : "new-password"}
                  placeholder={mode === "register" ? "Mínimo 8 caracteres" : "••••••••"}
                  className="min-h-11 w-full rounded-md border border-night-line bg-night px-3 pr-11 text-[14px] text-cream outline-none transition-colors placeholder:text-dust/60 focus:border-mint"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-2 grid h-8 w-8 place-items-center rounded text-dust transition-colors hover:text-cream"
                  aria-label={showPassword ? "Ocultar contraseña" : "Mostrar contraseña"}
                >
                  {showPassword ? <EyeOff /> : <Eye />}
                </button>
              </span>
            </label>

            <div className="flex items-center justify-between gap-3 pt-1">
              <label className="inline-flex cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  checked={remember}
                  onChange={(e) => setRemember(e.target.checked)}
                  className="h-4 w-4 rounded border-night-line bg-night accent-[#74dd76]"
                />
                <span className="text-[12px] text-dust">Recordar esta tablet</span>
              </label>
              <Link href="/" className="text-[11px] font-semibold text-rose hover:underline">
                Volver a la home
              </Link>
            </div>

            {error && (
              <p className="rounded-md border border-brick bg-brick-soft/15 px-3 py-2 text-[12px] text-[#ffb4a6]">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={busy}
              className="mt-1 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-mint px-5 text-[13px] font-bold uppercase tracking-wide text-[#0B2A10] transition-colors hover:bg-[#8BE98C] disabled:opacity-60"
            >
              {busy
                ? "Comprobando…"
                : mode === "login"
                  ? "Entrar a pista"
                  : "Crear cuenta"}
              <BallIcon />
            </button>
          </form>

          <footer
            className={cn(
              "mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-night-line pt-4",
              requestSent && "hidden",
            )}
          >
            <span className="text-[12px] text-dust">
              {mode === "login" ? "¿Aún no tienes cuenta?" : "¿Ya tienes cuenta?"}
            </span>
            <button
              type="button"
              onClick={() => switchMode(mode === "login" ? "register" : "login")}
              className={cn(
                "min-h-9 rounded-full px-4 text-[12px] font-semibold transition-colors",
                mode === "login"
                  ? "bg-rose text-night hover:bg-[#FFC6F1]"
                  : "border border-night-line bg-night-3 text-cream hover:bg-night-4",
              )}
            >
              {mode === "login" ? "Crear usuario" : "Ya tengo cuenta"}
            </button>
          </footer>

          {mode === "register" && !requestSent && (
            <p className="mt-3 text-center text-[10px] leading-snug text-dust">
              Al crear la cuenta aceptas los{" "}
              <Link
                href="/terminos"
                target="_blank"
                rel="noreferrer"
                className="font-semibold text-mint hover:underline"
              >
                términos y condiciones
              </Link>{" "}
              y la{" "}
              <Link
                href="/privacidad"
                target="_blank"
                rel="noreferrer"
                className="font-semibold text-mint hover:underline"
              >
                política de privacidad
              </Link>
              .
            </p>
          )}

          <p className="mt-4 font-mono text-[10px] uppercase tracking-wider text-dust">
            {status}
          </p>
        </section>
      </main>

      <footer className="pointer-events-none relative z-20 flex justify-center pb-4">
        <p className="rounded-full border border-night-line bg-night-2/80 px-4 py-1.5 font-mono text-[10px] uppercase tracking-wider text-dust">
          Si el balón sale por arriba reaparece · si toca el suelo se reinicia el contador
        </p>
      </footer>
    </div>
  );
}

function ArrowLeft() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M19 12H5M11 18l-6-6 6-6" />
    </svg>
  );
}
function Eye() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
      <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7Z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}
function EyeOff() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden>
      <path d="M3 3l18 18M10.6 5.1A10.9 10.9 0 0 1 12 5c6.4 0 10 7 10 7a17 17 0 0 1-3.2 4.1M6.1 6.1A17 17 0 0 0 2 12s3.6 7 10 7c1.9 0 3.5-.6 4.9-1.5" />
    </svg>
  );
}
function BallIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 3c3 3.5 3 14.5 0 18M3.5 9.5c4 1 13 1 17 0M4.3 16c4-1 11-3 15.4-6" />
    </svg>
  );
}
function CheckCircle() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <circle cx="12" cy="12" r="9" />
      <path d="M8.5 12.5l2.4 2.4 4.6-5.3" />
    </svg>
  );
}
