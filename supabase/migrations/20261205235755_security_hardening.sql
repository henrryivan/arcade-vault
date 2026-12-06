-- SPEC 16: endurecimiento de permisos (idempotente).

alter table public.games enable row level security;
alter table public.scores enable row level security;

-- Escritura directa: nunca. Las puntuaciones entran solo por submit_score.
revoke insert, update, delete, truncate on public.games, public.scores from anon, authenticated;

-- game_stats: vista de solo lectura, con los permisos de quien consulta.
alter view public.game_stats set (security_invoker = true);
revoke all on public.game_stats from anon, authenticated;
grant select on public.game_stats to anon, authenticated;

-- Función del event trigger: no es una RPC pública.
revoke execute on function public.rls_auto_enable() from public, anon, authenticated;

-- submit_score es pública por diseño (los invitados puntúan): grants explícitos.
revoke execute on function public.submit_score(text, text, integer) from public;
grant execute on function public.submit_score(text, text, integer) to anon, authenticated;
