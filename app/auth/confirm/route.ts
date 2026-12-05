import type { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { safeNextPath } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

// Tipos de enlace que esta ruta acepta con token_hash.
const OTP_TYPES: readonly EmailOtpType[] = ["email", "signup", "recovery"];

/**
 * Destino de los enlaces de los correos de Auth (confirmación de alta y recuperación).
 *  - ?code=...            → flujo PKCE (plantillas por defecto): exchangeCodeForSession.
 *  - ?token_hash=&type=   → plantillas editadas (SMTP propio): verifyOtp.
 * `next` solo admite rutas internas. Cualquier fallo redirige a /auth?error=enlace_invalido.
 */
export async function GET(request: NextRequest) {
	const params = request.nextUrl.searchParams;
	const code = params.get("code");
	const tokenHash = params.get("token_hash");
	const type = params.get("type");

	const redirectTo = (path: string) =>
		NextResponse.redirect(new URL(path, request.url), 303);
	const fail = () => redirectTo("/auth?error=enlace_invalido");

	try {
		const supabase = await createClient();

		if (code) {
			const { error } = await supabase.auth.exchangeCodeForSession(code);
			if (error) return fail();
		} else if (tokenHash && type) {
			if (!OTP_TYPES.includes(type as EmailOtpType)) return fail();
			const { error } = await supabase.auth.verifyOtp({
				type: type as EmailOtpType,
				token_hash: tokenHash,
			});
			if (error) return fail();
		} else {
			return fail();
		}
	} catch (err) {
		console.error("[auth] /auth/confirm falló:", err);
		return fail();
	}

	// Recuperación por token_hash: destino por defecto si no viene `next`.
	const fallback = type === "recovery" ? "/auth/restablecer" : "/";
	return redirectTo(safeNextPath(params.get("next") ?? fallback));
}
