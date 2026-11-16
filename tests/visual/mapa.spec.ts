/// <reference lib="dom" />
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

const fmt = (v: number) => v.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
// 6 x 5 furos em malha de 3 x 3,5 m
const TEXTO = Array.from({ length: 30 }, (_, i) =>
  [String(i + 1), fmt(8273100 + Math.floor(i / 6) * 3.5), fmt(600200 + (i % 6) * 3), fmt(311.85)].join('\t'),
).join('\n');

const JANELAS: [number, number][] = [
  [1024, 640],
  [1508, 732],
];

async function abrirMapa(page: Page) {
  await page.goto('/');
  await page.getByRole('button', { name: /Novo fogo/ }).click();
  await page.getByRole('button', { name: /Dados/ }).first().click();
  const cota = page.getByLabel('Cota objetiva');
  await cota.fill('302');
  await cota.blur();
  await page.getByRole('button', { name: /Furos/ }).first().click();
  await page.evaluate((t) => {
    const dt = new DataTransfer();
    dt.setData('text/plain', t);
    document.body.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true }));
  }, TEXTO);
  await expect(page.locator('.pm-furos__linha')).toHaveCount(30);
  await page.getByRole('button', { name: /Mapa/ }).first().click();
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
