"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { AuthHeader } from "@/components/auth-header";
import {
	AUTH_MESSAGES,
	PASSWORD_MIN,
	mapAuthError,
	validatePassword,
} from "@/lib/auth";
import { createClient } from "@/lib/supabase/client";

type Phase = "checking" | "ready" | "done";

export function ResetPasswordForm() {
	const router = useRouter();
	const [phase, setPhase] = useState<Phase>("checking");
	const [pass, setPass] = useState("");
	const [confirm, setConfirm] = useState("");
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState<string | null>(null);

	// Esta pantalla solo sirve con la sesión que crea el enlace del correo.
	useEffect(() => {
		let active = true;
		createClient()
			.auth.getUser()
			.then(({ data }) => {
				if (!active) return;
				if (data.user) setPhase("ready");
				else router.replace("/auth/recuperar");
			})
			.catch(() => {
				if (active) router.replace("/auth/recuperar");
			});
		return () => {
			active = false;
		};
	}, [router]);

	// Tras el éxito, vuelve al inicio con la sesión ya iniciada.
	useEffect(() => {
		if (phase !== "done") return;
		const id = window.setTimeout(() => router.replace("/"), 2500);
		return () => window.clearTimeout(id);
	}, [phase, router]);

	const submit = async (e: FormEvent<HTMLFormElement>) => {
		e.preventDefault();
		if (busy) return;
		setError(null);
		if (!validatePassword(pass))
			return setError(AUTH_MESSAGES.weak_password);
		if (pass !== confirm) return setError("Las contraseñas no coinciden.");

		setBusy(true);
		try {
			const { error: err } = await createClient().auth.updateUser({
				password: pass,
			});
			if (err) {
				setError(
					err.code === "same_password"
						? "Elige una contraseña distinta de la actual."
						: AUTH_MESSAGES[mapAuthError(err)],
				);
				return;
			}
			setPhase("done");
		} catch {
			setError(AUTH_MESSAGES.network);
		} finally {
			setBusy(false);
		}
	};

	return (
		<div className="av-auth-wrap fade-in">
			<div className="auth-card">
				<AuthHeader subtitle="NUEVA CONTRASEÑA" />

				{phase === "checking" && (
					<p className="auth-intro" role="status">
						Comprobando el enlace…
					</p>
				)}

				{phase === "done" && (
					<>
						<div className="auth-notice" role="status">
							<h3 className="neon-green">
								CONTRASEÑA ACTUALIZADA
							</h3>
							<p>
								Ya puedes jugar con tu cuenta. Te llevamos al
								inicio.
							</p>
						</div>
						<button
							type="button"
							className="btn lg"
							style={{ width: "100%", marginTop: 8 }}
							onClick={() => router.replace("/")}
						>
							IR AL VAULT
						</button>
					</>
				)}

				{phase === "ready" && (
					<form onSubmit={(e) => void submit(e)} noValidate>
						<div className="field">
							<label htmlFor="new-pass">Contraseña nueva</label>
							<input
								id="new-pass"
								type="password"
								value={pass}
								onChange={(e) => setPass(e.target.value)}
								placeholder="••••••••"
								autoComplete="new-password"
							/>
							<span className="auth-hint">
								Mínimo {PASSWORD_MIN} caracteres.
							</span>
						</div>
						<div className="field">
							<label htmlFor="new-pass2">
								Repite la contraseña
							</label>
							<input
								id="new-pass2"
								type="password"
								value={confirm}
								onChange={(e) => setConfirm(e.target.value)}
								placeholder="••••••••"
								autoComplete="new-password"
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
							{busy ? "UN MOMENTO…" : "GUARDAR CONTRASEÑA"}
						</button>
					</form>
				)}

				{phase !== "done" && (
					<div className="auth-forgot">
						<Link href="/auth">Volver a iniciar sesión</Link>
					</div>
				)}
			</div>
		</div>
	);
}
