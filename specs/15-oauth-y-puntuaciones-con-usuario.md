# SPEC 15 — OAuth (Google y GitHub) y puntuaciones vinculadas al usuario

> **Status:** Implementado
> **Depends on:** SPEC 14 (sesión real de Supabase Auth), SPEC 06 (`scores` y `submit_score`)
> **Date:** 2026-12-05
> **Objective:** Permitir iniciar sesión con Google y GitHub y guardar en cada puntuación el `id` del usuario autenticado (`scores.user_id`) junto al nombre que el jugador escribió, proponiendo su nombre de cuenta en el modal de fin de partida.

## Por qué existe este spec

El SPEC 14 deja Auth real con email y contraseña, pero las puntuaciones siguen siendo anónimas: `submit_score(p_game_id, p_initials, p_score)` solo guarda el nombre que el cliente envía. Un usuario puede cambiar de nombre entre partidas (o usar uno distinto en cada una), así que el nombre no identifica al jugador. Este spec añade la identidad estable (`user_id`) y completa los botones GOOGLE y GITHUB de `/auth` que el SPEC 14 dejó deshabilitados.

## Alcance

**Dentro:**

- **OAuth con Google y GitHub** mediante `signInWithOAuth` y el flujo PKCE con `@supabase/ssr`: Route Handler `app/auth/callback/route.ts` que intercambia el `code` por la sesión (`exchangeCodeForSession`) y redirige a `/`. Los botones GOOGLE y GITHUB de `/auth` pasan de «PRÓXIMAMENTE» a funcionales, también desde la pestaña de registro.
- **Nombre inicial para cuentas OAuth:** se deriva de los metadatos del proveedor (`name`, `full_name`, `user_name`, o el prefijo del correo) con `deriveDisplayName(user)`: MAYÚSCULAS, caracteres no permitidos sustituidos o eliminados, recortado a 20 y, si queda con menos de 3 caracteres, completado con un sufijo numérico. Es solo una **propuesta**; no se escribe en `user_metadata`.
- **Migración** que añade `scores.user_id uuid null references auth.users(id) on delete set null` (índice por `user_id`), y reemplaza `submit_score` para guardar `auth.uid()` en esa columna. La firma de la función **no cambia**, por lo que `lib/actions/scores.ts` no necesita parámetros nuevos.
- **Privacidad de `user_id`:** la lectura pública de `scores` no debe exponer los UUID de los usuarios. Se revoca `select` sobre `user_id` a `anon` y `authenticated` (concesión por columnas para el resto) y se comprueba que `lib/db/scores.ts`, la vista `game_stats` y el Salón de la Fama siguen funcionando.
- **Modal «FIN DEL JUEGO»** (`components/game-player.tsx`): con sesión, el campo de nombre arranca con el nombre del usuario (`user_metadata.name` validado o el derivado de OAuth); el jugador puede editarlo y lo que escriba es lo que se guarda en `initials`, tal cual lo normaliza `normalizeInitials`. Sin sesión (invitado), el modal funciona como hoy y `user_id` queda `null`.
- **Avatar en el navbar** _(ampliación posterior a la implementación, petición del usuario, 2026-12-06)_: a la izquierda del nombre de usuario, antes de «Salir», un círculo de 34 px con la foto de la cuenta (`avatar_url` o `picture` de `user_metadata`, que dejan Google y GitHub; solo URLs `https`) o, si no hay foto o no carga, las **iniciales** del nombre (primera letra de las dos primeras palabras, o las dos primeras letras) sobre un degradado oscuro magenta→cian con anillo cian, coherente con el navbar neón. Aparece también en el menú móvil. Es solo visual: no escribe metadatos ni autoriza nada.
- Regenerar `lib/supabase/database.types.ts` tras la migración.
- Configuración manual en proveedores y en Supabase (ver plan).

