# Plan de proyecto — Gestión de partidos de voleibol (alevín femenino)

> App de tablet para anotar partidos en directo: pista, rotaciones, cambios,
> marcador, tiempos y estadísticas. Next.js 16 + PostgreSQL, con el partido
> funcionando **sin conexión**.

---

## 1. Objetivo y alcance

### Lo que resuelve
Durante un partido, el cuerpo técnico necesita **un solo gesto por acción**:
tocar dónde cae el balón y que el marcador, la rotación, el saque y las
estadísticas queden registrados. Nada de hojas de cálculo ni dos personas
anotando.

### Alcance de la v1

| Módulo | Incluido |
| --- | --- |
| Equipo propio | Alta de jugadoras con nombre, dorsal y posición |
| Rivales | Alta de equipos rivales **solo con nombre** (sin plantilla) |
| Partidos | Alta con rival, fecha/hora, local/visitante y convocatoria |
| Partido en directo | Pista interactiva, marcador, sets, rotaciones, cambios, tiempos |
| Estadísticas | Por partido y por jugadora: tiempos, puntos, saques, sextetos |
| Sincronización | Offline-first; subida a Postgres al cerrar el partido |

Fuera de alcance v1 (previsto en el roadmap): login multiusuario, líbero con
reglas completas, estadísticas de ataque/bloqueo/recepción, app nativa.

---

## 2. Decisiones tomadas

| Decisión | Elección | Motivo |
| --- | --- | --- |
| Framework | **Next.js 16.5** (App Router, Turbopack, Cache Components) | Requisito del cliente |
| Base de datos | **PostgreSQL 17** en Docker (dev) / **Supabase** (prod) | Requisito + despliegue sencillo |
| ORM | **Drizzle ORM** + `drizzle-kit` | Tipado, migraciones SQL legibles |
| Offline | **Almacén local** (IndexedDB/localStorage) + sync idempotente | WiFi de pabellón poco fiable |
| Reglamento | **FIVB / federado**, perfil configurable | Decisión del cliente |
| Estado del partido | **Event sourcing** (flujo de eventos) | Deshacer y recalcular sin corromper datos |
| UI | Tailwind 4 con el sistema de diseño de las maquetas (claro, ciruela) | Portado de `sketchup/` |

### Por qué event sourcing
Un marcador guardado como número no permite contestar "¿quién anotó?", "¿era
saque?" o "deshaz ese punto". Guardando eventos (`rally`, `substitution`,
`rotation`, `void`…) el estado **siempre se puede reconstruir**. Deshacer es
añadir un evento `void`: el marcador, los tiempos y las estadísticas se
recalculan solos. Esto es lo que hace fiable el registro en directo.

---

## 3. Reglamento aplicado

### Perfil por defecto: FIVB / federado
Configurable por partido mediante *snapshot* (lo jugado no cambia nunca):

- Partido al mejor de 5 sets; los 4 primeros a **25 puntos** y el quinto a **15**.
- Siempre **2 puntos de ventaja** (24-24 continúa).
- **6 sustituciones por equipo y set**.
- Sustitución reglamentaria (FIVB 15.6):
  - una titular puede salir **una vez** y volver **una vez**, y solo a su
    posición anterior;
  - la suplente que entra solo puede ser reemplazada **por la misma titular**;
  - terminar el set **libera** los cambios.
- **Rotación** en sentido horario al recuperar el saque (2→1→6→5→4→3→2).
- **Cambio de campo** al terminar cada set; en el set decisivo, al llegar al
  punto 8.
- Líbero habilitado en este perfil.

### Perfiles alternativos incluidos
- **Alevín federado**: 3 sets obligatorios a 25, cambio de campo en el punto 13
  del tercero.
- **Alevín JEEB (escuela)**: 3 sets obligatorios a 25, 4–12 jugadoras en acta.

> El perfil alevín se guarda junto al partido. Si mañana cambia el reglamento
> de la categoría, los partidos antiguos conservan el suyo.

### Reglas de saque (estadística)
Se derivan del punto de caída del balón, sin trabajo extra. Solo se registran
nuestros saques:

| Dónde cae el balón | Punto | Saque |
| --- | --- | --- |
| Pista rival (dentro) | Nuestro | **Bueno** (directo si se activa) |
| Fuera, lado rival | Rival | **Malo** |
| Red | Rival | **Malo** |
| Nuestra pista (dentro) | Rival | **Bueno** (el rival lo devolvió) |
| Fuera, nuestro lado | Nuestro | **Bueno** |

