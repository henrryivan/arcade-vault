# SPEC 13 — Rendimiento de Frogger

> **Status:** Aprobado
> **Depends on:** `specs/game-jam/frogger/01-frogger-core.md` (Frogger implementado), SPEC 06
> **Date:** 2026-12-04
> **Objective:** Reducir el coste por frame de Frogger (dibujo en canvas y overlay CRT) para que se mantenga a 60 FPS estables con un frame de dibujo < 4 ms en escritorio, sin cambiar su aspecto ni su jugabilidad, y con un medidor de frame time que permita comprobarlo con números.

## Por qué existe este spec

Frogger va con FPS bajos y tirones, también en escritorio. Una lectura del código (sin medir todavía) apunta a estos sospechosos, ordenados por probabilidad:

1. **`shadowBlur` por entidad** (`lib/games/frogger/render.ts`, `setGlow`): en los skins neón (`glow: 10`) y retro (`glow: 3`) cada coche, camión, tronco, tortuga y la rana se dibujan con desenfoque de sombra, que es la operación más cara del Canvas 2D. En una pantalla con ~30 entidades visibles son ~30 pasadas de blur por frame.
2. **Fondo redibujado entero cada frame** (`drawBackground`): franjas, carretera con líneas discontinuas y río con ~12 curvas cuadráticas por fila, cuando solo las ondas del río se mueven.
3. **HUD con `shadowBlur: 3`** y `fillText` cada frame aunque score, nivel y vidas cambien rara vez.
4. **Overlay CRT del reproductor** (`app/globals.css`, `.crt-screen::after` con `mix-blend-mode: multiply` y `::before` con gradiente radial) sobre un canvas que se repinta a 60 Hz: obliga al navegador a recomponer capas mezcladas en cada frame. Es CSS compartido por todos los juegos.
5. **Contexto 2D con canal alfa** (`getContext("2d")` sin opciones) y objetos nuevos por frame (`scene` en `draw()`, `frogRenderPosition`).

Este spec **mide primero** (paso 1) y **optimiza solo lo que la medición confirma como coste**. Cada optimización debe ser imperceptible: el neón, el brillo y las líneas de escaneo se conservan.

## Alcance

**Dentro:**

- **Medidor de frame time** (`lib/games/perf.ts`): mide ms de `update`, ms de `draw` y FPS reales (delta entre frames de `requestAnimationFrame`), y expone mediana, p95 y mínimo de FPS en una ventana de 60 s. Solo activo en desarrollo y con `?perf=1` en la URL (`process.env.NODE_ENV !== "production"`); sin el parámetro no hace nada ni asigna memoria.
- **Baseline y resultado final** medidos con los 3 skins (clásico, neón, retro) y anotados en este spec, en escritorio y, si es posible, en el Samsung real.
- **Optimizaciones de dibujo de Frogger**, aplicadas en este orden y solo si la medición las justifica:
    - Capa de **fondo estática** en un canvas fuera de pantalla (franjas, carretera, base del río, arbustos y bocas vacías), regenerada solo al cambiar de skin; por frame solo se dibujan las ondas.
    - **Sprites precalculados** (canvas fuera de pantalla) de coches, camiones, troncos y tortugas por (tipo, variante, ancho, dirección, skin), con el glow ya horneado, que se pintan con `drawImage`. Se invalidan al cambiar de skin.
    - **HUD cacheado**: textos y vidas en una capa que se redibuja solo cuando cambian `score`, `lives` o `level`; la barra de tiempo sigue dibujándose por frame.
    - **Ondas del río** desde un patrón precalculado desplazado por `clockMs`, en lugar de curvas por frame.
    - `getContext("2d", { alpha: false })` si el canvas se pinta opaco por completo (lo hace: el fondo cubre toda la superficie).
    - Evitar asignaciones por frame en el bucle (objeto `scene` reutilizado, sin arrays temporales).
