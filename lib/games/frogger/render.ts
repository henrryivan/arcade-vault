// Dibujo de Frogger (SPEC 13): solo primitivas de canvas, sin imágenes.
// Todos los colores salen de COLORS (paleta clásica); los skins llegan en un paso posterior.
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
	type Direction,
	type Entity,
	type Frog,
	type Lane,
} from "./entities";
import type { FroggerScene } from "./types";

export const COLORS = {
	goalsBg: "#0b2a12",
	goalsBush: "#14501f",
	mouthBg: "#04140a",
	mouthBorder: "#e8c13a",
	riverBg: "#0a1c46",
	riverWave: "rgba(120, 170, 255, 0.14)",
	safeBg: "#143a1c",
	safeStripe: "#1d5a2a",
	roadBg: "#0c0c10",
	roadLine: "rgba(255, 255, 255, 0.28)",
	cars: ["#ff4d4d", "#ffd23f", "#3fb8ff"],
	carWindow: "#0a0a12",
	wheel: "#050507",
	headlight: "#fff6b0",
	truckCargo: "#8a93a6",
	truckCargoEdge: "#5a6272",
	truckCab: "#ff8a3d",
	log: "#8b5a2b",
	logEdge: "#5e3b18",
	logGrain: "rgba(40, 20, 5, 0.55)",
	turtle: "#2fd36b",
	turtleShell: "#17803f",
	turtleSubmerged: "rgba(47, 211, 107, 0.28)",
	frog: "#7dff3a",
	frogDark: "#2e9a14",
	frogEye: "#ffffff",
	frogPupil: "#0a0a0a",
	hudText: "#ffffff",
	hudShadow: "#000000",
	timeOk: "#39e06a",
	timeWarn: "#ffd23f",
	timeLow: "#ff4d4d",
	timeTrack: "rgba(255, 255, 255, 0.12)",
} as const;

const FROG_ANGLE: Record<Direction, number> = {
	up: 0,
	right: Math.PI / 2,
	down: Math.PI,
	left: -Math.PI / 2,
};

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
function drawBackground(ctx: CanvasRenderingContext2D, clockMs: number): void {
	ctx.fillStyle = COLORS.goalsBg;
	ctx.fillRect(0, ROW_GOALS * CELL, WIDTH, CELL);

	// Río con ondas que se desplazan despacio.
	ctx.fillStyle = COLORS.riverBg;
	ctx.fillRect(
		0,
		ROW_RIVER_TOP * CELL,
		WIDTH,
		(ROW_RIVER_BOT - ROW_RIVER_TOP + 1) * CELL,
	);
	ctx.strokeStyle = COLORS.riverWave;
	ctx.lineWidth = 2;
	const drift = (clockMs / 60) % 40;
	for (let row = ROW_RIVER_TOP; row <= ROW_RIVER_BOT; row++) {
		const y = row * CELL + CELL / 2 + (row % 2 ? 6 : -6);
		ctx.beginPath();
		for (let x = -40 + drift; x < WIDTH; x += 40) {
			ctx.moveTo(x, y);
			ctx.quadraticCurveTo(x + 10, y - 5, x + 20, y);
			ctx.quadraticCurveTo(x + 30, y + 5, x + 40, y);
		}
		ctx.stroke();
	}

	// Franjas seguras (mitad y salida).
	for (const row of [ROW_SAFE_MID, ROW_START]) {
		ctx.fillStyle = COLORS.safeBg;
		ctx.fillRect(0, row * CELL, WIDTH, CELL);
		ctx.fillStyle = COLORS.safeStripe;
		for (let x = 0; x < WIDTH; x += 80)
			ctx.fillRect(x, row * CELL + 16, 40, 8);
	}

	// Carretera con líneas discontinuas entre carriles.
	ctx.fillStyle = COLORS.roadBg;
	ctx.fillRect(
		0,
		ROW_ROAD_TOP * CELL,
		WIDTH,
		(ROW_ROAD_BOT - ROW_ROAD_TOP + 1) * CELL,
	);
	ctx.strokeStyle = COLORS.roadLine;
	ctx.lineWidth = 2;
	ctx.setLineDash([16, 16]);
	for (let row = ROW_ROAD_TOP + 1; row <= ROW_ROAD_BOT; row++) {
		ctx.beginPath();
		ctx.moveTo(0, row * CELL);
		ctx.lineTo(WIDTH, row * CELL);
		ctx.stroke();
	}
	ctx.setLineDash([]);
}

