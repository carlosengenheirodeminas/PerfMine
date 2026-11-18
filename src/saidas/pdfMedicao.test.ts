// @vitest-environment node
import { describe, it, expect } from 'vitest';
import { jsPDF } from 'jspdf';
import {
  gerarPdfMedicao, FUROS_POR_BLOCO, BLOCOS_POR_PAGINA, COLUNAS, PAD_H, MARGEM, LARGURA, FOLGA_BLOCOS, FONTE_CORPO, FONTE_TITULO,
  CAIXA_Y, CAIXA_H, CAIXA_COLUNAS_ITENS, baselineItemCaixa, Y_ASSINATURA,
} from './pdfMedicao';
import { calcularTotais, profundidadeObjetiva } from '../core/furos';
import type { Furo, ParametrosFogo, Projeto } from '../core/tipos';
import { fogoGabarito, furosGabarito } from '../ui/croqui/gabaritoParaTeste';
import { gerarFogo } from '../../tests/fixtures/gerarFogo';
import malha60 from '../../tests/fixtures/malha-4x6-60furos.json';

function montar(furos: Furo[], fogo: ParametrosFogo = fogoGabarito) {
  const projeto: Projeto = {
    versao: 2, fogo, furos,
    poligonoFogo: { automatico: true, vertices: [] },
    croqui: { escalaFonte: 1 },
  };
  const calc = { profundidades: furos.map((f) => profundidadeObjetiva(f, fogo)), totais: calcularTotais(furos, fogo) };
  return gerarPdfMedicao(projeto, calc);
}
const conta = (s: string, t: string) => s.split(t).length - 1;

