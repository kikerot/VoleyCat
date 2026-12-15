# Voley — Gestión de partidos en directo

App de tablet para anotar partidos de voleibol (perfil alevín femenino / FIVB):
pista interactiva, rotaciones, cambios, marcador, tiempos y estadísticas.

- **Next.js 16.5** · App Router · Turbopack · Cache Components
- **PostgreSQL 17** con **Drizzle ORM**
- **Supabase como fuente de verdad** para las cuentas: equipos, jugadoras,
  rivales (con logo), club, partidos y cada acción de la pista se guardan en
  Postgres al momento. Solo la Pista rápida pública vive en el dispositivo
- Reglamento **configurable por partido** (FIVB, alevín federado, alevín JEEB)
- Interfaz **portada de las maquetas** de `sketchup/` (sistema VAO Ontinyent)

El diseño completo, el modelo de datos y el roadmap están en [`PLAN.md`](./PLAN.md).

## Instalar VoleyCat

Abre el despliegue por HTTPS. En Chrome o Edge, usa la opción **Instalar VoleyCat**
del navegador. En Safari para iPhone o iPad, usa **Compartir → Añadir a pantalla de inicio**.

La aplicación instalada abre la **Pista rápida**. Tras la primera visita con
conexión, el navegador prepara la pista para volver a abrirla sin red. El partido
de prueba se guarda en el dispositivo. El inicio de sesión y la sincronización
requieren conexión.

Para comprobar la instalación en local, ejecuta `npm run build` y luego
`npm start`. El service worker se registra en la versión de producción y
`localhost` puede usarse para la prueba sin configurar HTTPS.
El catálogo de estadísticas por partido, jugadora y equipo está en
[`ESTADISTICAS.md`](./ESTADISTICAS.md).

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
| `npm run db:seed:admin` | Crea/restablece el superadministrador |
| `npm run db:seed:test` | Crea/restablece la cuenta de prueba |

---

## Cuentas y sesión

Todo el panel cuelga de una cuenta:

- **Registro** (`/login` → «Crear usuario»): usuario, correo y contraseña.
  El alta queda **pendiente**: no inicia sesión y avisa de que «la administración
  está gestionando el alta».
- **Login**: correo o usuario + contraseña. Las cuentas pendientes o rechazadas
  no pueden entrar (mensaje explicativo, sin sesión).
- **Superadministrador**: única cuenta con acceso a `/admin`, donde aprueba o
  rechaza las altas y revisa el resto de cuentas.
- La contraseña se guarda con **scrypt** (sal aleatoria) y la sesión viaja en un
  **JWT HS256** dentro de una cookie **HttpOnly** (7 días si marcas «recordar»).
- Rutas del API: `/api/auth/register`, `/api/auth/login`, `/api/auth/logout`,
  `/api/auth/me` (GET y PATCH), `/api/admin/users` y `/api/admin/users/[id]`.
- **Mi cuenta**: al pulsar el nombre en la cabecera se abre la gestión del
  usuario, donde se puede cambiar el nombre y la contraseña. El cambio de
  contraseña exige la contraseña actual.
- **Legal**: `/terminos` y `/privacidad` recogen las condiciones de uso y la
  política de privacidad (datos de cuenta, club, jugadoras, partidos, cookie de
  sesión, almacenamiento local y proveedores).
- El guard `RequireAuth` redirige a `/login?next=…`, bloquea cuentas sin aprobar
  y, al entrar, vuelve a la pantalla solicitada.
- Los datos de cada cuenta se leen de Postgres al iniciar sesión
  (`GET /api/sync`) y cada cambio se sube enseguida (`POST /api/sync`). El
  equipo inicial solo se crea si la cuenta no tiene ningún equipo guardado.
- En el dispositivo solo queda la **cola de cambios pendientes**
  (`voley.outbox.v1.<userId>`) mientras no hay conexión; se reintenta sola y se
  vacía al subirse. Los datos que versiones anteriores guardaban solo en el
  navegador (`voley.db.v1.<userId>`) se suben a Postgres la primera vez que se
  entra con esta versión.
- Los datos sincronizados llevan `user_id` y el servidor los asigna desde la
  sesión, nunca desde el cliente; no se puede sobrescribir un equipo, rival o
  partido de otra cuenta.
- `/api/sync` exige sesión válida para subir; sin cookie responde `401`.

