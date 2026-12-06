import { isValidInitials, normalizeInitials } from "@/lib/scores";

/** Longitud mínima de la contraseña (debe coincidir con la configuración de Supabase Auth). */
export const PASSWORD_MIN = 8;

/**
 * Mínimo 8 caracteres con minúscula, mayúscula, dígito y símbolo. La clase de símbolos replica la de
 * Supabase (`lower_upper_letters_digits_symbols`); no usar `[^A-Za-z0-9]`, que aceptaría espacios o
 * acentos que el servidor puede rechazar.
 */
export const PASSWORD_REGEX =
	/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[!@#$%^&*()_+\-=\[\]{};':"\\|<>?,./`~]).{8,}$/;

/** Requisitos individuales para la lista de la interfaz (misma fuente de verdad que la regex). */
export const PASSWORD_RULES = [
	{
		id: "length",
		label: `Mínimo ${PASSWORD_MIN} caracteres`,
		test: (p: string) => p.length >= PASSWORD_MIN,
	},
	{
		id: "lower",
		label: "Una minúscula",
		test: (p: string) => /[a-z]/.test(p),
	},
	{
		id: "upper",
		label: "Una mayúscula",
		test: (p: string) => /[A-Z]/.test(p),
	},
	{ id: "digit", label: "Un número", test: (p: string) => /\d/.test(p) },
	{
		id: "symbol",
		label: "Un símbolo",
		test: (p: string) => /[!@#$%^&*()_+\-=\[\]{};':"\\|<>?,./`~]/.test(p),
	},
] as const;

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
	weak_password: `La contraseña debe tener al menos ${PASSWORD_MIN} caracteres, con una minúscula, una mayúscula, un número y un símbolo.`,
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
	return typeof raw === "string" && PASSWORD_REGEX.test(raw);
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

/** Limpia un texto cualquiera para que cumpla (o se acerque a) las reglas del nombre de jugador. */
function cleanName(raw: string): string {
	return raw
		.normalize("NFD")
		.replace(/[\u0300-\u036f]/g, "") // acentos
		.toUpperCase()
		.replace(/[^A-Z0-9_-]+/g, " ") // emojis, símbolos, CJK...
		.replace(/\s+/g, " ")
		.trim()
		.slice(0, 20)
		.trim();
}

/**
 * Nombre de jugador propuesto para una cuenta. Siempre cumple las reglas (3-20, A-Z 0-9 espacio _ -).
 * Orden: `user_metadata.name` válido (registro con correo) -> metadatos del proveedor OAuth
 * (`name`, `full_name`, `user_name`, `preferred_username`) -> prefijo del correo -> "PLAYER".
 * Si el resultado tiene menos de 3 caracteres se completa con un sufijo numérico.
 * Es solo una propuesta: no se escribe en `user_metadata` ni autoriza nada.
 */
export function deriveDisplayName(user: {
	user_metadata?: unknown;
	email?: string | null;
}): string {
	const fromMeta = readUserName(user.user_metadata);
	if (fromMeta) return fromMeta;

	const meta =
		user.user_metadata && typeof user.user_metadata === "object"
			? (user.user_metadata as Record<string, unknown>)
			: {};
	const candidates = [
		meta.name,
		meta.full_name,
		meta.user_name,
		meta.preferred_username,
		(user.email ?? "").split("@")[0],
	];
	for (const c of candidates) {
		if (typeof c !== "string") continue;
		const cleaned = cleanName(c);
		if (cleaned.length === 0) continue;
		const padded =
			cleaned.length >= 3
				? cleaned
				: cleaned + "123".slice(0, 3 - cleaned.length);
		const result = validatePlayerName(padded);
		if (result.ok) return result.value;
	}
	return "PLAYER";
}

/**
 * URL de la foto de perfil que dejan Google (`picture`/`avatar_url`) y GitHub (`avatar_url`)
 * en `user_metadata`. Solo se acepta https (el usuario puede editar sus metadatos).
 */
export function readAvatarUrl(metadata: unknown): string | null {
	if (!metadata || typeof metadata !== "object") return null;
	const m = metadata as Record<string, unknown>;
	for (const raw of [m.avatar_url, m.picture]) {
		if (typeof raw !== "string" || raw.length > 500) continue;
		try {
			if (new URL(raw).protocol === "https:") return raw;
		} catch {
			// URL inválida: se prueba la siguiente
		}
	}
	return null;
}

/** Iniciales para el avatar: primera letra de las dos primeras palabras, o las dos primeras letras. */
export function initialsOf(name: string): string {
	const words = name.split(" ").filter(Boolean);
	if (words.length >= 2) return (words[0][0] + words[1][0]).toUpperCase();
	return (words[0] ?? "?").slice(0, 2).toUpperCase();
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
