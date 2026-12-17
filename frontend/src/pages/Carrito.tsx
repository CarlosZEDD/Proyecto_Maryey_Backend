import Icono from '../components/Icono';
import { useState } from 'react';
import { useApp } from '../context/AppContext';
import { imageUrl } from '../services/api';

export default function Carrito({ ir }: { ir: (p: string) => void }) {
  const { usuario, productos, carrito, quitarCarrito, comprar } = useApp();
  const [error, setError] = useState('');
  const [procesando, setProcesando] = useState(false);
  const counts = [...new Set(carrito)].map((id) => ({
    producto: productos.find((p) => p.id === id),
    cantidad: carrito.filter((x) => x === id).length,
  }));
  const total = counts.reduce((sum, item) => sum + (item.producto?.precio || 0) * item.cantidad, 0);

  const finalizar = async () => {
    if (!usuario) {
      ir('login');
      return;
    }
    setProcesando(true);
    setError('');
    try {
      await comprar();
      alert('¡Pedido registrado! Puedes consultar su nota de venta.');
      ir(usuario.rol === 'cliente' ? 'catalogo' : 'dashboard');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo completar el pedido');
    } finally {
      setProcesando(false);
    }
  };

  return (
    <main className="section cart-page">
      <span className="eyebrow">TU SELECCIÓN</span>
      <h1>
        Mi bolsa de compras<span className="gold">.</span>
      </h1>
      {!carrito.length ? (
        <div className="empty">
          <h2>Tu bolsa está vacía</h2>
          <button className="pill" onClick={() => ir('catalogo')}>
            Explorar colección
          </button>
        </div>
      ) : (
        <div className="cart-layout">
          <section className="panel">
            {counts.map(
              ({ producto, cantidad }) =>
                producto && (
                  <div className="cart-item" key={producto.id}>
                    <img src={imageUrl(producto.imagen)} alt={producto.nombre} />
                    <div>
                      <strong>{producto.nombre}</strong>
                      <p className="muted">
                        {producto.color} · {producto.talla}
                      </p>
                      <strong>
                        Bs {producto.precio.toFixed(2)} × {cantidad}
                      </strong>
                    </div>
                    <button className="text-link" onClick={() => quitarCarrito(producto.id)}>
                      Quitar una
                    </button>
                  </div>
                ),
            )}
          </section>
          <aside className="panel cart-summary">
            <h2>Resumen de compra</h2>
            <p>{carrito.length} artículos</p>
            <h2>Bs {total.toFixed(2)}</h2>
            {error && <p className="error">{error}</p>}
            <button className="pill wide" disabled={procesando} onClick={finalizar}>
              {procesando
                ? 'Procesando...'
                : usuario
                  ? 'Confirmar pedido'
                  : 'Iniciar sesión para comprar'}{' '}
              <Icono nombre="flecha" />
            </button>
            <p className="muted">El stock se verifica en el servidor al confirmar.</p>
          </aside>
        </div>
      )}
    </main>
  );
}
