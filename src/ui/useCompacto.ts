import { useEffect, useState } from 'react';

/** Janelas de notebook: estreitas (menos de 1280 px) ou baixas (menos de 720 px por padrão). */
const consulta = (alturaMax: number) => `(max-width: 1279px), (max-height: ${alturaMax}px)`;

const suporta = () => typeof window !== 'undefined' && typeof window.matchMedia === 'function';

/** `alturaMax`: altura (px) até a qual a tela já usa o modo compacto; telas com grade longa sobem esse limite. */
export function useCompacto(alturaMax = 719): boolean {
  const [compacto, setCompacto] = useState(() => (suporta() ? window.matchMedia(consulta(alturaMax)).matches : false));
  useEffect(() => {
    if (!suporta()) return;
    const m = window.matchMedia(consulta(alturaMax));
    const atualizar = () => setCompacto(m.matches);
    atualizar();
    m.addEventListener('change', atualizar);
    return () => m.removeEventListener('change', atualizar);
  }, [alturaMax]);
  return compacto;
}
