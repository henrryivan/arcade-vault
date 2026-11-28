# SPEC 06 — Tabla `games` y leaderboard real en Supabase

> **Status:** Implementado
> **Depends on:** SPEC 04, SPEC 05
> **Date:** 2026-11-27
> **Objective:** Crear en Supabase las tablas `games` (solo con `asteroids`) y `scores`, guardar las puntuaciones reales de Asteroides con un nombre de 3 a 20 caracteres mediante una Server Action, y mostrar el leaderboard real en el detalle del juego, en `/salon` y en el Home, con el catálogo leyendo de Supabase en modo híbrido mientras los 8 juegos mock sigan existiendo.

## Por qué existe este spec

Supabase está conectado (SPEC 04) pero vacío, y Asteroides (SPEC 05) ya es jugable, pero "GUARDAR PUNTUACIÓN" es solo un toast y los rankings salen de `seededScores`. Hoy `lib/data.ts` es la fuente de verdad del catálogo.

La dirección acordada es que **los datos locales se van a borrar** y los juegos se cargarán solo desde Supabase. Como los otros 8 juegos todavía no tienen motor real, este spec es la **primera etapa híbrida**: lo que ya es real (`asteroids`) vive en la base de datos; lo que sigue siendo mock se queda en `lib/data.ts` hasta que se porte, y se borra juego a juego en specs posteriores.

Por regla de `CLAUDE.md`, cualquier UI nueva (estado vacío del ranking, ajustes del modal) se diseña con `/frontend-design`.

## Alcance

**Dentro:**

- Migración versionada en `supabase/migrations/` con:
    - Tabla `games` (referencias de los juegos reales). Seed inicial: solo `asteroids`.
    - Tabla `scores` (puntuaciones guardadas).
    - Vista `game_stats` (mejor puntuación y número de partidas guardadas por juego).
    - Función RPC `submit_score` como **única** vía de escritura de puntuaciones.
    - RLS activada en las tres tablas/vistas, con lectura pública y sin escritura directa.
- Tipos regenerados en `lib/supabase/database.types.ts`.
- Capa de datos de servidor en `lib/db/` (lecturas de `games`, `game_stats`, `scores`) y una Server Action `submitScoreAction` que valida y llama a `submit_score`.
- Catálogo híbrido: `/juegos`, Inicio (6 primeros), `/juegos/[id]`, `/juegos/[id]/jugar` y las pestañas de `/salon` muestran primero los juegos de Supabase y después los mock locales que aún existen.
- Se **elimina `asteroids` de `GAMES`** en `lib/data.ts`; su fuente de verdad pasa a ser la tabla `games`.
- Leaderboard real (Top 10 por juego) en `/juegos/asteroids` y en la pestaña de Asteroides de `/salon`, con estado vacío.
- Home: "Puntuaciones recientes" y "Top de hoy" leen de `scores` con estado vacío cuando no hay datos.
- `GamePlayer`: para `asteroids`, "GUARDAR PUNTUACIÓN" invoca la Server Action con el nombre del jugador (3 a 20 caracteres) y la puntuación final del motor, con estados de cargando, éxito y error.
- Revalidación de las lecturas cacheadas tras guardar una puntuación.

| Elemento                                                                                       | Cambio                                                                                                     |
| ---------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| `supabase/migrations/`                                                                         | Nueva migración (tablas, vista, función, RLS, seed)                                                        |
| `lib/supabase/database.types.ts`                                                               | Regenerado                                                                                                 |
| `lib/db/games.ts`, `lib/db/scores.ts`                                                          | Nuevos (lecturas)                                                                                          |
| `lib/actions/scores.ts`                                                                        | Nuevo (`submitScoreAction`)                                                                                |
| `lib/data.ts`                                                                                  | Se quita `asteroids` de `GAMES`; el resto de mocks queda                                                   |
| `app/juegos/**`, `app/salon/page.tsx`, `app/page.tsx`                                          | Leen de la capa de datos y pasan datos por props a los componentes de cliente                              |
| `components/library.tsx`, `home.tsx`, `hall-of-fame.tsx`, `leaderboard.tsx`, `game-player.tsx` | Reciben datos por props en vez de importar `GAMES`/`seededScores`/`RECENT_SCORES`/`TOP_TODAY` para lo real |
| Juegos mock (8)                                                                                | Siguen con `seededScores`, toast visual al guardar y arena CSS                                             |

