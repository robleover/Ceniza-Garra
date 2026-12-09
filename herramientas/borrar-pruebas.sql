-- Borra de la tabla "ranking" de Supabase las partidas de prueba.
-- Úsalo en: Supabase > SQL Editor. Corre primero el SELECT para ver qué se borrará.

-- 1) Revisar (no borra nada):
select id, creado, mazmorra, nombre, total
from public.ranking
where lower(nombre) = 'prueba'
order by creado;

-- 2) Borrar (descomenta y ejecuta cuando la lista de arriba sea la correcta):
-- delete from public.ranking
-- where lower(nombre) = 'prueba';

-- Para borrar una sola fila por su id, en vez de por nombre:
-- delete from public.ranking where id = 123;
