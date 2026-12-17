import { useState } from 'react';
import type { Cotizacion } from '../../types';
import Paginacion, { useHistorial } from '../Paginacion';
import { VerDocumento, precio } from '../Vista';

const vacio = { fecha: '', cliente: '', responsable: '' };
export default function HistorialCotizaciones() {
  const [filtros, cambiar] = useState(vacio);
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries(filtros)) if (v.trim()) params.set(k, v.trim());
  const lista = useHistorial<Cotizacion>('/cotizaciones?' + params);
  return (
    <section className="panel historial cotizaciones">
      <div className="panel-head">
        <h2>Cotizaciones registradas</h2>
        <button type="button" className="accion" disabled={!params.size} onClick={() => cambiar(vacio)}>
          Limpiar filtros
        </button>
      </div>
      <div className="filtros-cotizacion">
        <label>
          Fecha de registro
          <input
            type="date"
            value={filtros.fecha}
            onChange={(e) => cambiar({ ...filtros, fecha: e.target.value })}
          />
        </label>
        <label>
          Cliente
          <input
            type="search"
            placeholder="Nombre del cliente"
            maxLength={120}
            value={filtros.cliente}
            onChange={(e) => cambiar({ ...filtros, cliente: e.target.value })}
          />
        </label>
        <label>
          Atendió
          <input
            type="search"
            placeholder="Empleado o administrador"
            maxLength={120}
            value={filtros.responsable}
            onChange={(e) => cambiar({ ...filtros, responsable: e.target.value })}
          />
        </label>
      </div>
      <p className="muted" role="status">
        {lista.cargando
          ? 'Buscando…'
          : lista.error
            ? ''
            : lista.control.total === 1
              ? '1 cotización'
              : lista.control.total + ' cotizaciones'}
      </p>
      {lista.error && (
        <p role="alert" className="error">
          {lista.error}
        </p>
      )}
      <div className="table-scroll">
        <table className="lista-movil">
          <thead>
            <tr>
              <th>Número</th>
              <th>Cliente</th>
              <th>Fecha</th>
              <th>Atendió</th>
              <th>Total</th>
              <th>Detalle</th>
            </tr>
          </thead>
          <tbody>
            {lista.items.map((c) => (
              <tr key={c.id}>
                <td data-campo="Cotización">#{c.id}</td>
                <td data-campo="Cliente">{c.cliente_nombre}</td>
                <td data-campo="Fecha">{c.fecha}</td>
                <td data-campo="Atendió">{c.responsable}</td>
                <td data-campo="Total">{precio(c.total)}</td>
                <td>
                  <VerDocumento id={c.id} cotizacion />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!lista.cargando && !lista.error && !lista.items.length && (
          <p className="vacio">
            {params.size ? 'No hay cotizaciones con esos filtros.' : 'Todavía no hay cotizaciones.'}
          </p>
        )}
      </div>
      <Paginacion control={lista.control} nombre="cotizaciones" />
    </section>
  );
}
