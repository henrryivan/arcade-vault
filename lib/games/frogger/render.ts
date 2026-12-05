// Dibujo de Frogger (SPEC 13): solo primitivas de canvas, sin imágenes.
// Todos los colores salen de la paleta del skin activo (lib/games/frogger/skins.ts).
import {
	CELL,
	COLS,
	HEIGHT,
	MOUTH_COUNT,
	MOUTH_STARTS,
	MOUTH_WIDTH,
	ROW_GOALS,
	ROW_RIVER_BOT,
	ROW_RIVER_TOP,
	ROW_ROAD_BOT,
	ROW_ROAD_TOP,
	ROW_SAFE_MID,
	ROW_START,
	START_LIVES,
	WIDTH,
	frogRenderPosition,
	turtlePhase,
	type FrogRenderPosition,
	type Direction,
	type Entity,
	type Frog,
	type Lane,
} from "./entities";
import type { FroggerPalette } from "./skins";
import type { FroggerScene } from "./types";

type P = FroggerPalette;

const FROG_ANGLE: Record<Direction, number> = {
	up: 0,
	right: Math.PI / 2,
	down: Math.PI,
	left: -Math.PI / 2,
};

// Constantes y objetos reutilizados: el bucle de dibujo no asigna memoria por frame.
const SAFE_ROWS: readonly number[] = [ROW_SAFE_MID, ROW_START];
const SIDES: readonly number[] = [-1, 1];
const ROAD_DASH: number[] = [16, 16];
const NO_DASH: number[] = [];
const frogPos: FrogRenderPosition = { col: 0, row: 0, lift: 0 };

