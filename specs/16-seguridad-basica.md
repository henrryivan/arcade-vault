# SPEC 16 — Seguridad básica (RLS, Auth y cabeceras HTTP)

> **Status:** Implementado
> **Depends on:** SPEC 04 (infraestructura Supabase), SPEC 06 (`games`, `scores`, `game_stats`), SPEC 14 (Auth), SPEC 15 (`scores.user_id` y permisos por columna)
> **Date:** 2026-12-05
> **Objective:** Aplicar y verificar el checklist de `references/security/security-checklist.md`: RLS y permisos mínimos en la base de datos, endurecer los ajustes de Auth de Supabase (incluida una contraseña robusta validada con expresión regular también en la UI) y añadir cabeceras de seguridad en Next.js, dejando documentados los warnings del linter que se aceptan.

## Por qué existe este spec

El checklist de seguridad y el linter de Supabase (`get_advisors`, 2026-12-05) señalan cinco puntos: dos funciones `SECURITY DEFINER` ejecutables vía `/rest/v1/rpc/*`, la protección de contraseñas filtradas desactivada y tres tareas del checklist (RLS, ajustes de Auth, cabeceras). Se inspeccionó el estado real antes de escribir el spec:

- `games` y `scores` ya tienen RLS activo, con una única política `SELECT` pública cada una (`games_select_public`, `scores_select_public`); no hay políticas de escritura.
- `game_stats` es una vista con `security_invoker=true` (RLS no aplica a vistas; hereda el de las tablas), pero `anon` y `authenticated` tienen concedidos `INSERT`, `UPDATE`, `DELETE` y `TRUNCATE` sobre ella (los grants por defecto del schema `public`). No son explotables hoy (la vista agrega), pero sobran.
- `public.rls_auto_enable()` es la función del event trigger `ensure_rls` (activa RLS en tablas nuevas de `public`); no debe poder llamarse por RPC.
- `submit_score` **debe** seguir siendo pública: los invitados puntúan. Sus warnings son intencionales.
- `lib/auth.ts` ya valida `PASSWORD_MIN = 8` en el cliente, pero `supabase/config.jsonc` declara `minimum_password_length: 6`; el servidor es la barrera real.

## Alcance

**Dentro:**

- **Migración de endurecimiento** `supabase/migrations/<ts>_security_hardening.sql`, idempotente:
    - `alter table ... enable row level security` en `games` y `scores` (ya activo; garantiza el estado).
    - `revoke insert, update, delete, truncate, trigger, references on public.game_stats from anon, authenticated` y `grant select` (se mantiene solo lectura); `alter view public.game_stats set (security_invoker = true)`.
    - `revoke insert, update, delete, truncate on public.games, public.scores from anon, authenticated` (la escritura solo pasa por `submit_score`), sin tocar los `SELECT` por columna de `scores` del SPEC 15.
    - `revoke execute on function public.rls_auto_enable() from public, anon, authenticated`; el event trigger sigue funcionando porque lo ejecuta el rol que dispara el DDL.
    - `submit_score` conserva `execute` para `anon` y `authenticated` y `revoke ... from public` explícito para dejar los grants declarados en una migración.
- **Ajustes de Auth** (panel de Supabase, manuales y documentados):
    - Longitud mínima de contraseña: **8** (alineada con `PASSWORD_MIN` de `lib/auth.ts`); reflejarlo en `supabase/config.jsonc` (`minimum_password_length: 8`).
    - **Requisitos de contraseña** en el panel (_Password Requirements_): «minúsculas, mayúsculas, dígitos y símbolos»; reflejarlo en `config.jsonc` (`password_requirements: "lower_upper_letters_digits_symbols"`). Así el servidor aplica la misma regla que la regex del cliente.
    - **Leaked password protection** activada (HaveIBeenPwned). Si el plan de Supabase no lo permite (Free), queda como **excepción documentada**.
    - **Límite de tasa de registros por IP**: revisar y fijar el límite de _sign-ups/sign-ins_ por IP en el panel (_Authentication → Rate Limits_); reflejarlo en `rate_limit.sign_in_sign_ups` de `config.jsonc`.
