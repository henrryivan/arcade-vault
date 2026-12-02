# Sugerencias de juegos

> Lo mantiene el agente `game-planner` (`.claude/agents/game-planner.md`).

## Pendientes

- [ ] **duelo-neon** — DUELO NEÓN · VERSUS · green · Esfuerzo S · sugerido 2026-11-30 (RECOMENDADO)
    - Por qué: estrena la categoría VERSUS (vacía) con el motor más barato posible; reutiliza física de rebote tipo arkanoid. · Mecánica/score: duelo de paletas contra la CPU (W/S o flechas); +10 por devolución, +100 × nivel por punto ganado; ganar un set de 7 sube de nivel (CPU y bola más rápidas); cada punto encajado resta una vida (5) → game over. HUD `lives`. max_score ~200000. · Riesgos: IA de la CPU justa (error/retardo calibrado por nivel), túnel de la bola a alta velocidad, partidas largas si el jugador domina (acelerar la bola por rally).
- [ ] **estela** — ESTELA · VERSUS · cyan · Esfuerzo M · sugerido 2026-11-30
    - Por qué: segunda opción VERSUS, muy visual con estética neón/CRT. · Mecánica/score: motos en rejilla dejan una estela sólida; giros a 90° con flechas; rondas contra 1–3 rivales CPU; +1 punto por tick sobrevivido, +500 × nivel por rival eliminado; choque = vida perdida (3). HUD `lives`. max_score ~300000. · Riesgos: IA que evite trampas sin ser imbatible (flood-fill), equilibrio de rondas, input buffer de giros.
- [ ] **enjambre** — ENJAMBRE · SHOOTER · magenta · Esfuerzo M · sugerido 2026-11-30
    - Por qué: segundo SHOOTER con un esquema distinto a asteroids (vertical, nave fija abajo). · Mecánica/score: oleadas de insectos en formación que bajan en picado; disparo vertical con escudos destructibles; 10–50 pts por enemigo según tipo, bonus por oleada limpia. HUD `lives` (3). max_score ~500000. · Riesgos: patrones de picado, sprites propios, curva de dificultad por oleada.
- [ ] **nucleo** — NÚCLEO · SHOOTER · yellow · Esfuerzo S/M · sugerido 2026-11-30
    - Por qué: shooter de arena sin inercia ni rotación, distinto de asteroids y enjambre; yellow solo lo usa snake. · Mecánica/score: vista cenital en una pantalla; WASD mueve en 8 direcciones y flechas disparan en 8 direcciones; drones perseguidores, kamikazes y torretas; 50–200 pts por enemigo, +1000 × oleada por célula rescatada, combo x1–x5 que se pierde al recibir daño. HUD `lives` (3, +1 cada 25000). max_score ~1000000. · Riesgos: ghosting con dos grupos de teclas, 100+ entidades (pool), curva de oleadas.
- [ ] **micelio** — MICELIO · SHOOTER · green · Esfuerzo M · sugerido 2026-11-30
    - Por qué: shooter en rejilla con colisiones baratas. · Mecánica/score: nave en franja inferior; campo de hongos; oruga de segmentos que se parte al acertarla (el segmento pasa a hongo); araña y pulga; 10 por segmento, 100 por cabeza, 300–900 por araña, 1 por hongo, bonus por oleada. HUD `lives` (3). max_score ~500000. · Riesgos: división de la oruga y giro al chocar con hongos; comparte esquema "nave abajo" con enjambre (elegir uno).
- [ ] **cupula** — CÚPULA · SHOOTER · cyan · Esfuerzo M · sugerido 2026-11-30
    - Por qué: defensa antiaérea táctica, muy distinta del resto; partidas cortas. · Mecánica/score: mira con flechas, Z/X/C disparan desde 3 baterías con munición limitada; proyectiles enemigos diagonales que se dividen; explosiones en cadena; proteger 6 domos; 25 por proyectil, 100 por bombardero, bonus por munición y domos al final de oleada. HUD `lives` = domos. max_score ~400000. · Riesgos: mover la mira con teclado, balance munición/densidad, etiqueta VIDAS poco clara.
- [ ] **vigia** — VIGÍA · SHOOTER · magenta · Esfuerzo L · sugerido 2026-11-30
    - Por qué: acción pura de alta puntuación y mucha rejugabilidad; no para empezar. · Mecánica/score: scroll horizontal envolvente con minimapa; abductores capturan colonos y los vuelven mutantes; bomba inteligente x3; 150 por abductor/mutante, 500 por colono rescatado en el aire, 250 depositado. HUD `lives`. max_score ~1000000. · Riesgos: cámara con mundo envolvente, minimapa, IA de abductores, quizá canvas 16:9.
