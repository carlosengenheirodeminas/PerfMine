import type { Epsg } from '../../core/tipos';
import { rasterParaExibicao } from '../../geo/geotiff';
import type { InfoGeoTiff } from '../../geo/geotiff';
import { lerBinario } from '../../plataforma/arquivos';
import { analisarGeoTiff } from './imagem';

/** Imagem pronta para o navegador: um Blob URL (a página precisa revogá-lo) e o tamanho em pixels. */
export interface ImagemExibivel {
  href: string;
  largura: number;
  altura: number;
  /** só no GeoTIFF: cabeçalho com a georreferência */
  info?: InfoGeoTiff;
}

/** Problema esperado ao abrir a imagem (já com mensagem pronta para o usuário). */
export class ErroImagem extends Error {
  readonly motivo: 'ausente' | 'geotiff';
  constructor(mensagem: string, motivo: 'ausente' | 'geotiff') {
    super(mensagem);
    this.motivo = motivo;
  }
}

export const ehTiff = (caminho: string) => /\.tiff?$/i.test(caminho);

const MIME: Record<string, string> = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png' };

function tipoMime(caminho: string): string {
  return MIME[caminho.split('.').pop()?.toLowerCase() ?? ''] ?? 'application/octet-stream';
}

async function urlDeRaster(raster: ImageData): Promise<string> {
  const canvas = document.createElement('canvas');
  canvas.width = raster.width;
  canvas.height = raster.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('o navegador não conseguiu criar a imagem');
  ctx.putImageData(raster, 0, 0);
  const blob = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, 'image/png'));
  // solta a memória do canvas antes de devolver (o raster some quando o chamador largar a referência)
  canvas.width = 0;
  canvas.height = 0;
  if (!blob) throw new Error('o navegador não conseguiu gerar a imagem');
  return URL.createObjectURL(blob);
}

function medirImagem(href: string): Promise<{ largura: number; altura: number }> {
  return new Promise((ok, falha) => {
    const img = new Image();
    img.onload = () => ok({ largura: img.naturalWidth, altura: img.naturalHeight });
    img.onerror = () => falha(new Error('o arquivo não é uma imagem JPG ou PNG válida'));
    img.src = href;
  });
}

/** Lê o arquivo e devolve algo que `<image>` sabe desenhar. `epsgFogo` só vale para tipo 'geotiff'. */
export async function prepararImagem(caminho: string, tipo: 'geotiff' | 'foto', epsgFogo: Epsg): Promise<ImagemExibivel> {
  let bytes: ArrayBuffer;
  try {
    bytes = await lerBinario(caminho);
  } catch {
    throw new ErroImagem(`Imagem não encontrada: ${caminho}.`, 'ausente');
  }
  if (ehTiff(caminho)) {
    let info: InfoGeoTiff | undefined;
    if (tipo === 'geotiff') {
      const analise = await analisarGeoTiff(bytes, epsgFogo);
      if (analise.situacao !== 'ok') throw new ErroImagem(analise.mensagem, 'geotiff');
      info = analise.info;
    }
    const raster = await rasterParaExibicao(bytes);
    const { width: largura, height: altura } = raster;
    return { href: await urlDeRaster(raster), largura, altura, info };
  }
  const href = URL.createObjectURL(new Blob([bytes], { type: tipoMime(caminho) }));
  try {
    return { href, ...(await medirImagem(href)) };
  } catch (e) {
    URL.revokeObjectURL(href);
    throw e;
  }
}
