# SPEC GJ-cupula-01 — Juego real: CÚPULA

> **Status:** Borrador
> **Depends on:** SPEC 05, SPEC 06, SPEC 07, SPEC 08, SPEC 09, SPEC 10
> **Date:** 2026-12-01
> **Objective:** Crear desde cero el juego de defensa antiaérea CÚPULA (mira con flechas, tres baterías Z/X/C con munición limitada, explosiones en cadena y 12 oleadas para proteger 6 domos) como motor TypeScript con canvas, registrarlo como `cupula` en la tabla `games` de Supabase e integrarlo en `GamePlayer` con su leaderboard real.

## Por qué existe este spec

El catálogo tiene hoy 4 juegos reales (`asteroids`, `tetris`, `arkanoid`, `snake`) y un solo SHOOTER, que es de acción continua con nave. CÚPULA aporta un shooter **táctico**: el jugador no se mueve, decide dónde detonar y desde qué batería, con munición que se agota. Las partidas son cortas: 12 oleadas de unos 20–30 s cada una.

Es un juego **original** del género defensa antiaérea (nombre, domos, baterías y estética propios). No hay proyecto de referencia que portar ni assets en `references/source-assets` (solo existe `snake-assets`), así que, como en SPEC 09, **las reglas de este spec son la fuente de verdad** de la jugabilidad y todo se dibuja con formas de canvas.

Este spec es el juego base. Los proyectiles que se dividen y los bombarderos van en `specs/game-jam/cupula/02-cupula-divisiones-y-bombarderos.md`.

La tercera estadística del HUD es `lives`, que en CÚPULA son los **domos en pie** (6). `GamePlayer` ya la muestra como **Vidas** con un corazón por unidad, así que no se toca su código; la ficha del juego dice explícitamente "tus seis domos son tus vidas" y cada domo destruido quita un corazón (ver "Decisiones").

Por regla de `CLAUDE.md`, cualquier UI nueva (portada `.cover-cupula`, aspecto de domos, baterías, mira y explosiones dentro del marco CRT) se diseña con `/frontend-design`.

## Alcance

**Dentro:**

- Migración `supabase/migrations/20261201120000_seed_game_cupula.sql` con el `insert` de `cupula` en `public.games` (tablas, vista, RPC y RLS ya existen por SPEC 06).
- Portada `.cover-cupula` en `app/globals.css`, distinta de las 4 existentes (en especial de `.cover-asteroides`, el otro SHOOTER cyan).
- Motor en `lib/games/cupula/` (`types.ts`, `entities.ts`, `engine.ts`) sin globales ni acceso a `document` a nivel de módulo.
- API del motor: `createCupulaGame(canvas, callbacks)` devuelve `{ pause(), resume(), restart(), stop(), destroy() }`.
- Componente de cliente `components/games/cupula-canvas.tsx`.
- Registro de `cupula` en `lib/games/registry.ts` con `stat: "lives"` (sin ampliar `GameStats` ni `RegisteredGame["stat"]`).
- Integración en `GamePlayer` (vía registro, sin ramas por id): canvas en `.crt-screen`, HUD de plataforma sincronizado (Puntuación, Vidas = domos, Nivel = oleada), PAUSA/REANUDAR/FIN/JUGAR DE NUEVO, modal "FIN DEL JUEGO" con la puntuación real y guardado real con `submitScoreAction`.
- Leaderboard real (Top 10) en `/juegos/cupula`, pestaña de `/salon` y bloques del Home, sin cambios de código en esas páginas.
- Reglas definidas en este spec (ver "Modelo de datos"): mira con aceleración y modo precisión, 3 baterías de 10 misiles por oleada, proyectiles enemigos diagonales, explosiones con reacción en cadena, 6 domos, 12 oleadas con multiplicador y bonus de fin de oleada.
- Controles: `←`/`→`/`↑`/`↓` mueven la mira, `Mayús` mantenida activa la precisión, `Z`/`X`/`C` disparan desde la batería izquierda/central/derecha.
- Indicadores dentro del canvas: munición de cada batería (10 marcas), letra de su tecla, rótulo "OLEADA NN" al empezar cada oleada y "OLEADA NN SUPERADA · BONUS N" en el intermedio.

