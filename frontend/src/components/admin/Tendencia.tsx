import { useEffect, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { api } from '../../services/api';
import { precio } from '../Vista';

type Punto = { fecha: string; tienda: number; directa: number; operaciones: number };
const periodos = [
  ['7d', '7 días'],
  ['30d', '30 días'],
  ['12m', '12 meses'],
];
const total = (d: Punto) => d.tienda + d.directa;
const etiqueta = (d: Punto, mensual: boolean, corta = false) =>
  new Intl.DateTimeFormat('es-BO', {
    timeZone: 'UTC',
    month: 'short',
    day: mensual ? undefined : 'numeric',
    year: mensual && !corta ? 'numeric' : undefined,
  })
    .format(new Date(d.fecha + 'T12:00:00Z'))
    .replace('.', '');
const escala = new Intl.NumberFormat('es-BO', { notation: 'compact', maximumFractionDigits: 2 });

export default function Tendencia() {
  const { pedidos } = useApp();
  const [periodo, elegir] = useState('7d');
  const [serie, cargar] = useState<Punto[]>([]);
  const [activo, marcar] = useState<number>();
  const [error, avisar] = useState('');
  const [intento, repetir] = useState(0);
  useEffect(() => {
    const c = new AbortController();
    avisar('');
    cargar([]);
    marcar(undefined);
    api<Punto[]>('/reportes/tendencia?periodo=' + periodo, { signal: c.signal })
      .then((datos) => {
        if (!c.signal.aborted) cargar(datos);
      })
      .catch((e) => {
        if (!c.signal.aborted) avisar(e.message);
      });
    return () => c.abort();
  }, [pedidos, periodo, intento]);
  const mensual = periodo === '12m';
  const suma = serie.reduce((s, d) => s + Math.round(total(d) * 100), 0) / 100;
  const operaciones = serie.reduce((s, d) => s + d.operaciones, 0);
  const maximo = Math.max(0, ...serie.map(total));
  const unidad = 10 ** Math.max(-2, Math.floor(Math.log10(maximo || 1)) - 1);
  const alto = Math.max(0.02, Math.ceil(maximo / (2 * unidad)) * 2 * unidad);
  const indice = activo ?? serie.findIndex((d) => total(d) === maximo);
  const punto = serie[indice];
  return (
    <section className="panel tendencia" aria-label="Estadísticas de ventas">
      <div className="panel-head">
        <div>
          <h2>Ventas por canal</h2>
          <p>Operaciones entregadas por fecha de registro · Hora de Bolivia</p>
        </div>
        <div className="periodos">
          {periodos.map(([id, t]) => (
            <button key={id} aria-pressed={periodo === id} onClick={() => elegir(id)}>
              {t}
            </button>
          ))}
        </div>
      </div>
      {error ? (
        <p role="alert">
          {error}{' '}
          <button className="accion" onClick={() => repetir((n) => n + 1)}>
            Reintentar
          </button>
        </p>
      ) : !serie.length ? (
        <p role="status">Consultando ventas…</p>
      ) : (
        <>
          <div className="serie-cifras">
            <div>
              <small>Ventas del período</small>
              <strong>{precio(suma)}</strong>
            </div>
            <div>
              <small>Ventas realizadas</small>
              <strong>{operaciones}</strong>
            </div>
            <div>
              <small>Promedio por venta</small>
              <strong>{operaciones ? precio(suma / operaciones) : '—'}</strong>
            </div>
          </div>
          {operaciones > 0 ? (
            <div className="grafico-ventas">
              <div className="eje-bs" aria-hidden="true">
                <span>{escala.format(alto)}</span>
                <span>{escala.format(alto / 2)}</span>
                <span>0</span>
              </div>
              <div
                className="barras-ventas"
                role="group"
                aria-label="Importe en bolivianos. Selecciona una barra para consultar el detalle."
              >
                {serie.map((d, i) => {
                  const texto =
                    etiqueta(d, mensual) +
                    ', tienda ' +
                    precio(d.tienda) +
                    ', mostrador ' +
                    precio(d.directa);
                  return (
                    <button
                      key={d.fecha}
                      aria-pressed={i === indice}
                      aria-label={texto}
                      title={texto}
                      onFocus={() => marcar(i)}
                      onClick={() => marcar(i)}
                      onMouseEnter={() => marcar(i)}
                    >
                      <span
                        className="tramo mostrador"
                        style={{ height: (100 * d.directa) / alto + '%' }}
                      />
                      <span
                        className={d.directa ? 'tramo tienda-web' : 'tramo tienda-web extremo'}
                        style={{ height: (100 * d.tienda) / alto + '%' }}
                      />
                      <span className={'rotulo ' + (i % 2 ? 'impar' : '')}>
                        {periodo === '30d'
                          ? i % 5 === 0 || i === 29
                            ? etiqueta(d, false, true)
                            : ''
                          : etiqueta(d, mensual, true)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            <p className="vacio">
              Aún no hay ventas entregadas en este período. Prueba con un intervalo más amplio.
            </p>
          )}
          {punto && operaciones > 0 && (
            <div className="leyenda-ventas" aria-live="polite">
              <strong>
                {activo === undefined ? (mensual ? 'Mejor mes · ' : 'Mejor día · ') : ''}
                {etiqueta(punto, mensual)}
              </strong>
              <span>
                <i className="tienda-web" />
                Tienda {precio(punto.tienda)}
              </span>
              <span>
                <i className="mostrador" />
                Mostrador {precio(punto.directa)}
              </span>
              <strong>Total {precio(total(punto))}</strong>
            </div>
          )}
        </>
      )}
    </section>
  );
}
