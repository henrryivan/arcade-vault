# SPEC 11 — Controles táctiles y reproductor móvil

> **Status:** Aprobado
> **Depends on:** SPEC 05, SPEC 07, SPEC 08, SPEC 09, SPEC 10
> **Date:** 2026-12-02
> **Objective:** Hacer que Asteroides, Tetris, Arkanoid y Snake se puedan jugar en un móvil con pantalla táctil, mediante un mando virtual común (cruz + botones A y B) y un reproductor con HUD compacto, sin cambiar los motores.

## Por qué existe este spec

Hoy los 4 juegos solo se controlan con teclado (Arkanoid además con ratón) y los specs 05 a 09 dejaron los controles táctiles fuera de alcance de forma explícita. En un móvil (probado en un Samsung por la IP de la red local, `192.168.50.34:3000`) el reproductor ocupa la primera pantalla con el HUD de jugador, puntuación, vidas, nivel, skin y botones, el canvas queda cortado y no hay forma de mover nada.

Los cuatro motores escuchan `keydown`/`keyup` en `window` con las mismas teclas (flechas, `Space`, `KeyX`, `W/A/S/D`). Por eso el mando virtual **no toca los motores**: cada botón dispara los mismos eventos de teclado que una tecla física. Es la forma más barata de que los 4 juegos (y los que vengan) funcionen con el mismo mando.

El diseño del mando es **el mismo en todos los juegos**, como pidió el usuario a partir de su boceto: cruz de 4 botones a la izquierda y dos botones, A y B, a la derecha. Lo que cambia entre juegos es qué botones se muestran y qué tecla dispara cada uno.

Por regla de `CLAUDE.md`, el diseño del mando, de la barra de HUD compacta y de la disposición en retrato y horizontal se hace con `/frontend-design`.

## Alcance

**Dentro:**

- Componente de cliente `components/touch-controls.tsx`: cruz (↑ ← → ↓) a la izquierda y botones **A** y **B** a la derecha, con el estilo retro arcade/CRT existente (tokens neón de `app/globals.css`).
- Módulo `lib/games/touch.ts` con los tipos del mando y las funciones que disparan `KeyboardEvent` de `keydown`/`keyup` sobre `window` (incluido repetido automático para los botones que lo piden y liberación de todas las teclas).
- Campo `touch` en `RegisteredGame` (`lib/games/registry.ts`): qué botones usa cada juego y qué tecla dispara cada uno. Un botón sin asignar no se dibuja.
- Detección por capacidad con `matchMedia("(pointer: coarse)")` (hook `lib/use-coarse-pointer.ts`). Sin puntero táctil no se muestra el mando.
- Entrada multitoque con Pointer Events, un puntero por botón (por ejemplo, empuje + giro + disparo a la vez en Asteroides).
- `components/game-player.tsx`: montar el mando cuando hay puntero táctil, ocultarlo mientras el modal "FIN DEL JUEGO" está abierto, y en móvil compactar el HUD en una barra de 1 a 2 filas (puntuación, vidas / líneas / frutas, nivel; PAUSA, FIN y SALIR como botones compactos; el selector de skin sigue siendo un `<select>` desplegable).
- Disposición en **retrato** (HUD compacto, canvas 4:3 y mando en una franja debajo del canvas dentro de la carcasa) y en **horizontal** (canvas lo más grande posible, cruz y A/B superpuestos a los lados, semitransparentes).
- Evitar gestos del navegador sobre el mando y el canvas: `touch-action: none`, sin selección de texto, sin menú contextual por pulsación larga, sin doble toque que haga zoom y sin scroll al arrastrar en el área de juego.
- Soltar todas las teclas virtuales al pausar, al terminar (`stop`), al abrirse el modal, al ocultarse la pestaña y al desmontar el componente, para que no queden teclas "pegadas".
- Que el campo "TU NOMBRE" del modal sea usable con el teclado virtual a 390 px (el modal no queda tapado ni cortado).
- Permitir abrir el servidor de desarrollo desde otro dispositivo de la red local (`allowedDevOrigins` en `next.config.ts`) para poder probar en el móvil.

