import {
	COLS,
	DIRECTION_VECTORS,
	FRUITS_URL,
	HEIGHT,
	MAX_QUEUED_TURNS,
	OPPOSITE,
	ROWS,
	START_DIRECTION,
	WIDTH,
	createSnake,
	levelFor,
	pointsPerFruit,
	spawnFruit,
	stepMs,
	type Direction,
	type Fruit,
	type Snake,
} from "./entities";
import {
	createRenderCache,
	drawBoardLayer,
	drawFruit,
	drawSnake,
	type RenderCache,
} from "./render";
import { SNAKE_SKINS } from "./skins";
import type { SnakeCallbacks, SnakeGame, SnakeSnapshot } from "./types";
import { DEFAULT_SKIN, type SkinId } from "@/lib/games/skins";
import { createFrameMeter } from "@/lib/games/perf";

type Status = "running" | "paused" | "stopped";

// Teclas de giro (flechas y WASD). `e.key` se normaliza a minúsculas para las letras.
const KEY_DIRECTIONS: Record<string, Direction> = {
	arrowup: "up",
	arrowdown: "down",
	arrowleft: "left",
	arrowright: "right",
	w: "up",
	s: "down",
	a: "left",
	d: "right",
};

function isTextField(target: EventTarget | null) {
	if (!(target instanceof HTMLElement)) return false;
	return (
		target.tagName === "INPUT" ||
		target.tagName === "TEXTAREA" ||
		target.isContentEditable
	);
}

