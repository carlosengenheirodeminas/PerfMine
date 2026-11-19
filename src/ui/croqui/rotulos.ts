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
  /** 'nome' (negrito) ou 'prof' (profundidade objetiva). Na linha única há um só rótulo 'nome' com "nome profundidade". */
  tipo: 'nome' | 'prof';
  texto: string;
  caixaMm: { x: number; y: number; w: number; h: number };
}

const PT_EM_MM = 0.3528;
/** Largura de um caractere sem métrica conhecida (acentos etc.), em fração do corpo: conservadora. */
const LARGURA_CARACTERE = 0.6;

/** Larguras (milésimos do corpo) dos caracteres ASCII 32 a 126 na Helvetica e na Helvetica-Bold, as fontes do PDF. */
const LARGURAS_HELVETICA = [
  278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556,
  556, 556, 278, 278, 584, 584, 584, 556, 1015, 667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778,
  667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 278, 278, 278, 469, 556, 333, 556, 556, 500, 556, 556, 278, 556,
  556, 222, 222, 500, 222, 833, 556, 556, 556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584,
];
const LARGURAS_HELVETICA_BOLD = [
  278, 333, 474, 556, 556, 889, 722, 238, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556,
  556, 556, 333, 333, 584, 584, 584, 611, 975, 722, 722, 722, 722, 667, 611, 778, 722, 278, 556, 722, 611, 833, 722, 778,
  667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 333, 278, 333, 584, 556, 333, 556, 611, 556, 611, 556, 333, 611,
  611, 278, 278, 556, 278, 889, 611, 611, 611, 611, 389, 556, 333, 611, 556, 778, 556, 556, 500, 389, 280, 389, 584,
];

export const alturaTextoMm = (pt: number) => pt * PT_EM_MM;
/** Largura do texto na Helvetica (negrito se `negrito`), pelas métricas da fonte; igual à que o PDF e a tela usam. */
export function larguraTextoMm(texto: string, pt: number, negrito = false): number {
  const tabela = negrito ? LARGURAS_HELVETICA_BOLD : LARGURAS_HELVETICA;
  let soma = 0;
  for (const c of texto) {
    const k = c.charCodeAt(0) - 32;
    soma += (k >= 0 && k < tabela.length ? tabela[k] / 1000 : LARGURA_CARACTERE);
  }
  return soma * alturaTextoMm(pt);
}

export const furoValido = (f: Pick<Furo, 'norte' | 'leste'>) => Number.isFinite(f.norte) && Number.isFinite(f.leste);

/** Profundidade com uma casa em pt-BR ("10,9"); só apresentação, o valor já vem arredondado do core. Sem valor (NaN): "—". */
export const formatarProfundidade = (m: number) =>
  Number.isFinite(m) ? m.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) : '—';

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

type Caixa = Rotulo['caixaMm'];

/** Área da folha em milímetros. `x` e `y` (canto superior esquerdo, no quadro dos rótulos) são opcionais:
 *  sem eles, a área é centralizada na extensão dos furos, como `calcularQuadro` faz sem polígono. */
export interface AreaMm {
  largura: number;
  altura: number;
  x?: number;
  y?: number;
}

const caixasSeCruzam = (a: Caixa, b: Caixa) =>
  a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

function caixaToca(c: Caixa, p: PontoMm, raio: number) {
  const dx = p.x - Math.max(c.x, Math.min(p.x, c.x + c.w));
  const dy = p.y - Math.max(c.y, Math.min(p.y, c.y + c.h));
  return dx * dx + dy * dy < raio * raio;
}

/** Custo de uma caixa que sai da folha: maior que qualquer número plausível de cruzamentos. */
const PENALIDADE_FORA_DA_FOLHA = 1000;
const COS45 = Math.SQRT1_2;
/** Refinamentos depois da passada gulosa (cada um só troca quando o custo cai). */
const MAX_PASSADAS_REFINO = 6;

/** Grade espacial: células quadradas que guardam ids de itens, para achar só os vizinhos. */
class Grade {
  private readonly celulas = new Map<number, number[]>();
  private readonly lado: number;
  constructor(lado: number) {
    this.lado = lado;
  }
  private chave(cx: number, cy: number) {
    return cx * 2_000_003 + cy;
  }
  private faixa(x0: number, y0: number, x1: number, y1: number): [number, number, number, number] {
    const f = (v: number) => Math.floor(v / this.lado);
    return [f(x0), f(y0), f(x1), f(y1)];
  }
  inserir(id: number, x0: number, y0: number, x1: number, y1: number) {
    const [a, b, c, d] = this.faixa(x0, y0, x1, y1);
    for (let cx = a; cx <= c; cx++)
      for (let cy = b; cy <= d; cy++) {
        const k = this.chave(cx, cy);
        const lista = this.celulas.get(k);
        if (lista) lista.push(id);
        else this.celulas.set(k, [id]);
      }
  }
  /** Ids (sem repetir) das células que tocam o retângulo. */
  buscar(x0: number, y0: number, x1: number, y1: number): number[] {
    const [a, b, c, d] = this.faixa(x0, y0, x1, y1);
    const achados = new Set<number>();
    for (let cx = a; cx <= c; cx++)
      for (let cy = b; cy <= d; cy++) for (const id of this.celulas.get(this.chave(cx, cy)) ?? []) achados.add(id);
    return [...achados];
  }
}

