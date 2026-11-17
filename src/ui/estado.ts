import { useMemo } from 'react';
import { create } from 'zustand';
import { conferirFuro } from '../core/conferencia';
import type { ResultadoConferencia } from '../core/conferencia';
import { alturaVertical, calcularTotais, classificarFuro, inclinacaoDoFuro, profundidadeObjetiva } from '../core/furos';
import type { Totais } from '../core/furos';
import { novoProjeto } from '../core/projeto';
import type { Furo, ParametrosFogo, PontoUTM, Projeto, TipoFuro } from '../core/tipos';
import { validarFuros, validarParametros } from '../core/validacao';
import type { BlocoInclinacao, Problema } from '../core/validacao';
import { folgaPadrao, poligonoAutomatico } from '../geo/poligono';

import { temaInicial } from './tema/tema';
import type { Tema } from './tema/tema';

export type Tela = 'inicio' | 'dados' | 'furos' | 'mapa' | 'medicao' | 'imprimir';

export interface EstadoApp {
  projeto: Projeto;
  caminho: string | null;
  alterado: boolean;
  /** Sobe a cada fogo novo ou aberto; quem guarda estado de um fogo específico usa para se descartar. */
  geracao: number;
  tela: Tela;
  mudo: boolean;
  tema: Tema;
  novo(): void;
  carregar(p: Projeto, caminho: string): void;
  marcarSalvo(caminho: string): void;
  atualizarFogo(parcial: Partial<ParametrosFogo>): void;
  definirFuros(f: Furo[]): void;
  atualizarMedicao(nome: string, campo: 'perf' | 'desmonte', valor: number | null): void;
  /** Como atualizarMedicao, mas pela posição na lista: nomes repetidos não se confundem. */
  atualizarMedicaoIndice(indice: number, campo: 'perf' | 'desmonte', valor: number | null): void;
  definirPoligono(v: PontoUTM[], automatico: boolean): void;
  definirImagem(i: Projeto['imagem']): void;
  irPara(t: Tela): void;
  /** Campo de inclinação que Dados do fogo deve focar ao abrir (vindo de um problema na tela Furos). */
  focoInclinacao: BlocoInclinacao | null;
  pedirFocoInclinacao(b: BlocoInclinacao | null): void;
  alternarMudo(): void;
  alternarTema(): void;
}

export const useEstado = create<EstadoApp>((set) => ({
  projeto: novoProjeto(),
  caminho: null,
  alterado: false,
  geracao: 0,
  tela: 'inicio',
  mudo: false,
  tema: temaInicial(),
  novo: () => set((s) => ({ projeto: novoProjeto(), caminho: null, alterado: false, geracao: s.geracao + 1 })),
  carregar: (projeto, caminho) => set((s) => ({ projeto, caminho, alterado: false, geracao: s.geracao + 1 })),
  marcarSalvo: (caminho) => set({ caminho, alterado: false }),
  atualizarFogo: (parcial) =>
    set((s) => ({ projeto: { ...s.projeto, fogo: { ...s.projeto.fogo, ...parcial } }, alterado: true })),
  definirFuros: (furos) => set((s) => ({ projeto: { ...s.projeto, furos }, alterado: true })),
  atualizarMedicao: (nome, campo, valor) =>
    set((s) => ({
      projeto: {
        ...s.projeto,
        furos: s.projeto.furos.map((f) => (f.nome === nome ? { ...f, [campo]: valor } : f)),
      },
      alterado: true,
    })),
  atualizarMedicaoIndice: (indice, campo, valor) =>
    set((s) => ({
      projeto: {
        ...s.projeto,
        furos: s.projeto.furos.map((f, i) => (i === indice ? { ...f, [campo]: valor } : f)),
      },
      alterado: true,
    })),
  definirPoligono: (vertices, automatico) =>
    set((s) => ({ projeto: { ...s.projeto, poligonoFogo: { automatico, vertices } }, alterado: true })),
  definirImagem: (imagem) => set((s) => ({ projeto: { ...s.projeto, imagem }, alterado: true })),
  irPara: (tela) => set({ tela }),
  focoInclinacao: null,
  pedirFocoInclinacao: (b) => set({ focoInclinacao: b }),
  alternarMudo: () => set((s) => ({ mudo: !s.mudo })),
  alternarTema: () => set((s) => ({ tema: s.tema === 'escuro' ? 'claro' : 'escuro' })),
}));

export interface Calculos {
  tipos: TipoFuro[];
  /** Altura vertical (arredondada) de cada furo. */
  alturas: number[];
  /** Inclinação (graus) do bloco de cada furo. */
  inclinacoes: number[];
  /** Objetiva de cada furo = comprimento perfurado (considera a inclinação do bloco). */
  profundidades: number[];
  totais: Totais;
  problemas: Problema[];
  conferencia: ResultadoConferencia[];
  poligono: PontoUTM[];
}

export function calcularTudo(projeto: Projeto): Calculos {
  const { furos, fogo, poligonoFogo } = projeto;
  const profundidades = furos.map((f) => profundidadeObjetiva(f, fogo));
  const comPosicao = furos.filter((f) => Number.isFinite(f.norte) && Number.isFinite(f.leste));
  return {
    tipos: furos.map((f) => classificarFuro(f.nome)),
    alturas: furos.map((f) => alturaVertical(f, fogo)),
    inclinacoes: furos.map((f) => inclinacaoDoFuro(f, fogo)),
    profundidades,
    totais: calcularTotais(furos, fogo),
    problemas: [...validarFuros(furos, fogo), ...validarParametros(fogo)],
    conferencia: furos.map((f, i) => conferirFuro(profundidades[i], f.perf, f.desmonte, fogo.tolerancia)),
    poligono: poligonoFogo.automatico
      ? poligonoAutomatico(comPosicao, folgaPadrao(fogo.malha))
      : poligonoFogo.vertices,
  };
}

/** Derivados do projeto aberto; recalculados só quando o projeto muda. */
export function useCalculos(): Calculos {
  const projeto = useEstado((s) => s.projeto);
  return useMemo(() => calcularTudo(projeto), [projeto]);
}
