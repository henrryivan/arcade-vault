# Memoria de game-performance-booster

- [Estado de rendimiento por juego](#estado-de-rendimiento-por-juego)

## Estado de rendimiento por juego

- **frogger** (SPEC 13, 2026-12-04): optimizado. Headless Chromium, producción con `NEXT_PUBLIC_PERF=1`: FPS mediana clásico 50 → 100, neón 25 → 100, retro 33 → 100; `draw` p95 ≈ 1,2 → 0,9 ms. Técnicas: `alpha:false`, `scene` reutilizada, fondo cacheado, ondas por patrón, sprites con glow horneado, HUD cacheado por `hudKey`. Overlay CRT sin coste medible: no se tocó.
- **asteroids, tetris, arkanoid, snake**: sin auditar. Usan `shadowBlur` en directo y `getContext("2d")` sin `alpha:false`.

## Decisiones y preferencias

- Un juego por invocación; audita, mide (Playwright sobre build de producción con `?perf=1`) e implementa sin commits.
- Selector de skin = `<select>` nativo, nunca botones.
- La mejora real se ve en FPS mediana/mínimo, no en `draw` p95 (solo mide emisión de comandos).
