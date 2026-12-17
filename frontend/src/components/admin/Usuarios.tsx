import Paginacion, { usePagina } from '../Paginacion';
import { useState, useEffect } from 'react';
import type { Usuario } from '../../types';
import { api } from '../../services/api';
import { useApp } from '../../context/AppContext';
import Accesos from '../Accesos';
import Fuerza, { nivel } from '../Fuerza';
import Icono from '../Icono';

type Cuenta = Usuario & { activo: boolean };
export function Usuarios({ nuevo }: { nuevo: () => void }) {
  const { usuario } = useApp();
  const [usuarios, setUsuarios] = useState<Cuenta[]>([]);
  const [error, setError] = useState('');
  const [version, cargar] = useState(0);
  useEffect(() => {
    api<Cuenta[]>('/usuarios')
      .then(setUsuarios)
      .catch((e) => setError(e.message));
  }, [version]);
  const pagina = usePagina(usuarios);
  async function modificar(u: Cuenta, eliminar = false) {
    if (
      eliminar &&
      !confirm(
        '¿Eliminar la cuenta de ' +
          u.nombre +
          '? Perderá el acceso y saldrá del listado. Su historial se conservará.',
      )
    )
      return;
    setError('');
    try {
      if (eliminar) await api('/usuarios/' + u.id, { method: 'DELETE' });
      else
        await api('/usuarios/' + u.id + '/activo', {
          method: 'PATCH',
          body: JSON.stringify({ activo: !u.activo }),
        });
      cargar((v) => v + 1);
    } catch (e) {
      setError((e as Error).message);
    }
  }
  return (
    <>
      <section className="panel">
        <div className="panel-head">
          <h2>Cuentas registradas</h2>
          <button className="pill small" onClick={nuevo}>
            <Icono nombre="mas" /> Nuevo usuario
          </button>
        </div>
        {error && <p className="error">{error}</p>}
        <div className="table-scroll">
          <table className="lista-movil">
            <thead>
              <tr>
                <th>Nombre</th>
                <th>Correo</th>
                <th>Rol</th>
                <th>Estado</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {pagina.items.map((u) => (
                <tr key={u.id}>
                  <td>{u.nombre}</td>
                  <td data-campo="Correo">{u.email}</td>
                  <td data-campo="Rol">{u.rol}</td>
                  <td data-campo="Estado">
                    <span className={'status ' + (u.activo ? 'entregado' : 'cancelado')}>
                      {u.activo ? 'Activo' : 'Inactivo'}
                    </span>
                  </td>
                  <td>
                    {u.id === usuario?.id ? (
                      'Tu cuenta'
                    ) : (
                      <div className="acciones">
                        <button className="accion" onClick={() => modificar(u)}>
                          {u.activo ? 'Desactivar' : 'Activar'}
                        </button>
                        <button className="accion peligro" onClick={() => modificar(u, true)}>
                          Eliminar
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Paginacion control={pagina.control} nombre="usuarios" />
      </section>
      <div className="panel historial">
        <Accesos usuarios={usuarios} />
      </div>
    </>
  );
}

export function NuevoUsuario({ volver }: { volver: (mensaje?: string) => void }) {
  const [datos, setDatos] = useState({ nombre: '', email: '', password: '', rol: 'cliente' });
  const [error, avisar] = useState('');
  const [ocupado, bloquear] = useState(false);
  async function guardar(e: React.FormEvent) {
    e.preventDefault();
    if (ocupado) return;
    bloquear(true);
    try {
      await api('/usuarios', {
        method: 'POST',
        body: JSON.stringify({ ...datos, nombre: datos.nombre.trim(), email: datos.email.trim() }),
      });
      volver('Cuenta creada para ' + datos.nombre);
    } catch (e) {
      avisar((e as Error).message);
    } finally {
      bloquear(false);
    }
  }
  return (
    <section className="panel alta">
      <button className="accion" onClick={() => volver()}>
        <Icono nombre="volver" /> Volver a usuarios
      </button>
      <h2>Datos de la cuenta</h2>
      <form className="campos" onSubmit={guardar}>
        <label>
          Nombre completo
          <input
            required
            minLength={2}
            maxLength={120}
            value={datos.nombre}
            onChange={(e) => setDatos({ ...datos, nombre: e.target.value })}
          />
        </label>
        <label>
          Correo electrónico
          <input
            type="email"
            required
            maxLength={180}
            value={datos.email}
            onChange={(e) => setDatos({ ...datos, email: e.target.value })}
          />
        </label>
        <label>
          Rol
          <select value={datos.rol} onChange={(e) => setDatos({ ...datos, rol: e.target.value })}>
            <option value="cliente">Cliente</option>
            <option value="empleado">Empleado</option>
            <option value="administrador">Administrador</option>
          </select>
        </label>
        <label>
          Contraseña
          <input
            type="password"
            autoComplete="new-password"
            minLength={8}
            required
            value={datos.password}
            onChange={(e) => setDatos({ ...datos, password: e.target.value })}
          />
          <Fuerza clave={datos.password} />
        </label>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <button className="pill" disabled={ocupado || nivel(datos.password) === 1}>
          {ocupado ? 'Guardando…' : 'Crear usuario'} <Icono nombre="flecha" />
        </button>
      </form>
    </section>
  );
}
