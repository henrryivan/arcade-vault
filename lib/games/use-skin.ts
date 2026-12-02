"use client";

import { useCallback, useSyncExternalStore } from "react";
import { DEFAULT_SKIN, isSkinId, skinStorageKey, type SkinId } from "./skins";

// Respaldo en memoria si localStorage está bloqueado.
const memory = new Map<string, SkinId>();
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
	listeners.add(listener);
	return () => {
		listeners.delete(listener);
	};
}

function readSkin(gameId: string): SkinId {
	const inMemory = memory.get(gameId);
	if (inMemory) return inMemory;
	try {
		const stored = localStorage.getItem(skinStorageKey(gameId));
		return isSkinId(stored) ? stored : DEFAULT_SKIN;
	} catch {
		return DEFAULT_SKIN;
	}
}

const serverSkin = () => DEFAULT_SKIN;

// Skin elegido para un juego. En el servidor y durante la hidratación vale
// DEFAULT_SKIN; tras montar se lee localStorage (sin mismatch de hidratación).
export function useSkin(gameId: string): [SkinId, (skin: SkinId) => void] {
	const skin = useSyncExternalStore(
		subscribe,
		() => readSkin(gameId),
		serverSkin,
	);
	const setSkin = useCallback(
		(next: SkinId) => {
			memory.set(gameId, next);
			try {
				localStorage.setItem(skinStorageKey(gameId), next);
			} catch {
				// Sin localStorage: la elección vive solo en memoria.
			}
			listeners.forEach((l) => l());
		},
		[gameId],
	);
	return [skin, setSkin];
}
