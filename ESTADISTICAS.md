# Catálogo de estadísticas

Qué se puede medir con el modelo actual (eventos append-only por partido) y qué
haría falta registrar para ampliarlo.

La app organiza lo disponible en `/estadisticas` con cuatro pestañas (por partido,
por jugadora, por equipo/temporada y por set), siguiendo la maqueta
`sketchup/estadisticas_avanzadas_4_vistas.html`. Las métricas marcadas con ➕ no
están todavía en el panel porque requieren registrar el toque.

## Cómo se guardan los datos

- **Solo en cuentas (admin):** cada acción se guarda en el almacén del
  dispositivo y se sincroniza a PostgreSQL por partido (`match_events`), con sets
  consolidados (`sets`) y agregados por jugadora (`player_match_stats`).
- **Pista rápida pública:** no guarda en cuenta ni en PostgreSQL. Solo vive en el
  navegador y se puede exportar a Excel para importarlo después en el historial.
- Cada saque nuestro guarda **quién saca** (`serve.playerId`) y su calidad. Un
  error de saque queda atribuido a la sacadora y suma en su `servesBad`.
- El historial nombra a la sacadora en los errores de saque.
- Las **faltas** (pisar la línea, tocar la red o falta técnica) se guardan como
  acciones con su equipo infractor y tipo. Dan el punto al contrario y el motor
  aplica el cambio de saque/rotación que corresponda. La falta al pisar la línea
  se atribuye además como saque malo de la sacadora.

Leyenda:

- ✅ Ya calculable con los eventos actuales.
- ➕ Requiere registrar un dato nuevo (toque, ataque, recepción, bloqueo…).
- 🧪 Derivada/experimental a partir de lo anterior.

---

## 1. Por partido

### Resultado y contexto

| Estadística | Estado |
| --- | --- |
| Sets ganados / perdidos y resultado final | ✅ |
| Puntos a favor / en contra y diferencia | ✅ |
| Puntos por set y ganador del set | ✅ |
| Duración total, por set y por jugadora | ✅ |
| Rival, fecha, local/visitante y reglamento | ✅ |
| Cambios de campo y tiempos muertos | ✅ |
| Rotaciones realizadas por cada equipo | ✅ |
| Número de cambios por set y parejas usadas | ✅ |

### Saque (equipo)

| Estadística | Estado |
| --- | --- |
| Saques totales, buenos, malos y directos | ✅ |
| Efectividad de saque (buenos / total) | ✅ |
| % de error de saque (malos / total) | ✅ |
| % de saque directo (aces / total) | ✅ |
| Rachas de saques buenos/malos | ✅ |
| Saques por set | ✅ |
| Zona de saque y zona de caída | ➕ |
| Presión de saque (ace + recepción forzada) | ➕ |

### Puntos y errores (equipo)

| Estadística | Estado |
| --- | --- |
| Puntos por causa (directo, ataque, bloqueo, error rival y falta rival) | ✅ |
| Errores propios por tipo (saque, red, línea, técnica) | ✅ |
| Faltas al pisar la línea de saque (equipo) | ✅ (también suma saque malo a la sacadora) |
| Faltas de red propias y del rival | ✅ |
| Faltas técnicas por tipo y equipo (rotación, doble toque, etc.) | ✅ |
| Puntos en momentos clave (20+, set point, punto de set) | ✅ |
| Puntos consecutivos máximos y parciales | ✅ |
| Cambios de liderato en el marcador | ✅ |
| Puntos tras tiempo muerto | ➕ |
| Puntos tras cambio | ✅ con marca temporal de cambios |

### Gestión del partido

| Estadística | Estado |
| --- | --- |
| Sextetos iniciales usados y repeticiones | ✅ |
| Minutos acumulados por jugadora | ✅ |
| Entradas/salidas y cambios por set | ✅ |
| Correcciones de marcador y acciones anuladas | ✅ |
| Cumplimiento del mínimo/máximo de acta | ✅ |

---

## 2. Por jugadora

### Participación

| Estadística | Estado |
| --- | --- |
| Sets jugados y sets como titular | ✅ |
| Tiempo total en pista y por set | ✅ |
| Entradas y salidas (cambios) | ✅ |
| Zonas ocupadas (1–6) y rotaciones | ✅ |
| Participación en sextetos más repetidos | ✅ |
| Partidos jugados / convocada / titular | ✅ (agregando partidos) |

### Saque

| Estadística | Estado |
| --- | --- |
| Saques totales | ✅ |
| Saques buenos | ✅ |
| **Errores de saque** | ✅ |
| Saques directos (aces) | ✅ |
| Efectividad de saque individual | ✅ |
| % de error de saque individual | ✅ |
| Saques por set y rachas | ✅ |
| Zona de saque / zona de caída | ➕ |
| Saques que dejan al rival sin ataque | ➕ |

