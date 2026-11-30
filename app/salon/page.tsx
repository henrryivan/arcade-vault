import type { Metadata } from "next";
import { HallOfFame } from "@/components/hall-of-fame";
import type { ScoreRow } from "@/lib/types";
import { getAllGames } from "@/lib/db/games";
import { getTopScores } from "@/lib/db/scores";
import { toScoreRows } from "@/lib/format";

export const metadata: Metadata = { title: "Salón de la Fama" };

export default async function SalonPage() {
  const games = await getAllGames();
  // Ranking real (Top 10) de cada juego del catálogo.
  const realScores: Record<string, ScoreRow[]> = {};
  await Promise.all(
    games.map(async ({ id }) => {
      realScores[id] = toScoreRows(await getTopScores(id, 10));
    }),
  );
  return <HallOfFame games={games} realScores={realScores} />;
}