| Elemento                                      | Cambio                                                                                       |
| --------------------------------------------- | -------------------------------------------------------------------------------------------- |
| `lib/games/touch.ts`                          | Nuevo: tipos del mando, `pressKey` / `releaseKey` / `releaseAll`                             |
| `lib/use-coarse-pointer.ts`                   | Nuevo: hook de `(pointer: coarse)` seguro para SSR e hidratación                             |
| `components/touch-controls.tsx`               | Nuevo: mando virtual genérico                                                                |
| `lib/games/registry.ts`                       | Añade `touch: TouchLayout` a `RegisteredGame` y lo rellena para los 4 juegos                 |
| `components/game-player.tsx`                  | Monta el mando, HUD compacto en móvil, oculta el mando con el modal, libera teclas al pausar |
| `app/globals.css`                             | Estilos del mando, de la barra compacta y de la disposición retrato / horizontal             |
| `next.config.ts`                              | `allowedDevOrigins` para probar desde el móvil en la red local                               |
| `lib/games/*/engine.ts`, `components/games/*` | Sin cambios                                                                                  |
| Supabase (`games`, `scores`, RPC, RLS)        | Sin cambios                                                                                  |
| `references/`                                 | Sin cambios                                                                                  |

**Fuera de alcance (para specs futuros):**

- Gestos sobre el canvas (deslizar para girar en Snake, arrastrar la pala en Arkanoid, tocar para disparar).
- Controles táctiles personalizables (tamaño, posición, opacidad, zurdos) y vibración háptica.
- Pantalla completa y bloqueo de orientación (`screen.orientation.lock`), y aviso de "gira el dispositivo".
- PWA, instalación en pantalla de inicio y modo sin conexión.
- Soporte de mando físico (Gamepad API) y de teclado Bluetooth más allá de lo que ya funciona.
- Cambios en las reglas, motores o skins de los juegos.
- Auth real y rediseño del resto de páginas (`/`, `/juegos`, `/salon`, `/about`); solo se verifica que no hay scroll horizontal.
- Tests automatizados.

## Modelo de datos

No hay tablas ni migraciones. Solo tipos nuevos en `lib/games/touch.ts` y un campo nuevo en el registro.

```ts
export type TouchButtonId = "up" | "down" | "left" | "right" | "a" | "b";

export type TouchBinding = {
	key: string; // KeyboardEvent.key, p. ej. "ArrowLeft", " "
	code: string; // KeyboardEvent.code, p. ej. "ArrowLeft", "Space"
	label?: string; // texto del botón (solo A / B), p. ej. "FUEGO"
	repeatMs?: number; // si existe, repite keydown cada N ms mientras se mantiene
};

// Un botón ausente no se dibuja. Por defecto se envía keydown al pulsar y keyup al soltar.
export type TouchLayout = Partial<Record<TouchButtonId, TouchBinding>>;
```

`RegisteredGame` en `lib/games/registry.ts` pasa a incluir `touch: TouchLayout` (obligatorio, para que un juego nuevo no se registre sin definir su mando).

Asignación por juego (las teclas son las que ya leen los motores):

| Juego     | ↑                  | ↓                       | ←                       | →                        | A                 | B               |
| --------- | ------------------ | ----------------------- | ----------------------- | ------------------------ | ----------------- | --------------- |
| Asteroids | `ArrowUp` (empuje) | —                       | `ArrowLeft` (girar)     | `ArrowRight` (girar)     | `Space` (disparo) | —               |
| Tetris    | —                  | `ArrowDown`, `repeatMs` | `ArrowLeft`, `repeatMs` | `ArrowRight`, `repeatMs` | `KeyX` (rotar)    | `Space` (caída) |
| Arkanoid  | —                  | —                       | `ArrowLeft` (mantener)  | `ArrowRight` (mantener)  | —                 | —               |
| Snake     | `ArrowUp`          | `ArrowDown`             | `ArrowLeft`             | `ArrowRight`             | —                 | —               |

Valores iniciales de `repeatMs` para Tetris: 110 ms en ← y →, 60 ms en ↓. Se ajustan en el paso 5 jugando.

Convenciones:

- El evento se crea con `new KeyboardEvent("keydown" | "keyup", { key, code, bubbles: true, cancelable: true })` y se despacha sobre `window`, igual que el teclado real. Los motores no distinguen el origen.
- Un botón pulsado se identifica por su `pointerId`; `pointerup`, `pointercancel` y `lostpointercapture` sueltan el botón. Cada botón mantiene su propio estado, así que se pueden mantener varios a la vez.
- El mando es solo visual y de entrada: no conoce el estado del juego. La visibilidad por modal y pausa la decide `GamePlayer`.
- Dimensiones mínimas de los botones: 56 px de lado (objetivo táctil), la cruz de unos 168 px.
- La detección usa el hook con `useSyncExternalStore` y devuelve `false` en el servidor, para no producir diferencias de hidratación.

## Plan de implementación

Antes de empezar, leer en `node_modules/next/dist/docs/01-app` las guías de componentes de cliente y la opción `allowedDevOrigins`, como exige `AGENTS.md`. Leer `components/game-player.tsx` y `components/skin-selector.tsx` completos, y las secciones de input de los 4 motores (`keydown`/`keyup`) para confirmar las teclas de la tabla. Cada paso termina con `npx tsc --noEmit` y `npm run lint` sin errores.

1. En `next.config.ts` añadir `allowedDevOrigins` con la IP de red local (`192.168.50.34`) y reiniciar `next dev`. El archivo ya tiene cambios sin confirmar en la rama `cellphone`: partir de ellos, no pisarlos. Verificar abriendo `http://192.168.50.34:3000/juegos/snake/jugar` desde el móvil real y que la página carga y se hidrata (sin avisos de origen bloqueado).
2. Crear `lib/games/touch.ts` (tipos, `pressKey`, `releaseKey`, `releaseAll`) y `lib/use-coarse-pointer.ts`. Verificar con `tsc` y, en la consola del navegador, que despachar `ArrowRight` mueve a Snake.
3. Crear `components/touch-controls.tsx` con la cruz y los botones A y B, Pointer Events con captura, repetido automático y `touch-action: none`, con `/frontend-design` y los estilos en `app/globals.css`. Props: `layout: TouchLayout`, `disabled`, `onPointerActivity?`. Verificar con emulación táctil que se pueden mantener dos botones a la vez y que al soltar todo se emite `keyup`.
4. Añadir `touch: TouchLayout` a `RegisteredGame` y rellenarlo para los 4 juegos con la tabla anterior. Verificar con `tsc`.
5. En `components/game-player.tsx`: usar el hook, montar `TouchControls` con el `layout` del registro cuando hay puntero táctil, deshabilitarlo con el modal abierto y llamar a `releaseAll` al pausar, en FIN, al ocultarse la pestaña y al desmontar. Verificar jugando los 4 juegos con emulación táctil (390×844): Asteroides gira, empuja y dispara; Tetris mueve, rota, cae y repite al mantener; Arkanoid mueve la pala; Snake gira con las 4 direcciones. Ajustar `repeatMs`.
6. HUD compacto en móvil con `/frontend-design`: barra de 1 a 2 filas con Puntuación, estadística del juego (Vidas / Líneas / Frutas) y Nivel, botones PAUSA / FIN / SALIR compactos, selector de skin como `<select>`, y que el canvas y el mando quepan en una pantalla de 390×844 sin scroll vertical dentro del reproductor. Solo se aplica con puntero táctil o ancho estrecho: el escritorio no cambia.
7. Disposición horizontal (844×390): canvas lo más grande posible, cruz y A/B superpuestos a los lados con fondo semitransparente, HUD en una sola fila. Verificar los 4 juegos y que el modal "FIN DEL JUEGO" con su campo de nombre cabe con el teclado virtual abierto.
8. Revisión final de los criterios de aceptación, en emulación y en el Samsung real, y `npm run build`.

## Criterios de aceptación

