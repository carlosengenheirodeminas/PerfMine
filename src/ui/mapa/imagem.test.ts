// @vitest-environment node
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import malha from '../../../tests/fixtures/malha-4x6-60furos.json';
import type { PontoControle } from '../../core/tipos';
import { writeArrayBuffer } from 'geotiff';
import { compativelComFogo, lerInfoGeoTiff, rasterParaExibicao } from '../../geo/geotiff';
import { ajustarSemelhanca, escalaMetrosPorPixel } from '../../geo/transformacao';
import { lerNumeroBR } from '../../saidas/importacao';
import { calcularQuadro } from '../croqui/quadro';
import { analisarGeoTiff, avaliarAlinhamento, mapeamentoFoto, mapeamentoGeoTiff, matrizSvg, pixelDoFuroFoto, pixelDoFuroGeoTiff } from './imagem';

// Em ambiente node não existe ImageData: polyfill mínimo, só para o teste.
if (typeof (globalThis as { ImageData?: unknown }).ImageData === 'undefined') {
  (globalThis as { ImageData?: unknown }).ImageData = class {
    data: Uint8ClampedArray;
    width: number;
    height: number;
    constructor(data: Uint8ClampedArray, width: number, height: number) {
      this.data = data;
      this.width = width;
      this.height = height;
    }
  };
}

const PASTA = resolve(__dirname, '../../../tests/fixtures/drone');
const bytes = (nome: string): ArrayBuffer => {
  const b = readFileSync(resolve(PASTA, nome));
  return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer;
};
const furos = malha.furos;

/** Luminância média do raster exibido em um conjunto de pixels. */
function luminancia(raster: { data: Uint8ClampedArray; width: number }) {
  const lum = (i: number, j: number) => {
    const o = (j * raster.width + i) * 4;
    return 0.299 * raster.data[o] + 0.587 * raster.data[o + 1] + 0.114 * raster.data[o + 2];
  };
  return {
    lum,
    media: (pts: [number, number][]) => pts.reduce((s, [i, j]) => s + lum(i, j), 0) / pts.length,
  };
}
const vizinhanca3x3 = (ci: number, cj: number): [number, number][] => {
  const v: [number, number][] = [];
  for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) v.push([ci + di, cj + dj]);
  return v;
};
/** Anel de pixels com raios r1 e r2 (em pixels) em volta de (px, py). */
const anel = (px: number, py: number, r1: number, r2: number): [number, number][] => {
  const v: [number, number][] = [];
  for (let a = 0; a < 16; a++) {
    const r = a % 2 === 0 ? r1 : r2;
    v.push([Math.round(px + r * Math.cos((a * Math.PI) / 8)), Math.round(py + r * Math.sin((a * Math.PI) / 8))]);
  }
  return v;
};

