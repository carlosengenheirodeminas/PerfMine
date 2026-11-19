import { fromArrayBuffer } from 'geotiff';
import type { Epsg, PontoUTM } from '../core/tipos';

export interface InfoGeoTiff {
  epsg: number | null;
  largura: number;
  altura: number;
  /** canto superior esquerdo */
  origem: PontoUTM;
  /** tamanho do pixel em metros (positivo) */
  pixelX: number;
  pixelY: number;
}

const SEM_GEO = 'GeoTIFF sem georreferência. Use a imagem como foto comum, com pontos de controle.';

export async function lerInfoGeoTiff(buf: ArrayBuffer): Promise<InfoGeoTiff> {
  const tiff = await fromArrayBuffer(buf);
  const img = await tiff.getImage();
  const fd = img.getFileDirectory();
  const ler = async (tag: 'ModelPixelScale' | 'ModelTiepoint' | 'ModelTransformation'): Promise<ArrayLike<number> | undefined> =>
    fd.hasTag(tag) ? ((await fd.loadValue(tag)) as ArrayLike<number>) : undefined;
  const chaves = (img.getGeoKeys() ?? {}) as Record<string, number | undefined>;

  // Obs.: GTRasterTypeGeoKey (PixelIsPoint) é ignorado; o ponto de amarração vale para o canto do pixel.
  let sx: number, sy: number, origem: PontoUTM;
  const escala = await ler('ModelPixelScale');
  const tie = await ler('ModelTiepoint');
  const mt = await ler('ModelTransformation');
  if (escala && tie && tie.length >= 6) {
    const i = tie[0], j = tie[1], X = tie[3], Y = tie[4];
    sx = Math.abs(escala[0]);
    sy = Math.abs(escala[1]);
    origem = { leste: X - i * sx, norte: Y + j * sy };
  } else if (mt && mt.length >= 16) {
    if (mt[1] !== 0 || mt[4] !== 0) {
      throw new Error('GeoTIFF com rotação não é suportado. Use a imagem como foto comum, com pontos de controle.');
    }
    sx = Math.abs(mt[0]);
    sy = Math.abs(mt[5]);
    origem = { leste: mt[3], norte: mt[7] };
  } else {
    throw new Error(SEM_GEO);
  }

  const epsg = chaves.ProjectedCSTypeGeoKey ?? chaves.GeographicTypeGeoKey ?? null;
  return { epsg, largura: img.getWidth(), altura: img.getHeight(), origem, pixelX: sx, pixelY: sy };
}

export async function rasterParaExibicao(buf: ArrayBuffer, maxLado = 4096): Promise<ImageData> {
  const tiff = await fromArrayBuffer(buf);
  const n = await tiff.getImageCount();
  const tamanhos: { i: number; lado: number }[] = [];
  for (let i = 0; i < n; i++) {
    const im = await tiff.getImage(i);
    tamanhos.push({ i, lado: Math.max(im.getWidth(), im.getHeight()) });
  }
  const cheio = tamanhos[0].lado;
  const alvo = Math.min(maxLado, cheio);
  const escolhido = tamanhos.filter((t) => t.lado >= alvo).sort((a, b) => a.lado - b.lado)[0] ?? tamanhos[0];
  const img = await tiff.getImage(escolhido.i);
  const w = img.getWidth();
  const h = img.getHeight();

  let saidaW = w;
  let saidaH = h;
  if (escolhido.lado > maxLado) {
    const f = maxLado / escolhido.lado;
    saidaW = Math.max(1, Math.floor(w * f));
    saidaH = Math.max(1, Math.floor(h * f));
  }
  const bandas = img.getSamplesPerPixel();
  const raster = (await img.readRasters({
    interleave: true, width: saidaW, height: saidaH, resampleMethod: 'nearest',
  })) as unknown as ArrayLike<number>;

  // Conversão para 8 bits (só exibição; Math.round aqui não é cálculo de engenharia).
  const bits = Number(img.getBitsPerSample(0));
  const formato = Number(img.getSampleFormat(0)); // 1 = uint, 2 = int, 3 = float
  const conv = conversor8Bits(raster, saidaW * saidaH * bandas, bits, formato);

  const rgba = new Uint8ClampedArray(saidaW * saidaH * 4);
  for (let p = 0; p < saidaW * saidaH; p++) {
    const o = p * bandas;
    const r = conv(raster[o]);
    rgba[p * 4] = r;
    rgba[p * 4 + 1] = bandas >= 3 ? conv(raster[o + 1]) : r;
    rgba[p * 4 + 2] = bandas >= 3 ? conv(raster[o + 2]) : r;
    rgba[p * 4 + 3] = 255;
  }
  return new ImageData(rgba, saidaW, saidaH);
}

function conversor8Bits(valores: ArrayLike<number>, n: number, bits: number, formato: number): (v: number) => number {
  if (formato === 3) {
    let min = Infinity;
    let max = -Infinity;
    for (let k = 0; k < n; k++) {
      const v = valores[k];
      if (Number.isFinite(v)) {
        if (v < min) min = v;
        if (v > max) max = v;
      }
    }
    if (!(max > min)) return () => 0;
    return (v) => (Number.isFinite(v) ? Math.round(((v - min) * 255) / (max - min)) : 0);
  }
  if (bits > 8) {
    const f = 255 / (2 ** bits - 1);
    return (v) => (v <= 0 ? 0 : Math.round(v * f));
  }
  return (v) => v;
}

/** Fuso UTM sul de cada EPSG aceito: SIRGAS 2000 (3198x) e WGS 84 (3272x) do mesmo fuso. */
const FUSO_DO_EPSG: Record<number, '20S' | '21S' | '22S'> = {
  31980: '20S', 31981: '21S', 31982: '22S',
  32720: '20S', 32721: '21S', 32722: '22S',
};

export function fusoDoEpsg(epsg: number | null): '20S' | '21S' | '22S' | null {
  return epsg === null ? null : (FUSO_DO_EPSG[epsg] ?? null);
}

/** WGS 84 / UTM sul (32720 a 32722): aceito como o SIRGAS 2000 do mesmo fuso, com aviso. */
export function ehWgs84Utm(epsg: number | null): boolean {
  return epsg !== null && epsg >= 32720 && epsg <= 32722;
}

/** Mesmo fuso do fogo (SIRGAS 2000 ou WGS 84 / UTM). Sem reprojeção: outro fuso ou outro sistema é incompatível. */
export function compativelComFogo(info: InfoGeoTiff, epsgFogo: Epsg): boolean {
  const fuso = fusoDoEpsg(info.epsg);
  return fuso !== null && fuso === fusoDoEpsg(epsgFogo);
}
