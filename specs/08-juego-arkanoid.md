# SPEC 08 — Juego real: ARKANOID

> **Status:** Aprobado
> **Depends on:** SPEC 05, SPEC 06, SPEC 07
> **Date:** 2026-11-29
> **Objective:** Portar el juego de `references/started-games/04-arkanoid` a un motor TypeScript con canvas, registrarlo como `arkanoid` en la tabla `games` de Supabase e integrarlo en `GamePlayer` con su leaderboard real.

## Por qué existe este spec

Arkanoid ya existe como un proyecto aparte: `game.js` (269 líneas), `levels.js` con 5 niveles y `assets/spritesheet.js`, todo vanilla JS sobre un canvas de 800×600, con un spritesheet PNG (559×337) y dos efectos de sonido mp3. Es el tercer juego real tras Asteroides y Tetris, así que este spec lo integra como un juego nuevo e independiente, con la receta de SPEC 05 (motor + canvas), SPEC 06 (tabla `games` + `submit_score`) y el registro genérico de SPEC 07. El mock `bloque-buster` ("BLOQUE BUSTER", ARCADE, `cover-bricks`) se parece, pero es otra entrada del catálogo y **no se toca**.

Es el primer juego real con **assets** (sprites y sonido), con **ratón** sobre el canvas y con **final de victoria**: al limpiar el nivel 5 la partida termina igual que al perder la última vida, y ambos finales abren el modal "FIN DEL JUEGO" de la plataforma. Encaja sin huecos en el contrato: tiene 3 vidas y 5 niveles, así que usa `stat: "lives"` y el HUD de plataforma no cambia.

Por regla de `CLAUDE.md`, cualquier UI nueva (portada, ajustes de la pantalla CRT) se diseña con `/frontend-design`.

## Alcance

**Dentro:**

- Migración `supabase/migrations/20261129180000_seed_game_arkanoid.sql` con el `insert` de `arkanoid` en `public.games` (tablas, vista, RPC y RLS ya existen por SPEC 06).
- Portada `.cover-arkanoid` en `app/globals.css`, distinta de `.cover-bricks` y del resto.
- Assets del original copiados a `public/games/arkanoid/`: `spritesheet-breakout.png`, `sounds/ball-bounce.mp3` y `sounds/break-sound.mp3`.
- Motor en `lib/games/arkanoid/` (`types.ts`, `entities.ts`, `engine.ts`): port a TypeScript de `game.js`, `levels.js` y `spritesheet.js` sin globales ni acceso a `document` a nivel de módulo.
- API del motor: `createArkanoidGame(canvas, callbacks)` devuelve `{ pause(), resume(), restart(), stop(), destroy() }`.
- Componente de cliente `components/games/arkanoid-canvas.tsx`.
- Registro de `arkanoid` en `lib/games/registry.ts` con `stat: "lives"`. `GamePlayer` ya lee el registro, así que no necesita ramas nuevas por id.
- Reinicio del estado de partida en `GamePlayer` al salir de la página: con `cacheComponents` Next oculta la página con `<Activity>` y conserva su estado de React, pero al volver el canvas crea un motor nuevo. Un `useLayoutEffect` con cleanup resetea puntuación, vidas, líneas, nivel, pausa, modal, nombre y estado de guardado al ocultarse (patrón de `node_modules/next/dist/docs/01-app/02-guides/preserving-ui-state.md`). Aplica a todos los juegos registrados.
- Integración en `GamePlayer` (vía registro): canvas en `.crt-screen`, HUD de plataforma sincronizado por callbacks (Puntuación, Vidas, Nivel), PAUSA/REANUDAR/FIN/JUGAR DE NUEVO controlan el motor, modal "FIN DEL JUEGO" con la puntuación real y guardado real con `submitScoreAction`.
- Leaderboard real (Top 10) en `/juegos/arkanoid`, pestaña de `/salon` y bloques del Home, sin cambios de código en esas páginas (ya leen de Supabase).
- Controles del original: ratón (la paleta sigue al puntero sobre el canvas) y `←`/`→` (400 px/s). Las teclas `P` y `Escape` y el clic del selector de nivel se eliminan: la pausa es la de la plataforma.
- Se conservan del original: los 5 niveles (`LEVELS`), la velocidad creciente de la bola por nivel, las explosiones de 4 frames al romper un bloque, los dos sonidos y el HUD interno del canvas (Score, Nivel, bolas de vida).
- Sonido: los `Audio` se crean dentro de la factory, se atrapa el rechazo de `play()` por política de autoplay y no se emite sonido en pausa, tras `stop()` ni tras `destroy()`.

