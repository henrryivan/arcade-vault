// Entidades y constantes de Snake (SPEC 09). No hay proyecto de referencia: las reglas
// las define el spec; el atlas de frutas es `references/source-assets/snake-assets/sprites.js`.
// Sin globales ni acceso a `document`: el contexto 2D y la imagen llegan como parámetros.
// Los colores salen de la paleta del skin activo (./skins.ts).
import type { SnakePalette } from "./skins";

export type Direction = "up" | "down" | "left" | "right";

export type Cell = { col: number; row: number };

export type Rect = { x: number; y: number; w: number; h: number };

// Serpiente: la cabeza es el primer elemento, la cola el último.
export type Snake = Cell[];

export type Fruit = Cell & { sprite: number }; // índice en FRUIT_SPRITES

// ── Assets (servidos desde public/) ───────────────────────────────────────────
export const FRUITS_URL = "/games/snake/fruits.png";

// ── Tablero y reglas ──────────────────────────────────────────────────────────
export const COLS = 20;
export const ROWS = 15;
export const CELL = 40;
export const WIDTH = COLS * CELL; // 800
export const HEIGHT = ROWS * CELL; // 600

export const START_LENGTH = 3;
export const START_COL = 10; // cabeza en (10, 7), cuerpo hacia la izquierda
export const START_ROW = 7;
export const START_DIRECTION: Direction = "right";

export const FRUITS_PER_LEVEL = 5;
export const BASE_STEP_MS = 200;
export const STEP_DECREASE_MS = 10;
export const MIN_STEP_MS = 70;
export const POINTS_PER_LEVEL = 10;
export const MAX_QUEUED_TURNS = 2;

const FRUIT_DRAW_SIZE = 36; // las frutas caben en 36 px dentro de la celda de 40

export const DIRECTION_VECTORS: Record<Direction, { dc: number; dr: number }> =
	{
		up: { dc: 0, dr: -1 },
		down: { dc: 0, dr: 1 },
		left: { dc: -1, dr: 0 },
		right: { dc: 1, dr: 0 },
	};

export const OPPOSITE: Record<Direction, Direction> = {
	up: "down",
	down: "up",
	left: "right",
	right: "left",
};

// ── Atlas de sprites (fila pixel-art de fruits.png, 3790×442) ─────────────────
// Los 22 recortes de sprites.js: todos en y = 136 con alto 160.
const SPRITE_Y = 136;
const SPRITE_H = 160;
const SPRITE_COLUMNS: ReadonlyArray<readonly [x: number, w: number]> = [
	[34, 110], // banana
	[186, 150], // orange
	[378, 110], // grape
	[540, 130], // garlic
	[712, 130], // eggplant
	[894, 110], // strawberry
	[1066, 110], // cherry
	[1228, 130], // carrot
	[1400, 130], // mushroom
	[1582, 110], // broccoli
	[1734, 150], // watermelon
	[1906, 150], // pepper
	[2068, 170], // kiwi
	[2250, 140], // lemon
	[2432, 130], // peach
	[2604, 130], // peanut
	[2786, 110], // apple
	[2948, 130], // tomato
	[3110, 150], // berries
	[3302, 110], // grapes2
	[3454, 150], // pineapple
	[3637, 130], // melon
];

export const FRUIT_SPRITES: readonly Rect[] = SPRITE_COLUMNS.map(([x, w]) => ({
	x,
	y: SPRITE_Y,
	w,
	h: SPRITE_H,
}));

// ── Reglas ────────────────────────────────────────────────────────────────────
export function levelFor(fruits: number): number {
	return Math.floor(fruits / FRUITS_PER_LEVEL) + 1;
}

export function stepMs(level: number): number {
	return Math.max(MIN_STEP_MS, BASE_STEP_MS - (level - 1) * STEP_DECREASE_MS);
}

export function pointsPerFruit(level: number): number {
	return POINTS_PER_LEVEL * level;
}

// ── Serpiente y fruta ─────────────────────────────────────────────────────────
export function createSnake(): Snake {
	const snake: Snake = [];
	for (let i = 0; i < START_LENGTH; i++) {
		snake.push({ col: START_COL - i, row: START_ROW });
	}
	return snake;
}

// Elige una celda libre al azar entre la lista de celdas libres (sin reintentos).
// Devuelve null si el tablero está lleno.
export function spawnFruit(
	snake: Snake,
	random: () => number = Math.random,
): Fruit | null {
	const occupied = new Set<number>();
	for (const cell of snake) occupied.add(cell.row * COLS + cell.col);

	const free: number[] = [];
	for (let i = 0; i < COLS * ROWS; i++) {
		if (!occupied.has(i)) free.push(i);
	}
	if (free.length === 0) return null;

	const index = free[Math.floor(random() * free.length)];
	return {
		col: index % COLS,
		row: Math.floor(index / COLS),
		sprite: Math.floor(random() * FRUIT_SPRITES.length),
	};
}

