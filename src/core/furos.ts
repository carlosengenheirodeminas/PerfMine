import type { Furo, ParametrosFogo, TipoFuro } from './tipos';
import { arredondarExcel } from './arredondar';

export function normalizarNome(nome: string): string {
  return nome.replace(/\s+/g, '').toUpperCase();
}

export function classificarFuro(nome: string): TipoFuro {
  const n = normalizarNome(nome);
  if (n.startsWith('RC')) return 'regularizacao_praca';
  if (n.startsWith('RB')) return 'regularizacao_pe';
  if (n.startsWith('A')) return 'amortecimento';
  if (n.startsWith('E')) return 'extra';
  return 'producao';
}

/** Altura vertical do furo (regra da spec 6.2), sem arredondar. */
export function alturaVerticalBruta(furo: Furo, fogo: ParametrosFogo): number {
  const { cotaObjetiva, alturaBanco } = fogo;
  switch (classificarFuro(furo.nome)) {
    case 'regularizacao_praca': return furo.cota - (cotaObjetiva + alturaBanco);
    case 'regularizacao_pe': return furo.cota - cotaObjetiva;
    case 'amortecimento': return furo.cota - cotaObjetiva + fogo.amortecimento.subfuracao;
    default: return furo.cota - cotaObjetiva + fogo.producao.subfuracao;
  }
}

/** Altura vertical arredondada a 1 casa (mostrada na grade ao lado do comprimento). */
export function alturaVertical(furo: Furo, fogo: ParametrosFogo): number {
  return arredondarExcel(alturaVerticalBruta(furo, fogo), 1);
}

/** Inclinação (graus, a partir da vertical) do bloco a que o furo pertence. */
export function inclinacaoDoFuro(furo: Furo, fogo: ParametrosFogo): number {
  switch (classificarFuro(furo.nome)) {
    case 'regularizacao_praca':
    case 'regularizacao_pe': return fogo.regularizacao.inclinacao;
    case 'amortecimento': return fogo.amortecimento.inclinacao;
    default: return fogo.producao.inclinacao;
  }
}

/**
 * Comprimento perfurado = altura vertical bruta ÷ cos(inclinação), arredondado uma única vez.
 * NaN se a inclinação não for número, for negativa ou chegar a 90° (cos ≤ 0).
 */
export function comprimentoPerfurado(furo: Furo, fogo: ParametrosFogo): number {
  const alfa = inclinacaoDoFuro(furo, fogo);
  if (!Number.isFinite(alfa) || alfa < 0 || alfa >= 90) return NaN;
  const cos = Math.cos((alfa * Math.PI) / 180);
  return arredondarExcel(alturaVerticalBruta(furo, fogo) / cos, 1);
}

/** A "objetiva" do app é o comprimento perfurado (spec da inclinação). */
export function profundidadeObjetiva(furo: Furo, fogo: ParametrosFogo): number {
  return comprimentoPerfurado(furo, fogo);
}

export interface Totais {
  producao: number; extras: number; regularizacao: number; amortecimento: number;
  totalFuros: number; perfuracaoTotalM: number;
}

export function calcularTotais(furos: Furo[], fogo: ParametrosFogo): Totais {
  const t: Totais = { producao: 0, extras: 0, regularizacao: 0, amortecimento: 0, totalFuros: furos.length, perfuracaoTotalM: 0 };
  let soma = 0;
  for (const f of furos) {
    switch (classificarFuro(f.nome)) {
      case 'producao': t.producao++; break;
      case 'extra': t.extras++; break;
      case 'regularizacao_praca':
      case 'regularizacao_pe': t.regularizacao++; break;
      case 'amortecimento': t.amortecimento++; break;
    }
    soma += profundidadeObjetiva(f, fogo);
  }
  t.perfuracaoTotalM = arredondarExcel(soma, 2);
  return t;
}

/** Rótulo curto para a coluna Tipo da grade (o completo fica em ROTULO_TIPO). */
export const ROTULO_TIPO_CURTO: Record<TipoFuro, string> = {
  producao: 'Produção',
  extra: 'Extra',
  regularizacao_praca: 'Reg. praça',
  regularizacao_pe: 'Reg. pé',
  amortecimento: 'Amortecimento',
};

export const ROTULO_TIPO: Record<TipoFuro, string> = {
  producao: 'Produção',
  extra: 'Extra',
  regularizacao_praca: 'Regularização (praça)',
  regularizacao_pe: 'Regularização (pé do banco)',
  amortecimento: 'Amortecimento',
};
