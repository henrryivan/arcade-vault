# Memoria de security-auditor

- [Línea base](#línea-base-2026-12-06-tras-spec-16)
- [Estado esperado](#estado-esperado)
- [Aceptado fuera de alcance](#aceptado-fuera-de-alcance)
- [Decisiones y preferencias](#decisiones-y-preferencias)

## Línea base 2026-12-06 (tras SPEC 16)

Aún no hay auditoría hecha por el agente. Warnings de `get_advisors` aceptados:

- `anon_security_definer_function_executable` y `authenticated_security_definer_function_executable` sobre `public.submit_score`: la RPC es pública por diseño (los invitados puntúan) y valida juego, nombre y puntuación dentro.
- `auth_leaked_password_protection`: solo si el plan de Supabase no lo permite (excepción documentada en la sección «Seguridad» de `README.md`).
- `rls_auto_enable` ya no debe aparecer (SPEC 16 le quitó `EXECUTE`).

## Estado esperado

- **BD**: RLS activo en `games` y `scores`, solo política `SELECT` pública; sin escritura directa para `anon`/`authenticated` (también en `game_stats`); `game_stats` con `security_invoker=true`; `scores.user_id` no legible con la clave publishable (permisos `SELECT` por columna); `submit_score` fija `user_id` con `auth.uid()`; event trigger `ensure_rls` activo.
- **Auth** (`supabase/config.jsonc`): contraseña mínima 8, `password_requirements: lower_upper_letters_digits_symbols` (misma regla que `PASSWORD_REGEX` en `lib/auth.ts`), confirmación de correo activa.
- **App**: `next` validado en `/auth/confirm` y `/auth/callback`; mensajes de Auth genéricos; `user_metadata` nunca autoriza; cabeceras `nosniff`, `X-Frame-Options: DENY` y `Referrer-Policy: strict-origin-when-cross-origin` en `/(.*)`; nunca `select *` sobre `scores`.

## Aceptado fuera de alcance

CSP, HSTS y Permissions-Policy; anti-trampas del score (se calcula en el cliente); rate limit o captcha en `submit_score` y en el registro; MFA; SMTP propio.

## Decisiones y preferencias

- 2026-12-06: el usuario decidió que el agente **solo audita e informa** (no corrige ni aplica migraciones).
- Pruebas activas permitidas: SQL de solo lectura y `get_advisors`, ataques inofensivos por API con la clave publishable, y cabeceras HTTP sobre el build de producción.
- `TaskStop` puede no matar el `next start` hijo (memoria de game-performance-booster): comprobar el puerto y avisar al usuario.
