import type { SkinId, SkinSwatches } from "@/lib/games/skins";

export type TetrisPalette = {
	canvasBg: string; // fondo alrededor del tablero y del panel (y caja NEXT)
	boardBg: string; // fondo del tablero y del panel
	grid: string;
	border: string;
	label: string; // SCORE, LINES, LEVEL, NEXT
	value: string; // valores y teclas de la lista de controles
	control: string; // acciones de la lista de controles
	// Índice = tipo de pieza (1..8: I, O, T, S, Z, J, L, N). El 0 es celda vacía.
	pieces: readonly [
		null,
		string,
		string,
		string,
		string,
		string,
		string,
		string,
		string,
	];
	highlight: string; // franja superior de cada bloque ("" = sin franja)
	glow: number; // shadowBlur de los bloques sólidos (0 = sin brillo)
};

export const TETRIS_SKINS: Record<SkinId, TetrisPalette> = {
	// Colores originales exactos (tema oscuro de game.js).
	classic: {
		canvasBg: "#0f0f17",
		boardBg: "#1a1a25",
		grid: "#22222e",
		border: "#2a2a3a",
		label: "#555570",
		value: "#7aa2f7",
		control: "#8b8ba8",
		pieces: [
			null,
			"#4dd0e1", // I - cyan
			"#ffd54f", // O - yellow
			"#ba68c8", // T - purple
			"#81c784", // S - green
			"#e57373", // Z - red
			"#90caf9", // J - pale blue
			"#ffb74d", // L - orange
			"#9e9e9e", // N - tuerca (gris metálico)
		],
		highlight: "rgba(255,255,255,0.12)",
		glow: 0,
	},
	// Tokens neón de la plataforma sobre negro, con brillo en los bloques.
	neon: {
		canvasBg: "#000000",
		boardBg: "#05050c",
		grid: "#12122a",
		border: "#ff006e",
		label: "#9a9ac0",
		value: "#00f5ff",
		control: "#e6e9ff",
		pieces: [
			null,
			"#00f5ff", // I
			"#f5ff00", // O
			"#c84bff", // T
			"#00ff88", // S
			"#ff006e", // Z
			"#4d9bff", // J
			"#ff9500", // L
			"#b8b8d0", // N
		],
		highlight: "rgba(255,255,255,0.25)",
		glow: 10,
	},
	// Monitor de fósforo verde (tonos de verde) + ámbar, bloques planos.
	retro: {
		canvasBg: "#021208",
		boardBg: "#031a0c",
		grid: "#0a2a14",
		border: "#1f7a3a",
		label: "#1fae4a",
		value: "#33ff66",
		control: "#b8ffc8",
		pieces: [
			null,
			"#33ff66", // I
			"#b8ffc8", // O
			"#20c050", // T
			"#7dff9e", // S
			"#ffb000", // Z
			"#5ae67e", // J
			"#ffd27a", // L
			"#2ea852", // N
		],
		highlight: "",
		glow: 3,
	},
};

const swatch = (p: TetrisPalette) => ({
	bg: p.boardBg,
	colors: [p.pieces[1], p.pieces[3], p.pieces[5]] as [string, string, string],
});

// Muestras del selector: piezas I, T y Z sobre el fondo del tablero del skin.
export const TETRIS_SWATCHES: SkinSwatches = {
	classic: swatch(TETRIS_SKINS.classic),
	neon: swatch(TETRIS_SKINS.neon),
	retro: swatch(TETRIS_SKINS.retro),
};