describe('GeoTIFF reduzido em 21S (60 furos, sem pontos de controle)', () => {
  const buf = bytes('ortomosaico_fogo60_EPSG31981_reduzido.tif');

  it('tem a mesma extensão do ortomosaico original (a menos de 1 pixel reduzido)', async () => {
    const info = await lerInfoGeoTiff(buf);
    expect(info.epsg).toBe(31981);
    expect(info.pixelX).toBeCloseTo(0.2, 9);
    expect(info.pixelY).toBeCloseTo(0.2, 9);
    expect(Math.abs(info.origem.leste - 195795)).toBeLessThan(0.2);
    expect(Math.abs(info.origem.norte - 8002266)).toBeLessThan(0.2);
    expect(Math.abs(info.origem.leste + info.largura * info.pixelX - 195900)).toBeLessThan(0.2);
    expect(Math.abs(info.origem.norte - info.altura * info.pixelY - 8002137)).toBeLessThan(0.2);
  });

  // A boca de 9 cm não sobrevive à redução para 20 cm/pixel; o que sobra é o cone de pó claro (raio ~0,5 m).
  it('o pixel previsto de cada furo cai no cone de pó: centro claramente mais claro que o solo a 0,8-1 m', async () => {
    const info = await lerInfoGeoTiff(buf);
    const raster = await rasterParaExibicao(buf);
    expect(raster.width).toBe(info.largura);
    const mapa = mapeamentoGeoTiff(info, raster.width, raster.height);
    const { lum, media } = luminancia(raster);
    let pior = Infinity;
    for (const f of furos) {
      const { px, py } = pixelDoFuroGeoTiff(mapa, f);
      const ci = Math.floor(px);
      const cj = Math.floor(py);
      const margem = media(vizinhanca3x3(ci, cj)) / media(anel(px, py, 4, 5)) - 1;
      pior = Math.min(pior, margem);
      expect(margem, `furo ${f.nome}`).toBeGreaterThanOrEqual(0.15);
      // o pixel mais claro da janela 7x7 fica a no máximo 2 pixels (40 cm) do previsto
      let melhor = { v: -1, di: 0, dj: 0 };
      for (let dj = -3; dj <= 3; dj++) for (let di = -3; di <= 3; di++) {
        const v = lum(ci + di, cj + dj);
        if (v > melhor.v) melhor = { v, di, dj };
      }
      expect(Math.max(Math.abs(melhor.di), Math.abs(melhor.dj)), `pico do furo ${f.nome}`).toBeLessThanOrEqual(2);
    }
    console.log('menor contraste do cone (centro/anel - 1), reduzido 20 cm:', pior.toFixed(3));
  });

  // Conferência com o original de 5 cm/pixel (10 MB, fora do git): roda só onde o arquivo existe.
  const ORIGINAL = resolve(__dirname, '../../../imagens_drone_fogo60/drone/ortomosaico_fogo60_EPSG31981.tif');
  it.skipIf(!existsSync(ORIGINAL))('no original de 5 cm/pixel a boca escura de cada furo está no pixel previsto', async () => {
    const orig = readFileSync(ORIGINAL);
    const ab = orig.buffer.slice(orig.byteOffset, orig.byteOffset + orig.byteLength) as ArrayBuffer;
    const info = await lerInfoGeoTiff(ab);
    const raster = await rasterParaExibicao(ab);
    const mapa = mapeamentoGeoTiff(info, raster.width, raster.height);
    const { media } = luminancia(raster);
    let pior = Infinity;
    for (const f of furos) {
      const { px, py } = pixelDoFuroGeoTiff(mapa, f);
      const margem = 1 - media(vizinhanca3x3(Math.floor(px), Math.floor(py))) / media(anel(px, py, 8, 10));
      pior = Math.min(pior, margem);
      expect(margem, `furo ${f.nome}`).toBeGreaterThanOrEqual(0.15);
    }
    console.log('menor escuridão da boca (1 - centro/anel), original 5 cm:', pior.toFixed(3));
  }, 60_000);
});

describe('foto comum com 4 pontos de controle (LEIA-ME)', () => {
  const linhas = readFileSync(resolve(PASTA, 'foto_drone_fogo60_pixels_dos_furos.csv'), 'utf8').trim().split(/\r?\n/).slice(1);
  const gabarito = linhas.map((l) => {
    const c = l.split(';');
    return { furo: c[0], px: lerNumeroBR(c[1])!, py: lerNumeroBR(c[2])!, norte: lerNumeroBR(c[3])!, leste: lerNumeroBR(c[4])! };
  });
  const controle = ['1', '10', '51', '60'].map((n): PontoControle => {
    const g = gabarito.find((x) => x.furo === n)!;
    return { px: g.px, py: g.py, norte: g.norte, leste: g.leste, furo: n };
  });

  it('o CSV tem os 60 furos', () => expect(gabarito).toHaveLength(60));

  it('Helmert: escala 0,04 m/px, rotação 27° e RMS < 0,05 m', () => {
    const r = ajustarSemelhanca(controle);
    const escala = escalaMetrosPorPixel(r.transformacao);
    // convenção verificada: rot = atan2(b, a) com u = px e v = -py; para esta foto dá -27,00° (a foto foi girada 27°, e o sinal depende do sentido adotado)
    const rot = (Math.atan2(r.transformacao.b, r.transformacao.a) * 180) / Math.PI;
    console.log('escala', escala, 'rotação', rot, 'rms', r.rms);
    expect(Math.abs(escala - 0.04)).toBeLessThan(0.002);
    expect(Math.abs(rot - -27)).toBeLessThan(1);
    expect(r.rms).not.toBeNull();
    expect(r.rms!).toBeLessThan(0.05);
  });

  it('os 60 furos previstos caem a no máximo 1,5 px do pixel do CSV', () => {
    const { transformacao } = ajustarSemelhanca(controle);
    let maior = 0;
    for (const g of gabarito) {
      const p = pixelDoFuroFoto(transformacao, g);
      maior = Math.max(maior, Math.hypot(p.px - g.px, p.py - g.py));
    }
    console.log('maior erro em pixels:', maior.toFixed(3));
    expect(maior).toBeLessThanOrEqual(1.5);
  });
});