- **Cabeceras de seguridad** en `next.config.ts` mediante `headers()`, para `source: "/(.*)"`: `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin` (las tres del checklist).
- **Validación de contraseña con expresión regular** en `lib/auth.ts`: `PASSWORD_REGEX` exige mínimo 8 caracteres con al menos una minúscula, una mayúscula, un dígito y un símbolo. `validatePassword(raw)` pasa a usarla (hoy solo comprueba la longitud) y la reutilizan `components/auth-form.tsx` (registro) y `components/reset-password-form.tsx` (restablecer), de modo que una contraseña que no cumple **nunca se envía** a `signUp` ni a `updateUser`.
- **UI de validación**: en el registro y en el restablecimiento, bajo el campo de contraseña, una lista de requisitos (8+ caracteres, minúscula, mayúscula, número, símbolo) que marca cada uno como cumplido o pendiente mientras se escribe; al enviar con una contraseña inválida se muestra el mensaje de error del formulario (`AUTH_MESSAGES.weak_password`, actualizado para nombrar los requisitos), el campo se marca como inválido (`aria-invalid`, descrito con `aria-describedby`) y no se llama a Supabase. El inicio de sesión **no** aplica la regla (las cuentas existentes pueden tener contraseñas antiguas más débiles). Se reutilizan los tokens y clases de `app/globals.css`; el diseño de la lista se hace con `/frontend-design`.
- **Mensaje de error del servidor** de contraseña débil o filtrada: comprobar que `lib/auth.ts` mapea el error `weak_password` de Supabase a un aviso en español; añadir el mapeo si falta (el cliente y el servidor aplican las mismas reglas, pero el servidor es la barrera real).
- **Documentación**: sección «Seguridad» en `README.md` con los pasos manuales del panel, los warnings aceptados y la razón; actualizar `CLAUDE.md` (capa de datos y notas de arquitectura).
- Regenerar `lib/supabase/database.types.ts` si la migración cambia algo del esquema expuesto (no se espera).

| Elemento                                          | Cambio                                                                                                                           |
| ------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| `supabase/migrations/<ts>_security_hardening.sql` | Nuevo: RLS garantizado, revocaciones de escritura, `rls_auto_enable` sin `execute`                                               |
| `supabase/config.jsonc`                           | `minimum_password_length: 8`; `password_requirements`; `rate_limit.sign_in_sign_ups` revisado                                    |
| `components/auth-form.tsx`                        | Lista de requisitos y error en el registro; no envía contraseñas inválidas                                                       |
| `components/reset-password-form.tsx`              | Igual que el registro para la nueva contraseña                                                                                   |
| `app/globals.css`                                 | Estilos de la lista de requisitos con los tokens existentes                                                                      |
| `next.config.ts`                                  | Añade `headers()` con las 3 cabeceras                                                                                            |
| `lib/auth.ts`                                     | `PASSWORD_REGEX`, `PASSWORD_RULES`, `validatePassword` con regex, mensaje `weak_password`; mapeo del error del servidor si falta |
| `README.md`, `CLAUDE.md`                          | Sección de seguridad y warnings aceptados                                                                                        |

**Fuera de alcance (para otros specs):**

- `Content-Security-Policy` (con nonces es complejo en Next 16 con `cacheComponents` y puede romper el canvas, OAuth y las fuentes).
- `Strict-Transport-Security` y `Permissions-Policy` (el usuario eligió solo las tres del checklist).
- Rate limit o anti-spam dentro de `submit_score`, captcha en el registro y anti-trampas del score (sigue calculándose en el cliente).
- Revocar `submit_score` a `anon` (cambiaría el producto: los invitados dejarían de puntuar).
- Mover `rls_auto_enable` a otro schema.
- Tests automatizados de seguridad, auditoría de dependencias y revisión de secretos en el historial de git.
- MFA, rotación de claves y políticas de sesión.

## Modelo de datos

Este spec no introduce tablas ni columnas nuevas. Solo cambia permisos sobre objetos existentes:

```sql
-- supabase/migrations/<timestamp>_security_hardening.sql (idempotente)

alter table public.games  enable row level security;
alter table public.scores enable row level security;

-- Escritura directa: nunca. Las puntuaciones entran solo por submit_score.
revoke insert, update, delete, truncate on public.games, public.scores from anon, authenticated;

-- game_stats: vista de solo lectura, con los permisos del que consulta.
alter view public.game_stats set (security_invoker = true);
revoke all on public.game_stats from anon, authenticated;
grant select on public.game_stats to anon, authenticated;

-- Función del event trigger: no es una RPC pública.
revoke execute on function public.rls_auto_enable() from public, anon, authenticated;

-- submit_score es pública por diseño (invitados): grants explícitos.
revoke execute on function public.submit_score(text, text, integer) from public;
grant  execute on function public.submit_score(text, text, integer) to anon, authenticated;
```

Reglas:

- No se tocan los `GRANT SELECT` por columna de `scores` (SPEC 15): `user_id` sigue sin ser legible con la clave publishable.
- El `select` de `games` y `game_stats` sigue abierto a `anon` y `authenticated` (catálogo y estadísticas públicos).
- Tras `revoke ... from public`, `service_role` y `postgres` conservan sus privilegios.

