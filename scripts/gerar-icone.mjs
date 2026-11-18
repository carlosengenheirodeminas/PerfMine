/**
 * Gera docs/design/icone-perfmine-1024.png a partir de docs/design/icone-perfmine.svg.
 *
 * Como rodar (na raiz do repositório):
 *   node scripts/gerar-icone.mjs
 *   npx tauri icon docs/design/icone-perfmine-1024.png   # regenera src-tauri/icons/*
 *
 * O que faz: abre o SVG no Chromium do Playwright (já instalado, sem dependência
 * nova), amplia 32x com pixels nítidos (image-rendering: pixelated) e salva um
 * PNG de 1024x1024 com fundo transparente.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';

const svg = readFileSync('docs/design/icone-perfmine.svg', 'utf8');
const dataUri = 'data:image/svg+xml;base64,' + Buffer.from(svg).toString('base64');
const html = `<!doctype html><html><body style="margin:0;background:transparent">
<img src="${dataUri}" width="1024" height="1024" style="display:block;image-rendering:pixelated"></body></html>`;

const navegador = await chromium.launch();
try {
  const pagina = await navegador.newPage({ viewport: { width: 1024, height: 1024 } });
  await pagina.setContent(html);
  await pagina.waitForFunction(() => document.images[0].complete);
  const png = await pagina.screenshot({ omitBackground: true, type: 'png' });
  writeFileSync('docs/design/icone-perfmine-1024.png', png);
  console.log('Gerado docs/design/icone-perfmine-1024.png');
} finally {
  await navegador.close();
}
