# SPEC 09 — Juego real: SNAKE

> **Status:** Aprobado
> **Depends on:** SPEC 05, SPEC 06, SPEC 07, SPEC 08
> **Date:** 2026-11-29
> **Objective:** Crear desde cero el juego Snake (no hay código de referencia, solo los sprites de frutas de `references/source-assets/snake-assets`) como motor TypeScript con canvas, registrarlo como `snake` en la tabla `games` de Supabase e integrarlo en `GamePlayer` con su leaderboard real.

## Por qué existe este spec

A diferencia de Asteroides, Tetris y Arkanoid, Snake **no tiene proyecto de referencia que portar**: en `references/source-assets/snake-assets/` solo hay `fruits.png` (hoja de 3790×442 px con tres filas de frutas) y `sprites.js` (atlas `SPRITE_ATLAS` con los recortes de la fila pixel-art, `y = 136..295`, 22 frutas). Por eso este spec **define las reglas del juego** (tablero, movimiento, puntuación, niveles) en lugar de copiarlas, y esas reglas son la fuente de verdad de la jugabilidad.

Se integra como juego nuevo e independiente, con la receta de SPEC 05 (motor + canvas), SPEC 06 (tabla `games` + `submit_score`) y el registro de SPEC 07. El mock `serpentina` ("SERPENTINA", ARCADE, `cover-snake`) se parece, pero es otra entrada del catálogo y **no se toca**.

Snake no tiene vidas, así que el HUD de la plataforma muestra **Frutas** donde Asteroides y Arkanoid muestran **Vidas** y Tetris muestra **Líneas**. Es el segundo cambio de ese tipo en el registro (`stat: "fruits"`).

Por regla de `CLAUDE.md`, cualquier UI nueva (portada, aspecto de la serpiente y del tablero, HUD con Frutas) se diseña con `/frontend-design`.

## Alcance

**Dentro:**

- Migración `supabase/migrations/20261129200000_seed_game_snake.sql` con el `insert` de `snake` en `public.games` (tablas, vista, RPC y RLS ya existen por SPEC 06).
- Portada `.cover-snake-real` en `app/globals.css`, distinta de `.cover-snake` (mock `serpentina`) y del resto.
- Asset `fruits.png` copiado a `public/games/snake/fruits.png`.
- Motor en `lib/games/snake/` (`types.ts`, `entities.ts`, `engine.ts`) sin globales ni acceso a `document` a nivel de módulo.
- API del motor: `createSnakeGame(canvas, callbacks)` devuelve `{ pause(), resume(), restart(), stop(), destroy() }`.
- Componente de cliente `components/games/snake-canvas.tsx`.
- Registro de `snake` en `lib/games/registry.ts` con `stat: "fruits"`, ampliando `GameStats` con `fruits?: number` y `RegisteredGame["stat"]` con `"fruits"`.
- `GamePlayer`: tercera estadística **Frutas** cuando `stat === "fruits"`, con su estado inicial y su reinicio en 0 (incluido el reinicio al ocultarse la página de SPEC 08).
- Integración en `GamePlayer` (vía registro): canvas en `.crt-screen`, HUD de plataforma sincronizado por callbacks (Puntuación, Frutas, Nivel), PAUSA/REANUDAR/FIN/JUGAR DE NUEVO controlan el motor, modal "FIN DEL JUEGO" con la puntuación real y guardado real con `submitScoreAction`.
- Leaderboard real (Top 10) en `/juegos/snake`, pestaña de `/salon` y bloques del Home, sin cambios de código en esas páginas (ya leen de Supabase).
- Reglas del juego definidas en este spec (ver "Modelo de datos"): tablero de 20×15 celdas, muros mortales, una sola vida, puntuación de 10 × nivel por fruta, un nivel cada 5 frutas y velocidad creciente.
- Controles de teclado: `←`/`→`/`↑`/`↓` y `A`/`D`/`W`/`S` para girar. Se evita el scroll de la página con las flechas mientras se juega.
- Frutas dibujadas con los sprites de `fruits.png` (fila pixel-art de `sprites.js`); la serpiente y el tablero se dibujan con formas de canvas.

