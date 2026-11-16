import type { ReactElement } from 'react';
import type { TipoFuro } from '../../core/tipos';

/**
 * Formas dos cinco tipos, numa caixa de 14 x 14 centrada em (7, 7). É o único vocabulário de símbolos:
 * a grade, a legenda e o croqui (tela e PDF) usam estas mesmas formas. `cor` pode ser "currentColor"
 * (segue o texto do tema) ou uma cor explícita (PDF, que não resolve variáveis CSS).
 */
export function FormaTipo({ tipo, cor }: { tipo: TipoFuro; cor: string }): ReactElement {
  switch (tipo) {
    case 'producao':
      return <circle cx="7" cy="7" r="5" fill={cor} />;
    case 'extra':
      return <circle cx="7" cy="7" r="4.5" fill="none" stroke={cor} strokeWidth="2" />;
    case 'regularizacao_praca':
      return <rect x="2" y="2" width="10" height="10" fill={cor} />;
    case 'regularizacao_pe':
      return <rect x="2.5" y="2.5" width="9" height="9" fill="none" stroke={cor} strokeWidth="2" />;
    case 'amortecimento':
      return <path d="M7 1.5 L12.5 12 H1.5Z" fill={cor} />;
  }
}

/** Mesmos símbolos do croqui; a cor segue o texto do tema. Usado na grade e na legenda. */
export function SimboloTipo({ tipo }: { tipo: TipoFuro }) {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true" className="pm-simbolo-tipo">
      <FormaTipo tipo={tipo} cor="currentColor" />
    </svg>
  );
}
