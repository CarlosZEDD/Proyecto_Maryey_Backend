import Icono from '../components/Icono';
import { useApp } from '../context/AppContext';
import { imageUrl } from '../services/api';

export default function CartDrawer({ ir }: { ir: (pagina: string) => void }) {
  const {
    carritoAbierto,
    setCarritoAbierto,
    carrito,
    productos,
    agregarCarrito,
    eliminarLinea,
    quitarCarrito,
  } = useApp();
  const counts = [...new Set(carrito)].map((id) => ({
    producto: productos.find((p) => p.id === id),
    cantidad: carrito.filter((x) => x === id).length,
  }));
  const total = counts.reduce((sum, item) => sum + (item.producto?.precio || 0) * item.cantidad, 0);

  if (!carritoAbierto) return null;
  return (
    <aside className="cart-drawer open" aria-label="Bolsa de compras">
      <header className="drawer-head">
        <div>
          <small>MARYEY / TU SELECCIÓN</small>
          <h2>Mi carrito ({carrito.length})</h2>
        </div>
        <button onClick={() => setCarritoAbierto(false)} aria-label="Cerrar">
          ✕
        </button>
      </header>
      <div className="drawer-items">
        {!counts.length && (
          <p className="muted">Tu carrito está vacío. ¡Encuentra tu próxima prenda favorita!</p>
        )}
        {counts.map(
          ({ producto, cantidad }) =>
            producto && (
              <article className="drawer-product" key={producto.id}>
                <img src={imageUrl(producto.imagen)} alt={producto.nombre} />
                <div>
                  <strong>{producto.nombre}</strong>
                  <small>
                    {producto.talla} · {producto.color}
                  </small>
                  <p>
                    Bs {producto.precio.toFixed(2)} × {cantidad}
                  </p>
                  <section className="cantidades">
                    <button aria-label="Restar" onClick={() => quitarCarrito(producto.id)}>
                      −
                    </button>
                    <b>{cantidad}</b>
                    <button
                      aria-label="Sumar"
                      disabled={cantidad >= producto.stock}
                      onClick={() => agregarCarrito(producto.id)}
                    >
                      +
                    </button>
                    <button onClick={() => eliminarLinea(producto.id)}>Quitar</button>
                  </section>
                </div>
              </article>
            ),
        )}
      </div>
      <footer className="drawer-footer">
        <div aria-live="polite">
          <span>Subtotal</span>
          <strong>Bs {total.toFixed(2)}</strong>
        </div>
        <p>El stock se confirmará al finalizar la compra.</p>
        <button
          className="pill wide"
          disabled={!carrito.length}
          onClick={() => {
            setCarritoAbierto(false);
            ir('carrito');
          }}
        >
          Continuar compra <Icono nombre="flecha" />
        </button>
        {!!carrito.length && (
          <button className="text-link wide" onClick={() => eliminarLinea()}>
            Vaciar bolsa
          </button>
        )}
      </footer>
    </aside>
  );
}
