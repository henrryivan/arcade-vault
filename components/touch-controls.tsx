"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { PointerEvent as ReactPointerEvent, ReactNode } from "react";
import {
	pressKey,
	releaseAll,
	releaseKey,
	type TouchButtonId,
	type TouchLayout,
} from "@/lib/games/touch";

type TouchControlsProps = {
	layout: TouchLayout;
	disabled?: boolean;
	onPointerActivity?: () => void;
};

type Active = {
	pointerId: number;
	timer?: ReturnType<typeof setTimeout>;
};

const DPAD: { id: TouchButtonId; cell: string; path: string }[] = [
	{ id: "up", cell: "dp-up", path: "M12 4 L20 16 L4 16 Z" },
	{ id: "right", cell: "dp-right", path: "M8 4 L20 12 L8 20 Z" },
	{ id: "down", cell: "dp-down", path: "M4 8 L20 8 L12 20 Z" },
	{ id: "left", cell: "dp-left", path: "M16 4 L16 20 L4 12 Z" },
];

const ARIA: Record<TouchButtonId, string> = {
	up: "Arriba",
	down: "Abajo",
	left: "Izquierda",
	right: "Derecha",
	a: "Botón A",
	b: "Botón B",
};

// Espera antes de empezar a repetir, como la repetición del teclado del sistema.
const repeatDelay = (repeatMs: number) => Math.max(180, repeatMs * 2);

type PadButtonProps = {
	id: TouchButtonId;
	className: string;
	pressed: boolean;
	disabled: boolean;
	idle: boolean;
	onDown: (
		id: TouchButtonId,
		e: ReactPointerEvent<HTMLButtonElement>,
	) => void;
	onEnd: (id: TouchButtonId, e: ReactPointerEvent<HTMLButtonElement>) => void;
	children: ReactNode;
};

function PadButton({
	id,
	className,
	pressed,
	disabled,
	idle,
	onDown,
	onEnd,
	children,
}: PadButtonProps) {
	return (
		<button
			type="button"
			aria-label={ARIA[id]}
			className={className}
			data-pressed={pressed ? "" : undefined}
			data-idle={idle ? "" : undefined}
			aria-disabled={idle ? true : undefined}
			disabled={disabled || idle}
			onPointerDown={(e) => onDown(id, e)}
			onPointerUp={(e) => onEnd(id, e)}
			onPointerCancel={(e) => onEnd(id, e)}
			onLostPointerCapture={(e) => onEnd(id, e)}
			onContextMenu={(e) => e.preventDefault()}
		>
			{children}
		</button>
	);
}

export function TouchControls({
	layout,
	disabled = false,
	onPointerActivity,
}: TouchControlsProps) {
	const [pressed, setPressed] = useState<ReadonlySet<TouchButtonId>>(
		() => new Set(),
	);
	const activeRef = useRef(new Map<TouchButtonId, Active>());
	const layoutRef = useRef(layout);
	useEffect(() => {
		layoutRef.current = layout;
	});

	const release = useCallback((id: TouchButtonId) => {
		const active = activeRef.current.get(id);
		if (!active) return;
		clearTimeout(active.timer);
		activeRef.current.delete(id);
		const binding = layoutRef.current[id];
		if (binding) releaseKey(binding);
		setPressed((prev) => {
			if (!prev.has(id)) return prev;
			const next = new Set(prev);
			next.delete(id);
			return next;
		});
	}, []);

	const releaseEvery = useCallback(() => {
		for (const id of [...activeRef.current.keys()]) release(id);
		releaseAll();
	}, [release]);

	// Sin mando activo (modal, pausa) o al desmontar: nada queda pulsado.
	useEffect(() => {
		if (disabled) releaseEvery();
	}, [disabled, releaseEvery]);
	useEffect(() => releaseEvery, [releaseEvery]);

	const onDown = (
		id: TouchButtonId,
		e: ReactPointerEvent<HTMLButtonElement>,
	) => {
		const binding = layout[id];
		if (!binding || disabled || activeRef.current.has(id)) return;
		e.preventDefault();
		e.currentTarget.setPointerCapture(e.pointerId);
		onPointerActivity?.();
		const active: Active = { pointerId: e.pointerId };
		activeRef.current.set(id, active);
		setPressed((prev) => new Set(prev).add(id));
		pressKey(binding);
		if (binding.repeatMs) {
			const every = binding.repeatMs;
			const tick = () => {
				pressKey(binding);
				active.timer = setTimeout(tick, every);
			};
			active.timer = setTimeout(tick, repeatDelay(every));
		}
	};

	const onEnd = (
		id: TouchButtonId,
		e: ReactPointerEvent<HTMLButtonElement>,
	) => {
		if (activeRef.current.get(id)?.pointerId === e.pointerId) release(id);
	};

	const action = (id: "a" | "b", letter: string) => (
		<PadButton
			id={id}
			className={`ab ${id}`}
			pressed={pressed.has(id)}
			disabled={disabled}
			idle={!layout[id]}
			onDown={onDown}
			onEnd={onEnd}
		>
			<span className="ab-ring" aria-hidden="true" />
			<span className="ab-letter">{letter}</span>
			{layout[id]?.label && (
				<span className="tc-label">{layout[id]?.label}</span>
			)}
		</PadButton>
	);

	return (
		<div className="tc" data-disabled={disabled ? "" : undefined}>
			<div className="gp" role="group" aria-label="Gamepad">
				<div className="gp-body">
					<div className="gp-col gp-col-left">
						<div
							className="gp-dpad"
							role="group"
							aria-label="Cruceta"
						>
							{DPAD.map(({ id, cell, path }) => (
								<PadButton
									key={id}
									id={id}
									className={`dp ${cell}`}
									pressed={pressed.has(id)}
									disabled={disabled}
									idle={!layout[id]}
									onDown={onDown}
									onEnd={onEnd}
								>
									<svg
										className="dp-arrow"
										viewBox="0 0 24 24"
										aria-hidden="true"
									>
										<path d={path} fill="currentColor" />
									</svg>
								</PadButton>
							))}
							<div className="dp-hub" aria-hidden="true">
								<span className="dp-hub-gem" />
							</div>
						</div>
					</div>
					<div className="gp-col gp-col-right">
						<div
							className="gp-actions"
							role="group"
							aria-label="Acciones"
						>
							{action("b", "B")}
							{action("a", "A")}
						</div>
					</div>
				</div>
			</div>
		</div>
	);
}
