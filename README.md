## Arcade Vault

Es una plataforma para jugar online y competir por la mayor cantidad de puntos.

## Usa Spec Driven Design

Basado en /spec y /spec-impl

Siguiendo las buenas practicas recomendadas aquí:
https://github.com/Klerith/fernando-skills

## Skills usadas

```bash
npx skills@latest add Klerith/fernando-skills
```

## Configuración

El formulario de contacto (`/about`) envía correos con [Resend](https://resend.com) desde una Server Action. Copia `.env.example` a `.env.local` y rellena las variables (solo servidor, nunca con prefijo `NEXT_PUBLIC_`):

| Variable            | Descripción                                        |
| ------------------- | -------------------------------------------------- |
| `RESEND_API_KEY`    | Clave de API de Resend.                            |
| `RESEND_FROM_EMAIL` | Remitente. En desarrollo: `onboarding@resend.dev`. |
| `CONTACT_TO_EMAIL`  | Correo que recibe los mensajes.                    |

- Con `onboarding@resend.dev` como remitente, Resend solo entrega al correo dueño de la cuenta: en desarrollo, `CONTACT_TO_EMAIL` debe ser ese correo.
- En producción hace falta un dominio verificado en Resend (<https://resend.com/domains>) y usar un remitente de ese dominio.
- Next.js lee `.env.local` al arrancar: reinicia `npm run dev` tras cambiarlo.
- Si falta alguna variable o Resend falla, el formulario muestra un aviso de error y el detalle queda en el log del servidor.

## Supabase

La infraestructura de Supabase (clientes `@supabase/ssr`, `proxy.ts` y carpeta `supabase/`) está lista, con las tablas `games` y `scores` para el leaderboard (SPEC 06); el Auth con email y contraseña está descrito más abajo (SPEC 14). Añade a `.env.local`:

| Variable                               | Descripción                                                                                                   |
| -------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| `NEXT_PUBLIC_SUPABASE_URL`             | URL del proyecto (`https://<ref>.supabase.co`).                                                               |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Clave publishable (`sb_publishable_...`). Es pública; **nunca** pongas aquí la `secret` ni la `service_role`. |
| `SUPABASE_DB_PASSWORD`                 | Contraseña de la base de datos. Solo para la CLI, la app no la lee.                                           |
| `SUPABASE_ACCESS_TOKEN`                | Opcional. Token personal para la CLI si no puedes hacer `supabase login`. Solo CLI.                           |

- Clientes: `lib/supabase/client.ts` (navegador) y `lib/supabase/server.ts` (servidor, por petición y solo en contexto dinámico). Si falta una variable, lanzan un error que la nombra.
- `proxy.ts` refresca la sesión en cada petición; no protege rutas.
- Enlazar el proyecto (requiere `npx supabase login` previo, desde una terminal normal, no desde un entorno sin TTY):

```bash
npx supabase link --project-ref lwalpcmwgkfrsrdavqix
```

- Regenerar los tipos tras cambiar el esquema (la CLI o el MCP de Supabase):

```bash
npx supabase gen types typescript --linked --schema public > lib/supabase/database.types.ts
```

- La CLI v3 genera `supabase/config.jsonc` (no `config.toml`).

### Migraciones y leaderboard

El esquema vive en `supabase/migrations/` y **se aplica con `supabase db push`**. La CLI v3 apunta por defecto a la base local, así que para el proyecto enlazado hay que pasar `--remote`:

```bash
npx supabase db push --remote --dry-run   # ver qué migraciones se aplicarían
npx supabase db push --remote             # aplicarlas
```

- `games` guarda los juegos con motor real (hoy solo `asteroids`); los demás siguen en `lib/data.ts` hasta que se porten. `scores` guarda las puntuaciones y la vista `game_stats` deriva `best` y `plays`.
- La lectura es pública (RLS). **No hay escritura directa**: las puntuaciones se guardan solo con la función `submit_score`, que valida el juego, el nombre del jugador (3 a 20 caracteres: A-Z, 0-9, espacio, `_` y `-`) y el rango `0..games.max_score`. La app la llama desde la Server Action `submitScoreAction` (`lib/actions/scores.ts`).
- Las lecturas se cachean con tags (`games`, `scores`, `scores:<gameId>`) y la Server Action los invalida tras guardar.
- El score lo calcula el cliente, así que es falsificable; el anti-trampas queda para un spec posterior.

### Autenticación (SPEC 14)

Auth real con email y contraseña (Supabase Auth). La configuración vive en el panel de Supabase (no se puede versionar con la CLI v3 de este proyecto), así que hay que aplicarla a mano una vez por proyecto. Panel: `https://supabase.com/dashboard/project/lwalpcmwgkfrsrdavqix`.

**Authentication → Sign In / Providers → Email**

- _Confirm email_: **activado**.
- _Minimum password length_: **8**.
- _Secure password change_: opcional (recomendado).

**Authentication → URL Configuration**

- _Site URL_: `http://localhost:3000` en desarrollo; la URL de producción cuando exista.
- _Redirect URLs_: `http://localhost:3000/**` y `https://<tu-dominio>/**`.

**Plantillas de correo: no se editan.** Con el SMTP por defecto de Supabase no se pueden editar (el panel pide «Set up custom SMTP»). Los correos salen con las plantillas por defecto, en inglés, y su enlace vuelve a `/auth/confirm` con un `code` (flujo PKCE), que la ruta intercambia por la sesión.

- El enlace debe abrirse **en el mismo navegador** donde se hizo el registro o se pidió la recuperación; en otro, el intercambio falla y se muestra un aviso.
- `/auth/confirm` también acepta `token_hash` + `type` (`verifyOtp`), listo para cuando haya SMTP propio y se editen las plantillas con `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email` (alta) o `type=recovery`.
- El SMTP por defecto admite muy pocos correos por hora: suficiente para desarrollo; para producción hará falta SMTP propio (spec futuro).
- Si cambias de dominio, actualiza _Site URL_ y _Redirect URLs_.

### OAuth con Google y GitHub (SPEC 15)

Los proveedores se configuran a mano, una vez por proyecto. Los secretos (_Client Secret_) **solo** van en el panel de Supabase: nunca en el repositorio, en `.env*` ni en el código.

La URL de callback que piden ambos proveedores es la de Supabase, no la de la app:

```text
https://lwalpcmwgkfrsrdavqix.supabase.co/auth/v1/callback
```

**Google** (Google Cloud Console → _APIs y servicios_ → _Credenciales_)

1. Configura la _Pantalla de consentimiento de OAuth_ (tipo Externo; nombre de la app; correo de contacto). En modo _Testing_ solo entran los correos añadidos como usuarios de prueba.
2. _Crear credenciales → ID de cliente de OAuth_ → tipo **Aplicación web**.
3. _Orígenes autorizados de JavaScript_: `http://localhost:3000` (y la URL de producción).
4. _URI de redireccionamiento autorizados_: la URL de callback de arriba.
5. Copia el _Client ID_ y el _Client Secret_.

**GitHub** (GitHub → _Settings_ → _Developer settings_ → _OAuth Apps_ → _New OAuth App_)

1. _Homepage URL_: `http://localhost:3000` (o la de producción).
2. _Authorization callback URL_: la URL de callback de arriba.
3. Genera un _Client secret_ y copia el _Client ID_ y el secret.

**Supabase** (panel → _Authentication_)

1. _Sign In / Providers_ → **Google**: activar y pegar _Client ID_ y _Client Secret_. Repetir en **GitHub**.
2. _URL Configuration_ → _Redirect URLs_: añadir `http://localhost:3000/auth/callback` y `https://<tu-dominio>/auth/callback` (el `/**` del SPEC 14 ya lo cubre si se mantiene).

Notas:

- Si el mismo correo existe con contraseña y con Google/GitHub, Supabase vincula las identidades solo cuando el proveedor entrega el correo verificado.
- GitHub puede no devolver el correo si el usuario lo tiene privado; la app no depende de él para el nombre (se deriva de `user_name`).

## Seguridad (SPEC 16)

Aplica el checklist de `references/security/security-checklist.md`.

**En el repositorio**

- `supabase/migrations/20261205235755_security_hardening.sql` (idempotente): RLS activo en `games` y `scores` (solo política `SELECT` pública), sin `INSERT/UPDATE/DELETE/TRUNCATE` para `anon`/`authenticated` (las puntuaciones solo entran por `submit_score`), `game_stats` de solo lectura con `security_invoker`, y `rls_auto_enable()` sin `EXECUTE` (es la función de un event trigger, no una API).
- `next.config.ts` añade `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY` y `Referrer-Policy: strict-origin-when-cross-origin`. Quedan fuera CSP, HSTS y Permissions-Policy.
- Contraseñas: `PASSWORD_REGEX` y `PASSWORD_RULES` en `lib/auth.ts` (8+ caracteres con minúscula, mayúscula, número y símbolo). El registro y el restablecimiento no envían a Supabase una contraseña que no cumple; el inicio de sesión no aplica la regla (cuentas antiguas más débiles).

**Pasos manuales en el panel de Supabase** (reflejados en `supabase/config.jsonc`)

1. _Authentication → Sign In / Providers → Email_: longitud mínima **8** y _Password Requirements_ «minúsculas, mayúsculas, dígitos y símbolos» (`password_requirements: "lower_upper_letters_digits_symbols"`). Verificado por API: el servidor rechaza 7 caracteres y contraseñas sin símbolo, mayúscula o minúscula con `weak_password`.
2. _Authentication → Rate Limits_: límite de sign-ups/sign-ins por IP revisado, se mantiene en **30** (`rate_limit.sign_in_sign_ups`).
3. _Leaked password protection_ (HaveIBeenPwned): ver la excepción de abajo.

**Warnings del linter aceptados** (`get_advisors`, security)

- `anon_security_definer_function_executable` y `authenticated_security_definer_function_executable` sobre `public.submit_score`: es una RPC pública por diseño (los invitados puntúan) y valida internamente el juego, el nombre (3-20, A-Z 0-9 espacio `_` `-`) y la puntuación. Sin rate limit ni anti-trampas: fuera de alcance, requieren su propio spec.
- `auth_leaked_password_protection`: **excepción** mientras el plan de Supabase no incluya la protección (solo planes de pago). Si se activa, el warning desaparece sin cambios de código.

## Despliegue a producción (Supabase prod, sin CLI)

1. En el proyecto de prod: _SQL Editor_ → pega y ejecuta `supabase/prod-bootstrap.sql` entero (idempotente). La última consulta debe devolver `games=5, scores=0, rls_ok=true, policies=2, anon_ve_user_id=false`. **Actualiza ese archivo cada vez que añadas una migración.**
2. _Authentication → URL Configuration_: _Site URL_ = dominio final; _Redirect URLs_ = `https://<dominio>/**`.
3. _Authentication → Sign In / Providers_: Email con _Confirm email_ activado, mínimo 8 caracteres con minúscula, mayúscula, número y símbolo; Google y GitHub con sus credenciales. En Google Cloud y en la OAuth App de GitHub añade la callback `https://<ref-prod>.supabase.co/auth/v1/callback`.
4. SMTP propio (el de serie envía muy pocos correos por hora).
5. Variables del hosting: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (clave `sb_publishable_...`, nunca la secret), `RESEND_API_KEY`, `RESEND_FROM_EMAIL` (dominio verificado), `CONTACT_TO_EMAIL`.
6. Las cuentas y las puntuaciones de Dev no se migran: prod arranca con los 5 juegos y 0 puntuaciones.

## Commands

```bash
npm run dev     # dev server (http://localhost:3000)
npm run build   # production build
npm start       # serve production build
npm run lint    # eslint (flat config, eslint.config.mjs)
```
