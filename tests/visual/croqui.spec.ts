/// <reference lib="dom" />
// Calibração visual do croqui e geração do PDF no navegador real (Tarefa 18).
// Para guardar PNGs, PDFs e a tabela da varredura, rode com AMOSTRAS_CROQUI=<pasta>:
//   $env:AMOSTRAS_CROQUI = "C:\temp\amostras"; npm run test:visual -- croqui
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { aguardarFontes } from './fontes.js';

const PASTA = process.env.AMOSTRAS_CROQUI;
const guardar = (relativo: string, dados: Buffer | string) => {
  if (!PASTA) return;
  const destino = join(PASTA, relativo);
  mkdirSync(join(destino, '..'), { recursive: true });
  writeFileSync(destino, dados);
};

// Espelho de EstiloCroqui: este arquivo é compilado pelo tsconfig do Node, que não importa de src/.
interface EstiloCroqui {
  fonteNomePt: number;
  fonteProfPt: number;
  raioSimboloMm: number;
  afastamentoRotuloMm: number;
}

type Api = {
  estiloPadrao(): EstiloCroqui;
  desenhar(p: { caso: number; estilo?: Partial<EstiloCroqui>; folha?: 'A4' | 'A3' }): { nome: string; escala: number; orientacao: string; area: { largura: number; altura: number }; sobreposicoes: number };
  varrer(e: EstiloCroqui[]): { fogos: { nome: string; escala: number; orientacao: string; furos: number }[]; linhas: { estilo: EstiloCroqui; sobreposicoes: number[] }[] };
  pdf(caso: number, folha: 'A4' | 'A3'): Promise<{ base64: string; paginas: number; escala: number; sobreposicoes: number }>;
  pdfComImagem(folha: 'A4' | 'A3'): Promise<{ base64: string; paginas: number; escala: number; sobreposicoes: number }>;
  diferencaMaximaCanais(): Promise<{ maior: number; pixelsColoridosNaOrigem: number; lado: number }>;
  medirRotulos(): { total: number; excessos: { texto: string; real: number; caixa: number }[]; menorFontePt: number };
};
declare global {
  interface Window {
    croqui: Api;
  }
}

async function abrir(page: Page) {
  await page.goto('/tests/visual/pagina-teste.html');
  await page.waitForFunction(() => document.title === 'pronto');
  await aguardarFontes(page);
}

const NOMES = ['gerarFogo-20', 'gerarFogo-100', 'gerarFogo-300', 'gabarito', 'fila-21', 'malha-60'];
const CASO = { gabarito: 3, malha60: 5, fogo300: 2 };

test('estilo padrão: 0 sobreposições nos seis fogos e rótulos que cabem nas caixas no navegador real', async ({ page }) => {
  await page.setViewportSize({ width: 1700, height: 1200 });
  await abrir(page);
  for (let caso = 0; caso < NOMES.length; caso++) {
    const r = await page.evaluate((c) => window.croqui.desenhar({ caso: c }), caso);
    expect(r.sobreposicoes, r.nome).toBe(0);
    const m = await page.evaluate(() => window.croqui.medirRotulos());
    expect(m.total, r.nome).toBeGreaterThan(0);
    expect(m.menorFontePt, r.nome).toBeGreaterThanOrEqual(7 - 0.01);
    expect(m.excessos, `${r.nome}: rótulo mais largo que a caixa reservada`).toEqual([]);
    guardar(`png/${NOMES[caso]}-1a${r.escala}.png`, await page.locator('#quadro').screenshot());
  }
});

test('estilos candidatos: imagens lado a lado para a avaliação visual', async ({ page }) => {
  test.skip(!PASTA, 'só quando AMOSTRAS_CROQUI estiver definido');
  await page.setViewportSize({ width: 1700, height: 1200 });
  await abrir(page);
  const candidatos: [string, Partial<EstiloCroqui>][] = [
    ['8.5-8.5-0.9', { fonteNomePt: 8.5, fonteProfPt: 8.5, raioSimboloMm: 0.9 }],
    ['8.5-8-1.0', { fonteNomePt: 8.5, fonteProfPt: 8, raioSimboloMm: 1.0 }],
    ['8-8-1.0', { fonteNomePt: 8, fonteProfPt: 8, raioSimboloMm: 1.0 }],
    ['9-9-0.8', { fonteNomePt: 9, fonteProfPt: 9, raioSimboloMm: 0.8 }],
  ];
  for (const [nome, estilo] of candidatos) {
    for (const caso of [CASO.gabarito, CASO.malha60, CASO.fogo300]) {
      const r = await page.evaluate((p) => window.croqui.desenhar(p), { caso, estilo });
      guardar(`candidatos/${nome}/${NOMES[caso]}-1a${r.escala}.png`, await page.locator('#quadro').screenshot());
    }
  }
});