En resumen: el saque solo es malo cuando el propio golpe no entra (fuera por el
lado rival o red). El interruptor **"saque directo"** solo se aplica cuando el
balón cae dentro de la pista contraria.

---

## 4. Arquitectura

```
┌──────────────────────── Tablet (offline) ────────────────────────┐
│  Next.js 16 App Router                                           │
│                                                                  │
│  features/match  ──►  Motor de dominio (puro TS)                 │
│    Court, Score,       replay(events) → MatchState               │
│    Bench, Controls     validateSubstitution, computeStats        │
│         │                      │                                 │
│         ▼                      ▼                                 │
│  Almacén local  ◄──── eventos ────  localStorage (snapshot)      │
└───────────────────────────────┬──────────────────────────────────┘
                                │ POST /api/sync (idempotente)
                                ▼
┌──────────────────────────── Servidor ────────────────────────────┐
│  Route Handler /api/sync                                         │
│    Drizzle ORM → PostgreSQL (Docker / Supabase)                  │
│    Recalcula sets y estadísticas con el mismo motor              │
└──────────────────────────────────────────────────────────────────┘
```

### Capas
1. **Dominio** (`src/lib/domain/`): reglas, motor, estadísticas, geometría de
   pista y saques. Sin React ni red. Testeado con Vitest.
2. **Almacén local** (`src/lib/local/`): equipos, jugadoras, rivales y partidos
   en el dispositivo. Persistencia inmediata, sync diferido.
3. **UI** (`src/components/`): pantallas y componentes táctiles.
4. **Servidor** (`src/lib/db`, `src/app/api/sync`): esquema, migraciones y
   consolidación.

### Por qué el dominio es isomórfico
El mismo `replay()` y `computeStats()` corren en el tablet y en el servidor. El
servidor no "confía" en las estadísticas enviadas: las **recalcula** desde los
eventos. Una sola fuente de verdad, dos ejecuciones.

---

## 5. Modelo de datos (PostgreSQL)

```
teams ──1:N── players
  │
  └──1:N── matches ──N:M── players (match_players: convocatoria + snapshot)
              │
              ├──1:N── match_events   (append-only: LA fuente de verdad)
              ├──1:N── sets           (consolidado por set)
              └──1:N── player_match_stats (calculado)
opponents ──1:N── matches
users ──1:N── clubs / teams / opponents / matches
sync_log (idempotencia de catálogos por dispositivo)
```

Decisiones clave:
- **`users`** autentica con JWT (cookie HttpOnly) y **todo cuelga de `user_id`**:
  equipos, jugadoras (vía equipo), rivales y partidos. Lleva `role`
  (`member` \| `superadmin`) y `status` (`pending` \| `active` \| `rejected`):
  todo registro nace pendiente y solo entra tras la aprobación del
  superadministrador.
- **`clubs`** guarda el club de la cuenta (nombre, logo, localidad y sede), uno
  por usuario.
- **`match_events`** guarda `seq` único por partido y `reverses_event_id` para
  correcciones. Nunca se borra un evento.
- **`rules_profile`** (JSONB) congela el reglamento del partido.
- **`lineup_us`** en `sets` conserva el sexteto inicial por posición.
- Borrado lógico (`deleted_at`) en catálogos para poder sincronizar.
- Índices para informes: `matches(team_id, scheduled_at)`,
  `player_match_stats(player_id)`.

---

## 6. Flujo del partido (máquina de estados)

```
setup ──(sexteto 6 + inicio)──► live ──(25 con +2)──► set-break ──► live …
                                  │                        │
                                  └──(fin de partido)──► finished
```

Estados y transiciones:

| Estado | Qué ve el técnico | Acciones |
| --- | --- | --- |
| `setup` | Pista + panel de sexteto | Colocar 6, elegir saque, iniciar |
| `live` | Pista + banquillo + controles | Punto, cambio, rotar, tiempo, corregir |
| `set-break` | Pista + panel del siguiente set | Preparar sexteto, empezar set |
| `finished` | Resumen y estadísticas | Reabrir, nuevo partido |

Reglas automáticas:
- Punto ganado **sin saque** → rotación automática del equipo.
- 25 puntos con 2 de ventaja → **aviso de “Set finalizado”**; el set no se cierra
  solo. La corrección del marcador se prepara en el aviso y se aplica al pulsar
  “Seguir jugando” o “Cerrar set”, quedando registrada como corrección final de set
  (también si el total queda por debajo de 25).
