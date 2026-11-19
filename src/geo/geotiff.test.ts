// @vitest-environment node
import { describe, it, expect } from 'vitest';
import { writeArrayBuffer } from 'geotiff';
import { lerInfoGeoTiff, rasterParaExibicao, compativelComFogo, ehWgs84Utm, fusoDoEpsg } from './geotiff';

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

function criar(extra: Record<string, unknown>): ArrayBuffer {
  const valores = new Uint8Array(100).map((_, i) => i);
  const buf = writeArrayBuffer(valores, { width: 10, height: 10, ...extra }) as ArrayBuffer;
  return buf;
}

const comGeo = { ModelPixelScale: [0.5, 0.5, 0], ModelTiepoint: [0, 0, 0, 600000, 8273200, 0], ProjectedCSTypeGeoKey: 31981 };

describe('lerInfoGeoTiff', () => {
  it('lê EPSG, origem e tamanho do pixel', async () => {
    const info = await lerInfoGeoTiff(criar(comGeo));
    expect(info.epsg).toBe(31981);
    expect(info.largura).toBe(10);
    expect(info.altura).toBe(10);
    expect(info.origem).toEqual({ leste: 600000, norte: 8273200 });
    expect(info.pixelX).toBe(0.5);
    expect(info.pixelY).toBe(0.5);
    expect(compativelComFogo(info, 31981)).toBe(true);
    expect(compativelComFogo(info, 31982)).toBe(false);
  });
  it('sem tiepoint lança erro', async () => {
    const buf = criar({ ModelPixelScale: [0.5, 0.5, 0], ProjectedCSTypeGeoKey: 31981 });
    await expect(lerInfoGeoTiff(buf)).rejects.toThrow('GeoTIFF sem georreferência');
  });
  it('sistema geográfico 4326 -> epsg 4326, incompatível', async () => {
    const buf = criar({ ModelPixelScale: [0.5, 0.5, 0], ModelTiepoint: [0, 0, 0, 10, 20, 0], GeographicTypeGeoKey: 4326 });
    const info = await lerInfoGeoTiff(buf);
    expect(info.epsg).toBe(4326);
    expect(compativelComFogo(info, 31981)).toBe(false);
  });
});

describe('WGS 84 / UTM equivalente ao SIRGAS 2000 do mesmo fuso', () => {
  const info = (epsg: number | null) => ({ epsg, largura: 1, altura: 1, origem: { leste: 0, norte: 0 }, pixelX: 1, pixelY: 1 });

  it.each([
    [32720, 31980],
    [32721, 31981],
    [32722, 31982],
  ] as const)('EPSG %s é compatível com o fogo em %s', (imagem, fogo) => {
    expect(compativelComFogo(info(imagem), fogo)).toBe(true);
    expect(ehWgs84Utm(imagem)).toBe(true);
  });

  it.each([
    [32720, 31981],
    [32721, 31982],
    [32722, 31980],
    [32719, 31981],
    [32723, 31981],
    [null, 31981],
  ] as const)('EPSG %s NÃO é compatível com o fogo em %s (outro fuso ou sistema)', (imagem, fogo) => {
    expect(compativelComFogo(info(imagem), fogo)).toBe(false);
  });

  it('SIRGAS 2000 não é tratado como WGS 84, e o fuso sai do EPSG', () => {
    expect(ehWgs84Utm(31981)).toBe(false);
    expect(ehWgs84Utm(null)).toBe(false);
    expect([31980, 32721, 31982, 4326, null].map(fusoDoEpsg)).toEqual(['20S', '21S', '22S', null, null]);
  });
});

describe('rasterParaExibicao', () => {
  it('10 x 10 de uma banda -> ImageData 10 x 10 RGBA', async () => {
    const img = await rasterParaExibicao(criar(comGeo));
    expect(img.width).toBe(10);
    expect(img.height).toBe(10);
    expect(img.data.length).toBe(400);
    expect(img.data[3]).toBe(255);
    expect(img.data[4 * 5]).toBe(img.data[4 * 5 + 1]);
  });
  it('maxLado 5 reamostra para 5 x 5', async () => {
    const img = await rasterParaExibicao(criar(comGeo), 5);
    expect(img.width).toBe(5);
    expect(img.height).toBe(5);
    expect(img.data.length).toBe(100);
  });
  it('Uint16 é escalado para 8 bits (Math.round)', async () => {
    const buf = writeArrayBuffer(new Uint16Array([0, 65535, 32768, 0]), { width: 2, height: 2, ...comGeo }) as ArrayBuffer;
    const img = await rasterParaExibicao(buf);
    expect([0, 1, 2, 3].map((p) => img.data[p * 4])).toEqual([0, 255, 128, 0]);
    expect(img.data[3]).toBe(255);
  });
  it('Float32 recebe esticamento linear min-max', async () => {
    const buf = writeArrayBuffer(new Float32Array([10, 20, 15, 10]), { width: 2, height: 2, ...comGeo }) as ArrayBuffer;
    const img = await rasterParaExibicao(buf);
    expect([0, 1, 2, 3].map((p) => img.data[p * 4])).toEqual([0, 255, 128, 0]);
  });
});
