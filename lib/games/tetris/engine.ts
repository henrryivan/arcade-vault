import {
	BLOCK,
	BOARD_X,
	BOARD_Y,
	COLS,
	HEIGHT,
	LINE_SCORES,
	NEXT_BLOCK,
	NEXT_X,
	NEXT_Y,
	PANEL_W,
	PANEL_X,
	ROWS,
	WIDTH,
	createBoard,
	drawBlock,
	drawGrid,
	randomPiece,
	rotateCW,
	type Board,
	type Piece,
	type Shape,
} from "./entities";
import { TETRIS_SKINS } from "./skins";
import { DEFAULT_SKIN, type SkinId } from "@/lib/games/skins";
import { createFrameMeter } from "@/lib/games/perf";
import type { TetrisCallbacks, TetrisGame, TetrisSnapshot } from "./types";

type Status = "running" | "paused" | "stopped";

// Teclas del juego: se bloquea su comportamiento por defecto (scroll de la página).
const GAME_KEYS = new Set([
	"ArrowLeft",
	"ArrowRight",
	"ArrowDown",
	"ArrowUp",
	"Space",
]);

// [tecla, acción]: dos columnas para que se lean alineadas al escalar el canvas.
const CONTROLS: [string, string][] = [
	["← →", "MOVER"],
	["↑ X", "ROTAR"],
	["↓", "BAJAR"],
	["ESPACIO", "CAER"],
];

function isTextField(target: EventTarget | null) {
	if (!(target instanceof HTMLElement)) return false;
	return (
		target.tagName === "INPUT" ||
		target.tagName === "TEXTAREA" ||
		target.isContentEditable
	);
}

