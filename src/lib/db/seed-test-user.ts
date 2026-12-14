import "dotenv/config";
import { eq, or, sql } from "drizzle-orm";
import { getDb } from "./client";
import { users } from "./schema";
import { hashPassword } from "../auth/password";

/**
 * Crea (o restablece) una cuenta de prueba para desarrollo.
 * Uso: npm run db:seed:test
 */
async function main() {
  const username = process.env.TEST_USER ?? "demo";
  const email = (process.env.TEST_EMAIL ?? "demo@vaoontinyent.es").toLowerCase();
  const password = process.env.TEST_PASSWORD ?? "voleycat2026";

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
        role: "member",
        status: "active",
        reviewedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(users.id, existing.id));
    console.log(`Cuenta de prueba actualizada: ${username} / ${email}`);
  } else {
    await db.insert(users).values({
      username,
      email,
      passwordHash: hashPassword(password),
      role: "member",
      status: "active",
      reviewedAt: new Date(),
    });
    console.log(`Cuenta de prueba creada: ${username} / ${email}`);
  }

  console.log(`Contraseña: ${password}`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
