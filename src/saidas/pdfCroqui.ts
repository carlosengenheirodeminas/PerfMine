// PDF do Croqui (spec 10.2): página 1 com o desenho do fogo, páginas seguintes com a tabela de coordenadas.
// Preto e branco, norte para cima, A4 (A3 opcional). O desenho vem do CroquiSvg (modo impressão), convertido pelo svg2pdf;
// grade nas bordas, seta norte, escala, legenda e carimbo são primitivas do PDF.
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { svg2pdf } from 'svg2pdf.js';
import type { ResultadoConferencia } from '../core/conferencia';
import { inclinacaoDoFuro, ROTULO_TIPO, ROTULO_TIPO_CURTO } from '../core/furos';
import type { PontoUTM, Projeto, TipoFuro } from '../core/tipos';
import type { Folha, Layout } from '../geo/escala';
import { CroquiSvg } from '../ui/croqui/CroquiSvg';
import { ESTILO_PADRAO, estiloComEscala } from '../ui/croqui/estiloCroqui';
import { calcularGrade } from '../ui/croqui/grade';
import { calcularQuadro, layoutDoCroqui, sobreposicoesDoCroqui } from '../ui/croqui/quadro';
import { FormaTipo } from '../ui/componentes/SimboloTipo';
import { formatarInclinacao } from '../ui/formatos';
import { matrizSvg } from '../ui/mapa/imagem';
import type { Mapeamento } from '../ui/mapa/imagem';
import { ajustarTexto, dataBR, numeroBR } from './pdfMedicao';

export interface OpcoesCroqui {
  fundo: 'branco' | 'imagem';
  folha: Folha;
  /** Imagem de fundo (data URL ou Blob URL). Obrigatória com `fundo: 'imagem'`; o PDF a converte para tons de cinza. */
  imagemDataUrl?: string;
  /** Relação pixel -> UTM da imagem (GeoTIFF ou foto alinhada). Obrigatória com `fundo: 'imagem'`. */
  mapeamentoImagem?: Mapeamento;
  /** Opacidade da imagem sobre o papel branco (0 a 1). Padrão 0,6: o fundo clareia para os rótulos pretos se lerem. */
  opacidadeImagem?: number;
}

/** O que o PDF precisa dos cálculos do app (o `.perf` não guarda nada disto). */
export interface CalculosCroqui {
  tipos: TipoFuro[];
  profundidades: number[];
  poligono: PontoUTM[];
  /** Se vier, o desenho mostra a letra do status (O, R, P, X, F) ao lado de cada furo medido. */
  conferencia?: ResultadoConferencia[];
}

export interface ResultadoPdfCroqui {
  doc: jsPDF;
  layout: Layout;
  /** Rótulos que ainda se cruzam na escala escolhida (a tela Imprimir avisa quando > 0). */
  sobreposicoes: number;
}

// ---------------------------------------------------------------------------------------------------------------
// Geometria da página 1
// ---------------------------------------------------------------------------------------------------------------

export interface Ret {
  x: number;
  y: number;
  w: number;
  h: number;
}

const FOLHAS_MM: Record<Folha, { w: number; h: number }> = { A4: { w: 210, h: 297 }, A3: { w: 297, h: 420 } };

/** Margem da folha (cabem os rótulos da grade fora do desenho) e faixa inferior do carimbo (layout em escala.ts). */
export const MARGEM_CROQUI = 10;
const FAIXA_MM = 35;
const FOLGA_FAIXA = 2;
const LARGURA_NORTE_ESCALA = 44;
const LARGURA_LEGENDA = 46;

export interface GeometriaCroqui {
  pagina: { w: number; h: number };
  desenho: Ret;
  carimbo: Ret;
  legenda: Ret;
  norteEscala: Ret;
}