**Fuera de alcance (para specs futuros):**

- Auth real, perfiles y vincular puntuaciones a usuarios (el jugador es anónimo y se identifica solo con un nombre).
- Anti-trampas reales (verificación del score en servidor, replays, firma). Solo validación básica de rango y formato.
- Rate limiting o captcha en el guardado.
- Filtros de periodo (Hoy/Semana/Siempre) y "mejor por jugador".
- Borrar los 8 juegos mock de `lib/data.ts` y sus portadas CSS (se hace juego a juego al portarlos).
- Mover `HOME_STATS`, `HOME_FEATURES`, `PRICING_*` y `FAQ` a Supabase.
- Realtime, Storage, Edge Functions.
- Tests automatizados.

## Modelo de datos

Migración `supabase/migrations/<timestamp>_games_and_scores.sql`.

```sql
create table public.games (
  id         text primary key,                       -- slug: 'asteroids'
  title      text not null,
  short      text not null,
  long       text not null,
  cat        text not null check (cat in ('ARCADE','PUZZLE','SHOOTER','VERSUS')),
  cover      text not null,                          -- clase CSS: 'cover-asteroides'
  color      text not null check (color in ('cyan','magenta','yellow','green')),
  max_score  integer not null check (max_score > 0), -- tope válido por partida
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create table public.scores (
  id         uuid primary key default gen_random_uuid(),
  game_id    text not null references public.games(id) on delete cascade,
  initials   text not null check (initials ~ '^(?=.{3,20}$)[A-Z0-9_-]+( [A-Z0-9_-]+)*$'), -- nombre de 3 a 20 caracteres (ver revisión)
  score      integer not null check (score >= 0),
  created_at timestamptz not null default now()
);

create index scores_game_rank_idx on public.scores (game_id, score desc, created_at);
create index scores_created_idx   on public.scores (created_at desc);

create view public.game_stats with (security_invoker = true) as
  select game_id, max(score) as best, count(*) as plays
  from public.scores
  group by game_id;
```

- **RLS:** activada en `games` y `scores`. Políticas `select` para `anon` y `authenticated`; **ninguna** política de `insert`/`update`/`delete`. Un `insert` directo con la clave publishable debe fallar.
- **Escritura:** única vía `public.submit_score(p_game_id text, p_initials text, p_score integer)`, `security definer`, con `search_path` fijo. Rechaza (excepción) si el juego no existe, si `p_initials` no cumple `^(?=.{3,20}$)[A-Z0-9_-]+( [A-Z0-9_-]+)*$` (nombre de 3 a 20 caracteres: A-Z, 0-9, `_`, `-` y espacios simples entre palabras) o si `p_score` no está entre 0 y `games.max_score`. Devuelve el `id` insertado. `execute` revocado a `public` y concedido a `anon` y `authenticated`.
- **Seed (`asteroids`):** mismos textos que SPEC 05 (`title: 'ASTEROIDES'`, `cat: 'SHOOTER'`, `cover: 'cover-asteroides'`, `color: 'cyan'`), `max_score` a fijar al implementar tras revisar la puntuación realista máxima del motor (propuesta inicial: `1000000`), `sort_order: 0`.
- **Revisión (2026-11-28): nombre de 3 a 20 caracteres.** La migración inicial definía `initials` como exactamente 3 caracteres `A-Z0-9`. Una segunda migración, `supabase/migrations/20261128180000_scores_player_name.sql`, reemplaza el CHECK `scores_initials_check` y la función `submit_score` por la regla del bloque SQL de arriba (la columna y el parámetro conservan su nombre). La regla nueva incluye todo lo que aceptaba la anterior.
- `best` y `plays` del tipo `Game` dejan de ser columnas: se derivan de `game_stats` (0 si no hay filas). `plays` = **puntuaciones guardadas**, no partidas iniciadas.

