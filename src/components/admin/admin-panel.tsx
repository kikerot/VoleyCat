"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useAuth } from "@/components/auth/auth-provider";
import { restoreMatch } from "@/lib/local/store";
import { cn } from "@/lib/utils";

interface DeletedMatch {
  id: string;
  scheduledAt: string;
  status: string;
  deletedAt: string;
  ourSets: number;
  theirSets: number;
  teamName: string | null;
  opponentName: string | null;
  username: string | null;
  email: string | null;
}

interface AdminUser {
  id: string;
  username: string;
  email: string;
  role: "member" | "superadmin";
  status: "pending" | "active" | "rejected";
  createdAt: string;
  reviewedAt: string | null;
}

const dateFormat = new Intl.DateTimeFormat("es-ES", {
  day: "2-digit",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

function formatDate(iso: string): string {
  return dateFormat.format(new Date(iso));
}

export function AdminPanel() {
  const { user } = useAuth();
  const [users, setUsers] = useState<AdminUser[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [deleted, setDeleted] = useState<DeletedMatch[] | null>(null);
  const [deletedError, setDeletedError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const response = await fetch("/api/admin/users", { cache: "no-store" });
      const body = (await response.json()) as { users?: AdminUser[]; error?: string };
      if (!response.ok || !body.users) {
        setError(body.error ?? "No se pudo cargar la lista de altas.");
        setUsers([]);
        return;
      }
      setUsers(body.users);
      setError(null);
    } catch {
      setError("Sin conexión con el servidor de cuentas.");
      setUsers([]);
    }
  }, []);

  const loadDeleted = useCallback(async () => {
    try {
      const response = await fetch("/api/admin/matches", { cache: "no-store" });
      const body = (await response.json()) as { matches?: DeletedMatch[]; error?: string };
      if (!response.ok || !body.matches) {
        setDeletedError(body.error ?? "No se pudo cargar los partidos eliminados.");
        setDeleted([]);
        return;
      }
      setDeleted(body.matches);
      setDeletedError(null);
    } catch {
      setDeletedError("Sin conexión con el servidor.");
      setDeleted([]);
    }
  }, []);

  useEffect(() => {
    // Carga en respuesta async, no de forma síncrona en el efecto.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
    void loadDeleted();
  }, [load, loadDeleted]);

  async function restore(id: string) {
    setBusyId(id);
    setNote(null);
    try {
      const response = await fetch(`/api/admin/matches/${id}`, {
        method: "PATCH",
      });
      const body = (await response.json()) as { ok?: boolean; error?: string };
      if (!response.ok || !body.ok) {
        setDeletedError(body.error ?? "No se pudo recuperar el partido.");
        setBusyId(null);
        return;
      }
      // Si el partido está en este dispositivo, se recupera también en local
      // para que se muestre y se vuelva a sincronizar.
      restoreMatch(id);
      setNote("Partido recuperado. Volverá a mostrarse y a contar en estadísticas.");
      setDeletedError(null);
      await loadDeleted();
    } catch {
      setDeletedError("Sin conexión con el servidor.");
    } finally {
      setBusyId(null);
    }
  }

  const pending = useMemo(() => users?.filter((u) => u.status === "pending") ?? [], [users]);
  const resolved = useMemo(() => users?.filter((u) => u.status !== "pending") ?? [], [users]);

  async function review(id: string, action: "approve" | "reject") {
    setBusyId(id);
    setNote(null);
    try {
      const response = await fetch(`/api/admin/users/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const body = (await response.json()) as { user?: AdminUser; error?: string };
      if (!response.ok || !body.user) {
        setError(body.error ?? "No se pudo actualizar el alta.");
        setBusyId(null);
        return;
      }
      setNote(
        action === "approve"
          ? `Alta aprobada: ${body.user.username} ya puede entrar.`
          : `Alta rechazada: ${body.user.username}.`,
      );
      setError(null);
      await load();
    } catch {
      setError("Sin conexión con el servidor de cuentas.");
    } finally {
      setBusyId(null);
    }
  }

  if (user && user.role !== "superadmin") {
    return (
      <section className="card mx-auto max-w-lg p-6 text-center">
        <h1 className="font-display text-[20px] font-bold text-ink">Panel restringido</h1>
        <p className="mt-1.5 text-[12px] text-muted">
          Solo el superadministrador puede gestionar las altas de la plataforma.
        </p>
      </section>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="eyebrow">Superadministrador</p>
          <h1 className="mt-1 font-display text-[26px] font-bold leading-tight text-ink">
            Altas de la plataforma
          </h1>
          <p className="mt-1 max-w-2xl text-[12px] text-muted">
            Las cuentas nuevas quedan en revisión y no pueden entrar hasta que las apruebes aquí.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className={cn("badge", pending.length > 0 ? "badge-brick" : "badge-green")}>
            {pending.length > 0
              ? `${pending.length} solicitud${pending.length === 1 ? "" : "es"} pendiente${
                  pending.length === 1 ? "" : "s"
                }`
              : "Todo al día"}
          </span>
          <button
            type="button"
            onClick={() => {
              void load();
              void loadDeleted();
            }}
            className="btn btn-outline min-h-9"
          >
            Actualizar
          </button>
        </div>
      </header>

      {note && (
        <p className="rounded-md border border-green/40 bg-green-soft px-3 py-2 text-[12px] text-green-ink">
          {note}
        </p>
      )}
      {error && (
        <p className="rounded-md border border-brick bg-brick-soft px-3 py-2 text-[12px] text-brick-ink">
          {error}
        </p>
      )}

      {users === null ? (
        <p className="card p-6 text-center text-[12px] text-muted">Cargando cuentas…</p>
      ) : (
        <>
          <section className="card p-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-[16px] font-semibold text-ink">
                Solicitudes pendientes
              </h2>
              <span className="badge badge-neutral">{pending.length}</span>
            </div>

            {pending.length === 0 ? (
              <p className="mt-3 rounded-md border border-dashed border-line px-3 py-6 text-center text-[12px] text-muted">
                No hay altas esperando revisión.
              </p>
            ) : (
              <ul className="mt-3 flex flex-col gap-2">
                {pending.map((u) => {
                  const busy = busyId === u.id;
                  return (
                    <li
                      key={u.id}
                      className="flex flex-wrap items-center gap-3 rounded-md border border-line bg-surface-2 p-3"
                    >
                      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-plum font-mono text-[12px] font-bold uppercase text-white">
                        {u.username.slice(0, 2)}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="flex flex-wrap items-center gap-1.5">
                          <span className="truncate text-[13px] font-semibold text-ink">
                            {u.username}
                          </span>
                          <span className="badge badge-brick px-1.5 py-0 text-[9px]">
                            Pendiente
                          </span>
                        </p>
                        <p className="truncate font-mono text-[11px] text-muted">{u.email}</p>
                        <p className="text-[10px] text-fog">Solicitada el {formatDate(u.createdAt)}</p>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        <button
                          type="button"
                          onClick={() => void review(u.id, "reject")}
                          disabled={busy}
                          className="btn btn-outline min-h-9 border-brick px-3 text-[12px] text-brick-ink hover:bg-brick-soft"
                        >
                          Rechazar
                        </button>
                        <button
                          type="button"
                          onClick={() => void review(u.id, "approve")}
                          disabled={busy}
                          className="btn btn-primary min-h-9 px-3 text-[12px]"
                        >
                          {busy ? "Guardando…" : "Aprobar alta"}
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <section className="card p-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-[16px] font-semibold text-ink">Cuentas</h2>
              <span className="badge badge-neutral">{resolved.length}</span>
            </div>
            <ul className="mt-3 flex flex-col">
              {resolved.length === 0 && (
                <li className="rounded-md border border-dashed border-line px-3 py-6 text-center text-[12px] text-muted">
                  Todavía no hay cuentas resueltas.
                </li>
              )}
              {resolved.map((u) => {
                const isAdmin = u.role === "superadmin";
                const busy = busyId === u.id;
                return (
                  <li
                    key={u.id}
                    className="flex flex-wrap items-center gap-3 border-b border-line/60 py-2.5 last:border-0"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="flex flex-wrap items-center gap-1.5">
                        <span className="truncate text-[13px] font-semibold text-ink">
                          {u.username}
                        </span>
                        <span
                          className={cn(
                            "badge px-1.5 py-0 text-[9px]",
                            u.status === "active" ? "badge-green" : "badge-neutral",
                          )}
                        >
                          {u.status === "active" ? "Activa" : "Rechazada"}
                        </span>
                        {isAdmin && (
                          <span className="badge badge-plum px-1.5 py-0 text-[9px]">
                            Superadmin
                          </span>
                        )}
                      </p>
                      <p className="truncate font-mono text-[11px] text-muted">{u.email}</p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="text-[10px] text-fog">
                        {u.status === "active" ? "Aprobada" : "Rechazada"}
                        {u.reviewedAt ? ` · ${formatDate(u.reviewedAt)}` : ""}
                      </p>
                      {u.status === "rejected" && (
                        <button
                          type="button"
                          onClick={() => void review(u.id, "approve")}
                          disabled={busy}
                          className="mt-1 text-[11px] font-semibold text-plum hover:underline"
                        >
                          Aprobar de nuevo
                        </button>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>

          <section className="card p-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-[16px] font-semibold text-ink">
                  Partidos eliminados
                </h2>
                <p className="text-[11px] text-muted">
                  Eliminados con soft delete: no cuentan en estadísticas y pueden recuperarse.
                </p>
              </div>
              <span className="badge badge-neutral">{deleted?.length ?? 0}</span>
            </div>
            {deletedError && (
              <p className="mt-3 rounded-md border border-brick bg-brick-soft px-3 py-2 text-[12px] text-brick-ink">
                {deletedError}
              </p>
            )}
            {deleted === null ? (
              <p className="mt-3 text-center text-[12px] text-muted">Cargando partidos…</p>
            ) : deleted.length === 0 ? (
              <p className="mt-3 rounded-md border border-dashed border-line px-3 py-6 text-center text-[12px] text-muted">
                No hay partidos eliminados.
              </p>
            ) : (
              <ul className="mt-3 flex flex-col">
                {deleted.map((m) => {
                  const busy = busyId === m.id;
                  return (
                    <li
                      key={m.id}
                      className="flex flex-wrap items-center gap-3 border-b border-line/60 py-2.5 last:border-0"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[13px] font-semibold text-ink">
                          {m.opponentName ?? "Rival"} · {m.ourSets}-{m.theirSets}
                        </p>
                        <p className="truncate text-[11px] text-muted">
                          {m.teamName ?? "Equipo"} · {formatDate(m.scheduledAt)}
                        </p>
                        <p className="truncate font-mono text-[10px] text-fog">
                          {m.username ?? "—"}
                          {m.email ? ` · ${m.email}` : ""} · Eliminado el{" "}
                          {formatDate(m.deletedAt)}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => void restore(m.id)}
                        disabled={busy}
                        className="btn btn-primary min-h-9 shrink-0 px-3 text-[12px]"
                      >
                        {busy ? "Recuperando…" : "Recuperar"}
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </>
      )}
    </div>
  );
}
