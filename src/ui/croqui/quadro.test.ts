import { describe, expect, it } from 'vitest';
import type { Furo } from '../../core/tipos';
import { escolherLayout } from '../../geo/escala';
import { folgaPadrao, poligonoAutomatico } from '../../geo/poligono';
import { fogoGabarito, furosGabarito } from './gabaritoParaTeste';
import { layoutDoCroqui } from './quadro';
import { extensaoFuros, origemFuros, utmParaMm } from './rotulos';

const pequeno: Furo[] = [
  [0, 0],
  [17, 0],
  [0, 10],
  [17, 10],
  [8.5, 5],
].map(([l, n], i) => ({ nome: String(i + 1), norte: 8273100 + n, leste: 600200 + l, cota: 311 }));

function largurasDoPoligonoMm(furos: Furo[], poligono: ReturnType<typeof poligonoAutomatico>, escala: number) {
  const o = origemFuros(furos)!;
  const pts = poligono.map((p) => utmParaMm(p, o, escala));
  const xs = pts.map((p) => p.x);
  const ys = pts.map((p) => p.y);
  return { largura: Math.max(...xs) - Math.min(...xs), altura: Math.max(...ys) - Math.min(...ys) };
}

describe('layoutDoCroqui: cabe', () => {
  it('repassa cabe do escolherLayout: true no fogo pequeno, false com um furo a 5 km dos outros', () => {
    expect(layoutDoCroqui(pequeno, [], 'A4').cabe).toBe(true);
    const longe: Furo[] = [...pequeno, { nome: '99', norte: 8273100 + 5000, leste: 600200, cota: 311 }];
    const l = layoutDoCroqui(longe, [], 'A4');
    expect(l.cabe).toBe(false);
    expect(l.escala).toBe(5000);
  });
});

describe('layoutDoCroqui', () => {
  it('um fogo pequeno (17 x 10 m) com polígono automático cabe na área útil', () => {
    const poligono = poligonoAutomatico(pequeno, folgaPadrao(fogoGabarito.malha));
    const layout = layoutDoCroqui(pequeno, poligono, 'A4');
    const { largura, altura } = largurasDoPoligonoMm(pequeno, poligono, layout.escala);
    expect(largura).toBeLessThanOrEqual(layout.areaUtilMm.largura);
    expect(altura).toBeLessThanOrEqual(layout.areaUtilMm.altura);
  });

  it('reproduz o bug: só pelos furos (10 x 20 m, folga 2,25 m) o polígono sairia da folha', () => {
    const furos: Furo[] = [[0, 0], [10, 0], [0, 20], [10, 20], [5, 10]].map(([l, n], i) => ({
      nome: String(i + 1), norte: 8273100 + n, leste: 600200 + l, cota: 311,
    }));
    const poligono = poligonoAutomatico(furos, folgaPadrao({ afastamento: 4.5, espacamento: 4 }));
    const dim = (l: { escala: number }) => largurasDoPoligonoMm(furos, poligono, l.escala);

    // (a) layout só pela extensão dos furos: o polígono estoura a área útil
    const soFuros = escolherLayout(extensaoFuros(furos), 'A4');
    expect(
      dim(soFuros).largura > soFuros.areaUtilMm.largura || dim(soFuros).altura > soFuros.areaUtilMm.altura,
    ).toBe(true);

    // (b) layoutDoCroqui usa furos + polígono: escala maior e o polígono cabe
    const layout = layoutDoCroqui(furos, poligono, 'A4');
    expect(layout.escala).toBeGreaterThan(soFuros.escala);
    expect(dim(layout).largura).toBeLessThanOrEqual(layout.areaUtilMm.largura);
    expect(dim(layout).altura).toBeLessThanOrEqual(layout.areaUtilMm.altura);
  });

  it('o gabarito continua em 1:200', () => {
    const poligono = poligonoAutomatico(furosGabarito, folgaPadrao(fogoGabarito.malha));
    expect(layoutDoCroqui(furosGabarito, poligono, 'A4').escala).toBe(200);
  });

  it('furos e vértices sem coordenada válida são ignorados', () => {
    const furos = [...pequeno, { nome: 'X', norte: NaN, leste: 1, cota: 1 }];
    const poligono = [...poligonoAutomatico(pequeno, 1.75), { norte: NaN, leste: NaN }];
    expect(layoutDoCroqui(furos, poligono, 'A4').escala).toBe(layoutDoCroqui(pequeno, poligonoAutomatico(pequeno, 1.75), 'A4').escala);
  });
});
