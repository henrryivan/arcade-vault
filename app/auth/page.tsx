import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthForm } from "@/components/auth-form";

export const metadata: Metadata = { title: "Acceso" };

export default function AuthPage() {
	// AuthForm lee ?error= con useSearchParams: requiere Suspense con cacheComponents.
	return (
		<Suspense>
			<AuthForm />
		</Suspense>
	);
}
