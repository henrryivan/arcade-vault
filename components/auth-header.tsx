/** Cabecera común de las tarjetas de acceso (`/auth`, recuperar y restablecer contraseña). */
export function AuthHeader({
	subtitle = "ACCESO AL SISTEMA · v2.6",
}: {
	subtitle?: string;
}) {
	return (
		<div className="auth-header">
			<div className="mark"></div>
			<h2 className="neon-cyan">ARCADE VAULT</h2>
			<div
				className="mono"
				style={{
					fontSize: 11,
					color: "var(--ink-faint)",
					letterSpacing: "0.16em",
					marginTop: 6,
				}}
			>
				{subtitle}
			</div>
		</div>
	);
}
