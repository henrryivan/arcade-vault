# Memoria de security-auditor

- [Auditoría 2026-12-06](auditoria-2026-12-06.md) — primera auditoría completa: H1 open redirect por tab en `safeNextPath`, H2 confirmaciones off en config, H3-H6 bajas/info

## Línea base de advisors (2026-12-06, tras SPEC 16)

- **Security** (3 WARN, todos aceptados): `anon_security_definer_function_executable` y `authenticated_security_definer_function_executable` sobre `public.submit_score` (RPC pública por diseño, valida dentro); `auth_leaked_password_protection` (excepción por plan, documentada en README «Seguridad»).
- **Performance** (1 INFO): `unused_index` en `scores_user_id_idx` (esperable: aún pocas filas con `user_id`; no es hallazgo).
- `rls_auto_enable` ya no aparece (confirmado 2026-12-06). Cualquier otro lint es nuevo.

## Estado esperado

- **BD**: RLS en `games` y `scores`, solo política `SELECT` pública (`games_select_public`, `scores_select_public`); sin escritura directa para `anon`/`authenticated` (también en `game_stats`); `game_stats` con `security_invoker=true`; `scores.user_id` solo `REFERENCES` (no `SELECT`) para anon/authenticated; `submit_score` fija `user_id` con `auth.uid()`, `search_path=''`; event trigger `ensure_rls` habilitado; 8 migraciones aplicadas = repo.
- **Auth** (`supabase/config.jsonc`): mínimo 8, `password_requirements: lower_upper_letters_digits_symbols`, `sign_in_sign_ups: 30`, confirmación de correo activa (OJO: hoy el config dice `false`, ver H2).
- **App**: `next` validado en `/auth/confirm` y `/auth/callback` (303); mensajes de Auth genéricos; `user_metadata` nunca autoriza; 3 cabeceras en `/(.*)`; nunca `select *` sobre `scores`; contacto filtra caracteres de control.

## Aceptado fuera de alcance

CSP, HSTS y Permissions-Policy; anti-trampas del score (cliente); rate limit o captcha en `submit_score` y registro; MFA; SMTP propio.

## Decisiones y preferencias

- 2026-12-06: el usuario decidió que el agente **solo audita e informa** (no corrige ni aplica migraciones).
- Pruebas activas permitidas: SQL de solo lectura y `get_advisors`, ataques inofensivos por API con la clave publishable, y cabeceras HTTP sobre el build de producción.
- `TaskStop` NO mata el `next start` hijo en Windows (confirmado 2026-12-06, quedó escuchando): comprobar con `netstat -ano` y avisar con puerto y PID.
- Leer valores de `.env.local` (aunque sea solo el prefijo) lo bloquea el clasificador de permisos: no intentarlo; basta con revisar `.gitignore`, `.env.example` y el historial de git.