- **Menos `useState` y cero re-renders durante la partida** (`components/game-player.tsx`): los valores que cambian en juego (`score`, `lives`, `lines`, `fruits`, `engineLevel`) pasan de 5 `useState` a un `useRef` con el último `GameStats` y se escriben directamente en los nodos del HUD (refs a los elementos, `textContent`) desde `onChange`, sin re-renderizar el reproductor. Solo siguen siendo `useState` los valores que cambian la estructura de la UI: `paused`, `over`, `saved`, `saving`, `saveError` e `initials` (controlado por el input del modal). La puntuación final para el modal y `submitScoreAction` se lee del ref. El cambio es genérico (`GamePlayer` sirve a los 6 juegos) pero solo toca el HUD, no los motores.
- **Overlay CRT**: medir Frogger con y sin `.crt-screen::after`/`::before`. Solo si es un coste medible, sustituir `mix-blend-mode: multiply` por la capa equivalente con `rgba(0,0,0,.18)` en mezcla normal (matemáticamente igual sobre fondo negro del CRT: `dst × (1 − 0,18)`), conservando franjas y viñeta. Al ser CSS compartido, se comprueba visualmente en los 6 juegos.

| Elemento                                                   | Cambio                                                                                                               |
| ---------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| `lib/games/perf.ts`                                        | Nuevo: medidor de frame time, solo desarrollo                                                                        |
| `lib/games/frogger/render.ts`                              | Capas cacheadas (fondo, sprites, HUD), ondas por patrón; misma imagen final                                          |
| `lib/games/frogger/engine.ts`                              | Instrumenta `update`/`draw`, invalida cachés en `setSkin`, reutiliza `scene`, contexto sin alfa                      |
| `lib/games/frogger/entities.ts`, `skins.ts`, `types.ts`    | Solo si hace falta (p. ej. exponer un tipo de caché); sin cambios de reglas ni de paletas                            |
| `app/globals.css` (`.crt-screen::after`)                   | Solo si la medición lo exige: quitar `mix-blend-mode` con resultado visual idéntico                                  |
| `components/game-player.tsx`                               | HUD por refs: quita `score/lives/lines/fruits/engineLevel` como estado; reinicio y `<Activity>` reescriben ref y DOM |
| `components/games/frogger-canvas.tsx`                      | Sin cambios salvo lo necesario para el medidor                                                                       |
| Otros motores (`asteroids`, `tetris`, `arkanoid`, `snake`) | Sin cambios                                                                                                          |
| Supabase (`games`, `scores`, RPC, RLS)                     | Sin cambios                                                                                                          |

**Fuera de alcance (para specs futuros):**

- Optimizar los demás juegos (Asteroides, Tetris, Arkanoid, Snake). `shadowBlur` aparece en todos; si el medidor demuestra problemas allí, va en un spec propio que reutilice `lib/games/perf.ts`.
- Renderizado a resolución nativa (`devicePixelRatio`), bucle a paso fijo o cambiar la resolución interna del canvas (640×560).
- Cambios de jugabilidad, velocidades, colisiones, puntuación, reglas o paletas de los skins.
- Reducir o quitar efectos visuales (glow, CRT) ni versiones "ligeras" por dispositivo.
- Tests automatizados y herramientas de CI de rendimiento.
- Rendimiento del mando táctil y de las demás páginas.

## Modelo de datos

No hay tablas, migraciones ni cambios de contrato público (`createFroggerGame`, `FroggerGame`, `GameHandle` se mantienen). Estructuras internas nuevas:

```ts
// lib/games/perf.ts
export interface FrameMeter {
	beginFrame(rafTimestamp: number): void; // registra el delta entre frames
	markUpdate(ms: number): void;
	markDraw(ms: number): void;
	report(): FrameReport; // mediana, p95, mínimo de FPS en la ventana
	destroy(): void;
}
export interface FrameReport {
	frames: number;
	fpsMedian: number;
	fpsMin: number;
	updateMsP95: number;
	drawMsP95: number;
}
export function createFrameMeter(label: string): FrameMeter | null; // null si no está activo

// lib/games/frogger/render.ts (internas)
// Caché por skin: se descarta y reconstruye en setSkin().
interface RenderCache {
	skin: SkinId;
	background: HTMLCanvasElement | OffscreenCanvas; // franjas, carretera, base del río
	waves: HTMLCanvasElement | OffscreenCanvas; // patrón de ondas
	sprites: Map<string, HTMLCanvasElement | OffscreenCanvas>; // clave: `${type}:${variant}:${width}:${dir}`
	hud: HTMLCanvasElement | OffscreenCanvas; // textos y vidas
	hudKey: string; // `${score}|${lives}|${level}`
}
```

