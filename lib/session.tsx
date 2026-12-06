"use client";

import type { User as SupabaseUser } from "@supabase/supabase-js";
import {
	createContext,
	useCallback,
	useContext,
	useEffect,
	useMemo,
	useState,
	type ReactNode,
} from "react";
import { deriveDisplayName, readAvatarUrl } from "@/lib/auth";
import { createClient } from "@/lib/supabase/client";

export type User = {
	id: string; // auth.users.id (uuid)
	name: string; // user_metadata.name, MAYÚSCULAS, 3-20 caracteres
	email: string;
	avatarUrl: string | null; // foto del proveedor OAuth (https) o null
};

// Clave de la sesión mock anterior (SPEC 14): solo se borra, ya no se escribe.
const LEGACY_STORAGE_KEY = "av_user";

type SessionContextValue = {
	user: User | null; // null = invitado o sesión aún no resuelta
	signOut: () => Promise<void>;
};

const SessionContext = createContext<SessionContextValue | null>(null);

function toUser(u: SupabaseUser | null | undefined): User | null {
	if (!u) return null;
	return {
		id: u.id,
		name: deriveDisplayName({ user_metadata: u.user_metadata, email: u.email }),
		email: u.email ?? "",
		avatarUrl: readAvatarUrl(u.user_metadata),
	};
}

export function SessionProvider({ children }: { children: ReactNode }) {
	// Empieza en null para que el HTML del servidor y el primer render del
	// cliente coincidan; la sesión real se resuelve tras el montaje.
	const [user, setUser] = useState<User | null>(null);

	useEffect(() => {
		try {
			localStorage.removeItem(LEGACY_STORAGE_KEY);
		} catch {
			// localStorage bloqueado: nada que limpiar
		}

		const supabase = createClient();
		let active = true;

		// getUser() valida la sesión contra el servidor (getSession() solo lee la cookie).
		supabase.auth
			.getUser()
			.then(({ data }) => {
				if (active) setUser(toUser(data.user));
			})
			.catch(() => {
				if (active) setUser(null);
			});

		// Mantiene la UI sincronizada (login, logout, otras pestañas, refresco de token).
		// El callback no hace llamadas a Supabase: solo actualiza el estado.
		const { data: sub } = supabase.auth.onAuthStateChange(
			(_event, session) => {
				if (active) setUser(toUser(session?.user));
			},
		);

		return () => {
			active = false;
			sub.subscription.unsubscribe();
		};
	}, []);

	const signOut = useCallback(async () => {
		await createClient().auth.signOut();
		setUser(null);
	}, []);

	const value = useMemo(() => ({ user, signOut }), [user, signOut]);

	return (
		<SessionContext.Provider value={value}>
			{children}
		</SessionContext.Provider>
	);
}

export function useSession(): SessionContextValue {
	const ctx = useContext(SessionContext);
	if (!ctx) {
		throw new Error("useSession debe usarse dentro de <SessionProvider>");
	}
	return ctx;
}
