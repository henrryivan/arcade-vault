# SPEC 07 — Juego real: TETRIS

> **Status:** Implementado
> **Depends on:** SPEC 05, SPEC 06
> **Date:** 2026-11-29
> **Objective:** Portar el juego de `references/started-games/03-tetris` a un motor TypeScript con canvas, registrarlo como `tetris` en la tabla `games` de Supabase e integrarlo en `GamePlayer` con su leaderboard real, introduciendo un registro genérico de juegos.

## Por qué existe este spec

Tetris ya existe como un proyecto aparte (`game.js`, 332 líneas, vanilla JS, sin dependencias): un tablero de 10×20 en un canvas de 300×600, un segundo canvas de 120×120 para la pieza siguiente y un panel HTML con SCORE, LINES y LEVEL. Es el segundo juego real tras Asteroides, así que este spec lo integra como un juego nuevo e independiente, con la receta de SPEC 05 (motor + canvas) y SPEC 06 (tabla `games` + `submit_score`). El mock `caida` ("CAÍDA", PUZZLE, `cover-tetro`) se parece, pero es otra entrada del catálogo y **no se toca**.

Con el segundo juego real, `GamePlayer` ya no debe ramificar por `game.id === "asteroids"`: el SPEC 05 dejó el registro genérico para este momento. El plan lo crea en el paso 0 y migra Asteroides antes de añadir nada de Tetris.

Tetris es el primer juego sin vidas y con un tablero vertical dentro de una pantalla 4:3. Por eso el motor dibuja su propio panel lateral dentro de un canvas lógico de 800×600, y el HUD de la plataforma muestra **Líneas** donde Asteroides muestra **Vidas**.

Por regla de `CLAUDE.md`, cualquier UI nueva (portada, panel del canvas, HUD con Líneas) se diseña con `/frontend-design`.

## Alcance

**Dentro:**

- Migración `supabase/migrations/20261129120000_seed_game_tetris.sql` con el `insert` de `tetris` en `public.games` (tablas, vista, RPC y RLS ya existen por SPEC 06).
- Portada `.cover-tetris` en `app/globals.css`, distinta de `.cover-tetro` y del resto.
- Motor en `lib/games/tetris/` (`types.ts`, `entities.ts`, `engine.ts`): port a TypeScript de `game.js` sin globales ni acceso a `document` a nivel de módulo.
- API del motor: `createTetrisGame(canvas, callbacks)` devuelve `{ pause(), resume(), restart(), stop(), destroy() }`.
- Componente de cliente `components/games/tetris-canvas.tsx`.
- Registro genérico `lib/games/registry.ts` (paso 0): mapa `id → { Canvas, stat }`. Asteroides migra al registro y `GamePlayer` decide "juego real" por el registro.
- Integración en `GamePlayer`: canvas en `.crt-screen`, HUD de plataforma sincronizado por callbacks (Puntuación, **Líneas**, Nivel para Tetris), PAUSA/REANUDAR/FIN/JUGAR DE NUEVO controlan el motor, modal "FIN DEL JUEGO" con la puntuación real y guardado real con `submitScoreAction`.
- Leaderboard real (Top 10) en `/juegos/tetris`, pestaña de `/salon` y bloques del Home, sin cambios de código en esas páginas (ya leen de Supabase).
- Controles de teclado del original: `←`/`→` mover, `↑` o `X` rotar en sentido horario, `↓` soft drop y `Espacio` hard drop. La tecla `P` del original se elimina: la pausa es la de la plataforma. Se evita el scroll de la página con flechas y Espacio mientras se juega.
- Se conservan del original: las 8 piezas (I, O, T, S, Z, J, L y la **N** "tuerca"), la pieza fantasma (`globalAlpha` 0.2), la vista previa de la siguiente pieza, los wall kicks, la paleta de colores y la cuadrícula.
- El canvas **mantiene un panel interno** con SCORE, LINES, LEVEL, NEXT y la lista de controles, dibujado por el motor a la derecha del tablero. La capa React pinta además el HUD externo de la plataforma. Ambos se alimentan del mismo estado del motor.

