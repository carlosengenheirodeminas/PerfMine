import type { Tema } from '../ui/tema/tema';

export const MAX_RECENTES = 10;

export interface Preferencias {
  recentes: string[];
  litologias: string[];
  mudo: boolean;
  tema: Tema;
}

/** Insere o caminho no topo, sem duplicatas (comparação sem diferenciar maiúsculas, como no Windows). */
export function adicionarRecente(lista: string[], caminho: string, max = MAX_RECENTES): string[] {
  const chave = caminho.toLowerCase();
  return [caminho, ...lista.filter((c) => c.toLowerCase() !== chave)].slice(0, max);
}

/** Tira o caminho da lista (comparação sem diferenciar maiúsculas, como no Windows). */
export function removerRecente(lista: string[], caminho: string): string[] {
  const chave = caminho.toLowerCase();
  return lista.filter((c) => c.toLowerCase() !== chave);
}

function listaDeTextos(valor: unknown): string[] {
  return Array.isArray(valor) ? valor.filter((v): v is string => typeof v === 'string') : [];
}

/** Aceita qualquer JSON lido do disco e devolve preferências válidas. */
export function normalizarPreferencias(json: unknown): Preferencias {
  const obj = typeof json === 'object' && json !== null && !Array.isArray(json) ? (json as Record<string, unknown>) : {};
  return {
    recentes: listaDeTextos(obj.recentes).slice(0, MAX_RECENTES),
    litologias: listaDeTextos(obj.litologias),
    mudo: obj.mudo === true,
    tema: obj.tema === 'escuro' ? 'escuro' : 'claro',
  };
}
