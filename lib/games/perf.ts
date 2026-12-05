// Medidor de frame time (SPEC 13). Solo activo con `?perf=1` y, en producción,
// únicamente si se compiló con NEXT_PUBLIC_PERF=1. Inactivo: `createFrameMeter`
// devuelve null y no se asigna memoria ni se escribe en consola.

export interface FrameReport {
	frames: number;
	fpsMedian: number;
	fpsMin: number;
	updateMsP95: number;
	drawMsP95: number;
}

export interface FrameMeter {
	beginFrame(rafTimestamp: number): void; // registra el delta entre frames
	markUpdate(ms: number): void;
	markDraw(ms: number): void;
	report(): FrameReport; // mediana, p95 y mínimo de FPS en la ventana
	destroy(): void;
}

declare global {
	interface Window {
		__arcadePerf?: Record<string, FrameReport>;
	}
}

const WINDOW_MS = 60_000; // ventana de medición
const CAPACITY = 12_000; // 60 s a 200 Hz
const REPORT_EVERY_MS = 5_000;
const PAUSE_GAP_MS = 250; // un hueco mayor es una pausa/pestaña oculta, no un frame lento

function isActive(): boolean {
	if (typeof window === "undefined") return false;
	const allowed =
		process.env.NODE_ENV !== "production" ||
		process.env.NEXT_PUBLIC_PERF === "1";
	return allowed && new URLSearchParams(window.location.search).has("perf");
}

function percentile(sorted: Float64Array, count: number, p: number): number {
	if (count === 0) return 0;
	const idx = Math.min(count - 1, Math.max(0, Math.ceil(p * count) - 1));
	return sorted[idx];
}

export function createFrameMeter(label: string): FrameMeter | null {
	if (!isActive()) return null;

	// Buffers circulares preasignados: el registro por frame no asigna memoria.
	const stamps = new Float64Array(CAPACITY); // instante de cada frame (rAF)
	const deltas = new Float64Array(CAPACITY); // ms desde el frame anterior
	const updates = new Float64Array(CAPACITY);
	const draws = new Float64Array(CAPACITY);
	let head = 0;
	let count = 0;
	let lastTs: number | null = null;
	let lastReportAt = 0;
	let destroyed = false;
	let sampled = false; // el frame en curso registró muestra (no fue un hueco de pausa)

	const beginFrame = (ts: number) => {
		if (destroyed) return;
		sampled = lastTs !== null && ts - lastTs <= PAUSE_GAP_MS;
		if (sampled && lastTs !== null) {
			deltas[head] = ts - lastTs;
			stamps[head] = ts;
			head = (head + 1) % CAPACITY;
			count = Math.min(count + 1, CAPACITY);
		}
		lastTs = ts;
		if (ts - lastReportAt >= REPORT_EVERY_MS && count > 0) {
			lastReportAt = ts;
			const r = report();
			(window.__arcadePerf ??= {})[label] = r;
			console.info(`[perf:${label}]`, r);
		}
	};

	// update y draw se marcan después de beginFrame del mismo frame: ocupan la
	// posición anterior a `head`.
	const mark = (buf: Float64Array, ms: number) => {
		if (destroyed || !sampled) return;
		buf[(head - 1 + CAPACITY) % CAPACITY] = ms;
	};

	const report = (): FrameReport => {
		// Solo las muestras de la última ventana.
		const newest = lastTs ?? 0;
		const fps = new Float64Array(count);
		const upd = new Float64Array(count);
		const drw = new Float64Array(count);
		let n = 0;
		for (let i = 0; i < count; i++) {
			const idx = (head - 1 - i + CAPACITY * 2) % CAPACITY;
			if (newest - stamps[idx] > WINDOW_MS) break;
			if (deltas[idx] <= 0) continue;
			fps[n] = 1000 / deltas[idx];
			upd[n] = updates[idx];
			drw[n] = draws[idx];
			n++;
		}
		const fpsSorted = fps.subarray(0, n).sort();
		const updSorted = upd.subarray(0, n).sort();
		const drwSorted = drw.subarray(0, n).sort();
		return {
			frames: n,
			fpsMedian: round(percentile(fpsSorted, n, 0.5)),
			fpsMin: round(n ? fpsSorted[0] : 0),
			updateMsP95: round(percentile(updSorted, n, 0.95)),
			drawMsP95: round(percentile(drwSorted, n, 0.95)),
		};
	};

	return {
		beginFrame,
		markUpdate: (ms) => mark(updates, ms),
		markDraw: (ms) => mark(draws, ms),
		report,
		destroy: () => {
			destroyed = true;
		},
	};
}

function round(n: number): number {
	return Math.round(n * 100) / 100;
}
