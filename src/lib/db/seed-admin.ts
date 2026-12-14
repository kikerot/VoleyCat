import "dotenv/config";
import { eq, or, sql } from "drizzle-orm";
import { getDb } from "./client";
import { users } from "./schema";
import { hashPassword } from "../auth/password";

/**
 * Crea (o restablece) la cuenta de superadministrador.
 *
 * Uso:
 *   npm run db:seed:admin
 *   ADMIN_USERNAME=yo ADMIN_EMAIL=yo@correo.es ADMIN_PASSWORD=... npm run db:seed:admin
 *
 * Sin variables usa admin / admin@vaoontinyent.es / voleycat2026 (solo desarrollo).
 */
async function main() {
  const username = process.env.ADMIN_USERNAME ?? "admin";
  const email = (process.env.ADMIN_EMAIL ?? "admin@vaoontinyent.es").toLowerCase();
  const password = process.env.ADMIN_PASSWORD ?? "voleycat2026";

  const db = getDb();
  if (!db) {
    console.error("DATABASE_URL no configurada.");
    process.exit(1);
  }

  const [existing] = await db
    .select({ id: users.id })
    .from(users)
    .where(or(eq(users.username, username), sql`lower(${users.email}) = ${email}`))
    .limit(1);

  if (existing) {
    await db
      .update(users)
      .set({
        username,
        email,
        passwordHash: hashPassword(password),
        role: "superadmin",
        status: "active",
        reviewedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(users.id, existing.id));
    console.log(`Superadministrador actualizado: ${username} / ${email}`);
  } else {
    await db.insert(users).values({
      username,
      email,
      passwordHash: hashPassword(password),
      role: "superadmin",
      status: "active",
      reviewedAt: new Date(),
    });
    console.log(`Superadministrador creado: ${username} / ${email}`);
  }

  console.log(`Contraseña: ${password}`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
