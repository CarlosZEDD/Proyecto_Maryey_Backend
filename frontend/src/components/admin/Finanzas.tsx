import { useEffect, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { api } from '../../services/api';
import Icono, { type NombreIcono } from '../Icono';
import { Ventana, precio } from '../Vista';
import { calcularTotal } from '../../data/productos';
import { GestionFinanciera, type Pestaña } from './GestionFinanciera';
import '../../styles/finanzas.css';

type ResumenFinanciero = {
  ventas: number;
  operaciones: number;
  unidades: number;
  costo: number | null;
  utilidad: number | null;
  margen: number | null;
  gastos: number;
  ganancia: number | null;
  pendientes: number;
  inventario: number | null;
  faltantes: number;
  valor: number;
};
const periodos = [
  ['hoy', 'Hoy'],
  ['mes', 'Este mes'],
  ['total', 'Histórico'],
] as const;
type Periodo = (typeof periodos)[number][0];

const numero = new Intl.NumberFormat('es-BO', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const bs = (n: number | null | undefined) =>
  n === undefined ? '…' : n === null ? 'Pendiente' : precio(n);
const plural = (n: number, singular: string, plural: string) => n + ' ' + (n === 1 ? singular : plural);

function Tarjeta({
  nombre,
  icono,
  valor,
  detalle,
  accion,
  estilo = '',
}: {
  nombre: string;
  icono: NombreIcono;
  valor: string | number;
  detalle: string;
  accion: () => void;
  estilo?: string;
}) {
  return (
    <button className={'kpi ' + estilo} onClick={accion}>
      <div>
        <Icono nombre={icono} />
        {nombre}
      </div>
      <strong>{valor}</strong>
      <small>{detalle}</small>
    </button>
  );
}

export default function Indicadores({
  abrir,
  version,
}: {
  abrir: (p: string) => void;
  version: number;
}) {
  const { usuario, pedidos, productos } = useApp();
  const admin = usuario?.rol === 'administrador';
  const [periodo, elegir] = useState<Periodo>('total');
  const [resumen, mostrar] = useState<ResumenFinanciero>();
  const [error, avisar] = useState('');
  const [panel, ver] = useState<Pestaña | 'resultado'>();
  const [cambio, actualizar] = useState(0);

  useEffect(() => {
    if (!admin) return;
    const controller = new AbortController();
    avisar('');
    mostrar(undefined);
    api<ResumenFinanciero>('/finanzas?periodo=' + periodo, { signal: controller.signal })
      .then((r) => {
        if (!controller.signal.aborted) mostrar(r);
      })
      .catch((e) => {
        if (!controller.signal.aborted) avisar(e.message);
      });
    return () => controller.abort();
  }, [admin, periodo, version, cambio]);
  const directas = pedidos.filter((p) => p.canal === 'DIRECTA');
  const tienda = pedidos.filter((p) => p.canal === 'TIENDA');
  const abiertas = tienda.filter((p) => p.estado === 'Pendiente' || p.estado === 'Preparando');
  const entrega = pedidos.filter((p) => p.estado === 'Entregado');
  const valor = calcularTotal(productos);
  const r = resumen;
  const margen =
    r?.margen == null ? 'Sin ventas en el período' : numero.format(r.margen) + ' % de margen bruto';
  const pendiente = r?.pendientes ? plural(r.pendientes, 'línea sin costo', 'líneas sin costo') : '';
  const resultado = () => ver(pendiente ? 'pendientes' : 'resultado');
  return (
    <>
      {admin && (
        <section className="bloque-financiero" aria-label="Resultados financieros">
          <div className="titulo-fin">
            <h2>Resultados</h2>
            <div className="periodos">
              {periodos.map(([id, etiqueta]) => (
                <button key={id} aria-pressed={periodo === id} onClick={() => elegir(id)}>
                  {etiqueta}
                </button>
              ))}
            </div>
            <button className="accion gestionar" onClick={() => ver('costos')}>
              <Icono nombre="ajustes" /> Costos y gastos
            </button>
          </div>
          {error ? (
            <p className="error" role="alert">
              {error}{' '}
              <button className="accion" onClick={() => actualizar((v) => v + 1)}>
                Reintentar
              </button>
            </p>
          ) : (
            <div className="indicadores resultados" aria-live="polite" aria-busy={!r}>
              <Tarjeta
                nombre="Total de ventas"
                icono="venta"
                valor={bs(r?.ventas)}
                detalle={
                  r
                    ? plural(r.operaciones, 'venta', 'ventas') +
                      ' · ' +
                      plural(r.unidades, 'ud.', 'uds.')
                    : 'Cargando ventas'
                }
                accion={() => ver('resultado')}
                estilo="principal"
              />
              <Tarjeta
                nombre="Costo de ventas"
                icono="etiqueta"
                valor={bs(r?.costo)}
                detalle={pendiente || 'Prendas vendidas'}
                accion={resultado}
              />
              <Tarjeta
                nombre="Utilidad bruta"
                icono="tendencia"
                valor={bs(r?.utilidad)}
                detalle={pendiente ? 'Completar costos' : r ? margen : 'Calculando margen'}
                accion={resultado}
                estilo={r?.utilidad != null && r.utilidad < 0 ? 'negativo' : ''}
              />
              <Tarjeta
                nombre={r?.ganancia != null && r.ganancia < 0 ? 'Pérdida estimada' : 'Ganancia estimada'}
                icono="cartera"
                valor={bs(r?.ganancia)}
                detalle={r ? 'Gastos de ' + bs(r.gastos) : 'Calculando gastos'}
                accion={resultado}
                estilo={r?.ganancia == null ? '' : r.ganancia < 0 ? 'negativo' : 'positivo'}
              />
            </div>
          )}
          {r && r.pendientes > 0 && (
            <div className="aviso-fin">
              Faltan costos de venta para calcular la utilidad del período.
              <button className="accion" onClick={() => ver('pendientes')}>
                Completar costos <Icono nombre="flecha" size={15} />
              </button>
            </div>
          )}
          <div className="titulo-fin operativo">
            <h2>Operaciones e inventario</h2>
            <small>Historial completo · Stock actual</small>
          </div>
        </section>
      )}
      {!admin && (
        <p className="total-equipo">
          Total de ventas entregadas <strong>{bs(entrega.reduce((s, p) => s + p.total, 0))}</strong>
        </p>
      )}
      <div className="indicadores operacion">
        <Tarjeta
          nombre="Pedidos realizados"
          icono="bolsa"
          valor={tienda.length}
          detalle={abiertas.length + ' por entregar'}
          accion={() => abrir('pedidos')}
        />
        <Tarjeta
          nombre="Ventas directas"
          icono="venta"
          valor={directas.length}
          detalle={bs(directas.reduce((s, p) => s + p.total, 0)) + ' en mostrador'}
          accion={() => abrir('pedidos')}
        />
        <Tarjeta
          nombre="Prendas en stock"
          icono="prenda"
          valor={productos.reduce((s, p) => s + p.stock, 0)}
          detalle={plural(productos.length, 'referencia activa', 'referencias activas')}
          accion={() => abrir('inventario')}
        />
        {admin ? (
          <Tarjeta
            nombre="Costo de inventario"
            icono="caja"
            valor={error ? 'Sin datos' : bs(r?.inventario)}
            detalle={
              r?.faltantes
                ? plural(r.faltantes, 'referencia sin costo', 'referencias sin costo')
                : bs(r?.valor ?? valor) + ' a precio de venta'
            }
            accion={() => ver('costos')}
          />
        ) : (
          <Tarjeta
            nombre="Valor a precio de venta"
            icono="caja"
            valor={bs(valor)}
            detalle="Existencias actuales"
            accion={() => abrir('inventario')}
          />
        )}
      </div>
      {admin && panel === 'resultado' && (
        <Ventana titulo="Detalle del resultado" cerrar={() => ver(undefined)}>
          <section className="gestion">
            <span className="eyebrow">Resultados / {periodos.find(([id]) => id === periodo)?.[1]}</span>
            <h2>De la venta a la ganancia</h2>
            <p>
              Se suman las ventas directas y los pedidos entregados según su fecha de registro en La Paz.
            </p>
            {r && (
              <>
                <dl className="desglose">
                  <div>
                    <dt>Total de ventas</dt>
                    <dd>{bs(r.ventas)}</dd>
                  </div>
                  <div>
                    <dt>Menos costo de ventas</dt>
                    <dd>{bs(r.costo)}</dd>
                  </div>
                  <div>
                    <dt>Utilidad bruta</dt>
                    <dd>{bs(r.utilidad)}</dd>
                  </div>
                  <div>
                    <dt>Menos gastos registrados</dt>
                    <dd>{bs(r.gastos)}</dd>
                  </div>
                  <div>
                    <dt>
                      {r.ganancia != null && r.ganancia < 0 ? 'Pérdida estimada' : 'Ganancia estimada'}
                    </dt>
                    <dd>{bs(r.ganancia)}</dd>
                  </div>
                </dl>
                <p>
                  {pendiente
                    ? 'Completa los costos históricos para conocer la utilidad.'
                    : 'La estimación solo descuenta los gastos registrados en MARYEY.'}
                </p>
                <div className="acciones">
                  {pendiente && (
                    <button className="accion" onClick={() => ver('pendientes')}>
                      Completar costos
                    </button>
                  )}
                  <button className="pill" onClick={() => ver('gastos')}>
                    <Icono nombre="mas" /> Registrar gasto
                  </button>
                </div>
              </>
            )}
          </section>
        </Ventana>
      )}
      {admin && panel && panel !== 'resultado' && (
        <GestionFinanciera
          inicial={panel}
          cerrar={() => ver(undefined)}
          alGuardar={() => actualizar((v) => v + 1)}
        />
      )}
    </>
  );
}
