# SPEC GJ-cupula-02 — CÚPULA: proyectiles que se dividen y bombarderos

> **Status:** Borrador
> **Depends on:** SPEC 06, game-jam/cupula/01
> **Date:** 2026-12-01
> **Objective:** Ampliar CÚPULA con proyectiles enemigos que se dividen en tres a media altura y bombarderos que cruzan la pantalla soltando proyectiles y valen 100 puntos, y subir su `max_score` a 200000 con una migración.

## Por qué existe este spec

SPEC GJ-cupula-01 deja CÚPULA jugable con un solo tipo de amenaza: proyectiles diagonales que caen en línea recta. A partir de la mitad de la partida eso se vuelve predecible. Este spec añade las dos amenazas que completan la mecánica pedida para el juego:

- **Proyectiles que se dividen** (desde la oleada 3): castigan esperar demasiado a interceptar, porque si llegan a su altura de división se convierten en tres.
- **Bombarderos** (desde la oleada 4): blancos horizontales y lentos que valen 100 puntos y sueltan proyectiles desde media pantalla, con menos tiempo de reacción.

Las dos cambian el máximo de puntos, así que el spec incluye la migración de `max_score` y su verificación. No cambia controles, HUD, registro ni integración con la plataforma: todo lo de SPEC GJ-cupula-01 sigue igual.

Por regla de `CLAUDE.md`, la UI nueva (aspecto del bombardero, marca de los proyectiles divisibles y destello de división) se diseña con `/frontend-design`.

## Alcance

**Dentro:**

- Migración `supabase/migrations/20261201130000_cupula_divisiones_bombarderos.sql` con `update public.games set max_score = 200000, long = … where id = 'cupula'`.
- Proyectiles divisibles en `lib/games/cupula/` desde la oleada 3: `floor(w / 2)` por oleada, con cabeza marcada, que al cruzar su altura de división (`y` al azar en `[200, 320]`) generan 2 proyectiles hijos.
- Bombarderos en `lib/games/cupula/` desde la oleada 4: `1 + floor((w − 4) / 3)` por oleada, que cruzan de lado a lado a `y ∈ [110, 200]` y sueltan 2 proyectiles cada uno.
- Puntuación: 100 × `multiplier(w)` por bombardero destruido; los hijos y los proyectiles soltados valen 25 × `multiplier(w)` como cualquier proyectil.
- Explosión de cadena de radio 40 al destruir un bombardero.
- La oleada no termina mientras queden bombarderos por salir o en pantalla.
- Ajustes visuales con `/frontend-design` del bombardero, la cabeza doble y el destello de división.

| Elemento                                              | Cambio                                                                         |
| ----------------------------------------------------- | ------------------------------------------------------------------------------ |
| `supabase/migrations/`                                | Nueva migración: `max_score` 200000 y nuevo `long` de `cupula`                 |
| `lib/games/cupula/entities.ts`                        | Constantes y fórmulas de división y bombarderos; dibujo de bombardero y marcas |
| `lib/games/cupula/engine.ts`                          | División, bombarderos, sus colisiones, soltado de proyectiles y fin de oleada  |
| `lib/games/cupula/types.ts`                           | Sin cambios (el snapshot sigue siendo score, lives, level)                     |
| `components/games/cupula-canvas.tsx`                  | Sin cambios                                                                    |
| `lib/games/registry.ts`, `components/game-player.tsx` | Sin cambios                                                                    |
| `app/globals.css`                                     | Sin cambios (la portada de SPEC GJ-cupula-01 se mantiene)                      |

**Fuera de alcance (para specs futuros):**

- Oleadas con jefe, satélites, enemigos que esquivan o proyectiles teledirigidos.
- Cambiar el número de oleadas (12), la munición (10 por batería), los domos (6) o los controles.
- Reconstrucción de domos o domos extra por puntos.
- Stat "Domos" en el HUD.
- Ratón, táctil y sonido.
- Cambiar la portada `.cover-cupula`.
- Anti-trampas y tests automatizados.

## Modelo de datos

Base de datos: solo una migración de `update`. `max_score` = `200000`.

Cálculo: a la cota de 57.050 de SPEC GJ-cupula-01 se suma, por oleada, `multiplier(w) × (25 × (2 × splitCount(w) + 2 × bombersFor(w)) + 100 × bombersFor(w))` (todos los hijos y proyectiles soltados destruidos, todos los bombarderos derribados):