| Elemento                                      | Cambio                                                                        |
| --------------------------------------------- | ----------------------------------------------------------------------------- |
| `supabase/migrations/<ts>_scores_user_id.sql` | Nuevo: columna, índice, permisos por columna, `submit_score` con `auth.uid()` |
| `lib/supabase/database.types.ts`              | Regenerado                                                                    |
| `app/auth/callback/route.ts`                  | Nuevo: intercambio de `code` por sesión y redirección segura                  |
| `components/auth-form.tsx`                    | Botones GOOGLE y GITHUB funcionales                                           |
| `lib/auth.ts`                                 | Añade `deriveDisplayName(user)`; mapeo de errores de OAuth                    |
| `components/game-player.tsx`                  | El modal propone el nombre de la cuenta y deja editarlo                       |
| `lib/actions/scores.ts`, `lib/db/*`           | Sin cambios de contrato; solo se verifica que no leen `user_id`               |
| `README.md`, `CLAUDE.md`                      | Documentan OAuth, `user_id` y la configuración de proveedores                 |
| `components/user-avatar.tsx`                  | Nuevo: avatar circular (foto o iniciales) para el navbar                      |
| `components/nav.tsx`                          | Muestra el avatar a la izquierda del nombre (escritorio y menú móvil)         |
| `lib/session.tsx`                             | `User` añade `avatarUrl: string \| null`; el nombre usa `deriveDisplayName`   |
| `lib/auth.ts`                                 | Añade `readAvatarUrl` (solo `https`) e `initialsOf`                           |
| `app/globals.css`                             | Estilos `.nav-user` y `.av-avatar` con los tokens existentes                  |

**Fuera de alcance (para otros specs):**

- Mostrar «mis puntuaciones» o perfil público; endpoint o RPC para consultar por `user_id`.
- Reclamar puntuaciones anónimas anteriores o asociar las de un invitado a una cuenta nueva.
- Vincular o desvincular proveedores manualmente, y borrar cuenta.
- Otros proveedores (Discord, Apple…).
- Anti-trampas: el score sigue calculándose en el cliente.
- Cambios en el leaderboard o el Salón de la Fama más allá de que sigan funcionando.

## Modelo de datos

```sql
-- supabase/migrations/<timestamp>_scores_user_id.sql
alter table public.scores
  add column user_id uuid null references auth.users(id) on delete set null;
create index scores_user_id_idx on public.scores (user_id);

-- user_id no se expone en lecturas públicas (los UUID son datos de cuenta).
revoke select on public.scores from anon, authenticated;
grant  select (id, game_id, initials, score, created_at) on public.scores to anon, authenticated;
-- (la lista de columnas se ajusta a las reales de la tabla al implementar)

-- submit_score: misma firma, ahora guarda auth.uid() (null para invitados).
create or replace function public.submit_score(p_game_id text, p_initials text, p_score integer)
returns uuid language plpgsql security definer set search_path = '' as $$
  -- validaciones actuales sin cambios (invalid_game / invalid_initials / invalid_score)
  insert into public.scores (game_id, initials, score, user_id)
  values (p_game_id, p_initials, p_score, auth.uid());
$$;
```

Reglas:

- `initials` conserva el nombre escrito por el jugador en esa partida (3-20, mismas reglas). `user_id` es la identidad; `initials` es el alias de esa partida, por lo que puede cambiar entre partidas del mismo usuario.
- `user_id` **nunca** viene del cliente: lo fija `auth.uid()` dentro de la función. Un invitado o una sesión caducada guardan `null`.
- Las filas anteriores a la migración quedan con `user_id = null`.
- `on delete set null`: borrar una cuenta conserva la puntuación como anónima en lugar de eliminarla del ranking.

## Plan de implementación

Antes de empezar, leer en `node_modules/next/dist/docs/01-app` la guía de Route Handlers y, en la documentación de Supabase (MCP `search_docs`), los flujos OAuth con PKCE y la concesión de permisos por columna. Inspeccionar el esquema real con `list_tables` y las consultas de `lib/db/scores.ts` antes de la migración. Cada paso termina con `npx tsc --noEmit` y `npm run lint` sin errores y con el sitio funcional.

