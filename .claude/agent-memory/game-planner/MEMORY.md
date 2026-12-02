# Memoria de game-planner

- Catálogo (verificado 2026-11-30 en tabla `games`): asteroids (SHOOTER, cyan), tetris (PUZZLE, green), arkanoid (ARCADE, magenta), snake (ARCADE, yellow). Cada color usado una vez; ARCADE tiene 2.
- Hueco detectado: categoría VERSUS sin juegos (formato viable: jugador vs CPU con score individual).
- La columna de categoría en `public.games` se llama `cat` (no `category`).
- Sesión 2026-11-30: sugeridos duelo-neon (VERSUS, recomendado, S), estela (VERSUS, M), enjambre (SHOOTER, M). Estado: pendientes. Detalle en `references/game-suggestions.md`.
- Sesión 2026-11-30 (2): el usuario pidió 20 juegos más (4 agentes en paralelo) y aceptó registrarlos. Todos pendientes, ids únicos: nucleo, micelio, cupula, vigia, ascenso (SHOOTER); fusion, zapador, estiba, prisma, piramide (PUZZLE); detonador, muro-rival, derrape, disco-neon (VERSUS); cripta, travesia, subsuelo, andamio, pulso, fuga (ARCADE). Ids únicos: no repetir ni reutilizar ninguno (el usuario lo exigió).
- Solapes pendientes de decidir: duelo-neon / muro-rival / disco-neon (palas vs CPU); pulso / fuga (reflejos); micelio / enjambre (nave abajo).
- Con 24 sugerencias, los 4 colores neón ya están en uso: cualquier juego nuevo repite color.
- Preferencias del usuario: exige ids únicos en las sugerencias. Aún sin aceptaciones ni rechazos de juegos.
