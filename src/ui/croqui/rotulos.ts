import type { Furo, PontoUTM } from '../../core/tipos';
import type { EstiloCroqui } from './estiloCroqui';

/**
 * Quadro de papel: milímetros com origem no canto NOROESTE da extensão dos furos válidos
 * (menor leste, maior norte); x cresce para leste e y cresce para o sul.
 */
export interface Origem {
  minLeste: number;
  maxNorte: number;
}

export interface PontoMm {
  x: number;
  y: number;
}

export interface Rotulo {
  furo: string;
  /** Posição do furo na lista de furos: identifica o dono do rótulo mesmo com nomes repetidos. */
  indice: number;
  /** 'nome' fica acima do símbolo; 'prof' (profundidade objetiva) abaixo. */
  tipo: 'nome' | 'prof';
  texto: string;
  caixaMm: { x: number; y: number; w: number; h: number };
}

const PT_EM_MM = 0.3528;
/** Largura média de um caractere, em fração da altura do texto (conservadora para tela e PDF). */
const LARGURA_CARACTERE = 0.6;

export const alturaTextoMm = (pt: number) => pt * PT_EM_MM;
export const larguraTextoMm = (texto: string, pt: number) => texto.length * LARGURA_CARACTERE * alturaTextoMm(pt);

export const furoValido = (f: Pick<Furo, 'norte' | 'leste'>) => Number.isFinite(f.norte) && Number.isFinite(f.leste);

/** Profundidade com uma casa em pt-BR ("10,9"); só apresentação, o valor já vem arredondado do core. */
export const formatarProfundidade = (m: number) =>
  m.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

export function origemFuros(furos: PontoUTM[]): Origem | null {
  const validos = furos.filter(furoValido);
  if (validos.length === 0) return null;
  return {
    minLeste: Math.min(...validos.map((f) => f.leste)),
    maxNorte: Math.max(...validos.map((f) => f.norte)),
  };
}

/** Extensão (largura x altura) em metros dos furos válidos. */
export function extensaoFuros(furos: PontoUTM[]): { largura: number; altura: number } {
  const v = furos.filter(furoValido);
  if (v.length === 0) return { largura: 0, altura: 0 };
  const l = v.map((f) => f.leste);
  const n = v.map((f) => f.norte);
  return { largura: Math.max(...l) - Math.min(...l), altura: Math.max(...n) - Math.min(...n) };
}

export function utmParaMm(p: PontoUTM, o: Origem, escala: number): PontoMm {
  return { x: ((p.leste - o.minLeste) * 1000) / escala, y: ((o.maxNorte - p.norte) * 1000) / escala };
}

export function mmParaUtm(p: PontoMm, o: Origem, escala: number): PontoUTM {
  return { leste: o.minLeste + (p.x * escala) / 1000, norte: o.maxNorte - (p.y * escala) / 1000 };
}

/** Posição de cada furo válido no quadro de papel (furos sem coordenada ficam de fora). */
export function posicionarFurosMm(furos: Furo[], escala: number): (PontoMm & { furo: string; indice: number })[] {
  const origem = origemFuros(furos);
  if (!origem) return [];
  const lista: (PontoMm & { furo: string; indice: number })[] = [];
  furos.forEach((f, indice) => {
    if (furoValido(f)) lista.push({ furo: f.nome, indice, ...utmParaMm(f, origem, escala) });
  });
  return lista;
}

/** Um rótulo de nome (acima do símbolo) e um de profundidade (abaixo) por furo válido. */
export function posicionarRotulos(
  furos: Furo[],
  profundidades: number[],
  escala: number,
  estilo: EstiloCroqui,
): Rotulo[] {
  const origem = origemFuros(furos);
  if (!origem) return [];
  const rotulos: Rotulo[] = [];
  furos.forEach((f, i) => {
    if (!furoValido(f)) return;
    const { x, y } = utmParaMm(f, origem, escala);
    const hNome = alturaTextoMm(estilo.fonteNomePt);
    const hProf = alturaTextoMm(estilo.fonteProfPt);
    const texto = formatarProfundidade(profundidades[i]);
    const wNome = larguraTextoMm(f.nome, estilo.fonteNomePt);
    const wProf = larguraTextoMm(texto, estilo.fonteProfPt);
    rotulos.push({
      furo: f.nome,
      indice: i,
      tipo: 'nome',
      texto: f.nome,
      caixaMm: { x: x - wNome / 2, y: y - estilo.raioSimboloMm - estilo.afastamentoRotuloMm - hNome, w: wNome, h: hNome },
    });
    rotulos.push({
      furo: f.nome,
      indice: i,
      tipo: 'prof',
      texto,
      caixaMm: { x: x - wProf / 2, y: y + estilo.raioSimboloMm + estilo.afastamentoRotuloMm, w: wProf, h: hProf },
    });
  });
  return rotulos;
}

type Caixa = Rotulo['caixaMm'];

const caixasSeCruzam = (a: Caixa, b: Caixa) =>
  a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

function caixaToca(c: Caixa, p: PontoMm, raio: number) {
  const dx = p.x - Math.max(c.x, Math.min(p.x, c.x + c.w));
  const dy = p.y - Math.max(c.y, Math.min(p.y, c.y + c.h));
  return dx * dx + dy * dy < raio * raio;
}

/**
 * Conta (a) pares de caixas de rótulo que se cruzam e (b) caixas que invadem o símbolo de OUTRO furo.
 * Se os furos trouxerem o índice (`indice`), o rótulo nunca conta contra o próprio furo (nomes repetidos não se anulam).
 */
export function contarSobreposicoes(
  rotulos: Rotulo[],
  furosMm: (PontoMm & { indice?: number })[],
  raioMm: number,
): number {
  let n = 0;
  for (let i = 0; i < rotulos.length; i++) {
    for (let j = i + 1; j < rotulos.length; j++) {
      if (caixasSeCruzam(rotulos[i].caixaMm, rotulos[j].caixaMm)) n++;
    }
  }
  for (const r of rotulos) {
    for (const f of furosMm) {
      if (f.indice !== undefined && f.indice === r.indice) continue;
      if (caixaToca(r.caixaMm, f, raioMm)) n++;
    }
  }
  return n;
}