Necesita `AUTH_SECRET` (mínimo 32 caracteres) en `.env`:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
```

### Superadministrador

```bash
npm run db:seed:admin
```

| Usuario | Correo | Contraseña |
| --- | --- | --- |
| `admin` | `admin@vaoontinyent.es` | `voleycat2026` |

El comando crea la cuenta con `role = superadmin` y `status = active`, o la
restablece si ya existe. Personalízala con `ADMIN_USERNAME`, `ADMIN_EMAIL` y
`ADMIN_PASSWORD`:

```bash
ADMIN_USERNAME=yo ADMIN_EMAIL=yo@correo.es ADMIN_PASSWORD=… npm run db:seed:admin
```

En producción, define esas variables (o crea la cuenta desde el propio comando)
y cambia la contraseña por defecto. El panel queda en `/admin` y solo aparece en
la navegación para el superadministrador.

### Cuenta de prueba

```bash
npm run db:seed:test
```

| Usuario | Correo | Contraseña |
| --- | --- | --- |
| `demo` | `demo@vaoontinyent.es` | `voleycat2026` |

El comando crea la cuenta activa o **restablece su contraseña** si ya existe. Se
puede personalizar con `TEST_USER`, `TEST_EMAIL` y `TEST_PASSWORD`. Al entrar por
primera vez, esa cuenta recibe su propio equipo local.

## Pista rápida pública (sin cuenta)

`/pista` abre directamente la pista, sin registro ni pantalla intermedia,
enlazado desde la home como **Acceso a pista**:

- **Rival**: se escribe en el propio marcador, en el hueco del equipo visitante.
- **Plantilla**: desde el hueco de jugadoras («Disponibles») hay un botón
  **Completar equipo y abrir la pista** que abre el modal para completar el equipo
  (nombre, dorsal y posición). Al aceptar, las jugadoras aparecen disponibles para
  colocarlas en el sexteto. La plantilla y el nombre del rival se guardan en el
  dispositivo.
- **Faltas**: línea de saque (solo cuando sacamos), red propia/rival y faltas
  técnicas con selector de equipo y tipo (rotación incorrecta, doble toque, etc.).
  Generan el punto al equipo contrario y quedan registradas en el historial y las
  estadísticas.
- **Seguimiento completo**: la misma pista, rotaciones, cambios, marcador,
  estadísticas y aviso de set finalizado que en el panel.
- **No guarda nada** en la cuenta ni en PostgreSQL: el partido solo vive en el
  navegador y puede retomarse tras refrescar. Mientras hay un partido en curso,
  el navegador pide confirmación antes de recargar o cerrar la pestaña; lo mismo
  se aplica a la pista de una cuenta.
- Al finalizar, **Exportar a Excel** descarga un `.xlsx` con las hojas Resumen,
  Plantilla, Sets y Eventos.

### Importar el Excel en el historial

Dentro de una cuenta, en `/partidos` → **Importar Excel**, se sube ese mismo
archivo:

- Se añade al historial del **equipo activo** con marcador, sets y estadísticas.
- El rival se reutiliza por nombre o se da de alta.
- Las jugadoras se reutilizan por nombre; las que no existan se añaden a la
  plantilla (si el dorsal está ocupado se asigna el siguiente libre y se avisa).
- El partido queda marcado como `Importado desde Pista rápida` y se sincroniza
  con PostgreSQL como cualquier otro.

El formato es propio (`voleycat-pista-v1`): solo se aceptan libros exportados
por VoleyCat.

## Centro de estadísticas

`/estadisticas` organiza los partidos finalizados en cuatro pestañas:

- **Por partido**: resultado, parciales, duración, puntos, cambios de liderato,
  efectividad de saque, causas de punto, errores/correcciones y sextetos usados.
- **Por jugadora**: participación, saques (buenos, errores, directos, racha),
  puntos atribuidos e impacto; selector de jugadora.
- **Por equipo / temporada**: balance, sets, puntos, medias, local/visitante,
  rankings de plantilla y comparativa con el rival más jugado.
- **Por set**: marcador, duración, rotaciones, cambios, tabla de saques/puntos por
  jugadora, parciales y últimos puntos.

Las métricas que necesitan saber quién toca el balón (ataque, recepción, bloqueo,
defensa y colocación) aparecen señaladas: requieren activar el registro por toque.
El catálogo completo está en [`ESTADISTICAS.md`](./ESTADISTICAS.md).

## Club y equipos

En `/club` cada cuenta administra su club:

- **Logo** (PNG/JPG, se recorta a 256 px y se guarda como data URL) y datos del
  club: nombre, localidad y sede.
- **Equipos por categoría**: se dan de alta con nombre + desplegable de
  categoría (Benjamín, Alevín, Infantil, Cadete, Juvenil, Sénior).
- **Jugadoras por equipo**: alta, edición en línea y baja dentro de la ficha de
  cada equipo.
- **Equipo activo**: el que usan Partido en vivo, Alta de partido, Equipos y
  Estadísticas. Se cambia con «Activar».
- El logo aparece en la cabecera y el nombre del club en el subtítulo.

## Estructura

```
src/
├─ app/                     Rutas: home, pista rápida, login, club, partidos, admin, /api
├─ components/
│  ├─ auth/                 Provider de sesión, login con balón y guard de rutas
│  ├─ guest/                Pista rápida pública y modal de plantilla
│  ├─ club/                 Editor de jugadoras por equipo
│  ├─ home/                 Home: HUD del partido en curso
│  ├─ match/                Pista, marcador, banquillo, historial y resumen
│  ├─ app-shell.tsx         Cabecera con logo del club, navegación, usuario y sync
│  └─ sync-badge.tsx        Estado de sincronización
├─ hooks/                   Motor local del partido y reloj
└─ lib/
   ├─ auth/                 Contraseñas (scrypt), JWT y sesión
   ├─ domain/               Reglamento, motor de eventos, estadísticas, pista
   ├─ export/               Excel de pista rápida (exportar e importar)
   ├─ local/                Almacén del dispositivo (club, equipos, jugadoras) y sync
   └─ db/                   Esquema Drizzle, cliente y consolidación server-side
sketchup/                   Maquetas de referencia del diseño (HTML)
```

### Imágenes de la home

Las fotos y el escudo están en `public/img/` y se sirven con `next/image`:

- `public/img/hero-camiseta-clara.jpg` — VoleyCat con la camiseta clara (imagen de respaldo).
- `public/img/accion-remate.jpg` — VoleyCat rematando (segunda sección).
- `public/img/crest.png` — escudo VAO Ontinyent (cabecera y pie).
- `public/img/ball.webp` — balón real (precarga del hero y pantalla de login).

El hero usa un vídeo de presentación en `public/video/hero.mp4` (H.264, 1280 px,
sin audio, ~910 KB) con póster `hero-poster.jpg`. Mientras carga gira el balón;
los textos, el marcador simulado y el botón de instalar aparecen al terminar el
vídeo, cada uno desde una dirección distinta. El vídeo se reproduce una sola vez.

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
