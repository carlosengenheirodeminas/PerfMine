import { describe, it, expect } from 'vitest';
import { conferirFuro, resumirConferencia, type StatusFuro } from './conferencia';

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