Tipos de la capa de datos (`lib/db/`), compatibles con el `Game` actual para no tocar `GameCard`:

```ts
// Game (lib/data.ts) se reutiliza tal cual: id, title, short, long, cat, cover, color, best, plays.
// `plays` se formatea como string ("0", "1.2K") igual que el mock.
export type ScoreEntry = {
	rank: number;
	initials: string;
	score: number;
	createdAt: string;
};
export type RecentScoreEntry = {
	initials: string;
	gameTitle: string;
	gameColor: AccentColor;
	score: number;
	createdAt: string;
};
```

Convenciones:

- La capa de datos solo corre en servidor. Las lecturas cacheables usan `"use cache"` con `cacheTag` (p. ej. `games`, `scores`, `scores:<gameId>`), según las reglas de `cacheComponents` vigentes en `node_modules/next/dist/docs/01-app`.
- Tras guardar con éxito, la Server Action invalida los tags de `scores` (`updateTag`/`revalidateTag`, según indique la guía de la versión instalada).
- Catálogo híbrido: `getAllGames()` devuelve los juegos de Supabase (por `sort_order`) seguidos de los de `GAMES` local cuyo `id` no esté en Supabase. Si Supabase falla, devuelve solo los locales y registra el error en servidor (la app no se rompe).
- Los juegos mock se distinguen por no existir en `games`; para ellos `/juegos/[id]` sigue usando `seededScores`.
- El nombre se normaliza antes de validar: `trim`, espacios repetidos colapsados a uno y mayúsculas. La columna y el parámetro conservan el nombre `initials` / `p_initials` aunque ahora guardan un nombre de 3 a 20 caracteres. El motor sigue sin saber nada de Supabase.
- No se añade ninguna clave `secret`/`service_role` al proyecto (regla del SPEC 04).

## Plan de implementación

Antes de empezar, leer en `node_modules/next/dist/docs/01-app` las guías de `"use cache"`, `cacheTag`/`updateTag`/`revalidateTag`, Server Actions y `generateStaticParams` con `cacheComponents`, como exige `AGENTS.md`. Consultar la guía vigente de Supabase (RLS, funciones `security definer`) con el MCP `search_docs`.

