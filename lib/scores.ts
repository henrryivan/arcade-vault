/** Reglas de las iniciales, compartidas por cliente (modal) y servidor (Server Action). */

export const INITIALS_RE = /^[A-Z0-9]{3}$/;

/** Quita espacios y pasa a mayúsculas. No valida. */
export function normalizeInitials(value: string): string {
	return value.trim().toUpperCase();
}

export function isValidInitials(value: string): boolean {
	return INITIALS_RE.test(value);
}

export type SubmitScoreResult =
	{ ok: true } | { ok: false; error: "invalid" | "failed" };
