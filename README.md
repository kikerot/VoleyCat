# Voley — Gestión de partidos en directo

App de tablet para anotar partidos de voleibol (perfil alevín femenino / FIVB):
pista interactiva, rotaciones, cambios, marcador, tiempos y estadísticas.

- **Next.js 16.5** · App Router · Turbopack · Cache Components
- **PostgreSQL 17** con **Drizzle ORM**
- **Offline-first**: el partido vive en el dispositivo y se sincroniza después
- Reglamento **configurable por partido** (FIVB, alevín federado, alevín JEEB)
- Interfaz **portada de las maquetas** de `sketchup/` (sistema VAO Ontinyent)

El diseño completo, el modelo de datos y el roadmap están en [`PLAN.md`](./PLAN.md).

---

## Arranque rápido

```bash
# 1. Dependencias
npm install

# 2. Base de datos local (Docker)
cp .env.example .env
npm run db:up          # Postgres en localhost:54322

# 3. Esquema
npm run db:generate    # genera SQL en ./drizzle
npm run db:migrate     # aplica migraciones

# 4. App
npm run dev            # http://localhost:3000
```

> La app funciona **sin base de datos**: si `DATABASE_URL` no existe, el juego
> y las estadísticas siguen operativas en local y el indicador de sync mostrará
> "Postgres no configurado".

### Producción (Vercel + Supabase)

1. Crea un proyecto en Supabase y copia la cadena **Session pooler**.
2. En Vercel, define `DATABASE_URL` con `?sslmode=require`.
3. Aplica el esquema con `npm run db:migrate` apuntando a esa URL.

---

## Scripts

| Script | Qué hace |
| --- | --- |
| `npm run dev` | Desarrollo |
| `npm run build` | Build de producción |
| `npm run typecheck` | TypeScript estricto |
| `npm test` | Tests del motor (Vitest) |
| `npm run db:up` / `db:down` | Postgres local |
| `npm run db:generate` | Genera migración |
| `npm run db:migrate` | Aplica migraciones |
| `npm run db:studio` | Drizzle Studio |

---

## Cuentas y sesión

Todo el panel cuelga de una cuenta:

- **Registro** (`/login` → «Crear usuario»): usuario, correo y contraseña.
- **Login**: correo o usuario + contraseña.
- La contraseña se guarda con **scrypt** (sal aleatoria) y la sesión viaja en un
  **JWT HS256** dentro de una cookie **HttpOnly** (7 días si marcas «recordar»).
- Rutas del API: `/api/auth/register`, `/api/auth/login`, `/api/auth/logout`,
  `/api/auth/me`.
- El guard `RequireAuth` redirige a `/login?next=…` y, al entrar, vuelve a la
  pantalla solicitada.
- Cada cuenta tiene **su propio almacén local** (`voley.db.v1.<userId>`) y su
  equipo inicial. Los datos sincronizados llevan `user_id` y el servidor los
  asigna desde la sesión, nunca desde el cliente.
- `/api/sync` exige sesión válida; sin cookie responde `401`.

Necesita `AUTH_SECRET` (mínimo 32 caracteres) en `.env`:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
```

## Estructura

```
src/
├─ app/                     Rutas: home, login, partidos, alta, equipos, estadísticas, /api
├─ components/
│  ├─ auth/                 Provider de sesión, login con balón y guard de rutas
│  ├─ home/                 Home: HUD del partido en curso
│  ├─ match/                Pista, marcador, banquillo, historial y resumen
│  ├─ app-shell.tsx         Cabecera con escudo, navegación, usuario y sync
│  └─ sync-badge.tsx        Estado de sincronización
├─ hooks/                   Motor local del partido y reloj
└─ lib/
   ├─ auth/                 Contraseñas (scrypt), JWT y sesión
   ├─ domain/               Reglamento, motor de eventos, estadísticas, pista
   ├─ local/                Almacén del dispositivo (por usuario) y sync
   └─ db/                   Esquema Drizzle, cliente y consolidación server-side
sketchup/                   Maquetas de referencia del diseño (HTML)
```

### Imágenes de la home

Las fotos y el escudo están en `public/img/` y se sirven con `next/image`:

- `public/img/hero-camiseta-clara.jpg` — VoleyCat con la camiseta clara (hero).
- `public/img/accion-remate.jpg` — VoleyCat rematando (segunda sección).
- `public/img/crest.png` — escudo VAO Ontinyent (cabecera y pie).
- `public/img/ball.webp` — balón real de la pantalla de login.

Para cambiar una foto basta sustituir el archivo manteniendo el nombre, o
actualizar las rutas en las constantes `IMG` de `src/app/page.tsx`.

## Cómo funciona el registro

Cada acción es un **evento** (`rally`, `substitution`, `rotation`, `void`…). El
estado (marcador, rotaciones, tiempos, estadísticas) se **recalcula** desde el
flujo de eventos. Por eso deshacer y corregir nunca descuadran el partido.

```ts
// Deshacer = anular el último evento y recalcular
append({ type: "void", targetId: lastEvent.id })
```

Un punto se anota con **un solo toque** en la pista: el sistema deduce el
ganador, la calidad del saque y, si procede, el punto directo.

El servidor ejecuta el mismo motor sobre los eventos recibidos y vuelca sets y
estadísticas en Postgres: no confía en cifras enviadas por el cliente.