Si el medidor está activo, imprime el `FrameReport` en la consola cada 5 s y lo deja en `window.__arcadePerf` (objeto, solo en desarrollo). El estado del juego (`FroggerSnapshot`) no cambia.

## Plan de implementación

Antes de empezar, leer `lib/games/frogger/{engine,render,entities,skins}.ts` y la sección `.crt-screen` de `app/globals.css`. Leer en `node_modules/next/dist/docs/` solo si se toca algo propio de Next (no se espera). Cada paso termina con `npx tsc --noEmit` y `npm run lint` sin errores y con Frogger jugable.

1. **Medidor y baseline.** Crear `lib/games/perf.ts` y conectarlo al bucle de `engine.ts` (`performance.now()` alrededor de `update` y `draw`, delta de `rAF`). Con `npm run build && npm start` (build de producción, no `dev`, para no medir el overhead de desarrollo; el medidor se activa también en producción con `?perf=1` solo si se compila la variable de entorno `NEXT_PUBLIC_PERF=1`) jugar 60 s en cada skin y anotar la tabla "Baseline" de este spec. Medir también Frogger con el overlay CRT desactivado desde DevTools para aislar su coste. Fijar con la medición la lista de optimizaciones de los pasos 2–6 que realmente aplican.
2. **Contexto opaco y sin asignaciones por frame.** `getContext("2d", { alpha: false })`; reutilizar el objeto `scene`; eliminar arrays y objetos temporales del bucle. Medir y anotar.
3. **Fondo estático cacheado.** Dibujar zonas, carretera y base del río una vez en un canvas fuera de pantalla; `drawScene` hace un `drawImage` del fondo. Reconstruir en `setSkin`. Comparar captura contra el original (diferencia de píxeles nula o ≤ 1 nivel por antialiasing). Medir.
4. **Ondas del río por patrón** desplazado con `clockMs`, sin curvas por frame. Comparar visualmente y medir.
5. **Sprites precalculados con glow horneado** para coches, camiones, troncos y tortugas (en tortugas, las fases normal, aviso y sumergida), cacheados por clave y reutilizados. La rana y su salto siguen dibujándose en directo (una sola entidad, con su `shadowBlur`). Comparar capturas en los 3 skins y medir. Es el paso que más debería bajar el coste en neón/retro.
6. **HUD cacheado.** Textos y vidas en una capa redibujada solo cuando cambia `hudKey`; la barra de tiempo en directo. Medir.
7. **Overlay CRT (condicional).** Si el paso 1 mostró un coste medible, cambiar `.crt-screen::after` a mezcla normal con el mismo `rgba(0,0,0,.18)`. Comparar captura de Asteroides, Tetris, Arkanoid, Snake y Frogger antes/después (sin diferencias visibles) y medir. Si no hay coste medible, no se toca y se anota.
8. **HUD sin re-renders.** En `game-player.tsx`, sustituir los `useState` de estadísticas por un `statsRef` y refs a los valores del HUD; `applySnapshot` escribe en el DOM y en el ref. Mantener el reinicio del `useLayoutEffect` (caso `<Activity>`), `restart()` y el modal usando el ref. Verificar con React DevTools Profiler (o un contador temporal de renders) que durante una partida de 60 s `GamePlayer` no se renderiza al cambiar score, vidas o nivel, y que HUD, modal y envío de puntuación muestran los valores correctos en los 6 juegos.
9. **Medición final y cierre.** Repetir las mediciones del paso 1 en los 3 skins, rellenar la tabla "Resultado", verificar los criterios de aceptación, probar pausa, reinicio, cambio de skin en caliente, fin de partida y salir/entrar del juego (sin fugas de cachés ni de listeners), y `npm run build`.

