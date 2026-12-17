export type Rol = 'administrador' | 'empleado' | 'cliente';
export type Usuario = {
  id: number;
  nombre: string;
  email: string;
  rol: Rol;
};
export type Producto = {
  costo?: number;
  id: number;
  nombre: string;
  categoria: string;
  precio: number;
  stock: number;
  talla: string;
  color: string;
  imagen: string;
  descripcion: string;
};
export type Pedido = {
  canal: 'TIENDA' | 'DIRECTA';
  vendedor: string | null;
  id: number;
  cliente: string;
  fecha: string;
  total: number;
  estado: 'Pendiente' | 'Preparando' | 'Entregado' | 'Cancelado';
};

export type Documento = {
  id: number;
  cliente: string;
  estado: string;
  total: number;
  creado_en: string;
  canal?: 'TIENDA' | 'DIRECTA';
  vendedor?: string;
  vence?: string;
  items: (Pick<Producto, 'nombre' | 'imagen' | 'color' | 'talla' | 'precio'> & {
    cantidad: number;
    subtotal: number;
  })[];
};
export type Cotizacion = {
  id: number;
  cliente_nombre: string;
  total: number;
  fecha: string;
  responsable: string;
};
export type Movimiento = {
  id: number;
  nombre: string;
  talla: string;
  color: string;
  tipo: string;
  cantidad: number;
  observacion: string;
  creado_en: string;
  responsable: string;
};
