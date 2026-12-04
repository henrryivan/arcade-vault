# Memoria de mobile-porter

- [Estado móvil](project_mobile_state.md) — infra SPEC 11 (2026-12-02); 5 juegos con mando (frogger 2026-12-04) y su mapeo

## Decisiones y preferencias

- Verificación solo estática (tsc, lint, build); sin Playwright. La emulación y el Samsung real quedan como lista manual para el humano.
- Selector de skin = `<select>` nativo, nunca botones.
- Un juego por invocación; audita e implementa sin commits.
