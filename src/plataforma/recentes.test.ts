import { describe, it, expect } from 'vitest';
import { adicionarRecente, normalizarPreferencias, removerRecente } from './recentes';

describe('adicionarRecente', () => {
  it('insere no topo', () => {
    expect(adicionarRecente(['C:\\a.perf'], 'C:\\b.perf')).toEqual(['C:\\b.perf', 'C:\\a.perf']);
  });

  it('remove a duplicata e leva o caminho ao topo', () => {
    expect(adicionarRecente(['C:\\a.perf', 'C:\\b.perf'], 'C:\\b.perf')).toEqual(['C:\\b.perf', 'C:\\a.perf']);
  });

  it('compara sem diferenciar maiusculas e minusculas; a grafia nova vence', () => {
    expect(adicionarRecente(['C:\\Fogos\\A.perf', 'C:\\b.perf'], 'c:\\fogos\\a.PERF')).toEqual([
      'c:\\fogos\\a.PERF',
      'C:\\b.perf',
    ]);
  });

  it('corta em 10', () => {
    const lista = Array.from({ length: 10 }, (_, i) => `C:\\f${i}.perf`);
    const r = adicionarRecente(lista, 'C:\\novo.perf');
    expect(r).toHaveLength(10);
    expect(r[0]).toBe('C:\\novo.perf');
    expect(r).not.toContain('C:\\f9.perf');
  });

  it('respeita o maximo informado', () => {
    expect(adicionarRecente(['a', 'b', 'c'], 'd', 2)).toEqual(['d', 'a']);
  });
});

describe('removerRecente', () => {
  it('tira o caminho, sem diferenciar maiusculas, e mantem a ordem dos demais', () => {
    expect(removerRecente(['C:\\a.perf', 'C:\\Fogos\\B.perf', 'C:\\c.perf'], 'c:\\fogos\\b.PERF')).toEqual(['C:\\a.perf', 'C:\\c.perf']);
  });
  it('caminho que nao esta na lista nao muda nada', () => {
    expect(removerRecente(['C:\\a.perf'], 'C:\\z.perf')).toEqual(['C:\\a.perf']);
  });
});

describe('normalizarPreferencias', () => {
  const padrao = { recentes: [], litologias: [], mudo: false, tema: 'claro' };

  it('lixo vira o padrao', () => {
    expect(normalizarPreferencias(null)).toEqual(padrao);
    expect(normalizarPreferencias('x')).toEqual(padrao);
    expect(normalizarPreferencias(42)).toEqual(padrao);
    expect(normalizarPreferencias([1, 2])).toEqual(padrao);
  });

  it('objeto parcial e mesclado com o padrao', () => {
    expect(normalizarPreferencias({ mudo: true })).toEqual({ recentes: [], litologias: [], mudo: true, tema: 'claro' });
    expect(normalizarPreferencias({ recentes: ['a.perf'] })).toEqual({
      recentes: ['a.perf'],
      litologias: [],
      mudo: false,
      tema: 'claro',
    });
  });

  it('descarta entradas que nao sao texto e campos de tipo errado', () => {
    expect(normalizarPreferencias({ recentes: ['a', 3, null, 'b'], litologias: 'x', mudo: 'sim' })).toEqual({
      recentes: ['a', 'b'],
      litologias: [],
      mudo: false,
      tema: 'claro',
    });
  });

  it('aceita apenas claro e escuro como tema', () => {
    expect(normalizarPreferencias({ tema: 'escuro' }).tema).toBe('escuro');
    expect(normalizarPreferencias({ tema: 'azul' }).tema).toBe('claro');
    expect(normalizarPreferencias({}).tema).toBe('claro');
  });

  it('limita recentes a 10', () => {
    const muitos = Array.from({ length: 15 }, (_, i) => `f${i}`);
    expect(normalizarPreferencias({ recentes: muitos }).recentes).toHaveLength(10);
  });
});
