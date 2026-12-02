import {
	BALL_SIZE,
	BASE_BALL_VX,
	BASE_BALL_VY,
	BOUNCE_SOUND_URL,
	BREAK_SOUND_URL,
	EXPLOSION_DURATION,
	HEIGHT,
	INITIAL_LIVES,
	LAST_LEVEL,
	LEVELS,
	PADDLE_H,
	PADDLE_SPEED,
	PADDLE_W,
	PADDLE_Y,
	POINTS_PER_BLOCK,
	SPRITESHEET_URL,
	WIDTH,
	collideAABB,
	createLevelBlocks,
	drawBall,
	drawBallFlat,
	drawBlock,
	drawBlockFlat,
	drawExplosion,
	drawExplosionFlat,
	drawPaddle,
	drawPaddleFlat,
	type Ball,
	type Block,
	type Explosion,
	type Paddle,
} from "./entities";
import { ARKANOID_SKINS } from "./skins";
import { DEFAULT_SKIN, type SkinId } from "@/lib/games/skins";
import type {
	ArkanoidCallbacks,
	ArkanoidGame,
	ArkanoidSnapshot,
} from "./types";

type Status = "running" | "paused" | "stopped";

// Teclas del juego: se bloquea su comportamiento por defecto.
const GAME_KEYS = new Set(["ArrowLeft", "ArrowRight"]);

function isTextField(target: EventTarget | null) {
	if (!(target instanceof HTMLElement)) return false;
	return (
		target.tagName === "INPUT" ||
		target.tagName === "TEXTAREA" ||
		target.isContentEditable
	);
}

