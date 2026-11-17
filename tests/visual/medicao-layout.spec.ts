/// <reference lib="dom" />
import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { aguardarFontes } from './fontes.js';

interface FuroFixture {
  nome: string;
  norte: number;
  leste: number;
  cota: number;
}
const furos = (JSON.parse(readFileSync('tests/fixtures/malha-4x6-60furos.json', 'utf-8')) as { furos: FuroFixture[] }).furos;

const fmt = (v: number) => v.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const TEXTO = furos.map((f) => [f.nome, fmt(f.norte), fmt(f.leste), fmt(f.cota)].join('\t')).join('\n');

const JANELAS: [number, number][] = [
  [1024, 640],
  [1093, 600],
  [1508, 732],
  [1885, 915],
];

async function abrirMedicao(page: Page) {
  await page.goto('/');
  await page.getByRole('button', { name: /Novo fogo/ }).click();
  await page.getByRole('button', { name: /Dados/ }).first().click();
  const cota = page.getByLabel('Cota objetiva');
  await cota.fill('759');
  await cota.blur();
  await page.getByRole('button', { name: /Furos/ }).first().click();
  await page.evaluate((t) => {
    const dt = new DataTransfer();
    dt.setData('text/plain', t);
    document.body.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true }));
  }, TEXTO);
  await expect(page.locator('.pm-furos__linha')).toHaveCount(furos.length);
  await page.getByRole('button', { name: /Medição/ }).first().click();
  await expect(page.locator('.pm-med__linha')).toHaveCount(furos.length);
}

for (const [w, h] of JANELAS) {
  test(`medição sem cortes e com linhas visíveis em ${w} x ${h}`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    await abrirMedicao(page);

    // valores grandes: Fechado/assoreado, desvios de 2 dígitos e o máximo de caracteres nas caixas
    await page.getByLabel('Perf. do furo 1', { exact: true }).fill('25,55');
    await page.keyboard.press('Enter');
    await page.getByLabel('Desmonte do furo 1', { exact: true }).fill('11,05');
    await page.keyboard.press('Enter');
    await page.getByLabel('Perf. do furo 2', { exact: true }).fill('25,55');
    await page.keyboard.press('Enter');
    await page.getByLabel('Desmonte do furo 2', { exact: true }).fill('1,05');
    await page.keyboard.press('Enter');

    await aguardarFontes(page); // ch e measureText dependem da fonte real
    const m = await page.evaluate(() => {
      const rol = document.querySelector('.pm-med__rolagem') as HTMLElement;
      const tabela = document.querySelector('.pm-med__tabela') as HTMLElement;
      const trabalho = document.querySelector('.pm-trabalho') as HTMLElement;
      const canvas = document.createElement('canvas').getContext('2d')!;
      const linhas = [...document.querySelectorAll('.pm-med__linha')] as HTMLElement[];

      const colunas: Record<string, { texto: string; largura: number; interna: number }> = {};
      const registrar = (nome: string, el: HTMLElement, texto: string, largura?: number) => {
        const cs = getComputedStyle(el);
        canvas.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
        const w = largura ?? canvas.measureText(texto).width;
        const interna =
          el.getBoundingClientRect().width -
          parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) -
          parseFloat(cs.borderLeftWidth) - parseFloat(cs.borderRightWidth);
        const atual = colunas[nome];
        if (!atual || w > atual.largura) colunas[nome] = { texto, largura: w, interna };
      };
      const nomes = ['Furo', 'Objetiva', 'Perf.', 'Desmonte', 'Δ Perf.', 'Δ Desm.', 'Δ Desm.−Perf.', 'Status'];
      for (const l of linhas) {
        const cel = [...l.children] as HTMLElement[];
        cel.forEach((c, i) => {
          const campo = c.querySelector('input') as HTMLInputElement | null;
          if (campo) registrar(nomes[i], campo, campo.value);
          else if (i === 7) {
            // selo: largura real do conteúdo contra a célula
            const selo = c.querySelector('.pm-selo') as HTMLElement;
            registrar(nomes[i], c, selo.textContent ?? '', selo.getBoundingClientRect().width);
          } else registrar(nomes[i], c, c.textContent ?? '');
        });
      }
      // cabeçalhos: o texto precisa caber numa linha (sem sobrar largura)
      const cabecalhos = [...document.querySelectorAll('.pm-med__tabela thead th')] as HTMLElement[];
      const cabCortados = cabecalhos
        .filter((th) => th.scrollWidth > th.clientWidth + 1 || th.getBoundingClientRect().height > 2 * parseFloat(getComputedStyle(th).lineHeight))
        .map((th) => th.textContent);
      const cortes = Object.entries(colunas)
        .filter(([, c]) => c.largura > c.interna)
        .map(([n, c]) => `${n}: "${c.texto}" ${c.largura.toFixed(1)} px > ${c.interna.toFixed(1)} px`);

      const rb = rol.getBoundingClientRect();
      const topo = rb.top + (document.querySelector('.pm-med__tabela thead') as HTMLElement).getBoundingClientRect().height;
      const base = rb.top + rol.clientHeight;
      const visiveis = linhas.filter((l) => {
        const r = l.getBoundingClientRect();
        return r.top >= topo - 1 && r.bottom <= base + 1;
      }).length;
      const resumo = (document.querySelector('.pm-med__resumo') as HTMLElement).getBoundingClientRect();

      return {
        fundo: rb.bottom,
        altura: innerHeight,
        rolagemH: rol.scrollWidth > rol.clientWidth + 1,
        tabela: tabela.getBoundingClientRect().width,
        visivel: rol.clientWidth,
        trabalhoRolaV: trabalho.scrollHeight > trabalho.clientHeight + 1,
        trabalhoRolaH: trabalho.scrollWidth > trabalho.clientWidth + 1,
        visiveis,
        alturaResumo: resumo.height,
        alturaCab: (document.querySelector('.pm-med .pm-tela__cab') as HTMLElement).getBoundingClientRect().height,
        alturaCabTabela: (document.querySelector('.pm-med__tabela thead') as HTMLElement).getBoundingClientRect().height,
        alturaLinha: linhas[0].getBoundingClientRect().height,
        alturaTituloGrade: (document.querySelector('.pm-med__painel .pm-painel__titulo') as HTMLElement).getBoundingClientRect().height,
        topoGrade: rb.top,
        minLargura: getComputedStyle(tabela).minWidth,
        fonte: getComputedStyle(tabela).fontSize + ' ' + getComputedStyle(tabela).fontFamily,
        larguraColunas: [...document.querySelectorAll('.pm-med__tabela col')].map((c) => Math.round(c.getBoundingClientRect().width)),
        cabCortados,
        colunas,
        cortes,
      };
    });

    console.log(
      `${w}x${h}`,
      JSON.stringify({ ...m, colunas: Object.fromEntries(Object.entries(m.colunas).map(([k, c]) => [k, `${c.texto} ${c.largura.toFixed(1)}/${c.interna.toFixed(1)}`])) }),
    );
    expect(m.fundo, 'fundo da grade dentro da janela').toBeLessThanOrEqual(m.altura);
    expect(m.trabalhoRolaV, 'área de trabalho não rola na vertical').toBe(false);
    expect(m.trabalhoRolaH, 'área de trabalho não rola na horizontal').toBe(false);
    expect(m.cortes, 'células com texto cortado (texto mais largo de cada coluna)').toEqual([]);
    expect(m.cabCortados, 'cabeçalhos cortados ou quebrados em várias linhas').toEqual([]);
    expect(m.rolagemH, 'tabela cabe sem rolagem horizontal').toBe(false);
    expect(m.visiveis, 'linhas inteiras visíveis na grade').toBeGreaterThanOrEqual(8);
  });
}

