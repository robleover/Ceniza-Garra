-- Cuentas: cada partida puede quedar ligada al usuario que ingresó con Google.
-- Ejecutar una vez en Supabase → SQL Editor, ANTES de desplegar la función.
alter table public.partidas add column if not exists usuario uuid references auth.users(id) on delete cascade;
create index if not exists partidas_usuario on public.partidas (usuario, actualizado desc) where not terminada;

-- Fase 3: ranking por cuenta y duelos en el perfil.
alter table public.ranking add column if not exists usuario uuid references auth.users(id) on delete set null;
create index if not exists ranking_usuario on public.ranking (usuario, mazmorra);
-- El ranking sigue siendo público, pero sin mostrar a qué cuenta pertenece cada fila.
revoke select on public.ranking from anon, authenticated;
grant select (id, creado, nombre, total, gano, evento, heroes, mazmorra, logros) on public.ranking to anon, authenticated;

alter table public.duelos add column if not exists usuario_a uuid references auth.users(id) on delete set null;
alter table public.duelos add column if not exists usuario_b uuid references auth.users(id) on delete set null;