### Puntos

| Estadística | Estado |
| --- | --- |
| Puntos anotados totales | ✅ |
| Puntos por set | ✅ |
| % de puntos del equipo | ✅ |
| Puntos por causa (ace, ataque, bloqueo) | ✅ parcial |
| Puntos en 20+, set point y punto de set | ✅ |
| Puntos consecutivos anotados | ✅ |

### Ataque, recepción, bloqueo y defensa

| Estadística | Estado |
| --- | --- |
| Ataques intentados / ganadores / errados | ➕ |
| Eficiencia de ataque | ➕ |
| % de acierto y % de error de ataque | ➕ |
| Recepciones y calidad (perfecta/positiva/error) | ➕ |
| Eficiencia de recepción | ➕ |
| Recepción por zona y por saque rival | ➕ |
| Bloqueos solos / asistidos | ➕ |
| Defensas (digs) y errores de defensa | ➕ |
| Colocaciones y asistencias | ➕ |
| Faltas y errores no forzados | ➕ |

### Impacto y contexto

| Estadística | Estado |
| --- | --- |
| Puntos generados menos errores cometidos (+/−) | ✅ parcial |
| Rendimiento por set | ✅ |
| Rendimiento como titular vs suplente | ✅ |
| Rendimiento con cada sexteto | 🧪 |
| Rendimiento por pareja de cambio | 🧪 |
| Rendimiento en sets ganados/perdidos | ✅ |
| Minutos por punto anotado | 🧪 |
| Plus-minus en pista (puntos a favor/contra mientras juega) | 🧪 |

---

## 3. Por equipo (varios partidos / temporada)

### Balance

| Estadística | Estado |
| --- | --- |
| Partidos jugados, ganados, perdidos y % victoria | ✅ |
| Sets ganados/perdidos y % de sets | ✅ |
| Puntos a favor/en contra y diferencia | ✅ |
| Rachas de victorias/derrotas | ✅ |
| Resultado por rival (historial cruzado) | ✅ |
| Local vs visitante | ✅ |
| Por reglamento y por categoría | ✅ |

### Rendimiento agregado

| Estadística | Estado |
| --- | --- |
| Medias por partido: puntos, sets, aces, errores | ✅ |
| Medias por set | ✅ |
| Efectividad de saque de la temporada | ✅ |
| Errores de saque por partido y por jugadora | ✅ |
| Distribución de puntos por causa | ✅ parcial |
| Ataque/recepción/bloqueo agregados | ➕ |
| Evolución de la eficiencia por jornada | ✅ |
| Mejor y peor partido por eficiencia | ✅ |

### Plantilla

| Estadística | Estado |
| --- | --- |
| Ranking de puntos, aces, saques y minutos | ✅ |
| Ranking de efectividad de saque | ✅ |
| Jugadoras más utilizadas / más titularidades | ✅ |
| Participación de toda la plantilla | ✅ |
| Aportación por posición | ✅ con posición de referencia |
| Jugadoras con más errores de saque | ✅ |
| Evolución individual por jornada | ✅ |

### Comparativas y scouting

| Estadística | Estado |
| --- | --- |
| Comparativa con un rival concreto | ✅ con los partidos guardados |
| Medias del rival (puntos/set) | ✅ |
| Tendencias del rival por set | ✅ |
| Zonas de ataque/recepción del rival | ➕ |
| Jugadoras rivales destacadas | ➕ (requiere registrar plantilla rival) |

---

## 4. Por set

| Estadística | Estado |
| --- | --- |
| Marcador y ganador | ✅ |
| Duración | ✅ |
| Sexteto inicial | ✅ |
| Rotaciones y cambios | ✅ |
| Saques buenos/malos/directos | ✅ |
| Puntos por jugadora en el set | ✅ |
| Parciales y rachas | ✅ |
| Puntos en los últimos 5 puntos | ✅ |
| Eficiencia de ataque/recepción | ➕ |

---

## 5. Cuadros de mando recomendados

1. **Partido en directo:** marcador, set, racha actual, saques buenos/malos,
   directos, tiempo y cambios restantes.
2. **Resumen de partido:** resultado, KPIs de saque, tabla por jugadora y
   sextetos.
3. **Jugadora:** ficha con participación, saque, puntos, evolución y totales de
   temporada.
4. **Equipo:** balance, rankings, evolución por jornada y comparativa con rivales.
5. **Informe de rival:** historial cruzado, parciales y tendencias.

---

## Prioridad sugerida

1. **Ahora:** fijar y mostrar bien lo que ya existe (saque por jugadora, errores,
   minutos, sets, cambios, rachas y rankings).
2. **Siguiente:** registrar toque/ataque/recepción/bloqueo para completar las
   estadísticas marcadas con ➕.
3. **Después:** plus-minus por sexteto/pareja y comparativas avanzadas.
