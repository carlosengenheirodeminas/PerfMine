import { useEffect, useState } from 'react';

/** Janelas de notebook: estreitas (menos de 1280 px) ou baixas (menos de 720 px). */
const CONSULTA = '(max-width: 1279px), (max-height: 719px)';

const suporta = () => typeof window !== 'undefined' && typeof window.matchMedia === 'function';

export function useCompacto(): boolean {
  const [compacto, setCompacto] = useState(() => (suporta() ? window.matchMedia(CONSULTA).matches : false));
  useEffect(() => {
    if (!suporta()) return;
    const m = window.matchMedia(CONSULTA);
    const atualizar = () => setCompacto(m.matches);
    atualizar();
    m.addEventListener('change', atualizar);
    return () => m.removeEventListener('change', atualizar);
  }, []);
  return compacto;
}
