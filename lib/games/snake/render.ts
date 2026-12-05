// Dibujo de Snake con capas cacheadas por skin (mismo patrón que Frogger, SPEC 13).
// La imagen final es la misma que el dibujo directo original:
// - Tablero (fondo, rejilla y borde) en un canvas fuera de pantalla: un `drawImage`.
// - Brillo de los segmentos: solo la sombra (`shadowBlur`) se hornea por color y se
//   pinta con el mismo `globalAlpha` del segmento; la forma y la escama se siguen
//   rellenando en directo encima, en el mismo orden que antes (la sombra se ve a
//   través del segmento semitransparente igual que con `shadowBlur`).
// - Frutas con su halo horneado por índice de sprite (se pintan con alfa 1: la
//   composición sombra + imagen es la misma).
// La caché vive en el motor: se descarta en `setSkin` y en `destroy()`.
import {
	CELL,
	COLS,
	DIRECTION_VECTORS,
	FRUIT_SPRITES,
	HEIGHT,
	ROWS,
	WIDTH,
	type Direction,
	type Fruit,
	type Snake,
} from "./entities";
import type { SnakePalette } from "./skins";

type P = SnakePalette;

const SEGMENT_INSET = 2;
const SEGMENT_SIZE = CELL - 2 * SEGMENT_INSET;
const FRUIT_DRAW_SIZE = 36; // las frutas caben en 36 px dentro de la celda de 40
const EYE_FORWARD = 5;
const EYE_SIDE = 7;

type FruitSprite = { canvas: HTMLCanvasElement; dx: number; dy: number };

export interface RenderCache {
	palette: P;
	board: HTMLCanvasElement; // fondo, rejilla y borde
	headGlow: HTMLCanvasElement | null; // sombra sola de la cabeza (null sin brillo)
	bodyGlow: HTMLCanvasElement | null; // sombra sola de un segmento del cuerpo
	glowPad: number; // margen de los sprites de sombra
	fruits: Map<number, FruitSprite>; // por índice de FRUIT_SPRITES
}

