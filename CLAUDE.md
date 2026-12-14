# CLAUDE.md

Este archivo da orientación a Claude Code (claude.ai/code) para trabajar con el código de este repositorio.

## Proyecto

Arcade Vault: una plataforma para jugar online y competir por la puntuación más alta. La interfaz y los specs están en español. El desarrollo sigue Spec Driven Design (ver [Flujo de specs](#flujo-de-specs)).

Estado actual: cinco juegos reales jugables (Asteroides, Tetris, Arkanoid, Snake y Frogger; `GAME_REGISTRY` en `lib/games/registry.ts` es la fuente de verdad, y `references/implemented-games.md` lista los implementados) con tres skins por juego (clásico, neón, retro), mando táctil para móvil, medidor de rendimiento (`?perf=1`), catálogo y leaderboard en Supabase, una landing, una página About con formulario de contacto (Resend) y un Salón de la Fama. **Auth real** (SPEC 14 y 15, Supabase Auth): email y contraseña con confirmación de correo y recuperación, y OAuth con Google y GitHub; el nombre del jugador vive en `user_metadata.name` (`deriveDisplayName` en `lib/auth.ts` propone uno válido para cuentas OAuth). `lib/session.tsx` lee la sesión de Supabase (`useSession()` da `{ user: { id, name, email } | null, signOut }`; invitado = sin sesión). Las puntuaciones guardan `scores.user_id` (el servidor lo fija con `auth.uid()`; nulo para invitados) junto al nombre escrito en esa partida (`initials`); el modal propone el nombre de la cuenta. Todos los juegos mock se eliminaron (SPEC 10): cada juego del catálogo es real.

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
- `proxy.ts` (el reemplazo de middleware en Next 16) refresca la sesión de Supabase en cada petición y redirige a `/` a quien ya tiene sesión y pide `/auth` o `/auth/recuperar` (`GUEST_ONLY_PATHS` en `lib/supabase/proxy.ts`); no protege ninguna otra ruta (`/auth/confirm`, `/auth/callback` y `/auth/restablecer` quedan fuera a propósito).

### Rutas (`app/`)

`/` inicio · `/juegos` catálogo · `/juegos/[id]` ficha del juego · `/juegos/[id]/jugar` reproductor · `/salon` Salón de la Fama · `/about` (+ `actions.ts`, formulario de contacto con Server Action y Resend) · `/auth` (login y registro) · `/auth/confirm` (Route Handler de los enlaces de los correos: `code` o `token_hash`) · `/auth/callback` (Route Handler del retorno de OAuth) · `/auth/recuperar` · `/auth/restablecer`. Los componentes de página viven en `components/` (`home`, `library`, `game-card`, `hall-of-fame`, `game-player`, `skin-selector`, `touch-controls`, `leaderboard`, `auth-form`, `auth-header`, `recover-form`, `reset-password-form`, `user-avatar`, `about`, `nav`, `footer`, `empty-catalog`, `empty-scores`); los canvas de cada juego, en `components/games/`.

### Capa de datos (Supabase)

- Tablas `games` y `scores`, vista `game_stats` (deriva `best`/`plays`), RPC `submit_score`. El esquema vive en `supabase/migrations/` (incluida una migración de seed por juego). `scores.user_id` (FK a `auth.users`, `on delete set null`) **no es legible** con la clave publishable (permisos `SELECT` por columna: nunca uses `select *` sobre `scores`). RLS: lectura pública y **sin escritura directa**: las puntuaciones solo se guardan con `submit_score` (valida el juego y el nombre del jugador: 3 a 20 caracteres, A-Z 0-9 espacio `_` `-`).
- Seguridad (SPEC 16): la migración `*_security_hardening.sql` quita la escritura directa a `anon`/`authenticated` en `games`, `scores` y `game_stats` y deja `rls_auto_enable()` sin `EXECUTE`; `submit_score` sigue pública a propósito (invitados). Warnings aceptados y pasos del panel en la sección «Seguridad» de `README.md`. `lib/auth.ts` exporta `PASSWORD_REGEX`/`PASSWORD_RULES` (8+, minúscula, mayúscula, número, símbolo; misma regla que `password_requirements` en `supabase/config.jsonc`) y `components/password-rules.tsx` pinta la lista; `next.config.ts` envía `nosniff`, `X-Frame-Options: DENY` y `Referrer-Policy`.
- `supabase/prod-bootstrap.sql`: script único (esquema final + permisos + seed de `games`) que el humano pega en el SQL Editor de prod; Claude no tiene acceso a prod. Actualízalo cuando cambie el esquema o se añada un juego (ver «Despliegue a producción» en `README.md`).
- Clientes en `lib/supabase/`: `client.ts` (navegador), `server.ts` (por petición, solo en contexto dinámico), `public.ts` (sin cookies, para usar dentro de `"use cache"`), `proxy.ts` y `database.types.ts` generado. Si falta una variable de entorno, lanzan un error que la nombra.
- Las lecturas están en `lib/db/games.ts` y `lib/db/scores.ts` (solo servidor, `"use cache"` + `cacheTag("games" | "scores" | "scores:<gameId>")`; los fallos lanzan para que no se cacheen). Las escrituras pasan por la Server Action `submitScoreAction` en `lib/actions/scores.ts`, que invalida esos tags. Utilidades compartidas: `lib/scores.ts`, `lib/format.ts`, `lib/types.ts`, `lib/home-content.ts`, `lib/contact.ts`.
- El catálogo sale **solo** de la tabla `games`: no hay catálogo local de respaldo. El score lo calcula el cliente (falsificable); el anti-trampas queda fuera de alcance por ahora.
- El servidor MCP de Supabase está configurado en `.mcp.json` (project ref `lwalpcmwgkfrsrdavqix`).

### Motores de juego

- Cada juego es independiente: `lib/games/<id>/{types,entities,engine}.ts` (motor TS puro que expone `createXGame(canvas, callbacks)`, con todo el estado dentro de la factory, todos los listeners eliminados en `destroy()` y `onGameOver` emitido una sola vez) más un componente canvas `components/games/<id>-canvas.tsx`. Los assets van en `public/games/<id>/`.
- `lib/games/registry.ts` (`GAME_REGISTRY`) asocia el id del juego con `{ Canvas, stat, skins?, swatches?, touch }`: `stat` es la tercera estadística del HUD (`lives` | `lines` | `fruits`), `skins`/`swatches` activan el selector de skins y `touch` define el mando virtual (qué botones usa el juego y qué tecla dispara cada uno). `components/game-player.tsx` es genérico: busca el juego en el registro y gestiona el HUD, la pausa, el fin de partida y el modal de nombre para la puntuación. Los componentes canvas implementan `GameCanvasProps` (incluye `skin?`) / `GameHandle` (`pause/resume/restart/stop`, `setSkin?`).
- Módulos compartidos en `lib/games/`: `skins.ts` + `use-skin.ts` (skins `classic|neon|retro`; cada juego define sus colores en `lib/games/<id>/skins.ts`, con `<ID>_SWATCHES` para el selector, que es un `<select>`), `touch.ts` (tipos `TouchLayout`/`TouchBinding`; el mando de `components/touch-controls.tsx` emite teclas, así que los motores no cambian) y `perf.ts` (medidor de frame time).
- Para añadir un juego: fila de seed en `games` mediante una nueva migración, motor + canvas, `skins.ts` con swatches, estilo de portada en `globals.css`, una entrada en `GAME_REGISTRY` (con su `touch`) y una fila en `references/implemented-games.md`.
- `references/` (no lintear, formatear ni editar, salvo `game-suggestions.md` y `implemented-games.md`): `started-games/` (originales a portar), `templates/` (diseño base), `gamepad-assets/` (diseño del mando MK-II, SPEC 12), `source-assets/`, `implemented-games.md` y `game-suggestions.md`.

## Flujo de specs

Los specs viven en `specs/NN-slug.md` (en español; estado `Borrador` → `Aprobado` → `Implementado`, en el campo `**Status:**` o `**Estado:**`; solo el humano aprueba). Hechos hasta ahora: 01 pantallas visuales, 02 home + `/juegos`, 03 About + Resend, 04 infraestructura Supabase, 05 Asteroides, 06 leaderboard + tabla `games`, 07 Tetris, 08 Arkanoid, 09 Snake, 10 eliminar juegos mock, 11 controles táctiles y reproductor móvil, 12 apariencia del gamepad MK-II, 13 rendimiento de Frogger, 14 Auth con email y sesión real, 15 OAuth y puntuaciones con usuario, 16 seguridad básica (RLS, Auth y cabeceras). Los borradores de `game-jam` viven en `specs/game-jam/<id>/`: Frogger (`01-frogger-core.md`) ya está implementado sin renumerar; Cúpula sigue en `Borrador`. `specs/.spec-config.yml`: `AutoCreateBranch: true`, `AutoCommitSteps: false`. El trabajo se hace en ramas `spec-NN-slug` y se integra por PR.

## Skills

Las skills del proyecto están en `.claude/skills/` (`.agents/skills/` replica `spec` y `spec-impl`; instaladas desde `Klerith/fernando-skills` y fijadas en `skills-lock.json`):

- `/spec`: escribe un spec a partir de una idea (nunca escribe código).
- `/spec-impl NN-slug`: implementa un spec aprobado paso a paso.
- `/spec-impl-game NN-slug`: skill del proyecto; igual que `/spec-impl` (lee su SKILL.md) y, al terminar, lanza en secuencia `skin-designer` y luego `mobile-porter` sobre el juego implementado. Solo para specs de juegos.
- `/nuevo-juego <carpeta de references/started-games>`: skill del proyecto que genera el spec (estado `Borrador`, sin código) para portar un juego de referencia a motor TS + fila en `games` + leaderboard + registro en `GamePlayer`. Solo la invoca el usuario.
- **Usa siempre `/frontend-design` para diseñar interfaces de usuario.**

## Agentes

Definiciones en `.claude/agents/<nombre>.md` (léelas para el detalle); cada uno guarda su memoria en `.claude/agent-memory/<nombre>/`. Los que reciben un juego exigen un id de `GAME_REGISTRY` y nunca lo eligen ellos (`security-auditor` y `game-planner` no reciben juego).

- `game-planner` (`.claude/agents/game-planner.md`): decide qué juego añadir a continuación y mantiene `references/game-suggestions.md`. No escribe código ni specs.
- `game-jam` (`.claude/agents/game-jam.md`): a partir de un tema inventa un juego original y escribe ≥2 specs en `Borrador` en `specs/game-jam/<id>/`. No escribe código.
- `skin-designer` (`.claude/agents/skin-designer.md`): asegura que un juego tenga 3 skins (clásico, neón, retro) con selector en el reproductor.
- `mobile-porter` (`.claude/agents/mobile-porter.md`): asegura que un juego se vea y se juegue bien en móvil (mando táctil, HUD compacto) sin cambiar el escritorio.
- `game-performance-booster` (`.claude/agents/game-performance-booster.md`): mide y optimiza el rendimiento de un juego (checklist del SPEC 13) sin cambiar aspecto ni jugabilidad.
- `security-auditor` (`.claude/agents/security-auditor.md`): audita en solo lectura la seguridad de la BD (RLS, grants, SECURITY DEFINER, advisors, Auth) y de la app (Auth, redirecciones, cabeceras, secretos), con los SPEC 14/15/16 como línea base; informa hallazgos con severidad y propone arreglos sin aplicarlos. Alcance opcional: `completa`, `bd`, `app` o `diff`.

## Hooks

`.claude/settings.json` tiene un hook `PostToolUse` sobre `Write|Edit` (`.claude/hooks/format-on-write.mjs`) que ejecuta Prettier y luego ESLint en cada archivo creado o editado dentro del proyecto (ignora `node_modules`, `.next`, `.git`, `references`, `out` y `build`). ESLint corre al final y elimina las líneas en blanco del código (`no-multiple-empty-lines`), así que no luches contra ese formato.
