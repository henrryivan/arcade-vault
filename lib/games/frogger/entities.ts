// Entidades, constantes y reglas puras de Frogger (SPEC 13).
// Sin globales ni acceso a `document`. Las unidades de movimiento son celdas por
// segundo (independientes del framerate); el spec las daba en px/frame a 60 fps.

export type Direction = "up" | "down" | "left" | "right";

export type EntityType = "car" | "truck" | "log" | "turtle";

export type Entity = {
	col: number; // posición fraccionaria del borde izquierdo, en celdas
	width: number; // 1–4 celdas
	type: EntityType;
	variant: number; // aspecto (color del coche, etc.); lo usa el dibujo
	phaseMs: number; // desfase del ciclo de inmersión (solo tortugas)
	submerged: boolean; // solo tortugas: bajo el agua, sin soporte
};

export type Lane = {
	row: number;
	speed: number; // celdas por segundo, ya escalado por nivel
	dir: 1 | -1;
	loop: number; // longitud del bucle en celdas; al salir se reintroduce a ± loop
	entities: Entity[];
};

export type Frog = {
	col: number; // fraccionaria cuando viaja sobre un tronco
	row: number;
	animating: boolean;
	animT: number; // ms transcurridos del salto
	fromCol: number;
	fromRow: number;
	targetCol: number;
	targetRow: number;
	facing: Direction;
};

// ── Cuadrícula y zonas ────────────────────────────────────────────────────────
export const COLS = 16;
export const ROWS = 14;
export const CELL = 40;
export const WIDTH = COLS * CELL; // 640
export const HEIGHT = ROWS * CELL; // 560

export const ROW_GOALS = 0;
export const ROW_RIVER_TOP = 1;
export const ROW_RIVER_BOT = 6;
export const ROW_SAFE_MID = 7;
export const ROW_ROAD_TOP = 8;
export const ROW_ROAD_BOT = 12;
export const ROW_START = 13;

export function isRiverRow(row: number): boolean {
	return row >= ROW_RIVER_TOP && row <= ROW_RIVER_BOT;
}

export function isRoadRow(row: number): boolean {
	return row >= ROW_ROAD_TOP && row <= ROW_ROAD_BOT;
}

// ── Bocas destino ─────────────────────────────────────────────────────────────
// 5 bocas de 2 columnas con 1 columna de muro entre ellas: [1,3) [4,6) [7,9) [10,12) [13,15).
export const MOUTH_COUNT = 5;
export const MOUTH_WIDTH = 2;
export const MOUTH_STARTS: readonly number[] = [1, 4, 7, 10, 13];

// ── Rana ──────────────────────────────────────────────────────────────────────
export const START_COL = 7; // columna central (la rana ocupa [7, 8))
export const JUMP_MS = 120;
export const HITBOX_INSET = 0.15; // la colisión con vehículos usa [col+0.15, col+0.85]

// ── Reglas ────────────────────────────────────────────────────────────────────
export const START_LIVES = 3;
export const SPEED_PER_LEVEL = 1.15; // +15 % por nivel (spec)
export const MAX_SPEED_FACTOR = 2.2; // tope para que el nivel sea jugable (~nivel 7)
export const BASE_ROUND_MS = 15000;
export const MIN_ROUND_MS = 8000;
export const ROUND_MS_DECREASE_FROM_LEVEL = 4; // desde aquí, -1 s por nivel
export const TURTLE_VISIBLE_MS = 3000;
export const TURTLE_SUBMERGED_MS = 1500;
export const TURTLE_WARNING_MS = 600; // parpadeo antes de hundirse
// Decisión de diseño: las tortugas no se sumergen (hacía demasiado difícil el nivel 1).
// Con `true` vuelve el ciclo del spec (3 s visible, 1,5 s bajo el agua).
export const TURTLES_DIVE = false;

export const POINTS_PER_ROW = 10;
export const POINTS_PER_MOUTH = 50;
export const POINTS_PER_ROUND = 200;
export const POINTS_PER_TIME_SECOND = 10;

export function speedFactor(level: number): number {
	return Math.min(MAX_SPEED_FACTOR, SPEED_PER_LEVEL ** (level - 1));
}

export function roundTimeMs(level: number): number {
	const extra = Math.max(0, level - ROUND_MS_DECREASE_FROM_LEVEL + 1);
	return Math.max(MIN_ROUND_MS, BASE_ROUND_MS - extra * 1000);
}

export function timeBonus(remainingMs: number): number {
	return Math.floor(remainingMs / 1000) * POINTS_PER_TIME_SECOND;
}

