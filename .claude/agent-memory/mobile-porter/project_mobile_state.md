---
name: project-mobile-state
description: Estado de la infraestructura táctil (SPEC 11) y mapeo del mando por juego (asteroids, tetris, arkanoid, snake, frogger)
metadata:
    type: project
---

Infra de SPEC 11 ya creada y fusionada (PR #19, 2026-12-02): `lib/games/touch.ts`, `lib/use-coarse-pointer.ts`, `components/touch-controls.tsx`, `touch: TouchLayout` obligatorio en `RegisteredGame`, HUD compacto y disposición retrato/horizontal en `components/game-player.tsx` + `app/globals.css`. No recrearla. Nota: `TouchControls` dibuja atenuados (`data-idle`) los botones sin asignar en vez de ocultarlos (SPEC 12).

Mapeo actual (de `lib/games/registry.ts`):

| Juego     | ↑       | ↓                | ←                 | →                  | A            | B             |
| --------- | ------- | ---------------- | ----------------- | ------------------ | ------------ | ------------- |
| asteroids | ArrowUp | —                | ArrowLeft         | ArrowRight         | Space        | —             |
| tetris    | —       | ArrowDown (60ms) | ArrowLeft (110ms) | ArrowRight (110ms) | KeyX (rotar) | Space (caída) |
| arkanoid  | —       | —                | ArrowLeft         | ArrowRight         | —            | —             |
| snake     | ArrowUp | ArrowDown        | ArrowLeft         | ArrowRight         | —            | —             |
| frogger   | ArrowUp | ArrowDown        | ArrowLeft         | ArrowRight         | —            | —             |

Frogger (2026-12-04, rama spec-13-frogger-core): sin `repeatMs` a propósito (un toque = un salto; el motor solo lee keydown con un salto en cola, no keyup). Canvas 640×560 (8:7): se añadió `.crt-screen > canvas { object-fit: contain }` solo en la media query táctil/estrecha. En escritorio sigue estirado a 4:3 (pendiente de decisión del usuario: regla global o cambio en frogger-canvas). El HUD interno del canvas (12px) queda ilegible en móvil (~5,5px) pero duplica el HUD de la plataforma.

**Why:** referencia para portar juegos nuevos con el mismo patrón.
**How to apply:** `repeatMs` solo si el motor necesita repetición por toque (como Tetris); estado mantenido o un toque no lo necesitan. Para canvas no 4:3, comprobar la deformación también en escritorio.
