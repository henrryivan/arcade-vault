"use client";

import Link from "next/link";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { submitScoreAction } from "@/lib/actions/scores";
import type { Game } from "@/lib/data";
import {
  GAME_REGISTRY,
  type GameHandle,
  type GameStats,
} from "@/lib/games/registry";
import {
  INITIALS_MAX,
  INITIALS_MIN,
  isValidInitials,
  normalizeInitials,
} from "@/lib/scores";
import { useSession } from "@/lib/session";

export function GamePlayer({ game }: { game: Game }) {
  const { user } = useSession();
  // Un juego registrado es real: su estado viene del motor, no del mock.
  const registered = GAME_REGISTRY[game.id] as
    | (typeof GAME_REGISTRY)[string]
    | undefined;
  const isReal = registered !== undefined;
  const gameRef = useRef<GameHandle>(null);
  // El render inicial usa score = 0; el intervalo solo corre en el cliente.
  const [score, setScore] = useState(0);
  const [lives, setLives] = useState(3);
  const [lines, setLines] = useState(0);
  const [engineLevel, setEngineLevel] = useState(1);
  const [paused, setPaused] = useState(false);
  const [over, setOver] = useState(false);
  // La sesión se lee tras el montaje, así que el nombre editado a mano
  // tiene prioridad y, si no, se usa el del usuario (o INVITADO).
  const [editedName, setEditedName] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  // Todo juego registrado guarda de verdad: nombre de 3 a 20 caracteres y estado del envío.
  const [initials, setInitials] = useState("");
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  // El ref evita un segundo envío en el mismo tick, antes de que el estado deshabilite el botón.
  const submittingRef = useRef(false);

  // Con cacheComponents Next no desmonta la página al salir: la oculta con <Activity> y
  // conserva el estado, pero los efectos se limpian y al volver el canvas crea un motor
  // nuevo. Sin este reinicio, volver a jugar mostraría el modal y los datos de la partida
  // anterior encima de una partida nueva. El cleanup se ejecuta al ocultar la página.
  useLayoutEffect(() => {
    return () => {
      setScore(0);
      setLives(3);
      setLines(0);
      setEngineLevel(1);
      setPaused(false);
      setOver(false);
      setSaved(false);
      setInitials("");
      setSaving(false);
      setSaveError(null);
    };
  }, []);

  const name = editedName ?? user?.name ?? "INVITADO";
  // Mock: sube un nivel cada 2.500 puntos. Juego real: el nivel lo da el motor.
  const level = isReal ? engineLevel : 1 + Math.floor(score / 2500);

  const applySnapshot = useCallback((s: GameStats) => {
    setScore(s.score);
    setLives(s.lives ?? 0);
    setLines(s.lines ?? 0);
    setEngineLevel(s.level);
  }, []);

  const handleGameOver = useCallback(
    (s: GameStats) => {
      applySnapshot(s);
      setOver(true);
    },
    [applySnapshot],
  );

  useEffect(() => {
    if (isReal || over || paused) return;
    const t = setInterval(
      () => setScore((s) => s + Math.floor(10 + Math.random() * 90)),
      220,
    );
    return () => clearInterval(t);
  }, [isReal, over, paused]);

  const togglePause = () => {
    const next = !paused;
    setPaused(next);
    if (isReal) {
      if (next) gameRef.current?.pause();
      else gameRef.current?.resume();
    }
  };

  const finish = () => {
    if (isReal) gameRef.current?.stop();
    setOver(true);
  };

  const restart = () => {
    setScore(0);
    setLives(3);
    setLines(0);
    setEngineLevel(1);
    setPaused(false);
    setOver(false);
    setSaved(false);
    setInitials("");
    setSaveError(null);
    if (isReal) gameRef.current?.restart();
  };

  const saveScore = async () => {
    if (submittingRef.current) return;
    const normalized = normalizeInitials(initials);
    if (!isValidInitials(normalized)) {
      setSaveError(
        `USA DE ${INITIALS_MIN} A ${INITIALS_MAX} CARACTERES: A-Z, 0-9, ESPACIO, _ O -.`,
      );
      return;
    }
    submittingRef.current = true;
    setSaving(true);
    setSaveError(null);
    try {
      const res = await submitScoreAction(game.id, normalized, score);
      if (res.ok) setSaved(true);
      else
        setSaveError(
          res.error === "invalid"
            ? "LA PUNTUACIÓN NO ES VÁLIDA. REVISA EL NOMBRE."
            : "NO SE PUDO GUARDAR. PULSA REINTENTAR.",
        );
    } catch {
      setSaveError("NO SE PUDO GUARDAR. PULSA REINTENTAR.");
    } finally {
      submittingRef.current = false;
      setSaving(false);
    }
  };

  return (
    <div className="av-player fade-in">
      <div className="player-hud">
        <div style={{ display: "flex", gap: 24, flexWrap: "wrap" }}>
          <div className="hud-stat">
            <div className="l">Jugador</div>
            <div className="v" style={{ color: "var(--ink)" }}>
              {name}
            </div>
          </div>
          <div className="hud-stat">
            <div className="l">Puntuación</div>
            <div className="v">{score.toLocaleString("es-ES")}</div>
          </div>
          {registered?.stat === "lines" ? (
            <div className="hud-stat lines">
              <div className="l">Líneas</div>
              <div className="v">{lines.toLocaleString("es-ES")}</div>
            </div>
          ) : (
            <div className="hud-stat lives">
              <div className="l">Vidas</div>
              <div className="v">{"♥ ".repeat(lives).trim() || "—"}</div>
            </div>
          )}
          <div className="hud-stat level">
            <div className="l">Nivel</div>
            <div className="v">{String(level).padStart(2, "0")}</div>
          </div>
        </div>
        <div className="hud-actions">
          <button
            type="button"
            className="btn yellow"
            onClick={togglePause}
          >
            {paused ? "REANUDAR" : "PAUSA"}
          </button>
          <button type="button" className="btn magenta" onClick={finish}>
            FIN
          </button>
          <Link href={`/juegos/${game.id}`} className="btn ghost">
            SALIR
          </Link>
        </div>
      </div>

      <div className="crt">
        <div className="crt-screen">
          {registered ? (
            <registered.Canvas
              ref={gameRef}
              onChange={applySnapshot}
              onGameOver={handleGameOver}
            />
          ) : (
            <div className="game-arena">
              <div className="grid-floor"></div>
              <div className="enemy e1"></div>
              <div className="enemy e2"></div>
              <div className="enemy e3"></div>
              <div className="player-ship"></div>
            </div>
          )}
          {paused && (
            <div
              className="crt-content"
              style={{ background: "rgba(0,0,0,0.6)", zIndex: 5 }}
            >
              <div>
                <div className="pixel neon-yellow" style={{ fontSize: 22 }}>
                  EN PAUSA
                </div>
                <div
                  className="mono"
                  style={{
                    fontSize: 11,
                    color: "var(--ink-dim)",
                    marginTop: 10,
                    letterSpacing: "0.16em",
                  }}
                >
                  PULSA REANUDAR PARA CONTINUAR
                </div>
              </div>
            </div>
          )}
        </div>
        <div className="crt-bottom">
          <span className="led">SEÑAL OK</span>
          <span>{game.title} · CRT-83 · 60 HZ</span>
          <span>CARGA · 1MB</span>
        </div>
      </div>

      {over && (
        <div className="modal-bd">
          <div className="modal" role="dialog" aria-modal="true" aria-labelledby="over-title">
            <h2 id="over-title">FIN DEL JUEGO</h2>
            <div className="final-label">PUNTUACIÓN FINAL</div>
            <div className="final">{score.toLocaleString("es-ES")}</div>
            {!saved ? (
              <>
                <div className="input-row">
                  {isReal ? (
                    <input
                      className="initials"
                      value={initials}
                      onChange={(e) => {
                        // Se permite teclear espacios (sin trim), pero nunca al inicio ni dobles.
                        setInitials(
                          e.target.value
                            .replace(/[^a-zA-Z0-9 _-]/g, "")
                            .toUpperCase()
                            .replace(/^ +/, "")
                            .replace(/ {2,}/g, " ")
                            .slice(0, INITIALS_MAX),
                        );
                        setSaveError(null);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") saveScore();
                      }}
                      placeholder="TU NOMBRE"
                      maxLength={INITIALS_MAX}
                      autoComplete="off"
                      autoCapitalize="characters"
                      spellCheck={false}
                      disabled={saving}
                      aria-label={`Tu nombre (${INITIALS_MIN} a ${INITIALS_MAX} caracteres)`}
                      aria-invalid={saveError ? true : undefined}
                      aria-describedby={saveError ? "save-error" : undefined}
                    />
                  ) : (
                    <input
                      value={name}
                      onChange={(e) =>
                        setEditedName(e.target.value.toUpperCase().slice(0, 10))
                      }
                      placeholder="TUS INICIALES"
                      aria-label="Tus iniciales"
                    />
                  )}
                  {isReal ? (
                    <button
                      type="button"
                      className="btn yellow"
                      onClick={saveScore}
                      disabled={saving}
                      aria-busy={saving}
                    >
                      {saving
                        ? "GUARDANDO…"
                        : saveError && isValidInitials(normalizeInitials(initials))
                          ? "REINTENTAR"
                          : "GUARDAR PUNTUACIÓN"}
                    </button>
                  ) : (
                    // Mock: solo confirma visualmente, no persiste nada.
                    <button
                      type="button"
                      className="btn yellow"
                      onClick={() => setSaved(true)}
                    >
                      GUARDAR PUNTUACIÓN
                    </button>
                  )}
                </div>
                {saveError && (
                  <div id="save-error" className="save-error" role="alert">
                    {saveError}
                  </div>
                )}
              </>
            ) : (
              <div className="toast-saved">▸ PUNTUACIÓN GUARDADA_</div>
            )}
            <div className="actions">
              <button type="button" className="btn" onClick={restart}>
                JUGAR DE NUEVO
              </button>
              <Link href="/juegos" className="btn magenta">
                VOLVER AL VAULT
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
