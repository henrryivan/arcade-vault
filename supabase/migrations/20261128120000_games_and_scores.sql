-- SPEC 06: tablas games y scores, vista game_stats, RPC submit_score y RLS.

create table public.games (
  id         text primary key,                       -- slug: 'asteroids'
  title      text not null,
  short      text not null,
  long       text not null,
  cat        text not null check (cat in ('ARCADE','PUZZLE','SHOOTER','VERSUS')),
  cover      text not null,                          -- clase CSS: 'cover-asteroides'
  color      text not null check (color in ('cyan','magenta','yellow','green')),
  max_score  integer not null check (max_score > 0), -- tope válido por partida
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create table public.scores (
  id         uuid primary key default gen_random_uuid(),
  game_id    text not null references public.games(id) on delete cascade,
  initials   text not null check (initials ~ '^[A-Z0-9]{3}$'),
  score      integer not null check (score >= 0),
  created_at timestamptz not null default now()
);

create index scores_game_rank_idx on public.scores (game_id, score desc, created_at);
create index scores_created_idx   on public.scores (created_at desc);

create view public.game_stats with (security_invoker = true) as
  select game_id, max(score) as best, count(*) as plays
  from public.scores
  group by game_id;

-- RLS: lectura pública, sin escritura directa (no hay políticas de insert/update/delete).
alter table public.games  enable row level security;
alter table public.scores enable row level security;

create policy "games_select_public" on public.games
  for select to anon, authenticated using (true);
create policy "scores_select_public" on public.scores
  for select to anon, authenticated using (true);

-- Defensa en profundidad: sin privilegios de escritura para los roles de la API.
revoke insert, update, delete, truncate on public.games  from anon, authenticated;
revoke insert, update, delete, truncate on public.scores from anon, authenticated;

-- Única vía de escritura de puntuaciones.
create function public.submit_score(p_game_id text, p_initials text, p_score integer)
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
  if p_initials is null or p_initials !~ '^[A-Z0-9]{3}$' then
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

-- Seed: solo el juego con motor real.
insert into public.games (id, title, short, long, cat, cover, color, max_score, sort_order)
values (
  'asteroids',
  'ASTEROIDES',
  'Rota, dispara y sobrevive al campo de asteroides.',
  'Pilota tu nave en el vacío, dispara a las rocas y míralas partirse en fragmentos cada vez más rápidos. Recoge el power-up 3x para disparar en abanico. Cada nivel trae más asteroides.',
  'SHOOTER',
  'cover-asteroides',
  'cyan',
  1000000,
  0
);
