import {
	HEIGHT,
	MOUTH_COUNT,
	MOUTH_STARTS,
	POINTS_PER_MOUTH,
	POINTS_PER_ROUND,
	POINTS_PER_ROW,
	ROW_GOALS,
	ROW_START,
	START_LIVES,
	WIDTH,
	JUMP_MS,
	buildLanes,
	checkRoadCollision,
	createFrog,
	getSupport,
	isOutOfBounds,
	isRiverRow,
	isRoadRow,
	mouthIndexAt,
	resetFrog,
	roundTimeMs,
	startJump,
	timeBonus,
	updateLanes,
	type Direction,
	type Lane,
} from "./entities";
import { DEFAULT_SKIN, type SkinId } from "@/lib/games/skins";
import { createFrameMeter } from "@/lib/games/perf";
import { drawScene } from "./render";
import { FROGGER_SKINS } from "./skins";
import type {
	FroggerCallbacks,
	FroggerGame,
	FroggerScene,
	FroggerSnapshot,
} from "./types";

type Status = "running" | "paused" | "stopped";

// Teclas de salto (flechas y WASD). `e.key` se normaliza a minúsculas para las letras.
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

export function createFroggerGame(
	canvas: HTMLCanvasElement,
	callbacks: FroggerCallbacks,
	initialSkin: SkinId = DEFAULT_SKIN,
): FroggerGame {
	canvas.width = WIDTH;
	canvas.height = HEIGHT;

	// Opaco: el fondo cubre las 14 filas completas, así que no hace falta canal alfa.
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
	const frog = createFrog();
	let lanes: Lane[] = buildLanes(1);
	let mouths: boolean[] = new Array(MOUTH_COUNT).fill(false);
	let score = 0;
	let lives = START_LIVES;
	let level = 1;
	let remainingMs = roundTimeMs(1);
	let clockMs = 0; // reloj de juego (no avanza en pausa); gobierna el ciclo de tortugas
	let bestRow = ROW_START; // fila más alta alcanzada en este intento (puntos por avance)
	let pendingDir: Direction | null = null;
	let gameOverSent = false;
	let palette = FROGGER_SKINS[initialSkin];

	let status: Status = "running";
	let rafId: number | null = null;
	let lastTime: number | null = null;
	let destroyed = false;
	// Medidor de frame time (SPEC 13): null salvo con ?perf=1.
	const meter = createFrameMeter("frogger");

	let lastEmitted: FroggerSnapshot | null = null;

	// ── Notificación a React ────────────────────────────────────────────────────
	const snapshot = (): FroggerSnapshot => ({ score, lives, level });

	const notify = () => {
		if (
			!lastEmitted ||
			lastEmitted.score !== score ||
			lastEmitted.lives !== lives ||
			lastEmitted.level !== level
		) {
			lastEmitted = snapshot();
			callbacks.onChange(lastEmitted);
		}
	};

	// ── Lógica ──────────────────────────────────────────────────────────────────
	// Nuevo intento: rana en la fila de inicio y temporizador completo.
	function respawn() {
		resetFrog(frog);
		remainingMs = roundTimeMs(level);
		bestRow = ROW_START;
		pendingDir = null;
	}

	function initGame() {
		lanes = buildLanes(1);
		mouths = new Array(MOUTH_COUNT).fill(false);
		score = 0;
		lives = START_LIVES;
		level = 1;
		clockMs = 0;
		gameOverSent = false;
		respawn();
	}

	// Única vía de salida (última vida perdida): solo emite una vez y deja de simular.
	function finish() {
		if (gameOverSent) return;
		gameOverSent = true;
		status = "stopped";
		pendingDir = null;
		cancelLoop();
		notify(); // HUD y modal ven lives = 0 y la puntuación final
		draw();
		callbacks.onGameOver(snapshot());
	}

	function killFrog() {
		if (gameOverSent) return;
		lives -= 1;
		if (lives <= 0) {
			lives = 0;
			finish();
			return;
		}
		respawn();
	}

	function completeRound() {
		score += POINTS_PER_ROUND;
		level += 1;
		lanes = buildLanes(level);
		mouths = new Array(MOUTH_COUNT).fill(false);
		respawn();
	}

	// La rana acaba de aterrizar en (frog.col, frog.row): puntos y muertes por celda.
	function resolveLanding() {
		if (frog.row < bestRow) {
			score += (bestRow - frog.row) * POINTS_PER_ROW;
			bestRow = frog.row;
		}

		if (frog.row === ROW_GOALS) {
			const mouth = mouthIndexAt(frog);
			if (mouth < 0 || mouths[mouth]) {
				killFrog(); // muro entre bocas o boca ya ocupada
				return;
			}
			mouths[mouth] = true;
			frog.col = MOUTH_STARTS[mouth]; // centrada en la boca
			score += POINTS_PER_MOUTH + timeBonus(remainingMs);
			if (mouths.every(Boolean)) completeRound();
			else respawn();
			return;
		}

		if (isRoadRow(frog.row)) {
			if (checkRoadCollision(frog, lanes)) killFrog();
			return;
		}

		if (isRiverRow(frog.row)) {
			if (!getSupport(frog, lanes)) killFrog(); // cae al agua
			return;
		}

		frog.col = Math.round(frog.col); // zonas seguras: se alinea a la cuadrícula
	}

	function update(dtMs: number) {
		clockMs += dtMs;
		remainingMs -= dtMs;
		updateLanes(lanes, dtMs, clockMs);

		if (remainingMs <= 0) {
			remainingMs = 0;
			killFrog();
			return;
		}

		if (frog.animating) {
			frog.animT += dtMs;
			if (frog.animT >= JUMP_MS) {
				frog.col = frog.targetCol;
				frog.row = frog.targetRow;
				frog.animating = false;
				frog.animT = 0;
				resolveLanding();
			}
			return;
		}

		// Rana quieta: vehículos, soporte del río y arrastre horizontal.
		if (isRoadRow(frog.row) && checkRoadCollision(frog, lanes)) {
			killFrog();
			return;
		}
		if (isRiverRow(frog.row)) {
			const support = getSupport(frog, lanes);
			if (!support) {
				killFrog(); // tortuga sumergida o hueco bajo la rana
				return;
			}
			frog.col += support.lane.speed * support.lane.dir * (dtMs / 1000);
			if (isOutOfBounds(frog)) {
				killFrog(); // arrastrada fuera por el borde del río
				return;
			}
		}

		if (pendingDir) {
			startJump(frog, pendingDir);
			pendingDir = null;
		}
	}

	// ── Dibujo ──────────────────────────────────────────────────────────────────
	// Un solo objeto de escena, reescrito en cada frame (sin asignar por frame).
	const scene: FroggerScene = {
		lanes,
		frog,
		mouths,
		score,
		lives,
		level,
		remainingMs,
		roundMs: roundTimeMs(level),
		clockMs,
	};

	function draw() {
		scene.lanes = lanes;
		scene.mouths = mouths;
		scene.score = score;
		scene.lives = lives;
		scene.level = level;
		scene.remainingMs = remainingMs;
		scene.roundMs = roundTimeMs(level);
		scene.clockMs = clockMs;
		drawScene(ctx, scene, palette);
	}

	// ── Input ───────────────────────────────────────────────────────────────────
	const onKeyDown = (e: KeyboardEvent) => {
		if (status === "stopped" || isTextField(e.target)) return;
		if (e.ctrlKey || e.metaKey || e.altKey) return;
		const next = KEY_DIRECTIONS[e.key.toLowerCase()];
		if (!next) return;
		e.preventDefault();
		if (status !== "running") return;
		pendingDir = next; // un salto en cola: se ejecuta al terminar el actual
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
		if (status !== "running") return;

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
		draw();
		meter?.markDraw(meter ? performance.now() - t1 : 0);
		rafId = requestAnimationFrame(loop);
	}

	// ── API pública ─────────────────────────────────────────────────────────────
	function pause() {
		if (status !== "running") return;
		status = "paused";
		cancelLoop(); // el estado completo se conserva
	}

	function resume() {
		if (status !== "paused") return;
		status = "running";
		startLoop();
	}

	function stop() {
		if (status === "stopped") return;
		status = "stopped";
		pendingDir = null;
		cancelLoop();
	}

	function restart() {
		if (destroyed) return;
		cancelLoop();
		initGame();
		status = "running";
		notify();
		draw();
		startLoop();
	}

	function destroy() {
		destroyed = true;
		status = "stopped";
		pendingDir = null;
		cancelLoop();
		meter?.destroy();
		window.removeEventListener("keydown", onKeyDown);
	}

	// Cambia la paleta sin tocar la partida. Si el bucle no corre (pausa o fin),
	// redibuja un frame con el estado congelado.
	function setSkin(skin: SkinId) {
		if (destroyed) return;
		palette = FROGGER_SKINS[skin];
		if (status !== "running") draw();
	}

	// ── Arranque ────────────────────────────────────────────────────────────────
	initGame();
	notify();
	draw();
	startLoop();

	return { pause, resume, restart, stop, setSkin, destroy };
}
