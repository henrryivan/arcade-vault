import type { Metadata } from "next";
import { HallOfFame } from "@/components/hall-of-fame";
import type { ScoreRow } from "@/lib/types";
import { getAllGames, getRemoteGameIds } from "@/lib/db/games";
import { getTopScores } from "@/lib/db/scores";
import { toScoreRows } from "@/lib/format";

export const metadata: Metadata = { title: "Salón de la Fama" };

export default async function SalonPage() {
  const [games, remoteIds] = await Promise.all([getAllGames(), getRemoteGameIds()]);
  // Ranking real (Top 10) solo para los juegos de Supabase; los mock usan datos de ejemplo.
  const realScores: Record<string, ScoreRow[]> = {};
  await Promise.all(
    remoteIds.map(async (id) => {
      realScores[id] = toScoreRows(await getTopScores(id, 10));
    }),
  );
  return <HallOfFame games={games} realScores={realScores} />;
}
