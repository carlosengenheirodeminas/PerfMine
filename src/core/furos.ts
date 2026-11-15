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

export function profundidadeObjetiva(furo: Furo, fogo: ParametrosFogo): number {
  const { cotaObjetiva, alturaBanco } = fogo;
  let bruta: number;
  switch (classificarFuro(furo.nome)) {
    case 'regularizacao_praca': bruta = furo.cota - (cotaObjetiva + alturaBanco); break;
    case 'regularizacao_pe': bruta = furo.cota - cotaObjetiva; break;
    case 'amortecimento': bruta = furo.cota - cotaObjetiva + fogo.amortecimento.subfuracao; break;
    default: bruta = furo.cota - cotaObjetiva + fogo.producao.subfuracao;
  }
  return arredondarExcel(bruta, 1);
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