/** Onde fica cada bloco da página 1 (em mm, origem no canto superior esquerdo). */
export function geometriaCroqui(layout: Layout): GeometriaCroqui {
  const base = FOLHAS_MM[layout.folha];
  const pagina = layout.orientacao === 'paisagem' ? { w: base.h, h: base.w } : { w: base.w, h: base.h };
  const desenho: Ret = { x: MARGEM_CROQUI, y: MARGEM_CROQUI, w: layout.areaUtilMm.largura, h: layout.areaUtilMm.altura };
  const y = desenho.y + desenho.h + FOLGA_FAIXA;
  const h = FAIXA_MM - FOLGA_FAIXA;
  const norteEscala: Ret = { x: pagina.w - MARGEM_CROQUI - LARGURA_NORTE_ESCALA, y, w: LARGURA_NORTE_ESCALA, h };
  const legenda: Ret = { x: norteEscala.x - 2 - LARGURA_LEGENDA, y, w: LARGURA_LEGENDA, h };
  const carimbo: Ret = { x: MARGEM_CROQUI, y, w: legenda.x - 2 - MARGEM_CROQUI, h };
  return { pagina, desenho, carimbo, legenda, norteEscala };
}

// ---------------------------------------------------------------------------------------------------------------
// Carimbo
// ---------------------------------------------------------------------------------------------------------------

export const FONTE_ROTULO_CARIMBO = 6;
export const FONTE_VALOR_MAX = 9;
export const FONTE_VALOR_MIN = 6.5;
const PAD_CARIMBO = 1.2;

/** Corpo (pt) da linha de inclinações do carimbo; os três textos cabem lado a lado, um por coluna. */
export const FONTE_INCLINACAO_CARIMBO = 6.5;
const ALTURA_LINHA_INCLINACAO = 5;

export interface CampoCarimbo {
  rotulo: string;
  valor: string;
}

/** Os campos do carimbo, na ordem em que aparecem (3 colunas x 3 linhas). */
export function camposCarimbo(projeto: Projeto, totalFuros: number, escala: number): CampoCarimbo[] {
  const f = projeto.fogo;
  return [
    { rotulo: 'Fogo', valor: f.numero },
    { rotulo: 'Polígono', valor: f.poligono },
    { rotulo: 'Data da marcação', valor: dataBR(f.dataMarcacao) },
    { rotulo: 'Cota objetiva', valor: `${numeroBR(f.cotaObjetiva, 2)} m` },
    { rotulo: 'Malha', valor: `${numeroBR(f.malha.afastamento, 1)} × ${numeroBR(f.malha.espacamento, 1)} m` },
    { rotulo: 'Operador', valor: f.operador },
    { rotulo: 'Turno', valor: f.turno },
    { rotulo: 'Total de furos', valor: String(totalFuros) },
    { rotulo: 'Escala', valor: `1:${escala}` },
  ];
}

/** Última linha do carimbo: a inclinação de cada bloco, ex.: "Incl. produção 15°". */
export function inclinacoesCarimbo(projeto: Projeto): string[] {
  const f = projeto.fogo;
  return [
    `Incl. produção ${formatarInclinacao(f.producao.inclinacao)}`,
    `Incl. regularização ${formatarInclinacao(f.regularizacao.inclinacao)}`,
    `Incl. amortecimento ${formatarInclinacao(f.amortecimento.inclinacao)}`,
  ];
}

/**
 * Maior corpo (de 9 a 6,5 pt, em negrito) em que o valor cabe em `largura` mm; se nem assim cabe, corta com reticências.
 * Deixa a fonte em negrito e no corpo devolvido.
 */
export function ajustarCampo(doc: jsPDF, valor: string, largura: number): { texto: string; fonte: number } {
  doc.setFont('helvetica', 'bold');
  for (let fonte = FONTE_VALOR_MAX; fonte >= FONTE_VALOR_MIN - 1e-9; fonte -= 0.5) {
    doc.setFontSize(fonte);
    if (doc.getTextWidth(valor) <= largura) return { texto: valor, fonte };
  }
  doc.setFontSize(FONTE_VALOR_MIN);
  return { texto: ajustarTexto(doc, valor, largura), fonte: FONTE_VALOR_MIN };
}