| Oleada | `splitCount` | `bombersFor` | Extra sin mult. | × mult | Extra  |
| ------ | ------------ | ------------ | --------------- | ------ | ------ |
| 1–2    | 0            | 0            | 0               | 1      | 0      |
| 3      | 1            | 0            | 50              | 2      | 100    |
| 4      | 2            | 1            | 250             | 2      | 500    |
| 5      | 2            | 1            | 250             | 3      | 750    |
| 6      | 3            | 1            | 300             | 3      | 900    |
| 7      | 3            | 2            | 450             | 4      | 1.800  |
| 8      | 4            | 2            | 500             | 4      | 2.000  |
| 9      | 4            | 2            | 500             | 5      | 2.500  |
| 10     | 5            | 3            | 700             | 5      | 3.500  |
| 11     | 5            | 3            | 700             | 6      | 4.200  |
| 12     | 6            | 3            | 750             | 6      | 4.500  |
| Total  | 35           | 18           |                 |        | 20.750 |

Máximo teórico: 57.050 + 20.750 = **77.800**. `200000` ≈ 2,6 × 77.800, la misma holgura que en el spec 01. El techo anterior (150000) ya cubriría 77.800, pero se sube para mantener el margen tras añadir puntuación; el `long` se actualiza porque la ficha debe describir las amenazas nuevas.

```sql
update public.games
set max_score = 200000,
    long = 'Mueve la mira con las flechas y dispara con Z, X y C desde tres baterías de 10 misiles. Las explosiones encadenan detonaciones; algunos proyectiles se dividen en tres y los bombarderos sueltan los suyos. 25 puntos por proyectil y 100 por bombardero, multiplicados por la oleada, más bonus por misil sobrante y domo en pie. Tus seis domos son tus vidas: aguanta 12 oleadas.'
where id = 'cupula';
```

El timestamp de la migración debe ser posterior a `20261201120000_seed_game_cupula.sql` y a cualquier otra migración existente al implementar.

Constantes nuevas en `lib/games/cupula/entities.ts` (las de SPEC GJ-cupula-01 no cambian):

```ts
// Proyectiles que se dividen
const SPLIT_FROM_WAVE = 3;
// splitCount(w) = w >= 3 ? floor(w / 2) : 0      → 1,2,2,3,3,4,4,5,5,6 en las oleadas 3..12 (35 en total)
const SPLIT_Y_MIN = 200,
	SPLIT_Y_MAX = 320; // altura de división, al azar por proyectil
const SPLIT_CHILDREN = 2; // el proyectil original sigue + 2 hijos

// Bombarderos
const BOMBER_FROM_WAVE = 4;
// bombersFor(w) = w >= 4 ? 1 + floor((w − 4) / 3) : 0 → 1 en 4–6, 2 en 7–9, 3 en 10–12 (18 en total)
// bomberSpeed(w) = 70 + 5 × (w − 4) px/s             → 70 … 110
const BOMBER_W = 36,
	BOMBER_H = 14; // caja de colisión centrada en el bombardero
const BOMBER_Y_MIN = 110,
	BOMBER_Y_MAX = 200;
const BOMBER_SPAWN_X = [-40, 840]; // entra por la izquierda o por la derecha y sale por el lado opuesto
const BOMBER_FIRST_MS = 3000,
	BOMBER_GAP_MS = 6000; // bombardero i aparece a 3000 + 6000 × i ms del inicio de la oleada
const BOMBER_DROPS = 2,
	DROP_X_MIN = 140,
	DROP_X_MAX = 660,
	DROP_MIN_GAP = 120;
const BOMBER_BLAST_RADIUS = 40; // explosión de cadena al derribarlo (tiempos de CHAIN_*)
const POINTS_PER_BOMBER = 100; // × multiplier(w)
```

Reglas:

