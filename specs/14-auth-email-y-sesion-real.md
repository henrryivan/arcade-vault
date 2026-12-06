# SPEC 14 — Autenticación real con email y contraseña

> **Status:** Implementado
> **Depends on:** SPEC 04 (clientes Supabase y `proxy.ts`), SPEC 01 (pantalla `/auth`), SPEC 06 (reglas del nombre de jugador)
> **Date:** 2026-12-05
> **Objective:** Sustituir la sesión mock de `localStorage` por Supabase Auth real con registro, inicio y cierre de sesión por email y contraseña, confirmación de correo y recuperación de contraseña, manteniendo el modo invitado y sin tocar las puntuaciones.

## Por qué existe este spec

Hoy `/auth` (`components/auth-form.tsx`) acepta cualquier texto, guarda `{ name }` en `localStorage` (`lib/session.tsx`, clave `av_user`) y navega a `/`. No hay cuentas, ni contraseñas, ni correo verificado. El SPEC 04 dejó lista la infraestructura (`lib/supabase/client.ts`, `server.ts`, `proxy.ts` que refresca la sesión) y declaró el Auth real como spec posterior: este es ese spec.

La petición original (registro + login + autenticación, con OAuth, vínculo con puntuaciones, confirmación y recuperación) toca cuatro dominios (UI, Auth, base de datos, correo). Se **parte en dos specs** por decisión del usuario:

- **SPEC 14 (este):** email + contraseña, sesión real, confirmación y recuperación por correo.
- **SPEC 15:** OAuth (Google y GitHub) y vínculo de las puntuaciones con el usuario (`scores.user_id`).

## Alcance

**Dentro:**

- **Registro** (`CREAR CUENTA`): nombre de jugador, correo y contraseña. El nombre se guarda en `user_metadata.name` (se pasa en `signUp({ options: { data: { name } } })`), normalizado en MAYÚSCULAS y validado con las reglas del jugador de `lib/scores.ts` (3 a 20 caracteres, A-Z 0-9 espacio `_` `-`). Contraseña de 8 caracteres como mínimo.
- **Confirmación de correo obligatoria:** tras registrarse no hay sesión hasta pulsar el enlace del correo. La UI muestra un estado «REVISA TU CORREO» con opción de reenviar el enlace. El enlace (plantilla por defecto de Supabase, `{{ .ConfirmationURL }}`) vuelve a la ruta `app/auth/confirm/route.ts` con un `code` (flujo PKCE), que se intercambia por la sesión (`exchangeCodeForSession`) y redirige. La ruta acepta también `token_hash` + `type` (`verifyOtp`) por si en el futuro se editan las plantillas con SMTP propio.
- **Inicio de sesión** con correo y contraseña. Errores en español y sin revelar si un correo existe (credenciales inválidas, correo sin confirmar con opción de reenviar, demasiados intentos).
- **Cierre de sesión** desde el nav.
- **Recuperación de contraseña:** pantalla `/auth/recuperar` (pide el correo y siempre responde el mismo mensaje genérico) y pantalla `/auth/restablecer` (nueva contraseña, solo accesible con la sesión de recuperación que crea el enlace del correo).
- **Sesión real:** `lib/session.tsx` pasa a leer la sesión de Supabase y a escuchar `onAuthStateChange`. `useSession()` mantiene `user` y `signOut`, y `user` pasa a ser `{ id, name, email }`. Se elimina `signIn` (el mock) y se borra la clave `av_user` de `localStorage` si existe.
- **Invitado = sin sesión.** El botón «JUGAR COMO INVITADO» solo navega a `/`; el invitado sigue poniendo su nombre en el modal de cada partida, como ahora.
- **`/auth` con sesión activa** redirige a `/`.
- Los botones GOOGLE y GITHUB de `/auth` se mantienen visibles pero **deshabilitados** con la etiqueta «PRÓXIMAMENTE» hasta el SPEC 15.
- Configuración del proyecto Supabase (manual, en el panel): _Confirm email_ activado, longitud mínima de contraseña 8, _Site URL_ y _Redirect URLs_ (`http://localhost:3000/**` y la URL de producción),. Las plantillas de correo **no se editan**: con el SMTP por defecto Supabase no lo permite, así que los correos salen con las plantillas por defecto (en inglés). Traducirlas queda para el spec de SMTP propio.
- **Diseño visual con `/frontend-design`** para las pantallas nuevas, reutilizando las clases de `auth-card`, `field`, `btn` y los tokens de `app/globals.css`.

