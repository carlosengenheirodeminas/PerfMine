import { temErroCritico, validarFuros } from '../core/validacao';
import type { Problema } from '../core/validacao';
import { conferirFuro } from '../core/conferencia';
import { profundidadeObjetiva } from '../core/furos';
import type { Projeto } from '../core/tipos';
import type { PdfsSalvos, Tela } from './estado';

export type TelaFase = Exclude<Tela, 'inicio'>;

export interface DefinicaoFase {
  numero: string;
  titulo: string;
  tela: TelaFase;
}

export const FASES: readonly DefinicaoFase[] = [
  { numero: '1-1', titulo: 'Dados', tela: 'dados' },
  { numero: '1-2', titulo: 'Furos', tela: 'furos' },
  { numero: '1-3', titulo: 'Mapa', tela: 'mapa' },
  { numero: '1-4', titulo: 'Medição', tela: 'medicao' },
  { numero: '1-5', titulo: 'Imprimir', tela: 'imprimir' },
];

/** Quais fases estão concluídas, a partir do projeto aberto. */
export function fasesConcluidas(
  p: Projeto,
  pdfsSalvos: PdfsSalvos = { medicao: false, croqui: false },
  /** `validarFuros(p.furos, p.fogo)` já calculado por quem chama; evita repetir a validação O(n²). */
  problemasFuros: Problema[] = validarFuros(p.furos, p.fogo),
): Record<TelaFase, boolean> {
  const { fogo, furos } = p;
  const temFuros = furos.length > 0;
  return {
    dados: fogo.numero.trim() !== '' && fogo.cotaObjetiva > 0,
    furos: temFuros && !temErroCritico(problemasFuros),
    mapa: furos.some((f) => Number.isFinite(f.norte) && Number.isFinite(f.leste)),
    medicao:
      temFuros &&
      furos.every(
        (f) => conferirFuro(profundidadeObjetiva(f, fogo), f.perf, f.desmonte, fogo.tolerancia).status !== 'nao_medido',
      ),
    imprimir: pdfsSalvos.medicao && pdfsSalvos.croqui,
  };
}