function desenharCarimbo(doc: jsPDF, r: Ret, projeto: Projeto, totalFuros: number, escala: number) {
  const altTitulo = 7;
  doc.setDrawColor(0);
  doc.setTextColor(0);
  doc.setLineWidth(0.35);
  doc.rect(r.x, r.y, r.w, r.h);
  doc.setLineWidth(0.2);
  doc.line(r.x, r.y + altTitulo, r.x + r.w, r.y + altTitulo);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.text('Croqui de Perfuração', r.x + PAD_CARIMBO + 0.3, r.y + 4.9);

  const campos = camposCarimbo(projeto, totalFuros, escala);
  const larg = r.w / 3;
  const alt = (r.h - altTitulo - ALTURA_LINHA_INCLINACAO) / 3;
  campos.forEach((c, i) => {
    const col = i % 3;
    const lin = Math.floor(i / 3);
    const x = r.x + col * larg;
    const y = r.y + altTitulo + lin * alt;
    doc.setLineWidth(0.2);
    if (col > 0) doc.line(x, y, x, y + alt);
    if (lin > 0) doc.line(x, y, x + larg, y);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(FONTE_ROTULO_CARIMBO);
    doc.text(c.rotulo, x + PAD_CARIMBO, y + 2.6);
    if (c.valor.trim() === '') return;
    const { texto, fonte } = ajustarCampo(doc, c.valor, larg - 2 * PAD_CARIMBO);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(fonte);
    doc.text(texto, x + PAD_CARIMBO, y + alt - 1.5);
  });

  // linha das inclinações: um texto simples por coluna
  const yi = r.y + altTitulo + 3 * alt;
  doc.setLineWidth(0.2);
  doc.line(r.x, yi, r.x + r.w, yi);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(FONTE_INCLINACAO_CARIMBO);
  inclinacoesCarimbo(projeto).forEach((t, col) => {
    const x = r.x + col * larg;
    if (col > 0) doc.line(x, yi, x, yi + ALTURA_LINHA_INCLINACAO);
    doc.text(ajustarTexto(doc, t, larg - 2 * PAD_CARIMBO), x + PAD_CARIMBO, yi + ALTURA_LINHA_INCLINACAO - 1.5);
  });
}

// ---------------------------------------------------------------------------------------------------------------
// Legenda, seta norte e escala
// ---------------------------------------------------------------------------------------------------------------

const TIPOS: TipoFuro[] = ['producao', 'extra', 'regularizacao_praca', 'regularizacao_pe', 'amortecimento'];
const FONTE_LEGENDA = 7;
const PASSO_LEGENDA = 4.4;

async function desenharLegenda(doc: jsPDF, r: Ret, raioMm: number) {
  doc.setDrawColor(0);
  doc.setTextColor(0);
  doc.setLineWidth(0.25);
  doc.rect(r.x, r.y, r.w, r.h);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(FONTE_LEGENDA);
  doc.text('Legenda', r.x + 2, r.y + 3.9);

  // Os símbolos saem do mesmo FormaTipo do desenho, no tamanho calibrado (no mínimo 1,2 mm de raio, para se distinguirem).
  const raio = Math.max(raioMm, 1.2);
  const k = raio / 5.5;
  const y0 = r.y + 8;
  const lado = 5;
  const svg = renderToStaticMarkup(
    createElement(
      'svg',
      { xmlns: 'http://www.w3.org/2000/svg', viewBox: `0 0 ${lado} ${TIPOS.length * PASSO_LEGENDA}`, width: `${lado}mm`, height: `${TIPOS.length * PASSO_LEGENDA}mm` },
      TIPOS.map((t, i) =>
        createElement(
          'g',
          { key: t, transform: `translate(${lado / 2} ${i * PASSO_LEGENDA + PASSO_LEGENDA / 2 - 0.9}) scale(${k}) translate(-7 -7)` },
          createElement(FormaTipo, { tipo: t, cor: '#000000' }),
        ),
      ),
    ),
  );
  await svgParaPdf(svg, doc, { x: r.x + 1.5, y: y0 - 2.2, width: lado, height: TIPOS.length * PASSO_LEGENDA });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(FONTE_LEGENDA);
  TIPOS.forEach((t, i) => doc.text(ROTULO_TIPO[t], r.x + 7.5, y0 + i * PASSO_LEGENDA));
  doc.setFontSize(6);
  doc.text('Rótulo: furo e comprimento (m)', r.x + 2, r.y + r.h - 1.6);
}

const BARRAS_M = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000];
const BARRA_MAX_MM = 32;
const textoMetros = (m: number) => String(m).replace('.', ',');

/** Maior barra "redonda" (m) cujo comprimento no papel não passa de `maxMm`. */
export function barraDeEscala(escala: number, maxMm = BARRA_MAX_MM): { metros: number; mm: number } {
  let metros = BARRAS_M[0];
  for (const b of BARRAS_M) if ((b * 1000) / escala <= maxMm) metros = b;
  return { metros, mm: (metros * 1000) / escala };
}

