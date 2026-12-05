// Dibujo de Arkanoid con cachés (rendimiento, mismo patrón que el SPEC 13 de Frogger).
// Neón y retro: bloques, paleta y bola se hornean con su brillo en canvas fuera de
// pantalla y se pintan con drawImage (sin shadowBlur por entidad y frame). El HUD
// (textos y vidas) vive en una capa que solo se redibuja al cambiar score, vidas o
// nivel. Las explosiones (animadas y efímeras) siguen en directo.
import {
	BALL_SIZE,
	BLOCK_H,
	BLOCK_W,
	PADDLE_H,
	PADDLE_W,
	WIDTH,
	drawBall,
	drawBallFlat,
	drawBlock,
	drawBlockFlat,
	drawExplosion,
	drawExplosionFlat,
	drawPaddle,
	drawPaddleFlat,
	type Ball,
	type Block,
	type BlockColor,
	type Explosion,
	type Paddle,
} from "./entities";
import type { ArkanoidPalette } from "./skins";

type P = ArkanoidPalette;

type Sprite = { canvas: HTMLCanvasElement; pad: number };

// Estado que se dibuja; el motor reutiliza un único objeto (sin asignar por frame).
export type ArkanoidScene = {
	blocks: Block[];
	explosions: Explosion[];
	paddle: Paddle;
	ball: Ball;
	score: number;
	lives: number;
	level: number;
};

export type ArkanoidRenderer = {
	draw(scene: ArkanoidScene, palette: P): void;
	reset(): void; // invalida las cachés (cambio de skin)
	destroy(): void; // libera las cachés
};

// Franja superior que ocupa el HUD (texto de 18 px y vidas con su brillo).
const HUD_H = 48;
const LIFE_SIZE = 16;
const LIFE_SPACING = 4;

// Margen alrededor del sprite para que el desenfoque del brillo no se recorte.
function glowPad(p: P): number {
	return p.glow > 0 ? Math.ceil(p.glow * 2) + 2 : 2;
}

function makeCanvas(w: number, h: number): HTMLCanvasElement {
	const canvas = document.createElement("canvas");
	canvas.width = w;
	canvas.height = h;
	return canvas;
}