```ts
// lib/auth.ts
export const PASSWORD_MIN = 8;
// Mínimo 8, con minúscula, mayúscula, dígito y símbolo.
// La clase de símbolos replica la de Supabase (`lower_upper_letters_digits_symbols`).
export const PASSWORD_REGEX =
	/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[!@#$%^&*()_+\-=\[\]{};':"\\|<>?,./`~]).{8,}$/;

// Requisitos individuales para la lista de la UI (misma fuente de verdad).
export const PASSWORD_RULES = [
	{
		id: "length",
		label: "Mínimo 8 caracteres",
		test: (p: string) => p.length >= PASSWORD_MIN,
	},
	{
		id: "lower",
		label: "Una minúscula",
		test: (p: string) => /[a-z]/.test(p),
	},
	{
		id: "upper",
		label: "Una mayúscula",
		test: (p: string) => /[A-Z]/.test(p),
	},
	{ id: "digit", label: "Un número", test: (p: string) => /\d/.test(p) },
	{
		id: "symbol",
		label: "Un símbolo",
		test: (p: string) => /[!@#$%^&*()_+\-=\[\]{};':"\\|<>?,./`~]/.test(p),
	},
] as const;
```

```ts
// next.config.ts
const securityHeaders = [
	{ key: "X-Content-Type-Options", value: "nosniff" },
	{ key: "X-Frame-Options", value: "DENY" },
	{ key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
];
// headers: async () => [{ source: "/(.*)", headers: securityHeaders }]
```

## Plan de implementación

Antes de empezar, leer en `node_modules/next/dist/docs/01-app` la referencia de `headers` en `next.config` (Next 16.4.6) y, con el MCP `search_docs` de Supabase, la sección de _Password security_ y _Rate limits_. Cada paso termina con `npx tsc --noEmit` y `npm run lint` sin errores y con el sitio funcional.

1. **Línea base.** Guardar la salida actual de `get_advisors` (security) y de los grants/políticas de `public` (`pg_policies`, `information_schema.role_table_grants`) para poder comparar al final. Sin cambios de código.
2. **Migración de permisos.** Escribir `supabase/migrations/<ts>_security_hardening.sql` con el contenido del modelo de datos. Probar con `npx supabase db push --remote --dry-run`, aplicar con `npx supabase db push --remote` y regenerar los tipos si cambian. Verificar: el catálogo, el leaderboard, el Salón de la Fama y una partida de invitado que guarda puntuación siguen funcionando.
3. **Comprobación como atacante (solo lectura/inofensiva).** Con la clave publishable, comprobar que `POST /rest/v1/scores`, `PATCH`/`DELETE` sobre `games` y `scores`, y `POST /rest/v1/rpc/rls_auto_enable` devuelven error de permisos, y que `GET /rest/v1/scores?select=user_id` sigue fallando. Anotar los resultados.
4. **Cabeceras HTTP.** Añadir `headers()` a `next.config.ts` con las tres cabeceras. Verificar con `npm run build && npm start` y `curl -I http://localhost:3000/` (y una ruta anidada como `/juegos`) que aparecen. Comprobar que el login con Google/GitHub, el formulario de contacto (Resend), las fuentes y los 5 juegos siguen funcionando.
5. **Ajustes de Auth (manual).** En el panel de Supabase: _Authentication → Policies/Providers → Email_: longitud mínima 8 y activar _Leaked password protection_ (si el plan no lo permite, anotar la excepción); _Authentication → Rate Limits_: revisar el límite de sign-ups/sign-ins por IP. Reflejar `minimum_password_length` y `rate_limit.sign_in_sign_ups` en `supabase/config.jsonc`.
6. **Regex de contraseña en el cliente.** En `lib/auth.ts` añadir `PASSWORD_REGEX` y `PASSWORD_RULES`, hacer que `validatePassword` use la regex y actualizar `AUTH_MESSAGES.weak_password` para nombrar los requisitos. Probar en la consola de Node o en el navegador una tabla de casos (ver criterios). Sin cambios de UI todavía: el registro y el restablecimiento ya rechazan lo inválido porque llaman a `validatePassword`.
7. **UI de requisitos.** Con `/frontend-design`, crear la lista de requisitos (marcados en vivo con `PASSWORD_RULES`) en `components/auth-form.tsx` (solo en modo registro) y `components/reset-password-form.tsx`; sustituir el texto «Mínimo 8 caracteres.» por la lista; mostrar el error y marcar el campo con `aria-invalid` cuando se intente enviar una contraseña inválida, sin llamar a Supabase (verificar en la pestaña de red). Estilos en `app/globals.css` con los tokens existentes. Comprobar escritorio y móvil.
8. **Mensajes de error de Auth del servidor.** Registrar vía API (sin pasar por la UI) con una contraseña de 7 caracteres, una sin símbolo y, si está disponible, una filtrada conocida; comprobar que el servidor las rechaza y que `components/auth-form.tsx` muestra un aviso en español y no un error crudo. Añadir el mapeo `weak_password` en `lib/auth.ts` solo si falta.
9. **Documentación y cierre.** Añadir «Seguridad» a `README.md` (pasos manuales, warnings aceptados con su razón) y actualizar `CLAUDE.md`. Volver a ejecutar `get_advisors` y comparar con la línea base del paso 1. `npm run build`.

## Criterios de aceptación

- [ ] `npm run build`, `npm run lint` y `npx tsc --noEmit` terminan sin errores ni warnings nuevos.
- [ ] La migración `<ts>_security_hardening.sql` está versionada en `supabase/migrations/` y se aplica sin errores (`--dry-run` incluido); ejecutarla dos veces no falla.
- [ ] `games` y `scores` tienen RLS activo (`relrowsecurity = true`) y solo la política `SELECT` pública; `game_stats` tiene `security_invoker=true`.
- [ ] Con la clave publishable, `INSERT`, `UPDATE`, `DELETE` sobre `games` y `scores` devuelven error de permisos.
- [ ] `anon` y `authenticated` solo tienen `SELECT` sobre `game_stats` (sin `INSERT`, `UPDATE`, `DELETE` ni `TRUNCATE`).
- [ ] `select user_id from scores` con la clave publishable sigue fallando (SPEC 15 intacto).
- [ ] `POST /rest/v1/rpc/rls_auto_enable` con la clave publishable devuelve error de permisos, y crear una tabla nueva en `public` sigue activando RLS automáticamente (el event trigger funciona).
- [ ] Un invitado y un usuario con sesión siguen pudiendo guardar una puntuación con `submit_score`; el leaderboard y el Salón de la Fama cargan igual que antes.
- [ ] `get_advisors` (security) ya no lista `rls_auto_enable`; solo quedan los warnings aceptados de `submit_score` (anon y authenticated) y, si el plan lo impide, `auth_leaked_password_protection`.
- [ ] `PASSWORD_REGEX` acepta `Abcdef1!` y `Arcade#Vault9`, y rechaza `Abcde1!` (7 caracteres), `abcdefg1!` (sin mayúscula), `ABCDEFG1!` (sin minúscula), `Abcdefgh!` (sin dígito) y `Abcdefg12` (sin símbolo).
- [ ] En el registro y en el restablecimiento, la lista de requisitos marca en vivo cada regla cumplida o pendiente mientras se escribe.
- [ ] Enviar el registro o el restablecimiento con una contraseña que no cumple la regex muestra el mensaje de error, marca el campo con `aria-invalid` y **no genera ninguna petición** a Supabase Auth (verificado en la pestaña de red).
- [ ] El inicio de sesión no aplica la regex: una cuenta con contraseña antigua más débil sigue pudiendo entrar.
- [ ] El servidor rechaza por API una contraseña de 7 caracteres y una sin símbolo, y la interfaz muestra un aviso en español.
- [ ] `password_requirements` está en `supabase/config.jsonc` y en el panel con el mismo valor que la regex del cliente.
- [ ] La lista de requisitos se ve bien y no desborda en móvil (retrato) ni en escritorio.
- [ ] La protección de contraseñas filtradas está activada en el panel, o la excepción por plan está anotada en `README.md`.
- [ ] El límite de registros por IP está revisado y su valor anotado en `README.md` y `supabase/config.jsonc`.
- [ ] `curl -I` sobre `/`, `/juegos` y `/about` devuelve `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY` y `Referrer-Policy: strict-origin-when-cross-origin`.
- [ ] El login con Google y GitHub, el formulario de contacto y los 5 juegos funcionan sin errores en la consola con las cabeceras activas.
- [ ] `README.md` tiene la sección «Seguridad» con los pasos manuales y los warnings aceptados con su razón; `CLAUDE.md` está actualizado.
- [ ] `lib/games/**` y `references/` no tienen cambios en el diff.

## Decisiones

- **Sí:** revocar `execute` de `rls_auto_enable` a `public`, `anon` y `authenticated`. Es la función de un event trigger, no una API; el trigger sigue funcionando. Decisión del usuario.
- **Sí:** aceptar y documentar los warnings de `submit_score`. Es una RPC pública por diseño (los invitados puntúan) y valida el juego, el nombre y la puntuación internamente. Decisión del usuario.
- **No:** revocar `submit_score` a `anon`. Cambiaría el producto y no es seguridad básica.
- **No:** rate limit dentro de `submit_score` en este spec. Toca el modelo de datos (necesita registrar intentos); merece su propio spec.
- **Sí:** auditar y blindar RLS con una migración idempotente en vez de solo verificar. Deja el estado seguro declarado en el repositorio y no depende de lo que haya en el panel. Decisión del usuario.
- **Sí:** quitar escritura a `anon`/`authenticated` sobre `games`, `scores` y `game_stats`. Defensa en profundidad: RLS ya bloquea, pero los grants por defecto sobran.
- **Sí:** ajustes de Auth manuales en el panel, documentados en `README.md`, más reflejo en `config.jsonc`. Decisión del usuario; `config.jsonc` es la referencia versionada.
- **Sí:** regex de contraseña (8+, minúscula, mayúscula, dígito, símbolo) validada en el cliente **y** en el servidor (`password_requirements`). Petición del usuario: el cliente evita enviar a autenticar una contraseña que el servidor rechazaría; el servidor sigue siendo la barrera real.
- **Sí:** una sola fuente de verdad (`PASSWORD_REGEX` y `PASSWORD_RULES` en `lib/auth.ts`) para la validación y la lista de la UI, para que no diverjan.
- **Sí:** clase de símbolos explícita igual a la de Supabase, y no `[^A-Za-z0-9]`. Con la negación, el cliente aceptaría espacios o acentos que el servidor podría rechazar.
- **No:** aplicar la regex al inicio de sesión. Bloquearía a cuentas con contraseñas antiguas más débiles.
- **No:** medidor de fortaleza (zxcvbn) ni bloqueo del botón. Basta la lista de requisitos y el error al enviar.
- **Sí:** longitud mínima 8 en servidor. El cliente ya exige 8; el servidor con 6 permitía saltarse la regla llamando a la API.
- **Sí:** si el plan no incluye _leaked password protection_, excepción documentada y no bloqueante. Decisión del usuario.
- **Sí:** solo las tres cabeceras del checklist. Decisión del usuario; menor riesgo de romper OAuth, Resend, fuentes y canvas.
- **No:** CSP, HSTS y Permissions-Policy en este spec (ver fuera de alcance).

## Riesgos

| Riesgo                                                                                                                 | Mitigación                                                                                                                                           |
| ---------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| Revocar grants rompe una consulta existente (catálogo, leaderboard, `game_stats`)                                      | Línea base en el paso 1, `--dry-run`, y verificación funcional inmediata tras aplicar la migración                                                   |
| Revocar `execute` de `rls_auto_enable` deja de activar RLS en tablas nuevas                                            | El event trigger lo invoca el rol que ejecuta el DDL, no `anon`/`authenticated`; criterio de aceptación que crea una tabla de prueba y comprueba RLS |
| `X-Frame-Options: DENY` impide incrustar el sitio (p. ej. en un iframe de otra web o de Vercel preview)                | Aceptado: es el comportamiento buscado; no hay iframes propios en la app                                                                             |
| `Referrer-Policy` afecta al avatar de Google (`referrerPolicy="no-referrer"` ya en `<img>`)                            | `strict-origin-when-cross-origin` no rompe esa imagen, que ya envía `no-referrer`; verificar con una cuenta Google                                   |
| Los símbolos aceptados por la regex y por Supabase difieren y una contraseña pasa el cliente pero falla en el servidor | Clase de símbolos copiada de la documentación de Supabase; paso 8 prueba por API; el error del servidor se muestra con aviso en español              |
| Subir la longitud mínima a 8 bloquea cuentas existentes con contraseñas de 6-7 caracteres                              | El mínimo solo aplica a contraseñas nuevas o cambiadas; las cuentas existentes siguen entrando                                                       |
| Leaked password protection no disponible en el plan Free                                                               | Excepción documentada en `README.md` y en este spec; el warning del linter queda registrado como aceptado                                            |
| Los cambios del panel no quedan en el repositorio y se pierden en otro proyecto                                        | `config.jsonc` y `README.md` registran los valores; el criterio de aceptación exige ambos                                                            |

## Qué **no** está en este spec

- Content-Security-Policy, HSTS y Permissions-Policy.
- Rate limit o captcha dentro de `submit_score` o del registro.
- Anti-trampas del score, MFA y gestión de sesiones.
- Cambios en `submit_score` más allá de declarar sus grants.
- Tests automatizados y auditorías de dependencias.

Cada uno de estos puntos, si se aborda, va en su propio spec.
