-- Columnas nuevas para el alta de proyectos (correr una vez en Supabase > SQL Editor)
-- Sin valor por defecto a propósito: los proyectos viejos quedan en NULL y no generan avisos.
alter table proyectos add column if not exists levantamiento_tecnico boolean;
alter table proyectos add column if not exists requiere_factura boolean;

-- Solo si al guardar un proyecto PDBT sale un error de "check constraint" en la columna tipo,
-- primero revisa qué valores permite:
--   select conname, pg_get_constraintdef(oid) from pg_constraint
--   where conrelid = 'proyectos'::regclass and contype = 'c';
