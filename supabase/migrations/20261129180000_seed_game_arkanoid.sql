-- SPEC 08: seed del juego Arkanoid (tablas, vista, RPC y RLS ya existen por SPEC 06).
-- max_score: 208 bloques × 10 puntos = 2.080 de máximo real; 5000 deja una holgura de ×2,4.

insert into public.games (id, title, short, long, cat, cover, color, max_score, sort_order)
values (
  'arkanoid',
  'ARKANOID',
  'Rebota la bola y derriba los muros de ladrillos.',
  'Mueve la paleta con el ratón o las flechas y rebota la bola contra cinco muros de bloques de colores. Cada bloque vale 10 puntos, tienes 3 vidas y la bola acelera con cada nivel. ¿Podrás limpiar los 5 niveles?',
  'ARCADE',
  'cover-arkanoid',
  'magenta',
  5000,
  2
);