| Elemento                             | Cambio                                      |
| ------------------------------------ | ------------------------------------------- |
| `supabase/migrations/`               | Nueva migración seed de `cupula`            |
| `app/globals.css`                    | Añade `.cover-cupula`                       |
| `lib/games/cupula/`                  | Nuevo motor (`types`, `entities`, `engine`) |
| `components/games/cupula-canvas.tsx` | Nuevo                                       |
| `lib/games/registry.ts`              | Registra `cupula` con `stat: "lives"`       |
| `components/game-player.tsx`         | Sin cambios (ya es genérico por registro)   |
| `public/games/cupula/`               | No se crea: no hay assets                   |
| Otros juegos y sus portadas          | Sin cambios                                 |

**Fuera de alcance (para specs futuros):**

- Proyectiles que se dividen y bombarderos (SPEC GJ-cupula-02).
- Oleadas con jefe, satélites u otros enemigos.
- Reconstrucción de domos, domos extra por puntos o más de 12 oleadas.
- Una estadística nueva "Domos" en el HUD (ampliar `GameStats`/`RegisteredGame["stat"]`).
- Control con ratón o táctil.
- Sonido (no hay assets de audio).
- HUD de puntuación dibujado en el canvas: el HUD es el de la plataforma.
- Auth, anti-trampas, rate limiting y filtros de periodo.
- Tests automatizados.

## Modelo de datos

Seed (único cambio de base de datos). `max_score` = `150000`.

Cálculo: con las reglas de abajo, cada oleada `w` aporta como máximo `multiplier(w) × (25 × projectilesFor(w) + 5 × 30 + 100 × 6)` (todos los proyectiles destruidos, cota de 30 misiles sobrantes y 6 domos). Con `projectilesFor(w) = 8 + 2w` y multiplicadores 1,1,2,2,3,3,4,4,5,5,6,6 la suma de las 12 oleadas es 1.000 + 1.050 + 2.200 + 2.300 + 3.600 + 3.750 + 5.200 + 5.400 + 7.000 + 7.250 + 9.000 + 9.300 = **57.050** (cota superior inalcanzable: no se pueden destruir todos los proyectiles sin gastar misiles). `150000` ≈ 2,6 × 57.050 deja holgura para ajustes de balance sin migración.

```sql
insert into public.games (id, title, short, long, cat, cover, color, max_score, sort_order)
values (
  'cupula', 'CÚPULA',
  'Intercepta la lluvia de proyectiles y salva los seis domos.',
  'Mueve la mira con las flechas y dispara con Z, X y C desde tres baterías de 10 misiles. Cada explosión destruye lo que toca y encadena nuevas detonaciones. 25 puntos por proyectil, multiplicados por la oleada, más bonus por misil sobrante y domo en pie. Tus seis domos son tus vidas: aguanta 12 oleadas.',
  'SHOOTER', 'cover-cupula', 'cyan', 150000, 4
);
```

`sort_order` = 4: Supabase tiene hoy `asteroids` (0), `tetris` (1), `arkanoid` (2) y `snake` (3), comprobado con `select id, cat, color, cover, sort_order from public.games order by sort_order` el 2026-12-01. Se vuelve a comprobar al implementar (máximo actual + 1). El timestamp de la migración debe ser posterior a la última existente (`20261129200000_seed_game_snake.sql`); si al implementar hay otra más reciente, se usa uno posterior.

Tipos del motor en `lib/games/cupula/types.ts`:

```ts
export type CupulaSnapshot = {
	score: number;
	lives: number; // domos en pie, 6..0 (el HUD los muestra como Vidas)
	level: number; // oleada actual, 1..12
};

export type CupulaCallbacks = {
	// Solo se llama cuando cambia score, domos u oleada (no en cada frame).
	onChange: (snapshot: CupulaSnapshot) => void;
	// Una sola vez por partida: al caer el último domo o al cerrar la oleada 12.
	onGameOver: (snapshot: CupulaSnapshot) => void;
};

export type CupulaGame = {
	pause(): void;
	resume(): void;
	restart(): void; // nueva partida: oleada 1, score 0, 6 domos, baterías llenas, mira centrada
	stop(): void; // detiene la simulación y suelta las teclas (FIN, modal abierto)
	destroy(): void; // cancela rAF y quita todos los listeners
};
```

Reglas del juego (definidas en este spec) y constantes de `entities.ts`:

```ts
// Lienzo y escenario (800×600, 4:3)
const WIDTH = 800,
	HEIGHT = 600,
	GROUND_Y = 560;
const TOTAL_WAVES = 12;
const DOME_X = [150, 230, 310, 490, 570, 650]; // 6 domos, semicírculo de radio 26 apoyado en GROUND_Y
const DOME_RADIUS = 26;
const BATTERY_X = [56, 400, 744]; // izquierda (Z), centro (X), derecha (C)
const BATTERY_TOP_Y = 530; // punto de lanzamiento de los misiles
const AMMO_PER_BATTERY = 10; // se rellena al empezar cada oleada
const INTERCEPTOR_SPEED = [520, 800, 520]; // px/s; la central es más rápida

// Mira
const CURSOR_START = { x: 400, y: 260 };
const CURSOR_MIN_X = 8,
	CURSOR_MAX_X = 792,
	CURSOR_MIN_Y = 16,
	CURSOR_MAX_Y = 480;
const CURSOR_BASE_SPEED = 220; // px/s al empezar a mantener una flecha
const CURSOR_ACCEL = 1100; // px/s² mientras se mantiene alguna flecha
const CURSOR_MAX_SPEED = 640; // se alcanza a los ~0,38 s
const CURSOR_PRECISION_SPEED = 160; // con Mayús mantenida, velocidad fija

// Explosiones (radio en px, tiempos en ms)
const BLAST_RADIUS = 48,
	BLAST_GROW_MS = 400,
	BLAST_HOLD_MS = 250,
	BLAST_SHRINK_MS = 350; // misil propio
const CHAIN_RADIUS = 32,
	CHAIN_GROW_MS = 300,
	CHAIN_HOLD_MS = 150,
	CHAIN_SHRINK_MS = 250; // proyectil destruido
const IMPACT_RADIUS = 28,
	IMPACT_MS = 600; // impacto enemigo en el suelo: solo visual, no destruye nada

// Oleadas
const FIRST_SALVO_MS = 1500; // retardo desde el inicio de la oleada
const SALVO_MIN = 2,
	SALVO_MAX = 4; // proyectiles por salva (sin superar los que quedan)
const SPAWN_X_MIN = 24,
	SPAWN_X_MAX = 776,
	MIN_DX = 80; // origen en y = 0, |x0 − xObjetivo| ≥ 80
const WAVE_BANNER_MS = 1200,
	INTERMISSION_MS = 2500;
// projectilesFor(w) = 8 + 2w                        → 10 en la oleada 1, 32 en la 12
// enemySpeed(w)     = 45 + 8 × (w − 1) px/s          → 45 … 133
// salvoMs(w)        = max(1100, 2800 − 150 × (w − 1)) → 2800 … 1150
// multiplier(w)     = min(6, floor((w + 1) / 2))     → 1,1,2,2,3,3,4,4,5,5,6,6

// Puntuación
const POINTS_PER_PROJECTILE = 25; // × multiplier(w)
const POINTS_PER_SPARE_MISSILE = 5; // × multiplier(w), bonus de fin de oleada
const POINTS_PER_DOME = 100; // × multiplier(w), bonus de fin de oleada
```

Reglas:

- **Mira.** Mientras haya alguna flecha pulsada, la mira se mueve en la dirección resultante (normalizada en diagonal; flechas opuestas se anulan) a `min(CURSOR_MAX_SPEED, CURSOR_BASE_SPEED + CURSOR_ACCEL × t)`, siendo `t` los segundos que se lleva manteniendo alguna flecha; `t` vuelve a 0 al soltarlas todas. Con `Mayús` mantenida la velocidad es fija en 160 px/s. La mira queda dentro de `x ∈ [8, 792]`, `y ∈ [16, 480]`.
- **Disparo.** `Z`/`X`/`C` lanzan un misil desde la batería izquierda/central/derecha hacia la posición de la mira en ese instante (se marca con una "×" en el destino). Un `keydown` con `e.repeat` se ignora: una pulsación es un disparo. Si la batería está vacía o inutilizada no pasa nada. Durante el intermedio entre oleadas no se dispara (la mira sí se mueve).
- **Misil propio.** Viaja en línea recta a la velocidad de su batería y al llegar al destino crea una explosión de radio máximo 48 (crece 400 ms, se mantiene 250 ms, se encoge 350 ms). Los misiles propios no se pueden destruir.
- **Proyectiles enemigos.** Salen de `y = 0` con `x0` al azar en `[24, 776]` y `|x0 − xObjetivo| ≥ 80` (trayectoria siempre diagonal), hacia un objetivo al azar entre los domos en pie y las baterías operativas, a `enemySpeed(w)`. Dejan un rastro desde el origen hasta la cabeza.
- **Reacción en cadena.** Cada frame, todo proyectil cuya cabeza esté a distancia ≤ radio actual de una explosión propia (de misil o de cadena) se destruye, suma `25 × multiplier(w)` y crea una explosión de cadena de radio máximo 32 (300/150/250 ms) en su posición, que a su vez destruye proyectiles.
- **Impacto.** Si un proyectil llega a su objetivo: un domo en pie pasa a ruina (domos − 1) y una batería queda inutilizada hasta la siguiente oleada (sus misiles se pierden). Si el objetivo ya estaba destruido, el impacto no tiene efecto. El impacto dibuja una explosión visual de radio 28 que no destruye proyectiles.
- **Oleada.** La oleada `w` lanza `projectilesFor(w)` proyectiles en salvas de 2 a 4 cada `salvoMs(w)`, la primera a los 1500 ms. Termina cuando ya se lanzaron todos y no quedan proyectiles, misiles propios ni explosiones activas.
- **Bonus.** Al terminar la oleada se suma `(5 × misiles en baterías operativas + 100 × domos en pie) × multiplier(w)`. Se muestran 2500 ms con el rótulo "OLEADA NN SUPERADA · BONUS N"; después empieza la oleada `w + 1` (nivel + 1) con las 3 baterías operativas y 10 misiles cada una, y el rótulo "OLEADA NN" durante 1200 ms. La mira no se recoloca.
- **Fin.** Si cae el último domo, la partida termina en ese momento. Si se cierra la oleada 12, se suma su bonus y la partida termina (victoria). En ambos casos: `notify()` y luego `onGameOver` una sola vez.
- **Orden de actualización por frame:** mira → misiles propios (detonan al llegar) → explosiones (radio) → proyectiles (avance e impacto) → colisiones explosión/proyectil → lanzamiento de salvas → fin de oleada.

Ritmo esperado (balance): la oleada 1 dura unos 26 s (10 proyectiles contra 30 misiles) y la 12 unos 19 s (32 proyectiles contra 30 misiles: hace falta encadenar explosiones). Una partida completa ronda los 5 minutos; perder antes es lo normal.

Estructura de archivos:

```text
lib/games/cupula/
  types.ts
  entities.ts   // constantes, fórmulas por oleada, creación de domos/baterías y funciones de dibujo
  engine.ts     // createCupulaGame: estado, bucle, input, colisiones, oleadas
components/games/
  cupula-canvas.tsx
```

Convenciones:

- Dimensiones lógicas fijas 800×600 (4:3, igual que `.crt-screen`); el canvas se escala por CSS con `absolute inset-0 h-full w-full`, como `snake-canvas.tsx`.
- Coordenadas con origen arriba a la izquierda; velocidades en px/s; tiempos con acumuladores de `dt` (sin `setTimeout` ni `setInterval`).
- Todo el estado vive en la instancia del motor. El motor no importa React ni `next/*`. Las funciones de dibujo de `entities.ts` reciben el contexto 2D como parámetro.
- No hay assets: no se crea `public/games/cupula/` ni se usan `Image` ni `Audio`. El texto del canvas usa `monospace`.
- Listeners `keydown`, `keyup` y `blur` en `window`, registrados al crear el motor y retirados en `destroy()`. `blur` suelta todas las teclas.
- `preventDefault` en flechas y `Z`/`X`/`C` solo con el motor en marcha, sin `Ctrl`/`Meta`/`Alt` y con el foco fuera de `input`/`textarea`/`contenteditable` (patrón de `lib/games/snake/engine.ts`).
- `onChange` solo cuando cambia score, domos u oleada. `restart()` pone `lastEmitted = null` para emitir siempre el estado inicial (6 domos), porque `GamePlayer` reinicia `lives` a 3.
- La escritura de puntuaciones es solo por `submit_score` vía `submitScoreAction`; no se añaden claves `secret`/`service_role`.

## Plan de implementación

Antes de empezar, leer en `node_modules/next/dist/docs/01-app` las guías `01-getting-started/05-server-and-client-components.md`, `03-api-reference/01-directives/use-cache.md`, `03-api-reference/04-functions/cacheTag.md`, `03-api-reference/04-functions/generate-static-params.md` y `02-guides/preserving-ui-state.md`, como exige `AGENTS.md`. Releer `lib/games/snake/engine.ts`, `components/games/snake-canvas.tsx`, `lib/games/registry.ts` y `components/game-player.tsx`. `lib/games/registry.ts` ya existe, así que el juego solo se registra.