| Elemento                               | Cambio                                                                            |
| -------------------------------------- | --------------------------------------------------------------------------------- |
| `supabase/migrations/`                 | Nueva migración seed de `arkanoid`                                                |
| `app/globals.css`                      | Añade `.cover-arkanoid`                                                           |
| `public/games/arkanoid/`               | Nuevo: spritesheet y 2 sonidos                                                    |
| `lib/games/arkanoid/`                  | Nuevo motor                                                                       |
| `components/games/arkanoid-canvas.tsx` | Nuevo                                                                             |
| `lib/games/registry.ts`                | Registra `arkanoid` con `stat: "lives"`                                           |
| `components/game-player.tsx`           | Reinicia su estado al ocultarse la página (`useLayoutEffect`); ya lee el registro |
| `lib/data.ts`                          | Sin cambios (el juego vive en Supabase)                                           |
| Juegos mock (incluido `bloque-buster`) | Sin cambios                                                                       |

**Fuera de alcance (para specs futuros):**

- Controles táctiles.
- Auth, anti-trampas, rate limiting y filtros de periodo.
- Borrar o reemplazar el mock `bloque-buster` ni su portada `.cover-bricks`.
- Selector de nivel del overlay de pausa, overlay de pausa del canvas, overlay `GAME OVER` y overlay `¡Completaste el juego!`.
- Mecánicas nuevas: power-ups, bloques resistentes, ángulo de rebote según el punto de impacto en la paleta, más niveles, ajuste de volumen o silenciar.
- Tests automatizados.

## Modelo de datos

Seed (único cambio de base de datos). `max_score` = `5000` (el original da 10 puntos por bloque y hay 208 bloques en los 5 niveles: 60 + 40 + 30 + 39 + 39, así que el máximo real es 2.080; con ×2,4 de holgura quedan 5.000).

```sql
insert into public.games (id, title, short, long, cat, cover, color, max_score, sort_order)
values (
  'arkanoid', 'ARKANOID',
  'Rebota la bola y derriba los muros de ladrillos.',
  'Mueve la paleta con el ratón o las flechas y rebota la bola contra cinco muros de bloques de colores. Cada bloque vale 10 puntos, tienes 3 vidas y la bola acelera con cada nivel. ¿Podrás limpiar los 5 niveles?',
  'ARCADE', 'cover-arkanoid', 'magenta', 5000, 2
);
```

`sort_order` = 2: Supabase tiene hoy `asteroids` (0) y `tetris` (1). Se vuelve a comprobar al implementar.

Tipos del motor en `lib/games/arkanoid/types.ts`:

```ts
export type ArkanoidSnapshot = {
	score: number;
	lives: number; // 0..3
	level: number; // 1..5
};

export type ArkanoidCallbacks = {
	// Solo se llama cuando cambia score, vidas o nivel (no en cada frame).
	onChange: (snapshot: ArkanoidSnapshot) => void;
	// Una sola vez por partida: al perder la última vida o al limpiar el nivel 5.
	onGameOver: (snapshot: ArkanoidSnapshot) => void;
};

export type ArkanoidGame = {
	pause(): void;
	resume(): void;
	restart(): void; // nueva partida: 3 vidas, nivel 1, score 0
	stop(): void; // detiene la simulación, suelta las teclas y silencia (FIN, modal abierto)
	destroy(): void; // cancela rAF y quita todos los listeners
};
```