| Elemento                            | Cambio                                                                               |
| ----------------------------------- | ------------------------------------------------------------------------------------ |
| `supabase/migrations/`              | Nueva migración seed de `snake`                                                      |
| `app/globals.css`                   | Añade `.cover-snake-real`                                                            |
| `public/games/snake/`               | Nuevo: `fruits.png`                                                                  |
| `lib/games/snake/`                  | Nuevo motor                                                                          |
| `components/games/snake-canvas.tsx` | Nuevo                                                                                |
| `lib/games/registry.ts`             | Registra `snake` con `stat: "fruits"`; amplía `GameStats` y `RegisteredGame`         |
| `components/game-player.tsx`        | Muestra **Frutas** cuando `stat === "fruits"`; estado inicial y reinicio de `fruits` |
| `lib/data.ts`                       | Sin cambios (el juego vive en Supabase)                                              |
| Juegos mock (incluido `serpentina`) | Sin cambios                                                                          |

**Fuera de alcance (para specs futuros):**

- Controles táctiles y deslizar el dedo.
- Auth, anti-trampas, rate limiting y filtros de periodo.
- Borrar o reemplazar el mock `serpentina` ni su portada `.cover-snake`.
- Sonido (no hay assets de audio).
- Mecánicas nuevas: wrap por las paredes, varias vidas, obstáculos, frutas especiales o con temporizador, modos de juego, selección de tamaño de tablero.
- HUD interno dibujado en el canvas: el HUD es el de la plataforma.
- Las 44 frutas de las otras dos filas de `fruits.png` (realista y de la primera fila de iconos).
- Tests automatizados.

## Modelo de datos

Seed (único cambio de base de datos). `max_score` = `100000` (el tablero tiene 300 celdas y la serpiente empieza con 3, así que como máximo se comen 297 frutas; con 10 × nivel por fruta y un nivel cada 5 frutas, el máximo teórico es 10 × (5 × (1 + … + 59) + 2 × 60) = 89.700; una partida muy buena, de unas 40 frutas, ronda 2.000–3.000, así que 100.000 cubre el máximo teórico con holgura).

```sql
insert into public.games (id, title, short, long, cat, cover, color, max_score, sort_order)
values (
  'snake', 'SNAKE',
  'Come frutas, crece y no te muerdas la cola.',
  'Guía a la serpiente por un tablero de 20×15 y come todas las frutas que puedas. Cada fruta vale 10 puntos por nivel, cada 5 frutas subes de nivel y la serpiente se acelera. Un choque con la pared o con tu cuerpo termina la partida.',
  'ARCADE', 'cover-snake-real', 'yellow', 100000, 3
);
```

`sort_order` = 3: Supabase tiene hoy `asteroids` (0), `tetris` (1) y `arkanoid` (2). Se vuelve a comprobar al implementar.

Tipos del motor en `lib/games/snake/types.ts`:

```ts
export type SnakeSnapshot = {
	score: number;
	fruits: number; // 0..297; Snake no tiene vidas
	level: number; // 1..60, floor(fruits / 5) + 1
};

export type SnakeCallbacks = {
	// Solo se llama cuando cambia score, frutas o nivel (no en cada paso).
	onChange: (snapshot: SnakeSnapshot) => void;
	// Una sola vez por partida: al chocar o al llenar el tablero.
	onGameOver: (snapshot: SnakeSnapshot) => void;
};

export type SnakeGame = {
	pause(): void;
	resume(): void;
	restart(): void; // nueva partida: largo 3, score 0, frutas 0, nivel 1
	stop(): void; // detiene la simulación y suelta las teclas (FIN, modal abierto)
	destroy(): void; // cancela rAF y quita todos los listeners
};
```

Reglas del juego (definidas en este spec) y constantes de `entities.ts`:

```ts
const COLS = 20,
	ROWS = 15,
	CELL = 40; // 800×600, 4:3
const START_LENGTH = 3; // cabeza en (10, 7), cuerpo hacia la izquierda, rumbo a la derecha
const FRUITS_PER_LEVEL = 5;
const BASE_STEP_MS = 150,
	STEP_DECREASE_MS = 10,
	MIN_STEP_MS = 60;
// stepMs(level) = max(60, 150 − (level − 1) × 10)   → 150 ms en nivel 1, 60 ms desde el nivel 10
// puntos por fruta = 10 × level, con el nivel vigente antes de comer
// level = floor(fruits / 5) + 1
```