// ── Carriles ──────────────────────────────────────────────────────────────────
type LaneDef = {
	row: number;
	dir: 1 | -1;
	speed: number; // celdas/s a nivel 1
	type: EntityType;
	widths: readonly number[]; // patrón de anchos; se repite hasta llenar el bucle
	gaps: readonly number[]; // hueco (celdas) tras cada entidad del patrón
};

// Carretera (filas 8–12): velocidades base 2,25–4,5 celdas/s (1,5–3 px/frame).
// Huecos de 3+ celdas entre vehículos para que sea atravesable.
const ROAD_LANES: readonly LaneDef[] = [
	{
		row: 12,
		dir: 1,
		speed: 2.5,
		type: "car",
		widths: [1, 1, 1],
		gaps: [3, 4, 3],
	},
	{ row: 11, dir: -1, speed: 3.5, type: "car", widths: [1, 1], gaps: [4, 5] },
	{ row: 10, dir: 1, speed: 2.25, type: "truck", widths: [3], gaps: [5] },
	{
		row: 9,
		dir: -1,
		speed: 4.5,
		type: "car",
		widths: [1, 1, 1],
		gaps: [3, 3, 5],
	},
	{ row: 8, dir: 1, speed: 3, type: "truck", widths: [2, 3], gaps: [4, 4] },
];

// Río (filas 1–6): velocidades base 1,8–3,6 celdas/s; huecos de 2–3 celdas (≥ 1).
const RIVER_LANES: readonly LaneDef[] = [
	{
		row: 6,
		dir: -1,
		speed: 1.8,
		type: "turtle",
		widths: [3, 2, 3],
		gaps: [2, 3, 2],
	},
	{ row: 5, dir: 1, speed: 2.4, type: "log", widths: [3, 4], gaps: [3, 2] },
	{ row: 4, dir: -1, speed: 3.6, type: "log", widths: [4, 4], gaps: [3, 3] },
	{
		row: 3,
		dir: 1,
		speed: 2,
		type: "turtle",
		widths: [2, 2, 3],
		gaps: [2, 3, 2],
	},
	{
		row: 2,
		dir: -1,
		speed: 3,
		type: "log",
		widths: [2, 3, 2],
		gaps: [3, 2, 3],
	},
	{ row: 1, dir: 1, speed: 2.6, type: "log", widths: [3, 3], gaps: [2, 3] },
];

const MIN_LOOP = COLS + 4; // el bucle debe superar el ancho visible + la entidad más larga

function buildLane(def: LaneDef, level: number, laneIndex: number): Lane {
	const entities: Entity[] = [];
	let pos = 0;
	let i = 0;
	// Repite el patrón completo hasta cubrir MIN_LOOP; así los huecos del empalme son los del patrón.
	do {
		for (let k = 0; k < def.widths.length; k++) {
			const width = def.widths[k];
			entities.push({
				col: pos,
				width,
				type: def.type,
				variant: (laneIndex + i) % 3,
				phaseMs: (i % 3) * 1500,
				submerged: false,
			});
			pos += width + def.gaps[k];
			i++;
		}
	} while (pos < MIN_LOOP);

	return {
		row: def.row,
		speed: def.speed * speedFactor(level),
		dir: def.dir,
		loop: pos,
		entities,
	};
}

export function buildLanes(level: number): Lane[] {
	return [...ROAD_LANES, ...RIVER_LANES].map((def, index) =>
		buildLane(def, level, index),
	);
}

// ── Ciclo de las tortugas ─────────────────────────────────────────────────────
const TURTLE_CYCLE_MS = TURTLE_VISIBLE_MS + TURTLE_SUBMERGED_MS;

export function turtlePhase(
	entity: Entity,
	clockMs: number,
): { submerged: boolean; warning: boolean } {
	if (!TURTLES_DIVE) return { submerged: false, warning: false };
	const t = (clockMs + entity.phaseMs) % TURTLE_CYCLE_MS;
	return {
		submerged: t >= TURTLE_VISIBLE_MS,
		warning:
			t >= TURTLE_VISIBLE_MS - TURTLE_WARNING_MS && t < TURTLE_VISIBLE_MS,
	};
}

// Avanza las entidades `dt` ms y reintroduce por el lado opuesto las que salen.
export function updateLanes(lanes: Lane[], dt: number, clockMs: number): void {
	const seconds = dt / 1000;
	for (const lane of lanes) {
		const delta = lane.speed * lane.dir * seconds;
		for (const entity of lane.entities) {
			entity.col += delta;
			if (lane.dir === 1 && entity.col >= COLS) entity.col -= lane.loop;
			else if (lane.dir === -1 && entity.col + entity.width <= 0)
				entity.col += lane.loop;
			if (entity.type === "turtle")
				entity.submerged = turtlePhase(entity, clockMs).submerged;
		}
	}
}

