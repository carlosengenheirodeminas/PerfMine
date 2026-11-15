import type { ReactElement } from 'react';
import type { TipoFuro } from '../../core/tipos';

/** Mesmos símbolos do croqui; a cor segue o texto do tema. Usado na grade e na legenda. */
export function SimboloTipo({ tipo }: { tipo: TipoFuro }) {
  const formas: Record<TipoFuro, ReactElement> = {
    producao: <circle cx="7" cy="7" r="5" fill="currentColor" />,
    extra: <circle cx="7" cy="7" r="4.5" fill="none" stroke="currentColor" strokeWidth="2" />,
    regularizacao_praca: <rect x="2" y="2" width="10" height="10" fill="currentColor" />,
    regularizacao_pe: <rect x="2.5" y="2.5" width="9" height="9" fill="none" stroke="currentColor" strokeWidth="2" />,
    amortecimento: <path d="M7 1.5 L12.5 12 H1.5Z" fill="currentColor" />,
  };
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true" className="pm-simbolo-tipo">
      {formas[tipo]}
    </svg>
  );
}