| Elemento                                | Cambio                                                                        |
| --------------------------------------- | ----------------------------------------------------------------------------- |
| `supabase/migrations/`                  | Nueva migración seed de `tetris`                                              |
| `app/globals.css`                       | Añade `.cover-tetris`                                                         |
| `lib/games/tetris/`                     | Nuevo motor                                                                   |
| `components/games/tetris-canvas.tsx`    | Nuevo                                                                         |
| `lib/games/registry.ts`                 | Nuevo (paso 0); migra `asteroids` y registra `tetris`                         |
| `components/games/asteroids-canvas.tsx` | Sus callbacks pasan a usar los tipos comunes del registro                     |
| `components/game-player.tsx`            | Pasa de ramificar por id a leer el registro; tercera estadística según `stat` |
| `lib/data.ts`                           | Sin cambios (el juego vive en Supabase)                                       |
| Juegos mock (incluido `caida`)          | Sin cambios                                                                   |

**Fuera de alcance (para specs futuros):**

- Controles táctiles.
- Auth, anti-trampas, rate limiting y filtros de periodo.
- Borrar o reemplazar el mock `caida` ni su portada `.cover-tetro`.
- Tema claro y su botón (el original los guardaba en `localStorage`).
- Sonido (el original no tiene).
- Mecánicas nuevas: pieza en reserva (hold), bolsa de 7 piezas (7-bag), rotación SRS, T-spin, selector de nivel inicial, modos de juego.
- Tests automatizados.

## Modelo de datos

Seed (único cambio de base de datos). `max_score` = `500000` (un nivel son 10 líneas, unos 2,5 tetris de 800×nivel, es decir unos 2.000×nivel por nivel; hasta el nivel 20 son unos 420.000 más unos 25.000 de drops; una partida muy buena ronda 150.000–260.000, así que 500.000 deja una holgura de ×2–3).

```sql
insert into public.games (id, title, short, long, cat, cover, color, max_score, sort_order)
values (
  'tetris', 'TETRIS',
  'Encaja piezas, completa líneas y aguanta la velocidad.',
  'Ocho piezas caen sobre un tablero de 10×20, incluida la tuerca. Rótalas, encájalas y limpia líneas: cuatro de golpe valen 800 puntos por nivel. Cada 10 líneas sube el nivel y la caída se acelera.',
  'PUZZLE', 'cover-tetris', 'green', 500000, 1
);
```

Tipos del motor en `lib/games/tetris/types.ts`:

```ts
export type TetrisSnapshot = {
	score: number;
	lines: number; // 0..n; Tetris no tiene vidas
	level: number; // 1..n, floor(lines / 10) + 1
};

export type TetrisCallbacks = {
	// Solo se llama cuando cambia score, líneas o nivel (no en cada frame).
	onChange: (snapshot: TetrisSnapshot) => void;
	// Una sola vez por partida, cuando la pieza nueva colisiona al aparecer.
	onGameOver: (snapshot: TetrisSnapshot) => void;
};

export type TetrisGame = {
	pause(): void;
	resume(): void;
	restart(): void; // nueva partida: tablero vacío, score 0, líneas 0, nivel 1
	stop(): void; // detiene la simulación y suelta las teclas (FIN, modal abierto)
	destroy(): void; // cancela rAF y quita todos los listeners
};
```

Tipos comunes del registro en `lib/games/registry.ts` (paso 0):

```ts
export type GameStats = {
	score: number;
	level: number;
	lives?: number; // Asteroides
	lines?: number; // Tetris
};

export type GameHandle = {
	pause(): void;
	resume(): void;
	restart(): void;
	stop(): void;
};

export type GameCanvasProps = {
	ref?: Ref<GameHandle>;
	onChange: (stats: GameStats) => void;
	onGameOver: (stats: GameStats) => void;
};

export type RegisteredGame = {
	Canvas: ComponentType<GameCanvasProps>;
	stat: "lives" | "lines"; // tercera estadística del HUD de plataforma
};

export const GAME_REGISTRY: Record<string, RegisteredGame>;
```

Los snapshots propios de cada motor (`AsteroidsSnapshot`, `TetrisSnapshot`) son asignables a `GameStats`; los componentes canvas pasan el snapshot tal cual.

Estructura de archivos:

