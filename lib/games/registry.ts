import type { ComponentType, Ref } from "react";
import { AsteroidsCanvas } from "@/components/games/asteroids-canvas";
import { TetrisCanvas } from "@/components/games/tetris-canvas";
import { ArkanoidCanvas } from "@/components/games/arkanoid-canvas";

export type GameStats = {
	score: number;
	level: number;
	lives?: number; // Asteroides, Arkanoid
	lines?: number; // Tetris
};

export type GameHandle = {
	pause(): void;
	resume(): void;
	restart(): void;
	stop(): void;
};

export type GameCanvasProps = {
	ref?: Ref<GameHandle>;
	onChange: (stats: GameStats) => void;
	onGameOver: (stats: GameStats) => void;
};

export type RegisteredGame = {
	Canvas: ComponentType<GameCanvasProps>;
	stat: "lives" | "lines"; // tercera estadística del HUD de plataforma
};

export const GAME_REGISTRY: Record<string, RegisteredGame> = {
	asteroids: { Canvas: AsteroidsCanvas, stat: "lives" },
	tetris: { Canvas: TetrisCanvas, stat: "lines" },
	arkanoid: { Canvas: ArkanoidCanvas, stat: "lives" },
};
