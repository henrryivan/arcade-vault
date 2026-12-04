# SPEC 12 — Apariencia del gamepad MK-II en los controles táctiles

> **Status:** Aprobado
> **Depends on:** SPEC 11
> **Date:** 2026-12-02
> **Objective:** Rediseñar el mando táctil virtual (`components/touch-controls.tsx` y sus estilos) para que se vea igual que el gamepad MK-II de `references/gamepad-assets/` (carcasa neón, cruz con hub central y botones B cian y A magenta), sin cambiar cómo envía las teclas a los juegos.

## Por qué existe este spec

El SPEC 11 dejó un mando táctil funcional pero con un diseño provisional: cruceta de 56 px con esquinas chaflanadas, botones A y B en diagonal con B amarillo y sin carcasa. El usuario preparó una referencia visual, el **Gamepad MK-II** (`references/gamepad-assets/gamepad.html` y la captura `gamepad-neon.png`): una carcasa con degradado oscuro y borde cian, cruz de teclas hundibles con un rombo cian pulsante en el centro, y dos botones redondos con relieve, B cian a la izquierda y A magenta a la derecha, con anillo discontinuo al pulsarlos.

Este spec es **solo de apariencia**: el contrato de teclas (`TouchLayout`, `pressKey`, `releaseKey`, `releaseAll`), el multitoque con Pointer Events, el repetido automático, la detección `(pointer: coarse)` y las reglas de liberación de teclas del SPEC 11 no cambian. La referencia también reacciona al teclado físico y al ratón; eso queda fuera: el mando sigue siendo exclusivo de pantallas táctiles.

La referencia es HTML y CSS planos y está en `references/` (que no se edita ni se lintea): se **porta** a CSS de `app/globals.css` y al JSX del componente, no se importa. Por regla de `CLAUDE.md`, el diseño se hace con `/frontend-design`.

## Alcance

**Dentro:**

- **Carcasa** (`.gp`) alrededor del mando en **retrato**: degradado `#1c1c28 → #0c0c14`, borde cian de 1 px a baja opacidad, esquinas de 22 px (16 px en móvil estrecho), sombra neón inferior, marco interior a 4 px (`::before`) y textura de puntos de 8 px (`::after`). Sin carcasa en horizontal (ver más abajo).
- **Cruz** de 156 × 156 px (144 px en `max-width: 620px`) con cuatro teclas de 50 px (46 px en móvil estrecho), esquinas de 10 px, relieve (`box-shadow` inferior de 4 px) y flechas SVG triangulares de 22 px. Al pulsar: la tecla se hunde 3 px y se ilumina en cian (borde, relleno interior y `drop-shadow` en la flecha).
- **Hub central** de la cruz con un rombo cian (`clip-path`) que pulsa (`@keyframes` de opacidad y escala, 2 s). La animación se desactiva con `prefers-reduced-motion`.
- **Botones B y A**: redondos de 74 px (64 px en móvil estrecho), en una fila con B cian a la izquierda y A magenta a la derecha, borde de 2 px del color del botón, brillo especular, relieve de 6 px y resplandor de color. Al pulsar: bajan 4 px, escalan 0,97 y aparece el **anillo discontinuo** (`.ab-ring`, a −8 px) con opacidad completa. Letra en `--pixel` de 22 px con `text-shadow` neón.
- **Etiqueta pequeña** bajo la letra (`FUEGO`, etc.) se conserva cuando el juego define `label` en su `TouchBinding`.
- **Se dibuja siempre todo**: las cuatro flechas, el hub y los botones A y B aparecen en todos los juegos. Los botones sin asignación en el `TouchLayout` del juego salen con opacidad ≈ 0,3, `disabled` y `aria-disabled`, sin enviar teclas, sin hundirse al tocarlos y sin resplandor. Esto reemplaza la regla del SPEC 11 "un botón sin asignar no se dibuja".
- **Área táctil mínima de 56 × 56 px** (criterio del SPEC 11) con aspecto visual de la referencia (50/46 px y 74/64 px): un pseudo-elemento transparente extiende el área de pulsación de cada botón hasta 56 px sin cambiar el dibujo.
- **Retrato**: la carcasa completa en la franja bajo el canvas, dentro de la carcasa del reproductor, con la cruz a la izquierda y B/A a la derecha.
- **Horizontal** (844×390): sin carcasa; cruz y B/A siguen en los lados, superpuestos y semitransparentes como en el SPEC 11, con el nuevo estilo de teclas y botones. El hueco reservado a cada lado se ajusta al nuevo ancho de la cruz y de la fila B/A.
- Marcado nuevo en `components/touch-controls.tsx` (carcasa, hub, anillo) y limpieza de las clases `.tc-*` obsoletas (cruz chaflanada, botones diagonales, B amarillo).