- La serpiente avanza una celda por paso (acumulador de `dt`, no un `setInterval`).
- Giros: se guarda una cola de hasta 2 direcciones pendientes y se ignora el giro de 180° respecto a la última dirección encolada (o a la actual si la cola está vacía).
- Muerte: la cabeza sale del tablero o entra en una celda de su propio cuerpo. La cola que se retira en ese mismo paso **no** cuenta como cuerpo (se puede seguir a la cola).
- Fruta: aparece en una celda libre al azar, con un sprite al azar de las 22 frutas de la fila pixel-art. Comerla suma `10 × level`, aumenta `fruits` en 1, hace crecer la serpiente una celda y genera la siguiente fruta.
- Victoria: si no queda celda libre (297 frutas) la partida termina como `onGameOver`.

Atlas de sprites (de `sprites.js`) portado a `entities.ts`: 22 recortes `{ x, y, w, h }` de la fila `y = 136`, alto 160, anchos de 110 a 170 px. Cada sprite se dibuja centrado en su celda, escalado para caber en 36 px conservando la proporción.

Estructura de archivos:

```text
lib/games/snake/
  types.ts
  entities.ts
  engine.ts
components/games/
  snake-canvas.tsx
public/games/snake/
  fruits.png
```

Convenciones:

- Dimensiones lógicas fijas 800×600 (4:3, igual que `.crt-screen`); el canvas se escala por CSS.
- Todo el estado vive en la instancia del motor; la `Image` se crea dentro de `createSnakeGame`. El motor no importa React ni `next/*`.
- El motor no simula ni dibuja frutas hasta que `fruits.png` carga; si la carga falla, registra un error en consola y queda inerte.
- Listeners de teclado en `window`, registrados al crear el motor y retirados en `destroy()`.
- `preventDefault` en las flechas y en `W`/`A`/`S`/`D` solo con el motor activo y el foco fuera de `input`/`textarea`.
- La escritura de puntuaciones es solo por `submit_score` vía `submitScoreAction`; no se añaden claves `secret`/`service_role`.

## Plan de implementación

Antes de empezar, leer en `node_modules/next/dist/docs/01-app` las guías de componentes de cliente, `"use cache"`/`cacheTag`, `generateStaticParams` con `cacheComponents` y la de archivos estáticos en `public/`, como exige `AGENTS.md`. Leer `references/source-assets/snake-assets/sprites.js` completo y revisar `fruits.png`. `lib/games/registry.ts` ya existe, así que no hay paso 0: el juego solo se registra.

1. Crear la migración seed `20261129200000_seed_game_snake.sql` y aplicarla con `supabase db push`. Verificar con SQL: `select` en `games` devuelve `snake` además de `asteroids`, `tetris` y `arkanoid`, `submit_score('snake', 'TEST ABC', 10)` inserta, y se rechazan nombre de 2 o 21 caracteres, minúsculas, score negativo y score mayor que `100000`. Borrar las filas de prueba. `get_advisors` sin avisos nuevos.
2. Con `/frontend-design`, crear `.cover-snake-real` en `app/globals.css`, distinta de todas las existentes (en especial de `.cover-snake`). Verificar en `/juegos` y `/juegos/snake` que se ve la tarjeta y que cargan `/juegos/snake` y `/juegos/inexistente` (404).
3. Copiar `fruits.png` a `public/games/snake/`. Crear `lib/games/snake/types.ts` y `entities.ts`: constantes de tablero y velocidad, `FRUIT_SPRITES` (los 22 recortes de `sprites.js`), `stepMs(level)`, `pointsPerFruit(level)`, `createSnake`, `spawnFruit` (celda libre al azar) y las funciones de dibujo de tablero, serpiente y fruta, recibiendo el contexto 2D y la imagen como parámetros. Verificar con `npx tsc --noEmit`, y que `/games/snake/fruits.png` responde en el navegador.
4. Crear `lib/games/snake/engine.ts` con `createSnakeGame`: carga de `fruits.png`, bucle `requestAnimationFrame` con `dt` limitado a 50 ms y acumulador de paso, cola de giros, colisiones, crecimiento, fruta, nivel y velocidad, dibujo del tablero y la API del contrato. Reglas de fin: al chocar o al llenar el tablero se llama a `notify()` y luego a `onGameOver` una sola vez (`gameOverSent`), y el motor deja de simular de inmediato. Además: (a) sin overlay de fin ni reinicio por tecla; (b) `onChange` solo si cambió score, frutas o nivel, comprobado en cada paso y tras cada giro; (c) `preventDefault` solo con el motor activo y foco fuera de `input`; (d) `pause` congela la simulación y el acumulador de paso, y `resume` no provoca salto de `dt`; (e) `stop()` y `destroy()` sueltan la cola de giros. Verificar con `npx tsc --noEmit` y `npm run lint`.
5. Crear `components/games/snake-canvas.tsx` siguiendo `components/games/arkanoid-canvas.tsx`, con `GameCanvasProps`. Verificar con `npx tsc --noEmit`.
6. Registrar `snake` en `GAME_REGISTRY` con `stat: "fruits"`, ampliando `GameStats` (`fruits?: number`) y `RegisteredGame` (`"fruits"`). Hacer que `GamePlayer` muestre **Frutas** cuando `stat === "fruits"`, con estado inicial y reinicio en 0, también en el reinicio al ocultarse la página. Verificar jugando en `/juegos/snake/jugar`: HUD de plataforma sincronizado, PAUSA/REANUDAR/FIN/JUGAR DE NUEVO, modal y guardado real; que Asteroides y Arkanoid siguen mostrando Vidas y Tetris sigue mostrando Líneas; y salir y volver con navegación interna (sin recargar).
7. Ajustes visuales con `/frontend-design` (serpiente, tablero y fruta dentro del marco CRT, HUD con Frutas, 390 px) y verificación completa de los criterios de aceptación en el navegador, más `npm run build`. Eliminar filas de prueba.