- [ ] `npm run build`, `npm run lint` y `npx tsc --noEmit` terminan sin errores ni warnings nuevos.
- [ ] En un dispositivo con `(pointer: coarse)`, `/juegos/<id>/jugar` muestra el mando virtual para `asteroids`, `tetris`, `arkanoid` y `snake`; en escritorio con puntero fino no aparece, ni siquiera con la ventana a 390 px.
- [ ] La cruz está a la izquierda y los botones A y B a la derecha, con el mismo diseño visual en los 4 juegos; un botón sin asignación para ese juego no se dibuja.
- [ ] Asteroides: ← y → giran la nave mientras se mantienen, ↑ empuja mientras se mantiene, A dispara una vez por toque, y se pueden mantener ↑ y → y tocar A a la vez.
- [ ] Tetris: ← y → mueven la pieza una celda por toque y repiten al mantener, ↓ baja la pieza, A rota y B hace la caída rápida.
- [ ] Arkanoid: ← y → mueven la pala mientras se mantienen y se detiene al soltar.
- [ ] Snake: ↑ ↓ ← → giran la serpiente y la reversa de 180° se sigue ignorando.
- [ ] Soltar un botón emite `keyup`: la nave de Asteroides y la pala de Arkanoid se detienen al soltar. Al pausar, pulsar FIN, abrirse el modal, ocultar la pestaña o salir de la página no queda ninguna tecla virtual pegada.
- [ ] Los motores (`lib/games/*/engine.ts`) y `components/games/*` no tienen cambios en el diff.
- [ ] Mantener pulsado un botón no abre el menú contextual, no selecciona texto y no hace scroll ni zoom de la página; un doble toque rápido sobre el mando no amplía la página.
- [ ] Con el modal "FIN DEL JUEGO" abierto el mando no se muestra y las pulsaciones no llegan al motor; al pulsar JUGAR DE NUEVO vuelve a aparecer.
- [ ] A 390×844 (retrato), el HUD compacto ocupa como máximo 2 filas, muestra Puntuación, Vidas / Líneas / Frutas según el juego y Nivel, y PAUSA, FIN y SALIR siguen funcionando.
- [ ] A 390×844 el canvas se ve completo con proporción 4:3 sin deformarse y el mando queda en la franja inferior de la carcasa sin tapar el juego, sin scroll horizontal.
- [ ] A 844×390 (horizontal) el canvas se ve completo, el mando se superpone a los lados sin tapar el área de juego principal y no hay scroll horizontal.
- [ ] El selector de skin sigue siendo un `<select>` y se puede cambiar de skin en móvil con el mando visible.
- [ ] Los botones táctiles miden al menos 56 × 56 px.
- [ ] El modal "FIN DEL JUEGO" se ve completo a 390×844 con el teclado virtual abierto, se puede escribir el nombre (de 3 a 20 caracteres) y "GUARDAR PUNTUACIÓN" muestra "PUNTUACIÓN GUARDADA" y crea la fila en `scores`.
- [ ] El comportamiento en escritorio (teclado, ratón en Arkanoid, HUD completo) no cambia respecto a antes del spec.
- [ ] Salir y volver con navegación interna, o Strict Mode, no duplica listeners ni genera pulsaciones dobles.
- [ ] La consola no muestra errores ni warnings de hidratación en `/`, `/juegos`, `/juegos/snake/jugar` y `/salon`.
- [ ] El juego se abre y se juega con el Samsung real desde `http://192.168.50.34:3000` sin error de origen bloqueado.
- [ ] No quedan filas de prueba en `scores` ni claves `secret` o `service_role` en el repositorio.

## Decisiones

