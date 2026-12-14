import { eq, or, sql } from "drizzle-orm";
import { getDb } from "@/lib/db/client";
import { users } from "@/lib/db/schema";
import { hashPassword, verifyPassword } from "./password";

export interface PublicUser {
  id: string;
  username: string;
  email: string;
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
};

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function validateRegistration(input: {
  username?: string;
  email?: string;
  password?: string;
}) {
  const username = (input.username ?? "").trim();
  const email = normalizeEmail(input.email ?? "");
  const password = input.password ?? "";

  if (username.length < 3 || username.length > 24) {
    throw new AuthError("El usuario debe tener entre 3 y 24 caracteres.");
  }
  if (!/^[a-zA-Z0-9._-]+$/.test(username)) {
    throw new AuthError("El usuario solo admite letras, números, punto, guion y guion bajo.");
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
    throw new AuthError("El correo no tiene un formato válido.");
  }
  if (password.length < 8) {
    throw new AuthError("La contraseña debe tener al menos 8 caracteres.");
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
    .values({ username, email, passwordHash: hashPassword(password) })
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

  return { id: found.id, username: found.username, email: found.email };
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