## Mediciones

### Baseline (código original, commit `65098b4`: solo el medidor, sin optimizaciones)

Entorno: Chromium de Playwright (headless, Windows 10, sin GPU dedicada confirmada), `NEXT_PUBLIC_PERF=1 npm run build` + `next start`, `/juegos/frogger/jugar?perf=1`, 62 s con la rana quieta en la fila de salida (el temporizador de ronda hace perder vidas; el bucle sigue activo). Medido el 2026-12-04. **No es el hardware real del usuario**: sirve para comparar antes/después en este mismo entorno, no como cifra absoluta.

| Skin                         | Frames | FPS mediana | FPS mín | `draw` p95 (ms) | `update` p95 (ms) |
| ---------------------------- | ------ | ----------- | ------- | --------------- | ----------------- |
| Clásico                      | 2590   | 50,25       | 11,1    | 1,2             | 0,1               |
| Neón                         | 1034   | 25          | 4,76    | 1,3             | 0,1               |
| Retro                        | 1219   | 33,33       | 5,27    | 1,2             | 0,1               |
| Neón con overlay CRT apagado | 1059   | 25          | 6,66    | 1,4             | 0,1               |

Lectura del baseline:

- **El overlay CRT no es el culpable**: apagar `::after` y `::before` no cambia la mediana (25 FPS) ni `draw`. Según el paso 7, no se toca.
- **El glow sí pesa**: el skin clásico (sin `shadowBlur`) da el doble de FPS que el neón (50 vs 25) con el mismo `draw`.
- **`draw` p95 mide solo el coste de emitir comandos en el hilo principal** (≈ 1,2–1,4 ms en todos los skins, ya < 4 ms); el coste del desenfoque se paga después, al rasterizar. Por eso el criterio de `draw` < 4 ms ya se cumple en el baseline y **no discrimina**: la mejora real se ve en FPS mediana y mínimo.

### Mediciones intermedias (mismo entorno y procedimiento)

| Tras el paso | Skin    | Frames | FPS mediana | FPS mín | `draw` p95 (ms) |
| ------------ | ------- | ------ | ----------- | ------- | --------------- |
| 5 (sprites)  | Clásico | 4387   | 100         | 12,5    | 1,0             |
| 5 (sprites)  | Neón    | 3971   | 100         | 5,88    | 0,9             |
| 5 (sprites)  | Retro   | 2274   | 100         | 5,88    | 0,9             |

Los pasos 2–4 no se midieron por separado. El FPS mínimo sigue siendo bajo (≈ 6–12): son parones puntuales del entorno headless (también estaban en el baseline), no un coste continuo; conviene confirmarlo en el navegador real del usuario.

### Paso 7 (overlay CRT): no se toca

El baseline midió neón con y sin `.crt-screen::after`/`::before` y no hubo diferencia (mediana de 25 FPS en ambos casos; `draw` p95 de 1,3 vs 1,4 ms). El coste no es medible, así que `app/globals.css` queda sin cambios y `mix-blend-mode: multiply` se conserva en los 6 juegos. Limitación: tras los pasos 2–6 el entorno headless ya llega a 100 FPS, un techo que no permite volver a distinguir un coste pequeño del overlay; si en el navegador real del usuario el FPS sigue por debajo de 58 con el overlay encendido, conviene repetir esta comparación allí.

### Resultado (tras el paso 9)

Mismo procedimiento y entorno que el baseline (producción con `NEXT_PUBLIC_PERF=1`, 62 s con la rana quieta, Chromium de Playwright). Medido el 2026-12-04.

| Skin    | Frames | FPS mediana (antes → ahora) | FPS mín (antes → ahora) | `draw` p95 ms (antes → ahora) | `update` p95 ms |
| ------- | ------ | --------------------------- | ----------------------- | ----------------------------- | --------------- |
| Clásico | 4290   | 50,25 → **100**             | 11,1 → 10               | 1,2 → 0,9                     | 0,1             |
| Neón    | 4270   | 25 → **100**                | 4,76 → 8,34             | 1,3 → 0,9                     | 0,1             |
| Retro   | 4365   | 33,33 → **100**             | 5,27 → 9,1              | 1,2 → 0,7                     | 0,1             |