1. Crear la migración seed `20261201120000_seed_game_cupula.sql` (con el cálculo de `max_score` en un comentario) y aplicarla con `npx supabase db push --remote` (antes con `--dry-run`). Verificar con SQL: `select` en `games` devuelve `cupula` con `cat = 'SHOOTER'`, `color = 'cyan'`, `max_score = 150000` y `sort_order = 4`; `submit_score('cupula', 'TEST ABC', 25)` inserta; se rechazan nombre de 2 o 21 caracteres, minúsculas, símbolos, espacios dobles, score negativo y score `150001`. Borrar las filas de prueba. Regenerar `lib/supabase/database.types.ts` si cambia. `get_advisors` sin avisos nuevos.
2. Con `/frontend-design`, crear `.cover-cupula` en `app/globals.css` (antes, `grep` confirma que no existe): domos cyan sobre el horizonte, rastros diagonales y una explosión circular, distinta de `.cover-asteroides`. Verificar en `/juegos` y `/juegos/cupula` que se ve la tarjeta con el título "CÚPULA" (con tilde) y que `/juegos/cupula/jugar` responde 404 (aún no está en `GAME_REGISTRY`).
3. Crear `lib/games/cupula/types.ts` y `entities.ts`: constantes de "Modelo de datos", `projectilesFor`, `enemySpeed`, `salvoMs`, `multiplier`, creación de domos y baterías, elección de origen diagonal y objetivo, y funciones de dibujo (suelo, domos y ruinas, baterías con munición y letra, mira, rastros, misiles, explosiones, rótulos). Verificar con `npx tsc --noEmit` y `npm run lint`.
4. Crear `lib/games/cupula/engine.ts` con `createCupulaGame`: bucle `requestAnimationFrame` con `dt` limitado a 50 ms, mira con aceleración y precisión, disparo por batería, misiles, explosiones y cadena, proyectiles e impactos, salvas, bonus, intermedio y fin. Reglas de fin: al caer el último domo o cerrar la oleada 12 se llama a `notify()` y luego a `onGameOver` una sola vez (`gameOverSent`), también si ocurre dentro de un `keydown`, y el motor deja de simular de inmediato. Además: (a) sin overlay "GAME OVER"/victoria ni reinicio por tecla; (b) `onChange` solo si cambió score, domos u oleada, comprobado cada frame y tras cada disparo; (c) `pause` congela simulación, salvas, explosiones y rótulos, y `resume` reinicia la marca de tiempo (sin salto de `dt`); (d) `stop()` y `destroy()` sueltan las teclas mantenidas; (e) `restart()` emite el estado inicial aunque coincida con el último emitido. Verificar con `npx tsc --noEmit` y `npm run lint`.
5. Crear `components/games/cupula-canvas.tsx` siguiendo `components/games/snake-canvas.tsx` (callbacks en ref, motor creado una vez por montaje, `destroy` en el cleanup, `useImperativeHandle` con `GameHandle`). Verificar con `npx tsc --noEmit`.
6. Registrar `cupula: { Canvas: CupulaCanvas, stat: "lives" }` en `GAME_REGISTRY`. Verificar jugando en `/juegos/cupula/jugar`: HUD con Vidas = 6 corazones, Nivel = oleada, PAUSA/REANUDAR/FIN/JUGAR DE NUEVO, modal y guardado real; que Asteroides y Arkanoid siguen mostrando Vidas (3), Tetris Líneas y Snake Frutas; salir y volver con navegación interna (sin recargar).
7. Ajuste de balance y visual con `/frontend-design`: jugar al menos las oleadas 1, 6 y 12 (forzando la oleada inicial temporalmente en local y revirtiéndolo) y comprobar que las constantes coinciden con el spec; rastros, mira, "×" de destino, marcas de munición y domos legibles bajo las scanlines y la viñeta de `.crt-screen::before/::after`; HUD con 6 corazones a 390 px. Verificación completa de los criterios de aceptación y `npm run build`. Eliminar filas de prueba.

## Criterios de aceptación