function desenharNorteEscala(doc: jsPDF, r: Ret, escala: number) {
  doc.setDrawColor(0);
  doc.setFillColor(0, 0, 0);
  doc.setTextColor(0);
  doc.setLineWidth(0.25);
  doc.rect(r.x, r.y, r.w, r.h);

  // seta norte: metade esquerda cheia, metade direita só contorno (marca preto-e-branco clássica)
  const cx = r.x + 7;
  const topo = r.y + 8;
  const base = r.y + 19.5;
  const meia = 3.2;
  const encaixe = base - 3.6;
  doc.setLineWidth(0.3);
  doc.triangle(cx, topo, cx - meia, base, cx, encaixe, 'FD');
  doc.triangle(cx, topo, cx + meia, base, cx, encaixe, 'S');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text('N', cx, r.y + 5.7, { align: 'center' });

  doc.setFontSize(9);
  doc.text(`Escala 1:${escala}`, r.x + 15, r.y + 11.5);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6.5);
  doc.text('Norte para cima', r.x + 15, r.y + 15.5);

  // escala gráfica: duas metades, a primeira cheia
  const { metros, mm } = barraDeEscala(escala);
  const x0 = r.x + 4;
  const yb = r.y + 23.5;
  const altBarra = 1.8;
  doc.setLineWidth(0.25);
  doc.rect(x0, yb, mm / 2, altBarra, 'FD');
  doc.rect(x0 + mm / 2, yb, mm / 2, altBarra, 'S');
  doc.setFontSize(6.5);
  doc.text('0', x0, yb + altBarra + 3, { align: 'center' });
  doc.text(textoMetros(metros / 2), x0 + mm / 2, yb + altBarra + 3, { align: 'center' });
  doc.text(`${textoMetros(metros)} m`, x0 + mm, yb + altBarra + 3, { align: 'center' });
}

// ---------------------------------------------------------------------------------------------------------------
// Rótulos da grade UTM nas bordas
// ---------------------------------------------------------------------------------------------------------------

export const FONTE_GRADE = 7;

/**
 * Escolhe, dentre as posições (mm, em ordem crescente), os rótulos que cabem sem se encavalar: cada um precisa de
 * `largura` mm mais `folga` entre vizinhos e, se `limites` vier, ficar inteiro dentro deles. Devolve os índices.
 */
export function selecionarRotulosGrade(posicoes: number[], largura: number, folga: number, limites?: [number, number]): number[] {
  const escolhidos: number[] = [];
  let ultimo = -Infinity;
  posicoes.forEach((p, i) => {
    if (limites && (p - largura / 2 < limites[0] - 1e-9 || p + largura / 2 > limites[1] + 1e-9)) return;
    if (p - ultimo < largura + folga - 1e-9) return;
    escolhidos.push(i);
    ultimo = p;
  });
  return escolhidos;
}

function desenharRotulosGrade(
  doc: jsPDF,
  g: GeometriaCroqui,
  grade: { lestes: number[]; nortes: number[] },
  xDe: (leste: number) => number,
  yDe: (norte: number) => number,
) {
  doc.setTextColor(0);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(FONTE_GRADE);
  const txt = (v: number) => String(v); // UTM sem separador de milhar: 8273120
  const larg = doc.getTextWidth('0000000');
  const folga = 2.5;

  const posL = grade.lestes.map(xDe);
  selecionarRotulosGrade(posL, larg, folga, [0, g.desenho.w]).forEach((i) => {
    doc.text(txt(grade.lestes[i]), g.desenho.x + posL[i], g.desenho.y - 2, { align: 'center' });
  });
  // norte cresce para cima; as posições (de cima para baixo) vêm em ordem decrescente de norte
  const ordem = grade.nortes.map((n, i) => ({ n, y: yDe(n), i })).sort((a, b) => a.y - b.y);
  selecionarRotulosGrade(ordem.map((o) => o.y), larg, folga, [0, g.desenho.h]).forEach((k) => {
    const { n, y } = ordem[k];
    // texto girado 90 graus (lê-se de baixo para cima): parte do pé do rótulo
    doc.text(txt(n), g.desenho.x - 2, g.desenho.y + y + doc.getTextWidth(txt(n)) / 2, { angle: 90 });
  });
}