1. Escribir la migración en `supabase/migrations/` (tablas, índices, vista, RLS, función `submit_score`, seed `asteroids`) y aplicarla al proyecto `lwalpcmwgkfrsrdavqix` (CLI `supabase db push`). Verificar con `list_tables`, `get_advisors` (seguridad y rendimiento sin avisos nuevos) y con SQL que: `select` sobre `games` devuelve 1 fila, `insert` directo en `scores` como `anon` falla y `submit_score` acepta una puntuación válida y rechaza nombre o score inválidos. Borrar las filas de prueba.
2. Regenerar `lib/supabase/database.types.ts` (MCP `generate_typescript_types`). Verificar con `npx tsc --noEmit`.
3. Crear `lib/db/games.ts` (`getAllGames`, `getGame(id)`, `getGameIds`) con el patrón híbrido y `best`/`plays` desde `game_stats`, y quitar `asteroids` de `GAMES` en `lib/data.ts`. Verificar con `npx tsc --noEmit`.
4. Migrar las páginas y componentes del catálogo a la capa de datos: `app/juegos/page.tsx`→`Library`, `app/page.tsx`→`Home` (6 primeros del catálogo híbrido), `app/juegos/[id]/page.tsx`, `app/juegos/[id]/jugar/page.tsx` (con `generateStaticParams` desde `getGameIds`) y `app/salon/page.tsx`→`HallOfFame`, pasando los juegos por props. Verificar que `/juegos` sigue listando 9 juegos, que `/juegos/asteroids`, `/juegos/asteroids/jugar` y `/juegos/rocas` cargan, y que `/juegos/inexistente` devuelve 404.
5. Crear `lib/db/scores.ts` (`getTopScores(gameId, limit)`, `getRecentScores(limit)`, `getTopToday(limit)`) y usarlas: Top 10 en `/juegos/asteroids`, pestaña de Asteroides en `/salon` (Top 12 → Top 10 para este juego) y bloques del Home. Con `/frontend-design`, añadir el estado vacío ("SIN PUNTUACIONES — SÉ EL PRIMERO") al leaderboard y a los bloques del Home. Los juegos mock siguen con `seededScores`. Verificar con la tabla vacía y con filas de prueba insertadas vía SQL (borrarlas después).
6. Crear `lib/actions/scores.ts` con `submitScoreAction(gameId, initials, score)`: valida en servidor (formato y tipo), llama al RPC `submit_score` con el cliente de servidor, invalida los tags y devuelve `{ ok: true }` o `{ ok: false, error }` sin filtrar mensajes internos. Verificar con `npx tsc --noEmit` y `npm run lint`.
7. Integrar en `components/game-player.tsx`: para `asteroids`, "GUARDAR PUNTUACIÓN" valida el nombre en cliente (3 a 20 caracteres: A-Z, 0-9, espacio, `_` o `-`, en mayúsculas), llama a la Server Action con la puntuación final, deshabilita el botón mientras guarda, muestra el toast de éxito solo si `ok` y un mensaje de error con reintento si falla. Evitar doble envío. Los juegos mock mantienen el toast visual. Con `/frontend-design`, ajustar el modal (estado cargando y error, 390 px).
8. Verificación completa de los criterios de aceptación en el navegador (jugar una partida, guardar, ver el ranking actualizado en detalle, `/salon` y Home; consola sin errores) y `npm run build`. Eliminar cualquier fila de prueba que quede y dejar `README.md` con la nota de que la migración se aplica con `supabase db push`.

## Criterios de aceptación

- [ ] `npm run build`, `npm run lint` y `npx tsc --noEmit` terminan sin errores ni warnings nuevos.
- [ ] Existe una migración en `supabase/migrations/` y `list_tables` muestra `games` y `scores` con RLS activada; `get_advisors` no reporta avisos de seguridad nuevos.
- [ ] `games` contiene exactamente una fila (`asteroids`) y `asteroids` ya no está en `GAMES` de `lib/data.ts`.
- [ ] Un `insert` directo en `scores` con la clave publishable (rol `anon`) falla; `submit_score` con datos válidos inserta una fila.
- [ ] `submit_score` rechaza: juego inexistente, nombre de 2 o 21 caracteres, con minúsculas, símbolos, espacios dobles o espacios en los extremos, score negativo y score mayor que `max_score`.
- [ ] `/juegos` lista 9 juegos (ASTEROIDES de Supabase primero, los 8 mock después) y el filtro SHOOTER incluye ASTEROIDES y ROCAS.
- [ ] Inicio sigue mostrando 6 juegos en la sección de juegos, con ASTEROIDES entre ellos.
- [ ] `/juegos/asteroids` y `/juegos/asteroids/jugar` cargan; `/juegos/rocas`, `/juegos/rocas/jugar` y `/juegos/inexistente` (404) se comportan como antes.
- [ ] Con `scores` vacía, el detalle de Asteroides, la pestaña de `/salon` y los bloques del Home muestran estado vacío (sin filas falsas ni errores), y `best`/`plays` muestran 0.
- [ ] Tras terminar una partida de Asteroides, escribir un nombre válido (3 a 20 caracteres) y pulsar "GUARDAR PUNTUACIÓN" aparece "PUNTUACIÓN GUARDADA" solo después de que la Server Action responde `ok`, y existe una fila en `scores` con ese nombre y la puntuación del HUD.
- [ ] La puntuación guardada aparece en el Top 10 de `/juegos/asteroids`, en la pestaña de Asteroides de `/salon` y en "Recientes" del Home sin reiniciar el servidor, ordenada por score descendente.
- [ ] `plays` aumenta en 1 y `best` refleja la mejor puntuación tras guardar.
- [ ] Un nombre inválido en el modal muestra un error y no llama a la Server Action; pulsar guardar dos veces seguidas inserta una sola fila.
- [ ] Si la Server Action falla (p. ej. Supabase no disponible), el modal muestra un error con opción de reintentar, no muestra el toast de éxito y no pierde la puntuación.
- [ ] Los juegos mock siguen mostrando `seededScores` y el toast visual sin escribir en Supabase.
- [ ] No hay ninguna clave `secret` ni `service_role` en el repositorio ni en los bundles.
- [ ] Sin filas de prueba residuales en `scores` al terminar la verificación.
- [ ] A 390 px de ancho el leaderboard y el modal no generan scroll horizontal.
- [ ] La consola del navegador no muestra errores ni warnings de hidratación en `/`, `/juegos`, `/juegos/asteroids`, `/juegos/asteroids/jugar` y `/salon`.