- [ ] `npm run build`, `npm run lint` y `npx tsc --noEmit` terminan sin errores ni warnings nuevos.
- [ ] `games` contiene `cupula` (`SHOOTER`, `cyan`, `cover-cupula`, `max_score = 150000`, `sort_order = 4`) además de `asteroids`, `tetris`, `arkanoid` y `snake`; `get_advisors` sin avisos de seguridad nuevos.
- [ ] `submit_score` con datos válidos inserta una fila para `cupula` y rechaza juego inexistente, nombre de 2 o 21 caracteres, minúsculas, símbolos, espacios dobles o en los extremos, score negativo y score `150001`; un `insert` directo en `scores` con la clave publishable falla.
- [ ] `/juegos` lista 5 juegos con CÚPULA (portada `.cover-cupula` propia y título con tilde) entre ellos; el filtro SHOOTER muestra ASTEROIDES y CÚPULA; el Inicio muestra 5 tarjetas y su primera estadística muestra `5`; `/salon` tiene 5 pestañas.
- [ ] `/juegos/cupula` y `/juegos/cupula/jugar` cargan; `/juegos/inexistente` devuelve 404; `asteroids`, `tetris`, `arkanoid` y `snake` siguen idénticos.
- [ ] Al entrar en `/juegos/cupula/jugar` se ven 6 domos en x = 150, 230, 310, 490, 570 y 650, 3 baterías con 10 marcas de munición y las letras Z, X y C, la mira en (400, 260) y el rótulo "OLEADA 01"; el HUD muestra Puntuación 0, Vidas con 6 corazones y Nivel 01.
- [ ] Mantener `→` 0,5 s desde el centro mueve la mira unos 240 px (±10 %); una pulsación de menos de 50 ms la mueve menos de 15 px; con `Mayús` mantenida se mueve 160 px por segundo (±10 %); en diagonal no va más rápido que en recto; la mira nunca sale de `x ∈ [8, 792]`, `y ∈ [16, 480]`.
- [ ] `Z`, `X` y `C` disparan desde la batería izquierda, central y derecha hacia la mira, cada pulsación gasta exactamente 1 misil de esa batería, mantener la tecla no dispara en ráfaga, y una batería con 0 misiles no dispara.
- [ ] La explosión de un misil alcanza 48 px de radio y dura 1000 ms; todo proyectil dentro del radio se destruye y genera una explosión de cadena de 32 px que destruye a su vez los proyectiles cercanos.
- [ ] Cada proyectil destruido suma 25 puntos en las oleadas 1–2, 50 en las 3–4 y 150 en las 11–12 (`25 × multiplier(w)`).
- [ ] La oleada `w` lanza exactamente `8 + 2w` proyectiles (10 en la 1, 32 en la 12), todos con trayectoria diagonal (`|x0 − xObjetivo| ≥ 80`), a `45 + 8 × (w − 1)` px/s, y solo apuntan a domos en pie o baterías operativas.
- [ ] Un proyectil que llega a un domo lo convierte en ruina y el HUD pierde un corazón en ese momento; uno que llega a una batería la deja sin munición y sin disparar hasta la siguiente oleada.
- [ ] Al cerrar la oleada 1 con 6 domos y 22 misiles sobrantes se suman exactamente 710 puntos de bonus (`(5 × 22 + 100 × 6) × 1`), se muestra "OLEADA 01 SUPERADA · BONUS 710" y, tras 2,5 s, empieza la oleada 2 con Nivel 02 y las 3 baterías con 10 misiles.
- [ ] La partida termina en cuanto cae el sexto domo, o al sumar el bonus de la oleada 12; se abre el modal "FIN DEL JUEGO" una sola vez con la puntuación real, sin overlay en el canvas, y ninguna tecla reinicia la partida.
- [ ] El HUD de la plataforma (Puntuación, Vidas = domos, Nivel = oleada) coincide en todo momento con el estado del motor y la página no hace scroll con las flechas.
- [ ] PAUSA congela proyectiles, misiles, explosiones, salvas y rótulos; REANUDAR continúa sin salto; FIN abre el modal con la puntuación actual y detiene el juego; JUGAR DE NUEVO (también tras FIN con los 6 domos intactos) empieza con oleada 1, score 0, 6 corazones y baterías llenas.
- [ ] En el campo de nombre del modal se pueden escribir espacios y las letras `Z`, `X` y `C`, y las flechas no mueven la mira ni hacen `preventDefault` sobre el input.
- [ ] Con un nombre válido (3 a 20 caracteres), "GUARDAR PUNTUACIÓN" muestra "PUNTUACIÓN GUARDADA" solo después de que la Server Action responde `ok`, y existe una fila en `scores` con ese nombre y la puntuación del HUD.
- [ ] La puntuación aparece ordenada en el Top 10 de `/juegos/cupula`, en la pestaña de CÚPULA en `/salon` y en "Recientes" del Home sin reiniciar el servidor; `plays` aumenta en 1 y `best` refleja la mejor.
- [ ] Con `scores` vacía para `cupula` hay estado vacío y `best`/`plays` muestran 0.
- [ ] Un nombre inválido muestra error y no llama a la Server Action; pulsar guardar dos veces seguidas inserta una sola fila; si la acción falla se muestra error con reintento y no se pierde la puntuación.
- [ ] Salir y volver, o Strict Mode, no deja bucles ni listeners duplicados: los proyectiles no caen al doble de velocidad y cada pulsación de `Z`/`X`/`C` gasta un solo misil.
- [ ] Salir de `/juegos/cupula/jugar` y volver con navegación interna (sin recargar) muestra una partida nueva: sin modal, sin "PUNTUACIÓN GUARDADA", campo de nombre vacío, HUD con Puntuación 0, 6 corazones y Nivel 01, botón PAUSA sin overlay "EN PAUSA", y el motor corriendo.
- [ ] La consola no muestra errores ni warnings de hidratación en `/`, `/juegos`, `/juegos/cupula`, `/juegos/cupula/jugar` y `/salon`.
- [ ] A 390 px no hay scroll horizontal, el canvas conserva su proporción 4:3, el HUD muestra los 6 corazones (aunque haga salto de línea) y la mira, los rastros y las marcas de munición se distinguen.
- [ ] No hay claves `secret` ni `service_role` en el repositorio ni en los bundles, y no quedan filas de prueba en `scores`.

