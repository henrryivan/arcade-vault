import type { ComponentType, Ref } from "react";
import { AsteroidsCanvas } from "@/components/games/asteroids-canvas";
import { TetrisCanvas } from "@/components/games/tetris-canvas";
import { ArkanoidCanvas } from "@/components/games/arkanoid-canvas";
import { SnakeCanvas } from "@/components/games/snake-canvas";
import { FroggerCanvas } from "@/components/games/frogger-canvas";
import { ASTEROIDS_SWATCHES } from "@/lib/games/asteroids/skins";
import { TETRIS_SWATCHES } from "@/lib/games/tetris/skins";
import { ARKANOID_SWATCHES } from "@/lib/games/arkanoid/skins";
import { SNAKE_SWATCHES } from "@/lib/games/snake/skins";
import { FROGGER_SWATCHES } from "@/lib/games/frogger/skins";
import type { SkinId, SkinSwatches } from "@/lib/games/skins";
import type { TouchBinding, TouchLayout } from "@/lib/games/touch";

export type GameStats = {
	score: number;
	level: number;
	lives?: number; // Asteroides, Arkanoid
	lines?: number; // Tetris
	fruits?: number; // Snake
};

export type GameHandle = {
	pause(): void;
	resume(): void;
	restart(): void;
	stop(): void;
	setSkin?(skin: SkinId): void; // solo juegos con skins
};

export type GameCanvasProps = {
	ref?: Ref<GameHandle>;
	onChange: (stats: GameStats) => void;
	onGameOver: (stats: GameStats) => void;
	skin?: SkinId; // solo juegos con skins (default "classic")
};

export type RegisteredGame = {
	Canvas: ComponentType<GameCanvasProps>;
	stat: "lives" | "lines" | "fruits"; // tercera estadística del HUD de plataforma
	skins?: boolean; // ofrece CLÁSICO / NEÓN / RETRO con selector en el reproductor
	swatches?: SkinSwatches; // muestras de color del selector (obligatorio si skins)
	touch: TouchLayout; // mando virtual: botones que usa el juego y tecla que dispara cada uno
};

const arrow = (name: string, repeatMs?: number): TouchBinding => ({
	key: name,
	code: name,
	repeatMs,
});

export const GAME_REGISTRY: Record<string, RegisteredGame> = {
	asteroids: {
		Canvas: AsteroidsCanvas,
		stat: "lives",
		skins: true,
		swatches: ASTEROIDS_SWATCHES,
		touch: {
			up: arrow("ArrowUp"),
			left: arrow("ArrowLeft"),
			right: arrow("ArrowRight"),
			a: { key: " ", code: "Space" },
		},
	},
	tetris: {
		Canvas: TetrisCanvas,
		stat: "lines",
		skins: true,
		swatches: TETRIS_SWATCHES,
		touch: {
			down: arrow("ArrowDown", 60),
			left: arrow("ArrowLeft", 110),
			right: arrow("ArrowRight", 110),
			a: { key: "x", code: "KeyX" },
			b: { key: " ", code: "Space" },
		},
	},
	arkanoid: {
		Canvas: ArkanoidCanvas,
		stat: "lives",
		skins: true,
		swatches: ARKANOID_SWATCHES,
		touch: {
			left: arrow("ArrowLeft"),
			right: arrow("ArrowRight"),
		},
	},
	frogger: {
		Canvas: FroggerCanvas,
		stat: "lives",
		skins: true,
		swatches: FROGGER_SWATCHES,
		touch: {
			up: arrow("ArrowUp"),
			down: arrow("ArrowDown"),
			left: arrow("ArrowLeft"),
			right: arrow("ArrowRight"),
		},
	},
	snake: {
		Canvas: SnakeCanvas,
		stat: "fruits",
		skins: true,
		swatches: SNAKE_SWATCHES,
		touch: {
			up: arrow("ArrowUp"),
			down: arrow("ArrowDown"),
			left: arrow("ArrowLeft"),
			right: arrow("ArrowRight"),
		},
	},
};
