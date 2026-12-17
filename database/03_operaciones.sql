-- Los pedidos anteriores siguen siendo pedidos de la tienda. Solo las ventas
-- de mostrador registran un responsable y pueden prescindir de una cuenta cliente.
BEGIN;
ALTER TABLE pedidos
  ALTER COLUMN cliente_id DROP NOT NULL,
  ADD COLUMN IF NOT EXISTS canal text NOT NULL DEFAULT 'TIENDA',
  ADD COLUMN IF NOT EXISTS vendedor_id bigint REFERENCES usuarios(id),
  ADD COLUMN IF NOT EXISTS comprador varchar(120);
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid='pedidos'::regclass AND conname='canal_valido') THEN
    ALTER TABLE pedidos ADD CONSTRAINT canal_valido CHECK (
      (canal='TIENDA' AND cliente_id IS NOT NULL AND vendedor_id IS NULL AND comprador IS NULL)
      OR (canal='DIRECTA' AND vendedor_id IS NOT NULL AND comprador IS NOT NULL
          AND cliente_id IS NULL AND estado='Entregado')
    );
  END IF;
END $$;
ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS eliminado_en timestamptz;
-- Mantener la ficha histórica de cada prenda incluso cuando cambie el catálogo.
ALTER TABLE pedido_detalles ADD COLUMN IF NOT EXISTS prenda jsonb;
ALTER TABLE cotizacion_detalles ADD COLUMN IF NOT EXISTS prenda jsonb;
CREATE OR REPLACE FUNCTION maryey_ficha(var_id bigint) RETURNS jsonb LANGUAGE sql STABLE AS $$
  SELECT jsonb_build_object('nombre',p.nombre,'imagen',coalesce(p.imagen,''),'color',c.nombre,'talla',t.nombre)
  FROM variantes v JOIN productos p ON p.id=v.producto_id
  JOIN colores c ON c.id=v.color_id JOIN tallas t ON t.id=v.talla_id WHERE v.id=var_id
$$;
UPDATE pedido_detalles SET prenda=maryey_ficha(variante_id) WHERE prenda IS NULL;
UPDATE cotizacion_detalles SET prenda=maryey_ficha(variante_id) WHERE prenda IS NULL;
COMMIT;
