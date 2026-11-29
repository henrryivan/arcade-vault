---
name: nuevo-juego
description: Genera el spec para portar un juego de references/started-games (o uno nuevo en canvas) a Arcade Vault con motor TypeScript, fila en la tabla games de Supabase, leaderboard real e integración en GamePlayer. No escribe código; deja un spec en Borrador listo para /spec-impl.
disable-model-invocation: true
argument-hint: <carpeta de references/started-games, p. ej. 03-tetris>
allowed-tools: Read, Glob, Grep, Write, AskUserQuestion, Bash(ls:*), Bash(cat:*), Bash(date:*), Bash(git status:*), mcp__supabase__list_tables, mcp__supabase__execute_sql
---

# /nuevo-juego — Generador de specs para portar juegos

Convierte un juego de `references/started-games` en un spec completo siguiendo la receta ya probada con Asteroides: **SPEC 05** (motor TS + canvas + `GamePlayer`) y **SPEC 06** (tabla `games`, `scores`, RPC `submit_score`, leaderboard real). El resultado es `specs/NN-juego-<id>.md` en estado `Borrador`; la implementación la hace luego `/spec-impl`.

**Este skill nunca escribe código.** Solo escribe el archivo del spec (y `specs/.spec-config.yml` si falta).

## Contexto de sesión

Fecha de hoy (úsala para el encabezado del spec, nunca la adivines):
!`date +%F`

Specs existentes:
!`ls specs/ 2>/dev/null || echo "La carpeta specs/ no existe"`

Configuración del flujo de specs:
!`cat specs/.spec-config.yml 2>/dev/null || echo "No existe specs/.spec-config.yml"`

Juegos de referencia disponibles:
!`ls references/started-games 2>/dev/null`

Migraciones existentes:
!`ls supabase/migrations 2>/dev/null`

Motores ya portados (¿existe `registry.ts`?):
!`ls lib/games 2>/dev/null`

---

## Decisiones ya tomadas (no volver a preguntarlas)

- **Salida**: un spec en `Borrador`, no código.
- **Independencia**: cada juego portado es una entrada nueva e independiente (id propio, portada propia). Los mocks de `lib/data.ts` (`caida`, `bloque-buster`, `rocas`, …) **no se tocan** aunque se parezcan, igual que `asteroids` vs `rocas`.
- **Fuente del catálogo**: el juego vive en la tabla `games` de Supabase (seed por migración). **No** se añade a `GAMES` en `lib/data.ts`.
- **Registro genérico**: si `lib/games/registry.ts` no existe, el spec incluye el paso 0 que lo crea y migra `asteroids`. Si ya existe, el spec solo registra el juego nuevo.
- **Infraestructura ya existente** (no se recrea en el spec): tablas `games` y `scores`, vista `game_stats`, RPC `submit_score`, RLS, `lib/db/*`, `lib/actions/scores.ts` (`submitScoreAction`), `lib/scores.ts` (nombre de 3 a 20 caracteres), estados vacíos del leaderboard.
- **Fuera de alcance por defecto**: controles táctiles, Auth, anti-trampas, rate limiting, tests automatizados, borrar mocks.

---

## Fase 1 — Contexto y lectura obligatoria

`$ARGUMENTS` es la carpeta de referencia (`03-tetris`, `04-arkanoid`…). Si está vacío, muestra `references/started-games` y pregunta cuál. Si la carpeta no existe, muestra las disponibles y pide corregirla.

Lee, **en este orden y completos**:

1. **El skill `/spec`**: `.claude/skills/spec/SKILL.md` y `.claude/skills/spec/template.md`. Son la fuente de las reglas de redacción (objetivo en una sola frase, "dentro/fuera" explícito, plan numerado donde cada paso deja el sistema funcional, criterios booleanos y verificables, decisiones Sí/No con justificación, riesgos) y del proceso de guardado (numeración, fecha, estado `Borrador`, `Depends on`, `specs/.spec-config.yml`). **Si algo de este skill contradice a `/spec` en formato o proceso, manda `/spec`**; este skill solo aporta el contenido específico de juegos.
2. **Los specs de `specs/` como referencia de formato**: como mínimo `05-juego-asteroides.md` y `06-leaderboard-y-tabla-games.md`, y los dos specs más recientes. Copia su idioma (español), sus títulos de sección, el estilo de la tabla de "Elemento / Cambio" y el vocabulario del estado (`Borrador`, `Aprobado`, `Implementado`).
3. `CLAUDE.md` y `AGENTS.md` (reglas del proyecto: `/frontend-design` para UI, guías de Next en `node_modules/next/dist/docs/01-app`).
4. **La plantilla de este skill**: `.claude/skills/nuevo-juego/plantilla-spec-juego.md`.
5. **El juego de referencia completo**: `game.js`, `levels.js`/`spritesheet.js` si existen, `index.html`, `style.css`, `README.md` y `CLAUDE.md` de `references/started-games/<carpeta>/`. Es la fuente de verdad de la jugabilidad.
6. **El código vivo de la receta** (para citar rutas y contratos reales, no inventados): `lib/games/asteroids/{types,entities,engine}.ts`, `components/games/asteroids-canvas.tsx`, `components/game-player.tsx`, `lib/db/games.ts`, `lib/actions/scores.ts`, `lib/scores.ts` y las migraciones de `supabase/migrations/`.

Después comprueba:

- Si el juego ya está portado (su id aparece en `lib/games/`, en `supabase/migrations/` o en `specs/`), **para** y avisa; no generes un spec duplicado.
- Si `lib/games/registry.ts` existe o no (decide si el plan lleva el paso 0).
- Con `mcp__supabase__execute_sql` (solo `select`): `select id, sort_order from public.games order by sort_order` para saber el siguiente `sort_order` y confirmar que el id propuesto no existe. Si Supabase no responde, déjalo anotado como "a comprobar al implementar" en vez de inventarlo.

## Fase 2 — Inventario de adaptaciones

Antes de preguntar, muestra al usuario una tabla "Original → Adaptación" con lo que el juego concreto necesita. Parte de esta lista y quita o añade según lo que realmente encuentres en el código:

| Si el original tiene…                                                          | Adaptación                                                                                         |
| ------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------- |
| Variables globales de módulo                                                   | Todo el estado dentro de `createXGame(canvas, callbacks)` (Strict Mode monta dos veces)            |
| `document.getElementById`, botones/overlays HTML (reiniciar, tema, puntuación) | Eliminar; la plataforma aporta HUD, pausa, FIN y modal                                             |
| `localStorage` (tema, récords)                                                 | Eliminar; la persistencia es Supabase                                                              |
| Overlay de canvas "GAME OVER"/victoria y reinicio con tecla                    | Quitar; `onGameOver` una sola vez y el motor deja de simular                                       |
| Listeners en `document`/`window`/`canvas`                                      | Registrar al crear el motor y quitar todos en `destroy()`                                          |
| Assets (spritesheet, imágenes, sonidos)                                        | Mover a `public/games/<id>/`; `Image`/`Audio` se crean dentro de la factory                        |
| `preventDefault` en teclas del juego                                           | Solo con el motor activo y el foco fuera de `input`/`textarea` (el modal tiene un campo de nombre) |
| Ratón/puntero sobre el canvas                                                  | Convertir coordenadas con `getBoundingClientRect` y la escala lógica/CSS                           |
| Pausa propia (tecla P/Esc, overlay con selector de nivel)                      | La pausa es la de la plataforma (`pause`/`resume`); quitar la propia                               |
| Sin vidas o sin niveles (p. ej. Tetris)                                        | Decidir qué se emite en `lives`/`level` del snapshot y cómo se muestra en el HUD                   |
| Proporción distinta de 4:3                                                     | Decisión de diseño con `/frontend-design` dentro de `.crt-screen`                                  |
| Sonido                                                                         | Mantenerlo solo si el original lo tiene y no rompe la pausa/`destroy`; si no, fuera de alcance     |

## Fase 3 — Preguntas

Usa `AskUserQuestion` (en español), en **un solo bloque de 3 a 4 preguntas** y de nuevo si queda algo ambiguo. Pon tu recomendación primero. Pregunta solo lo que el juego no resuelva por sí mismo:

1. **Identidad**: `id` (slug en minúsculas), título visible en mayúsculas, categoría (`ARCADE|PUZZLE|SHOOTER|VERSUS`) y color (`cyan|magenta|yellow|green`). Propón valores concretos que no choquen con los existentes.
2. **Textos**: propón `short` y `long` (tono del resto del catálogo) y pide ajustarlos solo si hace falta.
3. **`max_score`**: calcula una puntuación máxima realista a partir del scoring del motor y proponla con holgura (×2–3). Explica el cálculo en una línea. No copies `1000000` a ciegas.
4. **Específicos del juego**: lo que la Fase 2 dejó abierto (qué emitir en vidas/nivel si no aplican, proporción del canvas, sonido, controles de ratón).

Si el usuario quiere saltarse las preguntas, avísale ("Las preguntas ahora ahorran horas después") y, si insiste, registra en Decisiones "Definición rápida sin aclaración detallada", como indica `/spec`.

Si el juego es tan grande que pide más de un spec (p. ej. 5 niveles + modos), propón dividirlo.

## Fase 4 — Escribir y guardar el spec

Sigue las Fases 3 y 4 del skill `/spec` (leído en la Fase 1), rellenando `plantilla-spec-juego.md`:

1. Número = mayor número de `specs/` + 1, con dos dígitos. Archivo: `specs/NN-juego-<id>.md`. Si ya existe, pregunta antes de tocarlo.
2. Fecha = la del contexto de sesión. Estado = `Borrador`. **Nunca** `Aprobado`: lo cambia el humano.
3. `Depends on: SPEC 05, SPEC 06` (y los que correspondan). Comprueba que cada spec referenciado exista en `specs/`.
4. Reemplaza todos los marcadores de la plantilla (`<id>`, `<TÍTULO>`, `<max_score>`, etc.) con las respuestas; no dejes marcadores sin resolver. Usa solo rutas que existan o que el propio spec cree.
5. Incluye el **paso 0 (registro genérico)** solo si `lib/games/registry.ts` no existe; si existe, sustitúyelo por "registrar el juego en el registro".
6. Escribe los criterios de aceptación específicos del juego (puntos por acción, niveles, vidas, power-ups, condición de victoria/derrota) a partir de las reglas reales del original, con valores concretos y verificables.
7. Si falta información para alguna sección, desarrolla esa sección con el usuario antes de guardar (modo sección a sección de `/spec`); si no falta nada, guarda el spec completo sin pedir confirmación intermedia.
8. Si `specs/.spec-config.yml` no existe, créalo con el contenido por defecto del skill `/spec`; si existe, no lo toques.

## Fase 5 — Confirmar y parar

Informa de:

- Ruta del spec creado y que está en `Borrador`; debe revisarlo y cambiarlo a `Aprobado`.
- Resumen en 3–4 líneas: id, título, `max_score`, si lleva el paso 0 de registro.
- Siguiente paso: `/spec-impl NN-juego-<id>` una vez aprobado.

**Para aquí.** No propongas implementar, no escribas código, no apliques migraciones.

---

## Reglas duras

- Nunca escribir código ni aplicar migraciones desde este skill; solo `specs/`.
- Nunca marcar el spec como `Aprobado`.
- Nunca inventar rutas, tablas ni funciones: lo que se cite existe (verificado en la Fase 1) o lo crea el propio spec.
- No tocar mocks ni su portada.
- No recrear infraestructura de SPEC 06 (tablas, RPC, RLS): el spec solo añade el seed del juego.
- No añadir claves `secret`/`service_role` ni políticas de `insert` públicas; la escritura va solo por `submit_score` vía `submitScoreAction`.
- Cualquier UI nueva del spec (portada, ajustes CRT, HUD sin vidas) se asigna a `/frontend-design`.

## Notas por juego de referencia

- **02-asteroids**: ya portado (SPEC 05 y 06). No generar spec.
- **03-tetris**: tablero 10×20 vertical (no 4:3, decidir encaje en `.crt-screen`); quitar botón de tema y `localStorage`; no hay vidas (usar nivel y, si se quiere, líneas); puntuación por líneas × nivel + soft/hard drop; pausa y reinicio de la plataforma.
- **04-arkanoid**: spritesheet y sonidos a `public/games/arkanoid/`; el ratón se escucha sobre el canvas con escala 800/rect.width; se quita el overlay de pausa con selector de nivel; 5 niveles, 3 vidas, 10 pts por bloque; el overlay de victoria final debe disparar `onGameOver`.
