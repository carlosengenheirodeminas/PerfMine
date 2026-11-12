import { describe, it, expect } from 'vitest';
import gabarito from '../../tests/fixtures/gabarito-fogo-1234.json';
import type { PontoUTM } from '../core/tipos';
import { envoltoriaConvexa, poligonoAutomatico, folgaPadrao, areaPoligono, pontoDentro } from './poligono';

const p = (leste: number, norte: number): PontoUTM => ({ leste, norte });

function areaComSinal(v: PontoUTM[]): number {
  let s = 0;
  for (let i = 0; i < v.length; i++) {
    const a = v[i];
    const b = v[(i + 1) % v.length];
    s += (a.leste - v[0].leste) * (b.norte - v[0].norte) - (b.leste - v[0].leste) * (a.norte - v[0].norte);
  }
  return s / 2;
}

describe('envoltoriaConvexa', () => {
  it('quadrado com ponto interno -> 4 vértices, área 100', () => {
    const h = envoltoriaConvexa([p(0, 0), p(0, 10), p(10, 10), p(10, 0), p(5, 5)]);
    expect(h).toHaveLength(4);
    expect(areaPoligono(h)).toBeCloseTo(100, 9);
  });

  it('casos degenerados não lançam e não alteram a entrada', () => {
    expect(envoltoriaConvexa([])).toEqual([]);
    expect(envoltoriaConvexa([p(1, 1)])).toEqual([p(1, 1)]);
    expect(envoltoriaConvexa([p(1, 1), p(1, 1), p(2, 2)])).toHaveLength(2);
    const entrada = [p(0, 8), p(0, 0), p(0, 4)];
    const copia = entrada.map((x) => ({ ...x }));
    expect(envoltoriaConvexa(entrada)).toHaveLength(2);
    expect(entrada).toEqual(copia);
  });
});

describe('poligonoAutomatico', () => {
  it('lista vazia -> []', () => {
    expect(poligonoAutomatico([], 2)).toEqual([]);
  });

  it('furo único com folga 2 -> octógono', () => {
    const poli = poligonoAutomatico([p(100, 200)], 2);
    expect(poli).toHaveLength(8);
    expect(areaPoligono(poli)).toBeCloseTo(8 * 4 * Math.tan(Math.PI / 8), 6);
  });

  it('3 furos colineares -> área > 0 e todos dentro', () => {
    const furos = [p(0, 0), p(0, 4), p(0, 8)];
    const poli = poligonoAutomatico(furos, 1);
    expect(areaPoligono(poli)).toBeGreaterThan(0);
    for (const f of furos) expect(pontoDentro(f, poli)).toBe(true);
  });

  it('1 furo e 2 furos: área > 0 e todos dentro', () => {
    for (const furos of [[p(5, 5)], [p(5, 5), p(9, 5)]]) {
      const poli = poligonoAutomatico(furos, 2);
      expect(areaPoligono(poli)).toBeGreaterThan(0);
      for (const f of furos) expect(pontoDentro(f, poli)).toBe(true);
    }
  });

  it('gabarito: 34 furos dentro, área maior que a envoltória crua, anti-horário', () => {
    const furos = gabarito.furos.map((f) => p(f.leste, f.norte));
    expect(furos).toHaveLength(34);
    const folga = folgaPadrao(gabarito.fogo.malha);
    expect(folga).toBe(2.25);
    const poli = poligonoAutomatico(furos, folga);
    for (const f of furos) expect(pontoDentro(f, poli)).toBe(true);
    expect(areaPoligono(poli)).toBeGreaterThan(areaPoligono(envoltoriaConvexa(furos)));
    expect(areaComSinal(poli)).toBeGreaterThan(0);
  });
});

describe('pontoDentro', () => {
  const L = [p(0, 0), p(10, 0), p(10, 4), p(4, 4), p(4, 10), p(0, 10)];
  it('polígono em L (não convexo)', () => {
    expect(pontoDentro(p(7, 7), L)).toBe(false); // no entalhe
    expect(pontoDentro(p(2, 8), L)).toBe(true); // no braço vertical
    expect(pontoDentro(p(8, 2), L)).toBe(true); // no braço horizontal
    expect(pontoDentro(p(10, 2), L)).toBe(true); // sobre a aresta
  });
  it('menos de 3 vértices -> false', () => {
    expect(pontoDentro(p(0, 0), [p(0, 0), p(1, 1)])).toBe(false);
  });
});
