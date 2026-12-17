// Configura únicamente el modo elegido y mantiene las claves existentes de PostgreSQL y JWT.
const fs = require('node:fs');
const readline = require('node:readline/promises');
const { Writable } = require('node:stream');

function guardar(archivo, cuenta, clave) {
  const config = {
    RECOVERY_MODE: 'smtp',
    SMTP_HOST: 'smtp.gmail.com',
    SMTP_PORT: '465',
    SMTP_USER: cuenta,
    MAIL_FROM: cuenta,
    SMTP_PASS: clave,
  };
  const actual = fs.readFileSync(archivo, 'utf8').replace(/^\uFEFF/, '');
  const otras = actual
    .split(/\r?\n/)
    .filter(
      (linea) =>
        !Object.keys(config).some((k) => new RegExp('^\\s*(?:export\\s+)?' + k + '\\s*=').test(linea)),
    );
  const texto =
    otras.join('\n').trimEnd() +
    '\n' +
    Object.entries(config)
      .map(([k, v]) => k + '=' + v)
      .join('\n') +
    '\n';
  fs.writeFileSync(archivo, texto, { mode: 0o600 });
}

async function main() {
  if (!process.stdin.isTTY) throw Error('Abre el asistente desde una terminal interactiva.');
  const local = process.argv[2] === 'local';
  process.chdir(__dirname);
  if (!local) require('./configurar.cjs');
  const archivo = local ? 'backend/.env' : '.env';
  if (!fs.existsSync(archivo))
    throw Error('Configura primero el archivo ' + archivo + ' para tu base local.');
  let ocultar = false;
  const salida = new Writable({
    write(datos, _, fin) {
      if (!ocultar) process.stdout.write(datos);
      fin();
    },
  });
  const rl = readline.createInterface({
    input: process.stdin,
    output: salida,
    terminal: true,
    historySize: 0,
  });
  try {
    console.log('Se configurará ' + archivo + ' para ' + (local ? 'NestJS local.' : 'Docker.'));
    console.log('Usa una cuenta remitente con verificación en dos pasos.');
    console.log('Crea la contraseña de aplicación en https://myaccount.google.com/apppasswords');
    const correo = (await rl.question('Dirección de Gmail del remitente: ')).trim();
    if (!/^[a-z0-9._+-]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(correo))
      throw Error('El correo ingresado no es válido.');
    process.stdout.write('Contraseña de aplicación de 16 caracteres (entrada oculta): ');
    ocultar = true;
    const clave = (await rl.question('')).replace(/\s/g, '');
    console.log();
    if (!/^[A-Za-z0-9]{16}$/.test(clave)) throw Error('Revisa la contraseña de aplicación de Google.');
    guardar(archivo, correo, clave);
    console.log('Configuración guardada. Mantén privado el archivo ' + archivo + '.');
  } finally {
    rl.close();
  }
}
if (require.main === module)
  main().catch((e) => {
    console.error(e.message);
    process.exitCode = 1;
  });
module.exports = { guardar };
