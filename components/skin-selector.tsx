"use client";

import { useId, useRef, type ChangeEvent, type KeyboardEvent } from "react";
import {
	SKIN_IDS,
	SKIN_LABELS,
	type SkinId,
	type SkinSwatches,
} from "@/lib/games/skins";

type Props = {
	value: SkinId;
	onChange: (skin: SkinId) => void;
	swatches: SkinSwatches;
};

// Desplegable de skins para el HUD del reproductor. Las teclas del select no
// llegan al motor (que escucha en window) y, tras elegir con el ratón, se suelta
// el foco para que el teclado vuelva al juego.
export function SkinSelector({ value, onChange, swatches }: Props) {
	const id = useId();
	const pointer = useRef(false);
	const sw = swatches[value];

	const onKeyDown = (e: KeyboardEvent<HTMLSelectElement>) => {
		e.stopPropagation();
	};

	const handleChange = (e: ChangeEvent<HTMLSelectElement>) => {
		onChange(e.target.value as SkinId);
		if (pointer.current) {
			pointer.current = false;
			e.target.blur();
		}
	};

	return (
		<div className="hud-stat skin-picker">
			<label className="l" htmlFor={id}>
				Estilo
			</label>
			<div className="skin-select-row">
				<span
					className="skin-swatch"
					style={{ background: sw.bg }}
					aria-hidden="true"
				>
					{sw.colors.map((c, j) => (
						<i key={j} style={{ background: c }} />
					))}
				</span>
				<select
					id={id}
					className="skin-select"
					value={value}
					onChange={handleChange}
					onKeyDown={onKeyDown}
					onPointerDown={() => {
						pointer.current = true;
					}}
					onBlur={() => {
						pointer.current = false;
					}}
				>
					{SKIN_IDS.map((s) => (
						<option key={s} value={s}>
							{SKIN_LABELS[s]}
						</option>
					))}
				</select>
			</div>
		</div>
	);
}