- [ ] **ascenso** — ASCENSO · SHOOTER · cyan o yellow · Esfuerzo M/L · sugerido 2026-11-30
    - Por qué: arquetipo shmup de scroll vertical que falta. · Mecánica/score: nave libre por toda la pantalla; escuadrones con trayectorias Bézier, torretas, jefe cada 4 oleadas; power-ups de disparo (simple/doble/abanico); 100–500 por enemigo (x2 por escuadrón), 5000–20000 por jefe. HUD `lives` (3). max_score ~2000000. · Riesgos: scripting de oleadas y jefes, fondo con scroll, nº de proyectiles, partida finita (~10 min).
- [ ] **fusion** — FUSIÓN · PUZZLE · yellow · Esfuerzo S · sugerido 2026-11-30
    - Por qué: puzzle por turnos distinto de tetris, sin IA ni niveles, solo flechas. · Mecánica/score: fusión deslizante en rejilla 5x5; núcleos iguales se fusionan; escoria cada 15 movimientos que no se fusiona; valor de fusión × nivel (sube al crear 64, 128, 256…). HUD `lives` = 3 purgas (tablero bloqueado: pierdes una y se borra la fila de menor valor). max_score ~500000. · Riesgos: orden de fusiones (una celda no se fusiona dos veces), animación en canvas, duración de partida.
- [ ] **zapador** — ZAPADOR · PUZZLE · cyan · Esfuerzo S · sugerido 2026-11-30
    - Por qué: buscaminas arcade solo con teclado y fin claro. · Mecánica/score: campos sucesivos con tiempo; flechas, Espacio despeja, F marca; primer despeje seguro; 10 × nivel por celda, bonus de tiempo, +200 por mina marcada. HUD `lives` (3; mina o tiempo agotado quita una). max_score ~300000. · Riesgos: situaciones de adivinar, cursor de teclado, legibilidad en 4:3.
- [ ] **estiba** — ESTIBA · PUZZLE · yellow · Esfuerzo M · sugerido 2026-11-30
    - Por qué: Sokoban contrarreloj. · Mecánica/score: robot empuja cajas a zócalos; flechas, U deshace, R reinicia; reloj global de 5 min; 1000 × nivel + (par − movimientos) × 20 + bonus de tiempo. HUD `lives` = reinicios. · Riesgos: 15–20 niveles originales a mano, bloqueos sin salida, reloj vs ritmo pausado.
- [ ] **prisma** — PRISMA · PUZZLE · magenta · Esfuerzo M · sugerido 2026-11-30
    - Por qué: match-3 con cascadas de color. · Mecánica/score: tríos verticales que caen; arriba rota colores; alinear 3+ en horizontal/vertical/diagonal; cascadas; 10 × cristales × cadena × nivel (sube cada 40). HUD `lines` (grupos rotos). max_score ~1000000. · Riesgos: parecido a tetris, bucle de cascadas y diagonales, justificar etiqueta del HUD.
- [ ] **detonador** — DETONADOR · VERSUS · green · Esfuerzo L · sugerido 2026-11-30
    - Por qué: VERSUS estratégico contra la CPU (Bomberman-lite). · Mecánica/score: arena en rejilla vs 1–3 bots; cargas con temporizador que explotan en cruz; bloques blandos con potenciadores; 10 por bloque, 50 por potenciador, 500 × nivel por rival. HUD `lives` (3). max_score ~400000. · Riesgos: IA que esquive explosiones, reacciones en cadena, movimiento en rejilla, sprites.
- [ ] **cripta** — CRIPTA NEÓN · ARCADE · yellow · Esfuerzo M · sugerido 2026-11-30
    - Por qué: persecución en laberinto; reutiliza el movimiento en rejilla de snake. · Mecánica/score: explorador recoge chispas; 4 espectros con IA distinta; 4 runas para cazarlos; giro con buffer; túnel lateral; 10 por chispa, 50 por runa, cazas 200/400/800/1600, bonus 1000 × nivel. HUD `lives` (3, +1 a los 10000). max_score ~999999. · Riesgos: IA por casillas justa, giro con buffer, laberinto legible en 4:3.
- [ ] **travesia** — TRAVESÍA · ARCADE · green · Esfuerzo S · sugerido 2026-11-30
    - Por qué: motor más barato de los 20; partidas cortas. · Mecánica/score: robot cruza carriles con vehículos y un río de plataformas; una casilla por pulsación; llenar 5 nichos con tiempo; +10 por fila nueva, +50 por nicho, 10 × segundos restantes, +1000 × nivel. HUD `lives` (3). max_score ~300000. · Riesgos: hitbox justa, arrastre por plataformas, balance de carriles.
