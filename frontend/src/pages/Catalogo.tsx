import Paginacion, { usePagina } from '../components/Paginacion';
import { useState } from 'react';
import { useApp } from '../context/AppContext';
import { filtrarPorCategoria } from '../data/productos';
import ProductCard from '../components/ProductCard';

export default function Catalogo() {
  const { productos, agregarCarrito } = useApp();

  const [categoria, setCategoria] = useState('Todas');
  const [buscar, setBuscar] = useState('');

  const categorias = ['Todas', ...new Set(productos.map((p) => p.categoria))];

  const visibles = filtrarPorCategoria(productos, categoria).filter((p) =>
    p.nombre.toLowerCase().includes(buscar.toLowerCase()),
  );

  const pagina = usePagina(visibles, JSON.stringify([categoria, buscar]));
  return (
    <main className="section catalog">
      <span className="eyebrow">MARYEY · CATÁLOGO</span>
      <h1>
        Nuestra colección<span className="gold">.</span>
      </h1>
      <p className="muted">Descubre prendas que se adaptan a tu personalidad.</p>

      <div className="catalog-controls">
        <div className="filter-chips">
          {categorias.map((c) => (
            <button key={c} className={c === categoria ? 'active' : ''} onClick={() => setCategoria(c)}>
              {c}
            </button>
          ))}
        </div>
        <input
          placeholder="Buscar prendas..."
          value={buscar}
          onChange={(e) => setBuscar(e.target.value)}
        />
      </div>

      <p className="muted small-text">{visibles.length} productos encontrados</p>

      <div className="products-grid">
        {pagina.items.map((p) => (
          <ProductCard key={p.id} producto={p} agregar={agregarCarrito} />
        ))}
      </div>

      <Paginacion control={pagina.control} nombre="catálogo" />
      {!visibles.length && <div className="empty">No encontramos prendas con esos filtros.</div>}
    </main>
  );
}