// ── Rana ──────────────────────────────────────────────────────────────────────
export function createFrog(): Frog {
	return {
		col: START_COL,
		row: ROW_START,
		animating: false,
		animT: 0,
		fromCol: START_COL,
		fromRow: ROW_START,
		targetCol: START_COL,
		targetRow: ROW_START,
		facing: "up",
	};
}

export function resetFrog(frog: Frog): void {
	Object.assign(frog, createFrog());
}

export const DIRECTION_VECTORS: Record<Direction, { dc: number; dr: number }> =
	{
		up: { dc: 0, dr: -1 },
		down: { dc: 0, dr: 1 },
		left: { dc: -1, dr: 0 },
		right: { dc: 1, dr: 0 },
	};

// Inicia un salto de 1 celda. Devuelve false si el destino queda fuera del tablero
// (bordes laterales, por encima de las bocas o por debajo del inicio).
export function startJump(frog: Frog, direction: Direction): boolean {
	const { dc, dr } = DIRECTION_VECTORS[direction];
	const targetCol = frog.col + dc;
	const targetRow = frog.row + dr;
	if (targetRow < ROW_GOALS || targetRow > ROW_START) return false;
	if (targetCol < 0 || targetCol + 1 > COLS) return false;
	frog.animating = true;
	frog.animT = 0;
	frog.fromCol = frog.col;
	frog.fromRow = frog.row;
	frog.targetCol = targetCol;
	frog.targetRow = targetRow;
	frog.facing = direction;
	return true;
}

// Posición visual (en celdas) durante el salto, con arco hacia arriba.
export type FrogRenderPosition = { col: number; row: number; lift: number };

// `out` permite reutilizar el objeto en el bucle de dibujo (sin asignar por frame).
export function frogRenderPosition(
	frog: Frog,
	out: FrogRenderPosition = { col: 0, row: 0, lift: 0 },
): FrogRenderPosition {
	if (!frog.animating) {
		out.col = frog.col;
		out.row = frog.row;
		out.lift = 0;
		return out;
	}
	const t = Math.min(1, frog.animT / JUMP_MS);
	out.col = frog.fromCol + (frog.targetCol - frog.fromCol) * t;
	out.row = frog.fromRow + (frog.targetRow - frog.fromRow) * t;
	out.lift = Math.sin(t * Math.PI);
	return out;
}

// ── Colisiones y soporte ──────────────────────────────────────────────────────
function overlaps(a0: number, a1: number, b0: number, b1: number): boolean {
	return a0 < b1 && a1 > b0;
}

export function laneAt(lanes: Lane[], row: number): Lane | undefined {
	return lanes.find((lane) => lane.row === row);
}

// ¿Un vehículo ocupa la celda de la rana? Solo cuenta en filas de carretera.
export function checkRoadCollision(frog: Frog, lanes: Lane[]): boolean {
	if (!isRoadRow(frog.row)) return false;
	const lane = laneAt(lanes, frog.row);
	if (!lane) return false;
	const left = frog.col + HITBOX_INSET;
	const right = frog.col + 1 - HITBOX_INSET;
	return lane.entities.some((e) =>
		overlaps(left, right, e.col, e.col + e.width),
	);
}

// Entidad del río que sostiene a la rana (su centro cae dentro), o null.
// Una tortuga sumergida no sostiene.
export function getSupport(
	frog: Frog,
	lanes: Lane[],
): { lane: Lane; entity: Entity } | null {
	if (!isRiverRow(frog.row)) return null;
	const lane = laneAt(lanes, frog.row);
	if (!lane) return null;
	const center = frog.col + 0.5;
	for (const entity of lane.entities) {
		if (entity.submerged) continue;
		if (center >= entity.col && center < entity.col + entity.width)
			return { lane, entity };
	}
	return null;
}

// ¿La rana se salió del tablero por los lados (arrastrada por un tronco)?
export function isOutOfBounds(frog: Frog): boolean {
	return frog.col < 0 || frog.col + 1 > COLS;
}

// Índice de la boca (0..4) bajo la rana, o -1 si cae en un muro entre bocas.
export function mouthIndexAt(frog: Frog): number {
	const center = frog.col + 0.5;
	for (let i = 0; i < MOUTH_COUNT; i++) {
		const start = MOUTH_STARTS[i];
		if (center >= start && center < start + MOUTH_WIDTH) return i;
	}
	return -1;
}
