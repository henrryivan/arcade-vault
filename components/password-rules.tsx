import { PASSWORD_RULES } from "@/lib/auth";

/**
 * Lista de requisitos de la contraseña, marcada en vivo con `PASSWORD_RULES`
 * (misma fuente de verdad que la validación). `attempted` activa el estado de error
 * tras intentar enviar una contraseña inválida.
 */
export function PasswordRules({
	id,
	value,
	attempted,
}: {
	id: string;
	value: string;
	attempted: boolean;
}) {
	return (
		<ul
			className="pw-rules"
			id={id}
			aria-label="Requisitos de la contraseña"
		>
			{PASSWORD_RULES.map((rule) => {
				const met = rule.test(value);
				const state = met ? "ok" : attempted ? "bad" : "todo";
				return (
					<li key={rule.id} className={`pw-rule ${state}`}>
						<span className="pw-glyph" aria-hidden="true">
							{met ? "■" : "□"}
						</span>
						{rule.label}
						<span className="pw-state">
							{met ? " (cumplido)" : " (pendiente)"}
						</span>
					</li>
				);
			})}
		</ul>
	);
}
