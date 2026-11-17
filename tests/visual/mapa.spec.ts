/// <reference lib="dom" />
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { aguardarFontes } from './fontes.js';

import { readFileSync } from 'node:fs';

const lerFixture = (arquivo: string) =>
  JSON.parse(readFileSync(`tests/fixtures/${arquivo}`, 'utf-8')) as { furos: FuroFixture[] };

const fmt = (v: number) => v.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
// 6 x 5 furos em malha de 3 x 3,5 m
const TEXTO = Array.from({ length: 30 }, (_, i) =>
  [String(i + 1), fmt(8273100 + Math.floor(i / 6) * 3.5), fmt(600200 + (i % 6) * 3), fmt(311.85)].join('\t'),
).join('\n');

const JANELAS: [number, number][] = [
  [1024, 640],
  [1508, 732],
];

interface FuroFixture {
  nome: string;
  norte: number;
  leste: number;
  cota: number;
}
const textoDe = (furos: FuroFixture[]) =>
  furos.map((f) => [f.nome, fmt(f.norte), fmt(f.leste), fmt(f.cota)].join('\t')).join('\n');

async function abrirMapa(page: Page, texto = TEXTO, quantidade = 30, cotaObjetiva = '302') {
  await page.goto('/');
  await page.getByRole('button', { name: /Novo fogo/ }).click();
  await page.getByRole('button', { name: /Dados/ }).first().click();
  const cota = page.getByLabel('Cota objetiva');
  await cota.fill(cotaObjetiva);
  await cota.blur();
  await page.getByRole('button', { name: /Furos/ }).first().click();
  await page.evaluate((t) => {
    const dt = new DataTransfer();
    dt.setData('text/plain', t);
    document.body.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true }));
  }, texto);
  await expect(page.locator('.pm-furos__linha')).toHaveCount(quantidade);
  await page.getByRole('button', { name: /Mapa/ }).first().click();
  await aguardarFontes(page);
}

for (const [w, h] of JANELAS) {
  test(`mapa cabe na janela e mostra o croqui em ${w} x ${h}`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    await abrirMapa(page);
    const svg = page.locator('.pm-mapa__quadro svg').first();
    await expect(svg).toBeVisible();
    await expect(page.locator('.pm-mapa__quadro [data-furo]')).toHaveCount(30);
    const m = await page.evaluate(() => {
      const q = document.querySelector('.pm-mapa__quadro') as HTMLElement;
      const t = document.querySelector('.pm-trabalho') as HTMLElement;
      return { fundo: q.getBoundingClientRect().bottom, altura: innerHeight, rola: t.scrollHeight > t.clientHeight + 1 };
    });
    expect(m.fundo).toBeLessThanOrEqual(m.altura);
    expect(m.rola).toBe(false);
  });
}

test('a roda do mouse muda a transformação do mapa', async ({ page }) => {
  await page.setViewportSize({ width: 1508, height: 732 });
  await abrirMapa(page);
  const vista = page.locator('.pm-mapa__vista');
  const antes = await vista.evaluate((e) => (e as HTMLElement).style.transform);
  const caixa = (await page.locator('.pm-mapa__quadro').boundingBox())!;
  await page.mouse.move(caixa.x + caixa.width / 2, caixa.y + caixa.height / 2);
  await page.mouse.wheel(0, -300);
  await expect.poll(() => vista.evaluate((e) => (e as HTMLElement).style.transform)).not.toBe(antes);
});

/** Conta os pares de caixas de rótulo que se cruzam, lendo `data-rotulo` ("x y w h") do DOM. */
async function caixasCruzadas(page: Page) {
  return page.evaluate(() => {
    const caixas = [...document.querySelectorAll('.pm-mapa__quadro [data-rotulo]')].map((e) =>
      (e.getAttribute('data-rotulo') as string).split(' ').map(Number),
    );
    let n = 0;
    for (let i = 0; i < caixas.length; i++)
      for (let j = i + 1; j < caixas.length; j++) {
        const [ax, ay, aw, ah] = caixas[i];
        const [bx, by, bw, bh] = caixas[j];
        // tolerância de 0,001 mm: os atributos do DOM são arredondados, e o par nome/profundidade empilhado encosta de propósito
        const E = 0.001;
        if (ax + E < bx + bw && bx + E < ax + aw && ay + E < by + bh && by + E < ay + ah) n++;
      }
    return { n, total: caixas.length };
  });
}

const EXEMPLOS: [string, FuroFixture[]][] = [
  ['fila do Cadu (21 furos)', lerFixture('fila-21-furos.json').furos],
  ['malha 4 x 6 m (60 furos)', lerFixture('malha-4x6-60furos.json').furos],
];

for (const [nome, furos] of EXEMPLOS) {
  test(`mapa sem rótulos cruzados: ${nome}`, async ({ page }) => {
    await page.setViewportSize({ width: 1508, height: 732 });
    await abrirMapa(page, textoDe(furos), furos.length, '759');
    await expect(page.locator('.pm-mapa__quadro [data-furo]')).toHaveCount(furos.length);
    const { n, total } = await caixasCruzadas(page);
    expect(total).toBeGreaterThanOrEqual(furos.length);
    expect(n).toBe(0);
  });
}
