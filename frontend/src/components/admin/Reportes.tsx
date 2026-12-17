import Icono, { type NombreIcono } from '../Icono';
import { precio } from '../Vista';
import { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { calcularTotal } from '../../data/productos';
import { downloadProtected } from '../../services/api';
export default function Reportes() {
  const { pedidos, productos } = useApp();
  const valor = calcularTotal(productos);
  const unidades = productos.reduce((s, p) => s + p.stock, 0);
  const [mensaje, setMensaje] = useState('');
  const [periodo, setPeriodo] = useState('mes');
  const [fechaReporte, setFechaReporte] = useState(
    new Date().toLocaleDateString('sv-SE', { timeZone: 'America/La_Paz' }),
  );
  return (
    <section className="panel">
      {mensaje && <p role="alert">{mensaje}</p>} <h2>Resumen comercial</h2>
      <p className="muted">
        Cifras acumuladas de la tienda. El período y la fecha se aplican a las descargas.
      </p>
      <div className="stats-grid report-stats">
        <Stat
          icon="caja"
          label="Valor a precio de venta"
          value={'Bs ' + valor.toLocaleString('es-BO')}
          sub="Stock disponible"
        />
        <Stat
          icon="bolsa"
          label="Pedidos registrados"
          value={String(pedidos.filter((p) => p.canal === 'TIENDA').length)}
          sub="Pedidos de tienda"
        />
        <Stat
          icon="venta"
          label="Ventas directas"
          value={String(pedidos.filter((p) => p.canal === 'DIRECTA').length)}
          sub="Ventas de mostrador"
        />
        <Stat
          icon="informe"
          label="Ventas entregadas"
          value={precio(
            pedidos.filter((p) => p.estado === 'Entregado').reduce((s, p) => s + p.total, 0),
          )}
          sub="Tienda y mostrador"
        />
      </div>
      <div className="report-tools">
        <label>
          Período
          <select value={periodo} onChange={(e) => setPeriodo(e.target.value)}>
            <option value="dia">Día</option>
            <option value="mes">Mes</option>
            <option value="anio">Año</option>
          </select>
        </label>
        <label>
          Fecha de referencia
          <input type="date" value={fechaReporte} onChange={(e) => setFechaReporte(e.target.value)} />
        </label>
        <button
          className="pill small"
          onClick={() =>
            downloadProtected(
              `/reportes/ventas.pdf?periodo=${periodo}&fecha=${fechaReporte}`,
              `ventas-${periodo}-${fechaReporte}.pdf`,
            ).catch((e) => setMensaje(e.message))
          }
        >
          <Icono nombre="descargar" /> Descargar ventas PDF
        </button>
        <button
          className="pill small"
          onClick={() =>
            downloadProtected(
              `/reportes/ventas.csv?periodo=${periodo}&fecha=${fechaReporte}`,
              `ventas-${periodo}-${fechaReporte}.csv`,
            ).catch((e) => setMensaje(e.message))
          }
        >
          <Icono nombre="descargar" /> Descargar ventas CSV
        </button>
      </div>
      <h3>Unidades por categoría</h3>
      <p className="muted">Participación en el stock actual · {unidades} unidades</p>
      {[...new Set(productos.map((p) => p.categoria))].map((c) => {
        const n = productos.filter((p) => p.categoria === c).reduce((s, p) => s + p.stock, 0);
        return (
          <div className="bar-row" key={c}>
            <span>{c}</span>
            <div>
              <i
                style={{
                  width: `${unidades ? (n / unidades) * 100 : 0}%`,
                }}
              />
            </div>
            <strong>{n}</strong>
          </div>
        );
      })}
    </section>
  );
}
function Stat({
  icon,
  label,
  value,
  sub,
}: {
  icon: NombreIcono;
  label: string;
  value: string;
  sub: string;
}) {
  return (
    <div className="stat">
      <div className="stat-icon">
        <Icono nombre={icon} />
      </div>
      <p>{label}</p>
      <strong>{value}</strong>
      <small>{sub}</small>
    </div>
  );
}
