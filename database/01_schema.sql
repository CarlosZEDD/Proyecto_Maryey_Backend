-- MARYEY | PostgreSQL 14+ | Ejecutar en una base de datos vacía.
-- Normalización: catálogos separados, variantes y detalle de cada documento.
BEGIN;
CREATE TABLE roles (
    id SMALLSERIAL PRIMARY KEY,
    nombre VARCHAR(30) NOT NULL UNIQUE
);
CREATE TABLE usuarios (
    id BIGSERIAL PRIMARY KEY,
    rol_id SMALLINT NOT NULL REFERENCES roles(id),
    nombre VARCHAR(120) NOT NULL,
    email VARCHAR(180) NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    activo BOOLEAN NOT NULL DEFAULT TRUE,
    creado_en TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE categorias (
    id SERIAL PRIMARY KEY,
    nombre VARCHAR(80) NOT NULL UNIQUE
);
CREATE TABLE tallas (
    id SERIAL PRIMARY KEY,
    nombre VARCHAR(30) NOT NULL UNIQUE
);
CREATE TABLE colores (
    id SERIAL PRIMARY KEY,
    nombre VARCHAR(60) NOT NULL UNIQUE
);
CREATE TABLE productos (
    id BIGSERIAL PRIMARY KEY,
    categoria_id INTEGER NOT NULL REFERENCES categorias(id),
    nombre VARCHAR(160) NOT NULL,
    descripcion TEXT NOT NULL DEFAULT '',
    precio NUMERIC(12,2) NOT NULL CHECK (precio >= 0),
    imagen TEXT,
    activo BOOLEAN NOT NULL DEFAULT TRUE,
    creado_en TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE variantes (
    id BIGSERIAL PRIMARY KEY,
    producto_id BIGINT NOT NULL REFERENCES productos(id),
    talla_id INTEGER NOT NULL REFERENCES tallas(id),
    color_id INTEGER NOT NULL REFERENCES colores(id),
    stock INTEGER NOT NULL DEFAULT 0 CHECK (stock >= 0),
    UNIQUE(producto_id, talla_id, color_id)
);
CREATE TABLE movimientos_inventario (
    id BIGSERIAL PRIMARY KEY,
    variante_id BIGINT NOT NULL REFERENCES variantes(id),
    usuario_id BIGINT REFERENCES usuarios(id),
    tipo VARCHAR(20) NOT NULL CHECK (tipo IN ('ENTRADA','SALIDA','AJUSTE')),
    cantidad INTEGER NOT NULL CHECK (cantidad > 0),
    observacion TEXT,
    creado_en TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE pedidos (
    id BIGSERIAL PRIMARY KEY,
    cliente_id BIGINT NOT NULL REFERENCES usuarios(id),
    estado VARCHAR(20) NOT NULL DEFAULT 'Pendiente'
        CHECK (estado IN ('Pendiente','Preparando','Entregado','Cancelado')),
    total NUMERIC(12,2) NOT NULL CHECK (total >= 0),
    creado_en TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE pedido_detalles (
    id BIGSERIAL PRIMARY KEY,
    pedido_id BIGINT NOT NULL REFERENCES pedidos(id),
    variante_id BIGINT NOT NULL REFERENCES variantes(id),
    cantidad INTEGER NOT NULL CHECK (cantidad > 0),
    precio_unitario NUMERIC(12,2) NOT NULL CHECK (precio_unitario >= 0),
    subtotal NUMERIC(12,2) GENERATED ALWAYS AS (cantidad * precio_unitario) STORED
);
CREATE TABLE cotizaciones (
    id BIGSERIAL PRIMARY KEY,
    usuario_id BIGINT NOT NULL REFERENCES usuarios(id),
    cliente_nombre VARCHAR(120) NOT NULL,
    estado VARCHAR(20) NOT NULL DEFAULT 'Vigente'
        CHECK (estado IN ('Vigente','Aceptada','Vencida')),
    creado_en TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    valido_hasta DATE,
    total NUMERIC(12,2) NOT NULL DEFAULT 0
);
CREATE TABLE cotizacion_detalles (
    id BIGSERIAL PRIMARY KEY,
    cotizacion_id BIGINT NOT NULL REFERENCES cotizaciones(id),
    variante_id BIGINT NOT NULL REFERENCES variantes(id),
    cantidad INTEGER NOT NULL CHECK (cantidad > 0),
    precio_unitario NUMERIC(12,2) NOT NULL CHECK (precio_unitario >= 0)
);
CREATE TABLE auditoria (
    id BIGSERIAL PRIMARY KEY,
    usuario_id BIGINT REFERENCES usuarios(id),
    accion VARCHAR(100) NOT NULL,
    detalle TEXT,
    creado_en TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_productos_categoria ON productos(categoria_id);
CREATE INDEX idx_pedidos_fecha ON pedidos(creado_en);
CREATE INDEX idx_pedidos_cliente ON pedidos(cliente_id);
CREATE INDEX idx_movimientos_variante ON movimientos_inventario(variante_id);
INSERT INTO roles(nombre) VALUES ('administrador'),('empleado'),('cliente');
INSERT INTO categorias(nombre) VALUES ('Poleras'),('Camisas'),('Pantalones'),('Vestidos'),('Chaquetas'),('Accesorios');
INSERT INTO tallas(nombre) VALUES ('Única'),('XS'),('S'),('M'),('L'),('XL'),('XXL');
INSERT INTO colores(nombre) VALUES ('Negro'),('Blanco'),('Azul'),('Beige'),('Rojo'),('Verde'),('Otro');
COMMIT;