| Elemento                                                                   | Cambio                                                                                                   |
| -------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| `components/touch-controls.tsx`                                            | Nuevo marcado: carcasa, cruz con hub, fila B/A con anillo; dibuja siempre los 6 botones                  |
| `app/globals.css`                                                          | Reescribe la sección "mando táctil" y los ajustes del mando en horizontal; añade el `@keyframes` del hub |
| `components/game-player.tsx`                                               | Solo si hace falta ajustar el contenedor `.tc-deck` a la nueva carcasa; sin cambios de lógica            |
| `lib/games/touch.ts`, `lib/games/registry.ts`, `lib/use-coarse-pointer.ts` | Sin cambios                                                                                              |
| `lib/games/*/engine.ts`, `components/games/*`                              | Sin cambios                                                                                              |
| Supabase (`games`, `scores`, RPC, RLS)                                     | Sin cambios                                                                                              |
| `references/`                                                              | Sin cambios (solo lectura)                                                                               |

**Fuera de alcance (para specs futuros):**

- Mostrar el gamepad en escritorio, iluminar las teclas con el teclado físico o responder al ratón (comportamiento de `gamepad.html` que no se porta).
- Cambiar qué teclas dispara cada botón, añadir botones nuevos (Start, Select, gatillos) o cambiar el `TouchLayout`.
- Vibración háptica, sonido de pulsación, pantalla completa, bloqueo de orientación.
- Controles personalizables (tamaño, posición, opacidad, zurdos).
- Cambios en el HUD compacto, el canvas, el modal o las demás páginas.
- Usar la fuente JetBrains Mono de la referencia: el mando solo lleva texto en `--pixel` (Press Start 2P), que el proyecto ya carga.
- Tests automatizados.

## Modelo de datos

No hay tablas, migraciones ni tipos nuevos. `TouchLayout`, `TouchBinding` y `TouchButtonId` (`lib/games/touch.ts`) se mantienen tal cual. El único cambio de contrato es de presentación:

- Un `TouchButtonId` ausente del `layout` ya no se omite: se dibuja en estado **inerte** (atenuado, `disabled`, `aria-disabled="true"`).
- Mapa de colores y posición (solo CSS): `B` → cian y a la izquierda; `A` → magenta y a la derecha.

Tokens: se reutilizan `--cyan`, `--magenta`, `--bg` y `--pixel` de `app/globals.css`. Los valores propios de la carcasa (`#1c1c28`, `#0c0c14`, `rgba(0, 245, 255, 0.18)`, etc.) van como variables locales de `.gp` y no se añaden al `@theme`.

## Plan de implementación

Antes de empezar, leer `references/gamepad-assets/gamepad.html` completo y `components/touch-controls.tsx`, las secciones `.tc*` y las reglas del mando en horizontal de `app/globals.css`, y el montaje de `.tc-deck` en `components/game-player.tsx`. Cada paso termina con `npx tsc --noEmit` y `npm run lint` sin errores.

