// Entidades y constantes del juego. Port de references/started-games/04-arkanoid:
// `game.js` (constantes), `levels.js` (LEVELS) y `assets/spritesheet.js` (sprites y explosiones).
// Sin globales ni acceso a `document`: el contexto 2D y la imagen llegan como parámetros.
import type { ArkanoidPalette } from "./skins";

export type BlockColor =
	"red" | "yellow" | "cyan" | "magenta" | "hotpink" | "green" | "gray";

export type Rect = { x: number; y: number; w: number; h: number };

export type Paddle = Rect;

export type Ball = Rect & { vx: number; vy: number };

export type Block = Rect & { color: BlockColor; alive: boolean };

export type Explosion = Rect & { color: BlockColor; elapsed: number };

export type LevelBlock = { col: number; row: number; color: BlockColor };

export type Level = { speed: number; blocks: LevelBlock[] };

export type Frame = { sx: number; sy: number; sw: number; sh: number };

// ── Assets (servidos desde public/) ───────────────────────────────────────────
export const SPRITESHEET_URL = "/games/arkanoid/spritesheet-breakout.png";
export const BOUNCE_SOUND_URL = "/games/arkanoid/sounds/ball-bounce.mp3";
export const BREAK_SOUND_URL = "/games/arkanoid/sounds/break-sound.mp3";

// ── Constantes de game.js ─────────────────────────────────────────────────────
export const WIDTH = 800;
export const HEIGHT = 600;

export const PADDLE_SPEED = 400; // px/s
export const PADDLE_W = 81;
export const PADDLE_H = 14;
export const PADDLE_Y = 560;

export const BALL_SIZE = 16;
export const BASE_BALL_VX = 200; // px/s, se multiplica por la velocidad del nivel
export const BASE_BALL_VY = -300;

export const BLOCK_COLS = 10;
export const BLOCK_ROWS = 6;
export const BLOCK_W = 64;
export const BLOCK_H = 24;
export const BLOCKS_ORIGIN_X = (WIDTH - BLOCK_COLS * BLOCK_W) / 2; // 80
export const BLOCKS_ORIGIN_Y = 80;

export const POINTS_PER_BLOCK = 10;
export const INITIAL_LIVES = 3;
export const LAST_LEVEL = 5;

// ── Niveles (levels.js) ───────────────────────────────────────────────────────
function buildLevels(): Level[] {
	const rowColors1: BlockColor[] = [
		"red",
		"yellow",
		"cyan",
		"magenta",
		"hotpink",
		"green",
	];
	const rowColors2: BlockColor[] = [
		"gray",
		"cyan",
		"hotpink",
		"yellow",
		"magenta",
		"green",
	];
	const rowColors4: BlockColor[] = [
		"cyan",
		"magenta",
		"green",
		"yellow",
		"hotpink",
		"red",
	];

	// Nivel 1: parrilla completa 10×6.
	const l1: LevelBlock[] = [];
	for (let row = 0; row < 6; row++)
		for (let col = 0; col < 10; col++)
			l1.push({ col, row, color: rowColors1[row] });

	// Nivel 2: pirámide centrada.
	const l2: LevelBlock[] = [];
	const pyStart = [4, 3, 2, 1, 0, 0];
	const pyEnd = [5, 6, 7, 8, 9, 9];
	for (let row = 0; row < 6; row++)
		for (let col = pyStart[row]; col <= pyEnd[row]; col++)
			l2.push({ col, row, color: rowColors2[row] });

	// Nivel 3: tablero de ajedrez.
	const l3: LevelBlock[] = [];
	for (let row = 0; row < 6; row++)
		for (let col = 0; col < 10; col++)
			if ((col + row) % 2 === 0)
				l3.push({ col, row, color: row < 3 ? "yellow" : "magenta" });

	// Nivel 4: filas con huecos.
	const gaps4 = [
		[2, 5, 8],
		[0, 4, 7, 9],
		[1, 3, 6],
		[2, 5, 8, 9],
		[0, 4, 7],
		[1, 3, 6, 9],
	];
	const l4: LevelBlock[] = [];
	for (let row = 0; row < 6; row++)
		for (let col = 0; col < 10; col++)
			if (!gaps4[row].includes(col))
				l4.push({ col, row, color: rowColors4[row] });

	// Nivel 5: marco más cruz central.
	const l5: LevelBlock[] = [];
	for (let row = 0; row < 6; row++)
		for (let col = 0; col < 10; col++) {
			const isFrame = col === 0 || col === 9 || row === 0 || row === 5;
			const isCross = col === 4 || row === 2;
			if (isFrame || isCross)
				l5.push({
					col,
					row,
					color: isCross && !isFrame ? "hotpink" : "cyan",
				});
		}

	return [
		{ speed: 1.0, blocks: l1 },
		{ speed: 1.1, blocks: l2 },
		{ speed: 1.21, blocks: l3 },
		{ speed: 1.33, blocks: l4 },
		{ speed: 1.46, blocks: l5 },
	];
}

