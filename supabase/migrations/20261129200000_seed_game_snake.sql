-- SPEC 09: seed del juego Snake (tablas, vista, RPC y RLS ya existen por SPEC 06).
-- max_score: tablero de 300 celdas, serpiente inicial de 3 => máximo 297 frutas;
-- con 10 × nivel por fruta y un nivel cada 5 frutas el máximo teórico es 89.700.
-- 100000 lo cubre con holgura.

insert into public.games (id, title, short, long, cat, cover, color, max_score, sort_order)
values (
  'snake',
  'SNAKE',
  'Come frutas, crece y no te muerdas la cola.',
  'Guía a la serpiente por un tablero de 20×15 y come todas las frutas que puedas. Cada fruta vale 10 puntos por nivel, cada 5 frutas subes de nivel y la serpiente se acelera. Un choque con la pared o con tu cuerpo termina la partida.',
  'ARCADE',
  'cover-snake-real',
  'yellow',
  100000,
  3
);