Sobre el FPS mínimo (8–10 en la ventana de 60 s): viene de los primeros frames tras cargar la página (hidratación y construcción de las cachés de sprites), que entran en la ventana. Con la página ya asentada (8 s tras la carga) se midieron 30 s de `requestAnimationFrame` en neón: 2986 frames a 10 ms de mediana, p99 de 10,2 ms, peor frame de 20,3 ms (3 frames de 20 ms, es decir 50 FPS) y ninguno por encima de 33 ms. El criterio "FPS mínimo ≥ 55" no se cumple de forma estricta en este entorno (peor frame estacionario = 50 FPS, un vsync perdido a 100 Hz); queda por confirmar en el navegador real del usuario.

## Criterios de aceptación

- [ ] `npm run build`, `npm run lint` y `npx tsc --noEmit` terminan sin errores ni warnings nuevos.
- [ ] `GamePlayer` no declara `useState` para `score`, `lives`, `lines`, `fruits` ni `engineLevel`, y durante la partida no se re-renderiza al cambiar esos valores (0 renders en 60 s salvo pausa, fin o cambio de skin).
- [ ] El HUD, el modal "FIN DEL JUEGO", el envío de puntuación, JUGAR DE NUEVO y volver a la página (`<Activity>`) muestran y envían los valores correctos en Frogger y en los otros 5 juegos.
- [ ] Existe el medidor `lib/games/perf.ts`; sin `?perf=1` no asigna memoria ni escribe en consola, y no aparece en producción salvo con `NEXT_PUBLIC_PERF=1`.
- [ ] El baseline y el resultado final están anotados en este spec para los 3 skins, con el mismo equipo y el mismo procedimiento.
- [ ] En escritorio, con `npm run build && npm start`, en los 3 skins y durante 60 s de juego: FPS mediana ≥ 58, FPS mínimo ≥ 55 y `draw` p95 < 4 ms.
- [ ] Con el skin neón, el `draw` p95 final es menor que el baseline (la mejora queda anotada).
- [ ] El aspecto no cambia: capturas antes/después de los 3 skins (inicio, mitad de carretera, mitad de río con tortugas en aviso, pantalla con las 5 bocas ocupadas) sin diferencias visibles y con el brillo neón/retro intacto.
- [ ] La jugabilidad no cambia: salto, colisiones, arrastre por troncos, tortugas que se hunden, temporizador, puntos, vidas, niveles y `onGameOver` emitido una sola vez se comportan como antes de este spec.
- [ ] Cambiar de skin en caliente (también en pausa y en FIN) actualiza fondo, sprites y HUD al instante sin reiniciar la partida.
- [ ] Pausar, reanudar, reiniciar y salir de la pantalla de juego no dejan listeners, `requestAnimationFrame` ni canvas fuera de pantalla activos (el medidor se destruye en `destroy()`).
- [ ] Si se tocó `.crt-screen::after`: las líneas de escaneo y la viñeta de los 6 juegos se ven igual que antes (comparación de capturas) y se anota el coste que justificó el cambio. Si no se tocó, queda anotado que la medición no lo justificó.
- [ ] `lib/games/{asteroids,tetris,arkanoid,snake}/**`, `components/games/*` y `references/` no tienen cambios en el diff.
- [ ] La consola no muestra errores ni warnings en `/juegos/frogger/jugar`.

## Decisiones