// ── Bocas destino ─────────────────────────────────────────────────────────────
function drawMouths(ctx: CanvasRenderingContext2D, mouths: boolean[]): void {
	// Arbustos entre las bocas; las bocas se hunden en la parte baja de la fila.
	ctx.fillStyle = COLORS.goalsBush;
	ctx.fillRect(0, ROW_GOALS * CELL, WIDTH, CELL);

	for (let i = 0; i < MOUTH_COUNT; i++) {
		const x = MOUTH_STARTS[i] * CELL;
		const w = MOUTH_WIDTH * CELL;
		const y = ROW_GOALS * CELL + 14;
		const h = CELL - 14;
		ctx.fillStyle = COLORS.mouthBg;
		ctx.fillRect(x, y, w, h);
		ctx.strokeStyle = COLORS.mouthBorder;
		ctx.lineWidth = 2;
		ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
		if (mouths[i]) drawFrogShape(ctx, x + w / 2, y + h / 2, 0.8, 0, 0);
	}
}

// ── Vehículos ─────────────────────────────────────────────────────────────────
function drawCar(
	ctx: CanvasRenderingContext2D,
	entity: Entity,
	dir: 1 | -1,
	y: number,
): void {
	const x = entity.col * CELL + 3;
	const w = entity.width * CELL - 6;
	const h = CELL - 14;
	const top = y + 7;
	ctx.fillStyle = COLORS.cars[entity.variant % COLORS.cars.length];
	roundRect(ctx, x, top, w, h, 6);
	ctx.fill();
	// Parabrisas hacia el frente.
	ctx.fillStyle = COLORS.carWindow;
	const winX = dir === 1 ? x + w * 0.55 : x + w * 0.1;
	ctx.fillRect(winX, top + 4, w * 0.35, h - 8);
	// Faros delanteros.
	ctx.fillStyle = COLORS.headlight;
	const lightX = dir === 1 ? x + w - 3 : x;
	ctx.fillRect(lightX, top + 3, 3, 4);
	ctx.fillRect(lightX, top + h - 7, 3, 4);
	drawWheels(ctx, x, w, top, h);
}

function drawTruck(
	ctx: CanvasRenderingContext2D,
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

	ctx.fillStyle = COLORS.truckCargo;
	roundRect(ctx, cargoX, top, cargoW, h, 4);
	ctx.fill();
	ctx.strokeStyle = COLORS.truckCargoEdge;
	ctx.lineWidth = 2;
	ctx.stroke();

	ctx.fillStyle = COLORS.truckCab;
	roundRect(ctx, cabX, top + 2, cabW, h - 4, 5);
	ctx.fill();
	ctx.fillStyle = COLORS.carWindow;
	const winX = dir === 1 ? cabX + cabW * 0.45 : cabX + 3;
	ctx.fillRect(winX, top + 6, cabW * 0.45, h - 14);
	drawWheels(ctx, x, w, top, h);
}

function drawWheels(
	ctx: CanvasRenderingContext2D,
	x: number,
	w: number,
	top: number,
	h: number,
): void {
	ctx.fillStyle = COLORS.wheel;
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
	entity: Entity,
	y: number,
): void {
	const x = entity.col * CELL + 1;
	const w = entity.width * CELL - 2;
	ctx.fillStyle = COLORS.log;
	roundRect(ctx, x, y + 6, w, CELL - 12, 8);
	ctx.fill();
	ctx.strokeStyle = COLORS.logEdge;
	ctx.lineWidth = 2;
	ctx.stroke();
	ctx.strokeStyle = COLORS.logGrain;
	ctx.lineWidth = 1.5;
	ctx.beginPath();
	for (let gx = x + 14; gx < x + w - 8; gx += 22) {
		ctx.moveTo(gx, y + 12);
		ctx.lineTo(gx + 8, y + CELL - 12);
	}
	ctx.stroke();
}

function drawTurtles(
	ctx: CanvasRenderingContext2D,
	entity: Entity,
	y: number,
	clockMs: number,
): void {
	const phase = turtlePhase(entity, clockMs);
	for (let i = 0; i < entity.width; i++) {
		const cx = (entity.col + i) * CELL + CELL / 2;
		const cy = y + CELL / 2;
		if (phase.submerged) {
			ctx.strokeStyle = COLORS.turtleSubmerged;
			ctx.lineWidth = 2;
			ctx.beginPath();
			ctx.arc(cx, cy, 14, 0, Math.PI * 2);
			ctx.stroke();
			continue;
		}
		// Aviso: parpadea justo antes de hundirse.
		ctx.globalAlpha =
			phase.warning && Math.floor(clockMs / 100) % 2 ? 0.45 : 1;
		ctx.fillStyle = COLORS.turtle;
		ctx.beginPath();
		ctx.arc(cx, cy, 15, 0, Math.PI * 2);
		ctx.fill();
		ctx.fillStyle = COLORS.turtleShell;
		ctx.beginPath();
		ctx.arc(cx, cy, 10, 0, Math.PI * 2);
		ctx.fill();
		// Escamas
		ctx.strokeStyle = COLORS.turtle;
		ctx.lineWidth = 1.5;
		ctx.beginPath();
		ctx.moveTo(cx - 10, cy);
		ctx.lineTo(cx + 10, cy);
		ctx.moveTo(cx, cy - 10);
		ctx.lineTo(cx, cy + 10);
		ctx.stroke();
		ctx.globalAlpha = 1;
	}
}