## Decisiones

- **Sí:** `games` contiene solo los juegos con motor real (`asteroids`). Decisión del usuario: la tabla es la referencia de los juegos que realmente tenemos.
- **No:** sembrar los 8 mock en `games`; tendrían ranking vacío y no se pueden jugar de verdad.
- **Sí:** catálogo **híbrido** temporal (Supabase primero, mock locales después). Decisión del usuario: la intención es borrar la data local y cargar todo desde Supabase, pero eso se hace al portar cada juego.
- **No:** borrar ya los mock de `lib/data.ts`; dejaría el catálogo con un solo juego y rompería el diseño del Home y la biblioteca.
- **Sí:** quitar `asteroids` de `GAMES` para que haya una sola fuente de verdad por juego.
- **No:** duplicar `asteroids` en local y en Supabase.
- **Sí:** jugador anónimo identificado por un nombre, sin Auth (decisión del usuario). Auth es otro dominio y no bloquea tener un ranking.
- **Sí:** escritura solo vía función `submit_score` (`security definer`) llamada desde una Server Action, sin política de `insert` directa. Centraliza la validación en la base de datos y evita que el navegador inserte filas arbitrarias con la clave publishable, sin necesitar una clave `service_role` (que el SPEC 04 prohíbe).
- **No:** política RLS de `insert` público para `anon`; cualquiera podría inundar la tabla desde la consola del navegador.
- **No:** clave `service_role` en la app.
- **Sí:** validación básica (formato del nombre y rango `0..max_score` por juego). El score viene del cliente y es falsificable; esto limita el abuso, no lo elimina.
- **No:** anti-trampas, rate limiting ni captcha en este spec; se evalúan cuando exista Auth.
- **Sí:** ranking Top 10 por juego con todas las entradas, orden por score descendente y desempate por fecha ascendente (decisión del usuario). Un jugador puede aparecer varias veces.
- **Sí:** nombre del jugador de 3 a 20 caracteres (A-Z, 0-9, espacio, `_` y `-`), en mayúsculas, sin espacios en los extremos ni dobles (decisión del usuario, 2026-11-28). Sustituye a las 3 iniciales del diseño original, para poder guardar nombres reconocibles.
- **No:** tildes y `Ñ` en el nombre (solo A-Z), ni texto libre: limita símbolos raros y contenido ofensivo.
- **No:** "mejor por nombre" (sin Auth el nombre no es una identidad) ni filtros de periodo.
- **Sí:** `plays` = número de puntuaciones guardadas y `best` = máximo guardado, derivados de la vista `game_stats`. No existe contador de partidas iniciadas y añadirlo exigiría escribir en cada partida.
- **No:** columnas `best`/`plays` almacenadas; se desincronizarían de `scores`.
- **Sí:** el scores del Home (recientes y top de hoy) también se leen de la base de datos (decisión del usuario). "Hoy" se calcula con el día en UTC al implementar; si resulta confuso para el usuario final se ajusta en un spec posterior.
- **Sí:** estado vacío explícito en lugar de datos falsos. La tabla de scores arranca vacía (decisión del usuario).
- **No:** sembrar puntuaciones ficticias en `scores`.
- **Sí:** lecturas con `"use cache"` y tags, invalidadas tras guardar. Con `cacheComponents` las lecturas dinámicas sin cachear tienen reglas especiales y el ranking no cambia en cada petición.
- **Sí:** fallo de Supabase en lecturas degrada al catálogo local sin romper la app; en el guardado se informa al usuario y se permite reintentar.
- **Sí:** migración versionada con la CLI (`supabase db push`), coherente con el SPEC 04.
- **No:** aplicar el esquema solo con el MCP `apply_migration`; no quedaría versionado.