export function createArkanoidRenderer(
	ctx: CanvasRenderingContext2D,
	img: CanvasImageSource,
): ArkanoidRenderer {
	// Cachés del skin vigente: se descartan en reset() y destroy().
	let cachedPalette: P | null = null;
	let blockSprites = new Map<BlockColor, Sprite>();
	let paddleSprite: Sprite | null = null;
	let ballSprite: Sprite | null = null;
	let hud: HTMLCanvasElement | null = null;
	let hudScore = NaN;
	let hudLives = NaN;
	let hudLevel = NaN;

	function bake(
		p: P,
		w: number,
		h: number,
		paint: (sctx: CanvasRenderingContext2D, pad: number) => void,
	): Sprite {
		const pad = glowPad(p);
		const canvas = makeCanvas(w + pad * 2, h + pad * 2);
		const sctx = canvas.getContext("2d");
		if (sctx) paint(sctx, pad);
		return { canvas, pad };
	}

	// Todos los bloques miden BLOCK_W×BLOCK_H: basta el color como clave.
	function blockSprite(p: P, color: BlockColor) {
		let sprite = blockSprites.get(color);
		if (!sprite) {
			sprite = bake(p, BLOCK_W, BLOCK_H, (sctx, pad) =>
				drawBlockFlat(sctx, p, {
					x: pad,
					y: pad,
					w: BLOCK_W,
					h: BLOCK_H,
					color,
				}),
			);
			blockSprites.set(color, sprite);
		}
		return sprite;
	}

	function getPaddleSprite(p: P) {
		if (!paddleSprite)
			paddleSprite = bake(p, PADDLE_W, PADDLE_H, (sctx, pad) =>
				drawPaddleFlat(sctx, p, {
					x: pad,
					y: pad,
					w: PADDLE_W,
					h: PADDLE_H,
				}),
			);
		return paddleSprite;
	}

	function getBallSprite(p: P) {
		if (!ballSprite)
			ballSprite = bake(p, BALL_SIZE, BALL_SIZE, (sctx, pad) =>
				drawBallFlat(sctx, p, pad, pad, BALL_SIZE, BALL_SIZE),
			);
		return ballSprite;
	}

	// Sin redondeo: los bloques ya están en píxel entero, y la paleta y la bola
	// (x fraccionaria) se parecen más al dibujo directo con el suavizado de drawImage.
	function blit(sprite: Sprite, x: number, y: number) {
		ctx.drawImage(sprite.canvas, x - sprite.pad, y - sprite.pad);
	}

	// Bola del HUD (vidas) en el skin activo: sprite original o vectorial con brillo.
	function paintLife(
		lctx: CanvasRenderingContext2D,
		p: P,
		x: number,
		y: number,
	) {
		if (p.render === "sprites")
			drawBall(lctx, img, x, y, LIFE_SIZE, LIFE_SIZE);
		else drawBallFlat(lctx, p, x, y, LIFE_SIZE, LIFE_SIZE);
	}

	function drawHudLayer(
		lctx: CanvasRenderingContext2D,
		p: P,
		s: ArkanoidScene,
	) {
		lctx.clearRect(0, 0, WIDTH, HUD_H);
		// Texto sin brillo para que quede nítido.
		lctx.shadowBlur = 0;
		lctx.fillStyle = p.hudText;
		lctx.font = "bold 18px monospace";
		lctx.textAlign = "left";
		lctx.textBaseline = "top";
		lctx.fillText(`Score: ${s.score}`, 10, 10);
		lctx.textAlign = "center";
		lctx.fillText(`Nivel: ${s.level}`, WIDTH / 2, 10);
		for (let i = 0; i < s.lives; i++) {
			const bx = WIDTH - 10 - (s.lives - i) * (LIFE_SIZE + LIFE_SPACING);
			paintLife(lctx, p, bx, 10);
		}
		lctx.shadowBlur = 0;
	}

	function drawHud(p: P, s: ArkanoidScene) {
		if (!hud) hud = makeCanvas(WIDTH, HUD_H);
		if (
			hudScore !== s.score ||
			hudLives !== s.lives ||
			hudLevel !== s.level
		) {
			const lctx = hud.getContext("2d");
			if (lctx) drawHudLayer(lctx, p, s);
			hudScore = s.score;
			hudLives = s.lives;
			hudLevel = s.level;
		}
		ctx.drawImage(hud, 0, 0);
	}

	function reset() {
		cachedPalette = null;
		blockSprites = new Map();
		paddleSprite = null;
		ballSprite = null;
		hudScore = NaN;
		hudLives = NaN;
		hudLevel = NaN;
	}

	function draw(s: ArkanoidScene, p: P) {
		if (cachedPalette !== p) {
			reset();
			cachedPalette = p;
		}
		ctx.shadowBlur = 0;
		ctx.globalAlpha = 1;

		if (p.render === "sprites") {
			// Clásico: spritesheet original, sin brillo (ya es barato).
			for (const block of s.blocks)
				if (block.alive) drawBlock(ctx, img, block);
			for (const exp of s.explosions) drawExplosion(ctx, img, exp);
			drawPaddle(ctx, img, s.paddle);
			drawBall(ctx, img, s.ball.x, s.ball.y, s.ball.w, s.ball.h);
		} else {
			for (const block of s.blocks)
				if (block.alive)
					blit(blockSprite(p, block.color), block.x, block.y);
			// Explosiones en directo: animadas, efímeras y pocas a la vez.
			for (const exp of s.explosions) drawExplosionFlat(ctx, p, exp);
			ctx.shadowBlur = 0; // drawImage con sombra activa la duplicaría
			ctx.globalAlpha = 1;
			blit(getPaddleSprite(p), s.paddle.x, s.paddle.y);
			blit(getBallSprite(p), s.ball.x, s.ball.y);
		}

		drawHud(p, s);
	}

	function destroy() {
		// Canvas a 0×0 para soltar su memoria de inmediato.
		for (const sprite of blockSprites.values()) sprite.canvas.width = 0;
		if (paddleSprite) paddleSprite.canvas.width = 0;
		if (ballSprite) ballSprite.canvas.width = 0;
		if (hud) hud.width = 0;
		reset();
		hud = null;
	}

	return { draw, reset, destroy };
}
