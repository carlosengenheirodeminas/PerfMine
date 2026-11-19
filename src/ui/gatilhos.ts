import { validarParametros } from '../core/validacao';
import { problemasDosFuros, useEstado } from './estado';
import type { EstadoApp } from './estado';
import { FASES, fasesConcluidas } from './fases';
import type { TelaFase } from './fases';
import { tocar } from './sons';
import type { Som } from './sons';

/** O que importa do estado para decidir se um som toca. */
export interface Instantaneo {
  /** Sobe a cada Novo/Abrir: mudou a geração, é outro fogo e a linha de base recomeça sem som. */
  geracao: number;
  /** Quantidade de erros críticos (avisos não contam). */
  erros: number;
  fases: Record<TelaFase, boolean>;
}

export function instantaneo(s: Pick<EstadoApp, 'projeto' | 'pdfsSalvos' | 'geracao'>): Instantaneo {
  const { fogo } = s.projeto;
  const problemasFuros = problemasDosFuros(s.projeto); // do cache: uma validação por mudança de projeto
  const problemas = [...problemasFuros, ...validarParametros(fogo)];
  return {
    geracao: s.geracao,
    erros: problemas.filter((p) => p.nivel === 'erro').length,
    fases: fasesConcluidas(s.projeto, s.pdfsSalvos, problemasFuros),
  };
}

/**
 * Qual som toca na passagem de `antes` para `depois` (no máximo um). Lógica pura:
 * - fogo novo ou aberto: nada (abrir um fogo pronto não dispara sirenes);
 * - erros críticos de 0 para mais de 0: "erro" (não repete enquanto continuar acima de 0);
 * - fase que passa de não concluída para concluída: "fase". A 1-5 fica de fora: o "boom" a substitui.
 */
export function transicoes(antes: Instantaneo, depois: Instantaneo): Som | null {
  if (antes.geracao !== depois.geracao) return null;
  if (antes.erros === 0 && depois.erros > 0) return 'erro';
  const concluiu = FASES.some((f) => f.tela !== 'imprimir' && !antes.fases[f.tela] && depois.fases[f.tela]);
  return concluiu ? 'fase' : null;
}

/** Sons disparados no mesmo instante (ex.: a importação que também conclui a fase 1-2) não se empilham. */
export const INTERVALO_MIN_MS = 150;
let ultimoSomEm = -Infinity;

export function reiniciarGatilhos(): void {
  ultimoSomEm = -Infinity;
}

/** Toca um som de gatilho: descarta o que chegar junto de outro. O "boom" nunca é descartado. */
export function tocarGatilho(som: Som): void {
  const agora = Date.now();
  if (som !== 'boom' && agora - ultimoSomEm < INTERVALO_MIN_MS) return;
  ultimoSomEm = agora;
  tocar(som);
}

/** Liga as transições ao estado do app. Devolve a função que desliga. */
export function iniciarGatilhos(): () => void {
  let anterior = instantaneo(useEstado.getState());
  return useEstado.subscribe((s, p) => {
    if (s.projeto === p.projeto && s.pdfsSalvos === p.pdfsSalvos && s.geracao === p.geracao) return;
    const atual = instantaneo(s);
    const som = transicoes(anterior, atual);
    anterior = atual;
    if (som) tocarGatilho(som);
  });
}
