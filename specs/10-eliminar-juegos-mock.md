# SPEC 10 — Eliminar los juegos mock y limpiar el proyecto

> **Status:** Implementado
> **Depends on:** SPEC 02, SPEC 06, SPEC 09
> **Date:** 2026-11-29
> **Objective:** Eliminar los 8 juegos mock de `lib/data.ts` (que no funcionan) y todo el código, CSS y textos que existían solo para sostenerlos, dejando un catálogo con únicamente los 4 juegos reales de Supabase (`asteroids`, `tetris`, `arkanoid`, `snake`).

## Por qué existe este spec

Desde SPEC 02 el catálogo mezclaba juegos reales (Supabase) con 8 mocks locales: `bloque-buster`, `caida`, `serpentina`, `gloton`, `invasores`, `rocas`, `ranaria` y `duelo-pixel`. Los mocks tienen portada y ficha, pero al jugarlos solo se ve una arena CSS decorativa con puntos falsos que suben solos, y su ranking es inventado (`seededScores`). Los specs 05 a 09 los dejaron intactos a propósito ("no se tocan", "borrar mocks" fuera de alcance); este es el spec que los borra.

Quitar los datos deja sin sentido varias ramas de código (`isReal`, `getRemoteGameIds`, la fila falsa "TU MEJOR MARCA", la arena CSS, el catálogo híbrido). Este spec las elimina todas para que el proyecto quede con un solo camino: todo juego del catálogo es real.

Los specs 01 a 09 son historia y **no se editan**, aunque mencionen los mocks.

## Alcance

**Dentro:**

- Borrar `GAMES` (los 8 mocks), `PLAYERS`, `seededScores`, `RECENT_SCORES`, `TOP_TODAY` y los tipos `RecentScore` y `TopPlayer` de `lib/data.ts`. `RECENT_SCORES` y `TOP_TODAY` ya no los usa ningún archivo.
- Eliminar `lib/data.ts`: lo que sigue vivo se mueve a `lib/types.ts` (tipos y `CATS`) y `lib/home-content.ts` (textos estáticos del Home). Se actualizan todos los imports de `@/lib/data`.
- `lib/db/games.ts`: el catálogo sale solo de Supabase. Se quitan `LOCAL_GAMES` y `getRemoteGameIds`. Si Supabase falla, `getAllGames()` registra el error y devuelve `[]` (catálogo vacío), sin romper la página.
- `getGameIds()` (usado por `generateStaticParams`) no traga el error: si Supabase falla durante `next build`, el build falla en vez de prerenderizar cero juegos.
- `app/juegos/[id]/page.tsx`: siempre Top 10 real de Supabase; se quita `isReal` y `seededScores`.
- `app/salon/page.tsx` y `components/hall-of-fame.tsx`: ranking real para todos los juegos; se quitan `isReal`, `seededScores`, la fila falsa "TU MEJOR MARCA EN …" y el uso de `useSession` que solo servía para ella.
- `components/game-player.tsx`: se quitan la arena CSS, el intervalo de puntos falsos, el nivel calculado por puntuación, el input de iniciales mock (`editedName`), el botón mock de "GUARDAR PUNTUACIÓN" y la bifurcación `isReal`. Todo juego que llega a `GamePlayer` está registrado en `GAME_REGISTRY`.
- `app/juegos/[id]/jugar/page.tsx`: un juego que existe en Supabase pero no está en `GAME_REGISTRY` responde 404 (ya no cae a la arena mock).
- Estado de catálogo vacío en `/juegos`, Inicio y `/salon`: aviso "CATÁLOGO NO DISPONIBLE" en un componente nuevo `components/empty-catalog.tsx`. `HallOfFame` ya no puede leer `games[0].id` con un arreglo vacío.
- Inicio: la primera cifra de estadísticas muestra el número real de juegos del catálogo en lugar de "12+". `app/page.tsx` mantiene `games.slice(0, 6)` como tope, así que hoy muestra los 4 juegos.
- `app/globals.css`: borrar las portadas de los mocks (`.cover-bricks`, `.cover-tetro`, `.cover-snake` con su `::after`, `.cover-glot` con `::before` y `::after`, `.cover-invaders`, `.cover-rocas` con `::before` y `::after`, `.cover-rana`, `.cover-duelo`) y la arena (`.game-arena`, `.grid-floor`, `.player-ship`, `.enemy`, `.e1`–`.e3`), junto con los `@keyframes` que queden sin uso (`bob`, `drift` y los que resulten huérfanos tras comprobarlo con `grep`).
- `.claude/skills/nuevo-juego/SKILL.md` y `plantilla-spec-juego.md`: quitar las menciones a mocks ("no se tocan", "borrar mocks", fila "Juegos mock", "mock parecido"), para que los specs de juegos futuros no arrastren esa regla.
- Comentarios del código que mencionen mocks (`lib/db/games.ts`, `app/salon/page.tsx`, `app/juegos/[id]/page.tsx`, `components/game-player.tsx`, `components/hall-of-fame.tsx`).

