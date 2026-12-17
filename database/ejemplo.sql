-- MARYEY | Datos de ejemplo adicionales para PostgreSQL 14 o posterior
-- Versión con finanzas. Abrir en pgAdmin y ejecutar el archivo completo (F5).
-- Usar una base de demostración o una copia. Los importes se suman a los reportes.
-- Desde backend, ejecutar antes "npm run migrate". Si faltan las tres cuentas
-- de demostración, crearlas con "npm run seed" en la base de prueba.
--
-- El bloque DO es atómico. Solo descuenta existencias de las nuevas referencias.
-- La marca en auditoria evita repetir la carga. No borra registros, no requiere
-- extensiones y no cambia contraseñas, costos ni movimientos anteriores.
-- Se usan fotos locales que ya vienen incluidas en el frontend.

DO $maryey$
DECLARE
    -- Si cambiaste los correos de las cuentas de prueba, ajústalos aquí.
    correo_admin    CONSTANT text := 'admin@maryey.com';
    correo_empleado CONSTANT text := 'empleado@maryey.com';
    correo_cliente  CONSTANT text := 'cliente@maryey.com';
    marca           CONSTANT text := 'MARYEY_DEMO_FINANZAS_V1';
    ahora           CONSTANT timestamptz := transaction_timestamp();
    hoy date;
    inicio_dia timestamptz;
    instante timestamptz;
    id_admin bigint;
    id_empleado bigint;
    id_cliente bigint;
    id_responsable bigint;
    id_producto bigint;
    id_variante bigint;
    id_pedido bigint;
    id_cotizacion bigint;
    id_gasto bigint;
    clientes bigint[] := '{}';
    variantes_demo bigint[] := '{}';
    pedidos_demo bigint[] := '{}';
    cotizaciones_demo bigint[] := '{}';
    gastos_demo bigint[] := '{}';
    canal_venta text;
    estado_venta text;
    unidades int;
    importe numeric;
    costo numeric;
    gastos_total numeric;
    fila record;
    compradores CONSTANT text[] := ARRAY[
        'Luz Vargas', 'Mario Quispe', 'Alejandra Rojas', 'Bruno Salinas',
        'Diana Cruz', 'Hugo Mamani', 'Elena Arce', 'Marco Flores',
        'Andrea Paz', 'Mauricio Luna', 'Carla Arias', 'Julia Choque'
    ];
    fotos CONSTANT text[] := ARRAY[
        '1521572163474-6864f9cf17ab', '1598032895397-b9472444bf93',
        '1542272604-787c3835535d', '1496747611176-843222e1e57c',
        '1539008835657-9e8e9680c956', '1591047139829-d91aecb6caea',
        '1539109136881-3be0616acf4b'
    ];
