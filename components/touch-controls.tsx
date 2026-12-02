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

const DPAD: { id: TouchButtonId; rotate: number; cell: string }[] = [
	{ id: "up", rotate: 0, cell: "tc-up" },
	{ id: "left", rotate: -90, cell: "tc-left" },
	{ id: "right", rotate: 90, cell: "tc-right" },
	{ id: "down", rotate: 180, cell: "tc-down" },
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
			disabled={disabled}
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

	const hasDpad = DPAD.some(({ id }) => layout[id]);
	const hasA = Boolean(layout.a);
	const hasB = Boolean(layout.b);

	return (
		<div className="tc" data-disabled={disabled ? "" : undefined}>
			{hasDpad && (
				<div className="tc-dpad" role="group" aria-label="Cruceta">
					{DPAD.map(({ id, rotate, cell }) =>
						layout[id] ? (
							<PadButton
								key={id}
								id={id}
								className={`tc-key ${cell}`}
								pressed={pressed.has(id)}
								disabled={disabled}
								onDown={onDown}
								onEnd={onEnd}
							>
								<svg
									viewBox="0 0 24 24"
									width="22"
									height="22"
									aria-hidden="true"
									style={{
										transform: `rotate(${rotate}deg)`,
									}}
								>
									<path
										d="M12 4 L20 18 H4 Z"
										fill="currentColor"
									/>
								</svg>
							</PadButton>
						) : null,
					)}
				</div>
			)}
			{(hasA || hasB) && (
				<div className="tc-actions" role="group" aria-label="Acciones">
					{hasB && (
						<PadButton
							id="b"
							className="tc-action tc-b"
							pressed={pressed.has("b")}
							disabled={disabled}
							onDown={onDown}
							onEnd={onEnd}
						>
							<span className="tc-letter">B</span>
							{layout.b?.label && (
								<span className="tc-label">
									{layout.b.label}
								</span>
							)}
						</PadButton>
					)}
					{hasA && (
						<PadButton
							id="a"
							className="tc-action tc-a"
							pressed={pressed.has("a")}
							disabled={disabled}
							onDown={onDown}
							onEnd={onEnd}
						>
							<span className="tc-letter">A</span>
							{layout.a?.label && (
								<span className="tc-label">
									{layout.a.label}
								</span>
							)}
						</PadButton>
					)}
				</div>
			)}
		</div>
	);
}
