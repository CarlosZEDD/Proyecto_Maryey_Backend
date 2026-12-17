import Paginacion, { usePagina } from '../Paginacion';
import { useState, useEffect } from 'react';
import type { Costo } from './GestionFinanciera';
import { useApp } from '../../context/AppContext';
import type { Producto } from '../../types';
import { api, downloadProtected, imageUrl } from '../../services/api';
import Icono from '../Icono';
import { Ficha, Ventana, precio } from '../Vista';
import { Miniatura } from './Operaciones';

export function Productos({ inventario, mover }: { inventario: boolean; mover: () => void }) {
  const { usuario, productos, eliminarProducto } = useApp();
  const admin = usuario?.rol === 'administrador';
  const [costos, asignar] = useState<Map<number, number | null>>(new Map());
  const [categoria, filtrar] = useState('');
  const [buscar, setBuscar] = useState('');
  const [vista, ver] = useState<Producto>();
  const [editando, editar] = useState<Producto>();
  const [mensaje, avisar] = useState('');
  useEffect(() => {
    if (!admin || !inventario) return;
    const control = new AbortController();
    api<Costo[]>('/finanzas/costos', { signal: control.signal })
      .then((rows) => asignar(new Map(rows.map((row) => [row.id, row.costo]))))
      .catch((e) => {
        if (!control.signal.aborted) avisar(e.message);
      });
    return () => control.abort();
  }, [admin, inventario, productos]);
  const lista = productos.filter(
    (p) =>
      (!categoria || p.categoria === categoria) &&
      (p.nombre + ' ' + p.categoria + ' ' + p.talla + ' ' + p.color)
        .toLowerCase()
        .includes(buscar.toLowerCase().trim()),
  );
  const pagina = usePagina(lista, JSON.stringify([categoria, buscar]));
  const categorias = [...new Set(productos.map((p) => p.categoria))].sort();
  async function eliminar(p: Producto) {
    if (!confirm('¿Retirar ' + p.nombre + ' del catálogo? Se conservarán las ventas anteriores.'))
      return;
    try {
      await eliminarProducto(p.id);
      avisar('Prenda retirada del catálogo');
      filtrar('');
    } catch (e) {
      avisar((e as Error).message);
    }
  }
  return (
    <section className="panel">
      <div className="panel-head">
        <div>
          <h2>{inventario ? 'Existencias' : 'Catálogo de prendas'}</h2>
          <p>
            {lista.length} referencias · {lista.reduce((s, p) => s + p.stock, 0)} unidades
          </p>
        </div>
        <div className="acciones">
          {inventario && (
            <button className="accion" onClick={mover}>
              <Icono nombre="movimiento" /> Mover stock
            </button>
          )}
          <button className="pill small" onClick={() => editar({ ...vacio })}>
            <Icono nombre="mas" /> Nuevo producto
          </button>
        </div>
      </div>
      <div className="filtros">
        <input
          type="search"
          placeholder="Buscar prenda, talla o color"
          value={buscar}
          onChange={(e) => setBuscar(e.target.value)}
        />
        <select aria-label="Tipo de prenda" value={categoria} onChange={(e) => filtrar(e.target.value)}>
          <option value="">Todas las categorías</option>
          {categorias.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
        <button
          className="accion"
          onClick={() =>
            downloadProtected(
              '/reportes/prendas.pdf?categoria=' + encodeURIComponent(categoria),
              'prendas-' + (categoria || 'todas') + '.pdf',
            ).catch((e) => avisar(e.message))
          }
        >
          <Icono nombre="descargar" /> {categoria ? 'PDF de ' + categoria : 'PDF de todas las prendas'}
        </button>
      </div>
      {mensaje && (
        <p role="status" className="admin-message" onClick={() => avisar('')}>
          {mensaje}
        </p>
      )}
      <div className="table-scroll">
        <table className="lista-movil">
          <thead>
            <tr>
              <th>Prenda</th>
              <th>Categoría</th>
              <th>Precio</th>
              {admin && inventario && <th>Costo unitario</th>}
              <th>Stock</th>
              <th>{inventario ? 'Acciones' : 'Ficha'}</th>
            </tr>
          </thead>
          <tbody>
            {pagina.items.map((p) => (
              <tr key={p.id}>
                <td>
                  <Miniatura p={p} />
                </td>
                <td data-campo="Categoría">{p.categoria}</td>
                <td data-campo="Precio">{precio(p.precio)}</td>
                {admin && inventario && (
                  <td data-campo="Costo">
                    {costos.get(p.id) != null ? precio(costos.get(p.id)!) : 'Pendiente'}
                  </td>
                )}
                <td data-campo="Stock">
                  <span className={'status ' + (p.stock < 10 ? 'pendiente' : 'entregado')}>
                    {p.stock} uds.
                  </span>
                </td>
                <td>
                  <div className="acciones">
                    <button className="accion" onClick={() => ver(p)}>
                      <Icono nombre="ver" /> Ver
                    </button>
                    {inventario && (
                      <>
                        <button
                          className="accion"
                          onClick={() => editar({ ...p, costo: costos.get(p.id) ?? undefined })}
                        >
                          Editar
                        </button>
                        {usuario?.rol === 'administrador' && (
                          <button className="accion peligro" onClick={() => eliminar(p)}>
                            Eliminar
                          </button>
                        )}
                      </>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!lista.length && <p className="vacio">No se encontraron prendas.</p>}
      </div>
      <Paginacion control={pagina.control} nombre={inventario ? 'inventario' : 'productos'} />
      {vista && <Ficha p={vista} cerrar={() => ver(undefined)} />}
      {editando && (
        <Editor
          inicial={editando}
          cerrar={(ok) => {
            editar(undefined);
            if (ok) {
              avisar('Prenda guardada');
              setBuscar('');
              filtrar('');
            }
          }}
        />
      )}
    </section>
  );
}
const vacio: Producto = {
  id: 0,
  nombre: '',
  categoria: 'Camisas',
  precio: 0,
  stock: 0,
  talla: 'M',
  color: '',
  imagen: '',
  descripcion: '',
};

function Editor({ inicial, cerrar }: { inicial: Producto; cerrar: (ok?: boolean) => void }) {
  const { guardarProducto, usuario } = useApp();
  const [editando, setEditando] = useState(inicial);
  const [subiendo, setSubiendo] = useState(false);
  const [guardando, bloquear] = useState(false);
  const [mensaje, setMensaje] = useState('');
  const subirImagen = async (archivo?: File) => {
    if (!archivo || !editando) return;
    setSubiendo(true);
    try {
      const data = new FormData();
      data.append('imagen', archivo);
      const result = await api<{ url: string }>('/productos/imagen', { method: 'POST', body: data });
      setEditando((prev) => ({ ...prev, imagen: result.url }));
    } catch (error) {
      setMensaje(error instanceof Error ? error.message : 'Error al subir imagen');
    } finally {
      setSubiendo(false);
    }
  };

  const guardar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editando) return;
    if (!editando.nombre.trim() || editando.precio < 0 || editando.stock < 0) return;

    if (guardando) return;
    bloquear(true);
    try {
      await guardarProducto({
        ...editando,

        imagen:
          editando.imagen ||
          'https://images.unsplash.com/photo-1483985988355-763728e1935b?w=600&auto=format&fit=crop',
      });
      cerrar(true);
      setMensaje('Producto guardado correctamente');
    } catch (error) {
      setMensaje(error instanceof Error ? error.message : 'Error al guardar');
    } finally {
      bloquear(false);
    }
  };

  return (
    <Ventana titulo="Producto" cerrar={() => cerrar()}>
      <div className="editor">
        <div className="panel-head">
          <h2>{editando.id ? 'Editar producto' : 'Nuevo producto'}</h2>
        </div>
        {mensaje && <p role="status">{mensaje}</p>}
        <form onSubmit={guardar} className="product-form">
          {(
            [
              ['nombre', 'Nombre de la prenda'],
              ['categoria', 'Categoría'],
              ['precio', 'Precio (Bs)'],
              ['stock', 'Cantidad en stock'],
              ['talla', 'Talla'],
              ['color', 'Color'],
              ['descripcion', 'Descripción'],
            ] as const
          ).map(([campo, label]) => (
            <label key={campo}>
              {campo === 'stock' && editando.id ? 'Stock (usa Movimientos para ajustar)' : label}
              <input
                readOnly={campo === 'stock' && !!editando.id}
                required={campo !== 'descripcion'}
                type={campo === 'precio' || campo === 'stock' ? 'number' : 'text'}
                min={campo === 'precio' ? 0.01 : campo === 'stock' ? 0 : undefined}
                step={campo === 'precio' ? '0.01' : undefined}
                value={editando[campo]}
                onChange={(e) =>
                  setEditando({
                    ...editando,
                    [campo]:
                      campo === 'precio' || campo === 'stock' ? Number(e.target.value) : e.target.value,
                  })
                }
              />
            </label>
          ))}
          {usuario?.rol === 'administrador' && (
            <label>
              Costo unitario (Bs)
              <input
                type="number"
                min="0"
                step="0.01"
                max="9999999"
                placeholder="Pendiente"
                required={inicial.costo !== undefined}
                value={editando.costo ?? ''}
                onChange={(e) =>
                  setEditando({
                    ...editando,
                    costo: e.target.value === '' ? undefined : Number(e.target.value),
                  })
                }
              />
            </label>
          )}
          <label className="image-upload">
            Fotografía de la prenda (JPG, PNG o WebP, máximo 3 MB)
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={(e) => subirImagen(e.target.files?.[0])}
            />
            {subiendo && <small>Subiendo imagen...</small>}
            {editando.imagen && <img src={imageUrl(editando.imagen)} alt="Vista previa" />}
          </label>
          <div className="modal-actions">
            <button type="button" className="outline" onClick={() => cerrar()}>
              Cancelar
            </button>
            <button className="pill" type="submit" disabled={subiendo || guardando}>
              Guardar producto
            </button>
          </div>
        </form>
      </div>
    </Ventana>
  );
}