1. **Marcado.** Reescribir el JSX de `components/touch-controls.tsx`: contenedor `.gp` con la cruz (`.gp-dpad` con cuatro `.dp` y el `.dp-hub` con su rombo) y la fila de acciones (`.gp-actions` con `.ab.b` y `.ab.a`, cada uno con `.ab-ring` y `.ab-letter`, más `.tc-label` si hay `label`). Dibujar siempre los 6 botones: los que no estén en el `layout` reciben `disabled`, `aria-disabled` y un atributo `data-idle`. No tocar `onDown`/`onEnd`, `release`, `releaseEvery` ni los efectos. Verificar con `tsc` y que en un juego con todos los botones nada cambia en el envío de teclas.
2. **Estilos de la carcasa y la cruz** en `app/globals.css` con `/frontend-design`, portando de `gamepad.html` lo de `.gp`, `.dp`, `.dp-hub` y `@keyframes pulse-led` (renombrado a `tc-pulse` si hay riesgo de choque) y quitando las clases `.tc-key`, `.tc-up`, `.tc-left`, `.tc-right`, `.tc-down` y `.tc-dpad` antiguas. Verificar en retrato (390×844) con emulación táctil que se parece a `gamepad-neon.png`.
3. **Estilos de los botones B y A**: portar `.ab`, `.ab-ring` y el estado pulsado (`data-pressed`), fila con B a la izquierda y A a la derecha, quitando `.tc-actions`, `.tc-a`, `.tc-b` y `.tc-letter` antiguos (el texto de la etiqueta sigue con `.tc-label`). Verificar en retrato que el estado pulsado se ve y que dos botones se mantienen a la vez.
4. **Estado inerte** de los botones sin asignar (`data-idle`): opacidad ≈ 0,3, sin sombra de brillo, sin animación de hundir, `cursor: default`. Verificar en Arkanoid (sin ↑ ↓ ni A/B) y en Snake (sin A/B) que se ven atenuados y no envían ninguna tecla (consola: ningún `keydown`).
5. **Área táctil de 56 px** con un `::before` transparente en `.dp` y `.ab`, y verificación en el navegador de que la caja de pulsación mide ≥ 56 × 56 px y que no hay solapamientos que roben pulsaciones entre flechas contiguas.
6. **Disposición horizontal**: quitar la carcasa (`.gp` sin fondo, borde, sombra ni pseudo-elementos) bajo `(orientation: landscape)` en pantallas táctiles, teclas y botones semitransparentes y ajustar el hueco lateral que `.crt-screen` reserva (hoy 380 px en total) al ancho real de la cruz y de la fila B/A. Verificar los 4 juegos a 844×390: canvas completo, mando sin tapar el área principal y sin scroll horizontal. Ajustar `.tc-deck` en `game-player.tsx` solo si hace falta.
7. **Pulido y revisión final**: `prefers-reduced-motion`, `focus-visible`, contraste de las flechas y del anillo sobre el fondo del juego, `grep` de que no quedan reglas `.tc-key`, `.tc-up`… huérfanas, comprobación de los criterios de aceptación en emulación (390×844 y 844×390) y en el Samsung real, y `npm run build`.

## Criterios de aceptación

- [ ] `npm run build`, `npm run lint` y `npx tsc --noEmit` terminan sin errores ni warnings nuevos.
- [ ] En retrato (390×844) el mando se ve dentro de una carcasa con degradado oscuro, borde cian, marco interior y textura de puntos, comparable a `references/gamepad-assets/gamepad-neon.png`.
- [ ] La cruz tiene 4 teclas con flechas triangulares y un hub central con un rombo cian que pulsa; la fila de acciones muestra B (cian) a la izquierda y A (magenta) a la derecha, redondos y con relieve.
- [ ] Al pulsar una flecha se hunde ≈ 3 px y se ilumina en cian; al pulsar A o B baja ≈ 4 px, brilla y muestra el anillo discontinuo; al soltar vuelve al estado normal.
- [ ] Los 6 botones se dibujan en los 4 juegos. En Arkanoid ↑, ↓, A y B salen atenuados e inertes; en Snake A y B; en Asteroides ↓, B; en Tetris ↑. Un botón inerte no envía ninguna tecla, no se hunde y el lector de pantalla lo anuncia como deshabilitado.
- [ ] La etiqueta pequeña (`label`) sigue visible bajo la letra en los botones que la definen.
- [ ] Cada botón tiene un área de pulsación de al menos 56 × 56 px, aunque se dibuje más pequeño (50 / 46 px en la cruz, 74 / 64 px en A/B).
- [ ] El comportamiento no cambia respecto al SPEC 11: Asteroides gira, empuja y dispara a la vez; Tetris repite ← → ↓ al mantener; Arkanoid mueve la pala mientras se mantiene; Snake gira y ignora la reversa; soltar emite `keyup`; no quedan teclas pegadas al pausar, en FIN, con el modal, al ocultar la pestaña ni al desmontar.
- [ ] En horizontal (844×390) no hay carcasa; cruz y B/A se superponen a los lados, semitransparentes, con el nuevo estilo, sin tapar el área principal del juego, con el canvas completo y sin scroll horizontal.
- [ ] El mando se oculta con el modal "FIN DEL JUEGO" y vuelve con JUGAR DE NUEVO, igual que antes.
- [ ] En escritorio con puntero fino el mando no aparece, ni siquiera a 390 px, y la pantalla de juego no cambia.
- [ ] Mantener pulsado un botón no abre menú contextual, no selecciona texto ni hace scroll o zoom.
- [ ] Con `prefers-reduced-motion: reduce` el rombo del hub no se anima.
- [ ] No quedan clases `.tc-key`, `.tc-up`, `.tc-left`, `.tc-right`, `.tc-down` ni estilos de botones diagonales o B amarillo en `app/globals.css` ni en el componente.
- [ ] `lib/games/**`, `lib/use-coarse-pointer.ts`, `components/games/*` y `references/` no tienen cambios en el diff.
- [ ] La consola no muestra errores ni warnings de hidratación en `/juegos/snake/jugar`.
- [ ] El diseño se comprueba en el Samsung real desde `http://192.168.50.34:3000` sin errores de origen bloqueado.