Datos del original que se portan con valores idénticos (`entities.ts`):

```ts
// Constantes de game.js
const PADDLE_SPEED = 400; // px/s
const BLOCK_COLS = 10,
	BLOCK_ROWS = 6,
	BLOCK_W = 64,
	BLOCK_H = 24;
const BLOCKS_ORIGIN_X = (800 - BLOCK_COLS * BLOCK_W) / 2; // 80
const BLOCKS_ORIGIN_Y = 80;
const BASE_BALL_VX = 200,
	BASE_BALL_VY = -300; // × speed del nivel
// paddle { w: 81, h: 14, y: 560 }  ball { w: 16, h: 16 }
// LEVELS: speed 1.00, 1.10, 1.21, 1.33, 1.46 y los 5 patrones de levels.js
// EXPLOSION_DURATION = 150 ms; SPRITES y EXPLOSION_FRAMES de spritesheet.js
```

Estructura de archivos:

```text
lib/games/arkanoid/
  types.ts
  entities.ts
  engine.ts
components/games/
  arkanoid-canvas.tsx
public/games/arkanoid/
  spritesheet-breakout.png
  sounds/ball-bounce.mp3
  sounds/break-sound.mp3
```

Convenciones:

- Dimensiones lógicas fijas 800×600 (4:3, igual que `.crt-screen`); el canvas se escala por CSS.
- Todo el estado vive en la instancia del motor; la `Image` y los `Audio` se crean dentro de `createArkanoidGame`. El motor no importa React ni `next/*`.
- El motor no simula ni dibuja sprites hasta que el spritesheet carga; si la carga falla, registra un error en consola y queda inerte.
- Teclado en `window` y ratón en el canvas, registrados al crear el motor y retirados en `destroy()`.
- El ratón convierte coordenadas con `getBoundingClientRect` y la escala `canvas.width / rect.width`.
- `preventDefault` en `ArrowLeft` y `ArrowRight` solo con el motor activo y el foco fuera de `input`/`textarea`.
- La escritura de puntuaciones es solo por `submit_score` vía `submitScoreAction`; no se añaden claves `secret`/`service_role`.

## Plan de implementación

Antes de empezar, leer en `node_modules/next/dist/docs/01-app` las guías de componentes de cliente, `"use cache"`/`cacheTag`, `generateStaticParams` con `cacheComponents` y la de archivos estáticos en `public/`, como exige `AGENTS.md`. Leer `references/started-games/04-arkanoid/game.js`, `levels.js` y `assets/spritesheet.js` completos: son la fuente de verdad de la jugabilidad. `lib/games/registry.ts` ya existe, así que no hay paso 0: el juego solo se registra.

