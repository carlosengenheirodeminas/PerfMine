// Roda em jsdom porque o svg2pdf precisa de DOM. O jsdom não tem getBBox nem canvas: ver `prepararDom`.
import { beforeAll, describe, expect, it } from 'vitest';
import { jsPDF } from 'jspdf';
import { casosCalibracao, montarCaso } from '../../tests/fixtures/fogosCalibracao';
import { gerarFogo } from '../../tests/fixtures/gerarFogo';
import { ESTILO_PADRAO } from '../ui/croqui/estiloCroqui';
import { layoutDoCroqui, sobreposicoesDoCroqui } from '../ui/croqui/quadro';
import { larguraTextoMm } from '../ui/croqui/rotulos';
import { fogoGabarito } from '../ui/croqui/gabaritoParaTeste';
import {
  FONTE_INCLINACAO_CARIMBO,
  FONTE_ROTULO_CARIMBO,
  FONTE_VALOR_MIN,
  LINHAS_POR_BLOCO,
  ajustarCampo,
  camposCarimbo,
  colunasTabela,
  gerarPdfCroqui,
  geometriaCroqui,
  inclinacoesCarimbo,
  selecionarRotulosGrade,
} from './pdfCroqui';

/**
 * O jsdom não implementa `getBBox` (o svg2pdf mede o texto com ele quando não há canvas) nem `canvas.getContext`.
 * Estes substitutos só medem o texto de forma aproximada (0,55 x o corpo da fonte por caractere): bastam para o PDF
 * montar e para os testes de estrutura. A medição real é exercida no navegador (tests/visual/croqui.spec.ts).
 */
function prepararDom() {
  (SVGElement.prototype as unknown as { getBBox: () => unknown }).getBBox = function (this: SVGElement) {
    const fs = parseFloat(this.getAttribute('font-size') ?? '10');
    return { x: 0, y: 0, width: (this.textContent ?? '').length * fs * 0.55, height: fs };
  };
  HTMLCanvasElement.prototype.getContext = (() => null) as unknown as HTMLCanvasElement['getContext'];
}

beforeAll(prepararDom);

const casos = casosCalibracao();
const caso = (nome: string) => montarCaso(casos.find((c) => c.nome.startsWith(nome))!);
const conta = (s: string, t: string) => s.split(t).length - 1;
/** Operador de texto do PDF, com os parênteses escapados. */
const tj = (t: string) => `(${t.replace(/([()\\])/g, '\\$1')}) Tj`;

/** Conteúdo de cada página (PDF sem compressão): o fluxo que traz "Página X de Y". */
function paginas(doc: jsPDF): string[] {
  const s = doc.output();
  const fluxos = s.split(/\nstream\r?\n/).slice(1).map((f) => f.slice(0, f.indexOf('endstream')));
  const porPagina: string[] = [];
  for (const f of fluxos) {
    const m = /\(Página (\d+) de \d+\) Tj/.exec(f);
    if (m) porPagina[Number(m[1]) - 1] = f;
  }
  return porPagina;
}

