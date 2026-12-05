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

La infraestructura de Supabase (clientes `@supabase/ssr`, `proxy.ts` y carpeta `supabase/`) está lista, con las tablas `games` y `scores` para el leaderboard (SPEC 06); todavía no hay Auth real. Añade a `.env.local`:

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

**Authentication → Email Templates** (textos en español; el enlace usa `token_hash` para el flujo con `@supabase/ssr`)

- _Confirm signup_ → enlace: `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email`
- _Reset password_ → enlace: `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=recovery`

Ejemplo de cuerpo de «Confirm signup»:

```html
<h2>Confirma tu cuenta de Arcade Vault</h2>
<p>Pulsa el enlace para activar tu cuenta y entrar al Vault:</p>
<p>
	<a href="{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email"
		>Confirmar mi correo</a
	>
</p>
```

Ejemplo de cuerpo de «Reset password»:

```html
<h2>Restablece tu contraseña</h2>
<p>
	Pulsa el enlace para elegir una contraseña nueva. Si no lo pediste, ignora
	este correo.
</p>
<p>
	<a
		href="{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=recovery"
		>Cambiar mi contraseña</a
	>
</p>
```

- El SMTP por defecto de Supabase admite muy pocos correos por hora: suficiente para desarrollo; para producción hará falta SMTP propio (spec futuro).
- Las plantillas no tienen variable de entorno: si cambias de dominio, actualiza _Site URL_ y _Redirect URLs_.

## Commands

```bash
npm run dev     # dev server (http://localhost:3000)
npm run build   # production build
npm start       # serve production build
npm run lint    # eslint (flat config, eslint.config.mjs)
```
