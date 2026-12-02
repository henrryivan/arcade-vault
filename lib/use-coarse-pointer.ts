"use client";

import { useSyncExternalStore } from "react";

const QUERY = "(pointer: coarse)";

function subscribe(onChange: () => void) {
	const mql = window.matchMedia(QUERY);
	mql.addEventListener("change", onChange);
	return () => mql.removeEventListener("change", onChange);
}

const getSnapshot = () => window.matchMedia(QUERY).matches;

// En el servidor (y en la hidratación) devuelve false para evitar diferencias.
const getServerSnapshot = () => false;

export function useCoarsePointer() {
	return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
