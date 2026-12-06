import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import type { Database } from "./database.types";
// Rutas solo para invitados: con sesión activa se redirige a `/` antes de servir la página.
// (`/auth/confirm`, `/auth/callback` y `/auth/restablecer` quedan fuera a propósito: reciben
// enlaces de correo, el retorno de OAuth y la sesión de recuperación.)
const GUEST_ONLY_PATHS = ["/auth", "/auth/recuperar"];

// Refresca la sesión de Supabase en cada petición y redirige a `/` a los usuarios con sesión
// que pidan una ruta solo para invitados. No protege ninguna otra ruta.
export async function updateSession(request: NextRequest) {
	const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
	const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
	if (!url) {
		throw new Error(
			"Falta la variable de entorno NEXT_PUBLIC_SUPABASE_URL",
		);
	}
	if (!key) {
		throw new Error(
			"Falta la variable de entorno NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
		);
	}
	let supabaseResponse = NextResponse.next({ request });
	const supabase = createServerClient<Database>(url, key, {
		cookies: {
			getAll() {
				return request.cookies.getAll();
			},
			setAll(cookiesToSet) {
				cookiesToSet.forEach(({ name, value }) =>
					request.cookies.set(name, value),
				);
				supabaseResponse = NextResponse.next({ request });
				cookiesToSet.forEach(({ name, value, options }) =>
					supabaseResponse.cookies.set(name, value, options),
				);
			},
		},
	});
	// No ejecutar lógica entre createServerClient y getClaims(): dispara el
	// refresco del token y escribe las cookies actualizadas en la respuesta.
	const { data } = await supabase.auth.getClaims();
	const loggedIn = Boolean(data?.claims?.sub);
	if (loggedIn && GUEST_ONLY_PATHS.includes(request.nextUrl.pathname)) {
		const redirect = NextResponse.redirect(new URL("/", request.url));
		// Conserva las cookies de sesión recién refrescadas.
		supabaseResponse.cookies
			.getAll()
			.forEach((cookie) => redirect.cookies.set(cookie));
		return redirect;
	}
	return supabaseResponse;
}