| Elemento                                                       | Cambio                                                                                     |
| -------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| `lib/session.tsx`                                              | Sesión real de Supabase; `User = { id, name, email }`; sin `signIn` ni `localStorage`      |
| `components/auth-form.tsx`                                     | Formulario real (nombre, correo, contraseña), estados de error y «revisa tu correo»        |
| `app/auth/page.tsx`                                            | Redirige a `/` con sesión; sin cambios de ruta                                             |
| `app/auth/confirm/route.ts`                                    | Nuevo: Route Handler que intercambia `code` (o verifica `token_hash`) y redirige           |
| `app/auth/recuperar/page.tsx`, `app/auth/restablecer/page.tsx` | Nuevos, con sus componentes en `components/`                                               |
| `lib/auth.ts`                                                  | Nuevo: validación (`validatePlayerName`, `validatePassword`), mapeo de errores de Supabase |
| `components/nav.tsx`                                           | Con sesión: nombre del usuario y acción «Salir» (hoy pulsar el nombre cierra la sesión)    |
| `components/game-player.tsx`                                   | Solo se adapta a `User` sin `signIn`; el modal de nombre no cambia                         |
| `README.md`, `.env.example`                                    | Documentan la configuración de Auth en Supabase; sin variables de entorno nuevas           |
| Tablas, RPC `submit_score`, RLS, `lib/actions/scores.ts`       | Sin cambios                                                                                |

**Fuera de alcance (para otros specs):**

- OAuth con Google y GitHub y vínculo de puntuaciones con `user_id` (SPEC 15).
- Página de perfil, edición del nombre de jugador o del correo, cambio de contraseña con sesión iniciada, borrado de cuenta.
- Protección de rutas (todo sigue público) y roles.
- SMTP propio (Resend) para los correos de Auth; se usa el SMTP por defecto de Supabase.
- MFA, magic link, CAPTCHA, protección de contraseñas filtradas.
- Anti-trampas y tests automatizados.

## Modelo de datos

No hay tablas ni migraciones. La identidad vive en `auth.users`; el nombre, en `user_metadata`.

```ts
// lib/session.tsx
export type User = {
	id: string; // auth.users.id (uuid)
	name: string; // user_metadata.name, MAYÚSCULAS, 3-20 caracteres
	email: string;
};
type SessionContextValue = {
	user: User | null; // null = invitado o sesión aún no resuelta
	signOut: () => Promise<void>;
};

// lib/auth.ts
export type AuthErrorCode =
	| "invalid_credentials"
	| "email_not_confirmed"
	| "email_taken_or_invalid" // mensaje genérico, no revela si el correo existe
	| "weak_password"
	| "rate_limited"
	| "network"
	| "unknown";
export function validatePlayerName(
	raw: string,
): { ok: true; value: string } | { ok: false };
export function validatePassword(raw: string): boolean; // >= 8 caracteres
export function mapAuthError(error: {
	code?: string;
	status?: number;
	message: string;
}): AuthErrorCode;
```

Rutas nuevas y su comportamiento:

```text
/auth                  login y registro (pestañas existentes) + estado «revisa tu correo»
/auth/confirm          GET ?code&next  → exchangeCodeForSession → 303 a next (alta: "/", recuperación: next=/auth/restablecer)
                       GET ?token_hash&type&next  → verifyOtp → 303 a next (variante para plantillas editadas)
                       token inválido o caducado → 303 a /auth?error=enlace_invalido
/auth/recuperar        formulario de correo → resetPasswordForEmail(redirectTo origin/auth/confirm?next=/auth/restablecer)
/auth/restablecer      formulario de nueva contraseña → updateUser({ password }); sin sesión de recuperación → /auth/recuperar
```