1. **Proveedores (manual, documentada).** Crear la app OAuth de Google (Google Cloud Console) y la de GitHub; usar como URL de callback `https://lwalpcmwgkfrsrdavqix.supabase.co/auth/v1/callback`. Activar ambos proveedores en Supabase con su _Client ID_ y _Secret_ (los secretos solo en el panel de Supabase, nunca en el repositorio) y añadir `http://localhost:3000/auth/callback` y la URL de producción a las _Redirect URLs_. Anotarlo en `README.md`.
2. **Migración de `scores`.** Escribir la migración con `user_id`, índice, permisos por columna y `submit_score` actualizado. Probar con `npx supabase db push --remote --dry-run` y luego aplicar; regenerar `database.types.ts`. Verificar con consultas como `anon` (vía la API pública) que `user_id` no es legible y que el leaderboard, el Salón de la Fama y `game_stats` siguen respondiendo.
3. **Guardado con identidad.** Comprobar que `submitScoreAction` ya envía la sesión (cliente de servidor con cookies) y que una puntuación con sesión guarda `user_id` y una de invitado guarda `null` (verificado con `execute_sql` de solo lectura). Sin cambios de código previstos; si hiciera falta, ajustar `lib/actions/scores.ts`.
4. **Callback OAuth.** Crear `app/auth/callback/route.ts`: `exchangeCodeForSession(code)`, validación de `next` (solo rutas internas), redirección 303 y salida a `/auth?error=oauth` si falla o el usuario cancela.
5. **Botones y nombre derivado.** Activar GOOGLE y GITHUB en `components/auth-form.tsx` con `signInWithOAuth({ provider, options: { redirectTo: `${origin}/auth/callback` } })`, con estado de carga y errores. Implementar y usar `deriveDisplayName`.
6. **Modal de puntuación.** En `components/game-player.tsx`, con sesión, inicializar el campo con el nombre propuesto, editable; el envío sigue pasando por `normalizeInitials`. El invitado no cambia. Verificar HUD y modal en los 6 juegos.
7. **Verificación y cierre.** Recorrer: login con Google, login con GitHub, partida con sesión (nombre propuesto, nombre editado) y partida de invitado, y comprobar `scores.user_id` en la base de datos. Probar cancelar el consentimiento OAuth. `npm run build`, actualizar `CLAUDE.md` y `README.md`.

## Criterios de aceptación

- [ ] `npm run build`, `npm run lint` y `npx tsc --noEmit` terminan sin errores ni warnings nuevos.
- [ ] `scores` tiene la columna `user_id` (uuid, nullable, FK a `auth.users` con `on delete set null`) y su índice; la migración está versionada en `supabase/migrations/` y `database.types.ts` está regenerado.
- [ ] Iniciar sesión con Google lleva a `/` con sesión activa y el nav muestra el nombre; ídem con GitHub.
- [ ] Cancelar el consentimiento o un error del proveedor lleva a `/auth` con un aviso y sin sesión.
- [ ] `/auth/callback` con `next` externo redirige a `/`.
- [ ] Los botones GOOGLE y GITHUB funcionan desde las pestañas de inicio de sesión y de registro.
- [ ] El nombre propuesto para una cuenta OAuth cumple siempre las reglas del jugador (3-20, A-Z 0-9 espacio `_` `-`), incluso con nombres con acentos, emojis o muy cortos, y no se escribe en `user_metadata`.
- [ ] Con sesión, el modal «FIN DEL JUEGO» arranca con el nombre de la cuenta, el jugador puede editarlo, y la fila guardada tiene `initials` igual al texto enviado y `user_id` igual al `id` del usuario.
- [ ] El mismo usuario puede guardar dos puntuaciones con `initials` distintos y ambas conservan el mismo `user_id`.
- [ ] Una puntuación de invitado guarda `user_id = null` y el modal funciona como antes.
- [ ] Un cliente que llama a `submit_score` por la API con otro `user_id` (o sin sesión) no puede fijar un `user_id` ajeno: el valor siempre es `auth.uid()` o `null`.
- [ ] Con la clave publishable (rol `anon` y `authenticated`) `select user_id from scores` falla o devuelve error de permisos, y `select *` de las consultas de la app no lo incluye; el leaderboard, el Salón de la Fama y `game_stats` cargan igual que antes.
- [ ] Las puntuaciones existentes siguen visibles con `user_id = null`.
- [ ] Eliminar un usuario de prueba deja sus puntuaciones con `user_id = null` y sin error.
- [ ] No hay secretos de OAuth en el repositorio, `.env.example` ni los bundles.
- [ ] `lib/games/**` y `references/` no tienen cambios en el diff.
- [ ] La consola no muestra errores ni warnings en `/auth`, `/auth/callback` ni en el reproductor.
- [ ] Con sesión, el navbar muestra un avatar circular a la izquierda del nombre y antes de «Salir», en escritorio y en el menú móvil: la foto de la cuenta si existe y carga, y si no, las iniciales (p. ej. `HT` para `HENRRY TANDAYPAN`) sobre el degradado neón.
- [ ] Una `avatar_url` que no sea `https` o que falle al cargar no rompe el navbar: se muestran las iniciales.

