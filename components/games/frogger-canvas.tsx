"use client";

import { useEffect, useImperativeHandle, useRef } from "react";
import { createFroggerGame } from "@/lib/games/frogger/engine";
import { HEIGHT, WIDTH } from "@/lib/games/frogger/entities";
import type { FroggerGame } from "@/lib/games/frogger/types";
import type { GameCanvasProps } from "@/lib/games/registry";

export function FroggerCanvas({ onChange, onGameOver, ref }: GameCanvasProps) {
	const canvasRef = useRef<HTMLCanvasElement>(null);
	const gameRef = useRef<FroggerGame | null>(null);
	// Los callbacks se leen desde una ref para no recrear el motor si el padre re-renderiza.
	const callbacksRef = useRef({ onChange, onGameOver });

	useEffect(() => {
		callbacksRef.current = { onChange, onGameOver };
	}, [onChange, onGameOver]);

	useEffect(() => {
		const canvas = canvasRef.current;
		if (!canvas) return;
		const game = createFroggerGame(canvas, {
			onChange: (s) => callbacksRef.current.onChange(s),
			onGameOver: (s) => callbacksRef.current.onGameOver(s),
		});
		gameRef.current = game;
		return () => {
			game.destroy();
			gameRef.current = null;
		};
	}, []);

	useImperativeHandle(
		ref,
		() => ({
			pause: () => gameRef.current?.pause(),
			resume: () => gameRef.current?.resume(),
			restart: () => gameRef.current?.restart(),
			stop: () => gameRef.current?.stop(),
		}),
		[],
	);

	return (
		<canvas
			ref={canvasRef}
			width={WIDTH}
			height={HEIGHT}
			className="absolute inset-0 block h-full w-full"
		/>
	);
}