| Elemento                                                    | Cambio                                                                     |
| ----------------------------------------------------------- | -------------------------------------------------------------------------- |
| `lib/data.ts`                                               | Eliminado; su contenido vivo pasa a `lib/types.ts` y `lib/home-content.ts` |
| `lib/types.ts`, `lib/home-content.ts`                       | Nuevos                                                                     |
| `lib/db/games.ts`                                           | Solo Supabase; sin `LOCAL_GAMES` ni `getRemoteGameIds`; `[]` si falla      |
| `app/juegos/[id]/page.tsx`                                  | Siempre ranking real                                                       |
| `app/juegos/[id]/jugar/page.tsx`                            | 404 si el juego no está en `GAME_REGISTRY`                                 |
| `app/juegos/page.tsx`, `app/page.tsx`, `app/salon/page.tsx` | Estado de catálogo vacío; sin `getRemoteGameIds`                           |
| `components/game-player.tsx`                                | Sin rama mock                                                              |
| `components/hall-of-fame.tsx`                               | Sin rama mock ni fila "TU MEJOR MARCA"                                     |
| `components/library.tsx`, `components/home.tsx`             | Importan de los archivos nuevos; estado vacío; cifra real de juegos        |
| `components/empty-catalog.tsx`                              | Nuevo                                                                      |
| `app/globals.css`                                           | Sin portadas ni arena de mocks                                             |
| `.claude/skills/nuevo-juego/`                               | Sin reglas sobre mocks                                                     |
| Supabase (`games`, `scores`, RPC, RLS)                      | Sin cambios                                                                |
| `references/`                                               | Sin cambios                                                                |

**Fuera de alcance (para specs futuros):**

- Cualquier cambio en los 4 juegos reales, sus motores, el registro o sus portadas (`.cover-asteroides`, `.cover-tetris`, `.cover-arkanoid`, `.cover-snake-real`, `.cover-bg`).
- Cambios en base de datos: los mocks nunca estuvieron en Supabase, así que no hay migración.
- Reemplazar los mocks por juegos reales nuevos (cada juego va en su propio spec con `/nuevo-juego`).
- Quitar categorías del CHECK de `games.cat` o del tipo `Category`.
- Borrar o editar `references/` (código fuente de los ports y plantillas visuales).
- Editar los specs 01 a 09.
- Reescribir `CLAUDE.md` (su descripción del proyecto como "scaffold" ya está desactualizada, pero es otro tema).
- Tests automatizados.

## Modelo de datos

Este spec no introduce estructuras de datos nuevas ni toca la base de datos. Reubica las existentes, sin cambiar su forma.

`lib/types.ts` (movido tal cual desde `lib/data.ts`):

```ts
export type Category = "ARCADE" | "PUZZLE" | "SHOOTER" | "VERSUS";
export type AccentColor = "cyan" | "magenta" | "yellow" | "green";
export type Game = { id; title; short; long; cat; cover; color; best; plays };
export type ScoreRow = { rank; name; score; date };
export const CATS: ("TODOS" | Category)[]; // los 5 chips fijos de la biblioteca
```

`lib/home-content.ts` (textos estáticos del Inicio, sin cambios salvo la cifra de juegos):

```ts
export const HOME_FEATURES: HomeFeature[]; // igual
export const PRICING_PERKS: string[]; // igual
export const PRICING_FAQ: FaqItem[]; // igual
export function getHomeStats(gameCount: number): HomeStat[];
// [0] = { n: String(gameCount), u: "JUEGOS", s: "Y CONTANDO" }; [1] y [2] igual que hoy
```