// ---------------------------------------------------------------------------------------------------------------
// SVG -> PDF e imagem em tons de cinza
// ---------------------------------------------------------------------------------------------------------------

/** Insere o SVG (texto) no PDF, na caixa dada (mm). O svg2pdf precisa do elemento no DOM para ler os estilos. */
async function svgParaPdf(svg: string, doc: jsPDF, caixa: { x: number; y: number; width: number; height: number }) {
  const host = document.createElement('div');
  host.setAttribute('aria-hidden', 'true');
  host.style.cssText = 'position:absolute;left:-100000px;top:0;visibility:hidden;pointer-events:none';
  host.innerHTML = svg;
  document.body.appendChild(host);
  try {
    const el = host.querySelector('svg');
    if (!el) throw new Error('Não foi possível montar o desenho do croqui.');
    await svg2pdf(el, doc, caixa);
  } finally {
    host.remove();
  }
}

/**
 * Converte a imagem para tons de cinza (luminância) e a reduz a, no máximo, `maxLado` pixels: o PDF é preto e branco
 * e uma foto de drone inteira pesaria dezenas de MB. Precisa de canvas (o navegador do app tem).
 */
export async function imagemEmCinza(href: string, maxLado = 2400): Promise<string> {
  const img = await new Promise<HTMLImageElement>((ok, falha) => {
    const i = new Image();
    i.onload = () => ok(i);
    i.onerror = () => falha(new Error('Não foi possível ler a imagem de fundo. Confira se o arquivo existe e é JPG, PNG ou GeoTIFF.'));
    i.src = href;
  });
  const esc = Math.min(1, maxLado / Math.max(img.naturalWidth, img.naturalHeight));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(img.naturalWidth * esc));
  canvas.height = Math.max(1, Math.round(img.naturalHeight * esc));
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('O navegador não conseguiu preparar a imagem de fundo em tons de cinza.');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  const dados = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const px = dados.data;
  for (let i = 0; i < px.length; i += 4) {
    const y = Math.round(0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2]);
    px[i] = px[i + 1] = px[i + 2] = y;
    px[i + 3] = 255;
  }
  ctx.putImageData(dados, 0, 0);
  const url = canvas.toDataURL('image/jpeg', 0.85);
  canvas.width = 0;
  canvas.height = 0;
  return url;
}

// ---------------------------------------------------------------------------------------------------------------
// Tabela de coordenadas
// ---------------------------------------------------------------------------------------------------------------

const ALTURA_LINHA = 4.6;
const ALTURA_CABECALHO_TABELA = 8;
const Y_TABELA = 24;
const MARGEM_INFERIOR_TABELA = 14;
const FOLGA_BLOCOS = 6;
const MARGEM_TABELA = 8;
/** Larguras-base (mm, somam 94 = bloco da A4) de Furo | Tipo | Norte | Leste | Cota | Incl. | Comprimento. */
const LARGURAS_A4 = [11, 18.4, 15, 13.6, 10.6, 8, 17.4];

export function colunasTabela(folha: Folha) {
  const pagina = FOLHAS_MM[folha];
  const bloco = (pagina.w - 2 * MARGEM_TABELA - FOLGA_BLOCOS) / 2;
  const soma = LARGURAS_A4.reduce((a, b) => a + b, 0);
  return {
    pagina,
    margem: MARGEM_TABELA,
    folga: FOLGA_BLOCOS,
    bloco,
    larguras: LARGURAS_A4.map((l) => (l * bloco) / soma),
    padH: 0.8,
    fonteTitulo: 6.5,
    fonteCorpo: 7,
  };
}

/** Linhas de uma coluna da tabela, por página. */
export function linhasPorBloco(folha: Folha): number {
  const h = FOLHAS_MM[folha].h;
  return Math.floor((h - Y_TABELA - MARGEM_INFERIOR_TABELA - ALTURA_CABECALHO_TABELA) / ALTURA_LINHA);
}
/** Linhas por bloco na A4 (as páginas de coordenadas têm 2 blocos). */
export const LINHAS_POR_BLOCO = linhasPorBloco('A4');

const coordenada = (v: number, casas: number) => (Number.isFinite(v) ? numeroBR(v, casas, false) : '');

