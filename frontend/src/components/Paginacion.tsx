import { useEffect, useState } from 'react';
import { api } from '../services/api';
import Icono from './Icono';

const TAMANO = 15;
type Control = { pagina: number; total: number; ir: (pagina: number) => void };
type Resultado<T> = { items: T[]; total: number; pagina: number };

function useNumero(clave: string) {
  const [estado, guardar] = useState({ clave, numero: 1 });
  const pagina = estado.clave === clave ? estado.numero : 1;
  if (estado.clave !== clave) guardar({ clave, numero: 1 });
  return { pagina, ir: (numero: number) => guardar({ clave, numero }) };
}

// El catálogo y los pedidos completos también alimentan el carrito y los indicadores.
export function usePagina<T>(lista: T[], clave = '') {
  const { pagina: solicitada, ir } = useNumero(clave);
  const pagina = Math.min(solicitada, Math.max(1, Math.ceil(lista.length / TAMANO)));
  const inicio = (pagina - 1) * TAMANO;
  return { items: lista.slice(inicio, inicio + TAMANO), control: { pagina, total: lista.length, ir } };
}

// Historial de tamaño variable. Una respuesta tardía no debe reemplazar los filtros nuevos.
export function useHistorial<T>(ruta: string, version = 0) {
  const { pagina, ir } = useNumero(ruta + '|' + version);
  const url = ruta + (ruta.includes('?') ? '&' : '?') + 'pagina=' + pagina;
  const clave = url + '|' + version;
  const [datos, guardar] = useState<Resultado<T> & { clave: string; error?: string }>();
  useEffect(() => {
    const abortar = new AbortController();
    const timer = setTimeout(() => {
      api<Resultado<T>>(url, { signal: abortar.signal })
        .then((r) => {
          if (!abortar.signal.aborted) guardar({ ...r, clave });
        })
        .catch((e) => {
          if (!abortar.signal.aborted)
            guardar({ clave, total: 0, pagina, items: [], error: e.message });
        });
    }, 200);
    return () => {
      clearTimeout(timer);
      abortar.abort();
    };
  }, [url, clave, pagina]);
  const actual = datos?.clave === clave ? datos : undefined;
  return {
    items: actual?.items || [],
    cargando: !actual,
    error: actual?.error,
    control: { pagina, total: actual?.total || 0, ir },
  };
}

export default function Paginacion({
  control: { pagina, total, ir },
  nombre,
}: {
  control: Control;
  nombre: string;
}) {
  const paginas = Math.ceil(total / TAMANO);
  if (paginas <= 1) return null;
  const numeros = Array.from(new Set([1, pagina - 1, pagina, pagina + 1, paginas]))
    .filter((n) => n > 0 && n <= paginas)
    .sort((a, b) => a - b);
  function cambiar(boton: HTMLButtonElement, n: number) {
    const zona = boton.closest('nav')?.parentElement;
    const destino =
      zona?.querySelector<HTMLElement>('.selector,.products-grid,.table-scroll,.fila-fin') || zona;
    if (destino && destino.scrollTop) destino.scrollTop = 0;
    if (destino && destino.getBoundingClientRect().top < 0) {
      const ancla = destino.classList.contains('fila-fin') ? zona : destino;
      ancla?.scrollIntoView({ block: 'start' });
    }
    ir(n);
  }
  return (
    <nav className="paginas" aria-label={'Páginas de ' + nombre}>
      <span aria-live="polite">
        {(pagina - 1) * TAMANO + 1}–{Math.min(pagina * TAMANO, total)} de {total}
      </span>
      <div>
        <button
          type="button"
          aria-label="Página anterior"
          disabled={pagina === 1}
          onClick={(e) => cambiar(e.currentTarget, pagina - 1)}
        >
          <Icono nombre="volver" size={16} />
        </button>
        {numeros.map((n, i) => (
          <span key={n}>
            {i > 0 && n - numeros[i - 1] > 1 && <span className="salto">…</span>}
            <button
              type="button"
              aria-label={'Página ' + n}
              aria-current={n === pagina ? 'page' : undefined}
              onClick={(e) => cambiar(e.currentTarget, n)}
            >
              {n}
            </button>
          </span>
        ))}
        <button
          type="button"
          aria-label="Página siguiente"
          disabled={pagina === paginas}
          onClick={(e) => cambiar(e.currentTarget, pagina + 1)}
        >
          <Icono nombre="flecha" size={16} />
        </button>
      </div>
    </nav>
  );
}