Contrato de `lib/db/games.ts` tras el spec:

```ts
getAllGames(): Promise<Game[]>; // Supabase; [] + console.error si falla
getGame(id): Promise<Game | undefined>; // usa getAllGames
getGameIds(): Promise<string[]>; // NO traga el error (lo usa generateStaticParams)
// getRemoteGameIds: eliminado
```

Convenciones:

- Un juego del catálogo es, por definición, un juego real. No se vuelve a distinguir "real" de "mock" en ningún componente.
- Los chips de la biblioteca siguen siendo los 5 de `CATS`; uno sin juegos muestra "NO HAY RESULTADOS".
- Los tipos se importan de `@/lib/types`; no queda ningún import de `@/lib/data`.

## Plan de implementación

Antes de empezar, leer en `node_modules/next/dist/docs/01-app` la guía de `generateStaticParams` con `cacheComponents` (comportamiento con arreglo vacío y con errores) y la de `"use cache"`/`cacheTag`, como exige `AGENTS.md`. Cada paso termina con `npx tsc --noEmit` y `npm run lint` sin errores.

1. Crear `lib/types.ts` y `lib/home-content.ts` con lo que sigue vivo de `lib/data.ts` (tipos, `CATS`, textos del Home; `getHomeStats(gameCount)` sustituye a `HOME_STATS`). Cambiar los imports de `game-card`, `game-player`, `hall-of-fame`, `leaderboard`, `library`, `home`, `lib/db/games`, `lib/db/scores`, `lib/format`, `app/salon/page.tsx` y `app/juegos/[id]/page.tsx`. `lib/data.ts` conserva solo `GAMES`, `PLAYERS`, `seededScores`, `RECENT_SCORES` y `TOP_TODAY`. Verificar que `/`, `/juegos`, `/juegos/snake` y `/salon` se ven igual que antes, y que el Inicio muestra el número de juegos del catálogo en la primera estadística.
2. Crear `components/empty-catalog.tsx` ("CATÁLOGO NO DISPONIBLE"). Usarlo en `Library` (cuando `games.length === 0`, distinto del "NO HAY RESULTADOS" de los filtros), en `Home` (sección de juegos) y en `HallOfFame` (que no lee `games[0]` si no hay juegos). Diseñarlo con `/frontend-design` y reutilizar las clases existentes. El catálogo sigue siendo híbrido, así que aquí solo se verifica que nada cambia con juegos presentes.
3. Capa de datos sin mocks: en `lib/db/games.ts` quitar `LOCAL_GAMES` y `getRemoteGameIds`, hacer que `getAllGames()` devuelva `[]` si falla y que `getGameIds()` propague el error. Quitar `isReal` y `seededScores` en `app/juegos/[id]/page.tsx`, `app/salon/page.tsx` (ranking real de todos los ids de `getAllGames()`) y `components/hall-of-fame.tsx` (sin fila "TU MEJOR MARCA" ni `useSession`). Borrar `lib/data.ts`. Verificar: `/juegos` y el Inicio listan exactamente 4 juegos, `/juegos/serpentina` y `/juegos/serpentina/jugar` dan 404, `/salon` tiene 4 pestañas con ranking real. Verificar también el estado vacío apuntando temporalmente `NEXT_PUBLIC_SUPABASE_URL` a una URL inválida en `.env.local` y levantando `npm run dev` (restaurarla al terminar): `/juegos`, `/` y `/salon` muestran "CATÁLOGO NO DISPONIBLE" y no se rompen.
4. `components/game-player.tsx`: quitar arena, intervalo, `editedName`, nivel por puntuación, botón y input mock, y `isReal`; `registered` pasa a ser obligatorio. En `app/juegos/[id]/jugar/page.tsx` devolver `notFound()` si el id no está en `GAME_REGISTRY`. Verificar jugando los 4 juegos: HUD sincronizado (Vidas en Asteroides y Arkanoid, Líneas en Tetris, Frutas en Snake), PAUSA/REANUDAR/FIN/JUGAR DE NUEVO, modal y guardado real, y salir y volver con navegación interna.
5. `app/globals.css`: borrar las portadas y la arena de los mocks y los `@keyframes` huérfanos, comprobando cada uno con `grep` antes de borrar (`gridscroll`, `float` y los demás se conservan si algo más los usa). Verificar que las 4 portadas reales se ven igual en `/juegos` y en el Inicio.
6. Actualizar `.claude/skills/nuevo-juego/SKILL.md` y `plantilla-spec-juego.md` y limpiar los comentarios que mencionen mocks. Verificar con `grep -ri mock app components lib .claude/skills` que no queda ninguna coincidencia.
7. Revisión final de los criterios de aceptación en el navegador y `npm run build`.

