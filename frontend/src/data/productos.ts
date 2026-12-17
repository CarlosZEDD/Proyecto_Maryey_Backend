import type { Producto } from '../types';

// Funciones de TypeScript que también sirven para estudiar el ejercicio del auxiliar.
export const filtrarPorCategoria = (inventario: Producto[], categoria: string): Producto[] => {
  if (categoria === 'Todas') return inventario;
  return inventario.filter((producto) => producto.categoria === categoria);
};

export function calcularTotal(inventario: Producto[]): number {
  return inventario.reduce((suma, producto) => suma + producto.precio * producto.stock, 0);
}

export function resumenInventario(inventario: Producto[]): void {
  console.log(`Productos: ${inventario.length}`);
  console.log(`Valor: Bs ${calcularTotal(inventario).toFixed(2)}`);
}
