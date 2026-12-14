import { asc, desc, eq, or, sql } from "drizzle-orm";
import { getDb } from "@/lib/db/client";
import { users, type UserRole, type UserStatus } from "@/lib/db/schema";
import { hashPassword, verifyPassword } from "./password";

export interface PublicUser {
  id: string;
  username: string;
  email: string;
  role: UserRole;
  status: UserStatus;
}

/** Usuario del panel de administración: añade fechas de alta y revisión. */
export interface AdminUser extends PublicUser {
  createdAt: string;
  reviewedAt: string | null;
}

export class AuthError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

function db() {
  const database = getDb();
  if (!database) {
    throw new AuthError("Base de datos no configurada (DATABASE_URL).", 503);
  }
  return database;
}

const publicColumns = {
  id: users.id,
  username: users.username,
  email: users.email,
  role: users.role,
  status: users.status,
};

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function validateUsername(value: string): string {
  const username = value.trim();
  if (username.length < 3 || username.length > 24) {
    throw new AuthError("El usuario debe tener entre 3 y 24 caracteres.");
  }
  if (!/^[a-zA-Z0-9._-]+$/.test(username)) {
    throw new AuthError("El usuario solo admite letras, números, punto, guion y guion bajo.");
  }
  return username;
}

export function validatePassword(value: string): string {
  if (value.length < 8) {
    throw new AuthError("La contraseña debe tener al menos 8 caracteres.");
  }
  return value;
}

export function validateRegistration(input: {
  username?: string;
  email?: string;
  password?: string;
}) {
  const username = validateUsername(input.username ?? "");
  const email = normalizeEmail(input.email ?? "");
  const password = validatePassword(input.password ?? "");

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
    throw new AuthError("El correo no tiene un formato válido.");
  }
  return { username, email, password };
}

export async function createUser(input: {
  username: string;
  email: string;
  password: string;
}): Promise<PublicUser> {
  const database = db();
  const { username, email, password } = validateRegistration(input);

  const existing = await database
    .select({ id: users.id, email: users.email, username: users.username })
    .from(users)
    .where(or(sql`lower(${users.email}) = ${email}`, eq(users.username, username)))
    .limit(1);

  if (existing.length > 0) {
    throw new AuthError(
      existing[0].email === email
        ? "Ya existe una cuenta con ese correo."
        : "Ese nombre de usuario ya está en uso.",
      409,
    );
  }

  const [created] = await database
    .insert(users)
    .values({
      username,
      email,
      passwordHash: hashPassword(password),
      role: "member",
      status: "pending",
    })
    .returning(publicColumns);

  return created;
}

export async function authenticate(
  identifier: string,
  password: string,
): Promise<PublicUser> {
  const database = db();
  const value = identifier.trim();
  if (!value || !password) {
    throw new AuthError("Escribe tu correo o usuario y la contraseña.");
  }

  const [found] = await database
    .select({ ...publicColumns, passwordHash: users.passwordHash })
    .from(users)
    .where(or(sql`lower(${users.email}) = ${normalizeEmail(value)}`, eq(users.username, value)))
    .limit(1);

  if (!found || !verifyPassword(password, found.passwordHash)) {
    throw new AuthError("Credenciales incorrectas.", 401);
  }

  if (found.status === "pending") {
    throw new AuthError(
      "La administración está gestionando el alta. Te avisaremos cuando tu cuenta esté aprobada.",
      403,
    );
  }
  if (found.status === "rejected") {
    throw new AuthError("Tu solicitud de alta no ha sido aceptada.", 403);
  }

  return {
    id: found.id,
    username: found.username,
    email: found.email,
    role: found.role,
    status: found.status,
  };
}

export async function findPublicUser(id: string): Promise<PublicUser | null> {
  const database = db();
  const [found] = await database
    .select(publicColumns)
    .from(users)
    .where(eq(users.id, id))
    .limit(1);
  return found ?? null;
}

/**
 * Cambia el nombre de usuario y/o la contraseña de la propia cuenta.
 * Para cambiar la contraseña se exige la actual.
 */
export async function updateUserProfile(
  id: string,
  input: { username?: string; currentPassword?: string; newPassword?: string },
): Promise<PublicUser> {
  const database = db();
  const [found] = await database
    .select({ ...publicColumns, passwordHash: users.passwordHash })
    .from(users)
    .where(eq(users.id, id))
    .limit(1);

  if (!found) {
    throw new AuthError("La cuenta ya no existe.", 404);
  }

  const username =
    input.username !== undefined ? validateUsername(input.username) : found.username;
  const newPassword = input.newPassword ?? "";
  let passwordHash = found.passwordHash;

  if (username !== found.username) {
    const [duplicate] = await database
      .select({ id: users.id })
      .from(users)
      .where(eq(users.username, username))
      .limit(1);
    if (duplicate && duplicate.id !== id) {
      throw new AuthError("Ese nombre de usuario ya está en uso.", 409);
    }
  }

  if (newPassword.length > 0) {
    if (!input.currentPassword || !verifyPassword(input.currentPassword, found.passwordHash)) {
      throw new AuthError("La contraseña actual no es correcta.", 403);
    }
    passwordHash = hashPassword(validatePassword(newPassword));
  }

  const [updated] = await database
    .update(users)
    .set({ username, passwordHash, updatedAt: new Date() })
    .where(eq(users.id, id))
    .returning(publicColumns);

  return updated;
}

/** ¿El usuario existe y sigue siendo superadministrador activo? */
export async function isSuperadmin(userId: string): Promise<boolean> {
  const database = db();
  const [found] = await database
    .select({ role: users.role, status: users.status })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);
  return found?.role === "superadmin" && found.status === "active";
}

/**
 * Lista de cuentas para el panel de administración.
 * Primero las solicitudes pendientes, de la más reciente a la más antigua.
 */
export async function listUsers(): Promise<AdminUser[]> {
  const database = db();
  const rows = await database
    .select({
      ...publicColumns,
      createdAt: users.createdAt,
      reviewedAt: users.reviewedAt,
    })
    .from(users)
    .orderBy(
      sql`case when ${users.status} = 'pending' then 0 else 1 end`,
      desc(users.createdAt),
      asc(users.username),
    );

  return rows.map((row) => ({
    id: row.id,
    username: row.username,
    email: row.email,
    role: row.role,
    status: row.status,
    createdAt: row.createdAt.toISOString(),
    reviewedAt: row.reviewedAt?.toISOString() ?? null,
  }));
}

/** Aprueba o rechaza un alta. El superadministrador no puede resolverse a sí mismo. */
export async function reviewUser(
  targetId: string,
  status: Exclude<UserStatus, "pending">,
  actorId: string,
): Promise<PublicUser> {
  if (targetId === actorId) {
    throw new AuthError("No puedes cambiar el estado de tu propia cuenta.", 409);
  }

  const database = db();
  const [updated] = await database
    .update(users)
    .set({ status, reviewedAt: new Date(), updatedAt: new Date() })
    .where(eq(users.id, targetId))
    .returning(publicColumns);

  if (!updated) {
    throw new AuthError("Esa cuenta ya no existe.", 404);
  }
  return updated;
}
