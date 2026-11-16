import { describe, expect, it } from 'vitest';
import { ZOOM_MAX, ZOOM_MIN, VISTA_INICIAL, arrastar, barraEscala, pixelParaMm, zoomEm } from './vista';

const naTela = (v: { x: number; y: number; k: number }, p: { x: number; y: number }) => ({
  x: (p.x - v.x) / v.k,
  y: (p.y - v.y) / v.k,
});

describe('vista', () => {
  it('o zoom em torno de um ponto mantém esse ponto parado', () => {
    const v0 = { x: 30, y: -12, k: 1.5 };
    const p = { x: 400, y: 250 };
    const antes = naTela(v0, p);
    const v1 = zoomEm(v0, 1.8, p);
    const depois = naTela(v1, p);
    expect(v1.k).toBeCloseTo(2.7);
    expect(depois.x).toBeCloseTo(antes.x);
    expect(depois.y).toBeCloseTo(antes.y);
  });

  it('o zoom respeita os limites', () => {
    expect(zoomEm(VISTA_INICIAL, 1000, { x: 0, y: 0 }).k).toBe(ZOOM_MAX);
    expect(zoomEm(VISTA_INICIAL, 0.0001, { x: 0, y: 0 }).k).toBe(ZOOM_MIN);
  });

  it('arrastar move a origem', () => {
    expect(arrastar({ x: 10, y: 20, k: 2 }, 5, -7)).toEqual({ x: 15, y: 13, k: 2 });
  });

  it('a barra de escala escolhe um comprimento redondo perto do alvo', () => {
    const b = barraEscala(2.4, 120); // 2,4 px por metro: 50 m = 120 px
    expect(b.metros).toBe(50);
    expect(b.px).toBeCloseTo(120);
    expect(barraEscala(0.1, 120).metros).toBe(1000);
  });
});

describe('pixelParaMm', () => {
  it('desfaz o encaixe do desenho e a vista', () => {
    const tam = { w: 800, h: 400 };
    const area = { largura: 190, altura: 242 };
    // sem zoom: o canto superior esquerdo do desenho fica na folga horizontal de centralização
    const fit = 400 / 242;
    const offX = (800 - 190 * fit) / 2;
    const m = pixelParaMm({ x: 0, y: 0, k: 1 }, { x: offX + 19 * fit, y: 24.2 * fit }, tam, area);
    expect(m.x).toBeCloseTo(19);
    expect(m.y).toBeCloseTo(24.2);
    const z = pixelParaMm({ x: 100, y: 50, k: 2 }, { x: 100 + 2 * (offX + 19 * fit), y: 50 + 2 * 24.2 * fit }, tam, area);
    expect(z.x).toBeCloseTo(19);
    expect(z.y).toBeCloseTo(24.2);
  });
});
