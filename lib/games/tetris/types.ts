import type { SkinId } from "@/lib/games/skins";

export type TetrisSnapshot = {
	score: number;
	lines: number; // 0..n; Tetris no tiene vidas
	level: number; // 1..n, floor(lines / 10) + 1
};

export type TetrisCallbacks = {
	// Solo se llama cuando cambia score, líneas o nivel (no en cada frame).
	onChange: (snapshot: TetrisSnapshot) => void;
	// Una sola vez por partida, cuando la pieza nueva colisiona al aparecer.
	onGameOver: (snapshot: TetrisSnapshot) => void;
};

export type TetrisGame = {
	pause(): void;
	resume(): void;
	restart(): void; // nueva partida: tablero vacío, score 0, líneas 0, nivel 1
	stop(): void; // detiene la simulación y suelta las teclas (FIN, modal abierto)
	setSkin(skin: SkinId): void; // cambia la paleta en caliente (redibuja si está parado)
	destroy(): void; // cancela rAF y quita todos los listeners
};