function makeCanvas(w: number, h: number): HTMLCanvasElement {
	const canvas = document.createElement("canvas");
	canvas.width = w;
	canvas.height = h;
	return canvas;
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

function drawBoard(ctx: CanvasRenderingContext2D, p: P): void {
	ctx.fillStyle = p.bg;
	ctx.fillRect(0, 0, WIDTH, HEIGHT);

	ctx.strokeStyle = p.grid;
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
	ctx.strokeStyle = p.border;
	ctx.lineWidth = 3;
	ctx.strokeRect(1.5, 1.5, WIDTH - 3, HEIGHT - 3);
}

// Margen alrededor del sprite para que el desenfoque no se recorte.
function padFor(blur: number): number {
	return Math.ceil(blur * 2) + 2;
}

// Solo la sombra de un segmento: la forma se rellena fuera del lienzo y la sombra
// se desplaza dentro con `shadowOffsetX`.
function bakeGlow(p: P, color: string, pad: number): HTMLCanvasElement {
	const size = SEGMENT_SIZE + 2 * pad;
	const canvas = makeCanvas(size, size);
	const g = canvas.getContext("2d");
	if (g) {
		g.fillStyle = color;
		g.shadowColor = color;
		g.shadowBlur = p.glow;
		g.shadowOffsetX = size;
		roundedRect(g, pad - size, pad, SEGMENT_SIZE, SEGMENT_SIZE, p.radius);
		g.fill();
	}
	return canvas;
}

export function createRenderCache(p: P): RenderCache {
	const board = makeCanvas(WIDTH, HEIGHT);
	const bctx = board.getContext("2d");
	if (bctx) drawBoard(bctx, p);
	const glowPad = padFor(p.glow);
	const glow = p.glow > 0;
	return {
		palette: p,
		board,
		headGlow: glow ? bakeGlow(p, p.head, glowPad) : null,
		bodyGlow: glow ? bakeGlow(p, p.body, glowPad) : null,
		glowPad,
		fruits: new Map(),
	};
}

// Fruta escalada a 36 px y centrada en su celda, con el halo ya aplicado. El sprite
// se coloca en un desplazamiento entero respecto a la celda y conserva dentro la
// parte fraccionaria del original, así el remuestreo es el mismo.
function bakeFruit(p: P, image: HTMLImageElement, index: number): FruitSprite {
	const sprite = FRUIT_SPRITES[index];
	const scale = Math.min(
		FRUIT_DRAW_SIZE / sprite.w,
		FRUIT_DRAW_SIZE / sprite.h,
	);
	const dw = sprite.w * scale;
	const dh = sprite.h * scale;
	const ox = (CELL - dw) / 2;
	const oy = (CELL - dh) / 2;
	const pad = padFor(p.fruitHaloBlur);
	const dx = Math.floor(ox) - pad;
	const dy = Math.floor(oy) - pad;
	const canvas = makeCanvas(
		Math.ceil(ox + dw) - dx + pad,
		Math.ceil(oy + dh) - dy + pad,
	);
	const g = canvas.getContext("2d");
	if (g) {
		// Halo suave para que las frutas oscuras no se pierdan sobre el tablero.
		g.shadowColor = p.fruitHalo;
		g.shadowBlur = p.fruitHaloBlur;
		g.drawImage(
			image,
			sprite.x,
			sprite.y,
			sprite.w,
			sprite.h,
			ox - dx,
			oy - dy,
			dw,
			dh,
		);
	}
	return { canvas, dx, dy };
}

export function drawBoardLayer(
	ctx: CanvasRenderingContext2D,
	cache: RenderCache,
): void {
	ctx.drawImage(cache.board, 0, 0);
}

export function drawFruit(
	ctx: CanvasRenderingContext2D,
	cache: RenderCache,
	image: HTMLImageElement,
	fruit: Fruit,
): void {
	let sprite = cache.fruits.get(fruit.sprite);
	if (!sprite) {
		sprite = bakeFruit(cache.palette, image, fruit.sprite);
		cache.fruits.set(fruit.sprite, sprite);
	}
	ctx.drawImage(
		sprite.canvas,
		fruit.col * CELL + sprite.dx,
		fruit.row * CELL + sprite.dy,
	);
}

// Cuerpo que se apaga hacia la cola; la cabeza lleva ojos según la dirección.
export function drawSnake(
	ctx: CanvasRenderingContext2D,
	cache: RenderCache,
	snake: Snake,
	direction: Direction,
): void {
	const p = cache.palette;
	const pad = cache.glowPad;
	const last = Math.max(snake.length - 1, 1);

	for (let i = snake.length - 1; i >= 0; i--) {
		const { col, row } = snake[i];
		const x = col * CELL + SEGMENT_INSET;
		const y = row * CELL + SEGMENT_INSET;
		const head = i === 0;

		ctx.globalAlpha = 1 - 0.45 * (i / last);
		const glow = head ? cache.headGlow : cache.bodyGlow;
		if (glow) ctx.drawImage(glow, x - pad, y - pad);
		ctx.fillStyle = head ? p.head : p.body;
		roundedRect(ctx, x, y, SEGMENT_SIZE, SEGMENT_SIZE, p.radius);
		ctx.fill();

		if (!head) {
			ctx.fillStyle = p.bodyInner;
			roundedRect(
				ctx,
				x + 10,
				y + 10,
				SEGMENT_SIZE - 20,
				SEGMENT_SIZE - 20,
				3,
			);
			ctx.fill();
		}
	}
	ctx.globalAlpha = 1;

	// Ojos de la cabeza
	const head = snake[0];
	const cx = head.col * CELL + CELL / 2;
	const cy = head.row * CELL + CELL / 2;
	const { dc, dr } = DIRECTION_VECTORS[direction];
	ctx.fillStyle = p.eyes;
	for (let side = -1; side <= 1; side += 2) {
		const ex = cx + dc * EYE_FORWARD + -dr * side * EYE_SIDE;
		const ey = cy + dr * EYE_FORWARD + dc * side * EYE_SIDE;
		ctx.fillRect(ex - 2.5, ey - 2.5, 5, 5);
	}
}