```text
lib/games/
  registry.ts
  tetris/
    types.ts
    entities.ts
    engine.ts
components/games/
  tetris-canvas.tsx
```

Convenciones:

- Dimensiones lógicas fijas 800×600 (4:3); el canvas se escala por CSS dentro de `.crt-screen`. El tablero es de 10×20 celdas de 30 px (300×600) y se dibuja con origen en x = 80, y = 0; el panel interno ocupa de x = 420 a x = 760. Las posiciones se declaran como constantes en `entities.ts`.
- La vista previa (NEXT) se dibuja en el mismo canvas, en una caja de 4×4 celdas de 30 px dentro del panel; no hay segundo canvas.
- Todo el estado vive en la instancia del motor; el motor no importa React ni `next/*`.
- Colores fijos del tema oscuro del original: fondo del tablero `#1a1a25`, cuadrícula `#22222e`, borde `#2a2a3a`, etiquetas `#555570`, valores `#7aa2f7`, y la paleta de piezas de `COLORS` sin cambios.
- Listeners en `window` al crear el motor y se retiran en `destroy()`.
- `preventDefault` en `ArrowLeft`, `ArrowRight`, `ArrowDown`, `ArrowUp` y `Space` solo con el motor activo y el foco fuera de `input`/`textarea`.
- La escritura de puntuaciones es solo por `submit_score` vía `submitScoreAction`; no se añaden claves `secret`/`service_role`.

## Plan de implementación

Antes de empezar, leer en `node_modules/next/dist/docs/01-app` las guías de componentes de cliente, `"use cache"`/`cacheTag` y `generateStaticParams` con `cacheComponents`, como exige `AGENTS.md`. Leer `references/started-games/03-tetris/game.js` completo: es la fuente de verdad de la jugabilidad.

0. Crear `lib/games/registry.ts` con los tipos comunes (`GameStats`, `GameHandle`, `GameCanvasProps`, `RegisteredGame`) y el mapa `GAME_REGISTRY` con solo `asteroids`. Adaptar `components/games/asteroids-canvas.tsx` a `GameCanvasProps`. Hacer que `GamePlayer` decida "juego real" por `game.id in GAME_REGISTRY` en lugar de `game.id === "asteroids"`: el canvas sale de `GAME_REGISTRY[game.id].Canvas`, y el guardado real (`submitScoreAction`, nombre de 3 a 20 caracteres, reintento, anti doble envío) pasa a aplicarse a todo juego registrado. Verificar con `npx tsc --noEmit`, `npm run lint` y que `/juegos/asteroids/jugar` y `/juegos/rocas/jugar` se comportan como antes.
1. Crear la migración seed `20261129120000_seed_game_tetris.sql` y aplicarla con `supabase db push`. Verificar con SQL: `select` en `games` devuelve `tetris` además de `asteroids`, `submit_score('tetris', 'TEST ABC', 10)` inserta, y se rechazan nombre de 2 o 21 caracteres, minúsculas, score negativo y score mayor que `500000`. Borrar las filas de prueba. `get_advisors` sin avisos nuevos.
2. Con `/frontend-design`, crear `.cover-tetris` en `app/globals.css`, distinta de todas las existentes (en especial de `.cover-tetro`). Verificar en `/juegos` y `/juegos/tetris` que se ve la tarjeta y que cargan `/juegos/tetris` y `/juegos/inexistente` (404).
3. Crear `lib/games/tetris/types.ts` y `entities.ts`: portar `COLS`, `ROWS`, `BLOCK`, `COLORS`, `PIECES`, `LINE_SCORES`, `createBoard`, `randomPiece`, `rotateCW`, y las funciones de dibujo de bloque y cuadrícula, con valores idénticos y recibiendo el contexto 2D como parámetro. Añadir las constantes de layout del canvas lógico (origen del tablero y del panel). Verificar con `npx tsc --noEmit`.
4. Crear `lib/games/tetris/engine.ts` con `createTetrisGame`: bucle `requestAnimationFrame` con `dt` limitado a 50 ms, `collide`, `tryRotate`, `merge`, `clearLines`, `ghostY`, `hardDrop`, `softDrop`, `lockPiece` y `spawn` fieles al original, panel interno dibujado en el canvas, y la API del contrato. Cambios respecto al original: (a) sin overlay "GAME OVER" ni botón Reiniciar; al colisionar la pieza nueva se emite `onGameOver` una sola vez, tanto si ocurre en el bucle como dentro de una pulsación de Espacio o `↓`, y el motor deja de simular; (b) `onChange` solo si cambió score, líneas o nivel, comprobado tras cada pulsación de teclado y en cada frame; (c) sin `P`, sin botón de tema, sin `localStorage` ni lectura de `getComputedStyle`; (d) `preventDefault` solo con el motor activo y el foco fuera de `input`/`textarea`; (e) `pause` congela la simulación y el acumulador de caída (`dropAccum`) y `resume` no provoca salto de `dt`; (f) la vista previa NEXT se dibuja en el canvas principal. Verificar con `npx tsc --noEmit` y `npm run lint`.
5. Crear `components/games/tetris-canvas.tsx` siguiendo `components/games/asteroids-canvas.tsx`, con `GameCanvasProps`. Verificar con `npx tsc --noEmit`.
6. Registrar `tetris` en `GAME_REGISTRY` con `stat: "lines"` (y `asteroids` con `stat: "lives"`). Hacer que `GamePlayer` muestre **Líneas** en lugar de **Vidas** cuando `stat === "lines"`, con su estado inicial y su reinicio en 0. Verificar jugando en `/juegos/tetris/jugar`: HUD de plataforma sincronizado, PAUSA/REANUDAR/FIN/JUGAR DE NUEVO, modal y guardado real; y que Asteroides sigue mostrando Vidas.
7. Ajustes visuales con `/frontend-design` (panel del canvas dentro del marco CRT, HUD con Líneas, 390 px) y verificación completa de los criterios de aceptación en el navegador, más `npm run build`. Eliminar filas de prueba.