describe('GeoTIFF em 22S (alerta)', () => {
  it('não é compatível com o fogo em 21S e o fluxo devolve o alerta, sem sobrepor', async () => {
    const buf = bytes('ortomosaico_fogo60_EPSG31982_alerta.tif');
    const info = await lerInfoGeoTiff(buf);
    expect(compativelComFogo(info, 31981)).toBe(false);
    const r = await analisarGeoTiff(buf, 31981);
    expect(r.situacao).toBe('epsg-diferente');
    if (r.situacao === 'ok') throw new Error('não devia sobrepor');
    expect(r.mensagem).toBe(
      'A imagem está em EPSG 31982 (22S) e o fogo em 31981 (21S). O PerfMine não reprojeta imagens: exporte o ortomosaico no fuso do fogo ou use-a como foto comum, com pontos de controle.',
    );
  });

  it('o ortomosaico reduzido em 21S é aceito', async () => {
    const r = await analisarGeoTiff(bytes('ortomosaico_fogo60_EPSG31981_reduzido.tif'), 31981);
    expect(r.situacao).toBe('ok');
  });

  it('arquivo sem georreferência sugere usar como foto comum', async () => {
    const r = await analisarGeoTiff(new ArrayBuffer(8), 31981);
    expect(r.situacao).toBe('sem-georreferencia');
  });
});

describe('GeoTIFF em WGS 84 / UTM', () => {
  const tiff = (epsg: number) =>
    writeArrayBuffer(new Uint8Array(100), {
      width: 10,
      height: 10,
      ModelPixelScale: [0.5, 0.5, 0],
      ModelTiepoint: [0, 0, 0, 600000, 8273200, 0],
      ProjectedCSTypeGeoKey: epsg,
    }) as ArrayBuffer;

  it('32721 com o fogo em 21S: aceito, com o aviso de que é tratado como SIRGAS 2000', async () => {
    const r = await analisarGeoTiff(tiff(32721), 31981);
    expect(r.situacao).toBe('ok');
    if (r.situacao !== 'ok') return;
    expect(r.aviso).toBe(
      'A imagem está em WGS 84 / UTM 21S. O PerfMine a usa como SIRGAS 2000 / UTM 21S: a diferença entre os dois é de poucos centímetros.',
    );
  });

  it.each([
    [32720, 31980, '20S'],
    [32722, 31982, '22S'],
  ] as const)('%s com o fogo em %s: aceito no fuso %s', async (imagem, fogo, fuso) => {
    const r = await analisarGeoTiff(tiff(imagem), fogo);
    expect(r.situacao).toBe('ok');
    if (r.situacao === 'ok') expect(r.aviso).toContain(`WGS 84 / UTM ${fuso}.`);
  });

  it('fuso diferente do fogo continua recusado, com a mensagem de sempre', async () => {
    const r = await analisarGeoTiff(tiff(32722), 31981);
    expect(r.situacao).toBe('epsg-diferente');
    if (r.situacao === 'ok') return;
    expect(r.mensagem).toBe(
      'A imagem está em EPSG 32722 (22S) e o fogo em 31981 (21S). O PerfMine não reprojeta imagens: exporte o ortomosaico no fuso do fogo ou use-a como foto comum, com pontos de controle.',
    );
  });

  it('SIRGAS 2000 no fuso do fogo continua sem aviso', async () => {
    const r = await analisarGeoTiff(tiff(31981), 31981);
    expect(r.situacao).toBe('ok');
    if (r.situacao === 'ok') expect(r.aviso).toBeUndefined();
  });
});

describe('avaliarAlinhamento: número ambíguo', () => {
  it('Norte "1.250" e Leste "1.025" dão a mensagem de ambiguidade em vez de "número inválido"', () => {
    const av = avaliarAlinhamento(
      [
        { px: 10, py: 10, furo: '', norte: '1.250', leste: '195.848,13' },
        { px: 90, py: 90, furo: '', norte: '8.002.171,02', leste: '1.025' },
      ],
      [],
    );
    expect(av.errosCampo.map((e) => e.mensagem)).toEqual([
      'Norte do ponto 1: "1.250" é ambíguo: escreva 1250 ou 1,25.',
      'Leste do ponto 2: "1.025" é ambíguo: escreva 1025 ou 1,025.',
    ]);
  });
});

