import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { apiReference } from '@scalar/express-api-reference';
import { join } from 'node:path';
import type { Express } from 'express';

const publico = 'Público',
  sesion = 'Cualquier cuenta autenticada',
  equipo = 'Administrador o empleado',
  admin = 'Administrador';
const ok = { ok: true };
const usuario = { id: 1, nombre: 'Ana Flores', email: 'ana@example.com', rol: 'cliente' };
const fecha = '2026-12-15',
  creado_en = '2026-12-15T14:05:00Z';
const prenda = {
  nombre: 'Chaqueta Mirador',
  color: 'Cobre',
  talla: 'M',
  precio: 345,
  imagen: '/uploads/prenda.jpg',
};
const producto = {
  id: 17,
  ...prenda,
  categoria: 'Chaquetas',
  stock: 12,
  descripcion: 'Chaqueta corta',
  variante_id: 17,
};
const items = [{ ...prenda, cantidad: 2, subtotal: 690 }];
const pedido = {
  id: 4,
  cliente: 'Ana Flores',
  canal: 'TIENDA',
  vendedor: null,
  fecha,
  total: 690,
  estado: 'Entregado',
};
const paginado =
  'Usa pagina=1 para recibir items, total, pagina y porPagina. Cada página contiene hasta 15 registros.';
const politica =
  'Usa al menos 8 caracteres y un máximo de 72 bytes. Combina tres grupos entre mayúsculas, minúsculas, números y símbolos.';
