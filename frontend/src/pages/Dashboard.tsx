import { useState } from 'react';
import { useApp } from '../context/AppContext';
import Icono, { type NombreIcono } from '../components/Icono';
import { Miniatura, Operacion, Movimientos, Pedidos } from '../components/admin/Operaciones';
import { Usuarios, NuevoUsuario } from '../components/admin/Usuarios';
import { Productos } from '../components/admin/Productos';
import Reportes from '../components/admin/Reportes';
import Tendencia from '../components/admin/Tendencia';
import { API_URL } from '../services/api';
import Indicadores from '../components/admin/Finanzas';

const menu: [string, string, NombreIcono][] = [
  ['resumen', 'Resumen general', 'resumen'],
  ['directa', 'Venta directa', 'venta'],
  ['productos', 'Productos', 'prenda'],
  ['inventario', 'Inventario', 'caja'],
  ['movimientos', 'Movimientos de stock', 'movimiento'],
  ['pedidos', 'Pedidos y ventas', 'bolsa'],
  ['cotizaciones', 'Cotizaciones', 'cotizar'],
  ['usuarios', 'Usuarios', 'perfil'],
  ['reportes', 'Reportes', 'informe'],
];
type Ir = (p: string) => void;
export default function Dashboard({ ir, pagina }: { ir: Ir; pagina: string }) {
  const { usuario, logout } = useApp();
  const [mensaje, avisar] = useState('');
  const admin = usuario?.rol === 'administrador';
  const opciones = menu.filter(([k]) => admin || !['usuarios', 'reportes'].includes(k));
  const ruta = pagina.split('/')[1] || 'resumen';
  const seccion =
    admin && ruta === 'nuevo-usuario' ? ruta : opciones.find(([k]) => k === ruta)?.[0] || 'resumen';
  const titulo =
    seccion === 'nuevo-usuario' ? 'Nuevo usuario' : opciones.find(([k]) => k === seccion)?.[1];
  const abrir = (s: string) => {
    avisar('');
    ir('dashboard/' + s);
  };
  return (
    <div className="admin-layout">
      <aside className="sidebar">
        <button className="sidebar-logo" onClick={() => abrir('resumen')}>
          MARYEY<span>.</span>
          <small>Gestión comercial</small>
        </button>
        <nav className="side-links">
          {opciones.map(([id, label, icon]) => (
            <button
              key={id}
              className={
                seccion === id || (seccion === 'nuevo-usuario' && id === 'usuarios') ? 'selected' : ''
              }
              onClick={() => abrir(id)}
            >
              <Icono nombre={icon} />
              {label}
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <button onClick={() => ir('home')}>
            <Icono nombre="tienda" /> Ver tienda <Icono nombre="flecha" size={16} />
          </button>
          <button
            onClick={async () => {
              await logout();
              ir('login');
            }}
          >
            <Icono nombre="salir" /> Cerrar sesión
          </button>
        </div>
      </aside>
      <main className="admin-main">
        <header className="admin-top">
          <div>
            <span className="eyebrow">MARYEY / ADMINISTRACIÓN</span>
            <h1>{titulo}</h1>
          </div>
          
          <div className="admin-user">
            <div className="avatar">{usuario?.nombre[0]}</div>
            <div>
              <strong>{usuario?.nombre}</strong>
              <small>{usuario?.rol}</small>
            </div>
          </div>
        </header>
        {mensaje && seccion === 'usuarios' && (
          <button className="admin-message" onClick={() => avisar('')}>
            {mensaje} ×
          </button>
        )}
        {seccion === 'resumen' && <Resumen abrir={abrir} />}
        {['productos', 'inventario'].includes(seccion) && (
          <Productos
            key={seccion}
            inventario={seccion === 'inventario'}
            mover={() => abrir('movimientos')}
          />
        )}
        {seccion === 'pedidos' && (
          <section className="panel">
            <div className="panel-head">
              <h2>Historial comercial</h2>
              <button className="pill small" onClick={() => abrir('directa')}>
                <Icono nombre="mas" /> Venta directa
              </button>
            </div>
            <Pedidos />
          </section>
        )}
        {seccion === 'movimientos' && <Movimientos />}
        {(seccion === 'cotizaciones' || seccion === 'directa') && (
          <Operacion key={seccion} venta={seccion === 'directa'} />
        )}
        {seccion === 'usuarios' && <Usuarios nuevo={() => abrir('nuevo-usuario')} />}
        {seccion === 'nuevo-usuario' && (
          <NuevoUsuario
            volver={(msg) => {
              abrir('usuarios');
              avisar(msg || '');
            }}
          />
        )}
        {seccion === 'reportes' && <Reportes />}
      </main>
    </div>
  );
}

function Resumen({ abrir }: { abrir: Ir }) {
  const { productos, refrescar } = useApp();
  const [version, renovar] = useState(0);
  const [cargando, cargar] = useState(false);
  const [error, avisar] = useState('');
  async function actualizar() {
    cargar(true);
    avisar('');
    try {
      await refrescar();
      renovar((v) => v + 1);
    } catch (e) {
      avisar((e as Error).message);
    } finally {
      cargar(false);
    }
  }
  const bajos = productos.filter((p) => p.stock < 10).sort((a, b) => a.stock - b.stock);
  return (
    <>
      <div className="atajos">
        <button className="pill" onClick={() => abrir('directa')}>
          <Icono nombre="venta" /> Nueva venta directa <Icono nombre="flecha" />
        </button>
        <button className="accion" onClick={() => abrir('movimientos')}>
          <Icono nombre="movimiento" /> Entrada o salida de stock
        </button>
        <button className="accion actualizar" disabled={cargando} onClick={actualizar}>
          <Icono nombre="actualizar" />
          {cargando ? 'Actualizando…' : 'Actualizar'}
        </button>
      </div>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <Indicadores abrir={abrir} version={version} />
      <Tendencia />
      <div className="dashboard-columns">
        <section className="panel">
          <div className="panel-head">
            <h2>Últimas operaciones</h2>
            <button className="accion" onClick={() => abrir('pedidos')}>
              Ver todas <Icono nombre="flecha" />
            </button>
          </div>
          <Pedidos breve />
        </section>
        <section className="panel">
          <div className="panel-head">
            <div>
              <h2>Stock bajo</h2>
              <p>Menos de 10 unidades</p>
            </div>
            <b>{bajos.length}</b>
          </div>
          {bajos.slice(0, 5).map((p) => (
            <div className="stock-item" key={p.id}>
              <Miniatura p={p} />
              <span className="low-count">{p.stock} uds.</span>
            </div>
          ))}
          {!bajos.length && <p className="vacio">No hay prendas con stock bajo.</p>}
          <button className="accion" onClick={() => abrir('inventario')}>
            Ir a inventario <Icono nombre="flecha" />
          </button>
        </section>
      </div>
    </>
  );
}
