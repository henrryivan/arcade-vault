import type { SkinId, SkinSwatches } from "@/lib/games/skins";

export type FroggerPalette = {
	goalsBg: string;
	goalsBush: string;
	mouthBg: string;
	mouthBorder: string;
	riverBg: string;
	riverWave: string;
	safeBg: string;
	safeStripe: string;
	roadBg: string;
	roadLine: string;
	cars: readonly string[]; // color por `variant` del coche
	carWindow: string;
	wheel: string;
	headlight: string;
	truckCargo: string;
	truckCargoEdge: string;
	truckCab: string;
	log: string;
	logEdge: string;
	logGrain: string;
	turtle: string;
	turtleShell: string;
	turtleSubmerged: string;
	frog: string;
	frogDark: string;
	frogEye: string;
	frogPupil: string;
	hudText: string;
	hudShadow: string;
	timeOk: string;
	timeWarn: string;
	timeLow: string;
	timeTrack: string;
	glow: number; // shadowBlur de vehículos, troncos, tortugas y rana (0 = sin brillo)
};

export const FROGGER_SKINS: Record<SkinId, FroggerPalette> = {
	// Colores originales exactos (antes COLORS en render.ts).
	classic: {
		goalsBg: "#0b2a12",
		goalsBush: "#14501f",
		mouthBg: "#04140a",
		mouthBorder: "#e8c13a",
		riverBg: "#0a1c46",
		riverWave: "rgba(120, 170, 255, 0.14)",
		safeBg: "#143a1c",
		safeStripe: "#1d5a2a",
		roadBg: "#0c0c10",
		roadLine: "rgba(255, 255, 255, 0.28)",
		cars: ["#ff4d4d", "#ffd23f", "#3fb8ff"],
		carWindow: "#0a0a12",
		wheel: "#050507",
		headlight: "#fff6b0",
		truckCargo: "#8a93a6",
		truckCargoEdge: "#5a6272",
		truckCab: "#ff8a3d",
		log: "#8b5a2b",
		logEdge: "#5e3b18",
		logGrain: "rgba(40, 20, 5, 0.55)",
		turtle: "#2fd36b",
		turtleShell: "#17803f",
		turtleSubmerged: "rgba(47, 211, 107, 0.28)",
		frog: "#7dff3a",
		frogDark: "#2e9a14",
		frogEye: "#ffffff",
		frogPupil: "#0a0a0a",
		hudText: "#ffffff",
		hudShadow: "#000000",
		timeOk: "#39e06a",
		timeWarn: "#ffd23f",
		timeLow: "#ff4d4d",
		timeTrack: "rgba(255, 255, 255, 0.12)",
		glow: 0,
	},
	// Tokens neón de la plataforma sobre negro, con brillo. Troncos y tortugas
	// más oscuros que la rana para que siga destacando cuando va encima.
	neon: {
		goalsBg: "#000000",
		goalsBush: "#03140a",
		mouthBg: "#000000",
		mouthBorder: "#ff006e",
		riverBg: "#000a1f",
		riverWave: "rgba(0, 245, 255, 0.2)",
		safeBg: "#0c0418",
		safeStripe: "rgba(180, 92, 255, 0.35)",
		roadBg: "#000000",
		roadLine: "rgba(245, 255, 0, 0.35)",
		cars: ["#ff006e", "#f5ff00", "#4d9bff"],
		carWindow: "#000000",
		wheel: "#2a2a36",
		headlight: "#ffffff",
		truckCargo: "#b45cff",
		truckCargoEdge: "#e0b8ff",
		truckCab: "#ff8a1f",
		log: "#d04e00",
		logEdge: "#ff8a1f",
		logGrain: "rgba(0, 0, 0, 0.45)",
		turtle: "#a040ff",
		turtleShell: "#3a0a6e",
		turtleSubmerged: "rgba(160, 64, 255, 0.6)",
		frog: "#39ff14",
		frogDark: "#1a8a00",
		frogEye: "#ffffff",
		frogPupil: "#000000",
		hudText: "#ffffff",
		hudShadow: "#000000",
		timeOk: "#00ff88",
		timeWarn: "#f5ff00",
		timeLow: "#ff006e",
		timeTrack: "rgba(255, 255, 255, 0.15)",
		glow: 10,
	},
	// Fósforo verde de monitor monocromo + ámbar (troncos, cabinas, bocas).
	retro: {
		goalsBg: "#021208",
		goalsBush: "#06301a",
		mouthBg: "#010904",
		mouthBorder: "#ffb000",
		riverBg: "#031c10",
		riverWave: "rgba(51, 255, 102, 0.16)",
		safeBg: "#0a3318",
		safeStripe: "#145c2a",
		roadBg: "#010a05",
		roadLine: "rgba(51, 255, 102, 0.35)",
		cars: ["#33ff66", "#ffb000", "#b8ffc8"],
		carWindow: "#021208",
		wheel: "#010904",
		headlight: "#ffd27a",
		truckCargo: "#1fa84a",
		truckCargoEdge: "#33ff66",
		truckCab: "#ffb000",
		log: "#a86a00",
		logEdge: "#ffb000",
		logGrain: "rgba(2, 18, 8, 0.55)",
		turtle: "#18a040",
		turtleShell: "#0a4a1e",
		turtleSubmerged: "rgba(24, 160, 64, 0.6)",
		frog: "#d8ffb0",
		frogDark: "#2e9a3e",
		frogEye: "#e8fff0",
		frogPupil: "#021208",
		hudText: "#b8ffc8",
		hudShadow: "#000000",
		timeOk: "#33ff66",
		timeWarn: "#ffb000",
		timeLow: "#ff6a00",
		timeTrack: "rgba(51, 255, 102, 0.12)",
		glow: 3,
	},
};

const swatch = (p: FroggerPalette) => ({
	bg: p.riverBg,
	colors: [p.frog, p.cars[0], p.log] as [string, string, string],
});

// Muestras del selector: rana, primer coche y tronco sobre el río del skin.
export const FROGGER_SWATCHES: SkinSwatches = {
	classic: swatch(FROGGER_SKINS.classic),
	neon: swatch(FROGGER_SKINS.neon),
	retro: swatch(FROGGER_SKINS.retro),
};
