import Icono from '../components/Icono';
import { useEffect, useState } from 'react';
import { useApp } from '../context/AppContext';
import { api } from '../services/api';
import Fuerza, { nivel } from '../components/Fuerza';

type Modo = 'login' | 'registro' | 'olvido' | 'reset';
type Reto = { reto: string; imagen: string };
const titulos = {
  login: 'Qué bueno verte',
  registro: 'Crea tu cuenta',
  olvido: 'Recupera tu cuenta',
  reset: 'Nueva contraseña',
};
const acciones = {
  login: 'Iniciar sesión',
  registro: 'Crear cuenta',
  olvido: 'Solicitar enlace',
  reset: 'Guardar contraseña',
};

export default function Login({ ir, token }: { ir: (p: string) => void; token?: string }) {
  const { login, registrar, carrito } = useApp();
  const [modo, cambiar] = useState<Modo>(token ? 'reset' : 'login');
  const [email, correo] = useState('');
  const [nombre, nombrar] = useState('');
  const [password, clave] = useState('');
  const [confirmacion, confirmar] = useState('');
  const [visible, mostrar] = useState(false);
  const [captcha, reto] = useState<Reto>();
  const [respuesta, responder] = useState('');
  const [error, fallo] = useState('');
  const [mensaje, avisar] = useState('');
  const [ocupado, esperar] = useState(false);
  const nueva = modo === 'registro' || modo === 'reset';

  function renovar() {
    responder('');
    reto(undefined);
    api<Reto>('/auth/captcha')
      .then(reto)
      .catch(() => fallo('No se pudo cargar el CAPTCHA. Revisa la conexión con el servidor.'));
  }
  useEffect(() => {
    if (modo !== 'reset') renovar();
  }, [modo]);
  function paso(siguiente: Modo, info = '') {
    if (token) history.replaceState(null, '', '/#/login');
    cambiar(siguiente);
    clave('');
    confirmar('');
    mostrar(false);
    fallo('');
    avisar(info);
  }
  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    if (modo === 'reset' && password !== confirmacion) {
      fallo('Las contraseñas no coinciden.');
      return;
    }
    esperar(true);
    fallo('');
    avisar('');
    try {
      const id = captcha?.reto || '';
      if (modo === 'login') {
        const u = await login(email, password, id, respuesta);
        ir(u.rol === 'cliente' ? (carrito.length ? 'carrito' : 'catalogo') : 'dashboard');
      } else if (modo === 'registro') {
        await registrar(nombre.trim(), email, password, id, respuesta);
        paso('login', 'Cuenta creada. Inicia sesión con tu contraseña.');
      } else if (modo === 'olvido') {
        await api('/auth/forgot', {
          method: 'POST',
          body: JSON.stringify({ email, reto: id, respuesta }),
        });
        paso(
          'login',
          'Si tu cuenta está activa, revisa tu correo y la carpeta de spam. El enlace dura 15 minutos. Espera un minuto antes de solicitar otro.',
        );
      } else {
        await api('/auth/reset', { method: 'POST', body: JSON.stringify({ token, password }) });
        paso('login', 'Contraseña actualizada. Inicia sesión de nuevo.');
      }
    } catch (err) {
      fallo(err instanceof Error ? err.message : 'No se pudo completar');
      if (modo !== 'reset') renovar();
    } finally {
      esperar(false);
    }
  }
  return (
    <main className="login-layout">
      <div className="login-art">
        <img src="/fotos/photo-1539109136881-3be0616acf4b.jpg" alt="Moda MARYEY" />
        <div className="login-art-caption">
          <span>MARYEY / MODA CON IDENTIDAD</span>
          <h2>
            Tu estilo.
            <br />
            Tu historia.
          </h2>
        </div>
      </div>
      <div className="login-panel">
        <button className="back-link" onClick={() => ir('home')}>
          <Icono nombre="volver" /> Volver a la tienda
        </button>
        <div className="login-inner">
          <span className="eyebrow">MARYEY / MI CUENTA</span>
          <h1>
            {titulos[modo]}
            <span className="gold">.</span>
          </h1>
          {mensaje && <p role="status">{mensaje}</p>}
          {modo === 'olvido' && (
            <p className="muted">
              Escribe el correo de tu cuenta. Te enviaremos un enlace de un solo uso.
            </p>
          )}
          <form onSubmit={enviar}>
            {modo === 'registro' && (
              <label>
                Nombre completo
                <input
                  required
                  minLength={2}
                  maxLength={120}
                  value={nombre}
                  onChange={(e) => nombrar(e.target.value)}
                />
              </label>
            )}
            {modo !== 'reset' && (
              <label>
                Correo electrónico
                <input
                  type="email"
                  autoComplete="email"
                  required
                  maxLength={180}
                  value={email}
                  onChange={(e) => correo(e.target.value)}
                />
              </label>
            )}
            {modo !== 'olvido' && (
              <label>
                Contraseña
                <div className="password-field">
                  <input
                    type={visible ? 'text' : 'password'}
                    autoComplete={nueva ? 'new-password' : 'current-password'}
                    required
                    value={password}
                    onChange={(e) => clave(e.target.value)}
                  />
                  <button type="button" onClick={() => mostrar(!visible)}>
                    {visible ? 'Ocultar' : 'Ver'}
                  </button>
                </div>
                {nueva && <Fuerza clave={password} />}
              </label>
            )}
            {modo === 'reset' && (
              <label>
                Confirmar contraseña
                <input
                  type={visible ? 'text' : 'password'}
                  autoComplete="new-password"
                  required
                  value={confirmacion}
                  onChange={(e) => confirmar(e.target.value)}
                />
              </label>
            )}
            {modo !== 'reset' && (
              <div>
                <div className="reto">
                  {captcha && <img src={captcha.imagen} alt="Código CAPTCHA" />}
                  <button type="button" className="text-link" onClick={renovar}>
                    ↻ Cambiar código
                  </button>
                </div>
                <input
                  aria-label="CAPTCHA"
                  placeholder="Escribe los 5 caracteres"
                  minLength={5}
                  maxLength={5}
                  required
                  value={respuesta}
                  onChange={(e) => responder(e.target.value)}
                />
              </div>
            )}
            {error && (
              <p className="error" role="alert">
                {error}
              </p>
            )}
            <button
              className="pill wide"
              disabled={ocupado || (nueva && nivel(password) === 1) || (modo !== 'reset' && !captcha)}
            >
              {ocupado ? 'Un momento…' : acciones[modo]} <Icono nombre="flecha" />
            </button>
          </form>
          <div className="login-toggle">
            {modo === 'login' ? (
              <>
                <button onClick={() => paso('olvido')}>Olvidé mi contraseña</button> ·{' '}
                <button onClick={() => paso('registro')}>Regístrate</button>
              </>
            ) : (
              <button onClick={() => paso('login')}>
                <Icono nombre="volver" /> Volver al inicio de sesión
              </button>
            )}
          </div>
        </div>
      </div>
    </main>
  );
}
