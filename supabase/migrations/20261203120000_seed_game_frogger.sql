-- SPEC 13: seed del juego Frogger (tablas, vista, RPC y RLS ya existen por SPEC 06).
-- max_score: una ronda completa vale como máximo 5 × (13 filas × 10 + 50 + 15 s × 10)
-- + 200 = 1.850 puntos (el bonus de tiempo baja con el nivel). Con ~25 rondas
-- el techo realista ronda 45.000; 50000 lo cubre con holgura.
-- sort_order 4: sigue a Snake (3); comprobar contra `select id, sort_order from games` al aplicar.

insert into public.games (id, title, short, long, cat, cover, color, max_score, sort_order)
values (
  'frogger',
  'FROGGER',
  'Cruza la carretera y el río sin convertirte en papilla.',
  'Guía a tu rana a través de una carretera repleta de coches y un río de troncos y tortugas flotantes. Llena las cinco bocas del otro lado para completar la ronda; cada nivel acelera el tráfico y acorta el tiempo. Tres vidas y mucho asfalto por delante.',
  'ARCADE',
  'cover-frogger',
  'green',
  50000,
  4
);
