// Integración contra una base exclusiva, migrada y con seed. Modifica sus datos.
const assert = require('node:assert/strict');
const { randomUUID, randomBytes } = require('node:crypto');
if (
  !process.env.TEST_DATABASE_URL ||
  !new URL(process.env.TEST_DATABASE_URL).pathname.endsWith('_test')
) {
  throw Error('Usa una base desechable terminada en _test en TEST_DATABASE_URL');
}
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
process.env.JWT_SECRET = randomBytes(32).toString('hex');
process.env.NODE_ENV = 'test';
process.env.RECOVERY_MODE = 'console';
const svg = require('svg-captcha');
const generate = svg.create;
let respuesta;
svg.create = (options) => {
  const reto = generate(options);
  respuesta = reto.text;
  return reto;
};
const { NestFactory } = require('@nestjs/core');
const { ValidationPipe } = require('@nestjs/common');
const { AppModule } = require('../dist/src/app.module');
const { DatabaseService } = require('../dist/src/database/database.service');
const { AuthService } = require('../dist/src/auth/auth.service');

async function test() {
  const app = await NestFactory.create(AppModule, { logger: ['error'] });
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
  const db = app.get(DatabaseService);
  let enlace;
  app.get(AuthService).enviar = async (_, url) => {
    enlace = url;
  };
  await app.listen(0, '127.0.0.1');
  const url = await app.getUrl();
  async function call(path, body, token, status = 200, method = body ? 'POST' : 'GET') {
    const headers = token ? { Authorization: 'Bearer ' + token } : {};
    if (body && !(body instanceof FormData)) {
      headers['Content-Type'] = 'application/json';
      body = JSON.stringify(body);
    }
    const r = await fetch(url + path, { headers, body, method });
    if (r.status !== status) throw Error(path + ' ' + r.status + ' ' + (await r.text()));
    if (r.headers.get('content-type')?.includes('application/pdf')) {
      assert.equal(Buffer.from(await r.arrayBuffer()).toString('ascii', 0, 5), '%PDF-');
      return;
    }
    return r.json();
  }
  async function challenge() {
    const { reto, imagen } = await call('/auth/captcha');
    assert(imagen.startsWith('data:image/svg+xml'));
    return { reto, respuesta };
  }
  const login = async (email, password, status = 201) =>
    call('/auth/login', { email, password, ...(await challenge()) }, null, status);
  try {
    const email = randomUUID() + '@example.com',
      password = 'Maryey123!';
    const data = { nombre: 'Cliente Uno', email, password };
    await call('/auth/register', { ...data, password: '12345678', ...(await challenge()) }, null, 400);
    const valid = await challenge();
    await call('/auth/register', { ...data, ...valid }, null, 201);
    await call('/auth/login', { ...data, ...valid }, null, 400);
    assert.match(
      (await db.query('SELECT password_hash FROM usuarios WHERE email=$1', [email])).rows[0]
        .password_hash,
      /^\$2/,
    );
    for (const status of [401, 401, 429]) await login(email, 'incorrecta', status);
    await login(email, password, 429);
    await db.query("UPDATE usuarios SET bloqueo_hasta=now()-interval '1 second' WHERE email=$1", [
      email,
    ]);
    const { token, usuario } = await login(email, password);
    console.log('OK registro, bcrypt, CAPTCHA de un uso, bloqueo y desbloqueo');
    await call('/usuarios', null, token, 403);
    const admin = (await login('admin@maryey.com', 'Admin123!')).token;
    const form = new FormData();
    form.append(
      'imagen',
      new Blob([require('fs').readFileSync('../frontend/src/assets/hero.png')], { type: 'image/png' }),
      'foto.png',
    );
    const foto = await call('/productos/imagen', form, admin, 201);
    const resumen = () => call('/finanzas', null, admin);
    const base = await resumen();
    const prod = {
      nombre: 'Prenda integración',
      precio: 10.25,
      stock: 5,
      categoria: 'Camisas',
      color: 'Negro',
      talla: 'M',
      imagen: foto.url,
    };
    const { id } = await call('/productos', prod, admin, 201);
    assert.equal(typeof id, 'number');
    await call('/productos/' + id, { ...prod, precio: 30 }, admin, 200, 'PUT');
    const items = [{ id, cantidad: 2 }];
    await call('/cotizaciones', { cliente: 'Cliente Uno', items }, admin, 201);
    const pedido = await call('/pedidos', { items }, token, 201);
    assert.equal(pedido.total, 60);
    const abiertos = await resumen();
    assert.equal(abiertos.ventas, base.ventas);
    assert.equal(abiertos.inventario, null);
    assert.equal(abiertos.utilidad, base.utilidad);
    assert(!('costo' in (await call('/productos')).find((p) => p.id === id)));
    assert(!('costo_unitario' in (await call('/pedidos/' + pedido.id, null, token)).items[0]));
    assert.equal((await call('/productos')).find((x) => x.id === id).stock, 3);
    await call('/pedidos/' + pedido.id + '/pdf', null, token);
    await call('/pedidos/' + pedido.id + '/estado', { estado: 'Entregado' }, admin, 200, 'PATCH');
    await call(
      '/reportes/ventas.pdf?periodo=mes&fecha=' + new Date().toISOString().slice(0, 10),
      null,
      admin,
    );
    const empleado = (await login('empleado@maryey.com', 'Empleado123!')).token;
    await call('/finanzas', null, empleado, 403);
    await call('/finanzas/costos', null, token, 403);
    await call('/finanzas/gastos', null, empleado, 403);
    await call('/finanzas/costos/' + id, { costo: 11 }, empleado, 403, 'PATCH');
    await call('/productos', { ...prod, costo: 11 }, empleado, 403);
    await call('/finanzas/costos/' + id, { costo: -1 }, admin, 400, 'PATCH');
    await call('/finanzas?periodo=otro', null, admin, 400);
    const entrega = await resumen();
    assert.equal(entrega.ventas, base.ventas + 60);
    assert.equal(entrega.utilidad, null);
    assert.equal(entrega.ganancia, null);
    const faltante = (await call('/finanzas/pendientes', null, admin)).find(
      (x) => x.pedido === pedido.id,
    );
    await call('/finanzas/pendientes/' + faltante.id, { costo: 12.25 }, admin, 200, 'PATCH');
    await call('/finanzas/pendientes/' + faltante.id, { costo: 24 }, admin, 400, 'PATCH');
    await call('/finanzas/costos/' + id, { costo: 14.5 }, admin, 200, 'PATCH');
    const revisado = await resumen();
    assert.equal(revisado.costo, base.costo + 24.5);
    assert.equal(revisado.inventario, base.inventario + 43.5);
    assert.equal(revisado.utilidad, base.utilidad + 35.5);
    const fecha = new Date().toLocaleDateString('sv-SE', { timeZone: 'America/La_Paz' });
    const gasto = { importe: 85.25, concepto: 'Envíos', fecha };
    await call('/finanzas/gastos', { ...gasto, importe: 0 }, admin, 400);
    await call('/finanzas/gastos', { ...gasto, fecha: '2050-01-01' }, admin, 400);
    const antesMes = await call('/finanzas?periodo=mes', null, admin);
    const antesGasto = await call('/finanzas?periodo=hoy', null, admin);
    const egreso = await call('/finanzas/gastos', gasto, admin, 201);
    const hoy = await call('/finanzas?periodo=hoy', null, admin);
    assert.equal(hoy.ganancia, antesGasto.ganancia - 85.25);
    assert.equal(hoy.gastos, antesGasto.gastos + 85.25);
    await call('/finanzas/gastos/' + egreso.id, null, admin, 200, 'DELETE');
    assert.equal((await resumen()).ganancia, revisado.ganancia);
    const antiguo = await call('/finanzas/gastos', { ...gasto, fecha: '2020-02-03' }, admin, 201);
    assert.equal((await call('/finanzas?periodo=mes', null, admin)).gastos, antesMes.gastos);
    assert.equal((await resumen()).gastos, base.gastos + 85.25);
    await call('/finanzas/gastos/' + antiguo.id, null, admin, 200, 'DELETE');
    const otra = (await call('/productos')).find((p) => p.id !== id && p.stock >= 1);
    const varias = { cliente: 'María Feria', items: [...items, { id: otra.id, cantidad: 1 }] };
    const cot = await call('/cotizaciones', varias, empleado, 201);
    const detalle = await call('/cotizaciones/' + cot.id, null, admin);
    assert.equal(detalle.items.length, 2);
    assert.equal(detalle.total, 60 + otra.precio);
    assert.equal((await call('/productos')).find((p) => p.id === id).stock, 3);
    const dia = new Date().toLocaleDateString('sv-SE', { timeZone: 'America/La_Paz' });
    const filtro = '/cotizaciones?pagina=1&cliente=MARIA%20fer&responsable=emple&fecha=' + dia;
    const filtrada = await call(filtro, null, admin);
    assert(filtrada.items.some((c) => c.id === cot.id));
    assert.equal(filtrada.porPagina, 15);
    assert.equal(
      (await call('/cotizaciones?pagina=1&cliente=MARIA%20fer&responsable=XXYYZZ', null, empleado))
        .total,
      0,
    );
    await call('/cotizaciones?fecha=2026-02-30', null, admin, 400);
    await call('/cotizaciones?pagina=0', null, admin, 400);
    await call('/cotizaciones?pagina=1', null, token, 403);
    for (let n = 0; n < 16; n++)
      await call('/cotizaciones', { ...varias, cliente: 'Grupo Prueba' }, empleado, 201);
    const uno = await call('/cotizaciones?cliente=Grupo%20Prueba&pagina=1', null, admin);
    const dos = await call('/cotizaciones?cliente=Grupo%20Prueba&pagina=2', null, admin);
    assert.equal(uno.items.length, 15);
    assert(uno.total >= 16 && dos.items.length >= 1);
    assert(uno.items[14].id > dos.items[0].id);
    await call('/pedidos/directa', varias, token, 403);
    const venta = await call('/pedidos/directa', varias, empleado, 201);
    const d = await call('/pedidos/' + venta.id, null, admin);
    const costoOtra = (await call('/finanzas/costos', null, admin)).find((c) => c.id === otra.id).costo;
    const mostrador = await resumen();
    assert.equal(mostrador.ventas, revisado.ventas + 60 + otra.precio);
    assert.equal(mostrador.costo, revisado.costo + 29 + costoOtra);
    assert.equal(mostrador.unidades, revisado.unidades + 3);
    assert.equal(mostrador.margen, Math.round((10000 * mostrador.utilidad) / mostrador.ventas) / 100);
    assert.equal(mostrador.ganancia, mostrador.ventas - mostrador.costo - mostrador.gastos);
    await call('/finanzas/costos/' + id, { costo: 23 }, admin, 200, 'PATCH');
    assert.equal((await resumen()).costo, mostrador.costo);
    const cancelado = await call('/pedidos', { items: [{ id, cantidad: 1 }] }, token, 201);
    await call('/pedidos/' + cancelado.id + '/estado', { estado: 'Cancelado' }, admin, 200, 'PATCH');
    assert.equal((await resumen()).ventas, mostrador.ventas);
    for (const [periodo, longitud] of [
      ['7d', 7],
      ['30d', 30],
      ['12m', 12],
    ]) {
      const serie = await call('/reportes/tendencia?periodo=' + periodo, null, empleado);
      assert.equal(serie.length, longitud);
      const ult = serie.at(-1);
      const r = await call('/finanzas?periodo=' + (periodo === '12m' ? 'mes' : 'hoy'), null, admin);
      assert.equal(Math.round(100 * (ult.directa + ult.tienda)), Math.round(100 * r.ventas));
      assert.equal(ult.operaciones, r.operaciones);
    }
    await call('/reportes/tendencia?periodo=otro', null, admin, 400);
    await call('/reportes/tendencia', null, token, 403);
    console.log('OK paginación, filtros combinados, permisos y series por canal frente a finanzas');
    assert.equal((await resumen()).inventario, mostrador.inventario + 8.5);
    console.log(
      'OK costos pendientes, históricos, márgenes, gastos, permisos, anulaciones y ventas multítem',
    );
    assert.equal(d.cliente, varias.cliente);
    assert.equal(d.canal, 'DIRECTA');
    assert.equal(d.estado, 'Entregado');
    assert.equal(d.items.length, 2);
    assert(d.items.some((i) => i.imagen === foto.url));
    await call('/pedidos/' + venta.id, null, token, 404);
    await call('/pedidos/' + venta.id + '/pdf', null, admin);
    await call('/pedidos/directa', varias, admin, 400);
    const mov = { id, tipo: 'SALIDA', cantidad: 2, motivo: 'Traslado' };
    await call('/productos/movimientos', mov, token, 403);
    await call('/productos/movimientos', mov, admin, 400);
    assert.equal(
      (await call('/productos/movimientos', { ...mov, tipo: 'ENTRADA' }, empleado, 201)).stock,
      3,
    );
    assert.equal((await call('/productos/movimientos', mov, admin, 201)).stock, 1);
    assert.equal((await call('/productos/movimientos', null, admin))[0].observacion, 'Traslado');
    const stats = await call('/reportes/resumen', null, admin);
    assert(stats.pedidos >= 1 && stats.directas >= 1);
    await call('/reportes/prendas.pdf?categoria=Camisas', null, empleado);
    await call('/reportes/prendas.pdf', null, admin);
    await call('/reportes/ventas.pdf', null, admin);
    const cuenta = await call(
      '/usuarios',
      { ...data, email: randomUUID() + '@example.com', rol: 'cliente' },
      admin,
      201,
    );
    await call('/usuarios/' + cuenta.id + '/activo', { activo: false }, admin, 200, 'PATCH');
    await call('/usuarios/' + cuenta.id + '/activo', { activo: true }, admin, 200, 'PATCH');
    await call('/usuarios/' + cuenta.id, null, admin, 200, 'DELETE');
    await call('/usuarios/' + cuenta.id + '/activo', { activo: true }, admin, 404, 'PATCH');
    assert(!(await call('/usuarios', null, admin)).some((u) => u.id === cuenta.id));
    console.log('OK venta directa, cotización múltiple, movimientos, exportaciones, usuarios y roles');
    await call('/productos/' + id, null, admin, 200, 'DELETE');
    assert.equal(
      (await db.query('SELECT activo FROM productos WHERE id=$1', [id])).rows[0].activo,
      false,
    );
    console.log('OK permisos, imagen, CRUD, cotización, stock, pedido y ambos PDF');
    await call('/auth/logout', {}, token, 201);
    await call('/pedidos', null, token, 401);
    const logs = await call('/log-acceso?idUsuario=' + usuario.id, null, admin);
    assert.deepEqual(
      logs.map((x) => x.evento),
      ['SALIDA', 'INGRESO'],
    );
    const old = (await login(email, password)).token;
    await call('/auth/forgot', { email, ...(await challenge()) }, null, 201);
    const reset = { token: enlace.split('/').pop(), password: 'Cambiada123!' };
    await call('/auth/reset', reset, null, 201);
    await call('/auth/reset', reset, null, 400);
    await call('/pedidos', null, old, 401);
    await login(email, reset.password);
    console.log('OK accesos, logout, revocación y recuperación de un uso');
  } finally {
    await app.close();
  }
}
test().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