1. Crear la migración seed `20261129180000_seed_game_arkanoid.sql` y aplicarla con `supabase db push`. Verificar con SQL: `select` en `games` devuelve `arkanoid` además de `asteroids` y `tetris`, `submit_score('arkanoid', 'TEST ABC', 10)` inserta, y se rechazan nombre de 2 o 21 caracteres, minúsculas, score negativo y score mayor que `5000`. Borrar las filas de prueba. `get_advisors` sin avisos nuevos.
2. Con `/frontend-design`, crear `.cover-arkanoid` en `app/globals.css`, distinta de todas las existentes (en especial de `.cover-bricks`). Verificar en `/juegos` y `/juegos/arkanoid` que se ve la tarjeta y que cargan `/juegos/arkanoid` y `/juegos/inexistente` (404).
3. Copiar el spritesheet y los dos sonidos a `public/games/arkanoid/`. Crear `lib/games/arkanoid/types.ts` y `entities.ts`: portar las constantes de `game.js`, `LEVELS` (los 5 patrones, con la misma generación de bloques), `SPRITES`, `EXPLOSION_FRAMES`, `EXPLOSION_DURATION` y las funciones de dibujo de sprite y de frame, con valores idénticos y recibiendo el contexto 2D y la imagen como parámetros. Verificar con `npx tsc --noEmit`, y que `/games/arkanoid/spritesheet-breakout.png` responde en el navegador.
4. Crear `lib/games/arkanoid/engine.ts` con `createArkanoidGame`: carga del spritesheet, bucle `requestAnimationFrame` con `dt` limitado a 50 ms, `update`/`draw` fieles al original (paleta, rebotes en paredes y paleta, colisión AABB con un bloque por frame, explosiones, pérdida de bola, `loadLevel`), HUD interno y la API del contrato. Cambios respecto al original: (a) sin overlay `GAME OVER` ni `¡Completaste el juego!`; al perder la última vida o al romper el último bloque del nivel 5 se llama a `notify()` y luego a `onGameOver` una sola vez, y el motor deja de simular de inmediato (sin aplicar la pérdida de bola de ese mismo frame); (b) sin pausa propia, sin `P`/`Escape`, sin selector de nivel y sin listener de `click`; (c) `onChange` solo si cambió score, vidas o nivel; (d) `preventDefault` solo con el motor activo y foco fuera de `input`; (e) `pause` congela simulación, explosiones y teclas pulsadas, y `resume` no provoca salto de `dt`; el ratón solo mueve la paleta con el motor en marcha; (f) `stop()` y `destroy()` suspenden los sonidos en curso y los `Audio` se crean dentro de la factory con `play()` capturado; (g) listeners de teclado en `window` en lugar de `document`. Verificar con `npx tsc --noEmit` y `npm run lint`.
5. Crear `components/games/arkanoid-canvas.tsx` siguiendo `components/games/tetris-canvas.tsx`, con `GameCanvasProps`. Verificar con `npx tsc --noEmit`.
6. Registrar `arkanoid` en `GAME_REGISTRY` con `stat: "lives"`. Verificar jugando en `/juegos/arkanoid/jugar`: HUD de plataforma sincronizado, PAUSA/REANUDAR/FIN/JUGAR DE NUEVO, modal y guardado real; y que Asteroides y Tetris siguen como antes. Verificar también saliendo y volviendo con navegación interna (sin recargar la página), no solo con `page.goto`: si queda el modal o el estado de la partida anterior, hacer que `GamePlayer` reinicie su estado al ocultarse la página.
7. Ajustes visuales con `/frontend-design` (canvas dentro del marco CRT, 390 px) y verificación completa de los criterios de aceptación en el navegador, más `npm run build`. Eliminar filas de prueba.

## Criterios de aceptación