test('varredura de calibração: fonte do nome 7 a 10 pt, símbolo 0,8 a 1,5 mm, nos seis fogos', async ({ page }) => {
  // 224 estilos × 6 fogos, só cálculo: ~16 s sozinho, passa de 30 s com os outros testes rodando em paralelo.
  test.setTimeout(120_000);
  await abrir(page);
  const ESTILO_PADRAO = await page.evaluate(() => window.croqui.estiloPadrao());
  const estilos: EstiloCroqui[] = [];
  for (const nome of [7, 7.5, 8, 8.5, 9, 9.5, 10]) {
    for (const prof of [7, 7.5, 8, 8.5, 9, 9.5, 10].filter((p) => p <= nome)) {
      for (const raio of [0.8, 0.9, 1.0, 1.1, 1.2, 1.3, 1.4, 1.5]) {
        estilos.push({ fonteNomePt: nome, fonteProfPt: prof, raioSimboloMm: raio, afastamentoRotuloMm: ESTILO_PADRAO.afastamentoRotuloMm });
      }
    }
  }
  const v = await page.evaluate((e) => window.croqui.varrer(e), estilos);
  guardar('calibracao.json', JSON.stringify(v, null, 1));
  const RAIOS = [0.8, 0.9, 1.0, 1.1, 1.2, 1.3, 1.4, 1.5];
  const zero = (n: number, p: number, r: number) =>
    v.linhas.find((l) => l.estilo.fonteNomePt === n && l.estilo.fonteProfPt === p && l.estilo.raioSimboloMm === r)?.sobreposicoes.every((x) => x === 0) ?? false;
  const aprovados = v.linhas.filter((l) => l.sobreposicoes.every((x) => x === 0)).map((l) => l.estilo);
  expect(aprovados.length).toBeGreaterThan(0);
  // Critério de escolha (docs/design/calibracao-croqui.md): aprovado nos seis fogos E em patamar (também 0 com o raio 0,1 mm
  // menor e maior); entre estes, maior fonte do nome, depois da profundidade, depois o raio.
  const patamar = aprovados.filter((e) => {
    const i = RAIOS.indexOf(e.raioSimboloMm);
    return [RAIOS[i - 1], RAIOS[i + 1]].filter((r) => r !== undefined).every((r) => zero(e.fonteNomePt, e.fonteProfPt, r));
  });
  patamar.sort((a, b) => b.fonteNomePt - a.fonteNomePt || b.fonteProfPt - a.fonteProfPt || b.raioSimboloMm - a.raioSimboloMm);
  expect(patamar.length).toBeGreaterThan(0);
  expect(patamar[0].fonteNomePt).toBe(ESTILO_PADRAO.fonteNomePt);
  expect(patamar[0].fonteProfPt).toBe(ESTILO_PADRAO.fonteProfPt);
  expect(patamar[0].raioSimboloMm).toBe(ESTILO_PADRAO.raioSimboloMm);
  expect(ESTILO_PADRAO.fonteNomePt).toBeGreaterThanOrEqual(7);
  expect(ESTILO_PADRAO.fonteProfPt).toBeGreaterThanOrEqual(7);
});

test('PDF no navegador: gabarito, malha de 60 furos, 300 furos e A3', async ({ page }) => {
  test.setTimeout(120_000);
  await abrir(page);
  const gab = await page.evaluate((c) => window.croqui.pdf(c, 'A4'), CASO.gabarito);
  expect(gab.paginas).toBe(2);
  expect(gab.sobreposicoes).toBe(0);
  guardar('pdf/croqui-gabarito-fundo-branco.pdf', Buffer.from(gab.base64, 'base64'));

  const malha = await page.evaluate((c) => window.croqui.pdf(c, 'A4'), CASO.malha60);
  expect(malha.paginas).toBe(2);
  expect(malha.sobreposicoes).toBe(0);
  guardar('pdf/croqui-malha60-fundo-branco.pdf', Buffer.from(malha.base64, 'base64'));

  const grande = await page.evaluate((c) => window.croqui.pdf(c, 'A4'), CASO.fogo300);
  expect(grande.paginas).toBe(1 + Math.ceil(300 / (2 * 54)));
  expect(grande.sobreposicoes).toBe(0);
  guardar('pdf/croqui-300furos-A4.pdf', Buffer.from(grande.base64, 'base64'));

  const a3 = await page.evaluate((c) => window.croqui.pdf(c, 'A3'), CASO.fogo300);
  expect(a3.escala).toBeLessThanOrEqual(grande.escala);
  guardar('pdf/croqui-300furos-A3.pdf', Buffer.from(a3.base64, 'base64'));
});

test('PDF no navegador: fundo com imagem de drone em tons de cinza, recortada à área do desenho', async ({ page }) => {
  test.setTimeout(120_000);
  await abrir(page);
  const r = await page.evaluate(() => window.croqui.pdfComImagem('A4'));
  const bytes = Buffer.from(r.base64, 'base64');
  const texto = bytes.toString('latin1');
  expect(texto.startsWith('%PDF-')).toBe(true);
  expect(r.paginas).toBe(2);
  expect(texto).toContain('/Subtype /Image');
  expect(texto).toMatch(/\bW\s*\n?n\b/); // recorte (clip) da área do desenho
  guardar('pdf/croqui-malha60-fundo-imagem.pdf', bytes);
});

test('a imagem de fundo sai em tons de cinza (R = G = B, com a folga do JPEG) e reduzida', async ({ page }) => {
  await abrir(page);
  const r = await page.evaluate(() => window.croqui.diferencaMaximaCanais());
  expect(r.pixelsColoridosNaOrigem, 'o ortomosaico de teste precisa ter cor para o teste valer').toBeGreaterThan(1000);
  expect(r.maior).toBeLessThanOrEqual(4);
  expect(r.lado).toBeLessThanOrEqual(2400);
});
