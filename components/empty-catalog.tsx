/** Catálogo vacío: la máquina no pudo leer los cartuchos. Aviso para /juegos, Inicio y /salon. */
export function EmptyCatalog() {
	return (
		<div className="empty-catalog" role="status">
			<div className="ec-slots" aria-hidden="true">
				<span />
				<span />
				<span />
				<span />
			</div>
			<p className="ec-title pixel">CATÁLOGO NO DISPONIBLE</p>
			<p className="ec-sub">
				No pudimos cargar los juegos. Recarga la página en unos
				segundos.
			</p>
		</div>
	);
}