## Decisiones

- **Sí:** definición autónoma por game-jam a partir del tema «defensa antiaérea táctica, muy distinta del resto del catálogo; partidas cortas», sobre la entrada `cupula` de `references/game-suggestions.md` (id, título, SHOOTER, cyan, esfuerzo M y `lives` = domos fijados por quien encargó el spec).
- **Sí:** juego original del género defensa antiaérea: nombre, domos, baterías y estética propios; no recrea ningún juego concreto.
- **Sí:** las reglas se definen en este spec porque no hay código de referencia (como SPEC 09); cualquier cambio de reglas posterior se hace editando el spec.
- **Sí:** color cyan aunque `asteroids` también lo sea: lo fijó el encargo; la portada se diferencia por motivo (domos y explosiones frente a rocas y nave).
- **Sí:** `stat: "lives"` con la etiqueta **Vidas** de `GamePlayer`: cada domo en pie es una vida (6 corazones), la ficha lo dice ("tus seis domos son tus vidas") y la partida termina al llegar a 0, igual que en Asteroides y Arkanoid. No requiere tocar `GamePlayer` ni el registro.
- **No:** una stat nueva `domes` con etiqueta "Domos": exigiría ampliar `GameStats`, `RegisteredGame["stat"]` y los reinicios de `GamePlayer` por una diferencia de nombre; queda como mejora opcional para otro spec.
- **No:** ampliar `RegisteredGame` con unas vidas iniciales por juego: `GamePlayer` arranca con `lives = 3` y el motor emite 6 en el montaje, así que como mucho se ve un frame con 3 corazones. A cambio, `restart()` fuerza la emisión inicial (`lastEmitted = null`) para que JUGAR DE NUEVO nunca deje 3 corazones.
- **Sí:** mira con aceleración (220 → 640 px/s en ~0,38 s) y precisión con `Mayús` (160 px/s): un toque corto ajusta unos píxeles y mantener cruza la pantalla en menos de 1,5 s. Resuelve el riesgo principal del control por teclado sin ratón.
- **No:** ratón en este spec: el encargo pide mira con flechas y el teclado unifica el control; el ratón queda fuera.
- **Sí:** `Z`/`X`/`C` con `e.key` en minúsculas (como Snake) y `e.repeat` ignorado: una pulsación es un misil y no se vacía una batería por mantener la tecla.
- **Sí:** 3 baterías de 10 misiles y la central más rápida (800 frente a 520 px/s): elegir batería es la decisión táctica (rapidez frente a reserva).
- **Sí:** los proyectiles pueden inutilizar baterías hasta la siguiente oleada: añade tensión táctica sin estado permanente.
- **Sí:** 12 oleadas y victoria al cerrar la 12: partidas cortas (unos 5 minutos como máximo) y `max_score` acotable.
- **Sí:** balance con munición fija (30) y densidad creciente (10 → 32 proyectiles, 45 → 133 px/s): las primeras oleadas sobran misiles y las últimas obligan a encadenar explosiones; todo en constantes de `entities.ts` para ajustar sin tocar el motor.
- **Sí:** multiplicador `min(6, floor((w + 1) / 2))` sobre los 25 puntos por proyectil y sobre el bonus: premia aguantar, como el `10 × nivel` de Snake.
- **No:** el `max_score ~400000` de la sugerencia: con estas reglas el máximo teórico es 57.050 (y 77.800 con la ampliación 02), así que 400000 sería un techo 5–7 veces mayor; se usa 150000 (≈ 2,6×).
- **Sí:** indicadores dentro del canvas (munición, letras Z/X/C, rótulos de oleada y bonus): la munición es información de juego que el HUD de plataforma no tiene, como las vidas que ya dibujan Asteroides y Arkanoid. No hay overlay de fin.
- **Sí:** el impacto enemigo en el suelo no destruye otros proyectiles: solo las explosiones del jugador encadenan.
- **No:** sonido: no hay assets.
- **Sí:** escritura solo vía `submit_score` desde `submitScoreAction`.
- **No:** `localStorage`, pausa propia (`P`/`Escape`) ni controles táctiles.