## Criterios de aceptación

- [ ] `npm run build`, `npm run lint` y `npx tsc --noEmit` terminan sin errores ni warnings nuevos.
- [ ] `games` contiene `snake` además de `asteroids`, `tetris` y `arkanoid`, y `snake` no está en `GAMES` de `lib/data.ts`; `get_advisors` sin avisos de seguridad nuevos.
- [ ] `submit_score` con datos válidos inserta una fila y rechaza juego inexistente, nombre de 2 o 21 caracteres, minúsculas, símbolos, espacios dobles o en los extremos, score negativo y score mayor que `100000`; un `insert` directo con la clave publishable falla.
- [ ] `/juegos` lista 12 juegos con SNAKE (portada propia) entre ellos, y el filtro ARCADE incluye SNAKE y SERPENTINA como tarjetas distintas con portadas distintas; Inicio sigue mostrando 6 juegos.
- [ ] `/juegos/snake` y `/juegos/snake/jugar` cargan; `/juegos/serpentina/jugar` sigue mostrando el mock con la arena CSS; `/juegos/inexistente` devuelve 404; `asteroids`, `tetris` y `arkanoid` siguen idénticos.
- [ ] Al entrar en `/juegos/snake/jugar` se ve un tablero de 20×15 celdas, una serpiente de 3 celdas con la cabeza en la columna 10, fila 7 (índices desde 0), rumbo a la derecha, y una fruta con sprite en una celda libre; el HUD de plataforma muestra Puntuación 0, Frutas 0 y Nivel 01.
- [ ] La serpiente avanza una celda cada 150 ms en el nivel 1 y gira con `←`/`→`/`↑`/`↓` y con `A`/`D`/`W`/`S`; un giro de 180° se ignora; dos giros pulsados dentro del mismo paso se ejecutan en pasos consecutivos y sin reversa.
- [ ] Comer una fruta suma `10 × nivel` puntos (10 en el nivel 1, 20 en el nivel 2), aumenta Frutas en 1, hace crecer la serpiente una celda y genera otra fruta en una celda libre que nunca coincide con la serpiente.
- [ ] El nivel es `floor(frutas / 5) + 1`: tras 5 frutas el nivel es 2 y el paso pasa de 150 ms a 140 ms; el paso es `max(60, 150 − (nivel − 1) × 10)` ms (60 ms desde el nivel 10).
- [ ] La partida termina cuando la cabeza sale del tablero o entra en una celda del cuerpo, salvo la celda de la cola que se retira en ese paso; se abre el modal "FIN DEL JUEGO" una sola vez con la puntuación real, sin overlay en el canvas, y ninguna tecla reinicia la partida.
- [ ] Si la serpiente llena las 300 celdas (297 frutas) la partida termina con `onGameOver` una sola vez y la puntuación real.
- [ ] Las frutas se dibujan con los sprites de `fruits.png` (fila pixel-art), sin deformarse, y varían entre apariciones; el spritesheet no genera error 404 en la consola.
- [ ] El HUD de la plataforma (Puntuación, Frutas, Nivel) coincide en todo momento con el estado del motor, no aparece "Vidas" ni "Líneas" en Snake, y la página no hace scroll con las flechas.
- [ ] PAUSA congela la serpiente y el acumulador de paso; REANUDAR continúa sin que la serpiente salte de celda; FIN abre el modal con la puntuación actual y detiene el juego; JUGAR DE NUEVO empieza con largo 3, score 0, frutas 0 y nivel 1.
- [ ] En el campo de nombre del modal se pueden escribir espacios y letras (incluidas `W`, `A`, `S`, `D`) y las flechas no giran la serpiente ni hacen `preventDefault` sobre el input.
- [ ] Con un nombre válido (3 a 20 caracteres), "GUARDAR PUNTUACIÓN" muestra "PUNTUACIÓN GUARDADA" solo después de que la Server Action responde `ok`, y existe una fila en `scores` con ese nombre y la puntuación del HUD.
- [ ] La puntuación aparece ordenada en el Top 10 de `/juegos/snake`, en la pestaña de Snake en `/salon` y en "Recientes" del Home sin reiniciar el servidor; `plays` aumenta en 1 y `best` refleja la mejor.
- [ ] Con `scores` vacía para `snake` hay estado vacío y `best`/`plays` muestran 0.
- [ ] Un nombre inválido muestra error y no llama a la Server Action; pulsar guardar dos veces seguidas inserta una sola fila; si la acción falla se muestra error con reintento y no se pierde la puntuación.
- [ ] Salir y volver, o Strict Mode, no deja bucles ni listeners duplicados: la serpiente no avanza al doble de velocidad y cada pulsación gira una sola vez.
- [ ] Salir de `/juegos/snake/jugar` y volver a entrar con navegación interna (sin recargar la página) muestra una partida nueva: sin modal, con el campo de nombre vacío, HUD con Puntuación 0, Frutas 0 y Nivel 01, botón PAUSA sin overlay "EN PAUSA", y el motor corriendo.
- [ ] La consola no muestra errores ni warnings de hidratación en `/`, `/juegos`, `/juegos/snake`, `/juegos/snake/jugar` y `/salon`.
- [ ] A 390 px no hay scroll horizontal y el canvas conserva su proporción 4:3 sin deformarse, con la serpiente y las frutas legibles.
- [ ] No hay claves `secret` ni `service_role` en el repositorio ni en los bundles, y no quedan filas de prueba en `scores`.

