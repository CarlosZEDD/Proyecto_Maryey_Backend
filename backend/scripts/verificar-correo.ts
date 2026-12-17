import 'dotenv/config';
import { configuracion, verificarCorreo } from '../src/auth/correo';

async function comprobar() {
  const cfg = configuracion();
  console.log('Modo de entrega:', cfg.modo, '· Enlaces para', cfg.origen);
  await verificarCorreo();
  console.log(
    'Conexión y credenciales verificadas. Prueba Olvidé mi contraseña con una cuenta registrada para comprobar la entrega.',
  );
}
comprobar().catch((e) => {
  const codigo = String(e?.code || '');
  console.error(
    'No se pudo verificar el correo.',
    /^[A-Z_]+$/.test(codigo) ? codigo : '',
    'Revisa el modo, el servidor, el remitente y las credenciales en el archivo .env correspondiente.',
  );
  process.exitCode = 1;
});