export const LEVELS: readonly Level[] = buildLevels();

/** Bloques vivos de un nivel (1..5), con su posición en píxeles. */
export function createLevelBlocks(level: number): Block[] {
	return LEVELS[level - 1].blocks.map((b) => ({
		x: BLOCKS_ORIGIN_X + b.col * BLOCK_W,
		y: BLOCKS_ORIGIN_Y + b.row * BLOCK_H,
		w: BLOCK_W,
		h: BLOCK_H,
		color: b.color,
		alive: true,
	}));
}

/** Colisión AABB entre la bola y un bloque. */
export function collideAABB(ball: Rect, block: Rect): boolean {
	return (
		ball.x < block.x + block.w &&
		ball.x + ball.w > block.x &&
		ball.y < block.y + block.h &&
		ball.y + ball.h > block.y
	);
}

// ── Sprites y explosiones (spritesheet.js) ────────────────────────────────────
export const SPRITES: {
	paddle: Frame;
	ball: Frame;
	blocks: Record<BlockColor, Frame>;
} = {
	paddle: { sx: 32, sy: 112, sw: 162, sh: 14 },
	ball: { sx: 32, sy: 32, sw: 16, sh: 16 },
	blocks: {
		gray: { sx: 32, sy: 288, sw: 32, sh: 16 },
		red: { sx: 32, sy: 176, sw: 32, sh: 16 },
		yellow: { sx: 32, sy: 240, sw: 32, sh: 16 },
		cyan: { sx: 32, sy: 192, sw: 32, sh: 16 },
		magenta: { sx: 32, sy: 224, sw: 32, sh: 16 },
		hotpink: { sx: 32, sy: 256, sw: 32, sh: 16 },
		green: { sx: 32, sy: 208, sw: 32, sh: 16 },
	},
};

function explosionRow(sy: number): Frame[] {
	return [256, 288, 320, 352].map((sx) => ({ sx, sy, sw: 32, sh: 16 }));
}

export const EXPLOSION_FRAMES: Record<BlockColor, Frame[]> = {
	red: explosionRow(176),
	cyan: explosionRow(192),
	green: explosionRow(208),
	magenta: explosionRow(224),
	yellow: explosionRow(240),
	hotpink: explosionRow(256),
	gray: explosionRow(176), // el original reutiliza los frames del rojo
};

export const EXPLOSION_DURATION = 150; // ms

/** Frame (0..3) de una explosión según el tiempo transcurrido. */
export function explosionFrame(color: BlockColor, elapsed: number): Frame {
	const index = Math.min(Math.floor((elapsed / EXPLOSION_DURATION) * 4), 3);
	return EXPLOSION_FRAMES[color][index];
}

// ── Dibujo ────────────────────────────────────────────────────────────────────
export function drawFrame(
	ctx: CanvasRenderingContext2D,
	img: CanvasImageSource,
	frame: Frame,
	x: number,
	y: number,
	w: number,
	h: number,
) {
	ctx.drawImage(img, frame.sx, frame.sy, frame.sw, frame.sh, x, y, w, h);
}

export function drawPaddle(
	ctx: CanvasRenderingContext2D,
	img: CanvasImageSource,
	paddle: Paddle,
) {
	drawFrame(ctx, img, SPRITES.paddle, paddle.x, paddle.y, paddle.w, paddle.h);
}

