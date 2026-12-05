-- SPEC 15: las puntuaciones guardan el id del usuario autenticado (nulo para invitados).
-- `initials` sigue siendo el nombre que el jugador escribió en esa partida; `user_id` es la identidad estable.

alter table public.scores
  add column user_id uuid null references auth.users (id) on delete set null;

create index scores_user_id_idx on public.scores (user_id);

-- `user_id` no debe poder leerse con la clave publishable: los UUID de cuenta no son públicos.
-- Hoy anon/authenticated tienen SELECT a nivel de tabla (cubriría la columna nueva): se sustituye
-- por permisos por columna. La política RLS `scores_select_public` sigue filtrando filas igual.
-- La vista game_stats (security_invoker) solo usa game_id y score, así que sigue funcionando.
revoke select on public.scores from anon, authenticated;
grant select (id, game_id, initials, score, created_at) on public.scores to anon, authenticated;

-- submit_score: misma firma y mismas validaciones; ahora guarda auth.uid() (null si no hay sesión).
-- El id nunca viene del cliente. Si el JWT es válido pero la cuenta ya no existe, se guarda null
-- en lugar de fallar por la clave foránea.
create or replace function public.submit_score(p_game_id text, p_initials text, p_score integer)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_max integer;
  v_id  uuid;
begin
  select g.max_score into v_max from public.games g where g.id = p_game_id;
  if v_max is null then
    raise exception 'invalid_game';
  end if;
  if p_initials is null or p_initials !~ '^(?=.{3,20}$)[A-Z0-9_-]+( [A-Z0-9_-]+)*$' then
    raise exception 'invalid_initials';
  end if;
  if p_score is null or p_score < 0 or p_score > v_max then
    raise exception 'invalid_score';
  end if;

  insert into public.scores (game_id, initials, score, user_id)
  values (
    p_game_id,
    p_initials,
    p_score,
    (select u.id from auth.users u where u.id = auth.uid())
  )
  returning id into v_id;

  return v_id;
end;
$$;

revoke execute on function public.submit_score(text, text, integer) from public;
revoke execute on function public.submit_score(text, text, integer) from anon, authenticated;
grant  execute on function public.submit_score(text, text, integer) to anon, authenticated;
