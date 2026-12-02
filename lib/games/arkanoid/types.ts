import type { SkinId } from "@/lib/games/skins";

export type ArkanoidSnapshot = {
	score: number;
	lives: number; // 0..3
	level: number; // 1..5
};

export type ArkanoidCallbacks = {
	// Solo se llama cuando cambia score, vidas o nivel (no en cada frame).
	onChange: (snapshot: ArkanoidSnapshot) => void;
	// Una sola vez por partida: al perder la última vida o al limpiar el nivel 5.
	onGameOver: (snapshot: ArkanoidSnapshot) => void;
};

export type ArkanoidGame = {
	pause(): void;
	resume(): void;
	restart(): void; // nueva partida: 3 vidas, nivel 1, score 0
	setSkin(skin: SkinId): void; // cambia la paleta en caliente (redibuja si está en pausa o fin)
	stop(): void; // detiene la simulación, suelta las teclas y silencia (FIN, modal abierto)
	destroy(): void; // cancela rAF y quita todos los listeners
};