El parámetro `next` solo admite rutas internas que empiecen por `/` y no por `//` (se valida en el Route Handler para evitar redirecciones abiertas). Los metadatos del usuario son editables por el propio usuario con su sesión; por eso `user_metadata.name` **nunca** se usa para autorizar nada, solo para mostrar y proponer el nombre (la autorización será `auth.uid()` en el SPEC 15).

## Plan de implementación

Antes de empezar, leer en `node_modules/next/dist/docs/01-app` las guías de Route Handlers, `redirect`, `useSearchParams` con `cacheComponents` (límite de `Suspense`) y `proxy`, como exige `AGENTS.md`. Consultar la guía vigente de Supabase Auth con `@supabase/ssr` (MCP `search_docs`). Para el diseño de las pantallas nuevas, invocar `/frontend-design`. Cada paso termina con `npx tsc --noEmit` y `npm run lint` sin errores, y con el sitio funcional.

1. **Configuración de Supabase (manual, documentada).** Activar _Confirm email_, mínimo de contraseña 8, _Site URL_ y _Redirect URLs_. No se editan las plantillas (requieren SMTP propio). Anotar la configuración final en `README.md`. Comprobar con el MCP (`get_advisors`) que no hay avisos de seguridad nuevos.
2. **Helpers** `lib/auth.ts`: `validatePlayerName` (reutiliza `normalizeInitials`/`isValidInitials` de `lib/scores.ts`), `validatePassword` y `mapAuthError`, con los mensajes en español en un único lugar.
3. **Route Handler** `app/auth/confirm/route.ts` con el cliente de servidor: `exchangeCodeForSession(code)` (y `verifyOtp({ token_hash, type })` si llegan esos parámetros), validación de `next`, redirecciones 303. Verificar con un `code` inválido que redirige a `/auth?error=enlace_invalido` sin lanzar excepción.
4. **Sesión real** en `lib/session.tsx`: `getUser()` al montar y suscripción a `onAuthStateChange` con el cliente de navegador; limpiar `av_user`; `signOut` con `supabase.auth.signOut()`. Mantener el primer render con `user = null` para no romper la hidratación. Adaptar `components/nav.tsx` y `components/game-player.tsx` al nuevo tipo.
5. **`/auth`: registro, login y estados.** Reescribir `components/auth-form.tsx`: pestaña de registro con nombre, correo y contraseña (`signUp` con `emailRedirectTo` = `${origin}/auth/confirm`), pestaña de login (`signInWithPassword`), estado «REVISA TU CORREO» con reenvío (`resend`) y enfriamiento visible de 60 s, errores mapeados, botones OAuth deshabilitados, redirección a `/` con sesión. Mostrar el aviso de `?error=enlace_invalido`.
6. **Recuperación.** Crear `/auth/recuperar` y `/auth/restablecer` y enlazar «¿Olvidaste tu contraseña?» desde la pestaña de login. Tras restablecer, redirigir a `/` con la sesión iniciada y un mensaje de éxito.
7. **Verificación de extremo a extremo y cierre.** Recorrer con un correo real: registro → correo → enlace → sesión; cierre y nuevo login; recuperación completa; invitado; credenciales erróneas; correo sin confirmar; enlace caducado. Comprobar en `auth.users` (MCP `execute_sql`, solo lectura) que `raw_user_meta_data->>'name'` contiene el nombre. `npm run build`, actualizar `CLAUDE.md` (sección de estado: Auth real, y lista de specs hechos) y `README.md`.

## Criterios de aceptación