## Criterios de aceptación

- [ ] `npm run build`, `npm run lint` y `npx tsc --noEmit` terminan sin errores ni warnings nuevos.
- [ ] `games` contiene `tetris` además de `asteroids`, y `tetris` no está en `GAMES` de `lib/data.ts`; `get_advisors` sin avisos de seguridad nuevos.
- [ ] `submit_score` con datos válidos inserta una fila y rechaza juego inexistente, nombre de 2 o 21 caracteres, minúsculas, símbolos, espacios dobles o en los extremos, score negativo y score mayor que `500000`; un `insert` directo con la clave publishable falla.
- [ ] `/juegos` lista 10 juegos con TETRIS (portada propia) entre ellos, y el filtro PUZZLE incluye TETRIS y CAÍDA como tarjetas distintas con portadas distintas; Inicio sigue mostrando 6 juegos, con ASTEROIDES y TETRIS entre ellos.
- [ ] `/juegos/tetris` y `/juegos/tetris/jugar` cargan; `/juegos/rocas/jugar` y `/juegos/caida/jugar` siguen mostrando el mock con la arena CSS; `/juegos/inexistente` devuelve 404; `asteroids` sigue idéntico (sigue mostrando Vidas).
- [ ] Al entrar en `/juegos/tetris/jugar` se ve un tablero vacío de 10×20 con una pieza en la fila superior, su pieza fantasma, la caja NEXT con la siguiente pieza y el panel con SCORE 0, LINES 0 y LEVEL 1.
- [ ] `←` y `→` mueven la pieza una columna sin atravesar las paredes ni los bloques fijados; `↑` y `X` la rotan en sentido horario y, si choca, la desplazan 1 o 2 columnas (kicks `0, −1, +1, −2, +2`) o descartan el giro.
- [ ] `↓` baja la pieza una fila y suma 1 punto; si no puede bajar, la fija sin sumar puntos. `Espacio` la deja caer hasta la pieza fantasma, suma 2 puntos por fila recorrida y la fija al instante.
- [ ] Con nivel 1, limpiar 1, 2, 3 y 4 líneas de una vez suma 100, 300, 500 y 800 puntos; con nivel 2 los mismos valores se duplican. La puntuación usa el nivel anterior a la subida que provoque esa misma limpieza.
- [ ] El nivel es `floor(líneas / 10) + 1`: tras 10 líneas el nivel es 2 y el intervalo de caída pasa de 1000 ms a 910 ms; el intervalo es `max(100, 1000 − (nivel − 1) × 90)` ms (190 ms en el nivel 10, 100 ms desde el nivel 11).
- [ ] Aparecen las 8 piezas, incluida la N (anillo de 3×3 con hueco abajo en el centro), y cada tipo conserva su color de la paleta del original.
- [ ] La partida termina cuando la pieza nueva colisiona al aparecer: se abre el modal "FIN DEL JUEGO" una sola vez con la puntuación real, sin overlay "GAME OVER" en el canvas, y ninguna tecla reinicia la partida.
- [ ] La tecla `P` no hace nada (la pausa es el botón PAUSA); en la página no hay botón de tema ni se escribe nada en `localStorage`.
- [ ] El HUD de la plataforma (Puntuación, Líneas, Nivel) coincide en todo momento con SCORE, LINES y LEVEL del panel del canvas, no aparece "Vidas" en Tetris y la página no hace scroll con las flechas ni con Espacio.
- [ ] PAUSA congela la caída y el acumulador de tiempo; REANUDAR continúa sin que la pieza salte de fila; FIN abre el modal con la puntuación actual y detiene el juego; JUGAR DE NUEVO empieza con tablero vacío, score 0, líneas 0 y nivel 1.
- [ ] En el campo de nombre del modal se pueden escribir espacios y las flechas y Espacio no mueven piezas ni hacen `preventDefault` sobre el input.
- [ ] Con un nombre válido (3 a 20 caracteres), "GUARDAR PUNTUACIÓN" muestra "PUNTUACIÓN GUARDADA" solo después de que la Server Action responde `ok`, y existe una fila en `scores` con ese nombre y la puntuación del HUD.
- [ ] La puntuación aparece ordenada en el Top 10 de `/juegos/tetris`, en la pestaña de Tetris en `/salon` y en "Recientes" del Home sin reiniciar el servidor; `plays` aumenta en 1 y `best` refleja la mejor.
- [ ] Con `scores` vacía para `tetris` hay estado vacío y `best`/`plays` muestran 0.
- [ ] Un nombre inválido muestra error y no llama a la Server Action; pulsar guardar dos veces seguidas inserta una sola fila; si la acción falla se muestra error con reintento y no se pierde la puntuación.
- [ ] Salir y volver, o Strict Mode, no deja bucles ni listeners duplicados: la pieza no cae al doble de velocidad y cada pulsación mueve una sola columna.
- [ ] A 390 px no hay scroll horizontal y el canvas conserva su proporción 4:3 sin deformarse, con el tablero y el panel legibles.
- [ ] La consola no muestra errores ni warnings de hidratación en `/`, `/juegos`, `/juegos/tetris`, `/juegos/tetris/jugar` y `/salon`.
- [ ] No hay claves `secret` ni `service_role` en el repositorio ni en los bundles, y no quedan filas de prueba en `scores`.

