-- Cuentas: cada partida puede quedar ligada al usuario que ingresó con Google.
-- Ejecutar una vez en Supabase → SQL Editor, ANTES de desplegar la función.
alter table public.partidas add column if not exists usuario uuid references auth.users(id) on delete cascade;
create index if not exists partidas_usuario on public.partidas (usuario, actualizado desc) where not terminada;