export function drawBall(
	ctx: CanvasRenderingContext2D,
	img: CanvasImageSource,
	x: number,
	y: number,
	w: number,
	h: number,
) {
	drawFrame(ctx, img, SPRITES.ball, x, y, w, h);
}

export function drawBlock(
	ctx: CanvasRenderingContext2D,
	img: CanvasImageSource,
	block: Block,
) {
	drawFrame(
		ctx,
		img,
		SPRITES.blocks[block.color],
		block.x,
		block.y,
		block.w,
		block.h,
	);
}

export function drawExplosion(
	ctx: CanvasRenderingContext2D,
	img: CanvasImageSource,
	exp: Explosion,
) {
	drawFrame(
		ctx,
		img,
		explosionFrame(exp.color, exp.elapsed),
		exp.x,
		exp.y,
		exp.w,
		exp.h,
	);
}

// ── Dibujo vectorial (skins NEÓN y RETRO; sin assets) ─────────────────────────
// Cada función fija su propio shadowBlur; el llamador lo resetea antes del HUD.
function setGlow(ctx: CanvasRenderingContext2D, color: string, glow: number) {
	ctx.shadowColor = color;
	ctx.shadowBlur = glow;
}

export function drawBlockFlat(
	ctx: CanvasRenderingContext2D,
	p: ArkanoidPalette,
	block: Rect & { color: BlockColor },
) {
	const color = p.blocks[block.color];
	setGlow(ctx, color, p.glow);
	if (p.render === "tube") {
		// Neón: tubo luminoso con relleno tenue.
		ctx.globalAlpha = 0.22;
		ctx.fillStyle = color;
		ctx.fillRect(block.x + 3, block.y + 3, block.w - 6, block.h - 6);
		ctx.globalAlpha = 1;
		ctx.strokeStyle = color;
		ctx.lineWidth = 2;
		ctx.strokeRect(block.x + 3, block.y + 3, block.w - 6, block.h - 6);
	} else {
		// Retro: ladrillo macizo con hueco de 2 px y una línea de fondo tipo 8 bits.
		ctx.fillStyle = color;
		ctx.fillRect(block.x + 2, block.y + 2, block.w - 4, block.h - 4);
		ctx.shadowBlur = 0;
		ctx.fillStyle = p.bg;
		ctx.fillRect(block.x + 2, block.y + block.h - 6, block.w - 4, 2);
	}
}

export function drawExplosionFlat(
	ctx: CanvasRenderingContext2D,
	p: ArkanoidPalette,
	exp: Explosion,
) {
	const t = Math.min(exp.elapsed / EXPLOSION_DURATION, 1);
	const grow = t * 8;
	setGlow(ctx, p.blocks[exp.color], p.glow);
	ctx.globalAlpha = 1 - t;
	ctx.strokeStyle = p.blocks[exp.color];
	ctx.lineWidth = 2;
	ctx.strokeRect(
		exp.x + 3 - grow,
		exp.y + 3 - grow,
		exp.w - 6 + grow * 2,
		exp.h - 6 + grow * 2,
	);
	ctx.globalAlpha = 1;
}

export function drawPaddleFlat(
	ctx: CanvasRenderingContext2D,
	p: ArkanoidPalette,
	paddle: Paddle,
) {
	setGlow(ctx, p.paddle, p.glow);
	ctx.fillStyle = p.paddle;
	ctx.beginPath();
	ctx.roundRect(
		paddle.x,
		paddle.y,
		paddle.w,
		paddle.h,
		p.render === "tube" ? paddle.h / 2 : 0,
	);
	ctx.fill();
}

export function drawBallFlat(
	ctx: CanvasRenderingContext2D,
	p: ArkanoidPalette,
	x: number,
	y: number,
	w: number,
	h: number,
) {
	setGlow(ctx, p.ball, p.glow);
	ctx.fillStyle = p.ball;
	if (p.render === "tube") {
		ctx.beginPath();
		ctx.arc(x + w / 2, y + h / 2, Math.min(w, h) / 2, 0, Math.PI * 2);
		ctx.fill();
	} else {
		ctx.fillRect(x + 2, y + 2, w - 4, h - 4);
	}
}
