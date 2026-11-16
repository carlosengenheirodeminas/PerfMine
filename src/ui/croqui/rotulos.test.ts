import { describe, expect, it } from 'vitest';
import type { Furo } from '../../core/tipos';
import { ESTILO_PADRAO, estiloComEscala } from './estiloCroqui';
import { furosGabarito, profundidadesGabarito } from './gabaritoParaTeste';
import { contarSobreposicoes, posicionarFurosMm, posicionarRotulos } from './rotulos';

const doisFuros = (distanciaM: number): Furo[] => [
  { nome: '1', norte: 8273100, leste: 600200, cota: 311 },
  { nome: '2', norte: 8273100, leste: 600200 + distanciaM, cota: 311 },
];

function sobreposicoes(furos: Furo[], escala: number) {
  const rotulos = posicionarRotulos(furos, [10.9, 10.9], escala, ESTILO_PADRAO);
  return contarSobreposicoes(rotulos, posicionarFurosMm(furos, escala), ESTILO_PADRAO.raioSimboloMm);
}

describe('posicionarRotulos', () => {
  it('gera um rótulo de nome e um de profundidade por furo do gabarito a 1:500 (68)', () => {
    const rotulos = posicionarRotulos(furosGabarito, profundidadesGabarito, 500, ESTILO_PADRAO);
    expect(rotulos).toHaveLength(68);
    expect(rotulos.filter((r) => r.texto === '10,9').length).toBeGreaterThan(0);
  });

  it('o nome fica acima do símbolo e a profundidade abaixo', () => {
    const [nome, prof] = posicionarRotulos([doisFuros(4)[0]], [10.9], 500, ESTILO_PADRAO);
    expect(nome.texto).toBe('1');
    expect(prof.texto).toBe('10,9');
    expect(nome.caixaMm.y + nome.caixaMm.h).toBeLessThan(prof.caixaMm.y);
  });

  it('furo sem coordenada válida não ganha rótulo', () => {
    const furos: Furo[] = [...doisFuros(4), { nome: '3', norte: NaN, leste: 1, cota: 1 }];
    expect(posicionarRotulos(furos, [1, 2, 3], 500, ESTILO_PADRAO)).toHaveLength(4);
  });
});

describe('contarSobreposicoes', () => {
  it('é 0 para dois furos a 4 m de distância a 1:250', () => {
    expect(sobreposicoes(doisFuros(4), 250)).toBe(0);
  });

  it('é maior que 0 para dois furos a 0,5 m de distância a 1:1000', () => {
    expect(sobreposicoes(doisFuros(0.5), 1000)).toBeGreaterThan(0);
  });

  it('um rótulo nunca conta contra o próprio furo', () => {
    const furos = [doisFuros(4)[0]];
    // afastamento negativo faria a caixa invadir o próprio símbolo
    const estilo = { ...ESTILO_PADRAO, afastamentoRotuloMm: -1 };
    const rotulos = posicionarRotulos(furos, [10.9], 250, estilo);
    expect(contarSobreposicoes(rotulos, posicionarFurosMm(furos, 250), estilo.raioSimboloMm)).toBe(0);
  });
});

describe('estiloComEscala', () => {
  it('multiplica fontes e afastamento, mas não o raio do símbolo', () => {
    const e = estiloComEscala(ESTILO_PADRAO, 1.5);
    expect(e.fonteNomePt).toBeCloseTo(12);
    expect(e.fonteProfPt).toBeCloseTo(10.5);
    expect(e.afastamentoRotuloMm).toBeCloseTo(1.2);
    expect(e.raioSimboloMm).toBe(ESTILO_PADRAO.raioSimboloMm);
  });
});