function roundRect(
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

// ── Fondo por zonas ───────────────────────────────────────────────────────────
// Parte estática del fondo (zonas, carretera, arbustos y bocas vacías): se dibuja
// una sola vez por paleta en un canvas fuera de pantalla (ver `getBackground`).
function drawStaticBackground(ctx: CanvasRenderingContext2D, p: P): void {
	ctx.fillStyle = p.goalsBg;
	ctx.fillRect(0, ROW_GOALS * CELL, WIDTH, CELL);

	// Río con ondas que se desplazan despacio.
	ctx.fillStyle = p.riverBg;
	ctx.fillRect(
		0,
		ROW_RIVER_TOP * CELL,
		WIDTH,
		(ROW_RIVER_BOT - ROW_RIVER_TOP + 1) * CELL,
	);

	// Franjas seguras (mitad y salida).
	for (const row of SAFE_ROWS) {
		ctx.fillStyle = p.safeBg;
		ctx.fillRect(0, row * CELL, WIDTH, CELL);
		ctx.fillStyle = p.safeStripe;
		for (let x = 0; x < WIDTH; x += 80)
			ctx.fillRect(x, row * CELL + 16, 40, 8);
	}

	// Carretera con líneas discontinuas entre carriles.
	ctx.fillStyle = p.roadBg;
	ctx.fillRect(
		0,
		ROW_ROAD_TOP * CELL,
		WIDTH,
		(ROW_ROAD_BOT - ROW_ROAD_TOP + 1) * CELL,
	);
	ctx.strokeStyle = p.roadLine;
	ctx.lineWidth = 2;
	ctx.setLineDash(ROAD_DASH);
	for (let row = ROW_ROAD_TOP + 1; row <= ROW_ROAD_BOT; row++) {
		ctx.beginPath();
		ctx.moveTo(0, row * CELL);
		ctx.lineTo(WIDTH, row * CELL);
		ctx.stroke();
	}
	ctx.setLineDash(NO_DASH);

	drawMouthSlots(ctx, p);
}

// Ondas del río (única parte del fondo que se mueve). Se dibujan una vez por
// paleta en una banda que se desplaza con `clockMs` (ver `getWaves`).
const WAVE_PERIOD = 40;
const WAVE_BAND_Y = ROW_RIVER_TOP * CELL;
const WAVE_BAND_H = (ROW_RIVER_BOT - ROW_RIVER_TOP + 1) * CELL;

function drawWavePattern(ctx: CanvasRenderingContext2D, p: P): void {
	ctx.strokeStyle = p.riverWave;
	ctx.lineWidth = 2;
	for (let row = ROW_RIVER_TOP; row <= ROW_RIVER_BOT; row++) {
		const y = row * CELL + CELL / 2 + (row % 2 ? 6 : -6) - WAVE_BAND_Y;
		ctx.beginPath();
		// El origen de la banda es x = -WAVE_PERIOD: el primer tramo empieza en 0.
		for (let x = 0; x < WIDTH + 2 * WAVE_PERIOD; x += WAVE_PERIOD) {
			ctx.moveTo(x, y);
			ctx.quadraticCurveTo(x + 10, y - 5, x + 20, y);
			ctx.quadraticCurveTo(x + 30, y + 5, x + 40, y);
		}
		ctx.stroke();
	}
}

const wavesCache = new WeakMap<P, HTMLCanvasElement>();

function getWaves(p: P): HTMLCanvasElement {
	let waves = wavesCache.get(p);
	if (!waves) {
		waves = document.createElement("canvas");
		waves.width = WIDTH + 2 * WAVE_PERIOD;
		waves.height = WAVE_BAND_H;
		const wctx = waves.getContext("2d");
		if (wctx) drawWavePattern(wctx, p);
		wavesCache.set(p, waves);
	}
	return waves;
}

function drawWaves(
	ctx: CanvasRenderingContext2D,
	p: P,
	clockMs: number,
): void {
	const drift = (clockMs / 60) % WAVE_PERIOD;
	ctx.drawImage(getWaves(p), -WAVE_PERIOD + drift, WAVE_BAND_Y);
}

// Un fondo por paleta (las paletas son objetos estáticos): cambiar de skin solo
// cambia la clave, no hay que invalidar nada y no se retiene memoria de más.
const backgroundCache = new WeakMap<P, HTMLCanvasElement>();

function getBackground(p: P): HTMLCanvasElement {
	let bg = backgroundCache.get(p);
	if (!bg) {
		bg = document.createElement("canvas");
		bg.width = WIDTH;
		bg.height = HEIGHT;
		const bctx = bg.getContext("2d");
		if (bctx) drawStaticBackground(bctx, p);
		backgroundCache.set(p, bg);
	}
	return bg;
}

// ── Bocas destino ─────────────────────────────────────────────────────────────
function drawMouthSlots(ctx: CanvasRenderingContext2D, p: P): void {
	// Arbustos entre las bocas; las bocas se hunden en la parte baja de la fila.
	ctx.fillStyle = p.goalsBush;
	ctx.fillRect(0, ROW_GOALS * CELL, WIDTH, CELL);

	for (let i = 0; i < MOUTH_COUNT; i++) {
		const x = MOUTH_STARTS[i] * CELL;
		const w = MOUTH_WIDTH * CELL;
		const y = ROW_GOALS * CELL + 19;
		const h = CELL - 19;
		ctx.fillStyle = p.mouthBg;
		ctx.fillRect(x, y, w, h);
		ctx.strokeStyle = p.mouthBorder;
		ctx.lineWidth = 2;
		ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
	}
}

// Ranas ya aparcadas en sus bocas (lo único dinámico de la fila de destino).
function drawMouthFrogs(
	ctx: CanvasRenderingContext2D,
	p: P,
	mouths: boolean[],
): void {
	for (let i = 0; i < MOUTH_COUNT; i++) {
		if (!mouths[i]) continue;
		const x = MOUTH_STARTS[i] * CELL;
		const w = MOUTH_WIDTH * CELL;
		const y = ROW_GOALS * CELL + 19;
		const h = CELL - 19;
		drawFrogShape(ctx, p, x + w / 2, y + h / 2, 0.8, 0, 0);
	}
}

// ── Vehículos ─────────────────────────────────────────────────────────────────
function drawCar(
	ctx: CanvasRenderingContext2D,
	p: P,
	entity: Entity,
	dir: 1 | -1,
	y: number,
): void {
	const x = entity.col * CELL + 3;
	const w = entity.width * CELL - 6;
	const h = CELL - 14;
	const top = y + 7;
	ctx.fillStyle = p.cars[entity.variant % p.cars.length];
	roundRect(ctx, x, top, w, h, 6);
	ctx.fill();
	// Parabrisas hacia el frente.
	ctx.fillStyle = p.carWindow;
	const winX = dir === 1 ? x + w * 0.55 : x + w * 0.1;
	ctx.fillRect(winX, top + 4, w * 0.35, h - 8);
	// Faros delanteros.
	ctx.fillStyle = p.headlight;
	const lightX = dir === 1 ? x + w - 3 : x;
	ctx.fillRect(lightX, top + 3, 3, 4);
	ctx.fillRect(lightX, top + h - 7, 3, 4);
	drawWheels(ctx, p, x, w, top, h);
}

function drawTruck(
	ctx: CanvasRenderingContext2D,
	p: P,
	entity: Entity,
	dir: 1 | -1,
	y: number,
): void {
	const x = entity.col * CELL + 2;
	const w = entity.width * CELL - 4;
	const h = CELL - 10;
	const top = y + 5;
	const cabW = Math.min(CELL - 6, w * 0.34);
	const cabX = dir === 1 ? x + w - cabW : x;
	const cargoX = dir === 1 ? x : x + cabW + 2;
	const cargoW = w - cabW - 2;

	ctx.fillStyle = p.truckCargo;
	roundRect(ctx, cargoX, top, cargoW, h, 4);
	ctx.fill();
	ctx.strokeStyle = p.truckCargoEdge;
	ctx.lineWidth = 2;
	ctx.stroke();

	ctx.fillStyle = p.truckCab;
	roundRect(ctx, cabX, top + 2, cabW, h - 4, 5);
	ctx.fill();
	ctx.fillStyle = p.carWindow;
	const winX = dir === 1 ? cabX + cabW * 0.45 : cabX + 3;
	ctx.fillRect(winX, top + 6, cabW * 0.45, h - 14);
	drawWheels(ctx, p, x, w, top, h);
}

function drawWheels(
	ctx: CanvasRenderingContext2D,
	p: P,
	x: number,
	w: number,
	top: number,
	h: number,
): void {
	ctx.fillStyle = p.wheel;
	const wheels = Math.max(2, Math.round(w / CELL) + 1);
	for (let i = 0; i < wheels; i++) {
		const wx = x + 8 + (i * (w - 16)) / (wheels - 1);
		ctx.beginPath();
		ctx.arc(wx, top, 4, 0, Math.PI * 2);
		ctx.arc(wx, top + h, 4, 0, Math.PI * 2);
		ctx.fill();
	}
}

// ── Río ───────────────────────────────────────────────────────────────────────
function drawLog(
	ctx: CanvasRenderingContext2D,
	p: P,
	entity: Entity,
	y: number,
): void {
	const x = entity.col * CELL + 1;
	const w = entity.width * CELL - 2;
	ctx.fillStyle = p.log;
	roundRect(ctx, x, y + 6, w, CELL - 12, 8);
	ctx.fill();
	ctx.strokeStyle = p.logEdge;
	ctx.lineWidth = 2;
	ctx.stroke();
	ctx.strokeStyle = p.logGrain;
	ctx.lineWidth = 1.5;
	ctx.beginPath();
	for (let gx = x + 14; gx < x + w - 8; gx += 22) {
		ctx.moveTo(gx, y + 12);
		ctx.lineTo(gx + 8, y + CELL - 12);
	}
	ctx.stroke();
}

// Una tortuga (una celda) centrada en (cx, cy); `submerged` dibuja solo el aro.
function drawTurtleCell(
	ctx: CanvasRenderingContext2D,
	p: P,
	cx: number,
	cy: number,
	submerged: boolean,
): void {
	if (submerged) {
		ctx.strokeStyle = p.turtleSubmerged;
		ctx.lineWidth = 2;
		ctx.beginPath();
		ctx.arc(cx, cy, 14, 0, Math.PI * 2);
		ctx.stroke();
		return;
	}
	ctx.fillStyle = p.turtle;
	ctx.beginPath();
	ctx.arc(cx, cy, 15, 0, Math.PI * 2);
	ctx.fill();
	ctx.fillStyle = p.turtleShell;
	ctx.beginPath();
	ctx.arc(cx, cy, 10, 0, Math.PI * 2);
	ctx.fill();
	// Escamas
	ctx.strokeStyle = p.turtle;
	ctx.lineWidth = 1.5;
	ctx.beginPath();
	ctx.moveTo(cx - 10, cy);
	ctx.lineTo(cx + 10, cy);
	ctx.moveTo(cx, cy - 10);
	ctx.lineTo(cx, cy + 10);
	ctx.stroke();
}

// ── Sprites precalculados (glow horneado) ─────────────────────────────────────
// Coches, camiones, troncos y tortugas se dibujan una vez por (paleta, tipo,
// variante, ancho, dirección) en un canvas fuera de pantalla, con su brillo ya
// aplicado; por frame solo se pinta con `drawImage`. Esto evita el `shadowBlur`
// (la operación más cara del canvas) en cada entidad y frame.
type Sprite = { canvas: HTMLCanvasElement; pad: number };

const spriteCache = new WeakMap<P, Map<number, Sprite>>();

const TYPE_INDEX: Record<Entity["type"], number> = {
	car: 0,
	truck: 1,
	log: 2,
	turtle: 3,
};

// Margen alrededor del sprite para que el desenfoque del brillo no se recorte.
function glowPad(p: P): number {
	return p.glow > 0 ? Math.ceil(p.glow * 2) + 2 : 2;
}

function bakeSprite(
	p: P,
	type: Entity["type"],
	variant: number,
	width: number,
	dir: 1 | -1,
): Sprite {
	const pad = glowPad(p);
	const canvas = document.createElement("canvas");
	canvas.width = width * CELL + pad * 2;
	canvas.height = CELL + pad * 2;
	const sctx = canvas.getContext("2d");
	if (sctx) {
		sctx.translate(pad, pad);
		const entity: Entity = {
			col: 0,
			width,
			type,
			variant,
			phaseMs: 0,
			submerged: false,
		};
		if (type === "car") {
			setGlow(sctx, p, p.cars[variant % p.cars.length]);
			drawCar(sctx, p, entity, dir, 0);
		} else if (type === "truck") {
			setGlow(sctx, p, p.truckCab);
			drawTruck(sctx, p, entity, dir, 0);
		} else if (type === "log") {
			setGlow(sctx, p, p.logEdge);
			drawLog(sctx, p, entity, 0);
		} else {
			// Tortuga: una celda; `variant` 1 = sumergida (solo el aro).
			setGlow(sctx, p, p.turtle);
			drawTurtleCell(sctx, p, CELL / 2, CELL / 2, variant === 1);
		}
	}
	return { canvas, pad };
}

function getSprite(
	p: P,
	type: Entity["type"],
	variant: number,
	width: number,
	dir: 1 | -1,
): Sprite {
	let sprites = spriteCache.get(p);
	if (!sprites) {
		sprites = new Map();
		spriteCache.set(p, sprites);
	}
	// Clave numérica: sin construir cadenas por entidad y frame.
	const key =
		((TYPE_INDEX[type] * 16 + variant) * 16 + width) * 2 + (dir === 1 ? 1 : 0);
	let sprite = sprites.get(key);
	if (!sprite) {
		sprite = bakeSprite(p, type, variant, width, dir);
		sprites.set(key, sprite);
	}
	return sprite;
}

function drawLane(
	ctx: CanvasRenderingContext2D,
	p: P,
	lane: Lane,
	clockMs: number,
): void {
	const y = lane.row * CELL;
	for (const entity of lane.entities) {
		if (entity.col >= COLS || entity.col + entity.width <= 0) continue;
		// Posición entera: el sprite se pinta nítido, sin suavizado por subpíxel.
		const x = Math.round(entity.col * CELL);
		if (entity.type === "turtle") {
			const phase = turtlePhase(entity, clockMs);
			const sprite = getSprite(p, "turtle", phase.submerged ? 1 : 0, 1, 1);
			// Aviso: parpadea justo antes de hundirse (no aplica a las sumergidas).
			if (!phase.submerged && phase.warning && Math.floor(clockMs / 100) % 2)
				ctx.globalAlpha = 0.45;
			for (let i = 0; i < entity.width; i++)
				ctx.drawImage(sprite.canvas, x + i * CELL - sprite.pad, y - sprite.pad);
			ctx.globalAlpha = 1;
			continue;
		}
		const variant =
			entity.type === "car" ? entity.variant % p.cars.length : 0;
		const sprite = getSprite(p, entity.type, variant, entity.width, lane.dir);
		ctx.drawImage(sprite.canvas, x - sprite.pad, y - sprite.pad);
	}
}

// Brillo del skin (neón/retro); con glow 0 (clásico) no cambia nada.
function setGlow(ctx: CanvasRenderingContext2D, p: P, color: string): void {
	if (p.glow <= 0) return;
	ctx.shadowColor = color;
	ctx.shadowBlur = p.glow;
}

// ── Rana ──────────────────────────────────────────────────────────────────────
// Dibujada mirando hacia arriba en (cx, cy); `lift` (0..1) extiende las patas.
function drawFrogShape(
	ctx: CanvasRenderingContext2D,
	p: P,
	cx: number,
	cy: number,
	scale: number,
	angle: number,
	lift: number,
): void {
	ctx.save();
	ctx.translate(cx, cy);
	ctx.rotate(angle);
	ctx.scale(scale * (1 + lift * 0.18), scale * (1 + lift * 0.18));

	// Patas: recogidas en reposo, estiradas durante el salto.
	const spread = 6 + lift * 8;
	ctx.strokeStyle = p.frogDark;
	ctx.lineWidth = 5;
	ctx.lineCap = "round";
	ctx.beginPath();
	for (const side of SIDES) {
		ctx.moveTo(side * 10, 4);
		ctx.lineTo(side * (12 + spread), 10 + lift * 4);
		ctx.moveTo(side * 9, -6);
		ctx.lineTo(side * (11 + spread * 0.6), -10 - lift * 3);
	}
	ctx.stroke();
	ctx.lineCap = "butt";

	// Cuerpo 28×24
	ctx.fillStyle = p.frog;
	ctx.beginPath();
	ctx.ellipse(0, 0, 14, 12, 0, 0, Math.PI * 2);
	ctx.fill();
	ctx.fillStyle = p.frogDark;
	ctx.beginPath();
	ctx.ellipse(0, 3, 6, 5, 0, 0, Math.PI * 2);
	ctx.fill();

	// Ojos
	for (const side of SIDES) {
		ctx.fillStyle = p.frogEye;
		ctx.beginPath();
		ctx.arc(side * 6, -9, 4, 0, Math.PI * 2);
		ctx.fill();
		ctx.fillStyle = p.frogPupil;
		ctx.beginPath();
		ctx.arc(side * 6, -10, 1.8, 0, Math.PI * 2);
		ctx.fill();
	}
	ctx.restore();
}

function drawFrog(ctx: CanvasRenderingContext2D, p: P, frog: Frog): void {
	const pos = frogRenderPosition(frog, frogPos);
	setGlow(ctx, p, p.frog);
	drawFrogShape(
		ctx,
		p,
		pos.col * CELL + CELL / 2,
		pos.row * CELL + CELL / 2 - pos.lift * 6,
		1,
		FROG_ANGLE[frog.facing],
		pos.lift,
	);
	ctx.shadowBlur = 0;
}

// ── HUD interno ───────────────────────────────────────────────────────────────
// Textos y vidas van en una capa (franja superior de una fila) que solo se
// redibuja cuando cambian score, vidas o nivel; la barra de tiempo, en directo.
type HudLayer = {
	canvas: HTMLCanvasElement;
	score: number;
	lives: number;
	level: number;
};

const hudCache = new WeakMap<P, HudLayer>();

function drawHudLayer(
	ctx: CanvasRenderingContext2D,
	p: P,
	scene: FroggerScene,
): void {
	ctx.clearRect(0, 0, WIDTH, CELL);
	ctx.font = "bold 17px ui-monospace, Menlo, Consolas, monospace";
	ctx.textBaseline = "middle";
	ctx.shadowColor = p.hudShadow;
	ctx.shadowBlur = 3;
	ctx.fillStyle = p.hudText;
	const y = 9; // centro del texto dentro de la franja (fila ROW_GOALS = 0)

	ctx.textAlign = "left";
	ctx.fillText(`SCORE ${scene.score}`, 8, y);
	ctx.textAlign = "center";
	ctx.fillText(`NIVEL ${scene.level}`, WIDTH / 2, y);
	ctx.shadowBlur = 0;

	// Vidas: una rana en miniatura por vida restante.
	for (let i = 0; i < Math.min(scene.lives, START_LIVES); i++) {
		drawFrogShape(ctx, p, WIDTH - 18 - i * 24, y, 0.5, 0, 0);
	}
}

function drawHud(
	ctx: CanvasRenderingContext2D,
	p: P,
	scene: FroggerScene,
): void {
	let layer = hudCache.get(p);
	if (!layer) {
		const canvas = document.createElement("canvas");
		canvas.width = WIDTH;
		canvas.height = CELL;
		layer = { canvas, score: NaN, lives: NaN, level: NaN };
		hudCache.set(p, layer);
	}
	if (
		layer.score !== scene.score ||
		layer.lives !== scene.lives ||
		layer.level !== scene.level
	) {
		const lctx = layer.canvas.getContext("2d");
		if (lctx) drawHudLayer(lctx, p, scene);
		layer.score = scene.score;
		layer.lives = scene.lives;
		layer.level = scene.level;
	}
	ctx.drawImage(layer.canvas, 0, ROW_GOALS * CELL);

	// Barra de tiempo en el borde inferior de la fila de salida.
	const ratio = Math.max(0, Math.min(1, scene.remainingMs / scene.roundMs));
	const barY = HEIGHT - 5;
	ctx.fillStyle = p.timeTrack;
	ctx.fillRect(0, barY, WIDTH, 5);
	ctx.fillStyle =
		ratio > 0.5 ? p.timeOk : ratio > 0.25 ? p.timeWarn : p.timeLow;
	ctx.fillRect(0, barY, WIDTH * ratio, 5);
}

export function drawScene(
	ctx: CanvasRenderingContext2D,
	scene: FroggerScene,
	p: P,
): void {
	ctx.shadowBlur = 0;
	ctx.globalAlpha = 1;
	ctx.drawImage(getBackground(p), 0, 0);
	drawWaves(ctx, p, scene.clockMs);
	for (const lane of scene.lanes) drawLane(ctx, p, lane, scene.clockMs);
	drawMouthFrogs(ctx, p, scene.mouths);
	drawFrog(ctx, p, scene.frog);
	drawHud(ctx, p, scene);
}
