// @vitest-environment node
/// <reference types="node" />
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

// O jsdom não calcula layout; as regras de tamanho são conferidas lendo o texto dos arquivos.
const CSS = readFileSync(join(process.cwd(), 'src', 'ui', 'Casca.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const CONF = JSON.parse(readFileSync(join(process.cwd(), 'src-tauri', 'tauri.conf.json'), 'utf8'));

function bloco(seletor: string): string {
  const m = new RegExp(`${seletor.replace(/[.]/g, '\\.')}\\s*\\{([^}]*)\\}`).exec(CSS);
  if (!m) throw new Error(`bloco não encontrado: ${seletor}`);
  return m[1];
}

describe('janela mínima 1024 × 640', () => {
  it('tauri.conf.json: mínimo 1024 × 640 e tamanho inicial 1280 × 800', () => {
    const j = CONF.app.windows[0];
    expect([j.minWidth, j.minHeight, j.width, j.height]).toEqual([1024, 640, 1280, 800]);
  });

  it('a casca tem largura mínima de 1024 px e altura fixa da janela (moldura fixa, trabalho rola)', () => {
    const casca = bloco('.pm-casca');
    expect(casca).toMatch(/min-width:\s*1024px/);
    expect(casca).toMatch(/height:\s*100vh/);
    expect(casca).not.toMatch(/min-height:\s*100vh/);
  });

  it('a barra lateral usa --largura-cava: 280 px por padrão e 200 px abaixo de 1280 px', () => {
    expect(bloco('.pm-casca')).toMatch(/--largura-cava:\s*280px/);
    expect(bloco('.pm-miolo')).toMatch(/grid-template-columns:\s*var\(--largura-cava\)\s+1fr/);
    const m = /@media\s*\(max-width:\s*1279px\)\s*\{\s*\.pm-casca\s*\{([^}]*)\}/.exec(CSS);
    expect(m, 'media query abaixo de 1280 px').not.toBeNull();
    expect(m![1]).toMatch(/--largura-cava:\s*200px/);
  });
});
