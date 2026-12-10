-- Coleccionables: bajas acumuladas y piezas de cada cuenta.
-- Ejecutar una vez en Supabase → SQL Editor, ANTES de desplegar la función. Se puede repetir sin daño.

create table if not exists public.bajas (
  usuario uuid not null references auth.users(id) on delete cascade,
  tipo text not null,
  total integer not null default 0,
  primary key (usuario, tipo)
);

create table if not exists public.coleccion (
  usuario uuid not null references auth.users(id) on delete cascade,
  pieza text not null,
  creado timestamptz not null default now(),
  primary key (usuario, pieza)
);

-- Solo el servidor lee y escribe: sin políticas, nadie entra desde el navegador.
alter table public.bajas enable row level security;
alter table public.coleccion enable row level security;
revoke all on public.bajas, public.coleccion from anon, authenticated;
grant select, insert, update, delete on public.bajas, public.coleccion to service_role;

-- Suma de una vez las bajas de una acción y devuelve los totales de la cuenta.
create or replace function public.sumar_bajas(p_usuario uuid, p_bajas jsonb) returns jsonb
language plpgsql set search_path = public as $$
begin
  insert into bajas (usuario, tipo, total)
  select p_usuario, key, value::integer from jsonb_each_text(p_bajas)
  on conflict (usuario, tipo) do update set total = bajas.total + excluded.total;
  return coalesce((select jsonb_object_agg(tipo, total) from bajas where usuario = p_usuario), '{}'::jsonb);
end $$;

create or replace function public.bajas_totales() returns bigint
language sql stable set search_path = public as $$
  select coalesce(sum(total), 0)::bigint from bajas
$$;

revoke execute on function public.sumar_bajas(uuid, jsonb), public.bajas_totales() from public, anon, authenticated;
grant execute on function public.sumar_bajas(uuid, jsonb), public.bajas_totales() to service_role;

-- Pieza de fundador para las cuentas que ya jugaron (hasta el 1 de enero de 2027, hora de Chile).
insert into public.coleccion (usuario, pieza)
select cuentas.usuario, 'haz-fundador' from (
  select usuario from public.partidas where usuario is not null
  union select usuario_a from public.duelos where usuario_a is not null
  union select usuario_b from public.duelos where usuario_b is not null
) as cuentas
where now() < timestamptz '2027-01-02T03:00:00Z'
on conflict do nothing;
