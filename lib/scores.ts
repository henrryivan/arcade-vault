/**
 * Reglas del nombre del jugador, compartidas por cliente (modal) y servidor (Server Action).
 * Deben coincidir con el CHECK de `scores.initials` y con `submit_score` en la base de datos
 * (migración 20261128180000_scores_player_name.sql).
 *
 * Nombre de 3 a 20 caracteres: A-Z, 0-9, "_" y "-", con espacios simples entre palabras
 * (sin espacio al inicio ni al final, ni espacios dobles). El identificador sigue llamándose
 * "initials" por compatibilidad con la columna y el parámetro de la función SQL.
 */

export const INITIALS_MIN = 3;
export const INITIALS_MAX = 20;
export const INITIALS_RE = /^(?=.{3,20}$)[A-Z0-9_-]+( [A-Z0-9_-]+)*$/;

/** Quita espacios en los extremos, colapsa los espacios repetidos y pasa a mayúsculas. No valida. */
export function normalizeInitials(value: string): string {
	return value.trim().replace(/\s+/g, " ").toUpperCase();
}

export function isValidInitials(value: string): boolean {
	return INITIALS_RE.test(value);
}

export type SubmitScoreResult =
	{ ok: true } | { ok: false; error: "invalid" | "failed" };
