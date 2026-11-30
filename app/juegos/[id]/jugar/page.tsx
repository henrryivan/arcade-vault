import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { GamePlayer } from "@/components/game-player";
import { getGame, getGameIds } from "@/lib/db/games";
import { GAME_REGISTRY } from "@/lib/games/registry";

export async function generateStaticParams() {
  const ids = await getGameIds();
  return ids.map((id) => ({ id }));
}

// Los ids del catálogo se prerenderizan; el resto (404) bloquea para devolver el código de estado 404 real.
export const instant = false;

export async function generateMetadata({
  params,
}: PageProps<"/juegos/[id]/jugar">): Promise<Metadata> {
  const { id } = await params;
  const game = await getGame(id);
  if (!game) return {};
  return { title: `Jugando ${game.title}` };
}

export default async function PlayPage({
  params,
}: PageProps<"/juegos/[id]/jugar">) {
  const { id } = await params;
  const game = await getGame(id);
  // Un juego sin motor registrado no se puede jugar.
  if (!game || !(game.id in GAME_REGISTRY)) notFound();

  return <GamePlayer game={game} />;
}
