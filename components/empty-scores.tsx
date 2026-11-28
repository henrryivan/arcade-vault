/** Estado vacío de un ranking: un marcador esperando las primeras iniciales. */
export function EmptyScores({ rows = 3 }: { rows?: 1 | 3 }) {
	return (
		<div className="empty-scores">
			<div className="es-board" aria-hidden="true">
				{Array.from({ length: rows }, (_, i) => (
					<div key={i} className="es-ghost">
						<span className="rk">
							#{String(i + 1).padStart(2, "0")}
						</span>
						<span className="pl">
							{i === 0 ? (
								<>
									<span className="es-cur">_</span>__
								</>
							) : (
								"___"
							)}
						</span>
						<span className="sc">000000</span>
					</div>
				))}
			</div>
			<p className="es-title pixel">SIN PUNTUACIONES</p>
			<p className="es-sub pixel">SÉ EL PRIMERO</p>
		</div>
	);
}