- **Divisibles.** Al empezar la oleada `w ≥ 3` se marcan al azar `splitCount(w)` de sus `projectilesFor(w)` proyectiles como divisibles. Se dibujan con la cabeza doble (anillo de 6 px alrededor del punto) para que el jugador pueda priorizarlos.
- **División.** Cuando la cabeza de un divisible cruza su `splitY` (al azar en `[200, 320]`), aparecen 2 hijos en ese punto hacia objetivos al azar entre los domos en pie y las baterías operativas (distintos del objetivo del padre si hay alternativa), a `enemySpeed(w)`, con un destello de 250 ms. El padre sigue su trayectoria y deja de ser divisible. Los hijos no se dividen. Si el divisible se destruye antes de `splitY`, no hay hijos.
- **Bombarderos.** El bombardero `i` de la oleada aparece a `3000 + 6000 × i` ms, alternando entrada por la izquierda (i par) y la derecha (i impar), a `y` al azar en `[110, 200]` y a `bomberSpeed(w)`. Tiene 2 puntos de soltado en `x ∈ [140, 660]` separados al menos 120 px; al cruzar cada uno suelta un proyectil (no divisible) hacia un objetivo al azar entre domos en pie y baterías operativas, a `enemySpeed(w)`. Al salir por el lado opuesto desaparece sin puntos y sus soltados pendientes se cancelan.
- **Derribo.** Un bombardero se destruye cuando una explosión propia (de misil o de cadena) intersecta su caja de 36×14 (prueba círculo-rectángulo). Suma `100 × multiplier(w)`, crea una explosión de cadena de radio 40 y cancela sus soltados pendientes. Los proyectiles que ya soltó siguen cayendo.
- **Puntos.** Hijos y proyectiles soltados suman `25 × multiplier(w)` al destruirse, igual que los normales, y también encadenan explosiones de radio 32.
- **Fin de oleada.** Además de lo que pide SPEC GJ-cupula-01, la oleada no termina hasta que han aparecido sus `bombersFor(w)` bombarderos y no queda ninguno en pantalla.
- **Orden de actualización por frame:** mira → misiles propios → explosiones → bombarderos (avance y soltados) → proyectiles (avance, división e impacto) → colisiones explosión/proyectil y explosión/bombardero → salvas y aparición de bombarderos → fin de oleada.

Ritmo esperado (balance): la oleada 12 pasa a tener hasta 32 + 12 hijos + 6 soltados = 50 proyectiles y 3 bombarderos contra 30 misiles, así que hacen falta unas 1,7 destrucciones por misil; interceptar los divisibles antes de `splitY` y derribar bombarderos antes de que suelten es lo que lo hace posible.

Convenciones: las de SPEC GJ-cupula-01 (estado dentro de la factory, `dt` limitado a 50 ms, acumuladores de tiempo sin `setTimeout`, dibujo con formas de canvas, sin assets).

## Plan de implementación

Antes de empezar, leer `node_modules/next/dist/docs/01-app/03-api-reference/04-functions/cacheTag.md` y `updateTag.md` (la ficha y el leaderboard leen `games` con caché), como exige `AGENTS.md`, y releer SPEC GJ-cupula-01 y `lib/games/cupula/`. Cada paso termina con `npx tsc --noEmit` y `npm run lint` sin errores.

1. Crear la migración `20261201130000_cupula_divisiones_bombarderos.sql` (con el cálculo de `max_score` en un comentario) y aplicarla con `npx supabase db push --remote` (antes con `--dry-run`). Verificar con SQL: `select max_score, long from public.games where id = 'cupula'` devuelve 200000 y el texto nuevo; `submit_score('cupula', 'TEST ABC', 200000)` inserta y `submit_score('cupula', 'TEST ABC', 200001)` se rechaza. Borrar las filas de prueba. `get_advisors` sin avisos nuevos. Comprobar que `/juegos/cupula` muestra el texto nuevo (si la caché de `games` lo retiene, reiniciar `next dev`).
2. Proyectiles divisibles: constantes y `splitCount` en `entities.ts`, marcado al empezar la oleada, división al cruzar `splitY`, hijos y destello en `engine.ts`; dibujo de la cabeza doble con `/frontend-design`. Verificar jugando la oleada 3 (forzando la oleada inicial temporalmente en local y revirtiéndolo): 1 divisible que, sin interceptar, se convierte en 3 proyectiles a la altura indicada.
3. Bombarderos: constantes, `bombersFor` y `bomberSpeed` en `entities.ts`; aparición, avance, soltados, colisión círculo-rectángulo, derribo con explosión de radio 40 y salida por el lado opuesto en `engine.ts`; condición de fin de oleada ampliada; dibujo del bombardero con `/frontend-design`. Verificar jugando las oleadas 4 y 10 (forzadas en local y revertidas).
4. Ajuste visual y de balance: bombardero, cabezas dobles y destellos legibles bajo las scanlines y la viñeta de `.crt-screen`; jugar la oleada 12 y comprobar que las constantes coinciden con el spec. Verificación completa de los criterios de aceptación y `npm run build`. Eliminar filas de prueba.

