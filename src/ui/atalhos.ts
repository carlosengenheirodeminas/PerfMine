export type AcaoAtalho = 'novo' | 'abrir' | 'salvar' | 'imprimir';

export interface TeclaEvento {
  key: string;
  ctrlKey: boolean;
  metaKey: boolean;
  shiftKey: boolean;
  altKey: boolean;
}

const TECLAS: Record<string, AcaoAtalho> = { n: 'novo', o: 'abrir', s: 'salvar', p: 'imprimir' };

/** Traduz Ctrl+N/O/S/P (ou Meta) em ação; com Shift ou Alt devolve null. */
export function acaoDoAtalho(e: TeclaEvento): AcaoAtalho | null {
  if (!(e.ctrlKey || e.metaKey) || e.shiftKey || e.altKey) return null;
  return TECLAS[e.key.toLowerCase()] ?? null;
}
