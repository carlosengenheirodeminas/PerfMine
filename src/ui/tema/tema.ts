export type Tema = 'claro' | 'escuro';

/** Cópia síncrona da escolha, lida antes da primeira tela para não piscar branco. A fonte da verdade são as preferências. */
export const CHAVE_TEMA = 'perfmine.tema';

export function temaInicial(): Tema {
  try {
    return localStorage.getItem(CHAVE_TEMA) === 'escuro' ? 'escuro' : 'claro';
  } catch {
    return 'claro';
  }
}

export function aplicarTema(t: Tema): void {
  document.documentElement.dataset.tema = t;
  try {
    localStorage.setItem(CHAVE_TEMA, t);
  } catch {
    // armazenamento bloqueado: o tema vale só nesta sessão
  }
}
