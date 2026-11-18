// PDF da Planilha de Medição (spec 10.1): A4 retrato, preto e branco.
// As colunas Perf. e Desmonte saem em branco, para as equipes preencherem à mão.
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import type { Projeto } from '../core/tipos';
import type { Totais } from '../core/furos';
import { formatarInclinacao } from '../ui/formatos';

export const FUROS_POR_BLOCO = 41, BLOCOS_POR_PAGINA = 4;

export const LARGURA = 210;
export const ALTURA = 297;
export const MARGEM = 8;
export const FOLGA_BLOCOS = 2;
export const Y_TABELA = 59;
export const ALTURA_LINHA = 5;
const Y_RODAPE = 268;
/** Linha de assinatura (y, em mm): a tabela precisa terminar acima dela. */
export const Y_ASSINATURA = Y_RODAPE + 14;

/** Larguras (mm) das colunas de cada bloco e o recuo horizontal das células. */
export const COLUNAS = { furo: 9.75, objetiva: 11.05, perf: 13.1, desmonte: 13.1 };
export const PAD_H = 1;
/** Corpo da tabela 7 pt; títulos 6,5 pt para caberem sem corte. */
export const FONTE_CORPO = 7;
export const FONTE_TITULO = 6.5;

/** Caixas Produção / Amortecimento do cabeçalho. */
export const CAIXA_Y = 33;
export const CAIXA_ITENS_POR_LINHA = 2;
/** Maior número de linhas numa caixa (Produção tem 6 itens em 3 linhas e mais a linha da regularização). */
const CAIXA_MAX_LINHAS = 4;
const CAIXA_PRIMEIRA_LINHA = 8.5;
const CAIXA_PASSO = 4.2;
/** Altura calculada para conter todas as linhas, com folga embaixo. */
export const CAIXA_H =
  CAIXA_PRIMEIRA_LINHA + (CAIXA_MAX_LINHAS - 1) * CAIXA_PASSO + 2.5;
export function baselineItemCaixa(i: number): number {
  return CAIXA_Y + CAIXA_PRIMEIRA_LINHA + Math.floor(i / CAIXA_ITENS_POR_LINHA) * CAIXA_PASSO;
}
/** Itens de Produção (6 na grade + a linha da regularização) e de Amortecimento (5). */
export const CAIXA_COLUNAS_ITENS = [7, 5];

/** Número no formato brasileiro com `casas` decimais (vírgula); `agrupar: false` tira o ponto de milhar (coordenadas UTM). */
export function numeroBR(v: number, casas: number, agrupar = true): string {
  return v.toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas, useGrouping: agrupar });
}

/** "2026-11-12" -> "12/11/2026"; qualquer outro texto passa como está. */
export function dataBR(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : iso;
}

/** Corta o texto com reticências ("...", seguro em WinAnsi) para caber em `max` mm (fonte atual). */
export function ajustarTexto(doc: jsPDF, texto: string, max: number): string {
  if (max <= 0) return '';
  if (doc.getTextWidth(texto) <= max) return texto;
  let t = texto;
  while (t.length > 0 && doc.getTextWidth(`${t}...`) > max) t = t.slice(0, -1);
  return t.length > 0 ? `${t.trimEnd()}...` : '';
}

/** Rótulo em negrito seguido do valor; sem valor, uma linha para escrever à mão. */
function campo(doc: jsPDF, x: number, y: number, largura: number, rotulo: string, valor?: string) {
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.text(`${rotulo}:`, x, y);
  const xv = x + doc.getTextWidth(`${rotulo}: `) + 0.5;
  if (valor === undefined) {
    doc.setLineWidth(0.2);
    doc.line(xv, y + 0.6, x + largura - 2, y + 0.6);
  } else {
    doc.setFont('helvetica', 'normal');
    doc.text(ajustarTexto(doc, valor, x + largura - 2 - xv), xv, y);
  }
}

