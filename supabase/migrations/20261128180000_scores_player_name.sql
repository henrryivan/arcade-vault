-- SPEC 06 (revisión): el nombre del jugador pasa de 3 iniciales a 3-20 caracteres.
-- Permitido: A-Z, 0-9, '_' y '-', con espacios simples entre palabras
-- (sin espacio al inicio ni al final, ni espacios dobles).
-- La columna y el parámetro siguen llamándose `initials` / `p_initials` para no cambiar firmas ni tipos.
-- La regla nueva incluye todo lo que aceptaba la anterior, así que valida aunque ya haya filas.

alter table public.scores drop constraint scores_initials_check;
alter table public.scores add constraint scores_initials_check
  check (initials ~ '^(?=.{3,20}$)[A-Z0-9_-]+( [A-Z0-9_-]+)*$');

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

  insert into public.scores (game_id, initials, score)
  values (p_game_id, p_initials, p_score)
  returning id into v_id;

  return v_id;
end;
$$;

revoke execute on function public.submit_score(text, text, integer) from public;
revoke execute on function public.submit_score(text, text, integer) from anon, authenticated;
grant  execute on function public.submit_score(text, text, integer) to anon, authenticated;
