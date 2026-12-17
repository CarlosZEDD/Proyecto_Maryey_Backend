import { createContext, useContext, useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import type { Producto, Pedido, Usuario } from '../types';
import { api } from '../services/api';

type Contexto = {
  usuario: Usuario | null;
  login: (email: string, password: string, reto: string, respuesta: string) => Promise<Usuario>;
  registrar: (
    nombre: string,
    email: string,
    password: string,
    reto: string,
    respuesta: string,
  ) => Promise<void>;
  logout: () => Promise<void>;
  eliminarLinea: (id?: number) => void;
  productos: Producto[];
  guardarProducto: (p: Producto) => Promise<void>;
  eliminarProducto: (id: number) => Promise<void>;
  pedidos: Pedido[];
  cambiarEstado: (id: number, estado: Pedido['estado']) => Promise<void>;
  carrito: number[];
  agregarCarrito: (id: number) => void;
  quitarCarrito: (id: number) => void;
  comprar: () => Promise<boolean>;
  carritoAbierto: boolean;
  setCarritoAbierto: (value: boolean) => void;
  refrescar: () => Promise<void>;
};

const Context = createContext<Contexto | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const [usuario, setUsuario] = useState<Usuario | null>(() => {
    try {
      return JSON.parse(sessionStorage.getItem('maryey_usuario') || 'null');
    } catch {
      return null;
    }
  });
  const [productos, setProductos] = useState<Producto[]>([]);
  const [pedidos, setPedidos] = useState<Pedido[]>([]);
  const [carrito, setCarrito] = useState<number[]>([]);
  const [carritoAbierto, setCarritoAbierto] = useState(false);

  const refrescar = async () => {
    const list = await api<Producto[]>('/productos');
    setProductos(list);
    setCarrito((prev) => prev.filter((id) => list.some((p) => p.id === id)));
    if (sessionStorage.getItem('maryey_token')) {
      const orders = await api<Pedido[]>('/pedidos');
      setPedidos(orders);
    }
  };

  useEffect(() => {
    refrescar().catch(console.error);
  }, []);

  const iniciar = (data: { token: string; usuario: Usuario }) => {
    sessionStorage.setItem('maryey_token', data.token);
    sessionStorage.setItem('maryey_usuario', JSON.stringify(data.usuario));
    setUsuario(data.usuario);
    api<Pedido[]>('/pedidos').then(setPedidos).catch(console.error);
    return data.usuario;
  };

  const login = async (email: string, password: string, reto: string, respuesta: string) => {
    const data = await api<{ token: string; usuario: Usuario }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password, reto, respuesta }),
    });
    return iniciar(data);
  };

  const registrar = async (
    nombre: string,
    email: string,
    password: string,
    reto: string,
    respuesta: string,
  ) => {
    await api('/auth/register', {
      method: 'POST',
      body: JSON.stringify({ nombre, email, password, reto, respuesta }),
    });
  };

  const logout = async () => {
    try {
      await api('/auth/logout', { method: 'POST' });
    } catch {
      alert('Se cerró la sesión local. No se confirmó la salida en el servidor.');
    }
    setCarrito([]);
    setCarritoAbierto(false);
    sessionStorage.removeItem('maryey_token');
    sessionStorage.removeItem('maryey_usuario');
    setUsuario(null);
    setPedidos([]);
  };

  const guardarProducto = async (p: Producto) => {
    await api(`/productos${p.id ? '/' + p.id : ''}`, {
      method: p.id ? 'PUT' : 'POST',
      body: JSON.stringify(p),
    });
    await refrescar();
  };

  const eliminarProducto = async (id: number) => {
    await api(`/productos/${id}`, { method: 'DELETE' });
    await refrescar();
  };

  const cambiarEstado = async (id: number, estado: Pedido['estado']) => {
    await api(`/pedidos/${id}/estado`, { method: 'PATCH', body: JSON.stringify({ estado }) });
    await refrescar();
  };

  const agregarCarrito = (id: number) => {
    const stock = productos.find((p) => p.id === id)?.stock || 0;
    setCarrito((prev) => (prev.filter((x) => x === id).length < stock ? [...prev, id] : prev));
    setCarritoAbierto(true);
  };

  const quitarCarrito = (id: number) => {
    setCarrito((prev) => {
      const index = prev.indexOf(id);
      return index < 0 ? prev : prev.filter((_, i) => i !== index);
    });
  };

  const comprar = async () => {
    if (!usuario || !carrito.length) return false;
    const counts = new Map<number, number>();
    carrito.forEach((id) => counts.set(id, (counts.get(id) || 0) + 1));
    await api('/pedidos', {
      method: 'POST',
      body: JSON.stringify({ items: [...counts].map(([id, cantidad]) => ({ id, cantidad })) }),
    });
    setCarrito([]);
    setCarritoAbierto(false);
    await refrescar().catch(console.error);
    return true;
  };

  return (
    <Context.Provider
      value={{
        usuario,
        login,
        registrar,
        logout,
        productos,
        guardarProducto,
        eliminarProducto,
        pedidos,
        cambiarEstado,
        carrito,
        agregarCarrito,
        eliminarLinea: (id) => setCarrito((prev) => (id ? prev.filter((x) => x !== id) : [])),
        quitarCarrito,
        comprar,
        carritoAbierto,
        setCarritoAbierto,
        refrescar,
      }}
    >
      {children}
    </Context.Provider>
  );
}

export function useApp() {
  const context = useContext(Context);
  if (!context) throw new Error('useApp requiere AppProvider');
  return context;
}
