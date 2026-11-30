// Formateo determinista (siempre en UTC) para fechas de puntuaciones.
// Servidor y cliente producen el mismo texto, así que no hay desajustes de hidratación.
import type { ScoreRow } from "@/lib/types";

const p2 = (n: number) => String(n).padStart(2, "0");

/** "28/11/2026" */
export function formatDate(iso: string): string {
	const d = new Date(iso);
	return `${p2(d.getUTCDate())}/${p2(d.getUTCMonth() + 1)}/${d.getUTCFullYear()}`;
}

/** "28/11 21:31" (UTC) */
export function formatDateTime(iso: string): string {
	const d = new Date(iso);
	return `${p2(d.getUTCDate())}/${p2(d.getUTCMonth() + 1)} ${p2(d.getUTCHours())}:${p2(d.getUTCMinutes())}`;
}

/** Adapta entradas reales al `ScoreRow` que ya consumen Leaderboard y HallOfFame. */
export function toScoreRows(
	entries: {
		rank: number;
		initials: string;
		score: number;
		createdAt: string;
	}[],
): ScoreRow[] {
	return entries.map((e) => ({
		rank: e.rank,
		name: e.initials,
		score: e.score,
		date: formatDate(e.createdAt),
	}));
}
