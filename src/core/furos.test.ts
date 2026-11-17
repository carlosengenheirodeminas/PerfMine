import { describe, it, expect } from 'vitest';
import gabarito from '../../tests/fixtures/gabarito-fogo-1234.json';
import type { Furo, ParametrosFogo } from './tipos';
import {
  normalizarNome, classificarFuro, profundidadeObjetiva, calcularTotais, ROTULO_TIPO,
  alturaVerticalBruta, alturaVertical, inclinacaoDoFuro, comprimentoPerfurado,
} from './furos';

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

describe('comprimento perfurado com inclinação', () => {
  const comInc = (producao: number, amortecimento: number, regularizacao: number): ParametrosFogo => ({
    ...fogo,
    producao: { ...fogo.producao, inclinacao: producao },
    amortecimento: { ...fogo.amortecimento, inclinacao: amortecimento },
    regularizacao: { inclinacao: regularizacao },
  });
  const porNome = (n: string) => furos.find((f) => f.nome === n)!;

  it('altura vertical exata de 10,9 m a 15° dá 11,3 m', () => {
    const f: Furo = { nome: '1', norte: 0, leste: 0, cota: fogo.cotaObjetiva + 10.9 - fogo.producao.subfuracao };
    expect(comprimentoPerfurado(f, comInc(15, 0, 0))).toBe(11.3);
  });

  it('furo 1 do gabarito com produção a 15° dá 11,2 m (arredonda uma vez) e altura vertical 10,9', () => {
    const f = porNome('1');
    expect(alturaVerticalBruta(f, fogo)).toBeCloseTo(10.85, 9);
    expect(alturaVertical(f, fogo)).toBe(10.9);
    expect(comprimentoPerfurado(f, comInc(15, 0, 0))).toBe(11.2);
    expect(profundidadeObjetiva(f, comInc(15, 0, 0))).toBe(11.2);
  });

  it('A1 com amortecimento a 10° dá 11,0 m', () => {
    expect(comprimentoPerfurado(porNome('A1'), comInc(0, 10, 0))).toBe(11.0);
  });

  it('RC1 e RB1 usam o bloco regularização (0°) mesmo com produção a 15°', () => {
    const p = comInc(15, 0, 0);
    expect(comprimentoPerfurado(porNome('RC1'), p)).toBe(1.6);
    expect(comprimentoPerfurado(porNome('RB1'), p)).toBe(1.4);
  });

  it('inclinacaoDoFuro escolhe o bloco pelo tipo', () => {
    const p = comInc(15, 10, 5);
    expect(inclinacaoDoFuro(porNome('1'), p)).toBe(15);
    expect(inclinacaoDoFuro({ ...porNome('1'), nome: 'E1' }, p)).toBe(15);
    expect(inclinacaoDoFuro(porNome('A1'), p)).toBe(10);
    expect(inclinacaoDoFuro(porNome('RC1'), p)).toBe(5);
    expect(inclinacaoDoFuro(porNome('RB1'), p)).toBe(5);
  });

  it('produção 15°, amortecimento 10°, regularização 0° soma 346,1 m', () => {
    expect(calcularTotais(furos, comInc(15, 10, 0)).perfuracaoTotalM).toBeCloseTo(346.1, 6);
  });

  it.each([NaN, Infinity, -1, 90, 95])('inclinação %s dá comprimento NaN (nunca Infinity nem negativo)', (inc) => {
    expect(comprimentoPerfurado(porNome('1'), comInc(inc, 0, 0))).toBeNaN();
  });

  it('calcularTotais não quebra com inclinação inválida: perfuração total NaN', () => {
    const t = calcularTotais(furos, comInc(NaN, 0, 0));
    expect(t.perfuracaoTotalM).toBeNaN();
    expect(t.totalFuros).toBe(34);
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
