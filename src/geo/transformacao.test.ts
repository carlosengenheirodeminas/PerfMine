import { describe, it, expect } from 'vitest';
import type { PontoControle } from '../core/tipos';
import { ajustarSemelhanca, pixelParaUTM, utmParaPixel, escalaMetrosPorPixel } from './transformacao';

const ESCALA = 0.05;
const ROT = (30 * Math.PI) / 180;
const A = ESCALA * Math.cos(ROT);
const B = ESCALA * Math.sin(ROT);
const TX = 600000;
const TY = 8273000;

function ponto(px: number, py: number): PontoControle {
  // v = −py
  return { px, py, leste: A * px - B * -py + TX, norte: B * px + A * -py + TY };
}

const quatro = [ponto(400, 300), ponto(3600, 450), ponto(3500, 2700), ponto(500, 2600)];

describe('ajustarSemelhanca', () => {
  it('recupera a transformação com 2 pontos', () => {
    const { transformacao: t } = ajustarSemelhanca([ponto(400, 300), ponto(3500, 2700)]);
    expect(t.a).toBeCloseTo(A, 6);
    expect(t.b).toBeCloseTo(B, 6);
    expect(t.tx).toBeCloseTo(TX, 6);
    expect(t.ty).toBeCloseTo(TY, 6);
  });

  it('com 2 pontos o RMS é nulo e os resíduos são ~0', () => {
    const r = ajustarSemelhanca([ponto(400, 300), ponto(3500, 2700)]);
    expect(r.rms).toBeNull();
    expect(r.residuos).toHaveLength(2);
    r.residuos.forEach((x) => expect(x).toBeLessThan(1e-6));
  });

  it('com 4 pontos sem ruído o RMS é ~0', () => {
    const r = ajustarSemelhanca(quatro);
    expect(r.rms).not.toBeNull();
    expect(r.rms as number).toBeLessThan(1e-6);
  });

  it('com ruído em 1 ponto, o maior resíduo é o dele', () => {
    const pts = quatro.map((p) => ({ ...p }));
    pts[2].leste += 0.1;
    const r = ajustarSemelhanca(pts);
    expect(r.rms as number).toBeGreaterThan(0);
    const maior = r.residuos.indexOf(Math.max(...r.residuos));
    expect(maior).toBe(2);
  });

  it('ida e volta pixel → UTM → pixel', () => {
    const { transformacao: t } = ajustarSemelhanca(quatro);
    const u = pixelParaUTM(t, 1234.5, 987.25);
    const p = utmParaPixel(t, u);
    expect(p.px).toBeCloseTo(1234.5, 6);
    expect(p.py).toBeCloseTo(987.25, 6);
  });

  it('escala em m/px', () => {
    const { transformacao: t } = ajustarSemelhanca(quatro);
    expect(escalaMetrosPorPixel(t)).toBeCloseTo(ESCALA, 9);
  });

  it('norte para cima: ponto mais baixo na foto tem norte menor (v = −py)', () => {
    const t = { a: 0.05, b: 0, tx: 600000, ty: 8273000 };
    const alto = pixelParaUTM(t, 100, 100);
    const baixo = pixelParaUTM(t, 100, 500);
    expect(baixo.norte).toBeLessThan(alto.norte);
    expect(baixo.leste).toBeCloseTo(alto.leste, 9);
  });

  it('1 ponto lança erro', () => {
    expect(() => ajustarSemelhanca([ponto(1, 1)])).toThrow('São necessários pelo menos 2 pontos de controle');
  });

  it('pontos coincidentes na foto lançam erro', () => {
    expect(() => ajustarSemelhanca([ponto(100, 100), ponto(100, 100)])).toThrow(/mesmo lugar da foto/);
  });
});
