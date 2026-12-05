// Entidades y constantes de Snake (SPEC 09). No hay proyecto de referencia: las reglas
// las define el spec; el atlas de frutas es `references/source-assets/snake-assets/sprites.js`.
// Sin globales ni acceso a `document`. El dibujo vive en ./render.ts.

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
