# Memoria de skin-designer

- [Estado de skins](project_skins_state.md) — infra compartida YA creada (2026-12-01); asteroids, arkanoid, snake, tetris y frogger (2026-12-04) con skins completos; paletas de referencia

## Decisiones y preferencias

- Selector en el reproductor (`GamePlayer`), persistido en `localStorage` (`av-skin:<id>`). Etiqueta del grupo en el HUD: "Estilo".
- Selector = `<select>` nativo, nunca botones (el usuario lo reiteró el 2026-12-01).
