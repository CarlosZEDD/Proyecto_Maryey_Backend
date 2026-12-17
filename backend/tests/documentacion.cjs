// Se inicia una instancia temporal sin consultar la BD. Valida el contrato servido a Scalar.
const assert = require('node:assert/strict');
const { randomBytes } = require('node:crypto');
process.env.JWT_SECRET = randomBytes(32).toString('hex');
const { NestFactory } = require('@nestjs/core');
const { AppModule } = require('../dist/src/app.module');
const { documentar } = require('../dist/src/documentacion');
async function probar() {
  const app = await NestFactory.create(AppModule, { logger: ['error'] });
  app.setGlobalPrefix('api');
  documentar(app);
  await app.listen(0, '127.0.0.1');
  const origen = await app.getUrl();
  try {
    const html = await (await fetch(origen + '/docs')).text();
    assert(html.includes('Scalar.createApiReference'));
    const script = html.match(/<script src="(\/docs\/assets\/[^"]+)"/);
    assert(script);
    const r = await fetch(origen + script[1]);
    assert.equal(r.status, 200);
    assert((await r.text()).includes('createApiReference'));
    const doc = await (await fetch(origen + '/openapi.json')).json();
    const operaciones = Object.values(doc.paths).flatMap((v) => Object.values(v));
    assert(operaciones.length >= 42);
    for (const op of operaciones) {
      assert(op.summary && op.description && op.tags.length);
      assert(Array.isArray(op.security));
      assert(op.responses['200']?.content || op.responses['201']?.content);
    }
    assert.deepEqual(doc.paths['/api/productos/movimientos'].get.security, [{ bearer: [] }]);
    assert.deepEqual(doc.paths['/api/productos'].get.security, []);
    for (const [path, esperados] of Object.entries({
      cotizaciones: ['pagina', 'fecha', 'cliente', 'responsable'],
      'reportes/tendencia': ['periodo'],
      'reportes/prendas.pdf': ['categoria'],
      'reportes/ventas.pdf': ['periodo', 'fecha'],
    })) {
      const parametros = doc.paths['/api/' + path].get.parameters;
      for (const campo of esperados) assert(parametros.some((p) => p.name === campo && !p.required));
    }
    console.log(
      'OK Scalar local, OpenAPI, permisos, filtros y ejemplos en',
      operaciones.length,
      'operaciones',
    );
  } finally {
    await app.close();
  }
}
probar().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