## Decisiones

- **Sí:** juego nuevo e independiente `snake` / "SNAKE" (ARCADE, amarillo), separado de `serpentina`. Cada juego es una entrada propia aunque se parezcan.
- **No:** reutilizar ni modificar el mock `serpentina` ni su portada `.cover-snake`; la portada nueva se llama `.cover-snake-real` para no chocar.
- **Sí:** color amarillo: `asteroids` es cyan, `tetris` verde y `arkanoid` magenta, así la tarjeta se distingue en `/juegos` (y `serpentina` es verde).
- **Sí:** el juego vive en la tabla `games` (seed por migración versionada con `supabase db push`), no en `lib/data.ts`.
- **Sí:** motor TypeScript propio con callbacks hacia React, para que el HUD, la pausa y el modal de la plataforma lean el estado real.
- **Sí:** las reglas se definen en este spec porque no existe código de referencia; cualquier cambio de reglas posterior se hace editando el spec.
- **Sí:** tablero 20×15 con celdas de 40 px: llena el canvas 800×600 (4:3) sin franjas ni cambios en `.crt-screen`.
- **Sí:** muros mortales y una sola vida: partida única, encaja con el flujo de plataforma (`onGameOver` y modal) sin estado intermedio de "vida perdida".
- **No:** wrap por las paredes ni tres vidas: alargan la partida y complican acotar `max_score`.
- **Sí:** puntuación `10 × nivel` por fruta y nivel cada 5 frutas, con velocidad creciente hasta 60 ms (nivel 10). Premia aguantar más y hace que el nivel sea relevante para la puntuación. `max_score` = 100000 cubre el máximo teórico de 89.700.
- **No:** limitar el nivel a 10: la velocidad ya se detiene en 60 ms y mantener el multiplicador evita una regla más; el techo lo pone el tablero.
- **Sí:** tercera estadística del HUD = **Frutas** (`stat: "fruits"`), igual que Tetris usó **Líneas**. Un `lives: 1` fijo no aportaría información.
- **No:** HUD interno dibujado en el canvas: el tablero llena todo el lienzo y la plataforma ya muestra los tres datos.
- **Sí:** cola de giros de 2 entradas con rechazo de reversa, para que giros rápidos no se pierdan ni maten a la serpiente por pulsar dos teclas en un mismo paso.
- **Sí:** la cola de la serpiente no cuenta como obstáculo en el paso en que se retira (convención clásica).
- **Sí:** solo la fila pixel-art de `fruits.png` (la que cataloga `sprites.js`) y 22 frutas al azar; el cuerpo de la serpiente va con formas de canvas porque no hay sprites.
- **Sí:** `fruits.png` servido desde `public/games/snake/` como archivo estático, sin importarlo desde el bundle.
- **No:** sonido: no hay assets y el juego funciona sin él.
- **Sí:** `A`/`D`/`W`/`S` además de las flechas, porque es lo habitual en Snake y no choca con otras teclas del juego.
- **Sí:** escritura solo vía `submit_score` desde `submitScoreAction`.
- **No:** `localStorage` ni controles táctiles en este spec.

