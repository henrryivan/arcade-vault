---
name: project-skins-state
description: Estado de la infra compartida de skins y de los skins por juego (qué existe, decisiones de paleta)
metadata:
    type: project
---

Actualizado 2026-12-01 (rama 04-skin-designer, sin commit).

**Infra compartida YA EXISTE (no recrear):** `lib/games/skins.ts` (SkinId, SKIN_IDS, DEFAULT_SKIN, SKIN_LABELS, SkinSwatch(es), isSkinId, skinStorageKey), `lib/games/use-skin.ts` (useSyncExternalStore, server snapshot = classic, respaldo en memoria), `components/skin-selector.tsx` (`<select>` nativo + swatch del skin activo; el usuario rechazó los botones porque no caben en el HUD; stopPropagation de teclas para que no lleguen al motor en window, blur tras elegir con ratón), CSS `.skin-select-row/.skin-select/.skin-swatch` en globals.css tras `.hud-actions`. Registro: `skins?: boolean` + `swatches?: SkinSwatches`; GamePlayer muestra el selector solo si ambos existen. GameCanvasProps.skin y GameHandle.setSkin? opcionales.

**Juegos con skins:**

- asteroids: completo. Paleta en `lib/games/asteroids/skins.ts` (AsteroidsPalette con glow = shadowBlur; partículas sin glow por coste). Motor acepta `initialSkin` y expone `setSkin` (redibuja si no corre).
    - neon: tokens de plataforma (#00f5ff nave, #ff006e asteroides 5.5:1, #f5ff00 balas, #00ff88 power-up, glow 12).
    - retro: fósforo verde #021208 / #33ff66 / #b8ffc8 + ámbar #ffb000, glow 4.

**Why:** para no rehacer la infra ni repetir paletas en otros juegos.
**How to apply:** para un juego nuevo, solo crear `lib/games/<id>/skins.ts` + swatches, conectar motor/canvas y añadir `skins: true, swatches` en el registro. El patrón neón/retro de asteroids sirve de referencia de coherencia.
