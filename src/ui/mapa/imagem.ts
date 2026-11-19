import type { Epsg, PontoControle, PontoUTM } from '../../core/tipos';
import { compativelComFogo, ehWgs84Utm, fusoDoEpsg, lerInfoGeoTiff } from '../../geo/geotiff';
import type { InfoGeoTiff } from '../../geo/geotiff';
import { ajustarSemelhanca, escalaMetrosPorPixel, pixelParaUTM, utmParaPixel } from '../../geo/transformacao';
import type { ResultadoAjuste, Semelhanca } from '../../geo/transformacao';
import { lerNumeroBR, mensagemNumeroAmbiguo, numeroAmbiguo } from '../../saidas/importacao';
import type { Quadro } from '../croqui/quadro';

/** Relação entre os pixels da imagem exibida e o UTM. Pixel (0, 0) = canto superior esquerdo; py cresce para baixo. */
export interface Mapeamento {
  largura: number;
  altura: number;
  pixelParaUTM(px: number, py: number): PontoUTM;
  utmParaPixel(p: PontoUTM): { px: number; py: number };
}

/** `largura` x `altura` são as do raster EXIBIDO (pode ser uma overview menor que o GeoTIFF original). */
export function mapeamentoGeoTiff(info: InfoGeoTiff, largura: number, altura: number): Mapeamento {
  const sx = (info.pixelX * info.largura) / largura;
  const sy = (info.pixelY * info.altura) / altura;
  return {
    largura,
    altura,
    pixelParaUTM: (px, py) => ({ leste: info.origem.leste + px * sx, norte: info.origem.norte - py * sy }),
    utmParaPixel: (p) => ({ px: (p.leste - info.origem.leste) / sx, py: (info.origem.norte - p.norte) / sy }),
  };
}

export function mapeamentoFoto(t: Semelhanca, largura: number, altura: number): Mapeamento {
  return {
    largura,
    altura,
    pixelParaUTM: (px, py) => pixelParaUTM(t, px, py),
    utmParaPixel: (p) => utmParaPixel(t, p),
  };
}

/**
 * Matriz do SVG que leva o pixel da imagem ao milímetro do croqui: pixel -> UTM (do mapeamento) -> mm (do quadro).
 * Como as duas etapas são afins, basta ver para onde vão a origem e os dois eixos.
 */
export function matrizSvg(mapa: Mapeamento, quadro: Quadro): string {
  const o = quadro.paraSvg(mapa.pixelParaUTM(0, 0));
  const x = quadro.paraSvg(mapa.pixelParaUTM(1, 0));
  const y = quadro.paraSvg(mapa.pixelParaUTM(0, 1));
  return `matrix(${x.x - o.x},${x.y - o.y},${y.x - o.x},${y.y - o.y},${o.x},${o.y})`;
}

/** Onde o furo cai na imagem, em pixels (para conferir o alinhamento). */
export const pixelDoFuroGeoTiff = (mapa: Mapeamento, furo: PontoUTM) => mapa.utmParaPixel(furo);
export const pixelDoFuroFoto = (t: Semelhanca, furo: PontoUTM) => utmParaPixel(t, furo);

const ZONAS: Record<number, string> = { 31980: '20S', 31981: '21S', 31982: '22S', 32720: '20S', 32721: '21S', 32722: '22S' };
const nomeEpsg = (e: number) => (ZONAS[e] ? `EPSG ${e} (${ZONAS[e]})` : `EPSG ${e}`);
const nomeFogo = (e: Epsg) => `${e} (${ZONAS[e]})`;

export type AnaliseGeoTiff =
  | { situacao: 'ok'; info: InfoGeoTiff; /** WGS 84 / UTM aceito como SIRGAS 2000 do mesmo fuso */ aviso?: string }
  | { situacao: 'epsg-diferente' | 'sem-georreferencia'; mensagem: string };

/** Lê só o cabeçalho do GeoTIFF e decide se ele pode ser sobreposto ao fogo. */
export async function analisarGeoTiff(buf: ArrayBuffer, epsgFogo: Epsg): Promise<AnaliseGeoTiff> {
  let info: InfoGeoTiff;
  try {
    info = await lerInfoGeoTiff(buf);
  } catch (e) {
    const texto = e instanceof Error ? e.message : String(e);
    return {
      situacao: 'sem-georreferencia',
      mensagem: texto.startsWith('GeoTIFF')
        ? texto
        : `Não foi possível ler a imagem como GeoTIFF (${texto}). Use-a como foto comum, com pontos de controle.`,
    };
  }
  if (info.epsg === null) {
    return {
      situacao: 'epsg-diferente',
      mensagem: `A imagem não informa o sistema de coordenadas (EPSG), e o fogo está em ${nomeFogo(epsgFogo)}. O PerfMine não reprojeta imagens: use-a como foto comum, com pontos de controle.`,
    };
  }
  if (!compativelComFogo(info, epsgFogo)) {
    return {
      situacao: 'epsg-diferente',
      mensagem: `A imagem está em ${nomeEpsg(info.epsg)} e o fogo em ${nomeFogo(epsgFogo)}. O PerfMine não reprojeta imagens: exporte o ortomosaico no fuso do fogo ou use-a como foto comum, com pontos de controle.`,
    };
  }
  if (ehWgs84Utm(info.epsg)) {
    const fuso = fusoDoEpsg(info.epsg);
    return {
      situacao: 'ok',
      info,
      aviso: `A imagem está em WGS 84 / UTM ${fuso}. O PerfMine a usa como SIRGAS 2000 / UTM ${fuso}: a diferença entre os dois é de poucos centímetros.`,
    };
  }
  return { situacao: 'ok', info };
}