interface Medidas {
  wNome: number;
  hNome: number;
  wProf: number;
  hProf: number;
  wLinha: number;
}

/**
 * As candidatas de cada furo, em ordem de preferência, sempre a `afastamentoRotuloMm` da borda do símbolo:
 * padrão (nome acima, profundidade abaixo), direita, esquerda, acima, abaixo, 4 diagonais (pares empilhados)
 * e linha única à direita e à esquerda ("nome profundidade").
 */
function candidatas(x: number, y: number, m: Medidas, estilo: EstiloCroqui): Caixa[][] {
  const r = estilo.raioSimboloMm;
  const g = estilo.afastamentoRotuloMm;
  const { wNome, hNome, wProf, hProf, wLinha } = m;
  const w = Math.max(wNome, wProf);
  const h = hNome + hProf;
  const dl = r + g; // afastamento do centro nos eixos
  const dd = r * COS45 + g; // afastamento nas diagonais
  // par empilhado (nome sobre profundidade, centrados) dado o canto superior esquerdo da pilha
  const pilha = (px: number, py: number): Caixa[] => [
    { x: px + (w - wNome) / 2, y: py, w: wNome, h: hNome },
    { x: px + (w - wProf) / 2, y: py + hNome, w: wProf, h: hProf },
  ];
  const linha = (px: number, py: number): Caixa[] => [{ x: px, y: py, w: wLinha, h: hNome }];
  return [
    [
      { x: x - wNome / 2, y: y - dl - hNome, w: wNome, h: hNome },
      { x: x - wProf / 2, y: y + dl, w: wProf, h: hProf },
    ],
    pilha(x + dl, y - h / 2),
    pilha(x - dl - w, y - h / 2),
    pilha(x - w / 2, y - dl - h),
    pilha(x - w / 2, y + dl),
    pilha(x + dd, y - dd - h),
    pilha(x - dd - w, y - dd - h),
    pilha(x + dd, y + dd),
    pilha(x - dd - w, y + dd),
    linha(x + dl, y - hNome / 2),
    linha(x - dl - wLinha, y - hNome / 2),
  ];
}

/**
 * Posiciona nome e profundidade de cada furo válido junto do símbolo, escolhendo a melhor de várias posições
 * candidatas (ver `docs/superpowers/specs/2026-11-16-rotulos-croqui-design.md`). Os furos mais apertados vão
 * primeiro (desempate pelo índice); o custo de cada candidata é: caixas já colocadas que ela cruza + símbolos de
 * outros furos que ela cruza + penalidade por sair de `areaMm`. Determinística; é a mesma para a tela e o PDF.
 */
