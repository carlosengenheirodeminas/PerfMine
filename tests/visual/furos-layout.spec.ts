/// <reference lib="dom" />
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { aguardarFontes } from './fontes.js';

const fmt = (v: number) => v.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

// 21 furos no formato do Excel do Cadu. A primeira linha traz os maiores valores típicos; as últimas
// trazem RC123 (nome mais largo) e A1 (Amortecimento, o rótulo de Tipo mais largo)
// (RB12, 8.273.100,50, 834.000,00, 1.234,56); a cota objetiva 1209 dá profundidades de 2 dígitos.
const TEXTO = Array.from({ length: 21 }, (_, i) =>
  i === 0
    ? ['RB12', '8.273.100,50', '834.000,00', '1.234,56'].join('\t')
    : [i === 18 ? 'RC123' : i === 19 ? 'E1' : i === 20 ? 'A1' : `F-${String(i + 1).padStart(2, '0')}`, fmt(8002171.02 + i * 7.5), fmt(834000 + i * 5), fmt(1234 - i * 0.1)].join('\t'),
).join('\n');

const JANELAS: [number, number][] = [
  [1024, 640],
  [1093, 600],
  [1280, 700], // janela padrão do Tauri (compacta pela altura)
  [1508, 700], // Tauri maximizado do Cadu (compacta pela altura)
  [1508, 732],
  [1885, 915],
];
const COMPLETOS: [number, number][] = [[1280, 700], [1508, 700], [1508, 732], [1885, 915]];

async function abrirFuros(page: Page) {
  await page.goto('/');
  await page.getByRole('button', { name: /Novo fogo/ }).click();
  await page.getByRole('button', { name: /Dados/ }).first().click();
  const cota = page.getByLabel('Cota objetiva');
  await cota.fill('1209');
  await cota.blur();
  await page.getByRole('button', { name: /Furos/ }).first().click();
}

async function colar(page: Page) {
  await page.evaluate((t) => {
    const dt = new DataTransfer();
    dt.setData('text/plain', t);
    document.body.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true }));
  }, TEXTO);
  await expect(page.locator('.pm-furos__linha')).toHaveCount(21);
}

