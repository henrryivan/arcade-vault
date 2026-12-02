// Infra compartida de skins (paletas visuales intercambiables por juego).
// Cada juego con skins define sus paletas en lib/games/<id>/skins.ts.

export type SkinId = "classic" | "neon" | "retro";

export const SKIN_IDS: readonly SkinId[] = ["classic", "neon", "retro"];

export const DEFAULT_SKIN: SkinId = "classic";

export const SKIN_LABELS: Record<SkinId, string> = {
	classic: "CLÁSICO",
	neon: "NEÓN",
	retro: "RETRO",
};

// Muestra de color para el selector: fondo del skin + 3 colores de entidades.
export type SkinSwatch = { bg: string; colors: [string, string, string] };

export type SkinSwatches = Record<SkinId, SkinSwatch>;

export function isSkinId(value: unknown): value is SkinId {
	return value === "classic" || value === "neon" || value === "retro";
}

export function skinStorageKey(gameId: string) {
	return `av-skin:${gameId}`;
}
