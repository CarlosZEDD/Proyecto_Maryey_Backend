-- No hay datos de compra en las versiones anteriores de MARYEY.
-- NULL significa costo desconocido. Cero es un costo confirmado de cero.
BEGIN;
ALTER TABLE productos
  ADD COLUMN IF NOT EXISTS costo_unitario numeric(12,2) CHECK (costo_unitario >= 0);
ALTER TABLE pedido_detalles
  ADD COLUMN IF NOT EXISTS costo_unitario numeric(12,2) CHECK (costo_unitario >= 0);

CREATE TABLE IF NOT EXISTS gastos (
  id bigserial PRIMARY KEY,
  concepto varchar(150) NOT NULL CHECK (length(trim(concepto)) > 0),
  importe numeric(12,2) NOT NULL CHECK (importe > 0),
  fecha date NOT NULL,
  usuario_id bigint NOT NULL REFERENCES usuarios(id),
  creado_en timestamptz NOT NULL DEFAULT now(),
  anulado_en timestamptz,
  anulado_por bigint REFERENCES usuarios(id)
);
CREATE INDEX IF NOT EXISTS idx_gastos_fecha ON gastos(fecha) WHERE anulado_en IS NULL;
CREATE INDEX IF NOT EXISTS idx_pedido_detalles_pedido ON pedido_detalles(pedido_id);
COMMIT;
