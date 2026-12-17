import Paginacion, { useHistorial, usePagina } from '../Paginacion';
import HistorialCotizaciones from './HistorialCotizaciones';
import { useState } from 'react';
import type { Movimiento, Pedido, Producto } from '../../types';
import { useApp } from '../../context/AppContext';
import { api, imageUrl } from '../../services/api';
import { BotonPDF, VerDocumento, DocumentoVista, fecha, precio } from '../Vista';
import Icono from '../Icono';

export function Miniatura({ p }: { p: Producto }) {
  return (
    <div className="table-product">
      <img src={imageUrl(p.imagen)} alt="" />
      <div>
        <strong>{p.nombre}</strong>
        <small>
          {p.color} · {p.talla}
        </small>
      </div>
    </div>
  );
}

export function Pedidos({ breve = false }: { breve?: boolean }) {
  const { pedidos, cambiarEstado } = useApp();
  const [filtro, filtrar] = useState('');
  const lista = breve ? pedidos.slice(0, 5) : pedidos.filter((p) => !filtro || p.canal === filtro);
  const pagina = usePagina(lista, filtro);
  return (
    <>
      {!breve && (
        <div className="pestanas">
          {[
            ['', 'Todos'],
            ['TIENDA', 'Pedidos'],
            ['DIRECTA', 'Ventas directas'],
          ].map(([k, n]) => (
            <button key={k} aria-pressed={filtro === k} onClick={() => filtrar(k)}>
              {n}
            </button>
          ))}
        </div>
      )}
      <div className="table-scroll">
        <table className={breve ? undefined : 'lista-movil'}>
          <thead>
            <tr>
              <th>Operación</th>
              <th>Cliente</th>
              {!breve && <th>Fecha</th>}
              <th>Total</th>
              <th>Estado</th>
              {!breve && <th>Comprobante</th>}
            </tr>
          </thead>
          <tbody>
            {pagina.items.map((p) => (
              <tr key={p.id}>
                <td>
                  <b>
                    {p.canal === 'DIRECTA' ? 'Venta directa' : 'Pedido'} #{p.id}
                  </b>
                  {p.vendedor && <small>Atendió {p.vendedor}</small>}
                </td>
                <td data-campo="Cliente">{p.cliente}</td>
                {!breve && <td data-campo="Fecha">{p.fecha}</td>}
                <td data-campo="Total">{precio(p.total)}</td>
                <td data-campo="Estado">
                  {breve || p.estado === 'Cancelado' || p.estado === 'Entregado' ? (
                    <span className={'status ' + p.estado.toLowerCase()}>{p.estado}</span>
                  ) : (
                    <select
                      aria-label={'Estado del pedido ' + p.id}
                      value={p.estado}
                      onChange={(e) => {
                        const v = e.target.value as Pedido['estado'];
                        if (
                          (v === 'Cancelado' || v === 'Entregado') &&
                          !confirm('¿Marcar como ' + v + '? Esta operación cerrará el pedido.')
                        )
                          return;
                        cambiarEstado(p.id, v).catch((e) => alert(e.message));
                      }}
                    >
                      {['Pendiente', 'Preparando', 'Entregado', 'Cancelado'].map((x) => (
                        <option key={x}>{x}</option>
                      ))}
                    </select>
                  )}
                </td>
                {!breve && (
                  <td>
                    <div className="acciones">
                      <VerDocumento id={p.id} />
                      <BotonPDF id={p.id} />
                    </div>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
        {!lista.length && <p className="vacio">Aún no hay operaciones en esta vista.</p>}
      </div>
      {!breve && <Paginacion control={pagina.control} nombre="pedidos y ventas" />}
    </>
  );
}

type Linea = { id: number; cantidad: number };
export function Operacion({ venta }: { venta: boolean }) {
  const { productos, refrescar } = useApp();
  const [lineas, setLineas] = useState<Linea[]>([]);
  const [buscar, setBuscar] = useState('');
  const [cliente, setCliente] = useState('');
  const [error, avisar] = useState('');
  const [ocupado, bloquear] = useState(false);
  const [ultimo, mostrar] = useState<number>();
  const [version, actualizar] = useState(0);
  const prendas = productos.filter((p) =>
    (p.nombre + ' ' + p.color + ' ' + p.talla + ' ' + p.categoria)
      .toLowerCase()
      .includes(buscar.trim().toLowerCase()),
  );
  const pagina = usePagina(prendas, JSON.stringify([buscar, version]));
  const detalles = lineas.flatMap((l) => {
    const p = productos.find((p) => p.id === l.id);
    return p ? [{ p, cantidad: l.cantidad }] : [];
  });
  const total =
    detalles.reduce((t, { p, cantidad }) => t + Math.round(p.precio * 100) * cantidad, 0) / 100;
  const invalido =
    detalles.length !== lineas.length ||
    detalles.some(
      ({ p, cantidad }) =>
        !Number.isInteger(cantidad) || cantidad < 1 || cantidad > (venta ? p.stock : 1000000),
    );
  function cantidad(id: number, n: number) {
    setLineas((ls) =>
      ls.some((l) => l.id === id)
        ? ls.map((l) => (l.id === id ? { id, cantidad: n } : l))
        : [...ls, { id, cantidad: n }],
    );
  }
  async function guardar(e: React.FormEvent) {
    e.preventDefault();
    if (ocupado || invalido || !lineas.length) return;
    bloquear(true);
    avisar('');
    try {
      const { id } = await api<{ id: number }>(venta ? '/pedidos/directa' : '/cotizaciones', {
        method: 'POST',
        body: JSON.stringify({
          cliente: cliente.trim() || (venta ? 'Cliente de mostrador' : ''),
          items: lineas,
        }),
      });
      setCliente('');
      setLineas([]);
      setBuscar('');
      mostrar(id);
      actualizar((n) => n + 1);
      if (venta) await refrescar();
    } catch (e) {
      avisar((e as Error).message);
    } finally {
      bloquear(false);
    }
  }
  return (
    <>
      <div className="mesa">
        <section className="panel">
          <h2>Seleccionar prendas</h2>
          <input
            className="wide"
            type="search"
            placeholder="Buscar por nombre, color o talla"
            value={buscar}
            onChange={(e) => setBuscar(e.target.value)}
          />
          <div className="selector">
            {pagina.items.map((p) => {
              const n = lineas.find((l) => l.id === p.id)?.cantidad || 0;
              return (
                <button
                  key={p.id}
                  disabled={ocupado || n >= (venta ? p.stock : 1000000)}
                  onClick={() => cantidad(p.id, n + 1)}
                >
                  <Miniatura p={p} />
                  <div>
                    <b>{precio(p.precio)}</b>
                    <small>{p.stock} en stock</small>
                  </div>
                  <Icono nombre="mas" />
                </button>
              );
            })}
            {!prendas.length && <p className="vacio">Sin coincidencias.</p>}
          </div>
          <Paginacion control={pagina.control} nombre="selección de prendas" />
        </section>
        <form className="panel ticket" onSubmit={guardar}>
          <h2>{venta ? 'Venta de mostrador' : 'Nueva cotización'}</h2>
          <label>
            Cliente
            <input
              required={!venta}
              maxLength={120}
              value={cliente}
              placeholder={venta ? 'Cliente de mostrador (opcional)' : 'Nombre del cliente'}
              onChange={(e) => setCliente(e.target.value)}
            />
          </label>
          {!lineas.length && <p className="vacio">Añade una o varias prendas desde la lista.</p>}
          {detalles.map(({ p, cantidad: n }) => (
            <div key={p.id} className="renglon">
              <Miniatura p={p} />
              <input
                type="number"
                aria-label={'Cantidad de ' + p.nombre}
                value={n || ''}
                min={1}
                max={venta ? p.stock : 1000000}
                required
                onChange={(e) => cantidad(p.id, Number(e.target.value))}
              />
              <b>{precio(p.precio * n)}</b>
              <button
                type="button"
                aria-label={'Quitar ' + p.nombre}
                onClick={() => setLineas((ls) => ls.filter((l) => l.id !== p.id))}
              >
                <Icono nombre="cerrar" />
              </button>
            </div>
          ))}
          <div className="suma">
            <span>Total · {lineas.reduce((t, l) => t + l.cantidad, 0)} uds.</span>
            <strong>{precio(total)}</strong>
          </div>
          <p>
            {venta
              ? 'Al confirmar se descontará el stock y se registrará la venta como entregada.'
              : 'Vigencia de 7 días. El inventario queda sin cambios.'}
          </p>
          {invalido && <p className="error">Revisa las cantidades y el stock disponible.</p>}
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
          <button className="pill wide" disabled={!lineas.length || invalido || ocupado}>
            {ocupado ? 'Guardando…' : venta ? 'Confirmar venta' : 'Guardar cotización'}{' '}
            <Icono nombre="flecha" />
          </button>
        </form>
      </div>
      {!venta && <HistorialCotizaciones key={version} />}
      {ultimo && <DocumentoVista id={ultimo} cotizacion={!venta} cerrar={() => mostrar(undefined)} />}
    </>
  );
}

export function Movimientos() {
  const { productos, refrescar } = useApp();
  const [id, elegir] = useState(0);
  const [tipo, cambiar] = useState('ENTRADA');
  const [n, cantidad] = useState(1);
  const [motivo, escribir] = useState('');
  const [mensaje, avisar] = useState('');
  const [ocupado, bloquear] = useState(false);
  const [version, cargar] = useState(0);
  const historial = useHistorial<Movimiento>('/productos/movimientos', version);
  const p = productos.find((p) => p.id === id);
  const saldo = (p?.stock || 0) + (tipo === 'ENTRADA' ? n : -n);
  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    if (!p || ocupado) return;
    bloquear(true);
    try {
      const r = await api<{ stock: number }>('/productos/movimientos', {
        method: 'POST',
        body: JSON.stringify({ id, tipo, cantidad: n, motivo: motivo.trim() }),
      });
      avisar(
        'Movimiento registrado. Stock de ' + p.nombre + ' después del movimiento: ' + r.stock + ' uds.',
      );
      escribir('');
      cantidad(1);
      elegir(0);
      cargar((v) => v + 1);
      await refrescar();
    } catch (e) {
      avisar((e as Error).message);
    } finally {
      bloquear(false);
    }
  }
  return (
    <>
      <section className="panel">
        <h2>Ajustar existencias</h2>
        <div className="pestanas">
          {['ENTRADA', 'SALIDA'].map((t) => (
            <button
              key={t}
              aria-pressed={tipo === t}
              onClick={() => {
                cambiar(t);
                avisar('');
              }}
            >
              {t === 'ENTRADA' ? 'Entrada de stock' : 'Salida de stock'}
            </button>
          ))}
        </div>
        <form className="campos" onSubmit={enviar}>
          <label>
            Prenda
            <select
              required
              value={id || ''}
              onChange={(e) => {
                elegir(+e.target.value);
                avisar('');
              }}
            >
              <option value="">Selecciona una prenda</option>
              {productos.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.nombre} · {a.color} / {a.talla} · {a.stock} uds.
                </option>
              ))}
            </select>
          </label>
          <label>
            Cantidad
            <input
              type="number"
              min={1}
              max={tipo === 'SALIDA' ? p?.stock : 1000000}
              required
              value={n || ''}
              onChange={(e) => {
                cantidad(+e.target.value);
                avisar('');
              }}
            />
          </label>
          <label>
            Motivo o destino
            <input
              maxLength={250}
              required
              value={motivo}
              onChange={(e) => {
                escribir(e.target.value);
                avisar('');
              }}
              placeholder={tipo === 'ENTRADA' ? 'Reposición de proveedor' : 'Traslado a otra sucursal'}
            />
          </label>
          <button
            className="pill"
            disabled={ocupado || !p || saldo < 0 || saldo > 1000000 || !motivo.trim()}
          >
            Registrar {tipo === 'ENTRADA' ? 'entrada' : 'salida'}
          </button>
        </form>
        {p && (
          <div className="proyeccion">
            <Miniatura p={p} />
            <b>
              Saldo previsto · {p.stock} uds. <Icono nombre="flecha" />{' '}
              {saldo < 0 ? 'Stock insuficiente' : saldo + ' uds.'}
            </b>
          </div>
        )}
        {mensaje && (
          <p className="admin-message" role="status">
            {mensaje}
          </p>
        )}
      </section>
      <section className="panel historial">
        <h2>Últimos movimientos</h2>
        <div className="table-scroll">
          <table className="lista-movil">
            <thead>
              <tr>
                <th>Fecha</th>
                <th>Prenda</th>
                <th>Movimiento</th>
                <th>Motivo</th>
                <th>Responsable</th>
              </tr>
            </thead>
            <tbody>
              {historial.items.map((m) => (
                <tr key={m.id}>
                  <td data-campo="Fecha">{fecha(m.creado_en)}</td>
                  <td data-campo="Prenda">
                    {m.nombre}
                    <small>
                      {m.color} · {m.talla}
                    </small>
                  </td>
                  <td data-campo="Movimiento">
                    <span className={'status ' + (m.tipo === 'ENTRADA' ? 'entregado' : 'pendiente')}>
                      {m.tipo} · {m.cantidad}
                    </span>
                  </td>
                  <td data-campo="Motivo">{m.observacion}</td>
                  <td data-campo="Responsable">{m.responsable}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {historial.error && (
            <p role="alert" className="error">
              {historial.error}
            </p>
          )}
          {historial.cargando && <p role="status">Cargando movimientos…</p>}
          {!historial.cargando && !historial.error && !historial.items.length && (
            <p className="vacio">Aún no hay movimientos.</p>
          )}
        </div>
        <Paginacion control={historial.control} nombre="movimientos" />
      </section>
    </>
  );
}