// ── Dibujo ────────────────────────────────────────────────────────────────────
export function drawBoard(
	ctx: CanvasRenderingContext2D,
	palette: SnakePalette,
): void {
	ctx.shadowBlur = 0;
	ctx.fillStyle = palette.bg;
	ctx.fillRect(0, 0, WIDTH, HEIGHT);

	ctx.strokeStyle = palette.grid;
	ctx.lineWidth = 1;
	ctx.beginPath();
	for (let c = 1; c < COLS; c++) {
		ctx.moveTo(c * CELL + 0.5, 0);
		ctx.lineTo(c * CELL + 0.5, HEIGHT);
	}
	for (let r = 1; r < ROWS; r++) {
		ctx.moveTo(0, r * CELL + 0.5);
		ctx.lineTo(WIDTH, r * CELL + 0.5);
	}
	ctx.stroke();

	// Borde del tablero: las paredes son mortales, así que se marcan.
	ctx.strokeStyle = palette.border;
	ctx.lineWidth = 3;
	ctx.strokeRect(1.5, 1.5, WIDTH - 3, HEIGHT - 3);
}

function roundedRect(
	ctx: CanvasRenderingContext2D,
	x: number,
	y: number,
	w: number,
	h: number,
	r: number,
): void {
	ctx.beginPath();
	ctx.moveTo(x + r, y);
	ctx.arcTo(x + w, y, x + w, y + h, r);
	ctx.arcTo(x + w, y + h, x, y + h, r);
	ctx.arcTo(x, y + h, x, y, r);
	ctx.arcTo(x, y, x + w, y, r);
	ctx.closePath();
}

// Cuerpo que se apaga hacia la cola; la cabeza lleva ojos según la dirección.
export function drawSnake(
	ctx: CanvasRenderingContext2D,
	snake: Snake,
	direction: Direction,
	palette: SnakePalette,
): void {
	const last = Math.max(snake.length - 1, 1);

	for (let i = snake.length - 1; i >= 0; i--) {
		const { col, row } = snake[i];
		const x = col * CELL + 2;
		const y = row * CELL + 2;
		const size = CELL - 4;
		const alpha = 1 - 0.45 * (i / last);

		const color = i === 0 ? palette.head : palette.body;

		ctx.globalAlpha = alpha;
		ctx.fillStyle = color;
		ctx.shadowColor = color;
		ctx.shadowBlur = palette.glow;
		roundedRect(ctx, x, y, size, size, palette.radius);
		ctx.fill();
		ctx.shadowBlur = 0;

		if (i > 0) {
			ctx.fillStyle = palette.bodyInner;
			roundedRect(ctx, x + 10, y + 10, size - 20, size - 20, 3);
			ctx.fill();
		}
	}
	ctx.globalAlpha = 1;

	// Ojos de la cabeza
	const head = snake[0];
	const cx = head.col * CELL + CELL / 2;
	const cy = head.row * CELL + CELL / 2;
	const { dc, dr } = DIRECTION_VECTORS[direction];
	const eyeForward = 5;
	const eyeSide = 7;
	ctx.fillStyle = palette.eyes;
	for (const side of [-1, 1]) {
		const ex = cx + dc * eyeForward + -dr * side * eyeSide;
		const ey = cy + dr * eyeForward + dc * side * eyeSide;
		ctx.fillRect(ex - 2.5, ey - 2.5, 5, 5);
	}
}

// Sprite centrado en su celda y escalado a 36 px conservando la proporción.
export function drawFruit(
	ctx: CanvasRenderingContext2D,
	image: HTMLImageElement,
	fruit: Fruit,
	palette: SnakePalette,
): void {
	const sprite = FRUIT_SPRITES[fruit.sprite];
	const scale = Math.min(
		FRUIT_DRAW_SIZE / sprite.w,
		FRUIT_DRAW_SIZE / sprite.h,
	);
	const dw = sprite.w * scale;
	const dh = sprite.h * scale;
	const dx = fruit.col * CELL + (CELL - dw) / 2;
	const dy = fruit.row * CELL + (CELL - dh) / 2;
	// Halo suave para que las frutas oscuras no se pierdan sobre el tablero.
	ctx.save();
	ctx.shadowColor = palette.fruitHalo;
	ctx.shadowBlur = palette.fruitHaloBlur;
	ctx.drawImage(
		image,
		sprite.x,
		sprite.y,
		sprite.w,
		sprite.h,
		dx,
		dy,
		dw,
		dh,
	);
	ctx.restore();
}