## Decisiones

- **Sí:** guardar `initials` (lo que el jugador escribe) **y** `user_id`. Decisión del usuario: el nombre puede cambiar entre partidas, y el `id` permite saber de quién es cada puntuación.
- **Sí:** proponer el nombre de la cuenta en el modal, editable. Decisión del usuario («recomendando el nombre del usuario actual»).
- **Sí:** `user_id` lo fija `auth.uid()` en la función, no el cliente. Un parámetro enviado por el cliente sería falsificable.
- **Sí:** mantener la firma de `submit_score`. Evita tocar la Server Action y los tipos de llamada.
- **Sí:** `on delete set null`. Conserva el ranking al borrar una cuenta.
- **Sí:** ocultar `user_id` en la lectura pública con permisos por columna. Los UUID de cuenta no deben ser enumerables desde la clave publishable.
- **Sí:** derivar el nombre de OAuth y no guardarlo. Evita escribir metadatos que el usuario no eligió; el nombre propio se elige en el modal.
- **Sí:** solo Google y GitHub, los dos botones que ya existen en `/auth`. Decisión del usuario.
- **No:** tabla `profiles` ni nombre único. Decisión del usuario en el SPEC 14.
- **No:** reclamar puntuaciones anónimas pasadas. No hay forma fiable de demostrar que eran del usuario.
- **Sí:** avatar en el navbar con foto de OAuth o iniciales, sin subida de imágenes. Decisión del usuario (2026-12-06): reutiliza lo que ya entrega el proveedor, sin Storage ni tabla `profiles`. Se usa `<img>` simple con `referrerPolicy="no-referrer"` (Google puede rechazar fotos con referrer) y no `next/image`, para no configurar dominios remotos.
- **No:** subir o cambiar la foto desde la app, ni avatar para cuentas sin foto más allá de las iniciales. Requeriría Storage y una pantalla de perfil.
- **No:** mostrar «mis puntuaciones» aquí. Requiere decidir cómo exponer los datos del usuario y tiene UI propia.

## Riesgos

| Riesgo                                                                                                       | Mitigación                                                                                                                                                      |
| ------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Revocar `select` en `scores` rompe consultas, la vista `game_stats` o el Salón de la Fama                    | Revisar `lib/db/scores.ts` y la definición de la vista antes del paso 2; probar `--dry-run`; criterio de aceptación de que todo sigue cargando                  |
| La vista `game_stats` (si es `security definer`) o consultas con `select *` fallan por el permiso de columna | Cambiar las consultas a columnas explícitas; comprobar con `get_advisors` el modo de seguridad de la vista                                                      |
| Cuenta duplicada: mismo correo con contraseña y con Google/GitHub                                            | Supabase vincula identidades con el mismo correo verificado; probarlo en el paso 7 y anotar el comportamiento. Un proveedor sin correo verificado no se vincula |
| Proveedor GitHub sin correo público o sin nombre                                                             | `deriveDisplayName` cae al `user_name` y, en último caso, a `PLAYER` más sufijo numérico                                                                        |
| Nombre OAuth con caracteres fuera de las reglas (acentos, emojis, CJK)                                       | Normalización y filtrado en `deriveDisplayName`, con casos probados en el paso 5                                                                                |
| Secretos de OAuth expuestos                                                                                  | Solo en el panel de Supabase; criterio de aceptación que busca secretos en repo y bundles                                                                       |
| Redirect URLs de OAuth mal configuradas (producción vs local)                                                | Paso 1 con ambas URLs y verificación en el paso 7                                                                                                               |
| Sesión caducada mientras se juega: la puntuación se guarda como invitado (`user_id = null`)                  | Aceptado; `proxy.ts` refresca la sesión en cada petición, y la acción de puntuar es una petición. Anotar el caso en la verificación                             |
| El score sigue siendo falsificable aunque ahora tenga dueño                                                  | Fuera de alcance, ya declarado en `CLAUDE.md`; el `user_id` facilita una futura moderación                                                                      |

## Qué **no** está en este spec

- «Mis puntuaciones», perfil o ranking por usuario.
- Reclamar puntuaciones anónimas anteriores.
- Gestión de identidades vinculadas y borrado de cuenta.
- Otros proveedores OAuth.
- Anti-trampas y tests automatizados.

Cada uno de estos puntos, si se aborda, va en su propio spec.
