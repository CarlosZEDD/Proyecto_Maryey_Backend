import { useEffect, useRef, useState, type ReactNode } from 'react';
import { api, imageUrl, downloadProtected } from '../services/api';
import type { Documento, Producto } from '../types';
import Icono from './Icono';

const moneda = new Intl.NumberFormat('es-BO', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const precio = (n: number) => (n < 0 ? '−' : '') + 'Bs ' + moneda.format(Math.abs(n));
export const fecha = (s: string) =>
  new Date(s).toLocaleString('es-BO', {
    timeZone: 'America/La_Paz',
    dateStyle: 'medium',
    timeStyle: 'short',
  });
export function Ventana({
  titulo,
  cerrar,
  children,
}: {
  titulo: string;
  cerrar: () => void;
  children: ReactNode;
}) {
  const dialogo = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = dialogo.current!;
    d.showModal();
    return () => d.close();
  }, []);
  return (
    <dialog
      className="vista"
      ref={dialogo}
      aria-label={titulo}
      onCancel={cerrar}
      onClick={(e) => {
        if (e.target === dialogo.current) cerrar();
      }}
    >
      <div className="vista-cuerpo">
        <button className="cerrar-vista" type="button" aria-label="Cerrar vista" onClick={cerrar}>
          <Icono nombre="cerrar" />
        </button>
        {children}
      </div>
    </dialog>
  );
}
export function Ficha({ p, cerrar }: { p: Producto; cerrar: () => void }) {
  return (
    <Ventana titulo="Ficha de prenda" cerrar={cerrar}>
      <article className="ficha">
        <img src={imageUrl(p.imagen)} alt={p.nombre} />
        <section>
          <span className="eyebrow">MARYEY / {p.categoria}</span>
          <h2>{p.nombre}</h2>
          <strong>{precio(p.precio)}</strong>
          {p.descripcion && <p>{p.descripcion}</p>}
          <dl>
            {[
              ['Referencia', '#' + p.id],
              ['Talla', p.talla],
              ['Color', p.color],
              ['Disponibles', p.stock + ' uds.'],
            ].map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
        </section>
      </article>
    </Ventana>
  );
}
export function BotonPDF({ id }: { id: number }) {
  return (
    <button
      className="accion"
      onClick={() =>
        downloadProtected('/pedidos/' + id + '/pdf', 'nota-' + id + '.pdf').catch((e) =>
          alert(e.message),
        )
      }
    >
      <Icono nombre="descargar" size={16} /> PDF
    </button>
  );
}

export function DocumentoVista({
  id,
  cotizacion = false,
  cerrar,
}: {
  id: number;
  cotizacion?: boolean;
  cerrar: () => void;
}) {
  const [doc, setDoc] = useState<Documento>();
  const [error, setError] = useState('');
  useEffect(() => {
    const controller = new AbortController();
    api<Documento>((cotizacion ? '/cotizaciones/' : '/pedidos/') + id, { signal: controller.signal })
      .then(setDoc)
      .catch((e) => {
        if (!controller.signal.aborted) setError(e.message);
      });
    return () => controller.abort();
  }, [id, cotizacion]);
  const nombre = cotizacion ? 'Cotización' : doc?.canal === 'DIRECTA' ? 'Venta directa' : 'Pedido';
  return (
    <Ventana titulo={nombre + ' ' + id} cerrar={cerrar}>
      <article className="documento">
        {!doc ? (
          <p>{error || 'Cargando detalle…'}</p>
        ) : (
          <>
            <span className="eyebrow">MARYEY / {doc.estado}</span>
            <h2>
              {nombre} #{doc.id}
            </h2>
            <p>
              {fecha(doc.creado_en)} {doc.vence && ' · Válida hasta ' + doc.vence}
            </p>
            <div className="partes">
              <div>
                <small>Cliente</small>
                <strong>{doc.cliente}</strong>
              </div>
              {doc.vendedor && (
                <div>
                  <small>Atendió</small>
                  <strong>{doc.vendedor}</strong>
                </div>
              )}
            </div>
            {doc.items.map((it, i) => (
              <div className="linea" key={i}>
                <img src={imageUrl(it.imagen)} alt={it.nombre} />
                <div>
                  <strong>{it.nombre}</strong>
                  <small>
                    {it.color} · Talla {it.talla}
                  </small>
                  <small>
                    {it.cantidad} × {precio(it.precio)}
                  </small>
                </div>
                <b>{precio(it.subtotal)}</b>
              </div>
            ))}
            <div className="suma">
              <span>Total · {doc.items.reduce((n, it) => n + it.cantidad, 0)} uds.</span>
              <strong>{precio(doc.total)}</strong>
            </div>
            <div className="acciones">
              <button className="accion" onClick={cerrar}>
                <Icono nombre="volver" /> Volver
              </button>
              {!cotizacion && <BotonPDF id={id} />}
            </div>
          </>
        )}
      </article>
    </Ventana>
  );
}
export function VerDocumento({ id, cotizacion = false }: { id: number; cotizacion?: boolean }) {
  const [abierto, abrir] = useState(false);
  return (
    <>
      <button className="accion" onClick={() => abrir(true)}>
        <Icono nombre="ver" size={16} /> Vista previa
      </button>
      {abierto && <DocumentoVista id={id} cotizacion={cotizacion} cerrar={() => abrir(false)} />}
    </>
  );
}