test('o balão de erro aparece sem mudar a altura da linha', async ({ page }) => {
  await page.setViewportSize({ width: 1093, height: 600 });
  await abrirMedicao(page);
  const linha = page.locator('.pm-med__linha').nth(0);
  const antes = (await linha.boundingBox())!.height;
  await page.getByLabel('Perf. do furo 1', { exact: true }).fill('1o,5');
  await page.keyboard.press('Enter');
  await expect(page.getByText('Digite a profundidade em metros, por exemplo 10,5.')).toBeVisible();
  expect((await linha.boundingBox())!.height).toBe(antes);
});

test('o balão de erro da última linha visível não é cortado pela rolagem', async ({ page }) => {
  await page.setViewportSize({ width: 1093, height: 600 });
  await abrirMedicao(page);
  const indice = await page.evaluate(() => {
    const rol = document.querySelector('.pm-med__rolagem') as HTMLElement;
    const base = rol.getBoundingClientRect().top + rol.clientHeight;
    const linhas = [...document.querySelectorAll('.pm-med__linha')] as HTMLElement[];
    let ultimo = 0;
    linhas.forEach((l, i) => {
      if (l.getBoundingClientRect().bottom <= base + 1) ultimo = i;
    });
    return ultimo + 1;
  });
  await page.getByLabel(`Perf. do furo ${indice}`, { exact: true }).fill('1o,5');
  await page.keyboard.press('Enter');
  const balao = page.getByText('Digite a profundidade em metros, por exemplo 10,5.');
  await expect(balao).toBeVisible();
  const caixa = (await balao.boundingBox())!;
  const rol = (await page.locator('.pm-med__rolagem').boundingBox())!;
  expect(caixa.y).toBeGreaterThanOrEqual(rol.y - 1);
  expect(caixa.y + caixa.height).toBeLessThanOrEqual(rol.y + rol.height + 1);
  expect(caixa.x + caixa.width).toBeLessThanOrEqual(rol.x + rol.width + 1);
});
