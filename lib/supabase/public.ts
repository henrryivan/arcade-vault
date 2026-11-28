import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import type { Database } from "./database.types";

// Cliente sin cookies ni sesión, solo para lecturas públicas (RLS: select para anon).
// Es seguro llamarlo dentro de funciones con "use cache" porque no lee request-time APIs.
// Solo servidor. Usa la clave publishable; nunca una secret/service_role.
export function createPublicClient() {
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
	return createSupabaseClient<Database>(url, key, {
		auth: { persistSession: false, autoRefreshToken: false },
	});
}