- **Sí:** mando virtual que dispara eventos de teclado sobre `window`. Los 4 motores ya escuchan ahí con las mismas teclas, así que no se tocan y los juegos futuros lo heredan con solo declarar su `touch`.
- **No:** añadir una API de input táctil dentro de cada motor. Duplicaría la lógica de entrada 4 veces y mezclaría UI con los motores.
- **Sí:** un único diseño de mando para todos los juegos (cruz a la izquierda, A y B a la derecha). Decisión del usuario, a partir de su boceto; la cruz a la izquierda y A/B a la derecha sustituyen la lectura inversa del boceto.
- **Sí:** el mando solo muestra los botones que el juego usa. Mantiene el diseño común sin dibujar botones muertos.
- **Sí:** detectar con `(pointer: coarse)`. Es por capacidad: aparece en móviles y tablets, no en un escritorio con ventana estrecha.
- **No:** detectar por ancho de pantalla. Falla en tablets grandes y mostraría el mando en una ventana pequeña de escritorio.
- **Sí:** Pointer Events por botón con captura. Permiten multitoque real (empuje + giro + disparo) y funcionan igual con dedo, lápiz y ratón en emulación.
- **Sí:** repetido automático (`repeatMs`) solo en Tetris. El teclado físico lo tiene por repetición del sistema; con el dedo hay que simularlo. Asteroides y Arkanoid leen el estado mantenido, y Snake solo necesita un toque.
- **Sí:** HUD compacto en móvil de 1 a 2 filas. El HUD actual deja el canvas fuera de la primera pantalla y es lo que el usuario marcó para reducir.
- **Sí:** retrato y horizontal. En retrato el mando va en una franja debajo del canvas (el 4:3 a 390 px queda en ~293 px de alto y superponerlo lo taparía); en horizontal va superpuesto a los lados.
- **Sí:** ocultar el mando con el modal "FIN DEL JUEGO". El modal usa el teclado virtual y el mando no debe competir con él.
- **No:** gestos (deslizar en Snake, arrastrar la pala en Arkanoid). Decisión del usuario: solo botones; los gestos quedan para otro spec.
- **No:** vibración háptica, pantalla completa, bloqueo de orientación ni PWA. Cada uno se evalúa aparte.
- **Sí:** `allowedDevOrigins` en `next.config.ts` para probar desde el móvil en la red local; sin él Next 16 bloquea los recursos de desarrollo desde otra IP.
- **Sí:** verificar con emulación del navegador (Playwright 390×844 y 844×390) y con el Samsung real. La emulación no sustituye al dispositivo para el teclado virtual y el multitoque.

## Riesgos

| Riesgo                                                                                         | Mitigación                                                                                                                          |
| ---------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| Teclas pegadas (un `keyup` se pierde y la nave sigue girando)                                  | `pointerup`, `pointercancel` y `lostpointercapture` sueltan; `releaseAll` al pausar, FIN, modal, ocultar pestaña y desmontar        |
| El navegador interpreta el toque como scroll, zoom o selección y cancela el puntero            | `touch-action: none`, `user-select: none`, `contextmenu` cancelado en el mando; criterio de no scroll ni zoom                       |
| Los eventos sintéticos no son confiables (`isTrusted: false`) y algún motor los ignora         | Los motores solo leen `e.key` / `e.code` y `e.target`; se verifica en el paso 2 y 5 con los 4 juegos                                |
| Un motor lee `e.code` y otro `e.key` y el evento solo trae uno                                 | `TouchBinding` incluye `key` y `code` y se rellenan los dos                                                                         |
| El mando tapa la acción del juego en horizontal                                                | Botones semitransparentes en los bordes, fuera del área central; verificación en 844×390 en los 4 juegos                            |
| El teclado virtual del modal tapa el campo de nombre o el botón de guardar                     | Verificar en el Samsung real; ajustar el modal con `max-height` y desplazamiento interno si hace falta                              |
| Diferencia de hidratación por `matchMedia` (el servidor no lo conoce)                          | Hook con `useSyncExternalStore` y `false` en el servidor; el mando aparece tras hidratar                                            |
| `<Activity>` conserva el estado de `GamePlayer` y el mando queda con botones pegados (SPEC 08) | `releaseAll` al ocultarse y al desmontar; criterio de salir y volver con navegación interna                                         |
| Los cambios sin confirmar en `next.config.ts` (rama `cellphone`) se pisan                      | Paso 1 parte del archivo actual y solo añade `allowedDevOrigins`                                                                    |
| IP de red local distinta en otra sesión de pruebas                                             | La IP se documenta en el paso 1; si cambia, se actualiza `allowedDevOrigins` (solo afecta al desarrollo, no al build de producción) |

## Qué **no** está en este spec

- Gestos sobre el canvas (deslizar, arrastrar, tocar para disparar).
- Controles táctiles personalizables, vibración háptica o bloqueo de orientación.
- Pantalla completa, PWA o modo sin conexión.
- Soporte de la Gamepad API.
- Cambios en motores, reglas, skins o base de datos de los juegos.
- Rediseño móvil de `/`, `/juegos`, `/salon`, `/about` y `/auth`.
- Tests automatizados.

Cada uno de estos puntos, si se aborda, va en su propio spec.