- [ ] **piramide** — PIRÁMIDE · PUZZLE · cyan · Esfuerzo M · sugerido 2026-11-30
    - Por qué: refuerza PUZZLE con acción + puzle isométrico. · Mecánica/score: salto diagonal en pirámide de cubos para recolorearlos; bolas y perseguidor; discos de escape; 25 por cubo, 1000 + 250 × nivel por pirámide, 500 por atraer al perseguidor. HUD `lives` (3). max_score ~500000. · Riesgos: render isométrico y orden de pintado, control diagonal con teclado (Q/E/A/D).
- [ ] **subsuelo** — SUBSUELO · ARCADE · magenta · Esfuerzo L · sugerido 2026-11-30
    - Por qué: persecución + excavación con mucha profundidad; no para empezar. · Mecánica/score: minero excava túneles; criaturas (a veces atraviesan la tierra); rayo que las infla hasta reventar; rocas que aplastan; 200–500 por enemigo, 1000–8000 por roca. HUD `lives` (3). max_score ~400000. · Riesgos: grid fino de tierra, IA de túneles/fantasma, física de rocas, sprites animados.
- [ ] **andamio** — ANDAMIO · ARCADE · green · Esfuerzo L · sugerido 2026-11-30
    - Por qué: única de plataformas puras. · Mecánica/score: obrero sube por vigas y escaleras esquivando bidones; martillo temporal; 3–4 pantallas; 100 por saltar bidón, 300 por destruirlo, 300–800 por objeto, bonus de temporizador. HUD `lives` (3). max_score ~500000. · Riesgos: física de plataformas, rodado de bidones, 3–4 pantallas propias, arte original.
- [ ] **muro-rival** — MURO RIVAL · VERSUS · green · Esfuerzo M · sugerido 2026-11-30
    - Por qué: estrena VERSUS reutilizando física y ladrillos de arkanoid; solapa con duelo-neon (elegir uno). · Mecánica/score: breakout a dos bandas en vertical contra la CPU; muros de ladrillos detrás de cada pala; potenciadores; +10 por ladrillo, +50 especial, +1000 × nivel por ronda. HUD `lives` (3). max_score ~400000. · Riesgos: IA de pala, túnel de bola, rondas largas.
- [ ] **derrape** — DERRAPE · VERSUS · yellow · Esfuerzo L · sugerido 2026-11-30
    - Por qué: cubre carreras, género ausente. · Mecánica/score: top-down vs 3 coches CPU; inercia y derrape; manchas de aceite y turbos; 3 vueltas; 1º 3000 × nivel, 2º 1500 × nivel, 3º 500 × nivel, +5 por segundo derrapando. HUD `lives` (3). max_score ~600000. · Riesgos: física de coche, IA por waypoints, varios circuitos, cámara si no cabe en 4:3.
- [ ] **disco-neon** — DISCO NEÓN · VERSUS · magenta · Esfuerzo M · sugerido 2026-11-30
    - Por qué: VERSUS con movimiento 2D; solapa con duelo-neon. · Mecánica/score: hockey de mesa cenital vs CPU; mazo en 8 direcciones; +500 × nivel por gol, +20 por tiro a puerta, bonus por rebote en banda; 7 goles sube de nivel. HUD `lives` (5). max_score ~250000. · Riesgos: colisión círculo-círculo con transferencia de velocidad, IA ataque/defensa, control rígido.
- [ ] **pulso** — PULSO · ARCADE · cyan · Esfuerzo S · sugerido 2026-11-30
    - Por qué: reflejos de un solo botón, muy barato; solapa con fuga (elegir uno). · Mecánica/score: chispa con gravedad e impulso con Espacio cruza compuertas de neón; orbes opcionales; +100 por compuerta, +250 por orbe, × nivel (cada 10 compuertas). HUD `fruits` (orbes). max_score ~300000. · Riesgos: sensación de gravedad, huecos imposibles en generación procedural.
- [ ] **fuga** — FUGA · ARCADE · yellow · Esfuerzo M · sugerido 2026-11-30
    - Por qué: endless runner; solapa con pulso (elegir uno). · Mecánica/score: corredor automático en ciudad neón; salto con doble salto y deslizamiento; +1 por metro × nivel, +50 por batería; nivel cada 500 m. HUD `lives` (3, con invulnerabilidad breve). max_score ~500000. · Riesgos: obstáculos siempre superables, parallax, sprites animados propios.

## En curso / Implementados

- [x] **asteroids** — ASTEROIDES (SPEC 05)
- [x] **tetris** — TETRIS (SPEC 07)
- [x] **arkanoid** — ARKANOID (SPEC 08)
- [x] **snake** — SNAKE (SPEC 09)

## Descartados

_Ninguno._