describe('gerarPdfCroqui', () => {
  it('gabarito, fundo branco, A4: 2 páginas (desenho + coordenadas) com RC1, 8273116,00 e 1:', async () => {
    const { projeto, calc } = caso('gabarito');
    const { doc, layout } = await gerarPdfCroqui(projeto, calc, { fundo: 'branco', folha: 'A4' });
    expect(doc.getNumberOfPages()).toBe(2);
    const s = doc.output();
    expect(s).toContain('(RC1) Tj');
    expect(s).toContain('(8273116,00) Tj');
    expect(s).toContain('1:');
    expect(s).toContain(`1:${layout.escala}`);
    expect(layout.folha).toBe('A4');
    // o desenho é recortado à própria área (o fundo com imagem nunca invade o carimbo nem as margens)
    expect(paginas(doc)[0]).toMatch(/\nW\s*\nn\n/);
  });

  it('300 furos: as páginas de coordenadas trazem todos os nomes, uma vez cada', async () => {
    const furos = gerarFogo(300, 5, 6);
    const { projeto, calc } = montarCaso({ nome: '', furos, fogo: { ...fogoGabarito, cotaObjetiva: 302, alturaBanco: 10, malha: { afastamento: 5, espacamento: 6 } } });
    const { doc } = await gerarPdfCroqui(projeto, calc, { fundo: 'branco', folha: 'A4' });
    expect(doc.getNumberOfPages()).toBe(1 + Math.ceil(300 / (2 * LINHAS_POR_BLOCO)));
    const tabela = paginas(doc).slice(1).join('\n');
    for (const f of furos) expect(conta(tabela, `(${f.nome}) Tj`), `furo ${f.nome}`).toBe(1);
  });

  it('toda página tem "Página X de Y"', async () => {
    const { projeto, calc } = montarCaso(casos[2]);
    const { doc } = await gerarPdfCroqui(projeto, calc, { fundo: 'branco', folha: 'A4' });
    const n = doc.getNumberOfPages();
    expect(n).toBeGreaterThanOrEqual(3);
    const s = doc.output();
    for (let i = 1; i <= n; i++) expect(s).toContain(`(Página ${i} de ${n}) Tj`);
    expect(paginas(doc)).toHaveLength(n);
  });

  it('colunas da tabela: Furo, Tipo, Norte, Leste, Cota, Incl. e Comprimento; sem milhar, vírgula decimal', async () => {
    const { projeto, calc } = caso('gabarito');
    const { doc } = await gerarPdfCroqui(projeto, calc, { fundo: 'branco', folha: 'A4' });
    const tabela = paginas(doc)[1];
    for (const t of ['Furo', 'Tipo', 'Norte', 'Leste', 'Cota', 'Incl.', 'Comprimento', 'Reg. praça', 'Amortecimento', 'Produção']) {
      expect(tabela, t).toContain(`(${t}) Tj`);
    }
    expect(tabela).toMatch(/\(8273116,00\) Tj/);
    expect(tabela).not.toMatch(/\(8\.273\.116/);
    expect(tabela).toMatch(/\(\d{3}\.?\d*,\d{2}\) Tj/);
  });

  describe('inclinação', () => {
    const casoInclinado = () => {
      const c = montarCaso(casos.find((x) => x.nome.startsWith('gabarito'))!);
      const fogo = {
        ...c.projeto.fogo,
        producao: { ...c.projeto.fogo.producao, inclinacao: 15 },
        amortecimento: { ...c.projeto.fogo.amortecimento, inclinacao: 10 },
        regularizacao: { inclinacao: 0 },
      };
      return montarCaso({ nome: 'gabarito inclinado', furos: c.projeto.furos, fogo });
    };

    it('o carimbo traz a inclinação de produção, regularização e amortecimento', async () => {
      const { projeto, calc } = casoInclinado();
      const { doc } = await gerarPdfCroqui(projeto, calc, { fundo: 'branco', folha: 'A4' });
      const p1 = paginas(doc)[0];
      for (const t of ['Incl. produção 15°', 'Incl. regularização 0°', 'Incl. amortecimento 10°']) expect(p1, t).toContain(tj(t));
    });

    it('as linhas do carimbo cabem na célula (A4 retrato, inclinação com casa decimal)', () => {
      const { projeto } = casoInclinado();
      const fogo = { ...projeto.fogo, producao: { ...projeto.fogo.producao, inclinacao: 12.5 } };
      const g = geometriaCroqui({ folha: 'A4', orientacao: 'retrato', escala: 200, areaUtilMm: { largura: 190, altura: 242 }, cabe: true });
      const doc = new jsPDF({ unit: 'mm', format: 'a4' });
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(FONTE_INCLINACAO_CARIMBO);
      const textos = inclinacoesCarimbo({ ...projeto, fogo });
      expect(textos).toEqual(['Incl. produção 12,5°', 'Incl. regularização 0°', 'Incl. amortecimento 10°']);
      for (const t of textos) expect(doc.getTextWidth(t), t).toBeLessThanOrEqual(g.carimbo.w / 3 - 2.4);
    });

    it('a tabela de coordenadas tem Incl. e Comprimento; o furo 1 sai com 15° e 11,2', async () => {
      const { projeto, calc } = casoInclinado();
      const { doc } = await gerarPdfCroqui(projeto, calc, { fundo: 'branco', folha: 'A4' });
      const tabela = paginas(doc)[1];
      for (const t of ['Incl.', 'Comprimento', '15°', '11,2', '10°', '0°']) expect(tabela, t).toContain(`(${t}) Tj`);
      expect(tabela).not.toContain('(Prof.) Tj');
      expect(tabela).not.toContain('(objetiva) Tj');
    });

    it('o rótulo de profundidade do furo 1 no desenho é 11,2 e a legenda diz "comprimento"', async () => {
      const { projeto, calc } = casoInclinado();
      expect(calc.profundidades[0]).toBe(11.2);
      const { doc } = await gerarPdfCroqui(projeto, calc, { fundo: 'branco', folha: 'A4' });
      const p1 = paginas(doc)[0];
      expect(p1).toContain(tj('11,2'));
      expect(p1).toContain(tj('Rótulo: furo e comprimento (m)'));
      expect(p1).not.toContain('prof. objetiva');
    });

    it('34 e 60 furos: a tabela ocupa uma única página de coordenadas', async () => {
      for (const nome of ['gabarito', 'malha-4x6']) {
        const { projeto, calc } = caso(nome);
        const { doc } = await gerarPdfCroqui(projeto, calc, { fundo: 'branco', folha: 'A4' });
        expect(doc.getNumberOfPages(), nome).toBe(2);
      }
    });
  });

  it('A3 dá página maior e escala menor ou igual', async () => {
    const { projeto, calc } = montarCaso(casos[2]);
    const a4 = await gerarPdfCroqui(projeto, calc, { fundo: 'branco', folha: 'A4' });
    const a3 = await gerarPdfCroqui(projeto, calc, { fundo: 'branco', folha: 'A3' });
    expect(a3.layout.escala).toBeLessThanOrEqual(a4.layout.escala);
    expect(a3.layout.areaUtilMm.largura * a3.layout.areaUtilMm.altura).toBeGreaterThan(a4.layout.areaUtilMm.largura * a4.layout.areaUtilMm.altura);
    const tam = (d: jsPDF) => [d.internal.pageSize.getWidth(), d.internal.pageSize.getHeight()].sort((x, y) => x - y).map(Math.round);
    expect(tam(a4.doc)).toEqual([210, 297]);
    expect(tam(a3.doc)).toEqual([297, 420]);
    expect(a3.doc.getNumberOfPages()).toBeLessThanOrEqual(a4.doc.getNumberOfPages());
  });

  it('só preto, branco e cinza: nenhum operador de cor RGB/CMYK colorido e nenhum "var("', async () => {
    const { projeto, calc } = caso('gabarito');
    const { doc } = await gerarPdfCroqui(projeto, calc, { fundo: 'branco', folha: 'A4' });
    const s = doc.output();
    expect(s).not.toContain('var(');
    const cores = [...s.matchAll(/(?:^|\n)((?:-?[\d.]+ ){3,4})(rg|RG|k|K)(?=\n| )/g)];
    for (const m of cores) {
      const v = m[1].trim().split(' ').map(Number);
      if (m[2] === 'rg' || m[2] === 'RG') expect(new Set(v).size, m[0]).toBe(1);
      else expect(v.slice(0, 3).every((x) => x === 0), m[0]).toBe(true);
    }
    // e os operadores de cinza existem (g/G), o que mostra que a conferência acima enxergou o fluxo
    expect(s).toMatch(/\n[\d.]+ g\n/);
  });

  it('é reproduzível (mesma entrada, mesmos bytes)', async () => {
    const { projeto, calc } = caso('gabarito');
    const a = (await gerarPdfCroqui(projeto, calc, { fundo: 'branco', folha: 'A4' })).doc.output();
    const b = (await gerarPdfCroqui(projeto, calc, { fundo: 'branco', folha: 'A4' })).doc.output();
    expect(a).toBe(b);
  });

  it('fundo "imagem" sem imagem ou sem alinhamento recusa com mensagem clara', async () => {
    const { projeto, calc } = caso('gabarito');
    await expect(gerarPdfCroqui(projeto, calc, { fundo: 'imagem', folha: 'A4' })).rejects.toThrow(/imagem/i);
  });

  it('desenha a seta norte, a escala gráfica e a legenda dos cinco tipos na página 1', async () => {
    const { projeto, calc } = caso('gabarito');
    const { doc, layout } = await gerarPdfCroqui(projeto, calc, { fundo: 'branco', folha: 'A4' });
    const p1 = paginas(doc)[0];
    expect(p1).toContain('(N) Tj');
    expect(p1).toContain(`(Escala 1:${layout.escala}) Tj`);
    for (const t of ['Produção', 'Extra', 'Regularização (praça)', 'Regularização (pé do banco)', 'Amortecimento']) expect(p1, t).toContain(tj(t));
    expect(p1).toMatch(/\(\d+(,\d)? m\) Tj/);
  });
});

describe('calibração dos tamanhos (ESTILO_PADRAO)', () => {
  it('fontes >= 7 pt e símbolo dentro da faixa calibrada', () => {
    expect(ESTILO_PADRAO.fonteNomePt).toBeGreaterThanOrEqual(7);
    expect(ESTILO_PADRAO.fonteProfPt).toBeGreaterThanOrEqual(7);
    expect(ESTILO_PADRAO.raioSimboloMm).toBeGreaterThanOrEqual(0.8);
    expect(ESTILO_PADRAO.raioSimboloMm).toBeLessThanOrEqual(1.5);
  });

  for (const c of casos) {
    it(`${c.nome}: 0 sobreposições na escala que o layout escolhe em A4`, () => {
      const { calc } = montarCaso(c);
      const layout = layoutDoCroqui(c.furos, calc.poligono, 'A4');
      expect(sobreposicoesDoCroqui(c.furos, calc.poligono, calc.profundidades, layout.escala, layout.areaUtilMm, ESTILO_PADRAO)).toBe(0);
    });
  }

  it('o campo `sobreposicoes` do PDF concorda com a conta direta (gabarito e malha de 60 furos)', async () => {
    for (const nome of ['gabarito', 'malha-4x6']) {
      const c = casos.find((x) => x.nome.startsWith(nome))!;
      const { projeto, calc } = montarCaso(c);
      const { sobreposicoes, layout } = await gerarPdfCroqui(projeto, calc, { fundo: 'branco', folha: 'A4' });
      expect(sobreposicoes).toBe(0);
      expect(sobreposicoes).toBe(sobreposicoesDoCroqui(c.furos, calc.poligono, calc.profundidades, layout.escala, layout.areaUtilMm, ESTILO_PADRAO));
    }
  });
});

describe('diagramação', () => {
  const layouts = ['A4', 'A3'].flatMap((folha) =>
    casos.map((c) => ({ folha: folha as 'A4' | 'A3', nome: c.nome, layout: layoutDoCroqui(c.furos, montarCaso(c).calc.poligono, folha as 'A4' | 'A3') })),
  );
  const intersecta = (a: { x: number; y: number; w: number; h: number }, b: { x: number; y: number; w: number; h: number }) =>
    a.x < b.x + b.w - 1e-9 && b.x < a.x + a.w - 1e-9 && a.y < b.y + b.h - 1e-9 && b.y < a.y + a.h - 1e-9;
  const dentro = (a: { x: number; y: number; w: number; h: number }, p: { w: number; h: number }) =>
    a.x >= -1e-9 && a.y >= -1e-9 && a.x + a.w <= p.w + 1e-9 && a.y + a.h <= p.h + 1e-9;

  it('o desenho não cruza o carimbo, a legenda nem a seta/escala, e tudo cabe na página', () => {
    for (const { layout, nome, folha } of layouts) {
      const g = geometriaCroqui(layout);
      const rotulo = `${folha} ${nome}`;
      for (const r of [g.desenho, g.carimbo, g.legenda, g.norteEscala]) expect(dentro(r, g.pagina), rotulo).toBe(true);
      for (const r of [g.carimbo, g.legenda, g.norteEscala]) expect(intersecta(g.desenho, r), rotulo).toBe(false);
      expect(intersecta(g.carimbo, g.legenda), rotulo).toBe(false);
      expect(intersecta(g.legenda, g.norteEscala), rotulo).toBe(false);
      expect(intersecta(g.carimbo, g.norteEscala), rotulo).toBe(false);
      // margem de >= 10 mm nos quatro lados do desenho (cabem os rótulos da grade) e rodapé livre abaixo da faixa
      expect(g.desenho.x).toBeGreaterThanOrEqual(10);
      expect(g.desenho.y).toBeGreaterThanOrEqual(10);
      expect(g.pagina.h - (g.carimbo.y + g.carimbo.h)).toBeGreaterThanOrEqual(8);
      expect(g.desenho.w).toBe(layout.areaUtilMm.largura);
      expect(g.desenho.h).toBe(layout.areaUtilMm.altura);
    }
  });

  it('retrato e paisagem têm página com a orientação do layout', () => {
    const g = geometriaCroqui({ folha: 'A4', orientacao: 'paisagem', escala: 500, areaUtilMm: { largura: 277, altura: 155 }, cabe: true });
    expect(g.pagina).toEqual({ w: 297, h: 210 });
    const r = geometriaCroqui({ folha: 'A4', orientacao: 'retrato', escala: 500, areaUtilMm: { largura: 190, altura: 242 }, cabe: true });
    expect(r.pagina).toEqual({ w: 210, h: 297 });
  });

  it('campos do carimbo: os sete obrigatórios e valores longos cabem na célula (fonte >= mínima ou reticências)', () => {
    const { projeto } = caso('gabarito');
    const longos = {
      ...projeto,
      fogo: {
        ...projeto.fogo,
        poligono: 'Polígono RF-07 setor norte da cava principal ampliada',
        operador: 'Operador com um nome extremamente comprido da Silva Sauro',
        turno: 'Turno A (noturno, de domingo a quinta)',
      },
    };
    const campos = camposCarimbo(longos, projeto.furos.length, 200);
    const rotulos = campos.map((c) => c.rotulo);
    for (const r of ['Fogo', 'Polígono', 'Data da marcação', 'Cota objetiva', 'Malha', 'Operador', 'Turno']) expect(rotulos).toContain(r);
    const g = geometriaCroqui({ folha: 'A4', orientacao: 'retrato', escala: 200, areaUtilMm: { largura: 190, altura: 242 }, cabe: true });
    const celula = g.carimbo.w / 3;
    const doc = new jsPDF({ unit: 'mm', format: 'a4' });
    for (const c of campos) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(FONTE_ROTULO_CARIMBO);
      expect(doc.getTextWidth(c.rotulo), c.rotulo).toBeLessThanOrEqual(celula - 2.4);
      const { texto, fonte } = ajustarCampo(doc, c.valor, celula - 2.4);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(fonte);
      expect(doc.getTextWidth(texto), c.rotulo).toBeLessThanOrEqual(celula - 2.4 + 1e-6);
      expect(fonte).toBeGreaterThanOrEqual(FONTE_VALOR_MIN);
    }
    expect(campos.find((c) => c.rotulo === 'Operador')!.valor).toContain('Operador');
  });

  it('valores comuns do carimbo ficam na fonte cheia', () => {
    const doc = new jsPDF({ unit: 'mm', format: 'a4' });
    expect(ajustarCampo(doc, '12/11/2026', 30).fonte).toBe(9);
    expect(ajustarCampo(doc, '4,0 × 4,5 m', 30).texto).toBe('4,0 × 4,5 m');
  });

  it('rótulos da grade: escolhidos sem se encavalar e sempre dentro do intervalo', () => {
    const pos = [5, 12, 19, 26, 33, 40, 47, 54, 61, 68, 75, 82, 89];
    const sel = selecionarRotulosGrade(pos, 10, 1.5);
    expect(sel.length).toBeGreaterThan(2);
    for (let i = 1; i < sel.length; i++) expect(pos[sel[i]] - pos[sel[i - 1]]).toBeGreaterThanOrEqual(11.5);
    expect(selecionarRotulosGrade([], 10, 1.5)).toEqual([]);
  });

  it('rótulos UTM da grade cabem na margem: texto de 7 pt mais largo que o passo é pulado, o resto aparece inteiro', async () => {
    const { projeto, calc } = caso('gerarFogo(300');
    const { doc, layout } = await gerarPdfCroqui(projeto, calc, { fundo: 'branco', folha: 'A4' });
    const g = geometriaCroqui(layout);
    const p1 = paginas(doc)[0];
    const medidor = new jsPDF({ unit: 'mm', format: 'a4' });
    medidor.setFont('helvetica', 'normal');
    medidor.setFontSize(7);
    const re = /BT\n\/F(\d+) ([\d.]+) Tf\n[\d.]+ TL\n[\d.]+ g\n([\d.-]+) ([\d.-]+) Td\n\((\d{6,7})\) Tj\nET/g;
    const pt = 72 / 25.4;
    let n = 0;
    for (const m of p1.matchAll(re)) {
      const x = Number(m[3]) / pt;
      const y = g.pagina.h - Number(m[4]) / pt;
      // acima do quadro (rótulo de leste) ou à esquerda (rótulo de norte, girado)
      const w = medidor.getTextWidth(m[5]);
      if (y < g.desenho.y) {
        expect(x).toBeGreaterThanOrEqual(1);
        expect(x + w).toBeLessThanOrEqual(g.pagina.w - 1);
        expect(y).toBeGreaterThan(g.desenho.y - 10);
      }
      n++;
    }
    expect(n).toBeGreaterThan(2);
  });

  it('tabela: 2 blocos que cabem na página, com os títulos inteiros nas colunas', () => {
    const doc = new jsPDF({ unit: 'mm', format: 'a4' });
    for (const folha of ['A4', 'A3'] as const) {
      const c = colunasTabela(folha);
      expect(c.margem * 2 + c.bloco * 2 + c.folga).toBeLessThanOrEqual(c.pagina.w + 1e-9);
      expect(c.larguras.reduce((a, b) => a + b, 0)).toBeCloseTo(c.bloco, 6);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(c.fonteTitulo);
      const titulos = ['Furo', 'Tipo', 'Norte', 'Leste', 'Cota', 'Incl.', 'Comprimento'];
      const colTitulo = [0, 1, 2, 3, 4, 5, 6];
      titulos.forEach((t, i) => expect(doc.getTextWidth(t), t).toBeLessThanOrEqual(c.larguras[colTitulo[i]] - 2 * c.padH));
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(c.fonteCorpo);
      const largos: [string, number][] = [['RC1234', 0], ['Amortecimento', 1], ['8273116,00', 2], ['600200,00', 3], ['1311,85', 4], ['12,5°', 5], ['-12,5', 6]];
      for (const [t, col] of largos) expect(doc.getTextWidth(t), t).toBeLessThanOrEqual(c.larguras[col] - 2 * c.padH);
      expect(c.fonteCorpo).toBeGreaterThanOrEqual(7);
    }
  });

  it('as linhas de um bloco cheio terminam acima do rodapé (nenhuma página extra)', async () => {
    const furos = gerarFogo(2 * LINHAS_POR_BLOCO, 4, 4.5);
    const { projeto, calc } = montarCaso({ nome: '', furos, fogo: { ...fogoGabarito, cotaObjetiva: 302, alturaBanco: 10 } });
    const { doc } = await gerarPdfCroqui(projeto, calc, { fundo: 'branco', folha: 'A4' });
    expect(doc.getNumberOfPages()).toBe(2);
    const fim = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY;
    expect(fim).toBeLessThan(297 - 12);
  });
});

