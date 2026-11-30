// Capa de datos de juegos. Solo corre en servidor.
// Catálogo híbrido (SPEC 06, etapa 1): primero los juegos de Supabase, después los mock
// locales de `lib/data.ts` cuyo id no exista en Supabase.
import { cacheTag } from "next/cache";
import { GAMES as LOCAL_GAMES } from "@/lib/data";
import type { AccentColor, Category, Game } from "@/lib/types";
import { createPublicClient } from "@/lib/supabase/public";

const CATEGORIES: readonly string[] = [
	"ARCADE",
	"PUZZLE",
	"SHOOTER",
	"VERSUS",
] satisfies Category[];
const COLORS: readonly string[] = [
	"cyan",
	"magenta",
	"yellow",
	"green",
] satisfies AccentColor[];

/** Formatea el número de puntuaciones guardadas como en el mock: "0", "999", "1.2K". */
function formatPlays(n: number): string {
	if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
	if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
	return String(n);
}

// Lee los juegos reales de Supabase. Se cachea con tags; si falla LANZA, y una
// excepción dentro de "use cache" no se guarda en caché (así un fallo puntual
// no se queda congelado).
async function fetchSupabaseGames(): Promise<Game[]> {
	"use cache";
	cacheTag("games", "scores");

	const supabase = createPublicClient();
	const [gamesRes, statsRes] = await Promise.all([
		supabase
			.from("games")
			.select("id, title, short, long, cat, cover, color, sort_order")
			.order("sort_order", { ascending: true }),
		supabase.from("game_stats").select("game_id, best, plays"),
	]);
	if (gamesRes.error) throw gamesRes.error;
	if (statsRes.error) throw statsRes.error;

	const stats = new Map(statsRes.data.map((s) => [s.game_id, s] as const));

	return gamesRes.data.map((row) => {
		if (!CATEGORIES.includes(row.cat) || !COLORS.includes(row.color)) {
			throw new Error(
				`Juego "${row.id}" con cat/color inválido en Supabase`,
			);
		}
		const s = stats.get(row.id);
		return {
			id: row.id,
			title: row.title,
			short: row.short,
			long: row.long,
			cat: row.cat as Category,
			cover: row.cover,
			color: row.color as AccentColor,
			best: s?.best ?? 0,
			plays: formatPlays(s?.plays ?? 0),
		};
	});
}

/** Juegos de Supabase seguidos de los mock locales que aún no existen allí. */
export async function getAllGames(): Promise<Game[]> {
	let remote: Game[] = [];
	try {
		remote = await fetchSupabaseGames();
	} catch (error) {
		// La app no se rompe: degrada al catálogo local.
		console.error(
			"[db/games] No se pudieron leer los juegos de Supabase:",
			error,
		);
	}
	const remoteIds = new Set(remote.map((g) => g.id));
	return [...remote, ...LOCAL_GAMES.filter((g) => !remoteIds.has(g.id))];
}

export async function getGame(id: string): Promise<Game | undefined> {
	const games = await getAllGames();
	return games.find((g) => g.id === id);
}

export async function getGameIds(): Promise<string[]> {
	const games = await getAllGames();
	return games.map((g) => g.id);
}

/** Ids de los juegos que viven en Supabase (con ranking real); el resto son mock. */
export async function getRemoteGameIds(): Promise<string[]> {
	try {
		const remote = await fetchSupabaseGames();
		return remote.map((g) => g.id);
	} catch {
		return [];
	}
}
