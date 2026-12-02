import type { SkinId, SkinSwatches } from "@/lib/games/skins";
import type { BlockColor } from "./entities";

export type ArkanoidPalette = {
	render: "sprites" | "tube" | "pixel"; // spritesheet original | tubos neón | ladrillos 8 bits (sin assets)
	bg: string;
	blocks: Record<BlockColor, string>; // en "classic" solo sirven para la muestra del selector
	paddle: string;
	ball: string;
	hudText: string;
	glow: number; // shadowBlur de las entidades (0 = sin brillo)
};

export const ARKANOID_SKINS: Record<SkinId, ArkanoidPalette> = {
	// Spritesheet original sin cambios (colores muestreados del PNG para la muestra).
	classic: {
		render: "sprites",
		bg: "#000",
		blocks: {
			red: "#c02a3e",
			yellow: "#d9bd4c",
			cyan: "#4fc99c",
			magenta: "#632ff4",
			hotpink: "#fc7d1c",
			green: "#44aaf3",
			gray: "#9998ab",
		},
		paddle: "#af2a44",
		ball: "#babac5",
		hudText: "#fff",
		glow: 0,
	},
	// Tokens neón de la plataforma sobre negro, con brillo. Conserva el tono de
	// cada fila del sprite original (el sprite "green" es azul, "hotpink" naranja...).
	neon: {
		render: "tube",
		bg: "#000",
		blocks: {
			red: "#ff006e",
			yellow: "#f5ff00",
			cyan: "#00ff88",
			magenta: "#b45cff",
			hotpink: "#ff8a1f",
			green: "#00f5ff",
			gray: "#c7d0e0",
		},
		paddle: "#00f5ff",
		ball: "#ffffff",
		hudText: "#e6e9ff",
		glow: 10,
	},
	// Monitor de fósforo: verdes + ámbar, bloques y bola cuadrados tipo 8 bits.
	retro: {
		render: "pixel",
		bg: "#021208",
		blocks: {
			red: "#ffb000",
			yellow: "#ffe08a",
			cyan: "#b8ffc8",
			magenta: "#33ff66",
			hotpink: "#ff8c1a",
			green: "#7dff9a",
			gray: "#5fbf78",
		},
		paddle: "#b8ffc8",
		ball: "#ffb000",
		hudText: "#33ff66",
		glow: 4,
	},
};

const swatch = (p: ArkanoidPalette) => ({
	bg: p.bg,
	colors: [p.paddle, p.blocks.red, p.blocks.yellow] as [
		string,
		string,
		string,
	],
});

// Muestras del selector: paleta y dos filas de bloques sobre el fondo del skin.
export const ARKANOID_SWATCHES: SkinSwatches = {
	classic: swatch(ARKANOID_SKINS.classic),
	neon: swatch(ARKANOID_SKINS.neon),
	retro: swatch(ARKANOID_SKINS.retro),
};
