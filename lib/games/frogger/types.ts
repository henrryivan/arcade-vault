import type { SkinId } from "@/lib/games/skins";
import type { Frog, Lane } from "./entities";

// Contrato público del motor de Frogger (SPEC 13).

export type FroggerSnapshot = {
	score: number;
	lives: number; // 3..0
	level: number; // 1.. (sube al llenar las 5 bocas)
};

export type FroggerCallbacks = {
	// Solo se llama cuando cambia score, vidas o nivel (no en cada frame).
	onChange: (snapshot: FroggerSnapshot) => void;
	// Una sola vez por partida: al perder la última vida (lives = 0).
	onGameOver: (snapshot: FroggerSnapshot) => void;
};

export type FroggerGame = {
	pause(): void;
	resume(): void;
	restart(): void; // nueva partida: 3 vidas, score 0, nivel 1
	stop(): void; // detiene la simulación y suelta las teclas (FIN, modal abierto)
	setSkin(skin: SkinId): void; // cambia la paleta en caliente (redibuja si no hay bucle)
	destroy(): void; // cancela rAF y quita todos los listeners
};

// Foto del estado que consume el dibujo (render.ts); el motor la rellena cada frame.
export type FroggerScene = {
	lanes: Lane[];
	frog: Frog;
	mouths: boolean[]; // 5 bocas; true = ocupada por una rana
	score: number;
	lives: number;
	level: number;
	remainingMs: number;
	roundMs: number;
	clockMs: number;
};
