// Entidades y constantes del juego (port de references/started-games/03-tetris/game.js).
// Sin globales ni acceso a `document`: el contexto 2D llega como parámetro.

export type Shape = number[][];
export type Board = number[][];

export type Piece = {
	type: number;
	shape: Shape;
	x: number;
	y: number;
};

// ── Constantes del original ───────────────────────────────────────────────────
export const COLS = 10;
export const ROWS = 20;
export const BLOCK = 30;

export const COLORS: (string | null)[] = [
	null,
	"#4dd0e1", // I - cyan
	"#ffd54f", // O - yellow
	"#ba68c8", // T - purple
	"#81c784", // S - green
	"#e57373", // Z - red
	"#90caf9", // J - pale blue
	"#ffb74d", // L - orange
	"#9e9e9e", // N - tuerca (gris metálico)
];

export const PIECES: (Shape | null)[] = [
	null,
	[
		[0, 0, 0, 0],
		[1, 1, 1, 1],
		[0, 0, 0, 0],
		[0, 0, 0, 0],
	], // I
	[
		[2, 2],
		[2, 2],
	], // O
	[
		[0, 3, 0],
		[3, 3, 3],
		[0, 0, 0],
	], // T
	[
		[0, 4, 4],
		[4, 4, 0],
		[0, 0, 0],
	], // S
	[
		[5, 5, 0],
		[0, 5, 5],
		[0, 0, 0],
	], // Z
	[
		[6, 0, 0],
		[6, 6, 6],
		[0, 0, 0],
	], // J
	[
		[0, 0, 7],
		[7, 7, 7],
		[0, 0, 0],
	], // L
	[
		[8, 8, 8],
		[8, 0, 8],
		[8, 8, 8],
	], // N (tuerca)
];

export const LINE_SCORES = [0, 100, 300, 500, 800];

// ── Layout del canvas lógico (800×600) ────────────────────────────────────────
export const WIDTH = 800;
export const HEIGHT = 600;

// Tablero 10×20 de celdas de 30 px (300×600).
export const BOARD_X = 80;
export const BOARD_Y = 0;

// Panel interno (SCORE, LINES, LEVEL, NEXT, controles): de x = 420 a x = 760.
export const PANEL_X = 420;
export const PANEL_W = 340;

// Vista previa NEXT: caja de 4×4 celdas de 30 px dentro del panel.
export const NEXT_BLOCK = 30;
export const NEXT_X = PANEL_X + 20; // 440
export const NEXT_Y = 340;

// ── Colores fijos del tema oscuro del original ────────────────────────────────
export const BOARD_BG = "#1a1a25";
export const GRID_COLOR = "#22222e";
export const BORDER_COLOR = "#2a2a3a";
export const CANVAS_BG = "#0f0f17"; // fondo alrededor del tablero y del panel
export const LABEL_COLOR = "#555570";
export const VALUE_COLOR = "#7aa2f7";
export const CONTROL_COLOR = "#8b8ba8"; // acciones de la lista de controles (más legible que las etiquetas)

// ── Funciones puras ───────────────────────────────────────────────────────────
export function createBoard(): Board {
	return Array.from({ length: ROWS }, () => new Array<number>(COLS).fill(0));
}

export function randomPiece(): Piece {
	const type = Math.floor(Math.random() * 8) + 1;
	// Se copia cada fila: nunca se rota ni muta la plantilla de PIECES.
	const shape = (PIECES[type] as Shape).map((row) => [...row]);
	return {
		type,
		shape,
		x: Math.floor(COLS / 2) - Math.floor(shape[0].length / 2),
		y: 0,
	};
}

export function rotateCW(shape: Shape): Shape {
	const rows = shape.length;
	const cols = shape[0].length;
	const result: Shape = Array.from({ length: cols }, () =>
		new Array<number>(rows).fill(0),
	);
	for (let r = 0; r < rows; r++)
		for (let c = 0; c < cols; c++) result[c][rows - 1 - r] = shape[r][c];
	return result;
}

// ── Dibujo ────────────────────────────────────────────────────────────────────
// (x, y) en celdas; (originX, originY) es la esquina del área en px del canvas.
export function drawBlock(
	ctx: CanvasRenderingContext2D,
	x: number,
	y: number,
	colorIndex: number,
	size: number,
	alpha = 1,
	originX = 0,
	originY = 0,
) {
	if (!colorIndex) return;
	const px = originX + x * size + 1;
	const py = originY + y * size + 1;
	ctx.globalAlpha = alpha;
	ctx.fillStyle = COLORS[colorIndex] as string;
	ctx.fillRect(px, py, size - 2, size - 2);
	// highlight
	ctx.fillStyle = "rgba(255,255,255,0.12)";
	ctx.fillRect(px, py, size - 2, 4);
	ctx.globalAlpha = 1;
}

export function drawGrid(
	ctx: CanvasRenderingContext2D,
	originX = 0,
	originY = 0,
) {
	ctx.strokeStyle = GRID_COLOR;
	ctx.lineWidth = 0.5;
	for (let c = 1; c < COLS; c++) {
		ctx.beginPath();
		ctx.moveTo(originX + c * BLOCK, originY);
		ctx.lineTo(originX + c * BLOCK, originY + ROWS * BLOCK);
		ctx.stroke();
	}
	for (let r = 1; r < ROWS; r++) {
		ctx.beginPath();
		ctx.moveTo(originX, originY + r * BLOCK);
		ctx.lineTo(originX + COLS * BLOCK, originY + r * BLOCK);
		ctx.stroke();
	}
}