const reto = 'Solicita un CAPTCHA nuevo. Copia reto y los cinco caracteres de la imagen en respuesta.';
const rutas: Record<string, [string, string, string, unknown]> = {
  'GET auth/captcha': [
    'Obtener CAPTCHA',
    publico,
    'Devuelve un reto de un solo uso válido por tres minutos. La imagen es un SVG en formato data URI.',
    { reto: '9bda3e53-1286-4045-8306-3b48c6848ad1', imagen: 'data:image/svg+xml;base64,...' },
  ],
  'POST auth/register': ['Registrar cliente', publico, reto + ' ' + politica, ok],
  'POST auth/login': [
    'Iniciar sesión',
    publico,
    reto + ' Al tercer fallo de contraseña la cuenta se bloquea cinco minutos.',
    { token: 'JWT de la sesión', usuario },
  ],
  'POST auth/logout': ['Cerrar sesión', sesion, 'Revoca la sesión actual y registra su salida.', ok],
  'POST auth/forgot': [
    'Solicitar correo de recuperación',
    publico,
    reto +
      ' Se responde de forma genérica. El enlace dura 15 minutos. Espera un minuto antes de repetir.',
    ok,
  ],
  'POST auth/reset': [
    'Cambiar la contraseña con el enlace',
    publico,
    'Usa el token del enlace recibido. Se cierran las sesiones previas. ' + politica,
    ok,
  ],
  'GET productos': [
    'Listar catálogo público',
    publico,
    'Productos activos con precio y existencias. Los costos se consultan desde Finanzas.',
    [producto],
  ],
  'GET productos/catalogos': [
    'Consultar categorías, tallas y colores',
    publico,
    'Opciones disponibles para clasificar las prendas.',
    {
      categorias: [{ nombre: 'Chaquetas' }],
      tallas: [{ nombre: 'M' }],
      colores: [{ nombre: 'Cobre' }],
    },
  ],
  'POST productos': [
    'Registrar una prenda',
    equipo,
    'El costo es opcional y solo puede definirlo el administrador.',
    { id: 17 },
  ],
  'PUT productos/{id}': [
    'Editar una prenda',
    equipo,
    'Envía la ficha completa y conserva los campos que no cambien. Solo el administrador puede editar costo.',
    { id: 17 },
  ],
  'DELETE productos/{id}': [
    'Retirar una prenda',
    admin,
    'Aplica una baja lógica que conserva el historial de ventas.',
    ok,
  ],
  'POST productos/imagen': [
    'Subir una fotografía',
    equipo,
    'Adjunta imagen en JPG, PNG o WebP de hasta 3 MB. Usa la URL devuelta en la ficha.',
    { url: prenda.imagen },
  ],
  'GET productos/movimientos': [
    'Consultar movimientos de stock',
    equipo,
    paginado + ' Sin página se devuelven los últimos 150.',
    [
      {
        id: 5,
        tipo: 'ENTRADA',
        cantidad: 3,
        observacion: 'Reposición',
        creado_en,
        nombre: prenda.nombre,
        talla: 'M',
        color: 'Cobre',
        responsable: 'Eva Lara',
      },
    ],
  ],
  'POST productos/movimientos': [
    'Registrar entrada o salida',
    equipo,
    'Usa el ID del producto, cantidad positiva y motivo. El stock resultante debe estar entre cero y un millón.',
    { stock: 15 },
  ],
  'GET pedidos': [
    'Consultar pedidos y ventas',
    sesion,
    'Cada cliente ve sus compras. El personal ve ambos canales.',
    [pedido],
  ],
  'POST pedidos': [
    'Confirmar pedido de tienda',
    sesion,
    'Indica el ID de cada producto y su cantidad. La operación descuenta stock.',
    { id: 4, total: 690 },
  ],
  'POST pedidos/directa': [
    'Registrar venta de mostrador',
    equipo,
    'Registra el comprador y las prendas. La venta queda entregada.',
    { id: 4, total: 690 },
  ],
  'PATCH pedidos/{id}/estado': [
    'Actualizar estado de un pedido',
    equipo,
    'Cancelar un pedido abierto devuelve las existencias. Entregado y Cancelado son estados finales.',
    ok,
  ],
  'GET pedidos/{id}': [
    'Ver detalle de compra',
    sesion,
    'Incluye imágenes, cantidades y precios históricos. Se verifica la propiedad del pedido.',
    {
      id: 4,
      canal: 'TIENDA',
      estado: 'Entregado',
      cliente: pedido.cliente,
      email: usuario.email,
      vendedor: null,
      creado_en,
      total: 690,
      items,
    },
  ],
  'GET pedidos/{id}/pdf': [
    'Descargar nota de venta',
    sesion,
    'Genera el comprobante de una compra accesible al usuario.',
    null,
  ],
  'GET cotizaciones': [
    'Buscar cotizaciones',
    equipo,
    paginado +
      ' Combina fecha de registro, cliente y responsable. Se admiten nombres parciales sin tildes. Sin página devuelve la lista filtrada.',
    [
      {
        id: 8,
        cliente_nombre: 'Ana Flores',
        estado: 'Vigente',
        total: 690,
        fecha,
        responsable: 'Eva Lara',
      },
    ],
  ],
  'GET cotizaciones/{id}': [
    'Ver prendas cotizadas',
    equipo,
    'Devuelve vigencia, cliente, responsable y detalle.',
    {
      id: 8,
      cliente: 'Ana Flores',
      vendedor: 'Eva Lara',
      creado_en,
      vence: '2026-12-22',
      estado: 'Vigente',
      total: 690,
      items,
    },
  ],
  'POST cotizaciones': [
    'Preparar una cotización',
    equipo,
    'Agrupa una o más prendas en una propuesta con vigencia de siete días. El stock se mantiene.',
    { id: 8, total: 690 },
  ],
  'GET reportes/tendencia': [
    'Comparar ventas por canal',
    equipo,
    'Serie diaria o mensual. Suma los importes entregados por fecha de registro en La Paz, incluyendo intervalos sin ventas.',
    [{ fecha, tienda: 690, directa: 210, operaciones: 2 }],
  ],
  'GET reportes/resumen': [
    'Consultar resumen comercial',
    equipo,
    'Existencias y totales históricos de tienda y mostrador.',
    {
      productos: 20,
      unidades: 158,
      valor: '9500.00',
      stock_bajo: 3,
      ventas: '900.00',
      pedidos: 1,
      directas: 1,
    },
  ],
  'GET reportes/prendas.pdf': [
    'Exportar prendas a PDF',
    equipo,
    'Incluye todas las categorías o la categoría seleccionada.',
    null,
  ],
  'GET reportes/ventas.pdf': [
    'Descargar ventas en PDF',
    equipo,
    'Operaciones y estados del período elegido.',
    null,
  ],
  'GET reportes/ventas.csv': [
    'Descargar ventas en CSV',
    equipo,
    'Exportación de operaciones con filtro por fecha y período.',
    null,
  ],
  'GET finanzas': [
    'Calcular ventas, costos y ganancias',
    admin,
    'Ventas entregadas y gastos del período. Los costos incompletos generan importes pendientes (null).',
    {
      operaciones: 1,
      unidades: 2,
      ventas: 690,
      costo: 436,
      utilidad: 254,
      margen: 36.81,
      gastos: 20,
      ganancia: 234,
      pendientes: 0,
      inventario: 1000,
      faltantes: 0,
      valor: 1800,
    },
  ],
  'GET finanzas/costos': [
    'Listar costos vigentes',
    admin,
    'Costo de adquisición de cada producto activo.',
    [{ id: 17, costo: 218 }],
  ],
  'PATCH finanzas/costos/{id}': [
    'Cambiar costo del producto',
    admin,
    'Afecta al inventario y a las ventas futuras.',
    ok,
  ],
  'GET finanzas/pendientes': [
    'Buscar ventas sin costo',
    admin,
    'Líneas de pedidos entregados pendientes de valoración.',
    [
      {
        id: 7,
        pedido: 4,
        fecha,
        nombre: prenda.nombre,
        talla: 'M',
        color: 'Cobre',
        cantidad: 2,
        precio: 345,
      },
    ],
  ],
  'PATCH finanzas/pendientes/{id}': [
    'Completar costo histórico',
    admin,
    'El ID corresponde al detalle del pedido. Solo se permite completar un costo faltante.',
    ok,
  ],
  'GET finanzas/gastos': [
    'Listar gastos vigentes',
    admin,
    'Ordenados por fecha descendente.',
    [{ id: 1, concepto: 'Transporte', importe: 20, fecha }],
  ],
  'POST finanzas/gastos': [
    'Registrar gasto',
    admin,
    'El importe debe ser positivo y la fecha no puede ser futura.',
    { id: 1 },
  ],
  'DELETE finanzas/gastos/{id}': [
    'Anular gasto',
    admin,
    'Conserva la evidencia y excluye el importe de las ganancias.',
    ok,
  ],
  'GET usuarios': [
    'Consultar cuentas',
    admin,
    'Incluye cuentas inactivas y excluye las eliminadas.',
    [{ ...usuario, activo: true }],
  ],
  'POST usuarios': ['Crear cuenta con rol', admin, politica, { id: 3 }],
  'PATCH usuarios/{id}/activo': [
    'Activar o desactivar cuenta',
    admin,
    'Modifica el acceso de otra cuenta.',
    ok,
  ],
  'DELETE usuarios/{id}': [
    'Eliminar cuenta lógicamente',
    admin,
    'Retira otra cuenta y conserva sus movimientos.',
    ok,
  ],
  'GET usuarios/auditoria': [
    'Revisar auditoría',
    admin,
    'Últimas 200 operaciones administrativas.',
    [{ id: 1, accion: 'CREAR_USUARIO', detalle: '3', creado_en, usuario: 'Eva Lara' }],
  ],
  'GET log-acceso': [
    'Consultar ingresos y salidas',
    admin,
    paginado +
      ' Combina usuario, evento y rango de fechas inclusivo. Sin página se devuelven hasta 250 eventos.',
    [
      {
        id: 2,
        nombre: usuario.nombre,
        email: usuario.email,
        evento: 'INGRESO',
        ip: '127.0.0.1',
        browser: 'Chrome',
        fecha_hora: creado_en,
      },
    ],
  ],
};