describe('métrica dos rótulos', () => {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const ascii = Array.from({ length: 95 }, (_, i) => String.fromCharCode(32 + i));

  it('a largura estimada de cada caractere ASCII (normal e negrito) é a da Helvetica do PDF', () => {
    for (const negrito of [false, true]) {
      doc.setFont('helvetica', negrito ? 'bold' : 'normal');
      doc.setFontSize(10);
      for (const c of ascii) {
        expect(larguraTextoMm(c, 10, negrito), `${negrito ? 'negrito' : 'normal'} "${c}"`).toBeCloseTo(doc.getTextWidth(c), 1);
      }
    }
  });

  it('nomes e profundidades típicos: estimativa dentro de 2% da medida do PDF', () => {
    for (const [t, negrito] of [['RC1', true], ['RB12', true], ['A345', true], ['E7', true], ['1234', true], ['10,9', false], ['-0,5', false], ['RC12 10,9', true]] as const) {
      doc.setFont('helvetica', negrito ? 'bold' : 'normal');
      doc.setFontSize(9);
      const real = doc.getTextWidth(t);
      expect(Math.abs(larguraTextoMm(t, 9, negrito) - real) / real, t).toBeLessThan(0.02);
    }
  });

  it('caractere sem métrica (acento) usa o valor conservador de 0,6 do corpo', () => {
    expect(larguraTextoMm('Ç', 10)).toBeCloseTo(0.6 * 10 * 0.3528, 6);
  });
});
