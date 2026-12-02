import type { SkinId, SkinSwatches } from "@/lib/games/skins";

export type SnakePalette = {
	bg: string;
	grid: string; // rejilla tenue entre celdas
	border: string; // borde del tablero (paredes mortales)
	head: string;
	body: string;
	bodyInner: string; // escama interior de los segmentos del cuerpo
	eyes: string;
	fruitHalo: string; // halo de las frutas (sprites pixel-art)
	fruitHaloBlur: number;
	radius: number; // esquinas de los segmentos (px)
	glow: number; // shadowBlur de la serpiente (0 = sin brillo)
};

export const SNAKE_SKINS: Record<SkinId, SnakePalette> = {
	// Colores originales exactos.
	classic: {
		bg: "#070600",
		grid: "rgba(245, 255, 0, 0.07)",
		border: "rgba(245, 255, 0, 0.4)",
		head: "#f5ff00",
		body: "#f5ff00",
		bodyInner: "rgba(58, 48, 0, 0.35)",
		eyes: "#0a0800",
		fruitHalo: "rgba(245, 255, 0, 0.55)",
		fruitHaloBlur: 12,
		radius: 6,
		glow: 0,
	},
	// Tokens neón de la plataforma sobre negro, con brillo.
	neon: {
		bg: "#000000",
		grid: "rgba(0, 245, 255, 0.08)",
		border: "rgba(0, 245, 255, 0.5)",
		head: "#00f5ff",
		body: "#00ff88",
		bodyInner: "rgba(0, 40, 24, 0.4)",
		eyes: "#000000",
		fruitHalo: "rgba(255, 0, 110, 0.8)",
		fruitHaloBlur: 14,
		radius: 6,
		glow: 10,
	},
	// Fósforo verde de monitor monocromo + ámbar para la fruta; esquinas casi rectas.
	retro: {
		bg: "#021208",
		grid: "rgba(51, 255, 102, 0.08)",
		border: "rgba(51, 255, 102, 0.45)",
		head: "#b8ffc8",
		body: "#33ff66",
		bodyInner: "rgba(2, 18, 8, 0.4)",
		eyes: "#021208",
		fruitHalo: "rgba(255, 176, 0, 0.7)",
		fruitHaloBlur: 8,
		radius: 1,
		glow: 4,
	},
};

const swatch = (p: SnakePalette, fruit: string) => ({
	bg: p.bg,
	colors: [p.head, p.body, fruit] as [string, string, string],
});

// Muestras del selector: cabeza, cuerpo y halo de fruta sobre el fondo del skin.
export const SNAKE_SWATCHES: SkinSwatches = {
	classic: swatch(SNAKE_SKINS.classic, "#ff3b3b"),
	neon: swatch(SNAKE_SKINS.neon, "#ff006e"),
	retro: swatch(SNAKE_SKINS.retro, "#ffb000"),
};