export function posicionarRotulos(
  furos: Furo[],
  profundidades: number[],
  escala: number,
  estilo: EstiloCroqui,
  areaMm?: AreaMm,
): Rotulo[] {
  const origem = origemFuros(furos);
  if (!origem) return [];
  const hNome = alturaTextoMm(estilo.fonteNomePt);
  const hProf = alturaTextoMm(estilo.fonteProfPt);
  const r = estilo.raioSimboloMm;

  interface Item extends PontoMm {
    indice: number;
    nome: string;
    texto: string;
    medidas: Medidas;
  }
  const itens: Item[] = [];
  furos.forEach((f, indice) => {
    if (!furoValido(f)) return;
    const texto = formatarProfundidade(profundidades[indice]);
    itens.push({
      ...utmParaMm(f, origem, escala),
      indice,
      nome: f.nome,
      texto,
      medidas: {
        wNome: larguraTextoMm(f.nome, estilo.fonteNomePt, true),
        hNome,
        wProf: larguraTextoMm(texto, estilo.fonteProfPt),
        hProf,
        wLinha: larguraTextoMm(`${f.nome} ${texto}`, estilo.fonteNomePt, true),
      },
    });
  });

  // folha no quadro dos rótulos
  let folha: Caixa | null = null;
  if (areaMm) {
    const xs = itens.map((i) => i.x);
    const ys = itens.map((i) => i.y);
    const minX = Math.min(...xs);
    const minY = Math.min(...ys);
    folha = {
      x: areaMm.x ?? minX - (areaMm.largura - (Math.max(...xs) - minX)) / 2,
      y: areaMm.y ?? minY - (areaMm.altura - (Math.max(...ys) - minY)) / 2,
      w: areaMm.largura,
      h: areaMm.altura,
    };
  }
  const dentroDaFolha = (c: Caixa) =>
    !folha || (c.x >= folha.x && c.y >= folha.y && c.x + c.w <= folha.x + folha.w && c.y + c.h <= folha.y + folha.h);

  // tamanho típico de um rótulo: base do raio de vizinhança e das células das grades
  let maiorLado = 2 * r;
  for (const it of itens) {
    const { wNome, wProf, wLinha } = it.medidas;
    maiorLado = Math.max(maiorLado, wNome + wProf, wLinha, hNome + hProf);
  }
  const alcance = maiorLado + 2 * (r + estilo.afastamentoRotuloMm);

  const gradeFuros = new Grade(alcance);
  itens.forEach((it, k) => gradeFuros.inserir(k, it.x, it.y, it.x, it.y));

  // furos mais apertados primeiro: mais vizinhos dentro de ~2 rótulos; desempate pelo índice
  const aperto = itens.map((it) => {
    const raio = 2 * alcance;
    let n = 0;
    for (const k of gradeFuros.buscar(it.x - raio, it.y - raio, it.x + raio, it.y + raio)) {
      const o = itens[k];
      if (o !== it && (o.x - it.x) ** 2 + (o.y - it.y) ** 2 <= raio * raio) n++;
    }
    return n;
  });
  const ordem = itens.map((_, k) => k).sort((a, b) => aperto[b] - aperto[a] || itens[a].indice - itens[b].indice);

  const colocadas: (Caixa | null)[] = [];
  const gradeCaixas = new Grade(alcance);
  const idsDoItem: number[][] = itens.map(() => []);
  const opcoes = itens.map((it) => candidatas(it.x, it.y, it.medidas, estilo));
  const escolha: number[] = new Array(itens.length).fill(-1);

  function custo(k: number, caixas: Caixa[]): number {
    let c = 0;
    for (const caixa of caixas) {
      if (!dentroDaFolha(caixa)) c += PENALIDADE_FORA_DA_FOLHA;
      for (const id of gradeCaixas.buscar(caixa.x, caixa.y, caixa.x + caixa.w, caixa.y + caixa.h)) {
        const outra = colocadas[id];
        if (outra && caixasSeCruzam(caixa, outra)) c++;
      }
      for (const j of gradeFuros.buscar(caixa.x - r, caixa.y - r, caixa.x + caixa.w + r, caixa.y + caixa.h + r)) {
        if (j !== k && caixaToca(caixa, itens[j], r)) c++;
      }
    }
    return c;
  }

  function colocar(k: number, c: number) {
    escolha[k] = c;
    for (const caixa of opcoes[k][c]) {
      colocadas.push(caixa);
      idsDoItem[k].push(colocadas.length - 1);
      gradeCaixas.inserir(colocadas.length - 1, caixa.x, caixa.y, caixa.x + caixa.w, caixa.y + caixa.h);
    }
  }

  function retirar(k: number) {
    for (const id of idsDoItem[k]) colocadas[id] = null;
    idsDoItem[k] = [];
  }

  /** Índice da candidata de menor custo (a primeira de custo 0 na ordem de preferência; empate: a mais preferida). */
  function melhorCandidata(k: number): { c: number; custo: number } {
    let melhor = 0;
    let melhorCusto = Infinity;
    for (let c = 0; c < opcoes[k].length; c++) {
      const v = custo(k, opcoes[k][c]);
      if (v < melhorCusto) {
        melhorCusto = v;
        melhor = c;
        if (v === 0) break;
      }
    }
    return { c: melhor, custo: melhorCusto };
  }

  // 1ª passada gulosa, dos furos mais apertados para os mais folgados
  for (const k of ordem) colocar(k, melhorCandidata(k).c);

  // refinamento: reconsidera cada furo com todos os outros já colocados; só troca se o custo cair (sem ciclos)
  for (let passada = 0; passada < MAX_PASSADAS_REFINO; passada++) {
    let mudou = false;
    for (const k of ordem) {
      const atual = escolha[k];
      retirar(k);
      const custoAtual = custo(k, opcoes[k][atual]);
      if (custoAtual === 0) {
        colocar(k, atual);
        continue;
      }
      const melhor = melhorCandidata(k);
      const novoC = melhor.custo < custoAtual ? melhor.c : atual;
      if (novoC !== atual) mudou = true;
      colocar(k, novoC);
    }
    if (!mudou) break;
  }

  const rotulos: Rotulo[] = [];
  itens.forEach((it, k) => {
    const caixas = opcoes[k][escolha[k]];
    if (caixas.length === 1) {
      rotulos.push({ furo: it.nome, indice: it.indice, tipo: 'nome', texto: `${it.nome} ${it.texto}`, caixaMm: caixas[0] });
    } else {
      rotulos.push({ furo: it.nome, indice: it.indice, tipo: 'nome', texto: it.nome, caixaMm: caixas[0] });
      rotulos.push({ furo: it.nome, indice: it.indice, tipo: 'prof', texto: it.texto, caixaMm: caixas[1] });
    }
  });
  return rotulos;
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
