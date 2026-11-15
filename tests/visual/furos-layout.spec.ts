/// <reference lib="dom" />
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

// 21 furos no formato do Excel do Cadu: vírgula decimal e milhar com ponto.
const TEXTO = Array.from({ length: 21 }, (_, i) => {
  const n = 8002171.02 + i * 7.5;
  const f = (v: number) => v.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return [`F-${String(i + 1).padStart(2, '0')}`, f(n), f(834000 + i * 5), f(195.85 + i * 0.1)].join('\t');
}).join('\n');

const JANELAS: [number, number][] = [
  [1024, 640],
  [1508, 732],
  [1885, 915],
];

async function prepararTela(page: Page) {
  await page.goto('/');
  await page.getByRole('button', { name: /Novo fogo/ }).click();
  await page.getByRole('button', { name: /Furos/ }).first().click();
  await page.evaluate((t) => {
    const dt = new DataTransfer();
    dt.setData('text/plain', t);
    document.body.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true }));
  }, TEXTO);
  await expect(page.locator('.pm-furos__linha')).toHaveCount(21);
}

for (const [w, h] of JANELAS) {
  test(`grade de furos sem cortes em ${w} x ${h}`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    await prepararTela(page);

    const m = await page.evaluate(() => {
      const rol = document.querySelector('.pm-furos__rolagem') as HTMLElement;
      const tabela = document.querySelector('.pm-furos__tabela') as HTMLElement;
      const trabalho = document.querySelector('.pm-trabalho') as HTMLElement;
      const canvas = document.createElement('canvas').getContext('2d')!;
      const cortes: string[] = [];
      const linha = document.querySelector('.pm-furos__linha') as HTMLElement;
      // Norte, Leste, Cota (caixas de digitação) e Prof. objetiva (célula de texto)
      const campos = [...linha.querySelectorAll('input')].slice(1) as HTMLInputElement[];
      const alvos: [string, HTMLElement, string][] = campos.map((i) => [i.getAttribute('aria-label')!, i, i.value]);
      alvos.push(['Prof. objetiva', linha.querySelector('.pm-furos__prof') as HTMLElement, '25,5']);
      for (const [nome, el, texto] of alvos) {
        const cs = getComputedStyle(el);
        canvas.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
        const interna =
          el.getBoundingClientRect().width -
          parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) -
          parseFloat(cs.borderLeftWidth) - parseFloat(cs.borderRightWidth);
        const largura = canvas.measureText(texto).width;
        if (largura > interna) cortes.push(`${nome}: texto ${largura.toFixed(1)} px > ${interna.toFixed(1)} px`);
      }
      return {
        fundo: rol.getBoundingClientRect().bottom,
        altura: innerHeight,
        rolagemH: rol.scrollWidth > rol.clientWidth + 1,
        tabela: tabela.getBoundingClientRect().width,
        visivel: rol.clientWidth,
        trabalhoRolaV: trabalho.scrollHeight > trabalho.clientHeight + 1,
        cortes,
      };
    });

    console.log(`${w}x${h}`, JSON.stringify(m));
    expect(m.fundo, 'fundo da grade dentro da janela').toBeLessThanOrEqual(m.altura);
    expect(m.trabalhoRolaV, 'área de trabalho não rola na vertical').toBe(false);
    expect(m.cortes, 'células com texto cortado').toEqual([]);
    if (w === 1024) expect(m.rolagemH, 'tabela cabe sem rolagem horizontal').toBe(false);
  });
}
