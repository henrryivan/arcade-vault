# Plantilla de spec de juego

Esqueleto que usa `/nuevo-juego` para generar `specs/NN-juego-<id>.md`. **No se copia literal**: el formato y las reglas de redacción mandan según `.claude/skills/spec/SKILL.md` y `template.md` y los specs de `specs/`. Esta plantilla solo aporta el contenido específico de portar un juego.

Marcadores: `<id>` slug, `<TÍTULO>` título visible, `<CAT>`, `<color>`, `<short>`, `<long>`, `<max_score>`, `<sort_order>`, `<NN>` número de spec, `<Nombre>` nombre en PascalCase para tipos (p. ej. `Tetris`), `<carpeta>` carpeta de `references/started-games`. Todos se sustituyen antes de guardar.

---

````markdown
# SPEC <NN> — Juego real: <TÍTULO>

> **Status:** Borrador
> **Depends on:** SPEC 05, SPEC 06
> **Date:** <fecha de la sesión>
> **Objective:** Portar el juego de `references/started-games/<carpeta>` a un motor TypeScript con canvas, registrarlo como `<id>` en la tabla `games` de Supabase e integrarlo en `GamePlayer` con su leaderboard real.

## Por qué existe este spec

<2–4 frases: qué es el juego, que existe como proyecto aparte (líneas de `game.js`, dependencias, tamaño del canvas) y que se integra como juego nuevo e independiente de los mocks, con la receta de SPEC 05 (motor + canvas) y SPEC 06 (tabla `games` + `submit_score`). Mencionar el mock parecido, si lo hay, y que no se toca.>

Por regla de `CLAUDE.md`, cualquier UI nueva (portada, ajustes de la pantalla CRT) se diseña con `/frontend-design`.

## Alcance

**Dentro:**

- Migración `supabase/migrations/<timestamp>_seed_game_<id>.sql` con el `insert` de `<id>` en `public.games` (tablas, vista, RPC y RLS ya existen por SPEC 06).
- Portada `.cover-<id>` en `app/globals.css`.
- Motor en `lib/games/<id>/` (`types.ts`, `entities.ts`, `engine.ts`): port a TypeScript de `game.js` sin globales ni acceso a `document` a nivel de módulo.
- API del motor: `create<Nombre>Game(canvas, callbacks)` devuelve `{ pause(), resume(), restart(), stop(), destroy() }`.
- Componente de cliente `components/games/<id>-canvas.tsx`.
- Integración en `GamePlayer`: canvas en `.crt-screen`, HUD de plataforma sincronizado por callbacks, PAUSA/REANUDAR/FIN/JUGAR DE NUEVO controlan el motor, modal "FIN DEL JUEGO" con la puntuación real y guardado real con `submitScoreAction`.
- Leaderboard real (Top 10) en `/juegos/<id>`, pestaña de `/salon` y bloques del Home, sin cambios de código en esas páginas (ya leen de Supabase).
- <controles del original, p. ej. teclado; qué se conserva del HUD interno>
- <si hay assets: carga desde `public/games/<id>/`>

| Elemento                           | Cambio                                       |
| ---------------------------------- | -------------------------------------------- |
| `supabase/migrations/`             | Nueva migración seed de `<id>`               |
| `app/globals.css`                  | Añade `.cover-<id>`                          |
| `lib/games/<id>/`                  | Nuevo motor                                  |
| `components/games/<id>-canvas.tsx` | Nuevo                                        |
| `lib/games/registry.ts`            | <Nuevo y migra `asteroids`                   | Registra `<id>`>         |
| `components/game-player.tsx`       | <Pasa de ramificar por id a leer el registro | Sin ramas nuevas por id> |
| `lib/data.ts`                      | Sin cambios (el juego vive en Supabase)      |
| Juegos mock                        | Sin cambios                                  |

**Fuera de alcance (para specs futuros):**

- Controles táctiles.
- Auth, anti-trampas, rate limiting y filtros de periodo.
- Borrar o reemplazar el mock `<mock parecido>`.
- <sonido / niveles extra / modos del original si se descartan>
- Tests automatizados.

## Modelo de datos

Seed (único cambio de base de datos). `max_score` = `<max_score>` (`<cálculo en una línea: puntuación máxima realista × holgura>`).

```sql
insert into public.games (id, title, short, long, cat, cover, color, max_score, sort_order)
values (
  '<id>', '<TÍTULO>', '<short>', '<long>',
  '<CAT>', 'cover-<id>', '<color>', <max_score>, <sort_order>
);
```

Tipos del motor en `lib/games/<id>/types.ts` (contrato común a todos los juegos):

```ts
export type <Nombre>Snapshot = {
	score: number;
	lives: number; // <rango o valor fijo si el juego no tiene vidas>
	level: number; // <rango o valor fijo si el juego no tiene niveles>
};

export type <Nombre>Callbacks = {
	// Solo se llama cuando cambia score, vidas o nivel (no en cada frame).
	onChange: (snapshot: <Nombre>Snapshot) => void;
	// Una sola vez por partida.
	onGameOver: (snapshot: <Nombre>Snapshot) => void;
};

export type <Nombre>Game = {
	pause(): void;
	resume(): void;
	restart(): void; // nueva partida desde cero
	stop(): void; // detiene la simulación y suelta las teclas (FIN, modal abierto)
	destroy(): void; // cancela rAF y quita todos los listeners
};
```

