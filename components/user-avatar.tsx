"use client";

import { useState } from "react";
import { initialsOf } from "@/lib/auth";

/**
 * Avatar circular: la foto del proveedor OAuth o, si no hay foto (o no carga), las iniciales
 * del nombre sobre el degradado neón del navbar. Decorativo: el nombre va al lado.
 */
export function UserAvatar({
	name,
	avatarUrl,
}: {
	name: string;
	avatarUrl: string | null;
}) {
	// Guarda la URL que falló, para volver a intentarlo si la cuenta cambia de foto.
	const [failed, setFailed] = useState<string | null>(null);
	const showPhoto = avatarUrl !== null && failed !== avatarUrl;

	return (
		<span className="av-avatar" aria-hidden="true">
			{showPhoto ? (
				// Foto de dominios externos (Google, GitHub): <img> simple, sin optimizador de Next.
				// eslint-disable-next-line @next/next/no-img-element
				<img
					src={avatarUrl}
					alt=""
					referrerPolicy="no-referrer"
					onError={() => setFailed(avatarUrl)}
				/>
			) : (
				initialsOf(name)
			)}
		</span>
	);
}