## Decisiones

- **Sí:** juego nuevo e independiente `tetris` / "TETRIS" (PUZZLE, verde), separado de `caida`. Cada juego es una entrada propia aunque se parezcan.
- **No:** reutilizar ni modificar el mock `caida` ni su portada `.cover-tetro`.
- **Sí:** color verde: `caida` es magenta y `asteroids` cyan, así las tres tarjetas se distinguen en `/juegos`.
- **Sí:** el juego vive en la tabla `games` (seed por migración versionada con `supabase db push`), no en `lib/data.ts`.
- **Sí:** motor TypeScript propio con callbacks hacia React, para que el HUD, la pausa y el modal de la plataforma lean el estado real.
- **No:** `iframe` con el HTML original.
- **Sí:** registro genérico de juegos (`lib/games/registry.ts`) en lugar de ramificar por `game.id` en `GamePlayer`. Con este segundo juego real deja de ser abstracción prematura, como anticipó el SPEC 05.
- **Sí:** jugabilidad idéntica al original; solo cambia lo necesario para convivir con la plataforma.
- **Sí:** se mantiene la pieza N (tuerca): `game.js` genera 8 tipos aunque el README hable de 7, y `game.js` es la fuente de verdad.
- **Sí:** `max_score` = 500000, apoyado en el cálculo de scoring por nivel; limita el abuso sin eliminarlo.
- **Sí:** escritura solo vía `submit_score` desde `submitScoreAction`.
- **Sí:** canvas lógico 800×600 con el tablero a la izquierda y un panel interno (SCORE, LINES, LEVEL, NEXT, controles) a la derecha. Encaja en `.crt-screen` (4:3) sin tocar el marco común ni el contrato del motor, y no necesita un segundo canvas para NEXT.
- **No:** canvas vertical 300×600 con franjas negras (obligaría a un segundo canvas o panel React para NEXT) ni cambiar `.crt-screen` a proporción vertical (afectaría a todos los juegos).
- **Sí:** el HUD de plataforma muestra **Líneas** en lugar de **Vidas** cuando el registro declara `stat: "lines"`; el snapshot de Tetris emite `lines` y no `lives`. Un `lives: 0` fijo mostraría "—" sin aportar información.
- **No:** ocultar la estadística ni dejar "Vidas —" en Tetris.
- **Sí:** tema oscuro fijo con los colores del original. El tema claro y su `localStorage` quedan fuera: la plataforma ya define su propio aspecto.
- **No:** `localStorage` ni controles táctiles en este spec.
- **Sí:** la pausa de la plataforma sustituye a la tecla `P` del original.
- **Sí:** `preventDefault` también en `↑`, `↓`, `←`, `→` (el original solo lo hacía en Espacio) porque dentro de una página con scroll las flechas desplazarían la vista.
- **Sí:** al llegar a game over por una pulsación de teclado, se llama a `notify()` y luego a `onGameOver` en la misma ruta, para que el HUD y el modal muestren la puntuación final correcta.

