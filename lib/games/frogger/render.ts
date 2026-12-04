// Dibujo de Frogger (SPEC 13). Paso 3: solo el fondo; el dibujo completo llega en el paso 4.
import { HEIGHT, WIDTH } from "./entities";
import type { FroggerScene } from "./types";

export function drawScene(
	ctx: CanvasRenderingContext2D,
	_scene: FroggerScene,
): void {
	ctx.fillStyle = "#000";
	ctx.fillRect(0, 0, WIDTH, HEIGHT);
}
