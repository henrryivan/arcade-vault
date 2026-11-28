import type { Metadata } from "next";
import { HallOfFame } from "@/components/hall-of-fame";
import { getAllGames } from "@/lib/db/games";

export const metadata: Metadata = { title: "Salón de la Fama" };

export default async function SalonPage() {
  const games = await getAllGames();
  return <HallOfFame games={games} />;
}
