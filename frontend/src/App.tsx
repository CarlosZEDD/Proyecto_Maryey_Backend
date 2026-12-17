import { useEffect, useState } from 'react';
import { AppProvider, useApp } from './context/AppContext';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import CartDrawer from './components/CartDrawer';
import Home from './pages/Home';
import Catalogo from './pages/Catalogo';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import Carrito from './pages/Carrito';
import MisPedidos from './pages/MisPedidos';
import './App.css';
import './styles/improvements.css';
import './styles/tienda.css';
import './styles/panel.css';
import './styles/estadisticas.css';

function Sitio() {
  const [pagina, setPagina] = useState(() => location.hash.replace('#/', '') || 'home');
  const { usuario, carritoAbierto } = useApp();

  const ir = (p: string) => {
    location.hash = '/' + p;
    setPagina(p);
    window.scrollTo(0, 0);
  };

  useEffect(() => {
    const onHash = () => setPagina(location.hash.replace('#/', '') || 'home');
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  useEffect(() => {
    document.title = 'MARYEY | Moda con identidad';
  }, []);

  useEffect(() => {
    if (pagina.split('/')[0] === 'dashboard' && (!usuario || usuario.rol === 'cliente')) ir('login');
  }, [pagina, usuario]);

  if (pagina === 'login' || pagina.startsWith('reset/'))
    return <Login key={pagina} token={pagina.split('/')[1]} ir={ir} />;
  if (pagina.split('/')[0] === 'dashboard')
    return usuario && usuario.rol !== 'cliente' ? <Dashboard pagina={pagina} ir={ir} /> : null;

  return (
    <div className={carritoAbierto ? 'tienda con-bolsa' : 'tienda'}>
      <Navbar pagina={pagina} ir={ir} />
      {pagina === 'catalogo' ? (
        <Catalogo />
      ) : pagina === 'carrito' ? (
        <Carrito ir={ir} />
      ) : pagina === 'mis-pedidos' ? (
        <MisPedidos />
      ) : (
        <Home ir={ir} />
      )}
      <Footer />
      <CartDrawer ir={ir} />
    </div>
  );
}

export default function App() {
  return (
    <AppProvider>
      <Sitio />
    </AppProvider>
  );
}