- Set cerrado → cambio de campo y liberación de cambios.
- Fin del partido → consolida set en juego y lanza la sincronización.

---

## 7. UX para tablet

### Layout (horizontal)
```
┌──────────────────────────────────────────────────────────────┐
│ Cabecera: escudo, club, navegación en píldoras, estado sync  │
├──────────────────────────────────────────────────────────────┤
│ Marcador: local ±, set/reloj/sets/acciones, rival ±          │
├───────────────────────────────────┬──────────────────────────┤
│ Pista (toolbar + 12 columnas)     │ Banquillo y cambios      │
│  · Rotar · saque · directo        │  · Suplentes + tiempo    │
│  · bandas fuera · red             │  · Parejas cerradas      │
│  · 6 fichas arrastrables          │  · Últimas acciones      │
└───────────────────────────────────┴──────────────────────────┘
```

### Sistema de diseño (portado de las maquetas)
- **Marca:** ciruela `#5A0852` (primario), verde `#006E1E` (saque propio),
  ladrillo `#B5230E` (rival).
- **Superficies claras:** lienzo `#FFF7F9`, tarjetas blancas, línea `#D5C1CD`.
- **Pista:** madera `#E8C38E` (campo propio), naranja `#D98245` (rival),
  net `#362E33`.
- **Tipografía:** Lexend (titulares), Instrument Sans (texto), Red Hat Mono
  (marcadores y tiempos).
- **Radios** 6/12/16 px, objetivos táctiles ≥ 44 px, sombras muy sutiles.
- La pista se muestra con **nuestro campo a la izquierda**; al cambiar de campo
  se voltea, incluidas las etiquetas zaga/delanteras.

### Decisiones de interacción
- **Un toque en la pista = un punto.** Se marca dónde cae el balón y el sistema
  deduce ganador, punto y calidad del saque en el acto. Sin diálogos.
- **Las bandas exteriores son "fuera".** Cada mitad de banda (propia/rival)
  registra el balón fuera con su consecuencia (+1 nosotras o saque malo).
- **Franja central = red.**
- **Arrastrar jugadora = recolocar** en el sexteto (solo en preparación).
- **Tocar jugadora en pista + tocar suplente = cambio**, en cualquier orden,
  validado al instante con el motivo si no procede.
- **"Saque directo"** es un modo que se activa antes del saque y se desactiva
  solo tras el punto.
- **Deshacer siempre visible**: en directo se falla; corregir cuesta un toque.
- Botones `−1 / +1` por equipo para arreglar un punto mal marcado.

### Accesibilidad
- Navegación por teclado en botones (los chips de pista usan `onClick` real).
- `aria-label` con dorsal y posición.
- Respeto a `prefers-reduced-motion`.

---

## 8. Pantallas

| Ruta | Contenido |
| --- | --- |
| `/` | **Home de acceso**: presentación, partido en curso y accesos a la administración |
| `/login` | **Acceso**: login JWT y alta de cuenta (usuario, email, contraseña) |
| `/pista` | **Pista rápida pública**: partido de prueba sin cuenta y exportación a Excel |
| `/terminos` | **Términos y condiciones** de uso del servicio |
| `/privacidad` | **Política de privacidad** y tratamiento de datos |
| `/admin` | **Superadministrador**: altas pendientes (aprobar/rechazar) y cuentas |
| `/club` | **Club**: logo, datos del club, equipos por categoría y jugadoras de cada equipo |
| `/partidos` | Partidos en curso y registrados, con resultado y acceso a pista |
| `/partidos/nuevo` | Alta: rival, fecha/hora, local/visitante, reglamento, convocatoria |
| `/partidos/[id]` | **Partido en directo** y resumen al finalizar |
| `/equipo` | Plantilla (alta/baja y totales) + equipos rivales |
| `/estadisticas` | KPIs de temporada, rendimiento por jugadora y reglas |

---

## 9. Sincronización offline

1. Cada acción se guarda al instante en el dispositivo.
2. Al cerrar el partido (o al pulsar el indicador), se envía el almacén a
   `POST /api/sync`.
3. El servidor hace *upsert* por `id`; los eventos son append-only con
   `ON CONFLICT DO NOTHING`. Reintentar es seguro.
4. Si no hay red o no hay base de datos, el partido queda marcado como pendiente
   y se reintenta al volver la conexión (`online` + siguiente arranque).
5. El servidor **recalcula** sets y estadísticas desde los eventos.

---

## 10. Roadmap por fases