## Criterios de aceptación

- [ ] `npm run build`, `npm run lint` y `npx tsc --noEmit` terminan sin errores ni warnings nuevos.
- [ ] `lib/data.ts` no existe y no queda ninguna coincidencia de `@/lib/data`, `seededScores`, `LOCAL_GAMES`, `getRemoteGameIds`, `RECENT_SCORES`, `TOP_TODAY` ni `PLAYERS` en `app`, `components` y `lib`.
- [ ] `grep -ri mock app components lib .claude/skills` no devuelve coincidencias.
- [ ] `/juegos` lista exactamente 4 juegos (ASTEROIDES, TETRIS, ARKANOID, SNAKE), cada uno con su portada real, y el Inicio muestra esas mismas 4 tarjetas.
- [ ] La primera estadística del Inicio muestra `4` (el número de juegos del catálogo) y no "12+".
- [ ] `/juegos/<id>` y `/juegos/<id>/jugar` devuelven 404 para cada uno de los 8 ids borrados y para `inexistente`.
- [ ] `/juegos/asteroids`, `tetris`, `arkanoid` y `snake` (detalle y `/jugar`) cargan y funcionan igual que antes: HUD de plataforma sincronizado, PAUSA/REANUDAR/FIN/JUGAR DE NUEVO, modal "FIN DEL JUEGO" y guardado real con "PUNTUACIÓN GUARDADA".
- [ ] El detalle de cada juego muestra su Top 10 real (o el estado vacío si no hay puntuaciones), nunca filas inventadas.
- [ ] `/salon` tiene exactamente 4 pestañas, cada una con su ranking real; con la sesión iniciada no aparece la fila "TU MEJOR MARCA EN …".
- [ ] En `GamePlayer` no hay arena CSS, no suben puntos solos y el modal siempre muestra el campo "TU NOMBRE" de 3 a 20 caracteres.
- [ ] El filtro de la biblioteca sigue mostrando los 5 chips; VERSUS (y cualquier categoría sin juegos) muestra "NO HAY RESULTADOS".
- [ ] Con Supabase inaccesible, `/juegos`, `/` y `/salon` muestran "CATÁLOGO NO DISPONIBLE", registran el error en el servidor y no lanzan excepción; con Supabase accesible no aparece ese aviso.
- [ ] Con Supabase inaccesible, `npm run build` falla (no prerenderiza cero juegos).
- [ ] `app/globals.css` no contiene `.cover-bricks`, `.cover-tetro`, `.cover-snake` (sin `-real`), `.cover-glot`, `.cover-invaders`, `.cover-rocas`, `.cover-rana`, `.cover-duelo`, `.game-arena`, `.player-ship` ni `.enemy`; sí conserva `.cover-bg`, `.cover-asteroides`, `.cover-tetris`, `.cover-arkanoid` y `.cover-snake-real`.
- [ ] No quedan `@keyframes` sin uso entre los que este spec tocó (`bob`, `drift`).
- [ ] Las tablas `games` y `scores` no cambian: siguen existiendo `asteroids`, `tetris`, `arkanoid` y `snake` con sus puntuaciones, y no se aplica ninguna migración.
- [ ] La consola no muestra errores ni warnings de hidratación en `/`, `/juegos`, `/juegos/snake`, `/juegos/snake/jugar` y `/salon`.
- [ ] A 390 px no hay scroll horizontal en `/`, `/juegos` y `/salon`.
- [ ] No hay claves `secret` ni `service_role` en el repositorio ni en los bundles, y no quedan filas de prueba en `scores`.

## Decisiones

