import { describe, it, expect } from 'vitest';
import gabarito from '../../tests/fixtures/gabarito-fogo-1234.json';
import type { Furo, ParametrosFogo } from './tipos';
import { normalizarNome, classificarFuro, profundidadeObjetiva, calcularTotais, ROTULO_TIPO } from './furos';

const fogo: ParametrosFogo = {
  numero: String(gabarito.fogo.numero),
  poligono: gabarito.fogo.poligono,
  dataMarcacao: gabarito.fogo.dataMarcacao,
  litologia: '',
  operador: '',
  turno: '',
  fusoEpsg: gabarito.fogo.fusoEpsg as ParametrosFogo['fusoEpsg'],
  cotaObjetiva: gabarito.fogo.cotaObjetiva,
  alturaBanco: gabarito.fogo.alturaBanco,
  malha: gabarito.fogo.malha,
  producao: { ...gabarito.fogo.producao, inclinacao: 0 },
  amortecimento: { ...gabarito.fogo.amortecimento, inclinacao: 0 },
  regularizacao: { inclinacao: 0 },
  tolerancia: 0.5,
};

const furos: Furo[] = gabarito.furos.map((f) => ({ nome: String(f.furo), norte: f.norte, leste: f.leste, cota: f.cota }));

describe('normalizarNome', () => {
  it.each([['rc1 ', 'RC1'], [' a 3', 'A3'], ['e2', 'E2'], [' 15 ', '15']])('%j -> %j', (e, s) => {
    expect(normalizarNome(e)).toBe(s);
  });
});

describe('classificarFuro', () => {
  it.each([
    ['RC1', 'regularizacao_praca'], ['RB2', 'regularizacao_pe'], ['A4', 'amortecimento'],
    ['E1', 'extra'], ['17', 'producao'], ['rc3', 'regularizacao_praca'],
  ])('%s -> %s', (nome, tipo) => {
    expect(classificarFuro(nome)).toBe(tipo);
  });
});

describe('gabarito do fogo 1234', () => {
  it('tem 34 furos', () => expect(furos).toHaveLength(34));
  it.each(gabarito.furos.map((f, i) => [String(f.furo), i] as const))('furo %s bate com o Excel', (_n, i) => {
    expect(profundidadeObjetiva(furos[i], fogo)).toBe(gabarito.furos[i].profundidadeObjetivaExcel);
  });
});

describe('calcularTotais', () => {
  it('bate com o gabarito', () => {
    const t = calcularTotais(furos, fogo);
    const e = gabarito.totaisEsperados;
    expect(t.producao).toBe(e.producao);
    expect(t.extras).toBe(e.extras);
    expect(t.regularizacao).toBe(e.regularizacao);
    expect(t.amortecimento).toBe(e.amortecimento);
    expect(t.totalFuros).toBe(e.totalFuros);
    expect(t.perfuracaoTotalM).toBeCloseTo(335.6, 6);
  });
});

describe('ROTULO_TIPO', () => {
  it('rótulos em português', () => {
    expect(ROTULO_TIPO).toEqual({
      producao: 'Produção', extra: 'Extra', regularizacao_praca: 'Regularização (praça)',
      regularizacao_pe: 'Regularização (pé do banco)', amortecimento: 'Amortecimento',
    });
  });
});
