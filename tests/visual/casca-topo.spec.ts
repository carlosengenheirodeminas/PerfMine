/// <reference lib="dom" />
import { expect, test } from '@playwright/test';
import { aguardarFontes } from './fontes.js';

const LONGO_FOGO = 'F'.repeat(60);
const LONGO_POLIGONO = 'POLIGONO' + 'X'.repeat(52);

const JANELAS: [number, number][] = [
  [1024, 640],
  [1093, 600],
];

for (const [largura, altura] of JANELAS) {
  test(`topo com número e polígono longos: Salvar, som e tema visíveis em ${largura} x ${altura}`, async ({ page }) => {
    await page.setViewportSize({ width: largura, height: altura });
    await page.goto('/');
    await page.getByRole('button', { name: /Novo fogo/ }).click();
    await page.getByLabel('Número do fogo').fill(LONGO_FOGO);
    await page.getByLabel('Polígono').fill(LONGO_POLIGONO);
    await aguardarFontes(page);

    const caixas = await page.evaluate(() => {
      const dentro = (el: Element | null) => {
        if (!el) return null;
        const r = el.getBoundingClientRect();
        return { esquerda: r.left, direita: r.right, topo: r.top, base: r.bottom, largura: r.width };
      };
      const botao = (re: RegExp) => [...document.querySelectorAll('.pm-topo__acoes button')].find((b) => re.test((b.textContent ?? '') + (b.getAttribute('aria-label') ?? '')));
      const chips = [...document.querySelectorAll('.pm-chip')].map((c) => ({
        ...dentro(c)!,
        texto: c.textContent ?? '',
        titulo: c.querySelector('[title]')?.getAttribute('title') ?? null,
      }));
      return {
        janela: { largura: window.innerWidth, altura: window.innerHeight },
        salvar: dentro(botao(/Salvar/) ?? null),
        som: dentro(botao(/Som (ligado|desligado)/) ?? null),
        tema: dentro(botao(/Tema escuro/) ?? null),
        chips,
        rolagemHorizontal: document.documentElement.scrollWidth > document.documentElement.clientWidth,
      };
    });

    for (const [nome, c] of [['Salvar', caixas.salvar], ['som', caixas.som], ['tema', caixas.tema]] as const) {
      expect(c, `botão ${nome} existe`).not.toBeNull();
      expect(c!.esquerda, `${nome} começa dentro da janela`).toBeGreaterThanOrEqual(0);
      expect(c!.direita, `${nome} termina dentro da janela`).toBeLessThanOrEqual(caixas.janela.largura);
      expect(c!.base, `${nome} fica dentro do topo`).toBeLessThanOrEqual(64);
    }
    expect(caixas.rolagemHorizontal).toBe(false);

    // as fichas ficam limitadas e guardam o texto completo no title
    const fogo = caixas.chips.find((c) => c.texto.includes(LONGO_FOGO.slice(0, 10)))!;
    const poligono = caixas.chips.find((c) => c.texto.includes('POLIGONO'))!;
    for (const ficha of [fogo, poligono]) {
      expect(ficha.largura).toBeLessThanOrEqual(245);
    }
    expect(fogo.titulo).toBe(LONGO_FOGO);
    expect(poligono.titulo).toBe(LONGO_POLIGONO);
    await expect(page.getByRole('button', { name: /Salvar/ })).toBeVisible();
    await expect(page.getByRole('button', { name: /Som (ligado|desligado)/ })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Tema escuro' })).toBeVisible();
  });
}
