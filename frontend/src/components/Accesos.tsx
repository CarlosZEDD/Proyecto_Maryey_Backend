import { useState } from 'react';
import Paginacion, { useHistorial } from './Paginacion';

type Evento = {
  id: number;
  nombre: string;
  email: string;
  evento: string;
  ip: string;
  browser: string;
  fecha_hora: string;
};

export default function Accesos({ usuarios }: { usuarios: { id: number; email: string }[] }) {
  const [consulta, filtrar] = useState('');
  const [version, cargar] = useState(0);
  const historial = useHistorial<Evento>('/log-acceso?' + consulta, version);
  const { items: filas, error } = historial;
  return (
    <section>
      <h2>Registro de accesos</h2>
      <p className="muted">Hora de Bolivia</p>
      <form
        className="simple-form"
        onSubmit={(e) => {
          e.preventDefault();
          const params = new URLSearchParams();
          new FormData(e.currentTarget).forEach((v, k) => {
            if (v) params.set(k, String(v));
          });
          filtrar(params.toString());
          cargar((v) => v + 1);
        }}
      >
        <label>
          Usuario
          <select name="idUsuario">
            <option value="">Todos</option>
            {usuarios.map((u) => (
              <option key={u.id} value={u.id}>
                {u.email}
              </option>
            ))}
          </select>
        </label>
        <label>
          Evento
          <select name="evento">
            <option value="">Ambos</option>
            <option>INGRESO</option>
            <option>SALIDA</option>
          </select>
        </label>
        <label>
          Desde
          <input type="date" name="desde" />
        </label>
        <label>
          Hasta
          <input type="date" name="hasta" />
        </label>
        <button className="pill small">Consultar</button>
      </form>
      {error && <p role="alert">{error}</p>}
      <div className="table-scroll">
        <table>
          <thead>
            <tr>
              <th>Usuario</th>
              <th>Evento</th>
              <th>IP</th>
              <th>Navegador</th>
              <th>Fecha y hora</th>
            </tr>
          </thead>
          <tbody>
            {filas.map((f) => (
              <tr key={f.id}>
                <td>
                  {f.nombre}
                  <br />
                  {f.email}
                </td>
                <td>{f.evento}</td>
                <td>{f.ip}</td>
                <td>{f.browser}</td>
                <td>
                  {new Date(f.fecha_hora).toLocaleString('es-BO', { timeZone: 'America/La_Paz' })}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Paginacion control={historial.control} nombre="accesos" />
      {historial.cargando && <p role="status">Cargando accesos…</p>}
      {!historial.cargando && !filas.length && !error && <p>Sin eventos para estos filtros.</p>}
    </section>
  );
}