for (const [w, h] of JANELAS) {
  test(`grade de furos sem cortes e com linhas visíveis em ${w} x ${h}`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    await abrirFuros(page);
    await colar(page);
    await expect(page.getByRole('status')).toBeVisible(); // "21 furos importados." na tela

    await aguardarFontes(page);
    const m = await page.evaluate(() => {
      const rol = document.querySelector('.pm-furos__rolagem') as HTMLElement;
      const tabela = document.querySelector('.pm-furos__tabela') as HTMLElement;
      const trabalho = document.querySelector('.pm-trabalho') as HTMLElement;
      const canvas = document.createElement('canvas').getContext('2d')!;
      const linhas = [...document.querySelectorAll('.pm-furos__linha')] as HTMLElement[];
      const larguraVar = (v: string) => {
        const sonda = document.createElement('div');
        sonda.style.cssText = `position:absolute;visibility:hidden;width:var(${v})`;
        tabela.appendChild(sonda);
        const w = sonda.getBoundingClientRect().width;
        sonda.remove();
        return w;
      };

      // Para cada coluna, o texto MAIS LARGO entre todas as linhas contra a área de conteúdo da célula.
      const colunas: Record<string, { texto: string; largura: number; interna: number }> = {};
      const registrar = (nome: string, el: HTMLElement, texto: string) => {
        const cs = getComputedStyle(el);
        canvas.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
        const largura = canvas.measureText(texto).width;
        const interna =
          el.getBoundingClientRect().width -
          parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) -
          parseFloat(cs.borderLeftWidth) - parseFloat(cs.borderRightWidth);
        const atual = colunas[nome];
        if (!atual || largura > atual.largura) colunas[nome] = { texto, largura, interna };
      };
      for (const l of linhas) {
        const campos = [...l.querySelectorAll('input')] as HTMLInputElement[];
        (['Furo', 'Norte', 'Leste', 'Cota'] as const).forEach((n, i) => registrar(n, campos[i], campos[i].value));
        for (const [nome, classe] of [['Altura vertical', 'alt'], ['Incl.', 'incl'], ['Comprimento', 'prof']] as const) {
          const c = l.querySelector(`.pm-furos__${classe}`) as HTMLElement;
          registrar(nome, c, c.textContent ?? '');
        }
      }
      // Cabeçalhos: a palavra mais larga de cada título contra a largura útil da coluna (palavras não quebram).
      for (const th of [...document.querySelectorAll('.pm-furos__tabela thead th')] as HTMLElement[]) {
        if (th.classList.contains('pm-furos__apagar')) continue; // só para leitor de tela
        const nome = th.innerText.trim(); // innerText: só o título visível (curto ou longo)
        if (!nome) continue;
        const cs = getComputedStyle(th);
        canvas.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
        const palavra = nome.split(/\s+/).reduce((a, b) => (canvas.measureText(b).width > canvas.measureText(a).width ? b : a));
        const largura = canvas.measureText(palavra).width;
        const interna = th.getBoundingClientRect().width - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
        colunas[`cabeçalho ${nome}`] = { texto: palavra, largura, interna };
      }
      // Tipo: símbolo + rótulo mais largo contra a área útil da célula.
      for (const t of [...document.querySelectorAll('.pm-furos__tipo')] as HTMLElement[]) {
        const td = t.parentElement as HTMLElement;
        const cs = getComputedStyle(td);
        const interna = td.getBoundingClientRect().width - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
        const largura = t.scrollWidth;
        const atual = colunas.Tipo;
        if (!atual || largura > atual.largura) colunas.Tipo = { texto: t.textContent ?? '', largura, interna };
      }
      const titulos = ([...document.querySelectorAll('.pm-furos__tabela thead th')] as HTMLElement[])
        .filter((th) => !th.classList.contains('pm-furos__apagar'))
        .map((th) => th.innerText.trim());
      const cortes = Object.entries(colunas)
        .filter(([, c]) => c.largura > c.interna)
        .map(([n, c]) => `${n}: "${c.texto}" ${c.largura.toFixed(1)} px > ${c.interna.toFixed(1)} px`);

      // Linhas inteiras visíveis na área de rolagem (o cabeçalho da tabela é fixo no topo).
      const rb = rol.getBoundingClientRect();
      const topo = rb.top + (document.querySelector('.pm-furos__tabela thead') as HTMLElement).getBoundingClientRect().height;
      const base = rb.top + rol.clientHeight;
      const visiveis = linhas.filter((l) => {
        const r = l.getBoundingClientRect();
        return r.top >= topo - 1 && r.bottom <= base + 1;
      }).length;

      return {
        fundo: rb.bottom,
        altura: innerHeight,
        rolagemH: rol.scrollWidth > rol.clientWidth + 1,
        tabela: tabela.getBoundingClientRect().width,
        visivel: rol.clientWidth,
        trabalhoRolaV: trabalho.scrollHeight > trabalho.clientHeight + 1,
        visiveis,
        colunas,
        cortes,
        titulos,
        furoTh: (document.querySelectorAll('.pm-furos__tabela thead th')[1] as HTMLElement).getBoundingClientRect().width,
        tipoTh: (document.querySelectorAll('.pm-furos__tabela thead th')[5] as HTMLElement).getBoundingClientRect().width,
        nortePx: (document.querySelectorAll('.pm-furos__tabela thead th')[2] as HTMLElement).getBoundingClientRect().width,
        lestePx: (document.querySelectorAll('.pm-furos__tabela thead th')[3] as HTMLElement).getBoundingClientRect().width,
        // largura calculada pelas variáveis CSS (o <col> devolve a largura usada, não a declarada)
        furoCol: larguraVar('--l-nome'),
        tipoCol: larguraVar('--l-tipo'),
      };
    });

    console.log(`${w}x${h}`, JSON.stringify({ ...m, titulos: m.titulos.slice(-3).join(' | '), colunas: Object.fromEntries(Object.entries(m.colunas).map(([k, c]) => [k, `${c.texto} ${c.largura.toFixed(1)}/${c.interna.toFixed(1)}`])) }));
    expect(m.fundo, 'fundo da grade dentro da janela').toBeLessThanOrEqual(m.altura);
    expect(m.trabalhoRolaV, 'área de trabalho não rola na vertical').toBe(false);
    // Furo e Tipo não crescem com a sobra de largura (ela vai para Norte e Leste)
    expect(m.furoTh, 'largura de Furo').toBeLessThanOrEqual(m.furoCol + 2);
    expect(m.tipoTh, 'largura de Tipo').toBeLessThanOrEqual(m.tipoCol + 2);
    if (COMPLETOS.some(([cw, ch]) => cw === w && ch === h)) {
      // telas do dono (inclusive com altura compacta): títulos completos
      expect(m.titulos.slice(-3), 'títulos completos das colunas novas').toEqual(['Altura vertical (m)', 'Inclinação', 'Comprimento (m)']);
    }
    expect(m.cortes, 'células com texto cortado (texto mais largo de cada coluna)').toEqual([]);
    expect(m.visiveis, 'linhas inteiras visíveis na grade').toBeGreaterThanOrEqual(8);
    if (w <= 1093) expect(m.rolagemH, 'tabela cabe sem rolagem horizontal').toBe(false);
  });
}

test('1093 x 600: resumo compacto e legenda sobrepõem a grade sem empurrá-la', async ({ page }) => {
  await page.setViewportSize({ width: 1093, height: 600 });
  await abrirFuros(page);
  await colar(page);
  await aguardarFontes(page);
  const antes = await page.locator('.pm-furos__rolagem').boundingBox();
  const resumo = page.getByRole('group', { name: /Resumo/ });
  await expect(resumo).toContainText('21 furos');
  await page.getByRole('button', { name: /Nomes dos furos/ }).click();
  const legenda = page.getByRole('region', { name: /Nomes dos furos/ });
  await expect(legenda).toBeVisible();
  const depois = await page.locator('.pm-furos__rolagem').boundingBox();
  expect(depois?.height).toBe(antes?.height);
  const caixa = await legenda.boundingBox();
  expect(caixa!.y + caixa!.height).toBeLessThanOrEqual(600);
});

test('1508 x 732: a legenda aberta (grade vazia) aparece sem rolar a coluna lateral', async ({ page }) => {
  await page.setViewportSize({ width: 1508, height: 732 });
  await abrirFuros(page);
  await aguardarFontes(page);
  const m = await page.evaluate(() => {
    const lado = document.querySelector('.pm-furos__lado') as HTMLElement;
    const leg = document.querySelector('.pm-legenda') as HTMLElement;
    const l = lado.getBoundingClientRect();
    const g = leg.getBoundingClientRect();
    return { topoLado: l.top, baseLado: l.top + lado.clientHeight, topo: g.top, base: g.bottom, aberta: (leg.querySelector('details') as HTMLDetailsElement).open };
  });
  console.log('legenda 1508x732', JSON.stringify(m));
  expect(m.aberta).toBe(true);
  expect(m.topo).toBeGreaterThanOrEqual(m.topoLado - 1);
  expect(m.base).toBeLessThanOrEqual(m.baseLado + 1);
});
