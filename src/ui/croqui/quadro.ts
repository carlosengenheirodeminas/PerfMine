import type { Furo, PontoUTM } from '../../core/tipos';
import { escolherLayout } from '../../geo/escala';
import type { Folha, Layout } from '../../geo/escala';
import { extensaoFuros, furoValido, mmParaUtm, origemFuros, utmParaMm } from './rotulos';
import type { Origem, PontoMm } from './rotulos';

/**
 * Relação entre UTM e o desenho. O quadro de papel (rotulos.ts) tem origem no canto noroeste dos furos;
 * o desenho é centralizado na área útil somando (dx, dy), e o viewBox do SVG é a própria área, em mm.
 */
export interface Quadro {
  origem: Origem | null;
  escala: number;
  dx: number;
  dy: number;
  /** UTM -> milímetros do SVG (já com o deslocamento de centralização). */
  paraSvg(p: PontoUTM): PontoMm;
  /** Milímetros do SVG -> UTM. */
  deSvg(p: PontoMm): PontoUTM;
}

export function calcularQuadro(
  furos: Furo[],
  poligono: PontoUTM[],
  escala: number,
  areaMm: { largura: number; altura: number },
): Quadro {
  const origem = origemFuros(furos);
  if (!origem) {
    const nulo = { x: 0, y: 0 };
    return { origem, escala, dx: 0, dy: 0, paraSvg: () => nulo, deSvg: () => ({ norte: 0, leste: 0 }) };
  }
  const pontos = [...furos.filter(furoValido), ...poligono.filter(furoValido)].map((p) => utmParaMm(p, origem, escala));
  const xs = pontos.map((p) => p.x);
  const ys = pontos.map((p) => p.y);
  const minX = Math.min(...xs);
  const minY = Math.min(...ys);
  const dx = (areaMm.largura - (Math.max(...xs) - minX)) / 2 - minX;
  const dy = (areaMm.altura - (Math.max(...ys) - minY)) / 2 - minY;
  return {
    origem,
    escala,
    dx,
    dy,
    paraSvg: (p) => {
      const m = utmParaMm(p, origem, escala);
      return { x: m.x + dx, y: m.y + dy };
    },
    deSvg: (p) => mmParaUtm({ x: p.x - dx, y: p.y - dy }, origem, escala),
  };
}

/**
 * Escala, orientação e área útil do croqui: a extensão considerada é a dos furos válidos UNIDA ao polígono,
 * para o polígono (que passa dos furos pela folga) nunca sair da folha. Única fonte para a tela Mapa e o PDF.
 */
export function layoutDoCroqui(furos: Furo[], poligono: PontoUTM[], folha: Folha): Layout {
  return escolherLayout(extensaoFuros([...furos.filter(furoValido), ...poligono.filter(furoValido)]), folha);
}