function drawLane(
	ctx: CanvasRenderingContext2D,
	lane: Lane,
	clockMs: number,
): void {
	const y = lane.row * CELL;
	for (const entity of lane.entities) {
		if (entity.col >= COLS || entity.col + entity.width <= 0) continue;
		if (entity.type === "car") drawCar(ctx, entity, lane.dir, y);
		else if (entity.type === "truck") drawTruck(ctx, entity, lane.dir, y);
		else if (entity.type === "log") drawLog(ctx, entity, y);
		else drawTurtles(ctx, entity, y, clockMs);
	}
}

// ── Rana ──────────────────────────────────────────────────────────────────────
// Dibujada mirando hacia arriba en (cx, cy); `lift` (0..1) extiende las patas.
function drawFrogShape(
	ctx: CanvasRenderingContext2D,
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
	ctx.strokeStyle = COLORS.frogDark;
	ctx.lineWidth = 5;
	ctx.lineCap = "round";
	ctx.beginPath();
	for (const side of [-1, 1]) {
		ctx.moveTo(side * 10, 4);
		ctx.lineTo(side * (12 + spread), 10 + lift * 4);
		ctx.moveTo(side * 9, -6);
		ctx.lineTo(side * (11 + spread * 0.6), -10 - lift * 3);
	}
	ctx.stroke();
	ctx.lineCap = "butt";

	// Cuerpo 28×24
	ctx.fillStyle = COLORS.frog;
	ctx.beginPath();
	ctx.ellipse(0, 0, 14, 12, 0, 0, Math.PI * 2);
	ctx.fill();
	ctx.fillStyle = COLORS.frogDark;
	ctx.beginPath();
	ctx.ellipse(0, 3, 6, 5, 0, 0, Math.PI * 2);
	ctx.fill();

	// Ojos
	for (const side of [-1, 1]) {
		ctx.fillStyle = COLORS.frogEye;
		ctx.beginPath();
		ctx.arc(side * 6, -9, 4, 0, Math.PI * 2);
		ctx.fill();
		ctx.fillStyle = COLORS.frogPupil;
		ctx.beginPath();
		ctx.arc(side * 6, -10, 1.8, 0, Math.PI * 2);
		ctx.fill();
	}
	ctx.restore();
}

function drawFrog(ctx: CanvasRenderingContext2D, frog: Frog): void {
	const pos = frogRenderPosition(frog);
	drawFrogShape(
		ctx,
		pos.col * CELL + CELL / 2,
		pos.row * CELL + CELL / 2 - pos.lift * 6,
		1,
		FROG_ANGLE[frog.facing],
		pos.lift,
	);
}

// ── HUD interno ───────────────────────────────────────────────────────────────
function drawHud(ctx: CanvasRenderingContext2D, scene: FroggerScene): void {
	ctx.font = "bold 12px ui-monospace, Menlo, Consolas, monospace";
	ctx.textBaseline = "middle";
	ctx.shadowColor = COLORS.hudShadow;
	ctx.shadowBlur = 3;
	ctx.fillStyle = COLORS.hudText;
	const y = ROW_GOALS * CELL + 7;

	ctx.textAlign = "left";
	ctx.fillText(`SCORE ${scene.score}`, 8, y);
	ctx.textAlign = "center";
	ctx.fillText(`NIVEL ${scene.level}`, WIDTH / 2, y);
	ctx.shadowBlur = 0;

	// Vidas: una rana en miniatura por vida restante.
	for (let i = 0; i < Math.min(scene.lives, START_LIVES); i++) {
		drawFrogShape(ctx, WIDTH - 16 - i * 20, y, 0.4, 0, 0);
	}

	// Barra de tiempo en el borde inferior de la fila de salida.
	const ratio = Math.max(0, Math.min(1, scene.remainingMs / scene.roundMs));
	const barY = HEIGHT - 5;
	ctx.fillStyle = COLORS.timeTrack;
	ctx.fillRect(0, barY, WIDTH, 5);
	ctx.fillStyle =
		ratio > 0.5
			? COLORS.timeOk
			: ratio > 0.25
				? COLORS.timeWarn
				: COLORS.timeLow;
	ctx.fillRect(0, barY, WIDTH * ratio, 5);
	ctx.textAlign = "left";
	ctx.textBaseline = "alphabetic";
}

export function drawScene(
	ctx: CanvasRenderingContext2D,
	scene: FroggerScene,
): void {
	ctx.shadowBlur = 0;
	ctx.globalAlpha = 1;
	drawBackground(ctx, scene.clockMs);
	for (const lane of scene.lanes) drawLane(ctx, lane, scene.clockMs);
	drawMouths(ctx, scene.mouths);
	drawFrog(ctx, scene.frog);
	drawHud(ctx, scene);
}