Estructura de archivos:

```text
lib/games/<id>/
  types.ts
  entities.ts
  engine.ts
components/games/
  <id>-canvas.tsx
```

Convenciones:

- Dimensiones lógicas fijas <ancho>×<alto>; el canvas se escala por CSS dentro de `.crt-screen`.
- Todo el estado vive en la instancia del motor; el motor no importa React ni `next/*`.
- Listeners en `window` (o en el canvas para ratón) al crear el motor y se retiran en `destroy()`.
- `preventDefault` en las teclas del juego solo con el motor activo y el foco fuera de `input`/`textarea`.
- La escritura de puntuaciones es solo por `submit_score` vía `submitScoreAction`; no se añaden claves `secret`/`service_role`.

## Plan de implementación

Antes de empezar, leer en `node_modules/next/dist/docs/01-app` las guías de componentes de cliente, `"use cache"`/`cacheTag` y `generateStaticParams` con `cacheComponents`, como exige `AGENTS.md`. Leer `references/started-games/<carpeta>/game.js` completo: es la fuente de verdad de la jugabilidad.

0. _(Solo si `lib/games/registry.ts` no existe)_ Crear `lib/games/registry.ts` con un tipo común de handle (`pause/resume/restart/stop`) y de snapshot, y un mapa `id → componente canvas`. Migrar `asteroids` al registro y hacer que `GamePlayer` decida "juego real" por el registro en vez de `game.id === "asteroids"`; el guardado real (`submitScoreAction`, nombre de 3 a 20 caracteres, reintento, anti doble envío) pasa a aplicarse a todo juego registrado. Verificar con `npx tsc --noEmit`, `npm run lint` y que `/juegos/asteroids/jugar` y `/juegos/rocas/jugar` se comportan como antes.
1. Crear la migración seed y aplicarla con `supabase db push`. Verificar con SQL: `select` en `games` devuelve `<id>`, `submit_score('<id>', 'TEST ABC', 10)` inserta, y se rechazan nombre de 2 o 21 caracteres, minúsculas, score negativo y score mayor que `<max_score>`. Borrar las filas de prueba. `get_advisors` sin avisos nuevos.
2. Con `/frontend-design`, crear `.cover-<id>` en `app/globals.css`, distinta de todas las existentes. Verificar en `/juegos` y `/juegos/<id>` que se ve la tarjeta y que cargan `/juegos/<id>` y `/juegos/inexistente` (404).
3. Crear `lib/games/<id>/types.ts` y `entities.ts`: portar clases y constantes de `game.js` con valores idénticos, recibiendo contexto y dimensiones como parámetros. Verificar con `npx tsc --noEmit`.
4. Crear `lib/games/<id>/engine.ts` con `create<Nombre>Game`: bucle `requestAnimationFrame` con `dt` limitado, `update`/`draw` fieles al original, HUD interno, y la API del contrato. Cambios respecto al original: (a) sin overlay de fin de partida ni reinicio por tecla; `onGameOver` una sola vez; (b) `onChange` solo si cambió score, vidas o nivel; (c) `preventDefault` solo con el motor activo y foco fuera de `input`; (d) `pause` congela simulación y temporizadores y `resume` no provoca salto de `dt`. <cambios específicos del juego de la Fase 2>. Verificar con `npx tsc --noEmit` y `npm run lint`.
5. Crear `components/games/<id>-canvas.tsx` siguiendo `components/games/asteroids-canvas.tsx`. Verificar con `npx tsc --noEmit`.
6. Registrar `<id>` en `lib/games/registry.ts`. Verificar jugando en `/juegos/<id>/jugar`: HUD de plataforma sincronizado, PAUSA/REANUDAR/FIN/JUGAR DE NUEVO, modal y guardado real.
7. Ajustes visuales con `/frontend-design` (canvas en el marco CRT, 390 px) y verificación completa de los criterios de aceptación en el navegador, más `npm run build`. Eliminar filas de prueba.

## Criterios de aceptación

