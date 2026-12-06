"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { AuthHeader } from "@/components/auth-header";
import { AUTH_MESSAGES, mapAuthError, validateEmail } from "@/lib/auth";
import { useSession } from "@/lib/session";
import { createClient } from "@/lib/supabase/client";

const COOLDOWN_S = 60;

export function RecoverForm() {
	const router = useRouter();
	const { user: session } = useSession();
	const [email, setEmail] = useState("");
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState<string | null>(null);
	// Correo al que se pidió el enlace; activa el mensaje de confirmación.
	const [sentTo, setSentTo] = useState<string | null>(null);
	const [cooldown, setCooldown] = useState(0);

	// Respaldo del proxy: si la sesión aparece en el cliente, fuera de esta pantalla.
	useEffect(() => {
		if (session) router.replace("/");
	}, [session, router]);

	useEffect(() => {
		if (cooldown <= 0) return;
		const id = window.setTimeout(() => setCooldown((c) => c - 1), 1000);
		return () => window.clearTimeout(id);
	}, [cooldown]);

	const send = async (target: string) => {
		setBusy(true);
		setError(null);
		try {
			const { error: err } =
				await createClient().auth.resetPasswordForEmail(target, {
					redirectTo: `${window.location.origin}/auth/confirm?next=/auth/restablecer`,
				});
			if (err) {
				const code = mapAuthError(err);
				// Solo se informan límites y fallos de red; cualquier otro error se oculta
				// para no revelar si el correo tiene cuenta.
				if (code === "rate_limited" || code === "network") {
					setError(AUTH_MESSAGES[code]);
					return;
				}
			}
			setSentTo(target);
			setCooldown(COOLDOWN_S);
		} catch {
			setError(AUTH_MESSAGES.network);
		} finally {
			setBusy(false);
		}
	};

	const submit = (e: FormEvent<HTMLFormElement>) => {
		e.preventDefault();
		if (busy) return;
		const mail = email.trim().toLowerCase();
		if (!validateEmail(mail)) return setError("Escribe un correo válido.");
		void send(mail);
	};

	if (session) return null;

	return (
		<div className="av-auth-wrap fade-in">
			<div className="auth-card">
				<AuthHeader subtitle="RECUPERAR CONTRASEÑA" />

				{sentTo ? (
					<>
						<div className="auth-notice" role="status">
							<h3 className="neon-green">REVISA TU CORREO</h3>
							<p>
								Si <strong>{sentTo}</strong> tiene una cuenta,
								te enviamos un enlace para elegir una contraseña
								nueva. Ábrelo en este mismo navegador.
							</p>
							<p className="auth-hint">
								¿No llega nada? Mira en spam. Puede tardar un
								minuto.
							</p>
						</div>
						{error && (
							<p className="auth-msg err" role="alert">
								{error}
							</p>
						)}
						<button
							type="button"
							className="btn lg"
							style={{ width: "100%", marginTop: 8 }}
							disabled={busy || cooldown > 0}
							onClick={() => void send(sentTo)}
						>
							{cooldown > 0
								? `REENVIAR ENLACE (${cooldown} s)`
								: "REENVIAR ENLACE"}
						</button>
					</>
				) : (
					<form onSubmit={submit} noValidate>
						<p className="auth-intro">
							Escribe el correo de tu cuenta y te enviamos un
							enlace para elegir una contraseña nueva.
						</p>
						<div className="field">
							<label htmlFor="rec-email">
								Correo electrónico
							</label>
							<input
								id="rec-email"
								type="email"
								value={email}
								onChange={(e) => setEmail(e.target.value)}
								placeholder="jugador@vault.gg"
								autoComplete="email"
							/>
						</div>
						{error && (
							<p className="auth-msg err" role="alert">
								{error}
							</p>
						)}
						<button
							className="btn lg"
							type="submit"
							disabled={busy}
							style={{ width: "100%", marginTop: 8 }}
						>
							{busy ? "UN MOMENTO…" : "ENVIAR ENLACE"}
						</button>
					</form>
				)}

				<div className="auth-forgot">
					<Link href="/auth">Volver a iniciar sesión</Link>
				</div>
			</div>
		</div>
	);
}