- [ ] `npm run build`, `npm run lint` y `npx tsc --noEmit` terminan sin errores ni warnings nuevos.
- [ ] `games` contiene `arkanoid` además de `asteroids` y `tetris`, y `arkanoid` no está en `GAMES` de `lib/data.ts`; `get_advisors` sin avisos de seguridad nuevos.
- [ ] `submit_score` con datos válidos inserta una fila y rechaza juego inexistente, nombre de 2 o 21 caracteres, minúsculas, símbolos, espacios dobles o en los extremos, score negativo y score mayor que `5000`; un `insert` directo con la clave publishable falla.
- [ ] `/juegos` lista 11 juegos con ARKANOID (portada propia) entre ellos, y el filtro ARCADE incluye ARKANOID y BLOQUE BUSTER como tarjetas distintas con portadas distintas; Inicio sigue mostrando 6 juegos, con ARKANOID entre ellos.
- [ ] `/juegos/arkanoid` y `/juegos/arkanoid/jugar` cargan; `/juegos/bloque-buster/jugar` sigue mostrando el mock con la arena CSS; `/juegos/inexistente` devuelve 404; `asteroids` y `tetris` siguen idénticos.
- [ ] Al entrar en `/juegos/arkanoid/jugar` se ve el nivel 1 (parrilla de 10×6 = 60 bloques en 6 colores), la paleta centrada, la bola sobre la paleta y el HUD interno con Score 0, Nivel 1 y 3 bolas; el HUD de plataforma muestra Puntuación 0, Vidas ♥ ♥ ♥ y Nivel 01.
- [ ] La paleta sigue al ratón sobre el canvas, también con el canvas escalado por CSS (el centro de la paleta queda bajo el puntero), y no sale de 0 ni de 800 − 81 px; `←` y `→` la mueven a 400 px/s y la página no hace scroll con ellas.
- [ ] Romper un bloque suma exactamente 10 puntos, invierte la velocidad vertical de la bola, reproduce una animación de 4 frames de 150 ms y suena `break-sound.mp3`; en un mismo frame se rompe como máximo un bloque.
- [ ] La bola rebota en las paredes izquierda, derecha y superior y en la paleta (siempre hacia arriba), con sonido `ball-bounce.mp3`; los sonidos no suenan en pausa ni tras `FIN`.
- [ ] Los 5 niveles tienen 60, 40, 30, 39 y 39 bloques con los patrones del original (parrilla, pirámide, ajedrez, filas con huecos, marco con cruz) y la bola arranca con velocidad (200, −300), (220, −330), (242, −363), (266, −399) y (292, −438) px/s.
- [ ] Al romper el último bloque de un nivel del 1 al 4 el nivel sube en uno, se carga el siguiente con la bola sobre la paleta, la puntuación y las vidas se conservan y el HUD de plataforma muestra el nuevo nivel en el mismo frame.
- [ ] Si la bola cae por debajo del canvas se resta una vida y la bola vuelve a la paleta con la velocidad del nivel actual; con 3 bolas perdidas se abre el modal "FIN DEL JUEGO" una sola vez con la puntuación real.
- [ ] Al romper el último bloque del nivel 5 se abre el modal "FIN DEL JUEGO" una sola vez con la puntuación real (máximo 2.080), sin overlay `¡Completaste el juego!` en el canvas, y el motor deja de simular.
- [ ] No hay overlay `GAME OVER` en el canvas, `P` y `Escape` no hacen nada, y hacer clic sobre el canvas no cambia de nivel ni de estado.
- [ ] El HUD de la plataforma (Puntuación, Vidas, Nivel) coincide en todo momento con Score, bolas y Nivel del HUD interno del canvas.
- [ ] PAUSA congela bola, paleta, explosiones y sonidos, y el ratón no mueve la paleta mientras está en pausa; REANUDAR continúa sin que la bola salte; FIN abre el modal con la puntuación actual y detiene el juego; JUGAR DE NUEVO empieza con score 0, 3 vidas, nivel 1 y el nivel 1 completo.
- [ ] Al terminar la partida se abre el modal "FIN DEL JUEGO" con la puntuación real; en el campo de nombre se pueden escribir espacios y las flechas no mueven la paleta ni hacen `preventDefault` sobre el input.
- [ ] Con un nombre válido (3 a 20 caracteres), "GUARDAR PUNTUACIÓN" muestra "PUNTUACIÓN GUARDADA" solo después de que la Server Action responde `ok`, y existe una fila en `scores` con ese nombre y la puntuación del HUD.
- [ ] La puntuación aparece ordenada en el Top 10 de `/juegos/arkanoid`, en la pestaña de Arkanoid en `/salon` y en "Recientes" del Home sin reiniciar el servidor; `plays` aumenta en 1 y `best` refleja la mejor.
- [ ] Con `scores` vacía para `arkanoid` hay estado vacío y `best`/`plays` muestran 0.
- [ ] Un nombre inválido muestra error y no llama a la Server Action; pulsar guardar dos veces seguidas inserta una sola fila; si la acción falla se muestra error con reintento y no se pierde la puntuación.
- [ ] Salir y volver, o Strict Mode, no deja bucles, listeners ni sonidos duplicados: la bola no va al doble de velocidad y cada rotura suena una sola vez.
- [ ] Salir de `/juegos/arkanoid/jugar` con SALIR o VOLVER AL VAULT y volver a entrar con navegación interna (desde la biblioteca o el detalle, sin recargar la página) muestra una partida nueva: sin modal "FIN DEL JUEGO", sin "PUNTUACIÓN GUARDADA", con el campo de nombre vacío, HUD con Puntuación 0, Vidas ♥ ♥ ♥ y Nivel 01, botón PAUSA sin overlay "EN PAUSA", y el motor corriendo. Se cumple también si se salió con la partida terminada y guardada, o en pausa, y lo mismo en `asteroids` y `tetris`.
- [ ] La consola no muestra errores ni warnings de hidratación en `/`, `/juegos`, `/juegos/arkanoid`, `/juegos/arkanoid/jugar` y `/salon`, y no hay errores 404 al cargar el spritesheet ni los sonidos.
- [ ] A 390 px no hay scroll horizontal y el canvas conserva su proporción 4:3 sin deformarse.
- [ ] No hay claves `secret` ni `service_role` en el repositorio ni en los bundles, y no quedan filas de prueba en `scores`.