- [ ] `npm run build`, `npm run lint` y `npx tsc --noEmit` terminan sin errores ni warnings nuevos.
- [ ] `games` contiene `<id>` además de las filas existentes, y `<id>` no está en `GAMES` de `lib/data.ts`; `get_advisors` sin avisos de seguridad nuevos.
- [ ] `submit_score` con datos válidos inserta una fila y rechaza juego inexistente, nombre de 2 o 21 caracteres, minúsculas, símbolos, espacios dobles o en los extremos, score negativo y score mayor que `<max_score>`; un `insert` directo con la clave publishable falla.
- [ ] `/juegos` lista el juego con portada propia y el filtro `<CAT>` lo incluye; Inicio sigue mostrando 6 juegos.
- [ ] `/juegos/<id>` y `/juegos/<id>/jugar` cargan; los mocks y `/juegos/inexistente` (404) se comportan como antes; `asteroids` sigue idéntico.
- [ ] <criterios de jugabilidad con valores concretos: controles, puntos por acción, niveles, vidas, power-ups, condición de fin>
- [ ] El HUD de la plataforma (Puntuación, Vidas, Nivel) coincide en todo momento con el HUD interno del canvas, y la página no hace scroll con las teclas del juego.
- [ ] PAUSA congela simulación y temporizadores; REANUDAR continúa sin saltos; FIN abre el modal con la puntuación actual y detiene el juego; JUGAR DE NUEVO empieza con score 0.
- [ ] Al terminar la partida se abre el modal "FIN DEL JUEGO" con la puntuación real, sin overlay en el canvas; en el campo de nombre se pueden escribir espacios y las teclas del juego no actúan sobre él.
- [ ] Con un nombre válido (3 a 20 caracteres), "GUARDAR PUNTUACIÓN" muestra "PUNTUACIÓN GUARDADA" solo después de que la Server Action responde `ok`, y existe una fila en `scores` con ese nombre y la puntuación del HUD.
- [ ] La puntuación aparece ordenada en el Top 10 de `/juegos/<id>`, en la pestaña del juego en `/salon` y en "Recientes" del Home sin reiniciar el servidor; `plays` aumenta en 1 y `best` refleja la mejor.
- [ ] Con `scores` vacía para `<id>` hay estado vacío y `best`/`plays` muestran 0.
- [ ] Un nombre inválido muestra error y no llama a la Server Action; pulsar guardar dos veces seguidas inserta una sola fila; si la acción falla se muestra error con reintento y no se pierde la puntuación.
- [ ] Salir y volver, o Strict Mode, no deja bucles ni listeners duplicados (una sola instancia).
- [ ] A 390 px no hay scroll horizontal y el canvas conserva su proporción.
- [ ] La consola no muestra errores ni warnings de hidratación en `/`, `/juegos`, `/juegos/<id>`, `/juegos/<id>/jugar` y `/salon`.
- [ ] No hay claves `secret` ni `service_role` en el repositorio ni en los bundles, y no quedan filas de prueba en `scores`.

## Decisiones

- **Sí:** juego nuevo e independiente `<id>` / "<TÍTULO>", separado de <mock parecido>. Cada juego es una entrada propia aunque se parezcan.
- **No:** reutilizar ni modificar el mock ni su portada.
- **Sí:** el juego vive en la tabla `games` (seed por migración versionada con `supabase db push`), no en `lib/data.ts`.
- **Sí:** motor TypeScript propio con callbacks hacia React, para que el HUD, la pausa y el modal de la plataforma lean el estado real.
- **No:** `iframe` con el HTML original.
- **Sí:** registro genérico de juegos (`lib/games/registry.ts`) en lugar de ramificar por `game.id` en `GamePlayer`. <Con este segundo juego real deja de ser abstracción prematura.>
- **Sí:** jugabilidad idéntica al original; solo cambia lo necesario para convivir con la plataforma.
- **Sí:** escritura solo vía `submit_score` desde `submitScoreAction`; `max_score` = `<max_score>` limita el abuso sin eliminarlo.
- **No:** `localStorage` ni controles táctiles en este spec.
- <otras decisiones del juego, p. ej. qué se emite en `lives`/`level`, encaje del canvas, sonido>

## Riesgos

| Riesgo                                                                            | Mitigación                                                                                              |
| --------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| Fuga del bucle `requestAnimationFrame` o de listeners al navegar o en Strict Mode | `destroy()` cancela rAF y quita listeners; criterios de remontar y Strict Mode                          |
| `preventDefault` rompe el campo de nombre del modal                               | El motor solo bloquea teclas mientras está activo y el foco no está en un `input`; `stop()` al terminar |
| Re-renders de React por frame                                                     | `onChange` solo cuando cambia score, vidas o nivel; el dibujo vive fuera de React                       |
| Puntuaciones falsificadas desde el navegador                                      | `max_score`, CHECKs y función única de escritura; anti-trampas en otro spec                             |
| Refactor del registro rompe Asteroides                                            | Paso 0 aislado y verificado antes de añadir el juego nuevo                                              |
| <riesgo propio: assets, sonido, proporción, rendimiento>                          | <mitigación>                                                                                            |

## Qué **no** está en este spec

- Controles táctiles.
- Auth, anti-trampas, rate limiting y filtros de periodo.
- Borrado o reemplazo de mocks.
- Tests automatizados.
- <otros>

Cada uno de estos puntos, si se aborda, va en su propio spec.
````

---

## Notas para quien rellena la plantilla

- Las construcciones `<A | B>` indican alternativa: elegir una y eliminar la otra.
- Si el juego no tiene vidas o niveles, el spec debe decir explícitamente qué valor fijo emite el snapshot y cómo lo muestra el HUD (decisión de `/frontend-design`).
- Los criterios de jugabilidad salen de las reglas reales del `game.js` (puntos, velocidades, niveles); no se escriben criterios aspiracionales.
- Si el juego tiene assets, añadir a "Dentro" y al plan la carga desde `public/games/<id>/` y un criterio de que no hay errores 404 en la consola.
