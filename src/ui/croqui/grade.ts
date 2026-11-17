import type { Furo, PontoUTM } from '../../core/tipos';
import { passoGrade } from '../../geo/escala';
import type { Quadro } from './quadro';
import { extensaoFuros, furoValido } from './rotulos';

/** Teto de linhas da grade por eixo, para nenhuma entrada gerar milhares de elementos. */
export const MAX_LINHAS_GRADE = 40;

/** Múltiplos de `passo` dentro de [a, b]. */
function multiplos(a: number, b: number, passo: number): number[] {
  const lista: number[] = [];
  for (let v = Math.ceil(a / passo) * passo; v <= b; v += passo) lista.push(v);
  return lista;
}

export interface GradeUtm {
  passo: number;
  /** Leste (m) de cada linha vertical */
  lestes: number[];
  /** Norte (m) de cada linha horizontal */
  nortes: number[];
}

/**
 * Linhas da grade UTM do croqui. Única fonte para o desenho (CroquiSvg) e para os rótulos das bordas do PDF.
 * A extensão considerada é a mesma do enquadramento (furos + polígono do quadro): se o polígono estiver longe dos furos,
 * a folha sai em escala pequena e o passo acompanha; o teto garante poucas linhas, seja qual for a entrada.
 */
export function calcularGrade(
  furos: Furo[],
  poligonoQuadro: PontoUTM[],
  quadro: Quadro,
  escala: number,
  areaMm: { largura: number; altura: number },
): GradeUtm | null {
  if (!quadro.origem) return null;
  const ext = extensaoFuros([...furos.filter(furoValido), ...poligonoQuadro.filter(furoValido)]);
  const janelaM = (Math.max(areaMm.largura, areaMm.altura) * escala) / 1000;
  let passo = passoGrade(Math.max(ext.largura, ext.altura, 1));
  if (janelaM / passo > MAX_LINHAS_GRADE) passo = passoGrade(janelaM);
  const noroeste = quadro.deSvg({ x: 0, y: 0 });
  const sudeste = quadro.deSvg({ x: areaMm.largura, y: areaMm.altura });
  return { passo, lestes: multiplos(noroeste.leste, sudeste.leste, passo), nortes: multiplos(sudeste.norte, noroeste.norte, passo) };
}
