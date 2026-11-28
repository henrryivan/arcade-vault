"use server";

import { updateTag } from "next/cache";
import {
	isValidInitials,
	normalizeInitials,
	type SubmitScoreResult,
} from "@/lib/scores";
import { createClient } from "@/lib/supabase/server";

// El nombre (3-20 caracteres) se valida con las reglas compartidas de lib/scores.ts.
// Máximo de un integer de Postgres. El tope real por juego lo aplica `submit_score` (games.max_score).
const MAX_INT = 2_147_483_647;

/**
 * Guarda una puntuación llamando al RPC `submit_score`, la única vía de escritura.
 * Una Server Action es un endpoint público: no se confía en que el cliente respete los tipos.
 * Al cliente solo vuelve `ok` o un código de error; el detalle se registra en el servidor.
 */
export async function submitScoreAction(
	gameId: string,
	initials: string,
	score: number,
): Promise<SubmitScoreResult> {
	if (
		typeof gameId !== "string" ||
		gameId.length === 0 ||
		gameId.length > 64 ||
		typeof initials !== "string" ||
		typeof score !== "number" ||
		!Number.isInteger(score) ||
		score < 0 ||
		score > MAX_INT
	) {
		return { ok: false, error: "invalid" };
	}

	const normalized = normalizeInitials(initials);
	if (!isValidInitials(normalized)) {
		return { ok: false, error: "invalid" };
	}

	try {
		const supabase = await createClient();
		const { error } = await supabase.rpc("submit_score", {
			p_game_id: gameId,
			p_initials: normalized,
			p_score: score,
		});
		if (error) {
			// Los rechazos de validación de la función llegan como excepción con estos mensajes.
			const rejected = [
				"invalid_game",
				"invalid_initials",
				"invalid_score",
			].includes(error.message);
			console.error(
				`[scores] submit_score falló: ${error.code ?? ""} ${error.message}`,
			);
			return { ok: false, error: rejected ? "invalid" : "failed" };
		}
	} catch (err) {
		console.error("[scores] Error al llamar a submit_score:", err);
		return { ok: false, error: "failed" };
	}

	// Lectura inmediata de lo escrito: invalida rankings, recientes, top de hoy y estadísticas.
	updateTag("scores");
	updateTag(`scores:${gameId}`);

	return { ok: true };
}