- **Sí:** borrar los 8 mocks. Ninguno funciona y mantenerlos obliga a conservar ramas de código y estilos solo para ellos.
- **Sí:** catálogo vacío con aviso si Supabase falla. Sin mocks ya no hay catálogo local al que degradar, y una página con mensaje claro es mejor que un error de página en Inicio, biblioteca y salón.
- **Sí:** `getGameIds()` propaga el error. Un build con Supabase caído no debe publicar un sitio sin ninguna ficha de juego; en tiempo de ejecución (`getAllGames`) se degrada, en el build se falla.
- **No:** mantener un catálogo local de respaldo. Duplicaría los 4 juegos reales y los dejaría desincronizados de Supabase.
- **Sí:** eliminar `lib/data.ts` y repartir lo vivo en `lib/types.ts` y `lib/home-content.ts`. Un archivo llamado "data" sin datos mock induce a error.
- **Sí:** borrar `RECENT_SCORES` y `TOP_TODAY`. El Inicio ya lee "Recientes" y "Top de hoy" de Supabase; son código muerto.
- **Sí:** la primera cifra del Inicio sale del catálogo real. Un "12+" fijo ya sería falso con 4 juegos.
- **Sí:** mantener `games.slice(0, 6)` en el Inicio como tope. Hoy muestra 4 y no hay que tocarlo cuando haya más de 6.
- **Sí:** un juego de Supabase sin entrada en `GAME_REGISTRY` responde 404 al jugar. Sin la arena mock no existe pantalla de juego para él, y es mejor un 404 que una página rota.
- **Sí:** mantener los 5 chips fijos de la biblioteca (`CATS`), aunque VERSUS quede sin juegos. Decisión del usuario: el filtro no cambia de forma y vuelve a tener resultados cuando exista un juego de esa categoría.
- **Sí:** quitar la fila falsa "TU MEJOR MARCA EN …" del salón. Mostraba una puntuación inventada para el usuario; las puntuaciones propias reales irán en un spec de cuentas.
- **No:** tocar `references/`. Es material de origen de los ports y de diseño, no código de la app.
- **Sí:** actualizar el skill `nuevo-juego`, para que los specs de juegos futuros no incluyan ya la regla "no tocar mocks".
- **No:** editar los specs 01 a 09. Son el registro histórico de cada decisión; las menciones a mocks eran ciertas cuando se escribieron.
- **No:** migración de base de datos. Los mocks solo existían en `lib/data.ts`.

## Riesgos

| Riesgo                                                                                          | Mitigación                                                                                                                            |
| ----------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| Borrar un estilo (`@keyframes`, `.cover-*`) que usan los juegos reales                          | `grep` de cada clase y `@keyframes` antes de borrar; criterio de las 4 portadas reales intactas; `gridscroll` y `float` se comprueban |
| `HallOfFame` o `Home` fallan con el catálogo vacío (`games[0].id`)                              | Paso 2 añade el estado vacío antes de quitar los mocks; criterio de Supabase inaccesible                                              |
| `generateStaticParams` con arreglo vacío o con error se comporta distinto con `cacheComponents` | Leer la guía antes del paso 3; `getGameIds()` propaga el error; criterio de que el build falla con Supabase inaccesible               |
| El estado vacío se cachea en `"use cache"` y se queda tras recuperarse Supabase                 | El fallo lanza dentro de `fetchSupabaseGames` (no se guarda en caché) y `getAllGames` captura fuera; se comprueba al restaurar la URL |
| Imports de `@/lib/data` olvidados rompen el build                                               | Paso 1 los cambia todos; criterio de `grep` y `tsc`                                                                                   |
| Se rompe el guardado real de puntuaciones al simplificar `GamePlayer`                           | Paso 4 verifica jugando los 4 juegos, modal y guardado; criterio de aceptación de guardado real                                       |
| Editar `.env.local` para probar el catálogo vacío y dejarlo roto                                | El paso 3 pide restaurarlo; criterio final: `/juegos` lista 4 juegos con Supabase accesible                                           |

## Qué **no** está en este spec

- Cambios en los motores, el registro o las portadas de los 4 juegos reales.
- Migraciones o cambios en Supabase.
- Juegos nuevos que sustituyan a los mocks.
- Quitar o renombrar categorías (`VERSUS`, etc.).
- Editar `references/` o los specs 01 a 09.
- Reescribir `CLAUDE.md`.
- Puntuaciones personales del usuario en el salón (necesitan Auth).
- Tests automatizados.

Cada uno de estos puntos, si se aborda, va en su propio spec.
