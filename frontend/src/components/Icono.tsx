const trazos = {
  ajustes: 'M3 6h4m4 0h10M3 18h10m4 0h4M9 3v6m6 6v6M3 12h18',
  etiqueta: 'M3 3h9l9 9-9 9-9-9V3Zm6 5a1 1 0 1 1-2 0 1 1 0 0 1 2 0Z',
  cartera: 'M19 7V4H5a2 2 0 0 0 0 4h16v12H5a2 2 0 0 1-2-2V6M21 12h-5a2 2 0 0 0 0 4h5',
  tendencia: 'M3 17l6-6 4 4 8-9m-7 0h7v7',
  actualizar: 'M20 10A8 8 0 0 0 6 7L4 10m0-6v6h6M4 14a8 8 0 0 0 14 3l2-3m0 6v-6h-6',
  flecha: 'M3 12h17m-7-7 7 7-7 7',
  volver: 'M21 12H4m7-7-7 7 7 7',
  salir: 'M10 4H4v16h6m-1-8h12m-5-5 5 5-5 5',
  tienda: 'M3 10l2-7h14l2 7M3 10q2 5 6 0 3 5 6 0 4 5 6 0M5 13v8h14v-8M10 21v-5h4v5',
  bolsa: 'M4 7h16l1 14H3L4 7Zm5 2V6a3 3 0 0 1 6 0v3',
  perfil: 'M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM4 21a8 8 0 1 1 16 0',
  caja: 'M3 7l9-5 9 5v10l-9 5-9-5V7ZM3 7l9 5 9-5M12 12v10M8 5l9 5',
  venta: 'M2 5h20v14H2zM2 10h20M6 15h4',
  movimiento: 'M3 7h17l-5-5M21 17H4l5 5',
  resumen: 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
  informe: 'M4 20V9m8 11V3m8 17v-7',
  ver: 'M2 12Q12-3 22 12 12 27 2 12ZM15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z',
  descargar: 'M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5',
  prenda: 'M8 3Q12 9 16 3l6 4-3 5-2-1v10H7V11l-2 1-3-5z',
  cotizar: 'M5 2h14v20l-3-2-4 2-4-2-3 2zM9 7h6M9 11h6M9 15h4',
  mas: 'M12 4v16M4 12h16',
  cerrar: 'M5 5l14 14M5 19 19 5',
};
export type NombreIcono = keyof typeof trazos;
export default function Icono({ nombre, size = 18 }: { nombre: NombreIcono; size?: number }) {
  return (
    <svg
      className="icono"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={['volver', 'flecha', 'salir'].includes(nombre) ? 3.3 : 1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={trazos[nombre]} />
    </svg>
  );
}