## Riesgos

| Riesgo                                                                                               | Mitigación                                                                                                       |
| ---------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| Fuga del bucle `requestAnimationFrame` o de listeners al navegar o en Strict Mode                    | `destroy()` cancela rAF y quita listeners; criterios de remontar y Strict Mode                                   |
| `preventDefault` rompe el campo de nombre del modal (`W`, `A`, `S`, `D` son letras)                  | El motor solo bloquea teclas mientras está activo y el foco no está en un `input`; `stop()` al terminar          |
| Re-renders de React por frame                                                                        | `onChange` solo cuando cambia score, frutas o nivel; el dibujo vive fuera de React                               |
| Puntuaciones falsificadas desde el navegador                                                         | `max_score`, CHECKs y función única de escritura; anti-trampas en otro spec                                      |
| Ampliar `stat` en el registro rompe el HUD de otros juegos                                           | Paso 6 verifica Vidas en Asteroides y Arkanoid y Líneas en Tetris                                                |
| Giros rápidos se pierden o provocan reversa y muerte injusta                                         | Cola de 2 giros con rechazo de 180°; criterio de giros en pasos consecutivos                                     |
| Frutas generadas sobre la serpiente o bucle infinito al quedar pocas celdas libres                   | `spawnFruit` elige entre la lista de celdas libres (no reintenta al azar); sin celdas libres termina la partida  |
| Recortes de `sprites.js` mal alineados con `fruits.png` (hoja de 3790×442)                           | Revisar visualmente los 22 recortes en el paso 3; criterio de sprites sin deformar                               |
| La hoja `fruits.png` aún no carga cuando arranca el motor, o la carga falla                          | El motor no simula ni dibuja frutas hasta `onload`; si falla, registra el error y queda inerte; criterio sin 404 |
| Scanlines y viñeta CRT tapan frutas o la cuadrícula tenue                                            | Revisar contraste y apilado de `.crt-screen::before/::after` en el paso 7                                        |
| `<Activity>` conserva el estado de `GamePlayer` y aparece el estado de la partida anterior (SPEC 08) | El reinicio al ocultarse cubre también `fruits`; criterio de salir y volver con navegación interna               |

## Qué **no** está en este spec

- Controles táctiles.
- Auth, anti-trampas, rate limiting y filtros de periodo.
- Borrado o reemplazo de mocks (`serpentina` y su portada `.cover-snake` siguen igual).
- Sonido y `localStorage`.
- Mecánicas nuevas: wrap, varias vidas, obstáculos, frutas especiales, modos y tamaños de tablero.
- HUD interno del canvas.
- Tests automatizados.

Cada uno de estos puntos, si se aborda, va en su propio spec.
