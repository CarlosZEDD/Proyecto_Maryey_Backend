BEGIN;
ALTER TABLE usuarios
  ADD COLUMN IF NOT EXISTS intentos integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS bloqueo_hasta timestamptz,
  ADD COLUMN IF NOT EXISTS reset_hash text,
  ADD COLUMN IF NOT EXISTS reset_hasta timestamptz;
ALTER TABLE productos ADD COLUMN IF NOT EXISTS eliminado_en timestamptz;
CREATE TABLE IF NOT EXISTS sesiones (
  id uuid PRIMARY KEY, usuario_id bigint NOT NULL REFERENCES usuarios(id),
  vence timestamptz NOT NULL, cerrada timestamptz
);
CREATE TABLE IF NOT EXISTS log_acceso (
  id bigserial PRIMARY KEY, usuario_id bigint NOT NULL REFERENCES usuarios(id),
  sesion_id uuid NOT NULL REFERENCES sesiones(id),
  evento varchar(7) NOT NULL CHECK (evento IN ('INGRESO','SALIDA')),
  ip text NOT NULL, browser text NOT NULL, fecha_hora timestamptz NOT NULL DEFAULT now(),
  UNIQUE(sesion_id, evento)
);
CREATE INDEX IF NOT EXISTS accesos_usuario ON log_acceso(usuario_id,fecha_hora DESC);
CREATE TABLE IF NOT EXISTS retos (
  id uuid PRIMARY KEY, solucion text NOT NULL, vence timestamptz NOT NULL
);
CREATE INDEX IF NOT EXISTS retos_vence ON retos(vence);
COMMIT;