## Criterios de aceptación

- [ ] `npm run build`, `npm run lint` y `npx tsc --noEmit` terminan sin errores ni warnings nuevos.
- [ ] `games` tiene `cupula` con `max_score = 200000` y el `long` nuevo; el resto de columnas y los demás juegos no cambian; `get_advisors` sin avisos de seguridad nuevos.
- [ ] `submit_score('cupula', …)` acepta 200000 y rechaza 200001, nombre de 2 o 21 caracteres, minúsculas, símbolos, espacios dobles y score negativo; un `insert` directo en `scores` con la clave publishable falla.
- [ ] `/juegos/cupula` muestra la descripción nueva que menciona divisiones y bombarderos.
- [ ] En las oleadas 1 y 2 no hay divisibles ni bombarderos; la oleada 3 tiene exactamente 1 divisible y ningún bombardero.
- [ ] La oleada `w ≥ 3` tiene exactamente `floor(w / 2)` divisibles (6 en la 12), dibujados con la cabeza doble; cada uno, si no se intercepta, se divide una sola vez entre `y = 200` e `y = 320` en el original más 2 hijos, que no vuelven a dividirse y apuntan a domos en pie o baterías operativas.
- [ ] Destruir un divisible por encima de su altura de división no genera hijos.
- [ ] La oleada `w ≥ 4` tiene exactamente `1 + floor((w − 4) / 3)` bombarderos (1 en la 4, 2 en la 7, 3 en la 10), el primero a los 3 s, entrando alternativamente por la izquierda y por la derecha, a `y` entre 110 y 200 y a `70 + 5 × (w − 4)` px/s.
- [ ] Cada bombardero suelta como máximo 2 proyectiles, en puntos con `x` entre 140 y 660 separados al menos 120 px; si se derriba antes, no suelta los pendientes, y los ya soltados siguen cayendo.
- [ ] Derribar un bombardero suma `100 × multiplier(w)` puntos (200 en la oleada 4, 600 en la 12) y crea una explosión de 40 px que destruye los proyectiles cercanos (25 × multiplicador cada uno).
- [ ] Un bombardero que sale por el lado opuesto desaparece sin sumar puntos.
- [ ] La oleada no muestra "OLEADA NN SUPERADA" mientras quede un bombardero por aparecer o en pantalla, ni mientras quede un hijo o proyectil soltado.
- [ ] Los controles, la mira, la munición, los domos, el bonus de fin de oleada, las 12 oleadas y el HUD (Puntuación, Vidas = domos con 6 corazones, Nivel = oleada) se comportan exactamente como en SPEC GJ-cupula-01.
- [ ] PAUSA congela bombarderos, divisiones y destellos; REANUDAR continúa sin salto; FIN abre el modal "FIN DEL JUEGO" una sola vez con la puntuación actual; JUGAR DE NUEVO empieza en la oleada 1 sin bombarderos en pantalla.
- [ ] Una partida guardada con puntuación válida aparece en el Top 10 de `/juegos/cupula`, en la pestaña de CÚPULA de `/salon` y en "Recientes" del Home sin reiniciar el servidor; `plays` aumenta en 1 y `best` refleja la mejor; pulsar guardar dos veces seguidas inserta una sola fila.
- [ ] En el campo de nombre del modal se pueden escribir espacios y las letras `Z`, `X` y `C`, y las flechas no mueven la mira.
- [ ] Salir y volver, o Strict Mode, no deja bucles ni listeners duplicados: los bombarderos no vuelan al doble de velocidad y cada pulsación gasta un solo misil.
- [ ] Salir de `/juegos/cupula/jugar` y volver con navegación interna (sin recargar) muestra una partida nueva: sin modal, sin "PUNTUACIÓN GUARDADA", campo de nombre vacío, HUD con Puntuación 0, 6 corazones y Nivel 01, sin "EN PAUSA" y con el motor corriendo.
- [ ] La consola no muestra errores ni warnings de hidratación en `/`, `/juegos`, `/juegos/cupula`, `/juegos/cupula/jugar` y `/salon`.
- [ ] A 390 px no hay scroll horizontal, el canvas conserva su proporción 4:3 y el bombardero y las cabezas dobles se distinguen.
- [ ] No hay claves `secret` ni `service_role` en el repositorio ni en los bundles, y no quedan filas de prueba en `scores`.

