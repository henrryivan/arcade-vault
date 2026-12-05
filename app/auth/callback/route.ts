import { NextResponse, type NextRequest } from "next/server";
import { safeNextPath } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

/**
 * Destino del inicio de sesión con Google o GitHub (flujo PKCE).
 * Supabase vuelve aquí con `?code=...`; se intercambia por la sesión y se redirige.
 * Si el usuario cancela el consentimiento (`?error=access_denied`), falta el `code` o el
 * intercambio falla, se vuelve a /auth?error=oauth sin crear sesión.
 * `next` solo admite rutas internas.
 */
export async function GET(request: NextRequest) {
	const params = request.nextUrl.searchParams;
	const code = params.get("code");

	const redirectTo = (path: string) =>
		NextResponse.redirect(new URL(path, request.url), 303);
	const fail = () => redirectTo("/auth?error=oauth");

	// El proveedor devuelve `error` (p. ej. access_denied) si se cancela o falla.
	if (params.get("error") || !code) return fail();

	try {
		const supabase = await createClient();
		const { error } = await supabase.auth.exchangeCodeForSession(code);
		if (error) return fail();
	} catch (err) {
		console.error("[auth] /auth/callback falló:", err);
		return fail();
	}

	return redirectTo(safeNextPath(params.get("next")));
}
