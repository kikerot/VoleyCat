"use client";

import { useEffect, useState } from "react";
import { useAuth, type SessionUser } from "@/components/auth/auth-provider";
import { cn } from "@/lib/utils";

interface UserSettingsProps {
  user: SessionUser;
  onClose: () => void;
}

/** Gestión de la propia cuenta: nombre visible y contraseña. */
export function UserSettings({ user, onClose }: UserSettingsProps) {
  const { setUser } = useAuth();
  const [username, setUsername] = useState(user.username);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setSuccess(null);

    if (newPassword.length > 0 && newPassword !== confirmPassword) {
      setError("Las contraseñas nuevas no coinciden.");
      return;
    }
    if (newPassword.length > 0 && newPassword.length < 8) {
      setError("La nueva contraseña debe tener al menos 8 caracteres.");
      return;
    }

    setBusy(true);
    try {
      const response = await fetch("/api/auth/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username: username.trim(),
          ...(newPassword.length > 0
            ? { currentPassword, newPassword }
            : {}),
        }),
      });
      const body = (await response.json()) as { user?: SessionUser; error?: string };

      if (!response.ok || !body.user) {
        setError(body.error ?? "No se pudieron guardar los cambios.");
        setBusy(false);
        return;
      }

      setUser(body.user);
      setUsername(body.user.username);
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setSuccess(
        newPassword.length > 0
          ? "Nombre y contraseña actualizados."
          : "Datos actualizados.",
      );
    } catch {
      setError("Sin conexión con el servidor de cuentas.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-ink/45 p-4 backdrop-blur-sm"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-label="Mi cuenta"
        className="card w-full max-w-md p-5"
      >
        <header className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="grid h-11 w-11 place-items-center rounded-full bg-plum font-mono text-[13px] font-bold uppercase text-white">
              {user.username.slice(0, 2)}
            </span>
            <div>
              <p className="eyebrow">Mi cuenta</p>
              <h2 className="mt-0.5 font-display text-[20px] font-bold text-ink">
                {user.username}
              </h2>
              <p className="font-mono text-[10px] text-muted">{user.email}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="grid h-8 w-8 place-items-center rounded-full text-muted hover:bg-surface-3 hover:text-ink"
            aria-label="Cerrar"
          >
            ✕
          </button>
        </header>

        <div className="mt-3 flex flex-wrap gap-1.5">
          <span className="badge badge-green">Sesión activa</span>
          <span className={cn("badge", user.role === "superadmin" ? "badge-plum" : "badge-neutral")}>
            {user.role === "superadmin" ? "Superadministrador" : "Entrenadora"}
          </span>
        </div>

        <form onSubmit={submit} className="mt-4 flex flex-col gap-3">
          <label className="flex flex-col gap-1">
            <span className="text-[11px] font-semibold text-ink">Nombre de usuario</span>
            <input
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              minLength={3}
              maxLength={24}
              autoComplete="username"
              className="field h-10 min-h-0 text-[13px]"
            />
            <span className="text-[10px] text-muted">
              3–24 caracteres: letras, números, punto, guion y guion bajo.
            </span>
          </label>

          <label className="flex flex-col gap-1">
            <span className="text-[11px] font-semibold text-ink">Correo electrónico</span>
            <input
              value={user.email}
              readOnly
              disabled
              className="field h-10 min-h-0 bg-surface-3 text-[13px] text-muted"
            />
          </label>

          <div className="mt-1 border-t border-line pt-3">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[11px] font-semibold text-ink">Cambiar contraseña</p>
              <label className="inline-flex cursor-pointer items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={showPassword}
                  onChange={(e) => setShowPassword(e.target.checked)}
                  className="h-3.5 w-3.5 rounded border-line"
                />
                <span className="text-[10px] text-muted">Mostrar</span>
              </label>
            </div>
            <p className="text-[10px] text-muted">
              Déjalo vacío si solo quieres cambiar el nombre.
            </p>
          </div>

          <input
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            type={showPassword ? "text" : "password"}
            autoComplete="current-password"
            placeholder="Contraseña actual"
            className="field h-10 min-h-0 text-[13px]"
            aria-label="Contraseña actual"
          />
          <div className="grid gap-2 sm:grid-cols-2">
            <input
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              placeholder="Nueva contraseña"
              className="field h-10 min-h-0 text-[13px]"
              aria-label="Nueva contraseña"
            />
            <input
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              placeholder="Repetir nueva"
              className="field h-10 min-h-0 text-[13px]"
              aria-label="Repetir nueva contraseña"
            />
          </div>

          {error && (
            <p className="rounded-md border border-brick bg-brick-soft px-3 py-2 text-[12px] text-brick-ink">
              {error}
            </p>
          )}
          {success && (
            <p className="rounded-md border border-green/40 bg-green-soft px-3 py-2 text-[12px] text-green-ink">
              {success}
            </p>
          )}

          <footer className="mt-1 flex gap-2 border-t border-line pt-3">
            <button type="button" onClick={onClose} className="btn btn-outline flex-1">
              Cerrar
            </button>
            <button type="submit" disabled={busy} className="btn btn-primary flex-[1.4]">
              {busy ? "Guardando…" : "Guardar cambios"}
            </button>
          </footer>
        </form>
      </section>
    </div>
  );
}
