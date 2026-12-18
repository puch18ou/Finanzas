-- ============================================================================
--  0036 — Comision por amortizacion anticipada de la hipoteca
-- ============================================================================
--  Porcentaje (decimal: 0.01 = 1 %) que cobra el banco sobre lo que se
--  amortiza antes de tiempo. Lo usa el simulador de amortizaciones de la
--  pagina Hipoteca.
--
--  Columna aditiva con valor por defecto 0: compatible con sync y backups.
-- ============================================================================

ALTER TABLE mortgage ADD COLUMN comision_amortizacion REAL NOT NULL DEFAULT 0;
