import { useApp } from '../context/AppContext';
import Icono from './Icono';
export default function Navbar({ ir, pagina }: { ir: (p: string) => void; pagina: string }) {
  const { usuario, logout, carrito, setCarritoAbierto, carritoAbierto } = useApp();
  const enlaces = [
    ['home', 'Inicio'],
    ['catalogo', 'Colección'],
  ];
  if (usuario)
    enlaces.push(
      usuario.rol === 'cliente' ? ['mis-pedidos', 'Mis pedidos'] : ['dashboard', 'Administración'],
    );
  return (
    <header className="navbar">
      <button className="brand" onClick={() => ir('home')}>
        MARYEY<span>.</span>
      </button>
      <nav>
        {enlaces.map(([p, label]) => (
          <button key={p} aria-current={p === pagina ? 'page' : undefined} onClick={() => ir(p)}>
            {label}
          </button>
        ))}
      </nav>
      <div className="nav-actions">
        <button className="cart-nav" onClick={() => setCarritoAbierto(!carritoAbierto)}>
          <Icono nombre="bolsa" /> Bolsa <b>{carrito.length}</b>
        </button>
        {usuario ? (
          <button
            className="pill small"
            onClick={async () => {
              await logout();
              ir('home');
            }}
          >
            <Icono nombre="salir" /> Cerrar sesión
          </button>
        ) : (
          <button className="pill small" onClick={() => ir('login')}>
            <Icono nombre="perfil" size={16} /> Mi cuenta <Icono nombre="flecha" size={16} />
          </button>
        )}
      </div>
    </header>
  );
}