### Fase 0 — Base (hecho)
- [x] Proyecto Next 16, Tailwind 4, TypeScript estricto.
- [x] Docker Postgres + Drizzle + migraciones.
- [x] Sistema de diseño y layout tablet.

### Fase 1 — Dominio (hecho)
- [x] Tipos, reglamento configurable, motor de replay.
- [x] Rotación, sets, cambio de campo.
- [x] Validación de sustituciones 15.6.
- [x] Estadísticas (tiempos, puntos, saques, sextetos).
- [x] 15 tests unitarios.

### Fase 2 — Partido en directo (hecho)
- [x] Pista con drag & drop, bandas de fuera y red.
- [x] Anotación con un toque + modo saque directo.
- [x] Banquillo con tiempos, parejas cerradas y últimas acciones.
- [x] Controles, correcciones, historial y deshacer.
- [x] Cierre de set/partido y resumen.
- [x] Interfaz portada de las maquetas VAO (colores, tipografía, layout).

### Fase 3 — Administración (hecho)
- [x] Equipo y plantilla.
- [x] Rivales (solo nombre).
- [x] Alta de partido y convocatoria.

### Fase 3.5 — Cuentas (hecho)
- [x] Alta de usuario (usuario, email, contraseña) con hash scrypt.
- [x] Login con JWT en cookie HttpOnly y guard de rutas.
- [x] Todo el panel y los datos aislados por `user_id`.
- [x] Login con balón interactivo (imagen real del Molten).
- [x] Registro pendiente de aprobación y aviso de «la administración está
      gestionando el alta».
- [x] Superadministrador único (`db:seed:admin`) con panel `/admin` para
      aprobar o rechazar altas; el resto de cuentas no lo ve ni puede usarlo.

### Fase 3.6 — Club (hecho)
- [x] Datos del club y logo (recorte a 256 px, data URL).
- [x] Equipos por categoría (select) con equipo activo.
- [x] Jugadoras por equipo: alta, edición en línea y baja.
- [x] El resto del panel usa el equipo activo y el logo en la cabecera.

### Fase 3.7 — Pista rápida pública (hecho)
- [x] Acceso desde la home (`/pista`) sin cuenta ni registro, con la pista
      abierta directamente (sin pantalla intermedia).
- [x] Rival escrito en el marcador y plantilla guardada en el dispositivo con
      modal «completar equipo» desde el hueco de jugadoras.
- [x] Seguimiento idéntico al panel (pista, cambios, sets, estadísticas) sin
      guardar en cuenta ni Postgres.
- [x] Exportación del partido a Excel (`Resumen`, `Plantilla`, `Sets`, `Eventos`).
- [x] Importación del Excel en `/partidos` para añadirlo al historial del equipo
      activo, creando rival y jugadoras que falten.

### Fase 4 — Persistencia (hecho)
- [x] Esquema Postgres y migración.
- [x] Endpoint `/api/sync` idempotente.
- [x] Estado de sincronización en la UI.

### Fase 5 — Siguiente iteración (propuesto)
- [ ] Login ligero y multiusuario (Supabase Auth).
- [ ] Estadísticas agregadas de temporada (por jugadora y por rival).
- [ ] Líbero completo (entradas/salidas sin consumir cambio).
- [ ] Exportar acta PDF y CSV.
- [ ] PWA instalable con service worker y cola de sync en background.
- [ ] Modo "dos tablets" (anotador + estadístico) con realtime.

---

## 11. Criterios de aceptación

- Un punto se anota con **≤ 2 toques** desde la pista.
- El marcador nunca se descuadra tras deshacer o corregir.
- Un cambio ilegal se bloquea **con el motivo** en pantalla.
- Los tiempos por jugadora cuadran con la suma de intervalos por set.
- Cerrar y reabrir la app conserva el partido tal cual.
- Sin red, se puede jugar y cerrar el partido; al volver, se sincroniza.

---

## 12. Riesgos y decisiones abiertas

| Riesgo | Mitigación |
| --- | --- |
| Toques accidentales en pista | Hoja de confirmación + deshacer |
| Cambio normativo de categoría | Perfiles versionados y snapshot por partido |
| Tablet sin batería | Guardado inmediato; partido retomable |
| Ambigüedad del saque indirecto | Se registra por punto de caída, según lo acordado |

Pendiente de validar con el club:
- Si en su liga el tercer set va a 15 o a 25 (hoy configurable).
- Si quieren marcar recepción/ataque además del saque.