- [ ] `npm run build`, `npm run lint` y `npx tsc --noEmit` terminan sin errores ni warnings nuevos.
- [ ] Registrarse con nombre, correo y contraseña válidos crea el usuario en `auth.users` con `user_metadata.name` en MAYÚSCULAS y **no** inicia sesión hasta confirmar el correo.
- [ ] Tras registrarse, la UI muestra «REVISA TU CORREO» y permite reenviar el enlace; el botón de reenvío queda deshabilitado 60 s tras cada envío.
- [ ] Pulsar el enlace de confirmación inicia la sesión y lleva a `/`; el nav muestra el nombre del usuario.
- [ ] Un enlace caducado, ya usado o manipulado lleva a `/auth` con un aviso y no crea sesión.
- [ ] Iniciar sesión con credenciales correctas funciona; con credenciales erróneas muestra un mensaje genérico que no distingue entre correo inexistente y contraseña errónea; con el correo sin confirmar ofrece reenviar el enlace.
- [ ] Contraseñas de menos de 8 caracteres y nombres que incumplen las reglas del jugador (3-20, A-Z 0-9 espacio `_` `-`) se rechazan en el cliente con mensaje claro.
- [ ] Registrarse con un correo ya existente no revela que existe (mismo mensaje que un registro nuevo).
- [ ] «Salir» cierra la sesión (cookies de Supabase eliminadas) y el nav vuelve a «Iniciar Sesión».
- [ ] La sesión persiste al recargar la página y entre pestañas, y `proxy.ts` la sigue refrescando.
- [ ] `/auth/recuperar` responde siempre el mismo mensaje exista o no el correo; el enlace del correo lleva a `/auth/restablecer`; la nueva contraseña permite iniciar sesión y la anterior deja de valer.
- [ ] `/auth/restablecer` sin sesión de recuperación redirige a `/auth/recuperar`.
- [ ] `/auth/confirm` con `next=//evil.com` o `next=https://evil.com` redirige a `/`, no al sitio externo.
- [ ] `/auth` con sesión activa redirige a `/`.
- [ ] «JUGAR COMO INVITADO» lleva a `/` sin sesión y el invitado puede jugar y guardar puntuación con el modal de nombre como antes.
- [ ] Los botones GOOGLE y GITHUB están deshabilitados y marcados «PRÓXIMAMENTE».
- [ ] `localStorage` no contiene `av_user` tras cargar el sitio y el código no lo vuelve a escribir.
- [ ] No hay errores ni warnings de hidratación en la consola de `/`, `/auth`, `/auth/recuperar`, `/auth/restablecer` ni `/juegos/frogger/jugar`.
- [ ] No existe ninguna clave `secret` ni `service_role` en el repositorio, el cliente ni los bundles.
- [ ] `lib/actions/scores.ts`, `supabase/migrations/` y `lib/games/**` no tienen cambios en el diff.

## Decisiones

- **Sí:** partir en dos specs (este y el 15). Decisión del usuario tras la propuesta: cinco capacidades en un solo spec mezclaban UI, Auth, base de datos y correo, y dificultaban revisar y verificar cada parte.
- **Sí:** email y contraseña con confirmación obligatoria y recuperación por correo. Decisión del usuario.
- **Sí:** inicio de sesión por correo y nombre de jugador en `user_metadata`. Decisión del usuario: sin tabla `profiles`; el nombre puede repetirse porque el identificador del jugador será el `id` (SPEC 15).
- **Sí:** nombre con las mismas reglas que `submit_score` (3-20 caracteres), para que pueda proponerse tal cual en el modal sin transformarlo. Sustituye al antiguo tope de 10 del mock.
- **Sí:** todo el sitio sigue público; invitado = sin sesión. Decisión del usuario.
- **Sí:** eliminar el mock (`signIn`, `av_user`). Mantenerlo en paralelo crearía dos fuentes de verdad para la identidad.
- **Sí:** llamadas de Auth con el cliente de navegador (`@supabase/ssr` gestiona las cookies) y `onAuthStateChange` para sincronizar la UI; el servidor solo interviene en `/auth/confirm`. Evita Server Actions que habría que refrescar manualmente en el cliente.
- **Sí:** plantillas por defecto y flujo `code` (PKCE) con `exchangeCodeForSession` en un Route Handler. Decisión del usuario: el SMTP por defecto no permite editar plantillas. La ruta acepta también `token_hash` + `verifyOtp`, que funciona aunque el enlace se abra en otro navegador, para cuando haya SMTP propio.
- **No:** SMTP propio con Resend para poder editar plantillas. Requiere dominio verificado; queda para un spec propio.
- **Sí:** mensajes genéricos en login, registro y recuperación para no permitir enumerar cuentas.
- **No:** SMTP propio con Resend en este spec. El SMTP por defecto de Supabase tiene un límite muy bajo de correos por hora; es suficiente para desarrollo y se revisa si llega a producción (ver riesgos).
- **No:** magic link, MFA, CAPTCHA ni página de perfil. Cada uno es un dominio propio.
- **No:** proteger rutas con `proxy.ts`. El proxy sigue solo refrescando la sesión. _Revisado el 2026-12-05 por petición del usuario tras la implementación: el proxy también redirige a `/` a quien ya tiene sesión y pide `/auth` o `/auth/recuperar`, para no mostrar un instante el formulario; el resto de rutas sigue público._
- **No:** usar `user_metadata` para autorizar. Es editable por el usuario; la autorización futura se basa en `auth.uid()`.

