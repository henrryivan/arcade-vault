-- Arcade Vault: bootstrap de PRODUCCIÓN (estado final de las migraciones 20261128120000 … 20261205235755).
-- Pegar entero en el SQL Editor del dashboard de prod y ejecutar. Idempotente.
-- Regenerar/actualizar cada vez que cambie el esquema (nueva migración).

begin;

-- 1. Tablas -------------------------------------------------------------------
create table if not exists public.games (
  id         text primary key,
  title      text not null,
  short      text not null,
  long       text not null,
  cat        text not null check (cat in ('ARCADE','PUZZLE','SHOOTER','VERSUS')),
  cover      text not null,
  color      text not null check (color in ('cyan','magenta','yellow','green')),
  max_score  integer not null check (max_score > 0),
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.scores (
  id         uuid primary key default gen_random_uuid(),
  game_id    text not null references public.games(id) on delete cascade,
  initials   text not null constraint scores_initials_check
             check (initials ~ '^(?=.{3,20}$)[A-Z0-9_-]+( [A-Z0-9_-]+)*$'),
  score      integer not null check (score >= 0),
  created_at timestamptz not null default now(),
  user_id    uuid null references auth.users (id) on delete set null
);

-- 2. Índices ------------------------------------------------------------------
create index if not exists scores_game_rank_idx on public.scores (game_id, score desc, created_at);
create index if not exists scores_created_idx   on public.scores (created_at desc);
create index if not exists scores_user_id_idx   on public.scores (user_id);

-- 3. Vista --------------------------------------------------------------------
create or replace view public.game_stats with (security_invoker = true) as
  select game_id, max(score) as best, count(*) as plays
  from public.scores
  group by game_id;

-- 4. RLS: lectura pública, sin escritura directa ------------------------------
alter table public.games  enable row level security;
alter table public.scores enable row level security;

drop policy if exists "games_select_public" on public.games;
create policy "games_select_public" on public.games
  for select to anon, authenticated using (true);

drop policy if exists "scores_select_public" on public.scores;
create policy "scores_select_public" on public.scores
  for select to anon, authenticated using (true);

-- 5. Permisos -----------------------------------------------------------------
revoke all on public.games, public.scores, public.game_stats from anon, authenticated;
grant select on public.games      to anon, authenticated;
grant select on public.game_stats to anon, authenticated;
-- user_id NO es legible con la clave publishable.
grant select (id, game_id, initials, score, created_at) on public.scores to anon, authenticated;

-- 6. RPC submit_score (única vía de escritura de puntuaciones) ----------------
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
grant  execute on function public.submit_score(text, text, integer) to anon, authenticated;

-- 7. rls_auto_enable (trigger de Supabase): no es una RPC pública -------------
do $$
begin
  if to_regprocedure('public.rls_auto_enable()') is not null then
    revoke execute on function public.rls_auto_enable() from public, anon, authenticated;
  end if;
end $$;

-- 8. Seed del catálogo (valores idénticos a Dev) ------------------------------
insert into public.games (id, title, short, long, cat, cover, color, max_score, sort_order) values
('asteroids', 'ASTEROIDES', 'Rota, dispara y sobrevive al campo de asteroides.',
 'Pilota tu nave en el vacío, dispara a las rocas y míralas partirse en fragmentos cada vez más rápidos. Recoge el power-up 3x para disparar en abanico. Cada nivel trae más asteroides.',
 'SHOOTER', 'cover-asteroides', 'cyan', 1000000, 0),
('tetris', 'TETRIS', 'Encaja piezas, completa líneas y aguanta la velocidad.',
 'Ocho piezas caen sobre un tablero de 10×20, incluida la tuerca. Rótalas, encájalas y limpia líneas: cuatro de golpe valen 800 puntos por nivel. Cada 10 líneas sube el nivel y la caída se acelera.',
 'PUZZLE', 'cover-tetris', 'green', 500000, 1),
('arkanoid', 'ARKANOID', 'Rebota la bola y derriba los muros de ladrillos.',
 'Mueve la paleta con el ratón o las flechas y rebota la bola contra cinco muros de bloques de colores. Cada bloque vale 10 puntos, tienes 3 vidas y la bola acelera con cada nivel. ¿Podrás limpiar los 5 niveles?',
 'ARCADE', 'cover-arkanoid', 'magenta', 5000, 2),
('snake', 'SNAKE', 'Come frutas, crece y no te muerdas la cola.',
 'Guía a la serpiente por un tablero de 20×15 y come todas las frutas que puedas. Cada fruta vale 10 puntos por nivel, cada 5 frutas subes de nivel y la serpiente se acelera. Un choque con la pared o con tu cuerpo termina la partida.',
 'ARCADE', 'cover-snake-real', 'yellow', 100000, 3),
('frogger', 'FROGGER', 'Cruza la carretera y el río sin convertirte en papilla.',
 'Guía a tu rana a través de una carretera repleta de coches y un río de troncos y tortugas flotantes. Llena las cinco bocas del otro lado para completar la ronda; cada nivel acelera el tráfico y acorta el tiempo. Tres vidas y mucho asfalto por delante.',
 'ARCADE', 'cover-frogger', 'green', 50000, 4)
on conflict (id) do update set
  title = excluded.title, short = excluded.short, long = excluded.long, cat = excluded.cat,
  cover = excluded.cover, color = excluded.color, max_score = excluded.max_score,
  sort_order = excluded.sort_order;

-- 9. (Opcional) registrar migraciones por si algún día usas la CLI -------------
-- create schema if not exists supabase_migrations;
-- create table if not exists supabase_migrations.schema_migrations (
--   version text primary key, statements text[], name text);
-- insert into supabase_migrations.schema_migrations (version, name) values
--  ('20261128120000','games_and_scores'),('20261128180000','scores_player_name'),
--  ('20261129120000','seed_game_tetris'),('20261129180000','seed_game_arkanoid'),
--  ('20261129200000','seed_game_snake'),('20261204053840','seed_game_frogger'),
--  ('20261205222650','scores_user_id'),('20261205235755','security_hardening')
-- on conflict (version) do nothing;

commit;

-- 10. Verificación (esperado: games=5, scores=0, rls_ok=true, policies=2, anon_ve_user_id=false)
select
  (select count(*) from public.games)  as games,
  (select count(*) from public.scores) as scores,
  (select bool_and(relrowsecurity) from pg_class
    where oid in ('public.games'::regclass, 'public.scores'::regclass)) as rls_ok,
  (select count(*) from pg_policies where schemaname = 'public') as policies,
  has_column_privilege('anon', 'public.scores', 'user_id', 'select') as anon_ve_user_id;
