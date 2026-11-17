import { describe, it, expect } from 'vitest';
import { conferirFuro, resumirConferencia, type StatusFuro } from './conferencia';
import { profundidadeObjetiva } from './furos';
import type { ParametrosFogo } from './tipos';

describe('conferência depende da inclinação (objetiva = comprimento)', () => {
  it('Perf. 11,2 com tolerância 0,2: OK a 15° (objetiva 11,2) e profundo a 0° (objetiva 10,9)', () => {
    const f = { nome: '1', norte: 0, leste: 0, cota: 302 + 10.85 - 1.0 };
    const fogo = (inc: number): ParametrosFogo => ({
      numero: '', poligono: '', dataMarcacao: '', litologia: '', operador: '', turno: '',
      fusoEpsg: 31981, cotaObjetiva: 302, alturaBanco: 10,
      malha: { afastamento: 4, espacamento: 4.5 },
      producao: { diametroPol: 6, subfuracao: 1.0, inclinacao: inc },
      amortecimento: { diametroPol: 6, subfuracao: 0.5, espacamento: 4, inclinacao: 0 },
      regularizacao: { inclinacao: 0 }, tolerancia: 0.2,
    });
    expect(conferirFuro(profundidadeObjetiva(f, fogo(15)), 11.2, null, 0.2).status).toBe('ok');
    expect(conferirFuro(profundidadeObjetiva(f, fogo(0)), 11.2, null, 0.2).status).toBe('profundo');
  });
});

describe('conferirFuro com objetiva inválida (inclinação inválida dá NaN)', () => {
  it('não medido, não perfurado e fechado não dependem da objetiva', () => {
    expect(conferirFuro(NaN, null, null, 0.5).status).toBe('nao_medido');
    expect(conferirFuro(NaN, 0, null, 0.5).status).toBe('nao_perfurado');
    expect(conferirFuro(NaN, null, 0, 0.5).status).toBe('nao_perfurado');
    expect(conferirFuro(NaN, 11.2, 10.4, 0.5).status).toBe('fechado');
  });

  it('o que dependeria da objetiva volta como não medido, com todos os desvios nulos', () => {
    for (const [perf, desmonte] of [[11, null], [null, 11], [11, 11.1]] as const) {
      const r = conferirFuro(NaN, perf, desmonte, 0.5);
      expect(r.status).toBe('nao_medido');
      expect(r.desvioPerf).toBeNull();
      expect(r.desvioDesmonte).toBeNull();
      expect(r.desvioDesmontePerf).toBeNull();
    }
  });

  it('nunca devolve ok nem NaN nos desvios', () => {
    const r = conferirFuro(NaN, 11, 11, 0.5);
    expect(r.status).not.toBe('ok');
    expect([r.desvioPerf, r.desvioDesmonte].every((d) => d === null)).toBe(true);
  });

  it('o fechado mantém o desvio Desmonte − Perf. (não depende da objetiva) e anula os outros', () => {
    const r = conferirFuro(NaN, 11.2, 10.4, 0.5);
    expect(r.desvioDesmontePerf).toBe(-0.8);
    expect(r.desvioPerf).toBeNull();
    expect(r.desvioDesmonte).toBeNull();
  });
});

describe('conferirFuro', () => {
  const casos: [number | null, number | null, StatusFuro][] = [
    [null, null, 'nao_medido'],
    [0, null, 'nao_perfurado'],
    [0, 0, 'nao_perfurado'],
    [11.2, 10.4, 'fechado'],
    [10.3, null, 'raso'],
    [11.6, null, 'profundo'],
    [11.4, 11.2, 'ok'],
    [null, 10.2, 'raso'],
    [10.5, null, 'ok'],
    [null, 0, 'nao_perfurado'],
    [11.2, 0, 'fechado'],
  ];

  it.each(casos)('objetiva 11,0: perf %s, desmonte %s => %s', (perf, desmonte, esperado) => {
    expect(conferirFuro(11.0, perf, desmonte, 0.5).status).toBe(esperado);
  });

  it('calcula os desvios com 2 casas', () => {
    const r = conferirFuro(11.0, 11.4, 11.2, 0.5);
    expect(r.desvioPerf).toBe(0.4);
    expect(r.desvioDesmonte).toBe(0.2);
    expect(r.desvioDesmontePerf).toBe(-0.2);
  });

  it('limite exato é OK mesmo com ruído binário (objetiva 10,9)', () => {
    expect(conferirFuro(10.9, 10.4, null, 0.5).status).toBe('ok');
    expect(conferirFuro(10.9, 11.4, null, 0.5).status).toBe('ok');
  });
});

describe('resumirConferencia', () => {
  it('conta por status e calcula % OK sobre os medidos', () => {
    const resultados = [
      conferirFuro(11, 11.4, 11.2, 0.5),
      conferirFuro(11, 11.0, null, 0.5),
      conferirFuro(11, 10.3, null, 0.5),
      conferirFuro(11, null, null, 0.5),
    ];
    const r = resumirConferencia(resultados);
    expect(r.ok).toBe(2);
    expect(r.raso).toBe(1);
    expect(r.nao_medido).toBe(1);
    expect(r.percentualOk).toBeCloseTo(66.67, 2);
  });

  it('sem furos medidos, percentualOk é 0', () => {
    expect(resumirConferencia([]).percentualOk).toBe(0);
  });
});
