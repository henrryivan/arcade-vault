import type { NextConfig } from "next";

// SPEC 16: cabeceras de seguridad básicas (checklist de references/security).
const securityHeaders = [
	{ key: "X-Content-Type-Options", value: "nosniff" },
	{ key: "X-Frame-Options", value: "DENY" },
	{ key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
];

const nextConfig: NextConfig = {
	/* config options here */
	headers: async () => [{ source: "/(.*)", headers: securityHeaders }],
	allowedDevOrigins: ["192.168.100.10"],
	experimental: {
		agentFeedback: true,
	},
	cacheComponents: true,
	partialPrefetching: true,
	turbopack: {
		rules: {
			"*.css": {
				loaders: ["@tailwindcss/turbopack"],
				as: "*.css",
			},
		},
	},
};

export default nextConfig;