BEGIN
    PERFORM set_config('search_path','pg_catalog,public,pg_temp',true);
    PERFORM set_config('TimeZone','America/La_Paz',true);
    hoy := ahora::date;
    inicio_dia := hoy::timestamptz;
    PERFORM pg_advisory_xact_lock(25101);

    IF to_regclass('public.gastos') IS NULL
       OR to_regprocedure('public.maryey_ficha(bigint)') IS NULL
       OR NOT EXISTS (SELECT 1 FROM information_schema.columns
                      WHERE table_schema='public' AND table_name='pedido_detalles'
                        AND column_name='costo_unitario') THEN
        RAISE EXCEPTION 'Falta el esquema de MARYEY Finanzas. Ejecuta npm run migrate en backend y revisa la base elegida en pgAdmin.';
    END IF;

    IF EXISTS (SELECT 1 FROM auditoria WHERE accion = marca) THEN
        RAISE NOTICE 'Esta base ya recibió la carga de ejemplo. No se volvió a insertar ningún dato.';
        RETURN;
    END IF;

    -- 1. Localizar las cuentas por rol y correo, sin suponer que sus ID sean 1, 2 y 3.
    SELECT max(u.id) FILTER (WHERE r.nombre='administrador' AND lower(u.email)=lower(correo_admin)),
           max(u.id) FILTER (WHERE r.nombre='empleado' AND lower(u.email)=lower(correo_empleado)),
           max(u.id) FILTER (WHERE r.nombre='cliente' AND lower(u.email)=lower(correo_cliente))
      INTO id_admin, id_empleado, id_cliente
      FROM usuarios u JOIN roles r ON r.id=u.rol_id
     WHERE u.activo AND u.eliminado_en IS NULL;

    IF id_admin IS NULL OR id_empleado IS NULL OR id_cliente IS NULL THEN
        RAISE EXCEPTION 'Revisa las tres cuentas activas de prueba. Si faltan, ejecuta npm run seed en backend. Si sus correos cambiaron, edita las constantes al inicio del SQL.';
    END IF;
    clientes := ARRAY[id_cliente];

    -- 2. Ocho clientes ficticios adicionales con identificadores de ejemplo.
    -- Cada hash bcrypt corresponde a una clave aleatoria descartada.
    -- Para probar Mis pedidos se conserva la cuenta cliente de la instalación.
    FOR fila IN SELECT * FROM (VALUES
        ('Mariana Soto','maryey.demo01@example.invalid',
         '$2a$12$Ncw2EuBWNwyInrggGDloQea4SjoSHVzVQitl0xpbg7/d3ZGdlD0l2'),
        ('Diego Lima','maryey.demo02@example.invalid',
         '$2a$12$doX393ugKD09.Uwd5D5K0eyELu8UOqf3cOaDgnrma57omj5MrUIBC'),
        ('Camila Vargas','maryey.demo03@example.invalid',
         '$2a$12$hpRZ144rxA7/3xJcI8T75ulM2WylAkPqo6vW9fD2LHIbZXF9m0.VS'),
        ('Rodrigo Ayala','maryey.demo04@example.invalid',
         '$2a$12$Vm2hwcxY5rBL98bWvil05.p2z9e0KNfmu7yA/4fQ5XKrnxsRWX/hm'),
        ('Lucía Medina','maryey.demo05@example.invalid',
         '$2a$12$7IUIrIcbcTPaPem/ylSvA.bA1Ymdoq/mE1Rk/MnFwpQSbiUma.tw2'),
        ('Sergio Pérez','maryey.demo06@example.invalid',
         '$2a$12$iOJ.pl0j3QwHkMUJR2c2l.SWxvCYH8kSpt2wAP3U/xuSt6TKsG1UO'),
        ('Paola Rocha','maryey.demo07@example.invalid',
         '$2a$12$h0jQZ0L4FzzUfOW4K0G0ZeYkaPClqcK7zI3XMqb3nnsdy/h2hA4qy'),
        ('Valeria Ramos','maryey.demo08@example.invalid',
         '$2a$12$GGHaTFButekAC7Vq06N.I.o5PQv2WBIPuqftuSpRlVM9aW8IEKWXC')
    ) AS c(nombre,correo,hash)
    LOOP
        INSERT INTO usuarios(rol_id,nombre,email,password_hash,creado_en)
        VALUES ((SELECT id FROM roles WHERE nombre='cliente'), fila.nombre, fila.correo,
                fila.hash, inicio_dia - interval '95 days')
        RETURNING id INTO id_cliente;
        clientes := array_append(clientes,id_cliente);
    END LOOP;

    -- 3. Una variante por referencia, tal como trabaja el formulario de MARYEY.
    -- Los importes están expresados en bolivianos. El último número elige la foto.
    FOR fila IN SELECT * FROM (VALUES
        ( 1,'Poleras',   'Polera Alba',          'S', 'Blanco',       85.00,  41.00, 30,1),
        ( 2,'Camisas',   'Camisa Ejecutiva',     'M', 'Celeste',     179.00,  94.00, 19,2),
        ( 3,'Pantalones','Jean recto Andino',    '32','Azul',        210.00, 121.00, 23,3),
        ( 4,'Vestidos',  'Vestido Jardín',       'M', 'Floral',      255.00, 139.00, 14,4),
        ( 5,'Chaquetas', 'Bomber Terracota',     'L', 'Terracota',   310.00, 190.00, 19,6),
        ( 6,'Abrigos',   'Abrigo Cordillera',    'M', 'Celeste',     425.00, 252.00, 11,7),
        ( 7,'Poleras',   'Polera Nube',          'M', 'Blanco',       92.50,  47.50, 31,1),
        ( 8,'Camisas',   'Camisa Oxford Centro', 'L', 'Lila',        197.00, 112.00, 23,2),
        ( 9,'Pantalones','Jean Índigo',          '30','Azul marino', 239.00, 132.00, 15,3),
        (10,'Vestidos',  'Vestido Brisa',        'S', 'Celeste',     270.00, 150.00, 29,5),
        (11,'Chaquetas', 'Chaqueta Mirador',     'M', 'Cobre',       345.00, 218.00, 12,6),
        (12,'Abrigos',   'Gabardina Altura',     'L', 'Azul',        410.00, 249.00, 20,7),
        (13,'Poleras',   'Polera Esencial Sur',  'XL','Blanco',       98.00,  52.00, 34,1),
        (14,'Camisas',   'Camisa Prado',         'S', 'Celeste',     165.00,  89.00, 26,2),
        (15,'Pantalones','Jean de tiro alto',    '28','Azul',        224.50, 135.50, 21,3),
        (16,'Vestidos',  'Vestido Magnolia',     'L', 'Floral',      289.00, 154.00, 17,4),
        (17,'Chaquetas', 'Chaqueta Otoño',       'S', 'Terracota',   299.00, 172.00, 16,6),
        (18,'Abrigos',   'Abrigo Illimani',      'S', 'Azul cielo',  440.00, 272.00, 10,7),
        (19,'Poleras',   'Polera Pima',          'L', 'Blanco',      109.00,  59.00, 38,1),
        (20,'Camisas',   'Camisa Altiplano',     'XL','Lila',        185.00, 105.00, 20,2),
        (21,'Pantalones','Jean Camino',          '34','Negro',       249.00, 143.00, 22,3),
        (22,'Abrigos',   'Abrigo Avenida',       'XL','Celeste',     469.00, 282.00, 23,7),
        (23,'Chaquetas', 'Bomber Canela',        'XL','Canela',      329.00, 201.00, 20,6),
        (24,'Vestidos',  'Vestido Costa Azul',   'M', 'Azul cielo',  285.00, 162.00, 25,5)
    ) AS p(n,categoria,nombre,talla,color,precio,costo,inicial,foto) ORDER BY n
    LOOP
        INSERT INTO categorias(nombre) VALUES (fila.categoria) ON CONFLICT(nombre) DO NOTHING;
        INSERT INTO tallas(nombre) VALUES (fila.talla) ON CONFLICT(nombre) DO NOTHING;
        INSERT INTO colores(nombre) VALUES (fila.color) ON CONFLICT(nombre) DO NOTHING;

        INSERT INTO productos(categoria_id,nombre,descripcion,precio,costo_unitario,imagen,creado_en)
        VALUES ((SELECT id FROM categorias WHERE nombre=fila.categoria), fila.nombre,
                format('Colección MARYEY · %s. Talla %s, color %s.',fila.nombre,fila.talla,fila.color),
                fila.precio, fila.costo, 'https://images.unsplash.com/photo-' || fotos[fila.foto] || '?w=700&auto=format&fit=crop',
                inicio_dia - interval '91 days')
        RETURNING id INTO id_producto;

        INSERT INTO variantes(producto_id,talla_id,color_id,stock)
        VALUES (id_producto, (SELECT id FROM tallas WHERE nombre=fila.talla),
                (SELECT id FROM colores WHERE nombre=fila.color),fila.inicial)
        RETURNING id INTO id_variante;
        variantes_demo := array_append(variantes_demo,id_variante);

        INSERT INTO movimientos_inventario(variante_id,usuario_id,tipo,cantidad,observacion,creado_en)
        VALUES (id_variante,id_admin,'ENTRADA',fila.inicial,'Lote inicial de temporada',
                inicio_dia - interval '90 days' + interval '9 hours');
    END LOOP;

    -- 4. Reposiciones y traslados independientes de la venta de mercadería.
    FOR fila IN SELECT * FROM (VALUES
        (1,12,35,'Reposición de poleras'),(8,6,22,'Ingreso de proveedor'),
        (12,-3,13,'Traslado a sucursal Sur'),(17,8,6,'Reposición de chaquetas'),
        (19,-5,2,'Traslado a feria de temporada'),(21,9,1,'Ingreso de denim')
    ) AS m(n,delta,dias,motivo)
    LOOP
        id_variante := variantes_demo[fila.n];
        UPDATE variantes SET stock=stock+fila.delta WHERE id=id_variante;
        INSERT INTO movimientos_inventario(variante_id,usuario_id,tipo,cantidad,observacion,creado_en)
        VALUES (id_variante,id_empleado,CASE WHEN fila.delta>0 THEN 'ENTRADA' ELSE 'SALIDA' END,
                abs(fila.delta),fila.motivo,(hoy-fila.dias)+time '10:30');
    END LOOP;

    -- 5. Sesenta documentos, seis de ellos de hoy. Se generan en orden cronológico.
    -- La tienda descuenta stock al confirmar y lo devuelve si se cancela.
    FOR i IN 1..60 LOOP
        instante := CASE WHEN i<=54 THEN
            ((hoy - (1 + (54-i)*83/53)) + make_time(9+i%10,(i*13)%60,0))::timestamptz
            ELSE inicio_dia + (ahora-inicio_dia)*((i-54)/7.0)::double precision END;
        canal_venta := CASE WHEN i%5 IN (0,2) THEN 'DIRECTA' ELSE 'TIENDA' END;
        estado_venta := CASE
            WHEN i IN (6,21,41) THEN 'Cancelado'
            WHEN i IN (48,51,54) THEN 'Preparando'
            WHEN i IN (49,56,59) THEN 'Pendiente'
            ELSE 'Entregado' END;
        id_responsable := CASE WHEN i%2=0 THEN id_empleado ELSE id_admin END;
        id_cliente := clientes[1+(i-1)%9];

        INSERT INTO pedidos(cliente_id,estado,total,creado_en,canal,vendedor_id,comprador)
        VALUES (CASE WHEN canal_venta='TIENDA' THEN id_cliente END,
                estado_venta,0,instante,canal_venta,
                CASE WHEN canal_venta='DIRECTA' THEN id_responsable END,
                CASE WHEN canal_venta='DIRECTA' THEN compradores[1+(i-1)%12] END)
        RETURNING id INTO id_pedido;
        pedidos_demo := array_append(pedidos_demo,id_pedido);

        FOR j IN 1..(1+i%3) LOOP
            id_variante := variantes_demo[1+(i*7+5*j+i/4)%24];
            unidades := CASE WHEN (i+j)%5=0 THEN 2 ELSE 1 END;

            INSERT INTO pedido_detalles(pedido_id,variante_id,cantidad,precio_unitario,costo_unitario,prenda)
            SELECT id_pedido,v.id,unidades,p.precio,p.costo_unitario,maryey_ficha(v.id)
            FROM variantes v JOIN productos p ON p.id=v.producto_id WHERE v.id=id_variante;

            UPDATE variantes SET stock=stock-unidades WHERE id=id_variante;
            INSERT INTO movimientos_inventario(variante_id,usuario_id,tipo,cantidad,observacion,creado_en)
            VALUES (id_variante,CASE WHEN canal_venta='DIRECTA' THEN id_responsable ELSE id_cliente END,
                    'SALIDA',unidades,
                    (CASE WHEN canal_venta='DIRECTA' THEN 'Venta directa #' ELSE 'Pedido #' END)||id_pedido,
                    instante);

            IF estado_venta='Cancelado' THEN
                UPDATE variantes SET stock=stock+unidades WHERE id=id_variante;
                INSERT INTO movimientos_inventario(variante_id,usuario_id,tipo,cantidad,observacion,creado_en)
                VALUES (id_variante,id_responsable,'ENTRADA',unidades,
                        'Cancelación #'||id_pedido,instante+interval '45 minutes');
            END IF;
        END LOOP;
        UPDATE pedidos SET total=(SELECT sum(subtotal) FROM pedido_detalles WHERE pedido_id=id_pedido)
        WHERE id=id_pedido;
    END LOOP;

    -- 6. Cotizaciones de dos a cuatro referencias, con siete días de vigencia.
    -- Se guarda la ficha de cada prenda para que la vista previa incluya su foto.
    FOR i IN 1..12 LOOP
        instante := CASE WHEN i<=8 THEN ((hoy-(9-i)*4-7)+time '15:30')::timestamptz
                         WHEN i<12 THEN ((hoy-(12-i))+time '11:00')::timestamptz
                         ELSE inicio_dia+(ahora-inicio_dia)*0.8 END;
        INSERT INTO cotizaciones(usuario_id,cliente_nombre,estado,creado_en,valido_hasta)
        VALUES (CASE WHEN i%2=0 THEN id_admin ELSE id_empleado END,compradores[i],
                CASE WHEN i<=8 THEN 'Vencida' ELSE 'Vigente' END,instante,instante::date+7)
        RETURNING id INTO id_cotizacion;
        cotizaciones_demo := array_append(cotizaciones_demo,id_cotizacion);
        FOR j IN 1..(2+i%3) LOOP
            id_variante := variantes_demo[1+(i*5+j*7)%24];
            INSERT INTO cotizacion_detalles(cotizacion_id,variante_id,cantidad,precio_unitario,prenda)
            SELECT id_cotizacion,v.id,1+(i+j)%3,p.precio,maryey_ficha(v.id)
              FROM variantes v JOIN productos p ON p.id=v.producto_id WHERE v.id=id_variante;
        END LOOP;
        UPDATE cotizaciones SET total=(
            SELECT sum(cantidad*precio_unitario) FROM cotizacion_detalles WHERE cotizacion_id=id_cotizacion
        ) WHERE id=id_cotizacion;
    END LOOP;

    -- 7. Gastos operativos. La compra de las prendas ya entra en el costo de venta.
    FOR fila IN SELECT * FROM (VALUES
        (78,'Alquiler de tienda',1250.00),(70,'Bolsas de papel',145.50),
        (64,'Transporte de mercadería',180.00),(55,'Servicio de internet',145.00),
        (48,'Alquiler de tienda',1250.00),(39,'Publicidad de temporada',230.00),
        (31,'Material de empaque',115.50),(25,'Servicio de internet',145.00),
        (18,'Alquiler de tienda',1250.00),(12,'Limpieza del local',82.00),
        ( 8,'Publicidad en redes',155.00),( 5,'Transporte de mercadería',97.00),
        ( 2,'Etiquetas de prendas',49.50),( 1,'Bolsas de regalo',68.00),
        ( 0,'Envíos locales',38.00)
    ) AS g(dias,concepto,monto)
    LOOP
        INSERT INTO gastos(concepto,importe,fecha,usuario_id,creado_en)
        VALUES (fila.concepto,fila.monto,hoy-fila.dias,id_admin,
                CASE WHEN fila.dias=0 THEN ahora ELSE ((hoy-fila.dias)+time '14:00')::timestamptz END)
        RETURNING id INTO id_gasto;
        gastos_demo := array_append(gastos_demo,id_gasto);
    END LOOP;

    -- 8. Comprobar el inventario y guardar el resumen de esta única carga.
    IF EXISTS (
        SELECT 1 FROM variantes v JOIN movimientos_inventario m ON m.variante_id=v.id
        WHERE v.id=ANY(variantes_demo)
        GROUP BY v.id,v.stock
        HAVING v.stock<>sum(CASE WHEN m.tipo='ENTRADA' THEN m.cantidad ELSE -m.cantidad END)
    ) THEN
        RAISE EXCEPTION 'Los saldos de la carga no coinciden con los movimientos.';
    END IF;

    SELECT sum(d.subtotal),sum(d.costo_unitario*d.cantidad) INTO importe,costo
      FROM pedidos p JOIN pedido_detalles d ON d.pedido_id=p.id
     WHERE p.id=ANY(pedidos_demo) AND p.estado='Entregado';
    SELECT sum(g.importe) INTO gastos_total FROM gastos g WHERE g.id=ANY(gastos_demo);

    INSERT INTO auditoria(usuario_id,accion,detalle)
    VALUES (id_admin,marca,jsonb_build_object(
        'fecha',hoy, 'clientes',cardinality(clientes)-1,
        'prendas',cardinality(variantes_demo),
        'pedidos',(SELECT count(*) FROM pedidos WHERE id=ANY(pedidos_demo) AND canal='TIENDA'),
        'directas',(SELECT count(*) FROM pedidos WHERE id=ANY(pedidos_demo) AND canal='DIRECTA'),
        'cotizaciones',cardinality(cotizaciones_demo),'gastos',cardinality(gastos_demo),
        'ventas_bs',importe,'costo_ventas_bs',costo,'utilidad_bs',importe-costo,
        'gastos_bs',gastos_total,'ganancia_bs',importe-costo-gastos_total,
        'costo_inventario_bs',(SELECT sum(v.stock*p.costo_unitario) FROM variantes v
                               JOIN productos p ON p.id=v.producto_id WHERE v.id=ANY(variantes_demo))
    )::text);
    RAISE NOTICE 'Carga completada. Actualiza el panel de MARYEY.';
END;
$maryey$;

-- Resultado en pgAdmin. Importes iniciales de este lote, sin sumar datos previos.
SELECT d->>'fecha' AS fecha_carga, d->>'clientes' AS clientes_nuevos,
       d->>'prendas' AS prendas, d->>'pedidos' AS pedidos_tienda,
       d->>'directas' AS ventas_directas, d->>'cotizaciones' AS cotizaciones,
       d->>'gastos' AS gastos, d->>'ventas_bs' AS ventas_bs,
       d->>'costo_ventas_bs' AS costo_ventas_bs, d->>'utilidad_bs' AS utilidad_bruta_bs,
       d->>'gastos_bs' AS gastos_bs, d->>'ganancia_bs' AS ganancia_bs,
       d->>'costo_inventario_bs' AS costo_inventario_bs
FROM (SELECT detalle::jsonb AS d FROM public.auditoria WHERE accion='MARYEY_DEMO_FINANZAS_V1') lote;
