-- Facturación y seguimiento de pagos (13 dic 2026)
-- Correr una vez en Supabase › SQL Editor. Se puede repetir sin problema.
-- El hub funciona sin estas columnas, pero no guarda "¿Financiado?",
-- "Sistema encendido", "Factura final emitida" ni el folio de cada pago.

-- Por si no se corrió el SQL del 9 dic: si el cliente lleva factura (vacío = aún no decide)
alter table proyectos add column if not exists requiere_factura boolean;

-- Proyecto financiado: nunca queda retenido y puede cerrarse con pagos en curso
alter table proyectos add column if not exists financiado boolean default false;

-- Pasos de cierre: CFE cambió el medidor y el sistema está prendido
alter table proyectos add column if not exists sistema_encendido boolean default false;

-- Pasos de cierre: factura final emitida (solo proyectos que llevan factura)
alter table proyectos add column if not exists factura_final_emitida boolean default false;

-- Folio de la factura o complemento de cada pago de cliente
alter table movimientos add column if not exists folio_factura text;
