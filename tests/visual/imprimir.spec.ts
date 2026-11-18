/// <reference lib="dom" />
import { readFileSync } from 'node:fs';
import { chromium, expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { aguardarFontes } from './fontes.js';

interface FuroFixture {
  nome?: string;
  furo?: string | number;
  norte: number;
  leste: number;
  cota: number;
}
const lerFixture = (arquivo: string) =>
  JSON.parse(readFileSync(`tests/fixtures/${arquivo}`, 'utf-8')) as { furos: FuroFixture[] };

const fmt = (v: number) => v.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const textoDe = (furos: FuroFixture[]) =>
  furos.map((f) => [String(f.nome ?? f.furo), fmt(f.norte), fmt(f.leste), fmt(f.cota)].join('\t')).join('\n');

const JANELAS: [number, number][] = [
  [1024, 640],
  [1280, 700],
  [1508, 700],
  [1885, 915],
];

async function colar(page: Page, furos: FuroFixture[]) {
  await page.evaluate((t) => {
    const dt = new DataTransfer();
    dt.setData('text/plain', t);
    document.body.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true }));
  }, textoDe(furos));
  await expect(page.locator('.pm-furos__linha')).toHaveCount(furos.length);
}

async function preencher(page: Page, rotulo: string, valor: string) {
  const campo = page.getByLabel(rotulo, { exact: true });
  await campo.fill(valor);
  await campo.blur();
}

/** Malha de 60 furos com a cota usada nos outros testes visuais. */
async function abrirImprimirMalha(page: Page) {
  await page.goto('/');
  await page.getByRole('button', { name: /Novo fogo/ }).click();
  await page.getByRole('button', { name: /Dados/ }).first().click();
  await preencher(page, 'Cota objetiva', '759');
  await page.getByRole('button', { name: /Furos/ }).first().click();
  await colar(page, lerFixture('malha-4x6-60furos.json').furos);
  await page.getByRole('button', { name: /Imprimir/ }).first().click();
}

/** Fogo 1234 do gabarito, com os parâmetros da planilha original. */
async function abrirImprimirGabarito(page: Page) {
  await page.goto('/');
  await page.getByRole('button', { name: /Novo fogo/ }).click();
  await page.getByRole('button', { name: /Dados/ }).first().click();
  await preencher(page, 'Número do fogo', '1234');
  await preencher(page, 'Polígono', 'RF - 07');
  await preencher(page, 'Cota objetiva', '302');
  await preencher(page, 'Altura do banco', '10');
  await preencher(page, 'Afastamento', '4');
  await preencher(page, 'Espaçamento', '4,5');
  await preencher(page, 'Diâmetro (produção)', '3,5');
  await preencher(page, 'Subfuração (produção)', '1');
  await preencher(page, 'Diâmetro (amortecimento)', '3');
  await preencher(page, 'Subfuração (amortecimento)', '0,5');
  await preencher(page, 'Espaçamento (amortecimento)', '2');
  await page.getByRole('button', { name: /Furos/ }).first().click();
  await colar(page, lerFixture('gabarito-fogo-1234.json').furos);
  await page.getByRole('button', { name: /Imprimir/ }).first().click();
}

for (const [w, h] of JANELAS) {
  test(`imprimir sem cortes, sem rolagem e com pré-visualização útil em ${w} x ${h}`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    await abrirImprimirMalha(page);
    const quadro = page.getByTitle('Pré-visualização do PDF');
    await expect(quadro).toBeVisible({ timeout: 30_000 });
    // O aviso "N furos importados" some sozinho depois de 6 s; fecha antes para a medida não depender do relógio.
    const fechar = page.getByRole('button', { name: 'Fechar mensagem' });
    if (await fechar.isVisible()) await fechar.click();
    await aguardarFontes(page);

    const m = await page.evaluate(() => {
      const trabalho = document.querySelector('.pm-trabalho') as HTMLElement;
      const area = trabalho.getBoundingClientRect();
      const dentro = (el: Element) => {
        const r = el.getBoundingClientRect();
        return r.width > 0 && r.height > 0 && r.left >= area.left - 1 && r.right <= area.right + 1 && r.top >= area.top - 1 && r.bottom <= window.innerHeight + 1;
      };
      const controles = [
        ...document.querySelectorAll('.pm-imp__opcao'),
        ...document.querySelectorAll('.pm-imp__fonte button'),
        ...document.querySelectorAll('.pm-imp__salvar button'),
        ...document.querySelectorAll('.pm-imp__aba'),
      ] as HTMLElement[];
      return {
        rolaH: trabalho.scrollWidth > trabalho.clientWidth + 1,
        rolaV: trabalho.scrollHeight > trabalho.clientHeight + 1,
        quantos: controles.length,
        fora: controles.filter((c) => !dentro(c)).map((c) => c.textContent?.trim()),
        // texto do botão cabe na caixa (nada cortado por overflow)
        cortados: controles.filter((c) => c.scrollWidth > c.clientWidth + 1 || c.scrollHeight > c.clientHeight + 1).map((c) => c.textContent?.trim()),
        alturaPdf: (document.querySelector('iframe') as HTMLElement).getBoundingClientRect().height,
        larguraPdf: (document.querySelector('iframe') as HTMLElement).getBoundingClientRect().width,
        altura: innerHeight,
        larguraJanela: innerWidth,
        rolagemDocumento: document.documentElement.scrollWidth > innerWidth,
      };
    });
    console.log(`${w}x${h}`, JSON.stringify(m));
    expect(m.quantos, 'A4, A3, Branco, Imagem, A-, A+, dois salvar, duas abas').toBe(10);
    expect(m.fora, 'controles fora da área de trabalho ou da janela').toEqual([]);
    expect(m.cortados, 'controles com texto cortado').toEqual([]);
    expect(m.rolaH, 'sem rolagem horizontal').toBe(false);
    expect(m.rolaV, 'sem rolagem vertical').toBe(false);
    expect(m.rolagemDocumento).toBe(false);
    expect(m.alturaPdf, 'iframe com pelo menos metade da altura da janela').toBeGreaterThanOrEqual(m.altura * 0.5);
  });
}

// O Chromium "headless shell" do teste não tem visualizador de PDF; o canal 'chromium' (headless novo) tem.
test('captura da tela Imprimir com o gabarito (aba Croqui) em 1508 x 700', async ({ baseURL }, info) => {
  const navegador = await chromium.launch({ channel: 'chromium' });
  try {
    const page = await navegador.newPage({ baseURL, viewport: { width: 1508, height: 700 } });
    await abrirImprimirGabarito(page);
    await expect(page.getByTitle('Pré-visualização do PDF')).toBeVisible({ timeout: 30_000 });
    await page.getByRole('tab', { name: 'Croqui' }).click();
    await aguardarFontes(page);
    await page.waitForTimeout(2500); // dá tempo do visualizador de PDF desenhar a página
    await page.screenshot({ path: info.outputPath('t19-imprimir-1508x700.png') });
  } finally {
    await navegador.close();
  }
});
