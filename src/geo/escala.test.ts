import { describe, it, expect } from 'vitest';
import { escolherLayout, passoGrade } from './escala';

describe('escolherLayout', () => {
  it('100 x 40 m em A4 -> paisagem 1:500', () => {
    const l = escolherLayout({ largura: 100, altura: 40 }, 'A4');
    expect(l.orientacao).toBe('paisagem');
    expect(l.escala).toBe(500);
    expect(l.areaUtilMm).toEqual({ largura: 277, altura: 155 });
  });
  it('40 x 100 m em A4 -> retrato 1:500', () => {
    const l = escolherLayout({ largura: 40, altura: 100 }, 'A4');
    expect(l.orientacao).toBe('retrato');
    expect(l.escala).toBe(500);
  });
  it('A3: 200 x 100 m -> paisagem 1:750', () => {
    // Com folga: 220 x 110 m. Paisagem (400 x 242 mm): 1:750 -> 293 x 147 mm cabe; 1:500 -> 440 mm nao cabe.
    // Retrato (277 x 365 mm): 1:750 -> 293 mm > 277 nao cabe; 1:1000 -> 220 x 110 mm cabe.
    // Menor escala: paisagem 750.
    const l = escolherLayout({ largura: 200, altura: 100 }, 'A3');
    expect(l.folha).toBe('A3');
    expect(l.orientacao).toBe('paisagem');
    expect(l.escala).toBe(750);
    expect(l.areaUtilMm).toEqual({ largura: 400, altura: 242 });
  });
  it('cabe: true quando alguma escala até 1:5000 serve', () => {
    expect(escolherLayout({ largura: 100, altura: 40 }, 'A4').cabe).toBe(true);
    // 1 000 x 100 m (1 100 x 110 m com folga): em 1:5000 cabe na paisagem (220 x 22 mm), não no retrato
    const l = escolherLayout({ largura: 1000, altura: 100 }, 'A4');
    expect(l.cabe).toBe(true);
    expect(l.escala).toBe(5000);
    expect(l.orientacao).toBe('paisagem');
  });
  it('cabe: false quando nem 1:5000 cabe (fogo de 3 km), e a escala fica em 1:5000', () => {
    const l = escolherLayout({ largura: 3000, altura: 3000 }, 'A4');
    expect(l.cabe).toBe(false);
    expect(l.escala).toBe(5000);
    expect(escolherLayout({ largura: 3000, altura: 3000 }, 'A3').cabe).toBe(false);
    // no A3 o mesmo fogo de 1,5 km ainda cabe em 1:5000 (paisagem 400 mm: 1 650 m / 5 = 330 mm)
    expect(escolherLayout({ largura: 1500, altura: 500 }, 'A3').cabe).toBe(true);
  });
  it('empate de escala -> retrato', () => {
    // 10 x 10 m -> 11 x 11 m -> 1:100 = 110 x 110 mm cabe nas duas orientacoes.
    const l = escolherLayout({ largura: 10, altura: 10 }, 'A4');
    expect(l.escala).toBe(100);
    expect(l.orientacao).toBe('retrato');
  });
});

describe('passoGrade', () => {
  it('45 m -> 10', () => expect(passoGrade(45)).toBe(10));
  it('300 m -> 50', () => expect(passoGrade(300)).toBe(50));
  it('800 m -> 100', () => expect(passoGrade(800)).toBe(100));
  it('2 000 m -> 250 (200 daria 10 linhas; 250 dá 8)', () => expect(passoGrade(2000)).toBe(250));
  it('8 273 000 m -> 2 000 000 (1 000 000 daria mais de 8 linhas)', () => expect(passoGrade(8273000)).toBe(2000000));
  it('nunca passa de 8 linhas, qualquer que seja a extensão', () => {
    for (const ext of [1, 45, 801, 3333, 99999, 1e6, 8273000, 1e9]) {
      expect(ext / passoGrade(ext)).toBeLessThanOrEqual(8);
    }
  });
  it('extensão inválida -> passo padrão 5', () => {
    for (const ext of [0, -10, NaN, Infinity]) expect(passoGrade(ext)).toBe(5);
  });
});
