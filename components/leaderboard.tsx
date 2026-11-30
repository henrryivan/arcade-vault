import type { ScoreRow } from "@/lib/types";
import { EmptyScores } from "./empty-scores";

export function Leaderboard({ scores }: { scores: ScoreRow[] }) {
  return (
    <div className="leaderboard">
      <h3>MEJORES PUNTUACIONES</h3>
      {scores.length === 0 && <EmptyScores />}
      {scores.map((r, i) => (
        <div
          key={r.name + i}
          className={
            "lb-row" + (i === 0 ? " top1" : i === 1 ? " top2" : i === 2 ? " top3" : "")
          }
        >
          <div className="rk">#{String(r.rank).padStart(2, "0")}</div>
          <div className="pl">
            {r.name}
            <div
              style={{ fontSize: 10, color: "var(--ink-faint)", letterSpacing: "0.1em" }}
            >
              {r.date}
            </div>
          </div>
          <div className="sc">{r.score.toLocaleString("es-ES")}</div>
        </div>
      ))}
    </div>
  );
}