export function createTetrisGame(
	canvas: HTMLCanvasElement,
	callbacks: TetrisCallbacks,
	initialSkin: SkinId = DEFAULT_SKIN,
): TetrisGame {
	canvas.width = WIDTH;
	canvas.height = HEIGHT;

	const ctx = canvas.getContext("2d");
	if (!ctx) {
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

	// ── Estado (todo dentro de la instancia) ────────────────────────────────────
	let board: Board;
	let current: Piece;
	let next: Piece;
	let score = 0;
	let lines = 0;
	let level = 1;
	let dropAccum = 0;
	let dropInterval = 1000;
	let over = false; // la pieza nueva colisionó al aparecer
	let gameOverSent = false;
	let palette = TETRIS_SKINS[initialSkin];

	let status: Status = "running";
	let rafId: number | null = null;
	let lastTime: number | null = null;
	let destroyed = false;
	// Medidor de frame time (SPEC 13): null salvo con `?perf=1`.
	const meter = createFrameMeter("tetris");

	let lastEmitted: TetrisSnapshot | null = null;

	// ── Notificación a React ────────────────────────────────────────────────────
	const snapshot = (): TetrisSnapshot => ({ score, lines, level });

	const notify = () => {
		if (
			!lastEmitted ||
			lastEmitted.score !== score ||
			lastEmitted.lines !== lines ||
			lastEmitted.level !== level
		) {
			lastEmitted = snapshot();
			callbacks.onChange(lastEmitted);
		}
	};

	// ── Lógica (fiel a game.js) ─────────────────────────────────────────────────
	function collide(shape: Shape, ox: number, oy: number) {
		for (let r = 0; r < shape.length; r++) {
			for (let c = 0; c < shape[r].length; c++) {
				if (!shape[r][c]) continue;
				const nx = ox + c;
				const ny = oy + r;
				if (nx < 0 || nx >= COLS || ny >= ROWS) return true;
				if (ny >= 0 && board[ny][nx]) return true;
			}
		}
		return false;
	}

	function tryRotate() {
		const rotated = rotateCW(current.shape);
		const kicks = [0, -1, 1, -2, 2];
		for (const kick of kicks) {
			if (!collide(rotated, current.x + kick, current.y)) {
				current.shape = rotated;
				current.x += kick;
				return;
			}
		}
	}

	function merge() {
		for (let r = 0; r < current.shape.length; r++)
			for (let c = 0; c < current.shape[r].length; c++)
				if (current.shape[r][c])
					board[current.y + r][current.x + c] = current.shape[r][c];
	}

	function clearLines() {
		let cleared = 0;
		for (let r = ROWS - 1; r >= 0; r--) {
			if (board[r].every((v) => v !== 0)) {
				board.splice(r, 1);
				board.unshift(new Array<number>(COLS).fill(0));
				cleared++;
				r++;
			}
		}
		if (cleared) {
			lines += cleared;
			// La puntuación usa el nivel anterior a la subida de esta misma limpieza.
			score += (LINE_SCORES[cleared] || 0) * level;
			level = Math.floor(lines / 10) + 1;
			dropInterval = Math.max(100, 1000 - (level - 1) * 90);
		}
	}

	function ghostY() {
		let gy = current.y;
		while (!collide(current.shape, current.x, gy + 1)) gy++;
		return gy;
	}

	function spawn() {
		current = next;
		next = randomPiece();
		if (collide(current.shape, current.x, current.y)) over = true;
	}

	function lockPiece() {
		merge();
		clearLines();
		spawn();
	}

	function hardDrop() {
		const gy = ghostY();
		score += (gy - current.y) * 2;
		current.y = gy;
		lockPiece();
	}

	function softDrop() {
		if (!collide(current.shape, current.x, current.y + 1)) {
			current.y++;
			score += 1;
		} else {
			lockPiece();
		}
	}

	function initGame() {
		board = createBoard();
		score = 0;
		lines = 0;
		level = 1;
		dropInterval = 1000;
		dropAccum = 0;
		over = false;
		gameOverSent = false;
		next = randomPiece();
		spawn();
	}

	// ── Dibujo ──────────────────────────────────────────────────────────────────
	function drawPanel(c: CanvasRenderingContext2D) {
		const px = PANEL_X + 20;

		c.fillStyle = palette.boardBg;
		c.fillRect(PANEL_X, 0, PANEL_W, HEIGHT);
		c.strokeStyle = palette.border;
		c.lineWidth = 2;
		c.strokeRect(PANEL_X + 1, 1, PANEL_W - 2, HEIGHT - 2);

		c.textAlign = "left";
		c.textBaseline = "alphabetic";

		const stat = (label: string, value: string, y: number) => {
			c.fillStyle = palette.label;
			c.font = "bold 22px monospace";
			c.fillText(label, px, y);
			c.fillStyle = palette.value;
			c.font = "bold 38px monospace";
			c.fillText(value, px, y + 40);
		};
		stat("SCORE", score.toLocaleString("es-ES"), 50);
		stat("LINES", String(lines), 130);
		stat("LEVEL", String(level), 210);

		c.fillStyle = palette.label;
		c.font = "bold 22px monospace";
		c.fillText("NEXT", px, 310);

		// Caja de 4×4 celdas para la pieza siguiente.
		c.fillStyle = palette.canvasBg;
		c.fillRect(NEXT_X, NEXT_Y, 4 * NEXT_BLOCK, 4 * NEXT_BLOCK);
		c.strokeStyle = palette.border;
		c.lineWidth = 2;
		c.strokeRect(NEXT_X, NEXT_Y, 4 * NEXT_BLOCK, 4 * NEXT_BLOCK);
		const shape = next.shape;
		const offX = Math.floor((4 - shape[0].length) / 2);
		const offY = Math.floor((4 - shape.length) / 2);
		for (let r = 0; r < shape.length; r++)
			for (let col = 0; col < shape[r].length; col++)
				drawBlock(
					c,
					offX + col,
					offY + r,
					shape[r][col],
					NEXT_BLOCK,
					palette,
					1,
					NEXT_X,
					NEXT_Y,
				);

		c.font = "bold 20px monospace";
		CONTROLS.forEach(([key, action], i) => {
			const y = 494 + i * 28;
			c.fillStyle = palette.value;
			c.fillText(key, px, y);
			c.fillStyle = palette.control;
			c.fillText(action, px + 130, y);
		});
	}

	function draw() {
		const c = ctx!;
		c.shadowBlur = 0;
		c.fillStyle = palette.canvasBg;
		c.fillRect(0, 0, WIDTH, HEIGHT);

		// Tablero
		c.fillStyle = palette.boardBg;
		c.fillRect(BOARD_X, BOARD_Y, COLS * BLOCK, ROWS * BLOCK);
		drawGrid(c, palette, BOARD_X, BOARD_Y);

		for (let r = 0; r < ROWS; r++)
			for (let col = 0; col < COLS; col++)
				drawBlock(
					c,
					col,
					r,
					board[r][col],
					BLOCK,
					palette,
					1,
					BOARD_X,
					BOARD_Y,
				);

		// Pieza fantasma
		const gy = ghostY();
		for (let r = 0; r < current.shape.length; r++)
			for (let col = 0; col < current.shape[r].length; col++)
				if (current.shape[r][col])
					drawBlock(
						c,
						current.x + col,
						gy + r,
						current.shape[r][col],
						BLOCK,
						palette,
						0.2,
						BOARD_X,
						BOARD_Y,
					);

		// Pieza actual
		for (let r = 0; r < current.shape.length; r++)
			for (let col = 0; col < current.shape[r].length; col++)
				drawBlock(
					c,
					current.x + col,
					current.y + r,
					current.shape[r][col],
					BLOCK,
					palette,
					1,
					BOARD_X,
					BOARD_Y,
				);

		c.strokeStyle = palette.border;
		c.lineWidth = 2;
		c.strokeRect(
			BOARD_X - 1,
			BOARD_Y + 1,
			COLS * BLOCK + 2,
			ROWS * BLOCK - 2,
		);

		drawPanel(c);
	}

	// ── Fin de partida ──────────────────────────────────────────────────────────
	// Única vía de salida: la usan el bucle y el teclado, y solo emite una vez.
	function finishIfOver() {
		if (!over || gameOverSent) return false;
		gameOverSent = true;
		status = "stopped";
		cancelLoop();
		notify(); // HUD y modal ven la puntuación final correcta
		draw();
		callbacks.onGameOver(snapshot());
		return true;
	}

	// ── Input ───────────────────────────────────────────────────────────────────
	const onKeyDown = (e: KeyboardEvent) => {
		if (status === "stopped" || isTextField(e.target)) return;
		if (GAME_KEYS.has(e.code)) e.preventDefault();
		if (status !== "running") return;

		switch (e.code) {
			case "ArrowLeft":
				if (!collide(current.shape, current.x - 1, current.y))
					current.x--;
				break;
			case "ArrowRight":
				if (!collide(current.shape, current.x + 1, current.y))
					current.x++;
				break;
			case "ArrowDown":
				softDrop();
				break;
			case "ArrowUp":
			case "KeyX":
				tryRotate();
				break;
			case "Space":
				hardDrop();
				break;
			default:
				return;
		}
		if (finishIfOver()) return;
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
		if (status !== "running") return;

		const dt = lastTime === null ? 0 : Math.min(ts - lastTime, 50);
		lastTime = ts;
		meter?.beginFrame(ts);
		const t0 = meter ? performance.now() : 0;
		dropAccum += dt;
		if (dropAccum >= dropInterval) {
			dropAccum = 0;
			if (!collide(current.shape, current.x, current.y + 1)) {
				current.y++;
			} else {
				lockPiece();
			}
		}
		const t1 = meter ? performance.now() : 0;
		meter?.markUpdate(t1 - t0);

		if (finishIfOver()) return;
		notify();
		draw();
		meter?.markDraw(meter ? performance.now() - t1 : 0);
		rafId = requestAnimationFrame(loop);
	}

	// ── API pública ─────────────────────────────────────────────────────────────
	function pause() {
		if (status !== "running") return;
		status = "paused";
		cancelLoop(); // dropAccum queda congelado
	}

	function resume() {
		if (status !== "paused") return;
		status = "running";
		startLoop();
	}

	function stop() {
		if (status === "stopped") return;
		status = "stopped";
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

	// Cambia la paleta sin tocar la partida. Si el bucle no corre (pausa o fin),
	// redibuja un frame con el estado congelado para que se vea el cambio.
	function setSkin(skin: SkinId) {
		if (destroyed) return;
		palette = TETRIS_SKINS[skin];
		if (status !== "running") draw();
	}

	function destroy() {
		destroyed = true;
		status = "stopped";
		cancelLoop();
		window.removeEventListener("keydown", onKeyDown);
		meter?.destroy();
	}

	// Arranque
	initGame();
	notify();
	draw();
	startLoop();

	return { pause, resume, restart, stop, setSkin, destroy };
}
