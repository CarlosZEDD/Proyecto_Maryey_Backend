// Configuración del proyecto desde su raíz. Conserva las claves y los datos de una instalación previa.
const fs = require('node:fs');
const path = require('node:path');
process.chdir(__dirname);
const secreto = () => require('node:crypto').randomBytes(32).toString('hex');
const root = path.join(__dirname, '.env');
if (!fs.existsSync(root)) {
  const correo = fs.readFileSync('backend/.env.example', 'utf8').split('RECOVERY_MODE=')[1];
  fs.writeFileSync(
    root,
    [
      'POSTGRES_PASSWORD=' + secreto(),
      'JWT_SECRET=' + secreto(),
      'WEB_PORT=8080',
      'SEED_DEMO=true',
      '# FRONTEND_URL se calcula con WEB_PORT. Solo define esta variable si publicas la tienda.',
      'RECOVERY_MODE=' + correo,
    ].join('\n'),
    { mode: 0o600, flag: 'wx' },
  );
  console.log('Configuración de Docker generada.');
} else {
  const valores = fs.readFileSync(root, 'utf8');
  for (const clave of ['POSTGRES_PASSWORD', 'JWT_SECRET']) {
    if (!new RegExp('^\\s*' + clave + '\\s*=\\s*\\S+', 'm').test(valores)) {
      console.error(
        'Falta ' +
          clave +
          ' en el .env de Docker. Conserva las claves originales si ya tienes un volumen.',
      );
      process.exit(1);
    }
  }
}
if (!fs.existsSync('backend/.env')) {
  const plantilla = fs.readFileSync('backend/.env.example', 'utf8');
  fs.writeFileSync('backend/.env', plantilla.replace('JWT_SECRET=', 'JWT_SECRET=' + secreto()), {
    mode: 0o600,
    flag: 'wx',
  });
  console.log('Para trabajar sin Docker, edita DATABASE_URL en backend/.env.');
}