## Decisiones

- **Sí:** juego nuevo e independiente `arkanoid` / "ARKANOID" (ARCADE, magenta), separado de `bloque-buster`. Cada juego es una entrada propia aunque se parezcan.
- **No:** reutilizar ni modificar el mock `bloque-buster` ni su portada `.cover-bricks`.
- **Sí:** color magenta: `asteroids` es cyan, `tetris` es verde y `bloque-buster` es cyan, así las tarjetas se distinguen en `/juegos`.
- **Sí:** el juego vive en la tabla `games` (seed por migración versionada con `supabase db push`), no en `lib/data.ts`.
- **Sí:** motor TypeScript propio con callbacks hacia React, para que el HUD, la pausa y el modal de la plataforma lean el estado real.
- **No:** `iframe` con el HTML original.
- **Sí:** usar el registro genérico existente (`lib/games/registry.ts`): solo se añade una entrada y `GamePlayer` no necesita ramas nuevas por id. Por eso el plan no lleva paso 0.
- **Sí:** jugabilidad idéntica al original; solo cambia lo necesario para convivir con la plataforma.
- **Sí:** `max_score` = 5000, apoyado en el cálculo de 208 bloques × 10 puntos = 2.080 de máximo real; limita el abuso sin eliminarlo.
- **Sí:** escritura solo vía `submit_score` desde `submitScoreAction`.
- **Sí:** `lives` y `level` del snapshot son los reales del juego (3→0 y 1→5), con `stat: "lives"`. No hace falta HUD nuevo.
- **Sí:** la victoria del nivel 5 dispara `onGameOver` igual que perder la última vida, y se emite con las vidas que queden. Modal único para ambos finales, como pide el flujo de plataforma.
- **No:** overlay de victoria o de derrota en el canvas, ni bonus por vidas restantes: cambiaría la puntuación respecto al original.
- **Sí:** la pausa de la plataforma sustituye a `P`/`Escape` y al overlay con selector de nivel.
- **No:** conservar el selector de nivel (es una herramienta de depuración del original y permitiría saltar niveles antes de guardar la puntuación).
- **Sí:** se mantiene el sonido del original. Los `Audio` se crean dentro de la factory, `play()` se atrapa (la política de autoplay puede rechazarlo) y se silencian en `stop()`/`destroy()`.
- **No:** control de volumen ni botón de silencio en este spec.
- **Sí:** el ratón solo mueve la paleta con el motor en marcha (el original la movía también en pausa).
- **Sí:** `preventDefault` solo en `←`/`→`, las únicas teclas del juego.
- **Sí:** spritesheet y sonidos servidos desde `public/games/arkanoid/` como archivos estáticos, sin importarlos desde el bundle.
- **No:** `localStorage` ni controles táctiles en este spec.
- **Sí:** `GamePlayer` reinicia el estado de la partida al ocultarse la página, con un `useLayoutEffect` cuyo cleanup resetea los estados. Es el patrón que recomienda la guía de Next para estado transitorio (diálogos y mensajes de estado), y el cleanup se ejecuta justo antes de ocultarse, sin parpadeo de estado antiguo.
- **No:** `<Fragment key={bfcacheId}>` alrededor de `GamePlayer`: la guía lo describe como herramienta de migración y prefiere resets por patrón.
- **No:** dejar que la página conserve la partida anterior. El motor no puede conservarse (sus efectos se limpian al ocultar y se recrea al volver), así que mantener el estado de React solo produce un modal y un HUD que no corresponden a la partida en curso.
- **Revisión (2026-11-29): reinicio al ocultarse.** La primera implementación dejaba `components/game-player.tsx` sin cambios y no detectó el fallo, porque la verificación cargaba cada página con `page.goto`. Al volver a jugar con navegación interna aparecía el modal "FIN DEL JUEGO" (con "PUNTUACIÓN GUARDADA" si se había guardado) sobre una partida nueva que seguía corriendo detrás. El fallo era latente también en `asteroids` y `tetris`, porque `GamePlayer` es compartido. Se corrige en `GamePlayer` (26 líneas) y se añaden el criterio de aceptación y el riesgo correspondientes.