// ---- Alinhamento por pontos de controle ----

/** Ponto como o usuário o edita: `furo` vazio = Norte/Leste digitados (texto no formato brasileiro). */
export interface PontoEditavel {
  px: number;
  py: number;
  furo: string;
  norte: string;
  leste: string;
}

export interface ErroCampo {
  indice: number;
  campo: 'norte' | 'leste';
  mensagem: string;
}

export interface Avaliacao {
  controle: PontoControle[];
  /** posição, na lista editável, de cada ponto de `controle` */
  indices: number[];
  errosCampo: ErroCampo[];
  ajuste: ResultadoAjuste | null;
  erroAjuste: string | null;
  /** "Ajuste calculado (2 pontos)" ou "Erro médio (RMS): 0,02 m" */
  status: string | null;
  escala: string | null;
  /** resíduo em metros de cada ponto da lista editável (null = ponto fora do ajuste) */
  residuos: (number | null)[];
}

const duasCasas = (n: number) => n.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const formatarMetros = (n: number) => `${duasCasas(n)} m`;

export const DISTANCIA_MINIMA_PX = 20;

/** true se (x, y) está a menos de `limite` pixels de algum ponto já marcado. */
export function pertoDeOutro(pontos: { px: number; py: number }[], x: number, y: number, limite: number): boolean {
  return pontos.some((p) => Math.hypot(p.px - x, p.py - y) < limite);
}

export function avaliarAlinhamento(
  pontos: PontoEditavel[],
  furos: { nome: string; norte: number; leste: number }[],
): Avaliacao {
  const controle: PontoControle[] = [];
  const indices: number[] = [];
  const errosCampo: ErroCampo[] = [];
  pontos.forEach((p, i) => {
    const n = i + 1;
    if (p.furo) {
      const f = furos.find((x) => x.nome === p.furo && Number.isFinite(x.norte) && Number.isFinite(x.leste));
      if (!f) return;
      controle.push({ px: p.px, py: p.py, norte: f.norte, leste: f.leste, furo: f.nome });
      indices.push(i);
      return;
    }
    const norte = p.norte.trim() === '' ? undefined : lerNumeroBR(p.norte);
    const leste = p.leste.trim() === '' ? undefined : lerNumeroBR(p.leste);
    if (norte === null || (norte !== undefined && !Number.isFinite(norte))) {
      const motivo = numeroAmbiguo(p.norte) ? mensagemNumeroAmbiguo(p.norte) : 'número inválido. Use o formato 8.002.171,02.';
      errosCampo.push({ indice: i, campo: 'norte', mensagem: `Norte do ponto ${n}: ${motivo}` });
    }
    if (leste === null || (leste !== undefined && !Number.isFinite(leste))) {
      const motivo = numeroAmbiguo(p.leste) ? mensagemNumeroAmbiguo(p.leste) : 'número inválido. Use o formato 195.848,13.';
      errosCampo.push({ indice: i, campo: 'leste', mensagem: `Leste do ponto ${n}: ${motivo}` });
    }
    if (typeof norte === 'number' && typeof leste === 'number' && Number.isFinite(norte) && Number.isFinite(leste)) {
      controle.push({ px: p.px, py: p.py, norte, leste });
      indices.push(i);
    }
  });

  const residuos: (number | null)[] = pontos.map(() => null);
  let ajuste: ResultadoAjuste | null = null;
  let erroAjuste: string | null = null;
  let status: string | null = null;
  let escala: string | null = null;
  if (controle.length >= 2 && errosCampo.length === 0) {
    try {
      ajuste = ajustarSemelhanca(controle);
      ajuste.residuos.forEach((r, k) => (residuos[indices[k]] = r));
      status = ajuste.rms === null ? `Ajuste calculado (${controle.length} pontos)` : `Erro médio (RMS): ${formatarMetros(ajuste.rms)}`;
      escala = `Escala: ${duasCasas(escalaMetrosPorPixel(ajuste.transformacao))} m/px`;
    } catch (e) {
      erroAjuste = e instanceof Error ? e.message : String(e);
    }
  }
  return { controle, indices, errosCampo, ajuste, erroAjuste, status, escala, residuos };
}

/**
 * Mapeamento pixel -> UTM da imagem do projeto já carregada: GeoTIFF pelo cabeçalho; foto pelos pontos de controle.
 * null quando não dá para sobrepor (foto sem pontos suficientes, ou pontos que o ajuste recusa).
 */
export function mapeamentoDaImagem(
  tipo: 'geotiff' | 'foto',
  pontosControle: PontoControle[] | undefined,
  exibida: { largura: number; altura: number; info?: InfoGeoTiff },
): Mapeamento | null {
  if (tipo === 'geotiff') {
    return exibida.info ? mapeamentoGeoTiff(exibida.info, exibida.largura, exibida.altura) : null;
  }
  if (!pontosControle || pontosControle.length < 2) return null;
  try {
    return mapeamentoFoto(ajustarSemelhanca(pontosControle).transformacao, exibida.largura, exibida.altura);
  } catch {
    return null;
  }
}
