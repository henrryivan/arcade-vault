import type { Metadata } from "next";
import { Library } from "@/components/library";
import { getAllGames } from "@/lib/db/games";

export const metadata: Metadata = {
  title: "Juegos",
  description: "Explora la biblioteca de juegos de Arcade Vault",
};

export default async function JuegosPage() {
  const games = await getAllGames();
  return <Library games={games} />;
}
