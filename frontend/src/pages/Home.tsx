import { useState } from 'react';
import { useApp } from '../context/AppContext';
import ProductCard from '../components/ProductCard';
import Icono from '../components/Icono';

const portadas = [
  {
    titulo: 'Tu estilo,',
    detalle: 'tu esencia.',
    foto: '1483985988355-763728e1935b',
    texto:
      'De la primera salida del día al último plan de la noche. Encuentra tus favoritos de temporada.',
    alt: 'Abrigo color vino con bolsas de compras',
  },
  {
    titulo: 'Días de',
    detalle: 'verano.',
    foto: '1496747611176-843222e1e57c',
    texto: 'Vestidos ligeros, estampados y colores para las tardes al sol.',
    alt: 'Vestido floral frente al mar',
  },
  {
    titulo: 'La ciudad',
    detalle: 'es tuya.',
    foto: '1539109136881-3be0616acf4b',
    texto: 'Combina capas, juega con el color y arma tu propio look para salir a la ciudad.',
    alt: 'Abrigo celeste y gafas de sol',
  },
];
export default function Home({ ir }: { ir: (p: string) => void }) {
  const { productos, agregarCarrito } = useApp();
  const [actual, mostrar] = useState(0);
  const p = portadas[actual];
  return (
    <main>
      <section className={'portada portada-' + actual} aria-label="Colecciones de temporada">
        <div className="copy-portada">
          <div className="campana" key={actual} aria-live="polite">
            <span className="sello">Colección {new Date().getFullYear()}</span>
            <h1>
              {p.titulo}
              <br />
              <em>{p.detalle}</em>
            </h1>
            <p>{p.texto}</p>
            <button className="pill explorar" onClick={() => ir('catalogo')}>
              Explorar colección <Icono nombre="flecha" size={20} />
            </button>
          </div>
          <div className="paginador">
            <button aria-label="Anterior" onClick={() => mostrar((actual + 2) % 3)}>
              <Icono nombre="volver" />
            </button>
            <button aria-label="Siguiente" onClick={() => mostrar((actual + 1) % 3)}>
              <Icono nombre="flecha" />
            </button>
            <b>0{actual + 1}</b>
            <span>
              <i style={{ width: ((actual + 1) / 3) * 100 + '%' }} />
            </span>
            03
          </div>
        </div>
        <div className="foto-portada">
          <img key={actual} src={'/fotos/photo-' + p.foto + '.jpg'} alt={p.alt} />
        </div>
      </section>
      <section className="section elegidas">
        <div className="section-top">
          <div>
            <span className="sello">Selección MARYEY</span>
            <h2>Favoritos de temporada</h2>
          </div>
          <button className="text-link" onClick={() => ir('catalogo')}>
            Ver colección <Icono nombre="flecha" />
          </button>
        </div>
        <div className="products-grid">
          {productos.slice(0, 4).map((x) => (
            <ProductCard key={x.id} producto={x} agregar={agregarCarrito} />
          ))}
        </div>
      </section>
    </main>
  );
}
