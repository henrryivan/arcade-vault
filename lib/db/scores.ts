// Capa de datos de puntuaciones. Solo corre en servidor.
// Las lecturas se cachean con tags y se invalidan al guardar (ver lib/actions/scores.ts).
// Si Supabase falla se registra el error y se devuelve una lista vacía: la app no se rompe (degradación).
import { cacheTag } from "next/cache";
import type { AccentColor } from "@/lib/types";
import { createPublicClient } from "@/lib/supabase/public";

export type ScoreEntry = {
	rank: number;
	initials: string;
	score: number;
	createdAt: string;
};

export type RecentScoreEntry = {
	initials: string;
	gameTitle: string;
	gameColor: AccentColor;
	score: number;
	createdAt: string;
};

const COLORS: readonly string[] = ["cyan", "magenta", "yellow", "green"];

// Nota: dentro de "use cache" un fallo LANZA (no se cachea); el wrapper público lo captura.

async function fetchTopScores(
	gameId: string,
	limit: number,
): Promise<ScoreEntry[]> {
	"use cache";
	cacheTag("scores", `scores:${gameId}`);

	const { data, error } = await createPublicClient()
		.from("scores")
		.select("initials, score, created_at")
		.eq("game_id", gameId)
		.order("score", { ascending: false })
		.order("created_at", { ascending: true })
		.limit(limit);
	if (error) throw error;

	return data.map((r, i) => ({
		rank: i + 1,
		initials: r.initials,
		score: r.score,
		createdAt: r.created_at,
	}));
}

async function fetchRecentScores(limit: number): Promise<RecentScoreEntry[]> {
	"use cache";
	cacheTag("scores");

	const { data, error } = await createPublicClient()
		.from("scores")
		.select("initials, score, created_at, games(title, color)")
		.order("created_at", { ascending: false })
		.limit(limit);
	if (error) throw error;

	return data.flatMap((r) => {
		const game = r.games;
		if (!game || !COLORS.includes(game.color)) return [];
		return [
			{
				initials: r.initials,
				gameTitle: game.title,
				gameColor: game.color as AccentColor,
				score: r.score,
				createdAt: r.created_at,
			},
		];
	});
}

async function fetchTopToday(limit: number): Promise<ScoreEntry[]> {
	"use cache";
	cacheTag("scores");

	// "Hoy" = día en UTC (decisión del SPEC 06).
	const startOfDay = new Date();
	startOfDay.setUTCHours(0, 0, 0, 0);

	const { data, error } = await createPublicClient()
		.from("scores")
		.select("initials, score, created_at")
		.gte("created_at", startOfDay.toISOString())
		.order("score", { ascending: false })
		.order("created_at", { ascending: true })
		.limit(limit);
	if (error) throw error;

	return data.map((r, i) => ({
		rank: i + 1,
		initials: r.initials,
		score: r.score,
		createdAt: r.created_at,
	}));
}

/** Top N de un juego: score descendente, desempate por fecha ascendente. */
export async function getTopScores(
	gameId: string,
	limit = 10,
): Promise<ScoreEntry[]> {
	try {
		return await fetchTopScores(gameId, limit);
	} catch (error) {
		console.error(`[db/scores] getTopScores(${gameId}) falló:`, error);
		return [];
	}
}

/** Últimas puntuaciones guardadas de todos los juegos, de más reciente a más antigua. */
export async function getRecentScores(limit = 7): Promise<RecentScoreEntry[]> {
	try {
		return await fetchRecentScores(limit);
	} catch (error) {
		console.error("[db/scores] getRecentScores falló:", error);
		return [];
	}
}

/** Mejores puntuaciones guardadas desde las 00:00 UTC de hoy, de todos los juegos. */
export async function getTopToday(limit = 5): Promise<ScoreEntry[]> {
	try {
		return await fetchTopToday(limit);
	} catch (error) {
		console.error("[db/scores] getTopToday falló:", error);
		return [];
	}
}
