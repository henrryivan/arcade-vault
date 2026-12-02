# Memoria de mobile-porter

- [Estado móvil](project_mobile_state.md) — infra de SPEC 11 ya creada (2026-12-02); los 4 juegos con mando y su mapeo

## Decisiones y preferencias

- Verificación solo estática (tsc, lint, build); sin Playwright. La emulación y el Samsung real quedan como lista manual para el humano.
- Selector de skin = `<select>` nativo, nunca botones.
- Un juego por invocación; audita e implementa sin commits.
