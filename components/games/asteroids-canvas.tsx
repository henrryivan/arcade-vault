"use client";

import { useEffect, useImperativeHandle, useRef } from "react";
import { createAsteroidsGame } from "@/lib/games/asteroids/engine";
import type { AsteroidsGame } from "@/lib/games/asteroids/types";
import type { GameCanvasProps } from "@/lib/games/registry";
import { DEFAULT_SKIN } from "@/lib/games/skins";

export function AsteroidsCanvas({
	onChange,
	onGameOver,
	skin = DEFAULT_SKIN,
	ref,
}: GameCanvasProps) {
	const canvasRef = useRef<HTMLCanvasElement>(null);
	const gameRef = useRef<AsteroidsGame | null>(null);
	// Los callbacks se leen desde una ref para no recrear el motor si el padre re-renderiza.
	const callbacksRef = useRef({ onChange, onGameOver });
	// Skin vigente para crear el motor sin recrearlo cuando cambia.
	const skinRef = useRef(skin);

	useEffect(() => {
		callbacksRef.current = { onChange, onGameOver };
	}, [onChange, onGameOver]);

	useEffect(() => {
		const canvas = canvasRef.current;
		if (!canvas) return;
		const game = createAsteroidsGame(
			canvas,
			{
				onChange: (s) => callbacksRef.current.onChange(s),
				onGameOver: (s) => callbacksRef.current.onGameOver(s),
			},
			skinRef.current,
		);
		gameRef.current = game;
		return () => {
			game.destroy();
			gameRef.current = null;
		};
	}, []);

	// Cambio en caliente: no reinicia la partida ni el score.
	useEffect(() => {
		skinRef.current = skin;
		gameRef.current?.setSkin(skin);
	}, [skin]);

	useImperativeHandle(
		ref,
		() => ({
			pause: () => gameRef.current?.pause(),
			resume: () => gameRef.current?.resume(),
			restart: () => gameRef.current?.restart(),
			stop: () => gameRef.current?.stop(),
			setSkin: (s) => {
				skinRef.current = s;
				gameRef.current?.setSkin(s);
			},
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
