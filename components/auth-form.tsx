"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import {
	AUTH_MESSAGES,
	mapAuthError,
	validateEmail,
	validatePassword,
	validatePlayerName,
	type AuthErrorCode,
} from "@/lib/auth";
import { AuthHeader } from "@/components/auth-header";
import { PasswordRules } from "@/components/password-rules";
import { useSession } from "@/lib/session";
import { createClient } from "@/lib/supabase/client";

const RESEND_COOLDOWN_S = 60;

type OAuthProvider = "google" | "github";

// Avisos por ?error= que dejan las rutas /auth/confirm y /auth/callback.
function initialError(code: string | null): string | null {
	if (code === "enlace_invalido") {
		return "El enlace no es válido o ya caducó. Ábrelo en el mismo navegador donde lo pediste, o solicita uno nuevo.";
	}
	if (code === "oauth") {
		return "No se pudo iniciar sesión con el proveedor. Inténtalo de nuevo o entra con tu correo.";
	}
	return null;
}

type Tab = "in" | "up";

export function AuthForm() {
	const router = useRouter();
	const params = useSearchParams();
	const { user: session } = useSession();
	const [tab, setTab] = useState<Tab>("in");
	const [name, setName] = useState("");
	const [email, setEmail] = useState("");
	const [pass, setPass] = useState("");
	// Se intentó enviar el registro con una contraseña que no cumple los requisitos.
	const [passAttempt, setPassAttempt] = useState(false);
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState<string | null>(
		initialError(params.get("error")),
	);
	// Correo al que se envió el enlace de confirmación (activa la vista «revisa tu correo»).
	const [sentTo, setSentTo] = useState<string | null>(null);
	const [cooldown, setCooldown] = useState(0);
	const [resendMsg, setResendMsg] = useState<string | null>(null);
	// Login con correo sin confirmar: se ofrece reenviar el enlace.
	const [unconfirmed, setUnconfirmed] = useState(false);

	// Con sesión activa no hay nada que hacer aquí.
	useEffect(() => {
		if (session) router.replace("/");
	}, [session, router]);

	// Cuenta atrás del reenvío.
	useEffect(() => {
		if (cooldown <= 0) return;
		const id = window.setTimeout(() => setCooldown((c) => c - 1), 1000);
		return () => window.clearTimeout(id);
	}, [cooldown]);

	const switchTab = (next: Tab) => {
		setTab(next);
		setError(null);
		setPassAttempt(false);
		setUnconfirmed(false);
	};

	const fail = (code: AuthErrorCode) => setError(AUTH_MESSAGES[code]);

	const submit = async (e: FormEvent<HTMLFormElement>) => {
		e.preventDefault();
		if (busy) return;
		setError(null);
		setUnconfirmed(false);

		const mail = email.trim().toLowerCase();
		if (!validateEmail(mail)) return setError("Escribe un correo válido.");

		if (tab === "up") {
			const player = validatePlayerName(name);
			if (!player.ok) {
				return setError(
					"El nombre debe tener de 3 a 20 caracteres: letras sin acento, números, espacio, _ o -.",
				);
			}
			if (!validatePassword(pass)) {
				setPassAttempt(true);
				return fail("weak_password");
			}

			setBusy(true);
			try {
				const { data, error: err } = await createClient().auth.signUp({
					email: mail,
					password: pass,
					options: {
						data: { name: player.value },
						emailRedirectTo: `${window.location.origin}/auth/confirm`,
					},
				});
				if (err) return fail(mapAuthError(err));
				// Con la confirmación desactivada el alta ya trae sesión.
				if (data.session) return router.replace("/");
				setSentTo(mail);
				setCooldown(RESEND_COOLDOWN_S);
				setResendMsg(null);
			} catch {
				fail("network");
			} finally {
				setBusy(false);
			}
			return;
		}

		if (!pass) return setError("Escribe tu contraseña.");
		setBusy(true);
		try {
			const { error: err } = await createClient().auth.signInWithPassword(
				{
					email: mail,
					password: pass,
				},
			);
			if (err) {
				const code = mapAuthError(err);
				if (code === "email_not_confirmed") setUnconfirmed(true);
				return fail(code);
			}
			router.replace("/");
		} catch {
			fail("network");
		} finally {
			setBusy(false);
		}
	};

	// Redirige al proveedor; al volver, /auth/callback crea la sesión.
	const oauth = async (provider: OAuthProvider) => {
		if (busy) return;
		setError(null);
		setBusy(true);
		try {
			const { error: err } = await createClient().auth.signInWithOAuth({
				provider,
				options: { redirectTo: `${window.location.origin}/auth/callback` },
			});
			if (err) {
				setError(initialError("oauth"));
				setBusy(false);
			}
			// Sin error el navegador está saliendo hacia el proveedor: `busy` se mantiene.
		} catch {
			fail("network");
			setBusy(false);
		}
	};

	const resend = async (target: string) => {
		if (busy || cooldown > 0) return;
		setBusy(true);
		setResendMsg(null);
		try {
			const { error: err } = await createClient().auth.resend({
				type: "signup",
				email: target,
				options: {
					emailRedirectTo: `${window.location.origin}/auth/confirm`,
				},
			});
			if (err) {
				setResendMsg(AUTH_MESSAGES[mapAuthError(err)]);
			} else {
				setResendMsg(
					"Enlace reenviado. Revisa también la carpeta de spam.",
				);
				setCooldown(RESEND_COOLDOWN_S);
			}
		} catch {
			setResendMsg(AUTH_MESSAGES.network);
		} finally {
			setBusy(false);
		}
	};

	const header = <AuthHeader />;

	// Con sesión no se pinta el formulario (el proxy ya redirige en carga dura).
	if (session) return null;

	if (sentTo) {
		return (
			<div className="av-auth-wrap fade-in">
				<div className="auth-card">
					{header}
					<div className="auth-notice" role="status">
						<h3 className="neon-green">REVISA TU CORREO</h3>
						<p>
							Enviamos un enlace de confirmación a{" "}
							<strong>{sentTo}</strong>. Ábrelo en este mismo
							navegador para activar tu cuenta.
						</p>
						<p className="auth-hint">
							¿No llega nada? Mira en spam. Los correos pueden
							tardar un minuto.
						</p>
					</div>
					{resendMsg && (
						<p className="auth-msg" role="status">
							{resendMsg}
						</p>
					)}
					<button
						type="button"
						className="btn lg"
						style={{ width: "100%", marginTop: 8 }}
						disabled={busy || cooldown > 0}
						onClick={() => void resend(sentTo)}
					>
						{cooldown > 0
							? `REENVIAR ENLACE (${cooldown} s)`
							: "REENVIAR ENLACE"}
					</button>
					<button
						type="button"
						className="btn ghost"
						style={{ width: "100%", marginTop: 10 }}
						onClick={() => {
							setSentTo(null);
							setTab("in");
						}}
					>
						USAR OTRO CORREO
					</button>
				</div>
			</div>
		);
	}

	return (
		<div className="av-auth-wrap fade-in">
			<div className="auth-card">
				{header}

				<div className="auth-tabs">
					<button
						type="button"
						className={tab === "in" ? "on" : ""}
						aria-pressed={tab === "in"}
						onClick={() => switchTab("in")}
					>
						INICIAR SESIÓN
					</button>
					<button
						type="button"
						className={tab === "up" ? "on" : ""}
						aria-pressed={tab === "up"}
						onClick={() => switchTab("up")}
					>
						CREAR CUENTA
					</button>
				</div>

				<form onSubmit={(e) => void submit(e)} noValidate>
					{tab === "up" && (
						<div className="field slide-in">
							<label htmlFor="auth-name">Nombre de jugador</label>
							<input
								id="auth-name"
								value={name}
								onChange={(e) => setName(e.target.value)}
								placeholder="px_kai"
								maxLength={20}
								autoComplete="nickname"
							/>
						</div>
					)}
					<div className="field">
						<label htmlFor="auth-email">Correo electrónico</label>
						<input
							id="auth-email"
							type="email"
							value={email}
							onChange={(e) => setEmail(e.target.value)}
							placeholder="jugador@vault.gg"
							autoComplete="email"
						/>
					</div>
					<div className="field">
						<label htmlFor="auth-pass">Contraseña</label>
						<input
							id="auth-pass"
							type="password"
							value={pass}
							onChange={(e) => {
								const next = e.target.value;
								setPass(next);
								// Quita el aviso de contraseña débil en cuanto deja de serlo.
								if (
									error === AUTH_MESSAGES.weak_password &&
									validatePassword(next)
								)
									setError(null);
							}}
							placeholder="••••••••"
							aria-invalid={
								tab === "up" && passAttempt && !validatePassword(pass)
							}
							aria-describedby={tab === "up" ? "auth-pass-rules" : undefined}
							autoComplete={
								tab === "in"
									? "current-password"
									: "new-password"
							}
						/>
						{tab === "up" && (
							<PasswordRules
								id="auth-pass-rules"
								value={pass}
								attempted={passAttempt}
							/>
						)}
					</div>

					{error && (
						<p className="auth-msg err" role="alert">
							{error}
						</p>
					)}
					{unconfirmed && (
						<>
							{resendMsg && (
								<p className="auth-msg" role="status">
									{resendMsg}
								</p>
							)}
							<button
								type="button"
								className="btn ghost"
								style={{ width: "100%", marginBottom: 8 }}
								disabled={busy || cooldown > 0}
								onClick={() =>
									void resend(email.trim().toLowerCase())
								}
							>
								{cooldown > 0
									? `REENVIAR ENLACE (${cooldown} s)`
									: "REENVIAR ENLACE DE CONFIRMACIÓN"}
							</button>
						</>
					)}

					<button
						className="btn lg"
						type="submit"
						disabled={busy}
						style={{ width: "100%", marginTop: 8 }}
					>
						{busy
							? "UN MOMENTO…"
							: tab === "in"
								? "ENTRAR AL VAULT"
								: "CREAR CUENTA"}
					</button>
				</form>

				{tab === "in" && (
					<div className="auth-forgot">
						<Link href="/auth/recuperar">
							¿Olvidaste tu contraseña?
						</Link>
					</div>
				)}

				<button
					type="button"
					className="btn ghost"
					style={{ width: "100%", marginTop: 10 }}
					onClick={() => router.push("/")}
				>
					JUGAR COMO INVITADO
				</button>

				<div className="auth-divider">O CONTINÚA CON</div>
				<div className="social">
					<button
						className="btn ghost"
						type="button"
						disabled={busy}
						onClick={() => void oauth("google")}
					>
						◆&nbsp; GOOGLE
					</button>
					<button
						className="btn ghost"
						type="button"
						disabled={busy}
						onClick={() => void oauth("github")}
					>
						▣&nbsp; GITHUB
					</button>
				</div>

				<div
					style={{
						marginTop: 18,
						textAlign: "center",
						fontSize: 11,
						color: "var(--ink-faint)",
						letterSpacing: "0.1em",
					}}
				>
					AL ENTRAR ACEPTAS LOS TÉRMINOS DEL SALÓN ARCADE
				</div>
			</div>
		</div>
	);
}