## Riesgos

| Riesgo                                                                                                           | Mitigación                                                                                                                                          |
| ---------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| El SMTP por defecto de Supabase limita los correos (unos pocos por hora) y bloquea las pruebas o a los usuarios  | Probar con pocos correos; mostrar el error `rate_limited` con un mensaje claro; documentar que producción requiere SMTP propio (spec posterior)     |
| El flujo `code` (PKCE) exige abrir el enlace en el mismo navegador donde se pidió; en otro, falla el intercambio | Redirigir a `/auth?error=enlace_invalido` con un texto que sugiera abrirlo en el mismo navegador; se resuelve con `token_hash` al tener SMTP propio |
| Correos con textos en inglés (plantillas por defecto)                                                            | Aceptado; la UI de `/auth` explica en español qué esperar. Se traducen con SMTP propio                                                              |
| Redirección abierta en `/auth/confirm?next=`                                                                     | Aceptar solo rutas internas que empiecen por `/` y no por `//`; criterio de aceptación con URLs externas                                            |
| Enumeración de cuentas por mensajes o tiempos distintos                                                          | Mensajes genéricos en login, registro y recuperación; criterios de aceptación específicos                                                           |
| Hidratación: la sesión solo se conoce en el cliente y el nav parpadea de «Iniciar Sesión» a «nombre»             | Primer render con `user = null` (igual que el mock); estado de carga sin salto de layout; criterio de consola sin warnings                          |
| Rutas con `useSearchParams` fallan con `cacheComponents` sin `Suspense`                                          | Leer la guía antes del paso 5 y envolver los componentes que lean `searchParams` en `<Suspense>`                                                    |
| El usuario edita su `user_metadata.name` desde el cliente con un valor no válido                                 | El nombre se revalida con `validatePlayerName` antes de mostrarlo o proponerlo; nunca autoriza nada                                                 |
| Registro con un nombre inadecuado u ofensivo                                                                     | Fuera de alcance; el filtrado de contenido se aborda en un spec propio si hace falta                                                                |
| `Site URL`/`Redirect URLs` mal configurados envían el enlace al dominio equivocado                               | Paso 1 con ambas URLs (local y producción) y verificación en el paso 7                                                                              |

## Qué **no** está en este spec

- OAuth con Google y GitHub y `scores.user_id` (SPEC 15).
- Perfil, edición de nombre o correo, cambio de contraseña con sesión, borrado de cuenta.
- Protección de rutas y roles.
- SMTP propio con Resend para los correos de Auth.
- Magic link, MFA, CAPTCHA, contraseñas filtradas.
- Anti-trampas y tests automatizados.

Cada uno de estos puntos, si se aborda, va en su propio spec.