## Riesgos

| Riesgo                                                                                               | Mitigación                                                                                                                                |
| ---------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| Puntuaciones falsificadas desde el navegador (el score lo calcula el cliente)                        | `max_score` por juego, CHECKs y función única de escritura; documentado como límite conocido, anti-trampas queda para un spec posterior.  |
| Spam de filas en `scores` sin Auth ni rate limit                                                     | Escritura solo por RPC validada; límite de inserciones por IP/minuto pendiente de otro spec; índices evitan que las lecturas se degraden. |
| `security definer` mal configurado permite escalar privilegios                                       | `search_path` fijo, `execute` solo para `anon`/`authenticated`, parámetros validados dentro de la función; revisar con `get_advisors`.    |
| `cacheComponents`: lecturas de Supabase con cookies/dinámicas fuera de `"use cache"` rompen el build | Leer las guías antes del paso 3; las lecturas públicas usan un cliente que no depende de cookies o se envuelven según indique la guía.    |
| `generateStaticParams` depende de Supabase en build; si cae, el build falla                          | `getGameIds` degrada a los ids locales y mantiene `instant = false` para ids no prerenderizados.                                          |
| Caché no se invalida y el ranking parece "congelado" tras guardar                                    | Invalidar tags en la Server Action y verificarlo en el criterio de aceptación de ranking actualizado.                                     |
| "Top de hoy" en UTC no coincide con el día local del jugador                                         | Decisión documentada; se revisa en un spec de zonas horarias si molesta.                                                                  |
| Doble envío del formulario crea filas duplicadas                                                     | Botón deshabilitado mientras guarda y estado `saved`; criterio de aceptación para doble clic.                                             |
| Híbrido genera dos rutas de datos y componentes con ramas por origen                                 | Aislado en `lib/db/games.ts`; los componentes reciben datos por props y la rama mock se borra cuando se porte cada juego.                 |
| Filas de prueba residuales ensucian el ranking real                                                  | Borrarlas en los pasos 1, 5 y 8 y comprobarlo en un criterio de aceptación.                                                               |

## Qué **no** está en este spec

- Auth real, perfiles y puntuaciones asociadas a usuarios.
- Anti-trampas, rate limiting y captcha.
- Filtros de periodo y ranking "mejor por jugador".
- Borrado de los 8 juegos mock y de sus portadas CSS.
- Mover estadísticas, features, precios y FAQ del Home a Supabase.
- Contador de partidas iniciadas.
- Realtime, Storage y Edge Functions.
- Tests automatizados.

Cada uno de estos puntos, si se aborda, va en su propio spec.
