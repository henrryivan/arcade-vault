import { isValidInitials, normalizeInitials } from "@/lib/scores";

/** Longitud mínima de la contraseña (debe coincidir con la configuración de Supabase Auth). */
export const PASSWORD_MIN = 8;

export type AuthErrorCode =
	| "invalid_credentials"
	| "email_not_confirmed"
	| "email_taken_or_invalid" // genérico: no revela si el correo existe
	| "weak_password"
	| "rate_limited"
	| "network"
	| "unknown";

/** Mensajes en español, en un único lugar. */
export const AUTH_MESSAGES: Record<AuthErrorCode, string> = {
	invalid_credentials: "Correo o contraseña incorrectos.",
	email_not_confirmed: "Tu correo aún no está confirmado. Revisa tu bandeja.",
	email_taken_or_invalid:
		"No se pudo crear la cuenta con esos datos. Revisa el correo o prueba a iniciar sesión.",
	weak_password: `La contraseña debe tener al menos ${PASSWORD_MIN} caracteres.`,
	rate_limited:
		"Demasiados intentos. Espera un momento e inténtalo de nuevo.",
	network: "Sin conexión con el servidor. Inténtalo de nuevo.",
	unknown: "Algo salió mal. Inténtalo de nuevo.",
};

/**
 * Valida el nombre de jugador con las reglas de `lib/scores.ts` (3-20, A-Z 0-9 espacio _ -).
 * Devuelve el valor normalizado (MAYÚSCULAS, espacios colapsados).
 */
export function validatePlayerName(
	raw: string,
): { ok: true; value: string } | { ok: false } {
	const value = normalizeInitials(raw);
	return isValidInitials(value) ? { ok: true, value } : { ok: false };
}

export function validatePassword(raw: string): boolean {
	return typeof raw === "string" && raw.length >= PASSWORD_MIN;
}

/** Validación ligera de formato; la comprobación real la hace Supabase. */
export function validateEmail(raw: string): boolean {
	return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(raw.trim());
}

/** Convierte un error de Supabase Auth en un código propio, sin filtrar detalles al usuario. */
export function mapAuthError(error: {
	code?: string;
	status?: number;
	message: string;
}): AuthErrorCode {
	switch (error.code) {
		case "invalid_credentials":
			return "invalid_credentials";
		case "email_not_confirmed":
			return "email_not_confirmed";
		case "weak_password":
			return "weak_password";
		case "over_request_rate_limit":
		case "over_email_send_rate_limit":
		case "over_sms_send_rate_limit":
			return "rate_limited";
		case "user_already_exists":
		case "email_exists":
		case "email_address_invalid":
		case "validation_failed":
		case "signup_disabled":
			return "email_taken_or_invalid";
	}
	if (error.status === 429) return "rate_limited";
	// Los fallos de red del SDK llegan con status 0 o sin status.
	if (error.status === 0 || /fetch|network/i.test(error.message)) {
		return "network";
	}
	return "unknown";
}

/**
 * Nombre seguro para mostrar: lee `user_metadata.name` (editable por el propio usuario)
 * y lo revalida. Si no cumple las reglas, devuelve null. Nunca se usa para autorizar.
 */
export function readUserName(metadata: unknown): string | null {
	if (!metadata || typeof metadata !== "object") return null;
	const name = (metadata as { name?: unknown }).name;
	if (typeof name !== "string") return null;
	const result = validatePlayerName(name);
	return result.ok ? result.value : null;
}

/**
 * Nombre para mostrar de una cuenta: `user_metadata.name` si es válido; si falta o
 * no cumple las reglas (cuenta creada fuera del registro), se deriva del correo.
 */
export function displayNameFor(
	metadata: unknown,
	email: string | null | undefined,
): string {
	const fromMeta = readUserName(metadata);
	if (fromMeta) return fromMeta;
	const base = normalizeInitials((email ?? "").split("@")[0])
		.replace(/[^A-Z0-9_ -]/g, "")
		.slice(0, 20)
		.trim();
	const result = validatePlayerName(base);
	return result.ok ? result.value : "PLAYER";
}

/** Acepta solo rutas internas ("/x"), no "//host" ni URLs absolutas ni "/\host". */
export function safeNextPath(next: string | null | undefined): string {
	if (
		typeof next === "string" &&
		next.startsWith("/") &&
		!next.startsWith("//") &&
		!next.startsWith("/\\")
	) {
		return next;
	}
	return "/";
}