describe('matrizSvg', () => {
  it('compõe pixel -> UTM -> mm do croqui (mesmo mapeamento do quadro)', () => {
    const fs = furos.map((f) => ({ ...f, cota: f.cota }));
    const quadro = calcularQuadro(fs, [], 500, { largura: 277, altura: 190 });
    const info = { epsg: 31981, largura: 525, altura: 645, origem: { leste: 195795, norte: 8002266 }, pixelX: 0.2, pixelY: 0.2 };
    const mapa = mapeamentoGeoTiff(info, 525, 645);
    const m = matrizSvg(mapa, quadro).match(/matrix\(([^)]+)\)/)![1].split(',').map(Number);
    const [a, b, c, d, e, f] = m;
    const p = pixelDoFuroGeoTiff(mapa, furos[0]);
    const svg = quadro.paraSvg(furos[0]);
    expect(a * p.px + c * p.py + e).toBeCloseTo(svg.x, 6);
    expect(b * p.px + d * p.py + f).toBeCloseTo(svg.y, 6);
  });

  const analisar = (m: string) => {
    const [a, b, c, d, e, f] = m.match(/matrix\(([^)]+)\)/)![1].split(',').map(Number);
    return { det: a * d - b * c, aplicar: (px: number, py: number) => ({ x: a * px + c * py + e, y: b * px + d * py + f }) };
  };
  const quadro = () => calcularQuadro(furos.map((f) => ({ ...f })), [], 500, { largura: 277, altura: 190 });

  it('GeoTIFF: descer uma linha aumenta y, ir à direita aumenta x, sem espelhar', () => {
    const info = { epsg: 31981, largura: 525, altura: 645, origem: { leste: 195795, norte: 8002266 }, pixelX: 0.2, pixelY: 0.2 };
    const { det, aplicar } = analisar(matrizSvg(mapeamentoGeoTiff(info, 525, 645), quadro()));
    const o = aplicar(100, 100);
    expect(aplicar(100, 101).y).toBeGreaterThan(o.y);
    expect(aplicar(101, 100).x).toBeGreaterThan(o.x);
    expect(aplicar(100, 101).x).toBeCloseTo(o.x, 9);
    expect(det).toBeGreaterThan(0);
  });

  it('foto (ajuste de 27 graus): o norte do mundo fica para cima no SVG e o leste para a direita, sem espelhar', () => {
    const linhas = readFileSync(resolve(PASTA, 'foto_drone_fogo60_pixels_dos_furos.csv'), 'utf8').trim().split('\n').slice(1);
    const g = linhas.map((l) => l.split(';')).map((c) => ({ furo: c[0], px: lerNumeroBR(c[1])!, py: lerNumeroBR(c[2])!, norte: lerNumeroBR(c[3])!, leste: lerNumeroBR(c[4])! }));
    const controle = ['1', '10', '51', '60'].map((n) => g.find((x) => x.furo === n)!);
    const t = ajustarSemelhanca(controle).transformacao;
    const q = quadro();
    const { det, aplicar } = analisar(matrizSvg(mapeamentoFoto(t, 2000, 1500), q));
    const base = { norte: controle[0].norte, leste: controle[0].leste };
    const pix = (dn: number, dl: number) => pixelDoFuroFoto(t, { norte: base.norte + dn, leste: base.leste + dl });
    const p0 = aplicar(pix(0, 0).px, pix(0, 0).py);
    const pn = aplicar(pix(10, 0).px, pix(10, 0).py);
    const pl = aplicar(pix(0, 10).px, pix(0, 10).py);
    expect(pn.y).toBeLessThan(p0.y); // norte: y menor
    expect(pn.x).toBeCloseTo(p0.x, 6);
    expect(pl.x).toBeGreaterThan(p0.x); // leste: x maior
    expect(pl.y).toBeCloseTo(p0.y, 6);
    expect(det).toBeGreaterThan(0);
    // e o furo cai onde o croqui o desenha
    const s = q.paraSvg(base);
    expect(p0.x).toBeCloseTo(s.x, 6);
    expect(p0.y).toBeCloseTo(s.y, 6);
  });
});
