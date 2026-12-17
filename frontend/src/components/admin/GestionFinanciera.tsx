import Paginacion, { usePagina } from '../Paginacion';
import { useEffect, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { api } from '../../services/api';
import { Ventana, precio } from '../Vista';
import Icono from '../Icono';

const opciones = [
  ['costos', 'Inventario'],
  ['pendientes', 'Ventas sin costo'],
  ['gastos', 'Gastos'],
] as const;
export type Pestaña = (typeof opciones)[number][0];
export type Costo = { id: number; costo: number | null };
type Venta = {
  id: number;
  pedido: number;
  fecha: string;
  nombre: string;
  color: string;
  talla: string;
  cantidad: number;
  precio: number;
};
type Gasto = { id: number; concepto: string; importe: number; fecha: string };
type Fila = { id: number; nombre: string; nota: string; costo: number | null };
export function GestionFinanciera({
  inicial,
  cerrar,
  alGuardar,
}: {
  inicial: Pestaña;
  cerrar: () => void;
  alGuardar: () => void;
}) {
  const [tab, elegir] = useState(inicial);
  const { productos } = useApp();
  const [costos, asignar] = useState<Costo[]>([]);
  const [ventas, mostrar] = useState<Venta[]>([]);
  const [gastos, listar] = useState<Gasto[]>([]);
  const [cargando, cargar] = useState(true);
  const [guardando, bloquear] = useState(false);
  const [error, avisar] = useState('');
  const [exito, confirmar] = useState('');
  const [filtro, buscar] = useState('');
  const [version, refrescar] = useState(0);
  const hoy = new Date().toLocaleDateString('sv-SE', { timeZone: 'America/La_Paz' });
  useEffect(() => {
    const control = new AbortController();
    avisar('');
    const options = { signal: control.signal };
    Promise.all([
      api<Costo[]>('/finanzas/costos', options),
      api<Venta[]>('/finanzas/pendientes', options),
      api<Gasto[]>('/finanzas/gastos', options),
    ])
      .then(([c, v, g]) => {
        if (!control.signal.aborted) {
          asignar(c);
          mostrar(v);
          listar(g);
        }
      })
      .catch((e) => {
        if (!control.signal.aborted) avisar(e.message);
      })
      .finally(() => {
        if (!control.signal.aborted) cargar(false);
      });
    return () => control.abort();
  }, [version]);
  async function guardar(
    ruta: string,
    metodo: string,
    datos: unknown,
    mensaje: string,
    form?: HTMLFormElement,
  ) {
    if (guardando) return;
    bloquear(true);
    avisar('');
    confirmar('');
    try {
      await api('/finanzas/' + ruta, { method: metodo, body: JSON.stringify(datos) });
      form?.reset();
      confirmar(mensaje);
      alGuardar();
      refrescar((v) => v + 1);
    } catch (e) {
      avisar((e as Error).message);
    } finally {
      bloquear(false);
    }
  }
  const mapa = new Map(costos.map((c) => [c.id, c.costo]));
  const filas: Fila[] =
    tab === 'costos'
      ? productos.map((p) => ({
          id: p.id,
          nombre: p.nombre,
          nota: p.color + ' · ' + p.talla + ' · ' + p.stock + ' uds. · Venta ' + precio(p.precio),
          costo: mapa.get(p.id) ?? null,
        }))
      : ventas.map((v) => ({
          id: v.id,
          nombre: v.nombre + ' · #' + v.pedido,
          nota:
            v.fecha + ' · ' + v.color + ' · ' + v.talla + ' · ' + v.cantidad + ' × ' + precio(v.precio),
          costo: null,
        }));
  const visibles = filas.filter((f) =>
    (f.nombre + ' ' + f.nota).toLowerCase().includes(filtro.trim().toLowerCase()),
  );
  const pagina = usePagina(visibles, tab + filtro);
  const egresos = usePagina(gastos, tab);
  return (
    <Ventana
      cerrar={() => {
        if (!guardando) cerrar();
      }}
      titulo="Costos y gastos"
    >
      <section className="gestion">
        <span className="eyebrow">Administración</span>
        <h2>Costos y gastos</h2>
        <div className="pestanas">
          {opciones.map(([k, n]) => (
            <button
              key={k}
              aria-pressed={tab === k}
              disabled={guardando}
              onClick={() => {
                elegir(k);
                buscar('');
                confirmar('');
                avisar('');
              }}
            >
              {n}
              {k === 'pendientes' && ventas.length > 0 ? ' (' + ventas.length + ')' : ''}
            </button>
          ))}
        </div>
        {error && (
          <p role="alert" className="error">
            {error}
          </p>
        )}
        {exito && (
          <p className="confirmacion" role="status">
            {exito}
          </p>
        )}
        {cargando ? (
          <p>Actualizando…</p>
        ) : tab === 'gastos' ? (
          <>
            <p>
              Registra gastos como alquiler, empaque y transporte. El costo de las prendas ya se
              descuenta en cada venta.
            </p>
            <form
              className="gasto-form"
              onSubmit={(e) => {
                e.preventDefault();
                const datos = new FormData(e.currentTarget);
                guardar(
                  'gastos',
                  'POST',
                  {
                    concepto: datos.get('concepto'),
                    importe: Number(datos.get('importe')),
                    fecha: datos.get('fecha'),
                  },
                  'Gasto registrado.',
                  e.currentTarget,
                );
              }}
            >
              <label>
                Concepto
                <input required name="concepto" maxLength={150} placeholder="Ej. Envío a domicilio" />
              </label>
              <label>
                Importe (Bs)
                <input type="number" required min="0.01" max="9999999" step="0.01" name="importe" />
              </label>
              <label>
                Fecha
                <input type="date" required max={hoy} defaultValue={hoy} name="fecha" />
              </label>
              <button className="pill" disabled={guardando}>
                <Icono nombre="mas" /> Guardar gasto
              </button>
            </form>
            <h3>Historial de gastos</h3>
            {egresos.items.map((g) => (
              <div className="fila-fin" key={g.id}>
                <div>
                  <b>{g.concepto}</b>
                  <small>{g.fecha}</small>
                </div>
                <b>{precio(g.importe)}</b>
                <button
                  className="accion peligro"
                  disabled={guardando}
                  onClick={() => {
                    if (
                      confirm('¿Anular el gasto de ' + precio(g.importe) + ' por ' + g.concepto + '?')
                    )
                      guardar('gastos/' + g.id, 'DELETE', undefined, 'Gasto anulado.');
                  }}
                >
                  Anular
                </button>
              </div>
            ))}
            <Paginacion control={egresos.control} nombre="gastos" />
            {!gastos.length && <p>No hay gastos registrados.</p>}
          </>
        ) : (
          <>
            <p>
              {tab === 'costos'
                ? 'Indica el costo de compra por unidad. Cada cambio ajusta el valor del stock actual y se aplica a ventas nuevas.'
                : 'Completa el costo unitario real de cada venta entregada. La lista incluye todas las fechas. Confirma el importe antes de guardarlo porque quedará fijo.'}
            </p>
            {!!filas.length && (
              <input
                className="wide"
                type="search"
                aria-label="Buscar costos"
                placeholder="Buscar por prenda, talla o color"
                value={filtro}
                onChange={(e) => buscar(e.target.value)}
              />
            )}
            {pagina.items.map((f) => (
              <form
                key={tab + '-' + f.id + '-' + f.costo}
                className="fila-fin"
                onSubmit={(e) => {
                  e.preventDefault();
                  const costo = Number(new FormData(e.currentTarget).get('costo'));
                  if (
                    tab === 'pendientes' &&
                    !confirm(
                      '¿Confirmar el costo de ' + precio(costo) + ' por unidad de ' + f.nombre + '?',
                    )
                  )
                    return;
                  guardar(
                    tab + '/' + f.id,
                    'PATCH',
                    { costo },
                    'Costo guardado para ' + f.nombre + '.',
                  );
                }}
              >
                <div>
                  <b>{f.nombre}</b>
                  <small>{f.nota}</small>
                </div>
                <label>
                  Bs / unidad
                  <input
                    aria-label={'Costo de ' + f.nombre}
                    name="costo"
                    type="number"
                    step="0.01"
                    min={0}
                    max={9999999}
                    required
                    defaultValue={f.costo ?? ''}
                    placeholder="Pendiente"
                  />
                </label>
                <button className="accion" disabled={guardando}>
                  Guardar
                </button>
              </form>
            ))}
            <Paginacion control={pagina.control} nombre="costos" />
            {!visibles.length && (
              <p className="vacio">
                {tab === 'pendientes' && !ventas.length
                  ? 'Todas las ventas tienen su costo registrado.'
                  : 'Sin coincidencias.'}
              </p>
            )}
          </>
        )}
      </section>
    </Ventana>
  );
}
