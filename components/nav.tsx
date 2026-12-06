"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { UserAvatar } from "@/components/user-avatar";
import { useSession } from "@/lib/session";

export function Nav() {
	const pathname = usePathname();
	const { user, signOut } = useSession();
	const [open, setOpen] = useState(false);

	const isHome = pathname === "/";
	const isLibrary = pathname.startsWith("/juegos");
	const isSalon = pathname.startsWith("/salon");
	const isAbout = pathname.startsWith("/about");
	const isAuth = pathname.startsWith("/auth");

	const close = () => setOpen(false);

	return (
		<>
			<nav className="av-nav">
				<Link
					href="/"
					className="logo"
					onClick={close}
					aria-label="Arcade Vault, ir al inicio"
				>
					<div className="logo-mark"></div>
					<div className="logo-text neon-cyan">
						ARCADE <span className="neon-magenta">VAULT</span>
					</div>
				</Link>
				<div className="links">
					<Link
						href="/"
						className={isHome ? "active" : ""}
						aria-current={isHome ? "page" : undefined}
					>
						Inicio
					</Link>
					<Link
						href="/juegos"
						className={isLibrary ? "active" : ""}
						aria-current={isLibrary ? "page" : undefined}
					>
						Biblioteca
					</Link>
					<Link
						href="/salon"
						className={isSalon ? "active" : ""}
						aria-current={isSalon ? "page" : undefined}
					>
						Salón de la Fama
					</Link>
					<Link
						href="/about"
						className={isAbout ? "active" : ""}
						aria-current={isAbout ? "page" : undefined}
					>
						Acerca de
					</Link>
				</div>
				<div className="spacer"></div>
				<div className="coin-counter">
					<span className="coin"></span>
					<span>CRÉDITOS · 03</span>
				</div>
				{user ? (
					<>
						<span className="nav-user auth-btn" title={user.email}>
							<UserAvatar name={user.name} avatarUrl={user.avatarUrl} />
							<span className="mono">{user.name}</span>
						</span>
						<button
							type="button"
							className="btn ghost"
							onClick={() => void signOut()}
						>
							Salir
						</button>
					</>
				) : (
					<Link href="/auth" className="btn auth-btn">
						Iniciar Sesión
					</Link>
				)}
				<button
					type="button"
					className="btn ghost hamburger"
					onClick={() => setOpen(true)}
					aria-label="Menú"
					aria-expanded={open}
				>
					≡
				</button>
			</nav>

			<div
				className={"av-mobile-backdrop" + (open ? " open" : "")}
				onClick={close}
			></div>
			<aside
				className={"av-mobile-panel" + (open ? " open" : "")}
				aria-hidden={!open}
				inert={!open}
			>
				<div
					className="pixel neon-cyan"
					style={{ fontSize: 11, marginBottom: 16 }}
				>
					MENÚ
				</div>
				<Link
					href="/"
					className={isHome ? "active" : ""}
					onClick={close}
				>
					Inicio
				</Link>
				<Link
					href="/juegos"
					className={isLibrary ? "active" : ""}
					onClick={close}
				>
					Biblioteca
				</Link>
				<Link
					href="/salon"
					className={isSalon ? "active" : ""}
					onClick={close}
				>
					Salón de la Fama
				</Link>
				<Link
					href="/about"
					className={isAbout ? "active" : ""}
					onClick={close}
				>
					Acerca de
				</Link>
				{user ? (
					<>
						<span
							className="nav-user"
							style={{ color: "var(--ink-faint)" }}
						>
							<UserAvatar name={user.name} avatarUrl={user.avatarUrl} />
							<span className="mono">{user.name}</span>
						</span>
						<button
							type="button"
							className="btn ghost"
							onClick={() => {
								close();
								void signOut();
							}}
						>
							Salir
						</button>
					</>
				) : (
					<Link
						href="/auth"
						className={isAuth ? "active" : ""}
						onClick={close}
					>
						Iniciar Sesión
					</Link>
				)}
				<div style={{ flex: 1 }}></div>
				<div
					className="pixel"
					style={{
						fontSize: 9,
						color: "var(--ink-faint)",
						letterSpacing: "0.16em",
					}}
				>
					CRÉDITOS · 03
				</div>
			</aside>
		</>
	);
}
