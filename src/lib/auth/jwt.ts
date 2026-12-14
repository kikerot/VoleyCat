import { SignJWT, jwtVerify } from "jose";
import type { UserRole } from "@/lib/db/schema";

export interface SessionPayload {
  userId: string;
  username: string;
  email: string;
  role: UserRole;
}

export const SESSION_COOKIE = "voleycat_session";
export const SESSION_DAYS = 7;

function secret(): Uint8Array {
  const value = process.env.AUTH_SECRET;
  if (!value || value.length < 32) {
    throw new Error("AUTH_SECRET no configurada (mínimo 32 caracteres).");
  }
  return new TextEncoder().encode(value);
}

export async function signSession(payload: SessionPayload): Promise<string> {
  return new SignJWT({
    username: payload.username,
    email: payload.email,
    role: payload.role,
  })
    .setProtectedHeader({ alg: "HS256", typ: "JWT" })
    .setSubject(payload.userId)
    .setIssuer("voleycat")
    .setAudience("voleycat-app")
    .setIssuedAt()
    .setExpirationTime(`${SESSION_DAYS}d`)
    .sign(secret());
}

export async function verifySession(token: string): Promise<SessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, secret(), {
      issuer: "voleycat",
      audience: "voleycat-app",
    });
    if (!payload.sub) return null;
    return {
      userId: payload.sub,
      username: String(payload.username ?? ""),
      email: String(payload.email ?? ""),
      role: payload.role === "superadmin" ? "superadmin" : "member",
    };
  } catch {
    return null;
  }
}
