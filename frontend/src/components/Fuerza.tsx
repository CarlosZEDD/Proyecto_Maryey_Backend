export function nivel(clave: string) {
  const grupos = [/[a-z]/, /[A-Z]/, /[0-9]/, /[^a-zA-Z0-9\s]/].filter((r) => r.test(clave)).length;
  if (clave.length < 8 || grupos < 3 || new TextEncoder().encode(clave).length > 72) return 1;
  return clave.length >= 12 && grupos === 4 ? 3 : 2;
}
export default function Fuerza({ clave }: { clave: string }) {
  const n = nivel(clave);
  return (
    <span className="fuerza" aria-live="polite">
      {clave && (
        <>
          <meter min={0} max={3} low={1.5} high={2.5} optimum={3} value={n} />{' '}
          {['', 'Débil', 'Intermedio', 'Fuerte'][n]}
          <br />
        </>
      )}
      Mínimo 8 caracteres y 3 grupos entre mayúsculas, minúsculas, números y símbolos. Máximo 72 bytes.
    </span>
  );
}
