"use client";

import { useEffect, useImperativeHandle, useRef } from "react";
import { createArkanoidGame } from "@/lib/games/arkanoid/engine";
import type { ArkanoidGame } from "@/lib/games/arkanoid/types";
import type { GameCanvasProps } from "@/lib/games/registry";

export function ArkanoidCanvas({ onChange, onGameOver, ref }: GameCanvasProps) {
	const canvasRef = useRef<HTMLCanvasElement>(null);
	const gameRef = useRef<ArkanoidGame | null>(null);
	// Los callbacks se leen desde una ref para no recrear el motor si el padre re-renderiza.
	const callbacksRef = useRef({ onChange, onGameOver });

	useEffect(() => {
		callbacksRef.current = { onChange, onGameOver };
	}, [onChange, onGameOver]);

	useEffect(() => {
		const canvas = canvasRef.current;
		if (!canvas) return;
		const game = createArkanoidGame(canvas, {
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
			width={800}
			height={600}
			className="absolute inset-0 block h-full w-full"
		/>
	);
}