## Decisiones

- **Sí:** definición autónoma por game-jam a partir del tema «defensa antiaérea táctica, muy distinta del resto del catálogo; partidas cortas»: divisiones y bombarderos son las dos amenazas pedidas en el encargo que el spec 01 deja fuera para que el juego base sea más pequeño.
- **Sí:** separar este spec del 01: el juego base ya es jugable y verificable sin estas amenazas, y así cada spec cabe en un objetivo de una frase.
- **Sí:** divisiones desde la oleada 3 y bombarderos desde la 4: las dos primeras oleadas enseñan el control con una sola amenaza.
- **Sí:** cabeza doble en los divisibles: el juego es táctico y el jugador debe poder priorizarlos; ocultarlos convertiría la división en azar.
- **Sí:** la división ocurre entre `y = 200` e `y = 320`: deja margen para interceptar antes y, después, unos 2–5 s de reacción ante los hijos.
- **Sí:** bombarderos lentos (70–110 px/s) y de 100 puntos: blanco tentador que compite por misiles con los proyectiles que caen; derribarlos pronto evita sus soltados.
- **Sí:** los proyectiles soltados y los hijos valen lo mismo que los normales (25 × multiplicador): una sola regla de puntos por proyectil.
- **No:** que los bombarderos disparen a la mira o a los misiles: añadiría una mecánica de esquiva que no encaja con el control táctico.
- **No:** jefe de oleada en este spec: necesita su propio diseño de vida y patrones; queda para otro spec si se quiere.
- **Sí:** subir `max_score` a 200000 con migración, aunque 150000 ya cubre el nuevo máximo teórico (77.800): mantiene la holgura de ≈ 2,6× y deja el cálculo documentado junto al cambio de puntuación.
- **No:** el `max_score ~400000` de la sugerencia: el máximo teórico con todas las reglas es 77.800.
- **Sí:** actualizar el `long` en la misma migración: la ficha debe describir las amenazas que el jugador va a ver.
- **No:** cambiar munición, número de oleadas o domos para compensar la densidad: el balance se ajusta con las constantes nuevas (`splitCount`, `bombersFor`, `bomberSpeed`, alturas) sin reabrir el spec 01.

## Riesgos

| Riesgo                                                                                          | Mitigación                                                                                                              |
| ----------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| Balance: la oleada 12 (≈ 50 proyectiles y 3 bombarderos contra 30 misiles) resulta imposible    | Divisibles marcados y división a media altura; bombarderos lentos; fórmulas en `entities.ts`; paso 4 juega la oleada 12 |
| Hijos generados sobre una explosión activa se destruyen al instante (puntos "gratis" en cadena) | Es intencional (premia interceptar justo en la división); la cota de `max_score` ya cuenta todos los hijos              |
| Bucle infinito o picos de entidades por divisiones encadenadas                                  | Los hijos y los soltados nunca son divisibles; como máximo 50 proyectiles por oleada                                    |
| Colisión explosión-bombardero imprecisa (círculo contra caja)                                   | Prueba círculo-rectángulo con la caja de 36×14; criterio de derribo y puntos                                            |
| La oleada no termina si un bombardero queda fuera de los límites sin eliminarse                 | Se elimina al pasar `x < −40` o `x > 840`; criterio de salida sin puntos y de fin de oleada                             |
| Caché de `games` muestra el `long` o el `max_score` antiguos tras la migración                  | Verificación del paso 1 en `/juegos/cupula`; reiniciar `next dev` si hace falta; `submit_score` valida en la base       |
| Fuga de bucles o listeners al añadir lógica nueva                                               | No se añaden listeners; criterios de Strict Mode y de salir y volver                                                    |
| Scanlines y viñeta CRT tapan la cabeza doble o el destello de división                          | Revisión de contraste en el paso 4 con `/frontend-design`                                                               |

## Qué **no** está en este spec

- Jefes, satélites, enemigos que disparan o proyectiles teledirigidos.
- Cambios en oleadas, munición, domos, controles, HUD o portada.
- Reconstrucción de domos y stat "Domos".
- Ratón, táctil y sonido.
- Anti-trampas y tests automatizados.

Cada uno de estos puntos, si se aborda, va en su propio spec.