function cabecalhoTabela(doc: jsPDF, projeto: Projeto, larguraPagina: number) {
  const f = projeto.fogo;
  doc.setTextColor(0);
  doc.setDrawColor(0);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text('Coordenadas dos furos', MARGEM_TABELA, 13);
  doc.setFontSize(9);
  doc.text(`Fogo ${f.numero}`, larguraPagina - MARGEM_TABELA, 13, { align: 'right' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  const partes = [`Polígono ${f.poligono}`, `Marcação ${dataBR(f.dataMarcacao)}`, `Cota objetiva ${numeroBR(f.cotaObjetiva, 2)} m`];
  doc.text(partes.filter((p) => !p.endsWith(' ')).join('   ·   '), MARGEM_TABELA, 18.5);
  doc.setLineWidth(0.4);
  doc.line(MARGEM_TABELA, 20.5, larguraPagina - MARGEM_TABELA, 20.5);
}

function paginasDeCoordenadas(doc: jsPDF, projeto: Projeto, calc: CalculosCroqui, folha: Folha) {
  const c = colunasTabela(folha);
  const porBloco = linhasPorBloco(folha);
  const n = projeto.furos.length;
  const porPagina = 2 * porBloco;
  const paginas = Math.max(1, Math.ceil(n / porPagina));
  for (let p = 0; p < paginas; p++) {
    doc.addPage(folha.toLowerCase(), 'portrait');
    cabecalhoTabela(doc, projeto, c.pagina.w);
    for (let b = 0; b < 2; b++) {
      const ini = p * porPagina + b * porBloco;
      const fim = Math.min(ini + porBloco, n);
      if (ini >= fim) break;
      const corpo: string[][] = [];
      for (let i = ini; i < fim; i++) {
        const f = projeto.furos[i];
        corpo.push([f.nome, ROTULO_TIPO_CURTO[calc.tipos[i]], coordenada(f.norte, 2), coordenada(f.leste, 2), coordenada(f.cota, 2), formatarInclinacao(inclinacaoDoFuro(f, projeto.fogo)), numeroBR(calc.profundidades[i], 1, false)]);
      }
      const esq = c.margem + b * (c.bloco + c.folga);
      autoTable(doc, {
        head: [['Furo', 'Tipo', 'Norte', 'Leste', 'Cota', 'Incl.', 'Comprimento']],
        body: corpo,
        startY: Y_TABELA,
        margin: { left: esq, right: c.pagina.w - esq - c.bloco, top: Y_TABELA, bottom: MARGEM_INFERIOR_TABELA },
        tableWidth: c.bloco,
        theme: 'grid',
        styles: {
          font: 'helvetica', fontSize: c.fonteCorpo, textColor: 0, lineColor: 0, lineWidth: 0.15,
          cellPadding: { top: 0.5, bottom: 0.5, left: c.padH, right: c.padH }, minCellHeight: ALTURA_LINHA,
          valign: 'middle', overflow: 'ellipsize',
        },
        headStyles: {
          fontSize: c.fonteTitulo, fillColor: 255, textColor: 0, fontStyle: 'bold', halign: 'center',
          overflow: 'linebreak', minCellHeight: ALTURA_CABECALHO_TABELA,
        },
        columnStyles: {
          0: { cellWidth: c.larguras[0], halign: 'center' },
          1: { cellWidth: c.larguras[1] },
          2: { cellWidth: c.larguras[2], halign: 'right' },
          3: { cellWidth: c.larguras[3], halign: 'right' },
          4: { cellWidth: c.larguras[4], halign: 'right' },
          5: { cellWidth: c.larguras[5], halign: 'center' },
          6: { cellWidth: c.larguras[6], halign: 'center' },
        },
      });
    }
  }
}

// ---------------------------------------------------------------------------------------------------------------
// Montagem
// ---------------------------------------------------------------------------------------------------------------

function rodapes(doc: jsPDF, paginasW: number[], paginasH: number[]) {
  const total = doc.getNumberOfPages();
  for (let p = 1; p <= total; p++) {
    doc.setPage(p);
    doc.setTextColor(0);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.text(`Página ${p} de ${total}`, paginasW[p - 1] - MARGEM_CROQUI, paginasH[p - 1] - 5, { align: 'right' });
  }
}

export async function gerarPdfCroqui(projeto: Projeto, calc: CalculosCroqui, opcoes: OpcoesCroqui): Promise<ResultadoPdfCroqui> {
  const { furos } = projeto;
  const layout = layoutDoCroqui(furos, calc.poligono, opcoes.folha);
  const g = geometriaCroqui(layout);
  const estilo = estiloComEscala(ESTILO_PADRAO, projeto.croqui.escalaFonte || 1);
  const area = layout.areaUtilMm;
  const quadro = calcularQuadro(furos, calc.poligono, layout.escala, area);

  // Fundo: a imagem entra em tons de cinza, clareada, por baixo do desenho vetorial.
  let imagem: { href: string; transform: string; opacidade: number; largura: number; altura: number } | undefined;
  if (opcoes.fundo === 'imagem') {
    if (!opcoes.imagemDataUrl || !opcoes.mapeamentoImagem) {
      throw new Error('Fundo com imagem: carregue e alinhe a imagem do fogo na tela Mapa antes de gerar o PDF, ou escolha o fundo branco.');
    }
    const href = await imagemEmCinza(opcoes.imagemDataUrl);
    const m = opcoes.mapeamentoImagem;
    imagem = { href, transform: matrizSvg(m, quadro), opacidade: opcoes.opacidadeImagem ?? 0.6, largura: m.largura, altura: m.altura };
  }

  const doc = new jsPDF({
    unit: 'mm',
    format: opcoes.folha.toLowerCase(),
    orientation: layout.orientacao === 'paisagem' ? 'landscape' : 'portrait',
    compress: false,
  });
  doc.setProperties({ title: `Croqui de Perfuração — Fogo ${projeto.fogo.numero}`, creator: 'PerfMine' });
  doc.setCreationDate(new Date(Date.UTC(2000, 0, 1)));
  doc.setFileId('00000000000000000000000000000000');
  doc.setTextColor(0);
  doc.setDrawColor(0);
  doc.setFillColor(0, 0, 0);

  // ---- página 1: desenho ----
  const svg = renderToStaticMarkup(
    createElement(CroquiSvg, {
      furos,
      tipos: calc.tipos,
      profundidades: calc.profundidades,
      poligono: calc.poligono,
      escala: layout.escala,
      areaMm: area,
      estilo,
      conferencia: calc.conferencia,
      imagem,
      grade: true,
      rotulosGrade: false,
      legenda: false,
      modo: 'impressao',
    }),
  );
  doc.saveGraphicsState();
  doc.rect(g.desenho.x, g.desenho.y, g.desenho.w, g.desenho.h, null).clip().discardPath();
  await svgParaPdf(svg, doc, { x: g.desenho.x, y: g.desenho.y, width: g.desenho.w, height: g.desenho.h });
  doc.restoreGraphicsState();
  doc.setDrawColor(0);
  doc.setLineWidth(0.3);
  doc.rect(g.desenho.x, g.desenho.y, g.desenho.w, g.desenho.h);

  const grade = calcularGrade(furos, calc.poligono, quadro, layout.escala, area);
  if (grade) {
    desenharRotulosGrade(
      doc,
      g,
      grade,
      (leste) => quadro.paraSvg({ leste, norte: 0 }).x,
      (norte) => quadro.paraSvg({ leste: 0, norte }).y,
    );
  }
  desenharCarimbo(doc, g.carimbo, projeto, furos.length, layout.escala);
  await desenharLegenda(doc, g.legenda, estilo.raioSimboloMm);
  desenharNorteEscala(doc, g.norteEscala, layout.escala);

  // ---- páginas seguintes: coordenadas ----
  paginasDeCoordenadas(doc, projeto, calc, opcoes.folha);

  const paginasW = [g.pagina.w];
  const paginasH = [g.pagina.h];
  const base = FOLHAS_MM[opcoes.folha];
  for (let p = 1; p < doc.getNumberOfPages(); p++) {
    paginasW.push(base.w);
    paginasH.push(base.h);
  }
  rodapes(doc, paginasW, paginasH);
  doc.setPage(1);

  const sobreposicoes = sobreposicoesDoCroqui(furos, calc.poligono, calc.profundidades, layout.escala, area, estilo);
  return { doc, layout, sobreposicoes };
}