export function createArkanoidGame(
	canvas: HTMLCanvasElement,
	callbacks: ArkanoidCallbacks,
	initialSkin: SkinId = DEFAULT_SKIN,
): ArkanoidGame {
	canvas.width = WIDTH;
	canvas.height = HEIGHT;

	const context = canvas.getContext("2d");
	if (!context) {
		// Sin contexto 2D no hay juego; devolvemos una instancia inerte.
		const noop = () => {};
		return {
			pause: noop,
			resume: noop,
			restart: noop,
			stop: noop,
			setSkin: noop,
			destroy: noop,
		};
	}
	const ctx: CanvasRenderingContext2D = context;

	// ── Estado (todo dentro de la instancia) ────────────────────────────────────
	const paddle: Paddle = { x: 0, y: PADDLE_Y, w: PADDLE_W, h: PADDLE_H };
	const ball: Ball = {
		x: 0,
		y: 0,
		w: BALL_SIZE,
		h: BALL_SIZE,
		vx: BASE_BALL_VX,
		vy: BASE_BALL_VY,
	};
	let blocks: Block[] = [];
	let explosions: Explosion[] = [];
	let lives = INITIAL_LIVES;
	let score = 0;
	let level = 1;
	const keys = { left: false, right: false };
	let gameOverSent = false;
	let palette = ARKANOID_SKINS[initialSkin];

	let status: Status = "running";
	let rafId: number | null = null;
	let lastTime: number | null = null;
	let destroyed = false;
	let loaded = false; // el spritesheet está listo

	let lastEmitted: ArkanoidSnapshot | null = null;

	// ── Assets ──────────────────────────────────────────────────────────────────
	const sprites = new Image();
	const bounceSound = new Audio(BOUNCE_SOUND_URL);
	const breakSound = new Audio(BREAK_SOUND_URL);
	// Copias de sonido en curso: se pausan con el juego y se descartan al terminar.
	const playing = new Set<HTMLAudioElement>();

	function playSound(base: HTMLAudioElement) {
		if (status !== "running" || destroyed) return;
		const sound = base.cloneNode() as HTMLAudioElement;
		playing.add(sound);
		sound.addEventListener("ended", () => playing.delete(sound));
		// El navegador puede rechazar play() (política de autoplay): no es un error del juego.
		sound.play().catch(() => playing.delete(sound));
	}

	function pauseSounds() {
		for (const sound of playing) sound.pause();
	}

	function resumeSounds() {
		for (const sound of playing)
			sound.play().catch(() => playing.delete(sound));
	}

	function silence() {
		for (const sound of playing) sound.pause();
		playing.clear();
	}

	// ── Notificación a React ────────────────────────────────────────────────────
	const snapshot = (): ArkanoidSnapshot => ({ score, lives, level });

	const notify = () => {
		if (
			!lastEmitted ||
			lastEmitted.score !== score ||
			lastEmitted.lives !== lives ||
			lastEmitted.level !== level
		) {
			lastEmitted = snapshot();
			callbacks.onChange(lastEmitted);
		}
	};

	// ── Lógica (fiel a game.js) ─────────────────────────────────────────────────
	function initPaddle() {
		paddle.x = (WIDTH - paddle.w) / 2;
	}

	// La bola vuelve a la paleta con la velocidad del nivel actual.
	function initBall() {
		const speed = LEVELS[level - 1].speed;
		ball.x = paddle.x + (paddle.w - ball.w) / 2;
		ball.y = paddle.y - ball.h;
		ball.vx = BASE_BALL_VX * speed;
		ball.vy = BASE_BALL_VY * speed;
	}

	function loadLevel(n: number) {
		level = n;
		blocks = createLevelBlocks(n);
		explosions = [];
		initBall();
	}

	function initGame() {
		lives = INITIAL_LIVES;
		score = 0;
		gameOverSent = false;
		keys.left = false;
		keys.right = false;
		initPaddle();
		loadLevel(1);
	}

	// Única vía de salida (derrota o victoria): solo emite una vez y deja de simular.
	function finish() {
		if (gameOverSent) return;
		gameOverSent = true;
		status = "stopped";
		keys.left = false;
		keys.right = false;
		cancelLoop();
		notify(); // HUD y modal ven la puntuación final correcta
		draw();
		callbacks.onGameOver(snapshot());
	}

	function update(dt: number) {
		// Paleta
		if (keys.left) paddle.x = Math.max(0, paddle.x - PADDLE_SPEED * dt);
		if (keys.right)
			paddle.x = Math.min(WIDTH - paddle.w, paddle.x + PADDLE_SPEED * dt);

		// Bola
		ball.x += ball.vx * dt;
		ball.y += ball.vy * dt;

		// Rebotes en paredes (izquierda, derecha y arriba)
		if (ball.x <= 0) {
			ball.x = 0;
			ball.vx = Math.abs(ball.vx);
			playSound(bounceSound);
		}
		if (ball.x + ball.w >= WIDTH) {
			ball.x = WIDTH - ball.w;
			ball.vx = -Math.abs(ball.vx);
			playSound(bounceSound);
		}
		if (ball.y <= 0) {
			ball.y = 0;
			ball.vy = Math.abs(ball.vy);
			playSound(bounceSound);
		}

		// Rebote en la paleta
		if (
			ball.vy > 0 &&
			ball.x + ball.w > paddle.x &&
			ball.x < paddle.x + paddle.w &&
			ball.y + ball.h >= paddle.y &&
			ball.y + ball.h <= paddle.y + paddle.h + 8
		) {
			ball.y = paddle.y - ball.h;
			ball.vy = -Math.abs(ball.vy);
			playSound(bounceSound);
		}

		// Colisión con bloques: como máximo uno por frame
		for (const block of blocks) {
			if (!block.alive) continue;
			if (collideAABB(ball, block)) {
				block.alive = false;
				explosions.push({
					x: block.x,
					y: block.y,
					w: block.w,
					h: block.h,
					color: block.color,
					elapsed: 0,
				});
				score += POINTS_PER_BLOCK;
				ball.vy = -ball.vy;
				playSound(breakSound);
				if (blocks.every((b) => !b.alive)) {
					if (level < LAST_LEVEL) {
						loadLevel(level + 1);
					} else {
						// Victoria: sin comprobar la pérdida de bola de este mismo frame.
						finish();
						return;
					}
				}
				break;
			}
		}

		// Explosiones
		for (const exp of explosions) exp.elapsed += dt * 1000;
		explosions = explosions.filter((exp) => exp.elapsed < EXPLOSION_DURATION);

		// Bola perdida
		if (ball.y > HEIGHT) {
			lives--;
			if (lives <= 0) {
				lives = 0;
				finish();
				return;
			}
			initBall();
		}
	}

	// ── Dibujo ──────────────────────────────────────────────────────────────────
	// Bola en el skin activo: sprite original o vectorial.
	function paintBall(x: number, y: number, w: number, h: number) {
		if (palette.render === "sprites") drawBall(ctx, sprites, x, y, w, h);
		else drawBallFlat(ctx, palette, x, y, w, h);
	}

	function draw() {
		ctx.shadowBlur = 0;
		ctx.fillStyle = palette.bg;
		ctx.fillRect(0, 0, WIDTH, HEIGHT);
		if (!loaded) return;

		if (palette.render === "sprites") {
			for (const block of blocks)
				if (block.alive) drawBlock(ctx, sprites, block);
			for (const exp of explosions) drawExplosion(ctx, sprites, exp);
			drawPaddle(ctx, sprites, paddle);
		} else {
			for (const block of blocks)
				if (block.alive) drawBlockFlat(ctx, palette, block);
			for (const exp of explosions) drawExplosionFlat(ctx, palette, exp);
			drawPaddleFlat(ctx, palette, paddle);
		}
		paintBall(ball.x, ball.y, ball.w, ball.h);

		// HUD interno (sin brillo para que el texto quede nítido)
		ctx.shadowBlur = 0;
		ctx.fillStyle = palette.hudText;
		ctx.font = "bold 18px monospace";
		ctx.textAlign = "left";
		ctx.textBaseline = "top";
		ctx.fillText(`Score: ${score}`, 10, 10);
		ctx.textAlign = "center";
		ctx.fillText(`Nivel: ${level}`, WIDTH / 2, 10);
		const ballSize = 16;
		const ballSpacing = 4;
		for (let i = 0; i < lives; i++) {
			const bx = WIDTH - 10 - (lives - i) * (ballSize + ballSpacing);
			paintBall(bx, 10, ballSize, ballSize);
		}
		ctx.shadowBlur = 0;
	}

	// ── Input ───────────────────────────────────────────────────────────────────
	const onKeyDown = (e: KeyboardEvent) => {
		if (status === "stopped" || isTextField(e.target)) return;
		if (!GAME_KEYS.has(e.key)) return;
		e.preventDefault();
		if (status !== "running") return;
		if (e.key === "ArrowLeft") keys.left = true;
		else keys.right = true;
	};

	const onKeyUp = (e: KeyboardEvent) => {
		if (e.key === "ArrowLeft") keys.left = false;
		else if (e.key === "ArrowRight") keys.right = false;
	};

	// El ratón mueve la paleta solo con el motor en marcha (el original también en pausa).
	const onMouseMove = (e: MouseEvent) => {
		if (status !== "running" || !loaded) return;
		const rect = canvas.getBoundingClientRect();
		if (rect.width === 0) return;
		const scaleX = canvas.width / rect.width;
		const mouseX = (e.clientX - rect.left) * scaleX;
		paddle.x = Math.max(
			0,
			Math.min(WIDTH - paddle.w, mouseX - paddle.w / 2),
		);
	};

	window.addEventListener("keydown", onKeyDown);
	window.addEventListener("keyup", onKeyUp);
	canvas.addEventListener("mousemove", onMouseMove);

	// ── Bucle principal ─────────────────────────────────────────────────────────
	function cancelLoop() {
		if (rafId !== null) {
			cancelAnimationFrame(rafId);
			rafId = null;
		}
	}

	function startLoop() {
		cancelLoop();
		lastTime = null; // el primer frame tras pausa/arranque tiene dt = 0
		rafId = requestAnimationFrame(loop);
	}

	function loop(ts: number) {
		rafId = null;
		if (status !== "running" || !loaded) return;

		// dt limitado a 50 ms: una pestaña en segundo plano no lanza la bola a través de los bloques.
		const dt = lastTime === null ? 0 : Math.min(ts - lastTime, 50);
		lastTime = ts;
		update(dt / 1000);

		if (gameOverSent) return; // finish() ya notificó, dibujó y emitió onGameOver
		notify();
		draw();
		rafId = requestAnimationFrame(loop);
	}

	// ── API pública ─────────────────────────────────────────────────────────────
	function pause() {
		if (status !== "running") return;
		status = "paused";
		cancelLoop();
		keys.left = false;
		keys.right = false;
		pauseSounds();
	}

	function resume() {
		if (status !== "paused") return;
		status = "running";
		resumeSounds();
		if (loaded) startLoop();
	}

	function stop() {
		if (status === "stopped") return;
		status = "stopped";
		cancelLoop();
		keys.left = false;
		keys.right = false;
		silence();
	}

	function restart() {
		if (destroyed) return;
		cancelLoop();
		silence();
		initGame();
		status = "running";
		notify();
		draw();
		if (loaded) startLoop();
	}

	// Cambia la paleta sin tocar la partida. Si el bucle no corre (pausa o fin),
	// redibuja un frame con el estado congelado para que se vea el cambio.
	function setSkin(skin: SkinId) {
		if (destroyed) return;
		palette = ARKANOID_SKINS[skin];
		if (status !== "running" || !loaded) draw();
	}

	function destroy() {
		destroyed = true;
		status = "stopped";
		cancelLoop();
		silence();
		window.removeEventListener("keydown", onKeyDown);
		window.removeEventListener("keyup", onKeyUp);
		canvas.removeEventListener("mousemove", onMouseMove);
		sprites.onload = null;
		sprites.onerror = null;
	}

	// ── Arranque ────────────────────────────────────────────────────────────────
	// No se simula ni se dibuja ningún sprite hasta que el spritesheet carga.
	sprites.onload = () => {
		if (destroyed) return;
		loaded = true;
		draw();
		if (status === "running") startLoop();
	};
	sprites.onerror = () => {
		console.error(
			"[arkanoid] No se pudo cargar el spritesheet:",
			SPRITESHEET_URL,
		);
	};
	initGame();
	notify();
	draw(); // fondo negro hasta que el spritesheet cargue
	sprites.src = SPRITESHEET_URL;

	return { pause, resume, restart, stop, setSkin, destroy };
}