function cabecalho(doc: jsPDF, projeto: Projeto, totais: Totais) {
  const f = projeto.fogo;
  const larg = LARGURA - 2 * MARGEM;
  const q = larg / 4;
  const x = (i: number) => MARGEM + i * q;

  doc.setTextColor(0);
  doc.setDrawColor(0);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text('Planilha de Medição', MARGEM, 13);
  doc.setFontSize(9);
  doc.text(`Fogo ${f.numero}`, LARGURA - MARGEM, 13, { align: 'right' });
  doc.setLineWidth(0.4);
  doc.line(MARGEM, 15, LARGURA - MARGEM, 15);

  let y = 20;
  campo(doc, x(0), y, q, 'Fogo', f.numero);
  campo(doc, x(1), y, q, 'Polígono', f.poligono);
  campo(doc, x(2), y, q, 'Data da marcação', dataBR(f.dataMarcacao));
  campo(doc, x(3), y, q, 'Data da medição');
  y += 5;
  campo(doc, x(0), y, q, 'Cota objetiva (m)', numeroBR(f.cotaObjetiva, 2));
  campo(doc, x(1), y, q, 'Litologia', f.litologia);
  campo(doc, x(2), y, q, 'Operador', f.operador);
  campo(doc, x(3), y, q, 'Turno', f.turno);
  y += 5;
  campo(doc, x(0), y, q, 'Malha', `${numeroBR(f.malha.afastamento, 1)} × ${numeroBR(f.malha.espacamento, 1)} m`);
  campo(doc, x(1), y, q, 'Total de furos', String(totais.totalFuros));
  campo(doc, x(2), y, q, 'Perfuração objetiva (m)', numeroBR(totais.perfuracaoTotalM, 1));
  campo(doc, x(3), y, q, 'Total de furos perfurados');

  // Blocos Produção e Amortecimento
  const yb = CAIXA_Y;
  const hb = CAIXA_H;
  const lb = (larg - 4) / 2;
  /** Cada item é [rótulo, valor]; um terceiro elemento `true` o estende pela largura da caixa (linha inteira). */
  const caixa = (xi: number, titulo: string, itens: [string, string, boolean?][]) => {
    doc.setLineWidth(0.25);
    doc.rect(xi, yb, lb, hb);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.text(titulo, xi + 2, yb + 4.2);
    const col = lb / 2;
    itens.forEach(([r, v, inteira], i) => {
      const cx = xi + 2 + (i % 2) * col;
      const cy = baselineItemCaixa(i);
      campo(doc, cx, cy, inteira ? lb - 3 : col - 1, r, v);
    });
  };
  caixa(MARGEM, 'Produção', [
    ['Nº de furos', String(totais.producao)],
    ['Diâmetro (pol)', numeroBR(f.producao.diametroPol, 1)],
    ['Subfuração (m)', numeroBR(f.producao.subfuracao, 1)],
    ['Inclinação', formatarInclinacao(f.producao.inclinacao)],
    ['Extras', String(totais.extras)],
    ['Regularização', String(totais.regularizacao)],
    ['Regularização (RC/RB)', `incl. ${formatarInclinacao(f.regularizacao.inclinacao)}`, true],
  ]);
  caixa(MARGEM + lb + 4, 'Amortecimento', [
    ['Nº de furos', String(totais.amortecimento)],
    ['Diâmetro (pol)', numeroBR(f.amortecimento.diametroPol, 1)],
    ['Subfuração (m)', numeroBR(f.amortecimento.subfuracao, 1)],
    ['Espaçamento (m)', numeroBR(f.amortecimento.espacamento, 1)],
    ['Inclinação', formatarInclinacao(f.amortecimento.inclinacao)],
  ]);
}

function rodape(doc: jsPDF, pagina: number, total: number) {
  doc.setTextColor(0);
  doc.setDrawColor(0);
  doc.setLineWidth(0.3);
  const larg = LARGURA - 2 * MARGEM;
  const yl = Y_RODAPE + 14;
  const w = (larg - 20) / 2;
  doc.line(MARGEM, yl, MARGEM + w, yl);
  doc.line(MARGEM + w + 20, yl, LARGURA - MARGEM, yl);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.text('Equipe de perfuração', MARGEM + w / 2, yl + 4, { align: 'center' });
  doc.text('Equipe de desmonte', MARGEM + w + 20 + w / 2, yl + 4, { align: 'center' });
  doc.setFontSize(7.5);
  doc.text(`Página ${pagina} de ${total}`, LARGURA - MARGEM, ALTURA - 6, { align: 'right' });
}

export function gerarPdfMedicao(
  projeto: Projeto,
  calc: { profundidades: number[]; totais: Totais },
): jsPDF {
  const doc = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait', compress: false });
  doc.setProperties({ title: `Planilha de Medição — Fogo ${projeto.fogo.numero}`, creator: 'PerfMine' });
  doc.setCreationDate(new Date(Date.UTC(2000, 0, 1)));
  doc.setFileId('00000000000000000000000000000000');

  const n = projeto.furos.length;
  const porPagina = FUROS_POR_BLOCO * BLOCOS_POR_PAGINA;
  const paginas = Math.max(1, Math.ceil(n / porPagina));
  const larguraBloco = (LARGURA - 2 * MARGEM - (BLOCOS_POR_PAGINA - 1) * FOLGA_BLOCOS) / BLOCOS_POR_PAGINA;

  for (let p = 0; p < paginas; p++) {
    if (p > 0) doc.addPage();
    cabecalho(doc, projeto, calc.totais);
    for (let b = 0; b < BLOCOS_POR_PAGINA; b++) {
      const ini = p * porPagina + b * FUROS_POR_BLOCO;
      const fim = Math.min(ini + FUROS_POR_BLOCO, n);
      if (ini >= fim) break;
      const corpo: string[][] = [];
      for (let i = ini; i < fim; i++) {
        corpo.push([projeto.furos[i].nome, numeroBR(calc.profundidades[i], 1), '', '']);
      }
      const esq = MARGEM + b * (larguraBloco + FOLGA_BLOCOS);
      autoTable(doc, {
        head: [['Furo', 'Objetiva', 'Perf.', 'Desmonte']],
        body: corpo,
        startY: Y_TABELA,
        margin: { left: esq, right: LARGURA - esq - larguraBloco, top: Y_TABELA, bottom: 10 },
        tableWidth: larguraBloco,
        theme: 'grid',
        styles: {
          font: 'helvetica', fontSize: FONTE_CORPO, textColor: 0, lineColor: 0, lineWidth: 0.15,
          cellPadding: { top: 0.5, bottom: 0.5, left: PAD_H, right: PAD_H }, minCellHeight: ALTURA_LINHA,
          valign: 'middle', overflow: 'ellipsize',
        },
        headStyles: { fontSize: FONTE_TITULO, fillColor: 255, textColor: 0, fontStyle: 'bold', halign: 'center', overflow: 'linebreak' },
        columnStyles: {
          0: { cellWidth: COLUNAS.furo, halign: 'center' },
          1: { cellWidth: COLUNAS.objetiva, halign: 'center' },
          2: { cellWidth: COLUNAS.perf },
          3: { cellWidth: COLUNAS.desmonte },
        },
      });
    }
  }

  for (let p = 1; p <= paginas; p++) {
    doc.setPage(p);
    rodape(doc, p, paginas);
  }
  return doc;
}
