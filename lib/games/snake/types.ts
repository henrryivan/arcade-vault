import type { SkinId } from "@/lib/games/skins";

// Contrato público del motor de Snake (SPEC 09).

export type SnakeSnapshot = {
	score: number;
	fruits: number; // 0..297; Snake no tiene vidas
	level: number; // 1..60, floor(fruits / 5) + 1
};

export type SnakeCallbacks = {
	// Solo se llama cuando cambia score, frutas o nivel (no en cada paso).
	onChange: (snapshot: SnakeSnapshot) => void;
	// Una sola vez por partida: al chocar o al llenar el tablero.
	onGameOver: (snapshot: SnakeSnapshot) => void;
};

export type SnakeGame = {
	pause(): void;
	resume(): void;
	restart(): void; // nueva partida: largo 3, score 0, frutas 0, nivel 1
	stop(): void; // detiene la simulación y suelta las teclas (FIN, modal abierto)
	setSkin(skin: SkinId): void; // cambia la paleta en caliente (redibuja si está parado)
	destroy(): void; // cancela rAF y quita todos los listeners
};
