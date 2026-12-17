import Paginacion, { usePagina } from '../components/Paginacion';
import { useApp } from '../context/AppContext';
import { BotonPDF, VerDocumento } from '../components/Vista';

export default function MisPedidos() {
  const { usuario, pedidos: todos } = useApp();
  const pedidos = todos.filter((p) => p.canal === 'TIENDA');
  const pagina = usePagina(pedidos);
  if (!usuario)
    return (
      <main className="section compras">
        <h1>Inicia sesión para ver tus compras</h1>
      </main>
    );

  return (
    <main className="section compras">
      <span className="eyebrow">MI CUENTA / MARYEY</span>
      <h1>
        Mis pedidos<span className="gold">.</span>
      </h1>
      <p className="muted">Revisa tus compras y descarga tu nota de venta.</p>
      <div className="panel table-scroll">
        <table className="lista-movil">
          <thead>
            <tr>
              <th>Número</th>
              <th>Fecha</th>
              <th>Total</th>
              <th>Estado</th>
              <th>Nota de venta</th>
            </tr>
          </thead>
          <tbody>
            {pagina.items.map((p) => (
              <tr key={p.id}>
                <td data-campo="Pedido">#{p.id}</td>
                <td data-campo="Fecha">{p.fecha}</td>
                <td data-campo="Total">Bs {p.total.toFixed(2)}</td>
                <td data-campo="Estado">{p.estado}</td>
                <td>
                  <div className="acciones">
                    <VerDocumento id={p.id} />
                    <BotonPDF id={p.id} />
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!pedidos.length && <p className="muted">Todavía no tienes pedidos.</p>}
      </div>
      <Paginacion control={pagina.control} nombre="mis pedidos" />
    </main>
  );
}