export function createSnakeGame(
	canvas: HTMLCanvasElement,
	callbacks: SnakeCallbacks,
	initialSkin: SkinId = DEFAULT_SKIN,
): SnakeGame {
	canvas.width = WIDTH;
	canvas.height = HEIGHT;

	// Opaco: el tablero cubre todo el canvas en cada frame.
	const context = canvas.getContext("2d", { alpha: false });
	if (!context) {
		// Sin contexto 2D no hay juego; devolvemos una instancia inerte.
		const noop = () => {};
		return {
			pause: noop,
			resume: noop,
			restart: noop,
			stop: noop,
			setSkin: noop,
			destroy: noop,
		};
	}
	const ctx: CanvasRenderingContext2D = context;

	// ── Estado (todo dentro de la instancia) ────────────────────────────────────
	let snake: Snake = createSnake();
	let direction: Direction = START_DIRECTION; // dirección del último paso
	let turnQueue: Direction[] = [];
	let fruit: Fruit | null = null;
	let score = 0;
	let fruits = 0;
	let level = 1;
	let accumulator = 0; // ms acumulados hacia el siguiente paso
	let gameOverSent = false;
	let palette = SNAKE_SKINS[initialSkin];
	// Capas cacheadas del skin activo (tablero, brillos y frutas); se crean al dibujar.
	let cache: RenderCache | null = null;
	// La escena solo cambia al avanzar un paso, cambiar de skin o reiniciar: entre pasos
	// el canvas conserva el último frame y el bucle no lo repinta.
	let dirty = true;

	let status: Status = "running";
	let rafId: number | null = null;
	let lastTime: number | null = null;
	let destroyed = false;
	let loaded = false; // fruits.png está listo

	let lastEmitted: SnakeSnapshot | null = null;

	// Medidor de frame time (SPEC 13): null salvo con ?perf=1.
	const meter = createFrameMeter("snake");

	// ── Assets ──────────────────────────────────────────────────────────────────
	const sprites = new Image();

	// ── Notificación a React ────────────────────────────────────────────────────
	const snapshot = (): SnakeSnapshot => ({ score, fruits, level });

	const notify = () => {
		if (
			!lastEmitted ||
			lastEmitted.score !== score ||
			lastEmitted.fruits !== fruits ||
			lastEmitted.level !== level
		) {
			lastEmitted = snapshot();
			callbacks.onChange(lastEmitted);
		}
	};

	// ── Lógica ──────────────────────────────────────────────────────────────────
	function initGame() {
		snake = createSnake();
		direction = START_DIRECTION;
		turnQueue = [];
		score = 0;
		fruits = 0;
		level = 1;
		accumulator = 0;
		gameOverSent = false;
		fruit = spawnFruit(snake);
	}

	// Única vía de salida (choque o tablero lleno): solo emite una vez y deja de simular.
	function finish() {
		if (gameOverSent) return;
		gameOverSent = true;
		status = "stopped";
		turnQueue = [];
		cancelLoop();
		notify(); // HUD y modal ven la puntuación final correcta
		draw();
		callbacks.onGameOver(snapshot());
	}

	// Avanza la serpiente una celda.
	function step() {
		if (turnQueue.length > 0) direction = turnQueue.shift() as Direction;

		const { dc, dr } = DIRECTION_VECTORS[direction];
		const head = snake[0];
		const next = { col: head.col + dc, row: head.row + dr };

		// Pared
		if (
			next.col < 0 ||
			next.col >= COLS ||
			next.row < 0 ||
			next.row >= ROWS
		) {
			finish();
			return;
		}

		const eating =
			fruit !== null && fruit.col === next.col && fruit.row === next.row;

		// Cuerpo: si no come, la cola se retira en este paso y no cuenta como obstáculo.
		const bodyEnd = eating ? snake.length : snake.length - 1;
		for (let i = 0; i < bodyEnd; i++) {
			if (snake[i].col === next.col && snake[i].row === next.row) {
				finish();
				return;
			}
		}

		snake.unshift(next);

		if (!eating) {
			snake.pop();
			return;
		}

		// Los puntos usan el nivel vigente antes de comer.
		score += pointsPerFruit(level);
		fruits += 1;
		level = levelFor(fruits);
		fruit = spawnFruit(snake);
		if (fruit === null) finish(); // tablero lleno: victoria
	}

	function update(dtMs: number) {
		accumulator += dtMs;
		while (!gameOverSent && accumulator >= stepMs(level)) {
			accumulator -= stepMs(level);
			step();
			dirty = true;
		}
	}

	// ── Dibujo ──────────────────────────────────────────────────────────────────
	function draw() {
		dirty = false;
		cache ??= createRenderCache(palette);
		drawBoardLayer(ctx, cache);
		if (!loaded) return;
		if (fruit) drawFruit(ctx, cache, sprites, fruit);
		drawSnake(ctx, cache, snake, direction);
	}

	// ── Input ───────────────────────────────────────────────────────────────────
	function queueTurn(next: Direction) {
		if (turnQueue.length >= MAX_QUEUED_TURNS) return;
		// Se compara con la última dirección encolada (o la actual si la cola está vacía).
		const reference = turnQueue.length
			? turnQueue[turnQueue.length - 1]
			: direction;
		if (next === reference || next === OPPOSITE[reference]) return;
		turnQueue.push(next);
	}

	const onKeyDown = (e: KeyboardEvent) => {
		if (status === "stopped" || isTextField(e.target)) return;
		if (e.ctrlKey || e.metaKey || e.altKey) return;
		const next = KEY_DIRECTIONS[e.key.toLowerCase()];
		if (!next) return;
		e.preventDefault();
		if (status !== "running" || !loaded) return;
		queueTurn(next);
		notify();
	};

	window.addEventListener("keydown", onKeyDown);

	// ── Bucle principal ─────────────────────────────────────────────────────────
	function cancelLoop() {
		if (rafId !== null) {
			cancelAnimationFrame(rafId);
			rafId = null;
		}
	}

	function startLoop() {
		cancelLoop();
		lastTime = null; // el primer frame tras pausa/arranque tiene dt = 0
		rafId = requestAnimationFrame(loop);
	}

	function loop(ts: number) {
		rafId = null;
		if (status !== "running" || !loaded) return;

		// dt limitado a 50 ms: una pestaña en segundo plano no provoca saltos.
		const dt = lastTime === null ? 0 : Math.min(ts - lastTime, 50);
		lastTime = ts;
		meter?.beginFrame(ts);
		const t0 = meter ? performance.now() : 0;
		update(dt);
		const t1 = meter ? performance.now() : 0;
		meter?.markUpdate(t1 - t0);

		if (gameOverSent) return; // finish() ya notificó, dibujó y emitió onGameOver
		notify();
		if (dirty) draw();
		meter?.markDraw(meter ? performance.now() - t1 : 0);
		rafId = requestAnimationFrame(loop);
	}

	// ── API pública ─────────────────────────────────────────────────────────────
	function pause() {
		if (status !== "running") return;
		status = "paused";
		cancelLoop(); // el acumulador y la cola de giros se conservan
	}

	function resume() {
		if (status !== "paused") return;
		status = "running";
		if (loaded) startLoop();
	}

	function stop() {
		if (status === "stopped") return;
		status = "stopped";
		turnQueue = [];
		cancelLoop();
	}

	function restart() {
		if (destroyed) return;
		cancelLoop();
		initGame();
		status = "running";
		notify();
		draw();
		if (loaded) startLoop();
	}

	// Cambia la paleta sin tocar la partida. Si el bucle no corre (pausa, fin o
	// spritesheet cargando), redibuja un frame con el estado congelado.
	function setSkin(skin: SkinId) {
		if (destroyed) return;
		palette = SNAKE_SKINS[skin];
		cache = null; // se regenera con la paleta nueva en el siguiente draw()
		dirty = true;
		if (status !== "running" || !loaded) draw();
	}

	// Si el navegador descarta el contenido del canvas (pérdida de contexto), se
	// repinta al recuperarlo aunque la partida esté parada.
	const onContextRestored = () => {
		if (destroyed) return;
		dirty = true;
		if (status !== "running" || !loaded) draw();
	};
	canvas.addEventListener("contextrestored", onContextRestored);

	function destroy() {
		destroyed = true;
		status = "stopped";
		turnQueue = [];
		cancelLoop();
		meter?.destroy();
		cache = null; // suelta los canvas fuera de pantalla
		window.removeEventListener("keydown", onKeyDown);
		canvas.removeEventListener("contextrestored", onContextRestored);
		sprites.onload = null;
		sprites.onerror = null;
	}

	// ── Arranque ────────────────────────────────────────────────────────────────
	// No se simula ni se dibuja nada hasta que fruits.png carga; si falla, queda inerte.
	sprites.onload = () => {
		if (destroyed) return;
		loaded = true;
		draw();
		if (status === "running") startLoop();
	};
	sprites.onerror = () => {
		console.error("[snake] No se pudo cargar el spritesheet:", FRUITS_URL);
	};
	initGame();
	notify();
	draw(); // solo el tablero hasta que el spritesheet cargue
	sprites.src = FRUITS_URL;

	return { pause, resume, restart, stop, setSkin, destroy };
}
