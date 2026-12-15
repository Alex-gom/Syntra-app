-- RFC del cliente en el proyecto (15 dic 2026)
-- Correr una vez en Supabase › SQL Editor. Se puede repetir sin problema.
-- Se pide en el alta solo si el proyecto lleva factura y se ve en Finanzas › Facturación pendiente.
alter table proyectos add column if not exists rfc text;