## Riesgos

| Riesgo                                                                                    | Mitigación                                                                                                                      |
| ----------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| Fuga del bucle `requestAnimationFrame` o de listeners al navegar o en Strict Mode         | `destroy()` cancela rAF y quita listeners; criterios de remontar y Strict Mode                                                  |
| `preventDefault` rompe el campo de nombre del modal                                       | El motor solo bloquea teclas mientras está activo y el foco no está en un `input`; `stop()` al terminar                         |
| Re-renders de React por frame                                                             | `onChange` solo cuando cambia score, líneas o nivel; el dibujo vive fuera de React                                              |
| Puntuaciones falsificadas desde el navegador                                              | `max_score`, CHECKs y función única de escritura; anti-trampas en otro spec                                                     |
| Refactor del registro rompe Asteroides                                                    | Paso 0 aislado y verificado antes de añadir el juego nuevo                                                                      |
| El game over ocurre dentro de un `keydown` (Espacio o `↓`) y se emite dos veces o ninguna | Función única de fin de partida protegida por un indicador `gameOverSent`; criterio de modal una sola vez                       |
| Espacio mantenido pulsado repite hard drops y abre el modal con teclas aún pulsadas       | `stop()` limpia las teclas y el motor ignora el teclado una vez parado                                                          |
| Las piezas comparten matrices y una rotación muta la plantilla de `PIECES`                | `randomPiece` copia cada fila al crear la pieza, como el original; no se rota nunca `PIECES` directamente                       |
| El panel interno queda ilegible a 390 px (texto pequeño en un canvas escalado)            | Tamaños de fuente pensados para el escalado en el paso 7 con `/frontend-design`; el HUD de plataforma duplica los valores clave |
| Scanlines y viñeta CRT tapan el tablero o la cuadrícula tenue (`#22222e`)                 | Revisar contraste y apilado de `.crt-screen::before/::after` en el paso 7                                                       |

## Qué **no** está en este spec

- Controles táctiles.
- Auth, anti-trampas, rate limiting y filtros de periodo.
- Borrado o reemplazo de mocks (`caida` y su portada `.cover-tetro` siguen igual).
- Tema claro, sonido y `localStorage`.
- Mecánicas nuevas: hold, 7-bag, SRS, T-spin, selector de nivel, modos.
- Tests automatizados.

Cada uno de estos puntos, si se aborda, va en su propio spec.