describe('gerarPdfMedicao', () => {
  it('constantes de layout', () => {
    expect(FUROS_POR_BLOCO).toBe(41);
    expect(BLOCOS_POR_PAGINA).toBe(4);
  });
  it('gabarito (34 furos) cabe em 1 página', () => {
    expect(montar(furosGabarito).getNumberOfPages()).toBe(1);
  });
  it('300 furos -> 2 páginas; 1400 furos -> 9 páginas', () => {
    expect(montar(gerarFogo(300, 4, 4.5)).getNumberOfPages()).toBe(2);
    expect(montar(gerarFogo(1400, 4, 4.5)).getNumberOfPages()).toBe(9);
  });
  it('contém os textos obrigatórios e nunca "Britanite"', () => {
    const s = montar(furosGabarito).output();
    for (const t of ['Desmonte', 'Equipe de perfuração', 'Equipe de desmonte', 'Fogo', '1234']) expect(s).toContain(t);
    expect(s).not.toContain('Britanite');
  });
  it('acentos saem corretos', () => {
    const s = montar(furosGabarito).output();
    for (const t of ['Objetiva', 'Regularização', 'Medição', 'Perfuração', 'Polígono', 'Espaçamento', 'Subfuração', 'Diâmetro']) expect(s).toContain(t);
  });
  it('toda página tem "Página X de Y"', () => {
    const doc = montar(gerarFogo(300, 4, 4.5));
    const s = doc.output();
    expect(conta(s, 'de 2)')).toBe(2);
    expect(s).toContain('Página 1 de 2');
    expect(s).toContain('Página 2 de 2');
    const doc9 = montar(gerarFogo(1400, 4, 4.5)).output();
    for (let i = 1; i <= 9; i++) expect(doc9).toContain(`Página ${i} de 9`);
  });
  it('cabeçalho em todas as páginas', () => {
    const s = montar(gerarFogo(300, 4, 4.5)).output();
    expect(conta(s, 'Data da medição')).toBe(2);
    expect(conta(s, 'Total de furos perfurados')).toBe(2);
  });
  it('fixture de 60 furos: 1 página, primeiro e último furo presentes', () => {
    const furos: Furo[] = malha60.furos.map((f) => ({ nome: f.nome, norte: f.norte, leste: f.leste, cota: f.cota }));
    const doc = montar(furos, { ...fogoGabarito, cotaObjetiva: 760 });
    expect(doc.getNumberOfPages()).toBe(1);
    const s = doc.output();
    expect(s).toContain('(1) Tj');
    expect(s).toContain('(60) Tj');
  });
  it('é reproduzível', () => {
    expect(montar(furosGabarito).output()).toBe(montar(furosGabarito).output());
  });

  describe('inclinação', () => {
    const fogoInclinado: ParametrosFogo = {
      ...fogoGabarito,
      producao: { ...fogoGabarito.producao, inclinacao: 15 },
      amortecimento: { ...fogoGabarito.amortecimento, inclinacao: 10 },
      regularizacao: { inclinacao: 0 },
    };
    it('o cabeçalho mostra a inclinação de cada bloco e a perfuração total soma os comprimentos', () => {
      const s = montar(furosGabarito, fogoInclinado).output();
      for (const t of ['Inclinação', '15°', '10°', 'Regularização \\(RC/RB\\)']) expect(s).toContain(t);
      // exato (Tj), para "0°" não passar por ser parte de "10°"
      expect(s).toContain('(incl. 0°) Tj');
      expect(s).toContain('346,1');
    });
    it('a coluna Objetiva do furo 1 é o comprimento (11,2)', () => {
      const doc = montar(furosGabarito, fogoInclinado);
      type Cel = { cells: { text: string[] }[] };
      const tab = (doc as unknown as { lastAutoTable: { body: Cel[] } }).lastAutoTable;
      expect(tab.body[0].cells[0].text).toEqual(['1']);
      expect(tab.body[0].cells[1].text).toEqual(['11,2']);
    });
    it('inclinação com casa decimal sai com vírgula (12,5°)', () => {
      const f = { ...fogoInclinado, producao: { ...fogoInclinado.producao, inclinacao: 12.5 } };
      expect(montar(furosGabarito, f).output()).toContain('12,5°');
    });
  });

  describe('diagramação', () => {
    const larg = (txt: string, estilo: 'bold' | 'normal') => {
      const d = new jsPDF({ unit: 'mm', format: 'a4' });
      d.setFont('helvetica', estilo);
      d.setFontSize(estilo === 'bold' ? FONTE_TITULO : FONTE_CORPO);
      return d.getTextWidth(txt);
    };
    const util = (w: number) => w - 2 * PAD_H;

    it('colunas somam a largura do bloco', () => {
      const soma = COLUNAS.furo + COLUNAS.objetiva + COLUNAS.perf + COLUNAS.desmonte;
      expect(4 * soma + 3 * FOLGA_BLOCOS + 2 * MARGEM).toBeLessThanOrEqual(LARGURA + 1e-9);
      expect(MARGEM).toBeGreaterThanOrEqual(8);
      expect(FONTE_TITULO).toBeGreaterThanOrEqual(6);
    });
    it('Perf. e Desmonte têm a mesma largura (>= 12 mm) e Furo não encolheu', () => {
      expect(COLUNAS.perf).toBe(COLUNAS.desmonte);
      expect(COLUNAS.perf).toBeGreaterThanOrEqual(12);
      expect(COLUNAS.furo).toBeGreaterThanOrEqual(9.75);
    });
    it('Objetiva é centralizada (título e valores)', () => {
      const doc = montar(furosGabarito);
      type Cel = { cells: { styles: { halign: string } }[] };
      const tab = (doc as unknown as { lastAutoTable: { body: Cel[]; head: Cel[] } }).lastAutoTable;
      expect(tab.head[0].cells[1].styles.halign).toBe('center');
      expect(tab.body[0].cells[1].styles.halign).toBe('center');
    });
    it('títulos do cabeçalho da tabela cabem inteiros na coluna', () => {
      expect(larg('Furo', 'bold')).toBeLessThanOrEqual(util(COLUNAS.furo));
      expect(larg('Objetiva', 'bold')).toBeLessThanOrEqual(util(COLUNAS.objetiva));
      expect(larg('Perf.', 'bold')).toBeLessThanOrEqual(util(COLUNAS.perf));
      expect(larg('Desmonte', 'bold')).toBeLessThanOrEqual(util(COLUNAS.desmonte));
    });
    it('nomes e valores mais largos esperados cabem', () => {
      for (const n of ['RC123', 'RB12', 'A123', '1400']) expect(larg(n, 'normal')).toBeLessThanOrEqual(util(COLUNAS.furo));
      for (const v of ['25,5', '-12,5', '100,0']) expect(larg(v, 'normal')).toBeLessThanOrEqual(util(COLUNAS.objetiva));
    });
    it('todos os campos das caixas ficam dentro delas', () => {
      for (const n of CAIXA_COLUNAS_ITENS) {
        for (let i = 0; i < n; i++) {
          const y = baselineItemCaixa(i);
          expect(y).toBeGreaterThan(CAIXA_Y);
          expect(y).toBeLessThanOrEqual(CAIXA_Y + CAIXA_H - 1);
        }
      }
    });
    it('41 linhas de um bloco cheio terminam acima das assinaturas', () => {
      const doc = montar(gerarFogo(164, 4, 4.5));
      expect(doc.getNumberOfPages()).toBe(1);
      const fim = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY;
      expect(fim).toBeLessThan(Y_ASSINATURA - 3);
    });
    it('a tabela começa abaixo das caixas', () => {
      const doc = montar(gerarFogo(164, 4, 4.5));
      const ini = (doc as unknown as { lastAutoTable: { settings: { startY: number } } }).lastAutoTable.settings.startY;
      expect(ini).toBeGreaterThan(CAIXA_Y + CAIXA_H);
    });
    it('textos longos do cabeçalho não passam da célula', () => {
      const fogo = {
        ...fogoGabarito,
        litologia: 'Itabirito friável com intercalações de hematita compacta',
        operador: 'Operador com um nome extremamente comprido da Silva Sauro',
        poligono: 'Polígono RF-07 setor norte da cava principal ampliada',
      };
      const furos = gerarFogo(50, 4, 4.5).map((f) => ({ ...f, cota: f.cota + 12000 }));
      const saida = montar(furos, fogo).output();
      const medidor = new jsPDF({ unit: 'mm', format: 'a4' });
      const re = /BT\n\/F(\d) ([\d.]+) Tf\n[\d.]+ TL\n[\d.]+ g\n([\d.]+) ([\d.]+) Td\n\((.*?)\) Tj\nET/g;
      const pt = 72 / 25.4;
      const q = (LARGURA - 2 * MARGEM) / 4;
      let campos = 0;
      let cortados = 0;
      for (const m of saida.matchAll(re)) {
        const x = Number(m[3]) / pt;
        const y = 297 - Number(m[4]) / pt;
        if (y < 17 || y > 32) continue;
        medidor.setFont('helvetica', m[1] === '2' ? 'bold' : 'normal');
        medidor.setFontSize(Number(m[2]));
        const celula = Math.floor((x - MARGEM + 0.01) / q);
        expect(x + medidor.getTextWidth(m[5])).toBeLessThanOrEqual(MARGEM + (celula + 1) * q + 0.01);
        campos++;
        if (m[5].endsWith('...')) cortados++;
      }
      expect(campos).toBeGreaterThan(12);
      expect(cortados).toBeGreaterThanOrEqual(2);
    });
  });
});
