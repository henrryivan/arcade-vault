-- SPEC 07: seed del juego Tetris (tablas, vista, RPC y RLS ya existen por SPEC 06).

insert into public.games (id, title, short, long, cat, cover, color, max_score, sort_order)
values (
  'tetris',
  'TETRIS',
  'Encaja piezas, completa líneas y aguanta la velocidad.',
  'Ocho piezas caen sobre un tablero de 10×20, incluida la tuerca. Rótalas, encájalas y limpia líneas: cuatro de golpe valen 800 puntos por nivel. Cada 10 líneas sube el nivel y la caída se acelera.',
  'PUZZLE',
  'cover-tetris',
  'green',
  500000,
  1
);
