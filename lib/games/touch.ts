export type TouchButtonId = "up" | "down" | "left" | "right" | "a" | "b";

export type TouchBinding = {
	key: string; // KeyboardEvent.key, p. ej. "ArrowLeft", " "
	code: string; // KeyboardEvent.code, p. ej. "ArrowLeft", "Space"
	label?: string; // texto del botón (solo A / B), p. ej. "FUEGO"
	repeatMs?: number; // si existe, repite keydown cada N ms mientras se mantiene
};

// Un botón ausente no se dibuja. Por defecto se envía keydown al pulsar y keyup al soltar.
export type TouchLayout = Partial<Record<TouchButtonId, TouchBinding>>;

// Teclas virtuales mantenidas ahora mismo, por `code`, para que releaseAll sepa qué soltar.
const held = new Map<string, TouchBinding>();

function dispatch(type: "keydown" | "keyup", binding: TouchBinding) {
	if (typeof window === "undefined") return;
	window.dispatchEvent(
		new KeyboardEvent(type, {
			key: binding.key,
			code: binding.code,
			bubbles: true,
			cancelable: true,
		}),
	);
}

export function pressKey(binding: TouchBinding) {
	held.set(binding.code, binding);
	dispatch("keydown", binding);
}

export function releaseKey(binding: TouchBinding) {
	if (!held.delete(binding.code)) return;
	dispatch("keyup", binding);
}

export function releaseAll() {
	const pending = [...held.values()];
	held.clear();
	for (const binding of pending) dispatch("keyup", binding);
}
