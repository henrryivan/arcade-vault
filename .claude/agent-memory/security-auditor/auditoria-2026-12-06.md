---
name: auditoria-2026-12-06
description: Primera auditoría completa (BD + app) tras SPEC 16 en rama spec-16-seguridad-basica; hallazgos abiertos y resultados de pruebas activas
metadata:
    type: project
---

Auditoría `completa` del 2026-12-06 (rama `spec-16-seguridad-basica`, commit 6eda3ce). Sin regresiones críticas frente a SPEC 14/15/16.

**Hallazgos (todos ABIERTOS al cerrar la sesión):**

- H1 Media · App: `safeNextPath` (`lib/auth.ts`) se salta con tab/CR/LF: `next=%2F%09%2Fevil.com` -> `"/\t/evil.com"` pasa el filtro y `new URL()` elimina el tab -> `http://evil.com/`. Verificado con node; en runtime solo alcanzable tras un intercambio válido (`token_hash` del propio atacante no necesita PKCE). Arreglo: rechazar `[\x00-\x1f\\]` en todo el valor o comparar `new URL(next, origin).origin === origin`.
- H2 Media · Auth: `supabase/config.jsonc` tiene `auth.email.enable_confirmations: false` (README y SPEC 14 dicen activado). Deriva de la referencia versionada; el panel no se puede comprobar por SQL.
- H3 Baja · BD: `anon`/`authenticated` conservan `TRIGGER` y `REFERENCES` en `games` y `scores` (la migración de SPEC 16 solo revocó insert/update/delete/truncate).
- H4 Baja · BD: default privileges de `public` (owners `postgres` y `supabase_admin`) dan `arwdDxtm` en tablas y `EXECUTE` en funciones a `anon`/`authenticated`: toda función nueva (incluida SECURITY DEFINER) nace pública.
- H5 Baja · Auth: `secure_password_change: false` en config: con sesión robada se cambia la contraseña sin reautenticar.
- H6 Info: `rls_auto_enable` con `search_path=pg_catalog` (no `''`) y no está en las migraciones del repo (creada desde el panel); `X-Powered-By: Next.js` presente; `email.max_frequency: "1s"` en config; clave legacy `anon` (JWT) sigue habilitada.

**Pruebas activas OK:** POST/PATCH/DELETE en `scores`/`games` -> 42501; `select=user_id` y `select=*` en `scores` -> 42501; `rpc/rls_auto_enable` -> 42501; `submit_score` con juego/nombre/puntuación inválidos -> P0001 `invalid_*`; parámetro extra `p_user_id` -> PGRST202; POST `game_stats` -> 55000 (vista no actualizable). Cabeceras OK en `/`, `/juegos`, `/about`, `/auth`, `/salon`; redirecciones de `/auth/confirm` y `/auth/callback` sin código -> 303 interno.

**How to apply:** en la próxima auditoría comprobar primero si H1-H5 siguen abiertos y marcarlos resueltos aquí.
