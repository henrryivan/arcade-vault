---
name: project-mobile-state
description: Estado de la infraestructura táctil (SPEC 11) y mapeo del mando por juego
metadata:
    type: project
---

Infra de SPEC 11 ya creada y fusionada (PR #19, 2026-12-02): `lib/games/touch.ts`, `lib/use-coarse-pointer.ts`, `components/touch-controls.tsx`, `touch: TouchLayout` obligatorio en `RegisteredGame`, HUD compacto y disposición retrato/horizontal en `components/game-player.tsx` + `app/globals.css`. No recrearla.

Mapeo actual (de `lib/games/registry.ts`):

| Juego     | ↑       | ↓                | ←                 | →                  | A            | B             |
| --------- | ------- | ---------------- | ----------------- | ------------------ | ------------ | ------------- |
| asteroids | ArrowUp | —                | ArrowLeft         | ArrowRight         | Space        | —             |
| tetris    | —       | ArrowDown (60ms) | ArrowLeft (110ms) | ArrowRight (110ms) | KeyX (rotar) | Space (caída) |
| arkanoid  | —       | —                | ArrowLeft         | ArrowRight         | —            | —             |
| snake     | ArrowUp | ArrowDown        | ArrowLeft         | ArrowRight         | —            | —             |

**Why:** referencia para portar juegos nuevos con el mismo patrón.
**How to apply:** `repeatMs` solo si el motor necesita repetición por toque (como Tetris); estado mantenido o un toque no lo necesitan.