## Riesgos

| Riesgo                                                                                     | Mitigación                                                                                                                      |
| ------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------- |
| Fuga del bucle `requestAnimationFrame` o de listeners al navegar o en Strict Mode          | `destroy()` cancela rAF y quita listeners; criterios de remontar y Strict Mode                                                  |
| `preventDefault` rompe el campo de nombre del modal                                        | El motor solo bloquea teclas mientras está activo y el foco no está en un `input`; `stop()` al terminar                         |
| Re-renders de React por frame                                                              | `onChange` solo cuando cambia score, vidas o nivel; el dibujo vive fuera de React                                               |
| Puntuaciones falsificadas desde el navegador                                               | `max_score`, CHECKs y función única de escritura; anti-trampas en otro spec                                                     |
| `play()` rechazado por la política de autoplay o sonidos que siguen sonando tras salir     | `play()` se captura con `catch`; `stop()` y `destroy()` suspenden los sonidos en curso; criterio de sonidos sin duplicar        |
| Spritesheet aún sin cargar cuando arranca el motor, o carga fallida                        | El motor no simula ni dibuja sprites hasta `onload`; si falla, registra el error y queda inerte; criterio de sin 404            |
| El game over por victoria y la pérdida de bola ocurren en el mismo frame                   | Tras el último bloque del nivel 5 el motor corta el `update`, llama a `notify()` y a `onGameOver` una sola vez (`gameOverSent`) |
| Coordenadas del ratón incorrectas con el canvas escalado por CSS (marco CRT, 390 px)       | Conversión con `getBoundingClientRect` y escala `canvas.width / rect.width`; criterio con el canvas escalado                    |
| El `dt` sin límite del original hace que la bola atraviese bloques tras una pestaña oculta | `dt` limitado a 50 ms; `resume` reinicia la marca de tiempo                                                                     |
| Scanlines y viñeta CRT tapan la bola (16×16) o los bloques                                 | Revisar apilado de `.crt-screen::before/::after` y contraste en el paso 7                                                       |
| `<Activity>` conserva el estado de `GamePlayer` al salir y el motor se recrea al volver (modal de la partida anterior sobre una partida nueva) | `useLayoutEffect` con cleanup que reinicia el estado al ocultarse; criterio de salir y volver con navegación interna; probar con navegación interna y no solo con recarga |

## Qué **no** está en este spec

- Controles táctiles.
- Auth, anti-trampas, rate limiting y filtros de periodo.
- Borrado o reemplazo de mocks (`bloque-buster` y su portada `.cover-bricks` siguen igual).
- Selector de nivel, overlay de pausa del canvas y overlays de fin de partida.
- Power-ups, bloques resistentes, rebote según el punto de impacto, volumen o silenciar, y más niveles.
- Tests automatizados.

Cada uno de estos puntos, si se aborda, va en su propio spec.
