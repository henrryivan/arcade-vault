// Textos estáticos del Inicio.
import type { AccentColor } from "@/lib/types";

export type HomeFeature = {
	icon: "GAMEPAD" | "FREE" | "TROPHY" | "ROCKET";
	title: string;
	desc: string;
	color: AccentColor;
};

export type HomeStat = { n: string; u: string; s: string };

export type FaqItem = { q: string; a: string };

export const HOME_FEATURES: HomeFeature[] = [
	{
		icon: "GAMEPAD",
		title: "JUEGOS CLÁSICOS",
		desc: "Arkanoid, Tetris, Snake y muchos más. Los mejores arcades de todos los tiempos en un solo lugar.",
		color: "cyan",
	},
	{
		icon: "FREE",
		title: "100% GRATIS",
		desc: "Sin suscripciones, sin pagos ocultos. Todos los juegos disponibles de forma gratuita.",
		color: "yellow",
	},
	{
		icon: "TROPHY",
		title: "LADDER BOARDS",
		desc: "Compite con jugadores de todo el mundo. Escala el ranking y demuestra quién es el mejor.",
		color: "magenta",
	},
	{
		icon: "ROCKET",
		title: "SIEMPRE CRECIENDO",
		desc: "Agregamos nuevos juegos constantemente. Vuelve seguido, siempre habrá algo nuevo que jugar.",
		color: "green",
	},
];

/** La primera cifra es el número real de juegos del catálogo. */
export function getHomeStats(gameCount: number): HomeStat[] {
	return [
		{ n: String(gameCount), u: "JUEGOS", s: "Y CONTANDO" },
		{ n: "MILES", u: "DE PARTIDAS", s: "JUGADAS CADA DÍA" },
		{ n: "GLOBAL", u: "RANKING", s: "COMPITE CON EL MUNDO" },
	];
}

export const PRICING_PERKS: string[] = [
	"Acceso a todos los juegos",
	"Ranking global y salón de la fama",
	"Sin anuncios entre partidas",
	"Guarda tus puntuaciones",
	"Nuevos juegos cada mes",
	"Funciona en cualquier navegador",
];

export const PRICING_FAQ: FaqItem[] = [
	{
		q: "¿REALMENTE ES GRATIS?",
		a: 'Sí. Arcade Vault es un proyecto sin fines de lucro hecho por amor a los clásicos. No hay versión "premium" escondida.',
	},
	{
		q: "¿NECESITO CREAR CUENTA?",
		a: "No. Puedes jugar como invitado. Si quieres guardar tu puntuación y aparecer en el ranking, regístrate en 10 segundos.",
	},
	{
		q: "¿CÓMO SOBREVIVEN SIN COBRAR?",
		a: "Es un proyecto comunitario. Si te gusta, compártelo. Esa es toda la moneda que aceptamos.",
	},
];