const grupos: Record<string, string> = {
  auth: 'Autenticación',
  productos: 'Productos e inventario',
  pedidos: 'Pedidos y ventas',
  cotizaciones: 'Cotizaciones',
  reportes: 'Estadísticas y reportes',
  finanzas: 'Finanzas',
  usuarios: 'Usuarios',
  'log-acceso': 'Registro de accesos',
};
const ejemplos: Record<string, unknown> = {
  email: usuario.email,
  nombre: usuario.nombre,
  rol: 'cliente',
  password: 'Ejemplo123!',
  token: 'a'.repeat(64),
  reto: '9bda3e53-1286-4045-8306-3b48c6848ad1',
  respuesta: 'A2BD7',
  cantidad: 2,
  id: 17,
  estado: 'Preparando',
  cliente: 'Ana Flores',
  tipo: 'ENTRADA',
  motivo: 'Reposición',
  costo: 218,
  importe: 20,
  concepto: 'Transporte',
  fecha,
  activo: true,
};
const salida = (example: unknown) => ({ 'application/json': { example } });

export function documentar(app: NestExpressApplication) {
  const config = new DocumentBuilder()
    .setTitle('MARYEY · API de la tienda')
    .setVersion('3.0')
    .setDescription(
      `Prueba la API desde Scalar. Los importes están en bolivianos y las fechas comerciales usan America/La_Paz.

1. Ejecuta **GET /api/auth/captcha**. Abre el valor completo de imagen en otra pestaña para leer el código.
2. En **POST /api/auth/login** escribe tus datos, el identificador reto y la respuesta del CAPTCHA.
3. Copia el token en **Authentication → Bearer** sin el prefijo Bearer. Cada operación indica los permisos requeridos.

Los cambios se guardan en la base conectada. [Descargar OpenAPI](/openapi.json).`,
    )
    .addBearerAuth({
      type: 'http',
      scheme: 'bearer',
      bearerFormat: 'JWT',
      description: 'Token de la sesión activa.',
    })
    .build();
  const doc = SwaggerModule.createDocument(app, config);
  doc.servers = [{ url: '/', description: 'Servidor de MARYEY' }];
  doc.tags = Object.values(grupos).map((name) => ({ name }));
  for (const [name, schema] of Object.entries(doc.components?.schemas || {})) {
    if (!('properties' in schema)) continue;
    for (const [key, field] of Object.entries(schema.properties || {})) {
      if ('$ref' in field) continue;
      const ejemplo =
        name === 'ProductoDto'
          ? ({ ...producto, costo: 218 } as Record<string, unknown>)[key]
          : ejemplos[key];
      if (ejemplo !== undefined) field.example = ejemplo;
      if (key === 'rol') field.enum = ['administrador', 'empleado', 'cliente'];
      if (key === 'tipo') field.enum = ['ENTRADA', 'SALIDA'];
      if (key === 'estado') field.enum = ['Pendiente', 'Preparando', 'Entregado', 'Cancelado'];
      if (key === 'items') {
        field.minItems = 1;
        field.maxItems = 500;
      }
      if (key === 'cantidad') {
        field.minimum = 1;
        field.maximum = 1000000;
      }
      if (key === 'email') field.format = 'email';
    }
  }
  for (const [path, operations] of Object.entries(doc.paths)) {
    const recurso = path.replace(/^\/api\//, '');
    for (const [method, op] of Object.entries(operations)) {
      const key = method.toUpperCase() + ' ' + recurso;
      const datos = rutas[key];
      if (!datos) continue;
      const [titulo, permiso, ayuda, ejemplo] = datos;
      op.tags = [grupos[recurso.split('/')[0]]];
      op.summary = titulo;
      op.description = '**Acceso** · ' + permiso + '\n\n' + ayuda;
      op.security = permiso === publico ? [] : [{ bearer: [] }];
      const paginada = ayuda.startsWith(paginado);
      const formato =
        path.endsWith('pdf') || path.endsWith('/pdf')
          ? 'application/pdf'
          : path.endsWith('.csv')
            ? 'text/csv'
            : '';
      const codigo = method === 'post' ? 201 : 200;
      op.responses = {
        [codigo]: {
          description: titulo,
          content: formato
            ? { [formato]: { schema: { type: 'string', format: 'binary' } } }
            : paginada
              ? {
                  'application/json': {
                    examples: {
                      pagina: { value: { items: ejemplo, pagina: 1, porPagina: 15, total: 1 } },
                      lista: { value: ejemplo },
                    },
                  },
                }
              : salida(ejemplo),
        },
      };
      if (op.requestBody || op.parameters?.length)
        op.responses[400] = { description: 'Datos inválidos o incompletos.' };
      if (permiso !== publico || key === 'POST auth/login')
        op.responses[401] = { description: 'Credenciales o sesión inválidas.' };
      if ([admin, equipo].includes(permiso))
        op.responses[403] = { description: 'El rol no tiene permiso.' };
      if (path.includes('{id}'))
        op.responses[404] = { description: 'Registro no encontrado o inaccesible.' };
      if (key === 'POST auth/login')
        op.responses[429] = { description: 'Cuenta bloqueada durante cinco minutos.' };
      if (key === 'POST auth/register') op.responses[409] = { description: 'Correo registrado.' };
      if (key === 'POST auth/forgot')
        op.responses[503] = { description: 'El administrador debe configurar el correo.' };
      if (recurso.startsWith('reportes/'))
        for (const param of op.parameters || []) {
          if (param.in !== 'query') continue;
          param.required = false;
          if (param.name === 'periodo')
            param.schema = recurso.endsWith('tendencia')
              ? { type: 'string', enum: ['7d', '30d', '12m'], default: '7d' }
              : { type: 'string', enum: ['dia', 'mes', 'anio'], default: 'mes' };
          if (param.name === 'fecha') param.schema = { type: 'string', format: 'date' };
          if (param.name === 'categoria') param.schema = { type: 'string', example: 'Chaquetas' };
        }
    }
  }
  (app.getHttpAdapter().getInstance() as Express).get('/openapi.json', (_req, res) => {
    res.json(doc);
  });
  app.useStaticAssets(join(process.cwd(), 'scalar'), { prefix: '/docs/assets/' });
  const opciones = {
    showDeveloperTools: 'never',
    agent: { disabled: true },
    url: '/openapi.json',
    cdn: '/docs/assets/scalar-1.88.1.js',
    pageTitle: 'MARYEY · Scalar',
    theme: 'default',
    withDefaultFonts: false,
    customCss: '.light-mode { --scalar-color-accent:#862344; --scalar-background-accent:#faf1f4; }',
  } as const;
  app.use('/docs', apiReference(opciones));
}