## Decisiones

- **Sí:** portar la apariencia de `gamepad.html` a CSS y JSX del proyecto. La referencia vive en `references/` y no se importa ni se edita.
- **Sí:** solo táctil. Decisión del usuario: se mantiene `(pointer: coarse)` del SPEC 11; las teclas que se iluminan con el teclado y el ratón de `gamepad.html` no se portan.
- **Sí:** dibujar siempre cruz completa y A/B, con los no asignados atenuados e inertes. Decisión del usuario; reemplaza la regla del SPEC 11 "un botón sin asignar no se dibuja" y deja el mando idéntico en todos los juegos.
- **Sí:** B cian a la izquierda y A magenta a la derecha en fila, como la referencia. Sustituye la diagonal y el B amarillo del SPEC 11.
- **Sí:** conservar la etiqueta pequeña (`FUEGO`, etc.) bajo la letra. Da la pista de qué hace cada botón y no existe en la referencia, así que se añade por encima de ella.
- **Sí:** aspecto de la referencia con área táctil ≥ 56 px (pseudo-elemento). Mantiene el criterio de accesibilidad del SPEC 11 sin deformar el diseño.
- **No:** escalar todo a 56 px ni usar 50/46 px sin más. Lo primero se aleja de la referencia; lo segundo incumple el mínimo táctil.
- **Sí:** carcasa en retrato y botones sueltos y semitransparentes en horizontal. En horizontal un panel taparía el juego y obligaría a reducir el canvas.
- **No:** carcasa en horizontal (dos medias carcasas).
- **No:** importar `gamepad.html` ni cargar JetBrains Mono. El mando solo lleva `--pixel`, ya disponible en el proyecto.
- **Sí:** no tocar la lógica de entrada, el registro ni los motores. Es un cambio visual y debe poder revertirse tocando solo el componente y el CSS.

## Riesgos

| Riesgo                                                                                            | Mitigación                                                                                                              |
| ------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| Los pseudo-elementos de 56 px de flechas contiguas se solapan y roban pulsaciones                 | La cruz de la referencia deja 3 px entre teclas: el área extendida solo llega al borde vecino; se verifica en el paso 5 |
| La carcasa más alta que el mando anterior empuja el canvas fuera de la pantalla en retrato        | Verificar 390×844 sin scroll vertical dentro del reproductor; reducir el relleno de la carcasa si hace falta            |
| Más ancho de mando en horizontal estrecha el canvas (el hueco reservado de 380 px se queda corto) | Recalcular el hueco con el ancho real de cruz y B/A (paso 6) y verificar los 4 juegos a 844×390                         |
| Botones atenuados confundidos con botones activos                                                 | Opacidad ≈ 0,3 sin brillo ni hundimiento, `aria-disabled`; revisión visual en Arkanoid y Snake                          |
| Resplandores y `drop-shadow` pesados degradan el rendimiento en móviles modestos                  | Solo `box-shadow` y `filter` en el estado pulsado; revisar en el Samsung real                                           |
| Animación del hub distrae o marea                                                                 | Se desactiva con `prefers-reduced-motion`; solo el rombo anima                                                          |
| Nombre de `@keyframes` (`pulse-led`) choca con uno existente                                      | `grep` antes de añadirlo; usar `tc-pulse` si hace falta                                                                 |
| Mantener las clases antiguas por error deja CSS muerto                                            | Criterio de aceptación con `grep` de `.tc-key` y compañía en el paso 7                                                  |

## Qué **no** está en este spec

- Mostrar el gamepad en escritorio o reaccionar al teclado y al ratón.
- Nuevos botones, cambio de teclas o del `TouchLayout`.
- Háptica, sonido, pantalla completa o bloqueo de orientación.
- Personalización del mando (tamaño, posición, zurdos).
- Cambios en el HUD compacto, el modal, los motores o la base de datos.
- Tests automatizados.

Cada uno de estos puntos, si se aborda, va en su propio spec.
