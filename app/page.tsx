import type { Metadata } from "next";
import { Home } from "@/components/home";
import { getAllGames } from "@/lib/db/games";
import { getRecentScores, getTopToday } from "@/lib/db/scores";

export const metadata: Metadata = {
  title: { absolute: "Arcade Vault" },
  description:
    "Juega los mejores clásicos arcade en tu navegador, gratis y sin descargas, y compite por el puntaje más alto.",
};

export default async function HomePage() {
  const [games, recent, topToday] = await Promise.all([
    getAllGames(),
    getRecentScores(7),
    getTopToday(5),
  ]);
  return <Home games={games.slice(0, 6)} recent={recent} topToday={topToday} />;
}
