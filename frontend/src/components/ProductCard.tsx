import { useApp } from '../context/AppContext';
import { imageUrl } from '../services/api';
import type { Producto } from '../types';

export default function ProductCard({
  producto,
  agregar,
}: {
  producto: Producto;
  agregar: (id: number) => void;
}) {
  const { carrito } = useApp();
  const lleno = carrito.filter((id) => id === producto.id).length >= producto.stock;
  return (
    <article className="product-card">
      <div className="product-photo">
        <img src={imageUrl(producto.imagen)} alt={producto.nombre} />
        <span className="tag">{producto.categoria}</span>
      </div>
      <div className="product-info">
        <div>
          <h3>{producto.nombre}</h3>
          <p>
            {producto.color} · Talla {producto.talla}
          </p>
        </div>
        <strong>Bs {producto.precio.toFixed(2)}</strong>
      </div>
      <button className="outline wide" disabled={lleno} onClick={() => agregar(producto.id)}>
        {producto.stock === 0 ? 'Agotado' : lleno ? 'Todo el stock en bolsa' : '＋ Agregar a la bolsa'}
      </button>
    </article>
  );
}