## Riesgos

| Riesgo                                                                                                         | Mitigación                                                                                                                      |
| -------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| Mira imprecisa o lenta con teclado (sin ratón)                                                                 | Aceleración desde 220 a 640 px/s, modo precisión con `Mayús` y diagonal normalizada; criterios con distancias medibles; paso 7  |
| Balance munición/densidad: oleadas finales imposibles o iniciales aburridas                                    | Fórmulas por oleada en `entities.ts`; paso 7 juega las oleadas 1, 6 y 12; la cadena multiplica el alcance de cada misil         |
| La etiqueta **Vidas** confunde al ser domos                                                                    | Ficha con "tus seis domos son tus vidas"; 6 corazones = 6 domos dibujados; cada impacto en domo quita un corazón en ese momento |
| HUD con 3 corazones tras JUGAR DE NUEVO o al volver (estado inicial de `GamePlayer`)                           | `restart()` pone `lastEmitted = null`; el motor emite al crearse; criterios de JUGAR DE NUEVO y de salir y volver               |
| 6 corazones desbordan el HUD a 390 px                                                                          | El HUD ya usa `flexWrap`; criterio a 390 px                                                                                     |
| Fuga del bucle `requestAnimationFrame` o de listeners (`keydown`, `keyup`, `blur`) al navegar o en Strict Mode | `destroy()` cancela rAF y quita los tres listeners; criterios de remontar y Strict Mode                                         |
| `preventDefault` rompe el campo de nombre (`Z`, `X`, `C` son letras)                                           | Solo con el motor en marcha y el foco fuera de `input`; `stop()` al terminar; criterio del modal                                |
| Teclas "pegadas" al cambiar de pestaña (la mira sigue moviéndose)                                              | `blur` y `stop()` sueltan todas las teclas                                                                                      |
| Fin de partida dentro de un `keydown` o con dos proyectiles en el mismo frame emite dos `onGameOver`           | `gameOverSent` y salida inmediata del bucle; criterio de modal una sola vez                                                     |
| Re-renders de React por frame                                                                                  | `onChange` solo cuando cambia score, domos u oleada; el dibujo vive fuera de React                                              |
| Scanlines y viñeta CRT tapan rastros de 1 px, la "×" de destino o las marcas de munición                       | Rastros de 2 px con brillo, revisión de contraste y apilado de `.crt-screen::before/::after` en el paso 7                       |
| Tilde de "CÚPULA" mal renderizada en la fuente pixel                                                           | Press Start 2P con subset `latin` incluye `Ú`; criterio de título con tilde en `/juegos`                                        |
| Puntuaciones falsificadas desde el navegador                                                                   | `max_score`, CHECKs y función única de escritura; anti-trampas en otro spec                                                     |
| `<Activity>` conserva el estado de `GamePlayer` al salir (SPEC 08)                                             | El reinicio al ocultarse ya cubre `lives`; criterio de salir y volver con navegación interna                                    |

## Qué **no** está en este spec

- Proyectiles que se dividen y bombarderos (SPEC GJ-cupula-02).
- Jefes, satélites, reconstrucción de domos y más de 12 oleadas.
- Stat "Domos" en el HUD.
- Ratón y controles táctiles.
- Sonido y `localStorage`.
- HUD de puntuación dentro del canvas.
- Auth, anti-trampas, rate limiting y filtros de periodo.
- Tests automatizados.

Cada uno de estos puntos, si se aborda, va en su propio spec.
