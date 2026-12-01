---
name: feedback-lecciones-checklist
description: Trampas no obvias detectadas al diseñar specs de juego (HUD de vidas, max_score, límites de edición)
metadata:
    type: feedback
---

- `GamePlayer` inicia y reinicia `lives` a 3. Si un juego tiene ≠3 vidas (p. ej. 6 domos), el motor debe emitir al crearse y `restart()` debe poner `lastEmitted = null`; si no, JUGAR DE NUEVO tras FIN sin perder vidas deja 3 corazones. Hay un frame de 3 corazones al montar (aceptado, sin tocar `GamePlayer`).
- La etiqueta de `lives` es fija "Vidas" con `♥` por unidad: con 6+ comprobar 390 px.
- Las sugerencias de game-planner traen `max_score` aproximados; recalcular siempre con las reglas y justificar la desviación. Juegos finitos (nº de oleadas fijo) dan máximo teórico exacto.
- Aunque el agente que me invoca pida anotar estado en `references/game-suggestions.md`, mi rol no lo permite: reportarlo para `game-planner`.
- Sin assets en `references/source-assets` (solo snake-assets): dibujar con formas de canvas, sin `public/games/<id>/`.

**Why:** fallos encontrados al repasar el checklist en la sesión de cupula (2026-12-01).
**How to apply:** revisar estos puntos en cada spec 01 nuevo. Ver [[project-sesiones]].
