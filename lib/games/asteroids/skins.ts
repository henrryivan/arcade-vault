import type { SkinId, SkinSwatches } from "@/lib/games/skins";

export type AsteroidsPalette = {
	bg: string;
	ship: string;
	flame: string;
	asteroid: string;
	bullet: string;
	particleRgb: string; // "r,g,b" (el alfa lo pone la partícula al desvanecerse)
	powerUp: string;
	hudText: string;
	hudAccent: string; // contador del triple disparo
	glow: number; // shadowBlur de las entidades (0 = sin brillo)
};

export const ASTEROIDS_SKINS: Record<SkinId, AsteroidsPalette> = {
	// Colores originales exactos.
	classic: {
		bg: "#000",
		ship: "#fff",
		flame: "rgba(255, 130, 0, 0.85)",
		asteroid: "#fff",
		bullet: "#fff",
		particleRgb: "255,255,255",
		powerUp: "#0ff",
		hudText: "#fff",
		hudAccent: "#0ff",
		glow: 0,
	},
	// Tokens neón de la plataforma sobre negro, con brillo.
	neon: {
		bg: "#000",
		ship: "#00f5ff",
		flame: "#ffcf3a",
		asteroid: "#ff006e",
		bullet: "#f5ff00",
		particleRgb: "255,0,110",
		powerUp: "#00ff88",
		hudText: "#e6e9ff",
		hudAccent: "#00ff88",
		glow: 12,
	},
	// Fósforo verde de monitor monocromo + ámbar para lo especial.
	retro: {
		bg: "#021208",
		ship: "#b8ffc8",
		flame: "#ffb000",
		asteroid: "#33ff66",
		bullet: "#b8ffc8",
		particleRgb: "51,255,102",
		powerUp: "#ffb000",
		hudText: "#33ff66",
		hudAccent: "#ffb000",
		glow: 4,
	},
};

const swatch = (p: AsteroidsPalette) => ({
	bg: p.bg,
	colors: [p.ship, p.asteroid, p.powerUp] as [string, string, string],
});

// Muestras del selector: nave, asteroide y power-up sobre el fondo del skin.
export const ASTEROIDS_SWATCHES: SkinSwatches = {
	classic: swatch(ASTEROIDS_SKINS.classic),
	neon: swatch(ASTEROIDS_SKINS.neon),
	retro: swatch(ASTEROIDS_SKINS.retro),
};
