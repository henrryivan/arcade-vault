# CLAUDE.md

Este archivo da orientación a Claude Code (claude.ai/code) para trabajar con el código de este repositorio.

## Proyecto

Arcade Vault: una plataforma para jugar online y competir por la puntuación más alta. La interfaz y los specs están en español. El desarrollo sigue Spec Driven Design (ver [Flujo de specs](#flujo-de-specs)).

Estado actual: Juegos reales jugables como Asteroides, Tetris, Arkanoid, Snake y más (busca references\implemented-games.md cuando necesites revisar cuales juegos están implementados y como implementar uno nuevo) con catálogo y leaderboard en Supabase, una landing, una página About con formulario de contacto (Resend) y un Salón de la Fama. **El Auth todavía no es real**: la sesión es un mock en el cliente (`lib/session.tsx`, nombre en `localStorage`, página `/auth`). Todos los juegos mock se eliminaron (SPEC 10): cada juego del catálogo es real.

## Advertencia sobre la versión de Next.js

Se usa Next.js 16.4.6 con React 19.3: más nuevo que los datos de entrenamiento habituales y con cambios incompatibles. Según `AGENTS.md`, lee la guía relevante en `node_modules/next/dist/docs/` (`01-app`, `02-pages`, `03-architecture`, `04-community`) antes de escribir código de Next.js, y atiende los avisos de deprecación. `AGENTS.md` lo regenera `next dev`.

## Comandos

```bash
npm run dev     # servidor de desarrollo (http://localhost:3000)
npm run build   # build de producción
npm start       # sirve el build de producción
npm run lint    # eslint (flat config, eslint.config.mjs)
```

No hay tests automatizados. Supabase CLI v3 (`supabase/config.jsonc`, no `config.toml`); aplica las migraciones al proyecto enlazado con `npx supabase db push --remote` (antes con `--dry-run`). Regenera los tipos tras cambiar el esquema: `npx supabase gen types typescript --linked --schema public > lib/supabase/database.types.ts`. Variables de entorno: copia `.env.example` a `.env.local` (Resend + Supabase; detalles en `README.md`). Reinicia `next dev` tras cambiarlo.

## Notas de arquitectura

- Solo App Router (`app/`). El layout raíz usa el helper tipado globalmente `LayoutProps<"/">` (sin import) y carga las fuentes Geist con `next/font/google`.
- `next.config.ts` activa `cacheComponents`, `partialPrefetching` y `experimental.agentFeedback`. Con `cacheComponents`, el acceso a datos dinámicos o sin caché tiene reglas distintas a las de versiones anteriores de Next.js: consulta la documentación antes de obtener datos en componentes.
- Tailwind CSS v4 se conecta mediante Turbopack con un loader personalizado en `turbopack.rules` (`@tailwindcss/turbopack`) en `next.config.ts`, no con PostCSS. Los estilos son `@import "tailwindcss"` más tokens `@theme inline` en `app/globals.css`, que también contiene el sistema visual retro arcade/CRT (colores neón `cyan|magenta|yellow|green`, `.crt-screen`, estilos de portada por juego). Reutiliza esos tokens y clases antes de añadir otros nuevos.
- `proxy.ts` (el reemplazo de middleware en Next 16) solo refresca la sesión de Supabase en cada petición; no protege rutas.

### Rutas (`app/`)

`/` inicio · `/juegos` catálogo · `/juegos/[id]` ficha del juego · `/juegos/[id]/jugar` reproductor · `/salon` Salón de la Fama · `/about` (+ `actions.ts`, formulario de contacto con Server Action y Resend) · `/auth` (mock). Los componentes de página viven en `components/` (`home`, `library`, `hall-of-fame`, `game-player`, `leaderboard`, `auth-form`, `about`, `nav`, `footer`, `empty-catalog`, `empty-scores`).

### Capa de datos (Supabase)

- Tablas `games` y `scores`, vista `game_stats` (deriva `best`/`plays`), RPC `submit_score`. El esquema vive en `supabase/migrations/` (incluida una migración de seed por juego). RLS: lectura pública y **sin escritura directa**: las puntuaciones solo se guardan con `submit_score` (valida el juego y el nombre del jugador: 3 a 20 caracteres, A-Z 0-9 espacio `_` `-`).
- Clientes en `lib/supabase/`: `client.ts` (navegador), `server.ts` (por petición, solo en contexto dinámico), `public.ts` (sin cookies, para usar dentro de `"use cache"`), `proxy.ts` y `database.types.ts` generado. Si falta una variable de entorno, lanzan un error que la nombra.
- Las lecturas están en `lib/db/games.ts` y `lib/db/scores.ts` (solo servidor, `"use cache"` + `cacheTag("games" | "scores" | "scores:<gameId>")`; los fallos lanzan para que no se cacheen). Las escrituras pasan por la Server Action `submitScoreAction` en `lib/actions/scores.ts`, que invalida esos tags. Utilidades compartidas: `lib/scores.ts`, `lib/format.ts`, `lib/types.ts`, `lib/home-content.ts`, `lib/contact.ts`.
- El catálogo sale **solo** de la tabla `games`: no hay catálogo local de respaldo. El score lo calcula el cliente (falsificable); el anti-trampas queda fuera de alcance por ahora.
- El servidor MCP de Supabase está configurado en `.mcp.json` (project ref `lwalpcmwgkfrsrdavqix`).

### Motores de juego

- Cada juego es independiente: `lib/games/<id>/{types,entities,engine}.ts` (motor TS puro que expone `createXGame(canvas, callbacks)`, con todo el estado dentro de la factory, todos los listeners eliminados en `destroy()` y `onGameOver` emitido una sola vez) más un componente canvas `components/games/<id>-canvas.tsx`. Los assets van en `public/games/<id>/`.
- `lib/games/registry.ts` (`GAME_REGISTRY`) asocia el id del juego con `{ Canvas, stat }`, donde `stat` es la tercera estadística del HUD (`lives` | `lines` | `fruits`). `components/game-player.tsx` es genérico: busca el juego en el registro y gestiona el HUD, la pausa, el fin de partida y el modal de nombre para la puntuación. Los componentes canvas implementan `GameCanvasProps` / `GameHandle` (`pause/resume/restart/stop`).
- Para añadir un juego: fila de seed en `games` mediante una nueva migración, motor + canvas, estilo de portada en `globals.css` y una entrada en `GAME_REGISTRY`. Los originales de referencia están en `references/started-games/` y las plantillas de diseño en `references/templates/` (no lintear, formatear ni editar `references/`).

## Flujo de specs

Los specs viven en `specs/NN-slug.md` (en español; estado `Borrador` → `Aprobado` → `Implementado`; solo el humano aprueba). Hechos hasta ahora: 01 pantallas visuales, 02 home + `/juegos`, 03 About + Resend, 04 infraestructura Supabase, 05 Asteroides, 06 leaderboard + tabla `games`, 07 Tetris, 08 Arkanoid, 09 Snake, 10 eliminar juegos mock, 11 controles táctiles y reproductor móvil. `specs/.spec-config.yml`: `AutoCreateBranch: true`, `AutoCommitSteps: false`. El trabajo se hace en ramas `spec-NN-slug` y se integra por PR.

## Skills

Las skills del proyecto están en `.claude/skills/` (`.agents/skills/` replica `spec` y `spec-impl`; instaladas desde `Klerith/fernando-skills` y fijadas en `skills-lock.json`):

- `/spec`: escribe un spec a partir de una idea (nunca escribe código).
- `/spec-impl NN-slug`: implementa un spec aprobado paso a paso.
- `/spec-impl-game NN-slug`: skill del proyecto; igual que `/spec-impl` (lee su SKILL.md) y, al terminar, lanza en secuencia `skin-designer` y luego `mobile-porter` sobre el juego implementado. Solo para specs de juegos.
- `/nuevo-juego <carpeta de references/started-games>`: skill del proyecto que genera el spec (estado `Borrador`, sin código) para portar un juego de referencia a motor TS + fila en `games` + leaderboard + registro en `GamePlayer`. Solo la invoca el usuario.
- **Usa siempre `/frontend-design` para diseñar interfaces de usuario.**

## Agentes

- `game-planner` (`.claude/agents/game-planner.md`): decide qué juego encaja a continuación. Mantiene memoria de proyecto en `.claude/agent-memory/game-planner/` y el TO DO de sugerencias en `references/game-suggestions.md` (única excepción a "no editar `references/`"). No escribe código ni specs.
- `game-jam` (`.claude/agents/game-jam.md`): recibe un tema, inventa un juego original y escribe ≥2 specs completos en `Borrador` en `specs/game-jam/<game-id>/` (`01-juego-<id>.md` base + ampliaciones), siguiendo el formato de los specs 07–09 y un checklist anti-errores. Memoria en `.claude/agent-memory/game-jam/`. Esos specs son borradores fuera de la numeración global: tras aprobarlos se mueven a `specs/NN-…`. No escribe código.
- `skin-designer` (`.claude/agents/skin-designer.md`): exige un juego objetivo (id de `GAME_REGISTRY`; nunca lo elige él) y comprueba que tenga ≥3 skins (clásico por defecto, neón y retro) con selector visual en el reproductor y buen contraste en modo oscuro; si faltan, los implementa en código. Memoria en `.claude/agent-memory/skin-designer/`.
- `mobile-porter` (`.claude/agents/mobile-porter.md`): exige un juego objetivo (id de `GAME_REGISTRY`; nunca lo elige él) y revisa que se vea y se juegue bien en móvil (mando táctil `touch`, HUD compacto, retrato y horizontal) sin cambiar el escritorio, tomando `specs/11-controles-tactiles-movil.md` como referencia; si falta algo, lo implementa en código. Verificación solo estática (sin navegador). Memoria en `.claude/agent-memory/mobile-porter/`.
- `game-performance-booster` (`.claude/agents/game-performance-booster.md`): exige un juego objetivo (id de `GAME_REGISTRY`; nunca lo elige él), audita su rendimiento con la checklist del SPEC 13 (`shadowBlur` por entidad, fondo y HUD repintados, contexto con alfa, asignaciones por frame), mide con `lib/games/perf.ts` (`?perf=1`, build de producción con `NEXT_PUBLIC_PERF=1`, Playwright) y aplica cachés (fondo, sprites con glow horneado, HUD) sin cambiar aspecto ni jugabilidad. Sin commits. Memoria en `.claude/agent-memory/game-performance-booster/`.

## Hooks

`.claude/settings.json` tiene un hook `PostToolUse` sobre `Write|Edit` (`.claude/hooks/format-on-write.mjs`) que ejecuta Prettier y luego ESLint en cada archivo creado o editado dentro del proyecto (ignora `node_modules`, `.next`, `.git`, `references`, `out` y `build`). ESLint corre al final y elimina las líneas en blanco del código (`no-multiple-empty-lines`), así que no luches contra ese formato.
