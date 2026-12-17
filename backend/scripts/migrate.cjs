require('dotenv/config');
const { Client } = require('pg');
const fs = require('node:fs');
const client = new Client({ connectionString: process.env.DATABASE_URL });
async function migrate() {
  await client.connect();
  try {
    await client.query('SELECT pg_advisory_lock(25101)');
    const { rows } = await client.query("SELECT to_regclass('public.usuarios') AS tabla");
    const run = (file) => client.query(fs.readFileSync(__dirname + '/../../database/' + file, 'utf8'));
    if (!rows[0].tabla) await run('01_schema.sql');
    await run('02_seguridad.sql');
    await run('03_operaciones.sql');
    await run('04_finanzas.sql');
    console.log('Esquema MARYEY actualizado');
  } finally {
    await client.end();
  }
}
migrate().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
