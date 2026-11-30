// Tipos compartidos del catálogo y de los rankings.

export type Category = "ARCADE" | "PUZZLE" | "SHOOTER" | "VERSUS";
export type AccentColor = "cyan" | "magenta" | "yellow" | "green";

export type Game = {
	id: string; // slug, p. ej. "snake"
	title: string; // "SNAKE"
	short: string; // descripción corta para la tarjeta
	long: string; // descripción larga para el detalle
	cat: Category;
	cover: string; // clase CSS, p. ej. "cover-snake-real"
	color: AccentColor; // color del botón JUGAR
	best: number; // mejor puntuación global
	plays: string; // "12.4K"
};

export type ScoreRow = {
	rank: number;
	name: string;
	score: number;
	date: string; // "DD/MM/2026"
};

export const CATS: ("TODOS" | Category)[] = [
	"TODOS",
	"ARCADE",
	"PUZZLE",
	"SHOOTER",
	"VERSUS",
];
