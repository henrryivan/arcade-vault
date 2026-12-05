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
import type { Game } from "@/lib/types";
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
import { useSkin } from "@/lib/games/use-skin";
import { SkinSelector } from "@/components/skin-selector";
import { TouchControls } from "@/components/touch-controls";
import { releaseAll } from "@/lib/games/touch";
import { useCoarsePointer } from "@/lib/use-coarse-pointer";

const INITIAL_STATS: GameStats = { score: 0, level: 1, lives: 3 };

// Valor de la tercera estadística del HUD según el juego.
function formatThirdStat(stat: "lives" | "lines" | "fruits", s: GameStats) {
	if (stat === "lines") return (s.lines ?? 0).toLocaleString("es-ES");
	if (stat === "fruits") return (s.fruits ?? 0).toLocaleString("es-ES");
	return "♥ ".repeat(s.lives ?? 0).trim() || "—";
}

export function GamePlayer({ game }: { game: Game }) {
	const { user } = useSession();
	// La página /jugar garantiza que el juego está en GAME_REGISTRY.
	const registered = GAME_REGISTRY[game.id];
	const gameRef = useRef<GameHandle>(null);
	// Skin persistido por juego (av-skin:<id>); solo se usa si el juego tiene skins.
	const [skin, setSkin] = useSkin(game.id);
	const skinSwatches = registered.skins ? registered.swatches : undefined;
	// Mando virtual solo en dispositivos con puntero táctil (nunca por ancho de pantalla).
	const coarsePointer = useCoarsePointer();
	// Estadísticas de la partida: cambian varias veces por segundo, así que viven en
	// refs y se escriben directo en los nodos del HUD (sin re-renderizar el reproductor).
	const statsRef = useRef<GameStats>({ ...INITIAL_STATS });
	const scoreElRef = useRef<HTMLDivElement>(null);
	const statElRef = useRef<HTMLDivElement>(null); // vidas | líneas | frutas
	const levelElRef = useRef<HTMLDivElement>(null);
	const finalElRef = useRef<HTMLDivElement>(null); // puntuación final del modal
	const [paused, setPaused] = useState(false);
	const [over, setOver] = useState(false);
	const [saved, setSaved] = useState(false);
	// Nombre de 3 a 20 caracteres y estado del envío de la puntuación.
	// Lo que el jugador ha tecleado; null = sin tocar. Con sesión, el campo arranca con el
	// nombre de la cuenta (propuesta editable) y se guarda lo que haya escrito al final.
	const [typed, setTyped] = useState<string | null>(null);
	const initials = typed ?? user?.name ?? "";
	const [saving, setSaving] = useState(false);
	const [saveError, setSaveError] = useState<string | null>(null);
	// El ref evita un segundo envío en el mismo tick, antes de que el estado deshabilite el botón.
	const submittingRef = useRef(false);

	// Ninguna tecla virtual debe quedar pegada: se sueltan al terminar la partida,
	// al ocultarse la pestaña y al desmontar u ocultar la página (<Activity>).
	useEffect(() => {
		if (over) releaseAll();
	}, [over]);
	useEffect(() => {
		const onHidden = () => {
			if (document.visibilityState === "hidden") releaseAll();
		};
		document.addEventListener("visibilitychange", onHidden);
		return () => {
			document.removeEventListener("visibilitychange", onHidden);
			releaseAll();
		};
	}, []);

	// La sesión se lee tras el montaje; sin usuario se muestra INVITADO.
	const name = user?.name ?? "INVITADO";

	// Escribe las estadísticas en el ref y en los nodos del HUD. No usa estado de React.
	const applySnapshot = useCallback(
		(s: GameStats) => {
			statsRef.current = s;
			const score = scoreElRef.current;
			if (score) score.textContent = s.score.toLocaleString("es-ES");
			const stat = statElRef.current;
			if (stat) stat.textContent = formatThirdStat(registered.stat, s);
			const level = levelElRef.current;
			if (level) level.textContent = String(s.level).padStart(2, "0");
		},
		[registered.stat],
	);

	const resetStats = useCallback(
		() => applySnapshot({ ...INITIAL_STATS }),
		[applySnapshot],
	);

	// Con cacheComponents Next no desmonta la página al salir: la oculta con <Activity> y
	// conserva el estado, pero los efectos se limpian y al volver el canvas crea un motor
	// nuevo. Sin este reinicio, volver a jugar mostraría el modal y los datos de la partida
	// anterior encima de una partida nueva. El cleanup se ejecuta al ocultar la página.
	useLayoutEffect(() => {
		return () => {
			resetStats();
			setPaused(false);
			setOver(false);
			setSaved(false);
			setTyped(null);
			setSaving(false);
			setSaveError(null);
		};
	}, [resetStats]);

	// El modal muestra la puntuación final guardada en el ref (se escribe al abrirse).
	useLayoutEffect(() => {
		const el = finalElRef.current;
		if (over && el)
			el.textContent = statsRef.current.score.toLocaleString("es-ES");
	}, [over]);

	const handleGameOver = useCallback(
		(s: GameStats) => {
			applySnapshot(s);
			setOver(true);
		},
		[applySnapshot],
	);

	const togglePause = () => {
		const next = !paused;
		setPaused(next);
		if (next) releaseAll();
		if (next) gameRef.current?.pause();
		else gameRef.current?.resume();
	};

	const finish = () => {
		releaseAll();
		gameRef.current?.stop();
		setOver(true);
	};

	const restart = () => {
		resetStats();
		setPaused(false);
		setOver(false);
		setSaved(false);
		setTyped(null);
		setSaveError(null);
		gameRef.current?.restart();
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
			const res = await submitScoreAction(
				game.id,
				normalized,
				statsRef.current.score,
			);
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
				<div className="hud-stats">
					<div className="hud-stat hud-player">
						<div className="l">Jugador</div>
						<div className="v" style={{ color: "var(--ink)" }}>
							{name}
						</div>
					</div>
					<div className="hud-stat">
						<div className="l">Puntuación</div>
						<div className="v" ref={scoreElRef}>
							0
						</div>
					</div>
					{registered.stat === "lines" ? (
						<div className="hud-stat lines">
							<div className="l">Líneas</div>
							<div className="v" ref={statElRef}>
								0
							</div>
						</div>
					) : registered.stat === "fruits" ? (
						<div className="hud-stat fruits">
							<div className="l">Frutas</div>
							<div className="v" ref={statElRef}>
								0
							</div>
						</div>
					) : (
						<div className="hud-stat lives">
							<div className="l">Vidas</div>
							<div className="v" ref={statElRef}>
								{formatThirdStat("lives", INITIAL_STATS)}
							</div>
						</div>
					)}
					<div className="hud-stat level">
						<div className="l">Nivel</div>
						<div className="v" ref={levelElRef}>
							01
						</div>
					</div>
				</div>
				{skinSwatches && (
					<SkinSelector
						value={skin}
						onChange={setSkin}
						swatches={skinSwatches}
					/>
				)}
				<div className="hud-actions">
					<button
						type="button"
						className="btn yellow"
						onClick={togglePause}
					>
						{paused ? "REANUDAR" : "PAUSA"}
					</button>
					<button
						type="button"
						className="btn magenta"
						onClick={finish}
					>
						FIN
					</button>
					<Link href={`/juegos/${game.id}`} className="btn ghost">
						SALIR
					</Link>
				</div>
			</div>

			<div className="crt">
				<div className="crt-screen">
					<registered.Canvas
						ref={gameRef}
						onChange={applySnapshot}
						onGameOver={handleGameOver}
						skin={skinSwatches ? skin : undefined}
					/>
					{paused && (
						<div
							className="crt-content"
							style={{ background: "rgba(0,0,0,0.6)", zIndex: 5 }}
						>
							<div>
								<div
									className="pixel neon-yellow"
									style={{ fontSize: 22 }}
								>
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
				{coarsePointer && (
					<div className="tc-deck" hidden={over}>
						<TouchControls
							layout={registered.touch}
							disabled={over || paused}
						/>
					</div>
				)}
				<div className="crt-bottom">
					<span className="led">SEÑAL OK</span>
					<span>{game.title} · CRT-83 · 60 HZ</span>
					<span>CARGA · 1MB</span>
				</div>
			</div>

			{over && (
				<div className="modal-bd">
					<div
						className="modal"
						role="dialog"
						aria-modal="true"
						aria-labelledby="over-title"
					>
						<h2 id="over-title">FIN DEL JUEGO</h2>
						<div className="final-label">PUNTUACIÓN FINAL</div>
						<div className="final" ref={finalElRef} />
						{!saved ? (
							<>
								<div className="input-row">
									<input
										className="initials"
										value={initials}
										onChange={(e) => {
											// Se permite teclear espacios (sin trim), pero nunca al inicio ni dobles.
											setTyped(
												e.target.value
													.replace(
														/[^a-zA-Z0-9 _-]/g,
														"",
													)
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
										aria-invalid={
											saveError ? true : undefined
										}
										aria-describedby={
											saveError ? "save-error" : undefined
										}
									/>
									<button
										type="button"
										className="btn yellow"
										onClick={saveScore}
										disabled={saving}
										aria-busy={saving}
									>
										{saving
											? "GUARDANDO…"
											: saveError &&
												  isValidInitials(
														normalizeInitials(
															initials,
														),
												  )
												? "REINTENTAR"
												: "GUARDAR PUNTUACIÓN"}
									</button>
								</div>
								{saveError && (
									<div
										id="save-error"
										className="save-error"
										role="alert"
									>
										{saveError}
									</div>
								)}
							</>
						) : (
							<div className="toast-saved">
								▸ PUNTUACIÓN GUARDADA_
							</div>
						)}
						<div className="actions">
							<button
								type="button"
								className="btn"
								onClick={restart}
							>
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
