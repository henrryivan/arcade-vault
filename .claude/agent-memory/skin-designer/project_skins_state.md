---
name: project-skins-state
description: Estado de la infra compartida de skins y de los skins por juego (qué existe, decisiones de paleta)
metadata:
    type: project
---

Actualizado 2026-12-04 (frogger en rama spec-13-frogger-core; resto en 04-skin-designer).

**Infra compartida YA EXISTE (no recrear):** `lib/games/skins.ts` (SkinId, SKIN_IDS, DEFAULT_SKIN, SKIN_LABELS, SkinSwatch(es), isSkinId, skinStorageKey), `lib/games/use-skin.ts` (useSyncExternalStore, server snapshot = classic, respaldo en memoria), `components/skin-selector.tsx` (`<select>` nativo + swatch del skin activo; el usuario rechazó los botones porque no caben en el HUD; stopPropagation de teclas para que no lleguen al motor en window, blur tras elegir con ratón), CSS `.skin-select-row/.skin-select/.skin-swatch` en globals.css tras `.hud-actions`. Registro: `skins?: boolean` + `swatches?: SkinSwatches`; GamePlayer muestra el selector solo si ambos existen. GameCanvasProps.skin y GameHandle.setSkin? opcionales.

**Juegos con skins:**

- asteroids: completo (commit c6eeb48). `lib/games/asteroids/skins.ts`.
    - neon: #00f5ff nave, #ff006e asteroides, #f5ff00 balas, #00ff88 power-up, glow 12.
    - retro: fósforo verde #021208 / #33ff66 / #b8ffc8 + ámbar #ffb000, glow 4.
- snake: completo 2026-12-01 (sin commit; tsc/lint limpios en snake, build bloqueado entonces por tetris a medias de otro agente). `lib/games/snake/skins.ts` (SnakePalette: bg, grid, border, head, body, bodyInner, eyes, fruitHalo(+Blur), radius, glow).
    - classic = originales (#070600, #f5ff00, ojos #0a0800, halo amarillo 12).
    - neon: bg #000, cabeza #00f5ff, cuerpo #00ff88, borde cian 0.5, halo fruta #ff006e, glow 10.
    - retro: fósforo #021208 / cuerpo #33ff66 / cabeza #b8ffc8, halo ámbar #ffb000, radius 1.
    - Frutas son sprites PNG: no se recolorean, solo cambia el halo.
    - Contraste mínimo: cola (alfa 0.55) ≥4.8:1; borde de pared ≥3:1 (alfa ≥0.4 cian/verde).
- arkanoid: completo 2026-12-01 (sin commit; tsc/lint limpios en arkanoid). Usa spritesheet, así que `ArkanoidPalette.render: "sprites" | "tube" | "pixel"`: classic = sprites originales intactos (colores de bloque muestreados del PNG con sharp, solo para la muestra); neon/retro = dibujo vectorial (`draw*Flat` en entities.ts), sin assets. Ojo: nombres de sprite no casan con su color real ("green" es azul, "magenta" morado, "hotpink" naranja, "cyan" turquesa); el neón respeta el tono real.
    - neon: bloques tubo (contorno 2px + relleno 22%) #ff006e/#f5ff00/#00ff88/#b45cff/#ff8a1f/#00f5ff/#c7d0e0, paleta #00f5ff, bola #fff, glow 10. Mínimo 5.5:1.
    - retro: #021208, verdes + ámbar, ladrillos macizos con raya, bola cuadrada ámbar, glow 4. Mínimo 8.3:1.
- tetris: completo 2026-12-01 (sin commit; tsc/lint/build limpios con los 4 juegos). `lib/games/tetris/skins.ts` (TetrisPalette: canvasBg, boardBg, grid, border, label, value, control, pieces[1..8], highlight, glow). Colores eliminados de entities.ts; drawBlock/drawGrid reciben la paleta; glow solo en bloques sólidos (no en la pieza fantasma, alfa 0.2). Swatch = piezas I, T, Z sobre boardBg.
    - neon: bg #000/#05050c, borde #ff006e, piezas #00f5ff #f5ff00 #c84bff #00ff88 #ff006e #4d9bff #ff9500 #b8b8d0, glow 10.
    - retro: #021208/#031a0c, 6 verdes de fósforo + ámbar #ffb000/#ffd27a, sin highlight, glow 3.
    - Excepción conocida: classic label #555570 sobre #1a1a25 = 2.4:1 (no cumple 4.5) pero classic debe ser exacto (spec 07); avisado al usuario.

- frogger: completo 2026-12-04 (rama spec-13-frogger-core, sin commit; tsc/lint/build limpios). `lib/games/frogger/skins.ts` (FroggerPalette = antiguo COLORS de render.ts + `glow`); render.ts recibe la paleta como parámetro (`drawScene(ctx, scene, palette)`), `setGlow` por entidad. Swatch = rana, coche 0, tronco sobre riverBg.
    - neon: carretera #000, río #000a1f, coches #ff006e/#f5ff00/#4d9bff, troncos #d04e00 (borde #ff8a1f), tortugas #a040ff, rana #39ff14, glow 10.
    - retro: #010a05/#031c10/#0a3318, coches #33ff66/#ffb000/#b8ffc8, troncos ámbar #a86a00, tortugas #18a040, rana #d8ffb0, glow 3.
    - Clave de diseño: troncos/tortugas con luminancia media para que la rana encima siga ≥3:1 (neón 3.2/3.3, retro 4.0/3.1). Excepciones classic (exacto, no se toca): tronco/río 2.8, rana/tortuga 1.5. Tortuga sumergida es fantasma (~2.2-2.7) a propósito.

**Gotcha:** el hook de formato (eslint --fix prefer-const) convierte `let palette` en `const` si se edita antes de añadir `setSkin`; añadir setSkin en la misma edición o revisar con tsc.

**Why:** para no rehacer la infra ni repetir paletas en otros juegos.
**How to apply:** para un juego nuevo, solo crear `lib/games/<id>/skins.ts` + swatches, conectar motor/canvas y añadir `skins: true, swatches` en el registro. Si el juego usa sprites, mantenerlos en classic y dibujar vectorial en neon/retro (cambio mínimo y aditivo: puede haber agentes en paralelo editándolo). El patrón neón/retro de asteroids/snake sirve de referencia de coherencia.
