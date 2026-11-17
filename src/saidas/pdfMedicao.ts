// PDF da Planilha de Medição (spec 10.1): A4 retrato, preto e branco.
// As colunas Perf. e Desmonte saem em branco, para as equipes preencherem à mão.
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import type { Projeto } from '../core/tipos';
import type { Totais } from '../core/furos';

export const FUROS_POR_BLOCO = 41, BLOCOS_POR_PAGINA = 4;

const LARGURA = 210;
const ALTURA = 297;
const MARGEM = 8;
const FOLGA_BLOCOS = 3;
const Y_TABELA = 54;
const ALTURA_LINHA = 5;
const Y_RODAPE = 268;

function numeroBR(v: number, casas: number): string {
  return v.toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas });
}

/** "2026-11-12" -> "12/11/2026"; qualquer outro texto passa como está. */
function dataBR(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : iso;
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
    doc.text(valor, xv, y, { maxWidth: x + largura - 2 - xv });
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
  const yb = 33;
  const hb = 15;
  const lb = (larg - 4) / 2;
  const caixa = (xi: number, titulo: string, itens: [string, string][]) => {
    doc.setLineWidth(0.25);
    doc.rect(xi, yb, lb, hb);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.text(titulo, xi + 2, yb + 4.2);
    const col = lb / 2;
    itens.forEach(([r, v], i) => {
      const cx = xi + 2 + (i % 2) * col;
      const cy = yb + 8.5 + Math.floor(i / 2) * 4.2;
      campo(doc, cx, cy, col - 1, r, v);
    });
  };
  caixa(MARGEM, 'Produção', [
    ['Nº de furos', String(totais.producao)],
    ['Diâmetro (pol)', numeroBR(f.producao.diametroPol, 1)],
    ['Subfuração (m)', numeroBR(f.producao.subfuracao, 1)],
    ['Extras', String(totais.extras)],
    ['Regularização', String(totais.regularizacao)],
  ]);
  caixa(MARGEM + lb + 4, 'Amortecimento', [
    ['Nº de furos', String(totais.amortecimento)],
    ['Diâmetro (pol)', numeroBR(f.amortecimento.diametroPol, 1)],
    ['Subfuração (m)', numeroBR(f.amortecimento.subfuracao, 1)],
    ['Espaçamento (m)', numeroBR(f.amortecimento.espacamento, 1)],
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
          font: 'helvetica', fontSize: 7, textColor: 0, lineColor: 0, lineWidth: 0.15,
          cellPadding: { top: 0.5, bottom: 0.5, left: 1, right: 1 }, minCellHeight: ALTURA_LINHA,
          valign: 'middle', overflow: 'ellipsize',
        },
        headStyles: { fillColor: 255, textColor: 0, fontStyle: 'bold', halign: 'center' },
        columnStyles: {
          0: { cellWidth: 9, halign: 'center' },
          1: { cellWidth: 11, halign: 'right' },
          2: { cellWidth: 11 },
          3: { cellWidth: 'auto' },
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