- **Sí:** medir antes de optimizar. Los sospechosos salen de leer el código, no de un perfil; el paso 1 evita optimizar lo que no pesa.
- **Sí:** medidor de frame time propio y solo en desarrollo, con baseline antes/después anotado en el spec. Decisión del usuario; hace el objetivo verificable con números en lugar de "a ojo".
- **Sí:** objetivo de 60 FPS estables (mediana ≥ 58, mínimo ≥ 55) y `draw` p95 < 4 ms en escritorio. Decisión del usuario.
- **Sí:** alcance **solo Frogger**. Decisión del usuario; los otros motores quedan para un spec propio que reutilice el medidor.
- **Sí:** solo cambios imperceptibles. Decisión del usuario: cachés y equivalencias, sin quitar glow ni CRT, ni versiones "ligeras" por dispositivo.
- **Sí:** tocar el CSS compartido del CRT solo si la medición lo demuestra y el cambio es matemáticamente equivalente (`multiply` con negro translúcido = mezcla normal con el mismo alfa). Decisión del usuario.
- **Sí:** hornear el glow en sprites cacheados en lugar de bajar `glow` en las paletas. Conserva el aspecto exacto de los skins.
- **Sí:** dejar la rana en dibujo directo. Es una sola entidad con rotación y salto animado; cachearla complica sin ahorrar apenas.
- **Sí:** `useRef` y escritura directa al DOM para las estadísticas del HUD, y `useState` solo para lo que cambia la estructura de la UI. Decisión del usuario: el HUD se actualiza varias veces por segundo y re-renderizar el reproductor entero compite con el bucle de dibujo.
- **No:** `devicePixelRatio`, bucle a paso fijo o cambiar la resolución interna. Decisión del usuario: este spec reduce el coste por frame sin cambiar el modelo de render ni de tiempo (el `dt` ya se limita a 50 ms).
- **No:** `OffscreenCanvas` en un worker. Añade complejidad de mensajería y sincronización para un juego de ~30 entidades; los canvas fuera de pantalla en el hilo principal bastan.
- **No:** optimizar el mando táctil ni los motores de otros juegos en este spec.

## Riesgos

| Riesgo                                                                                       | Mitigación                                                                                                                             |
| -------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| El cuello de botella no es el dibujo y el objetivo no se alcanza                             | El paso 1 mide también sin overlay CRT y separa `update` de `draw`; si no se llega, se anota la causa y se abre un spec de seguimiento |
| Sprites en posiciones fraccionarias (`entity.col × CELL`) se ven distintos al dibujo directo | Comparar capturas en el paso 5; si hay diferencia visible, ajustar el redondeo de `drawImage` o dejar esa entidad en directo           |
| Memoria de la caché (claves por ancho, variante, dirección y skin)                           | Pocas combinaciones (≈ 20 por skin); la caché se descarta en `setSkin` y en `destroy()`                                                |
| La caché queda obsoleta tras cambiar de skin o reiniciar                                     | Invalidación única en `setSkin`; criterio de aceptación de cambio de skin en caliente, también en pausa y FIN                          |
| El medidor altera la medición o llega a producción                                           | Guardado por `NODE_ENV`/`NEXT_PUBLIC_PERF`, sin trabajo si está inactivo; baseline y resultado con el mismo medidor                    |
| Cambiar el CSS del CRT altera el aspecto de los demás juegos                                 | Cambio solo con coste medido, equivalente matemáticamente y con comparación de capturas de los 6 juegos                                |
| Resultados distintos entre `dev` y producción                                                | Todas las mediciones se hacen con `npm run build && npm start`                                                                         |
| El HUD por refs deja desincronizado el DOM tras reiniciar u ocultar la página (`<Activity>`) | Reescribir ref y DOM en `restart()` y en el cleanup del `useLayoutEffect`; criterio de aceptación de HUD y modal en los 6 juegos       |
| Variación entre equipos (sin GPU dedicada, pantallas de 120/144 Hz)                          | Anotar equipo y tasa de refresco; el criterio se evalúa en la misma máquina antes y después                                            |

## Qué **no** está en este spec

- Optimizar Asteroides, Tetris, Arkanoid o Snake.
- `devicePixelRatio`, paso fijo de la simulación o cambio de resolución del canvas.
- Quitar o rebajar efectos visuales, o versiones de menor calidad según dispositivo.
- Cambios de reglas, velocidades, puntuación o paletas de Frogger.
- Rendimiento del mando táctil o de las demás páginas.
- Tests automatizados o medición de rendimiento en CI.

Cada uno de estos puntos, si se aborda, va en su propio spec.
