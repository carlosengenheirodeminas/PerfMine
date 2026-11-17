// @vitest-environment node
/// <reference types="node" />
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const RAIZ_UI = join(process.cwd(), 'src', 'ui');

function arquivosCss(dir: string): string[] {
  return readdirSync(dir).flatMap((nome) => {
    const caminho = join(dir, nome);
    if (statSync(caminho).isDirectory()) return arquivosCss(caminho);
    return caminho.endsWith('.css') ? [caminho] : [];
  });
}

const FOLHAS: Record<string, string> = Object.fromEntries(
  arquivosCss(RAIZ_UI).map((arq) => [arq, readFileSync(arq, 'utf8')]),
);
const TOKENS = FOLHAS[join(RAIZ_UI, 'tema', 'tokens.css')];

describe('cores fixas', () => {
  it('nenhum .css em src/ui, exceto tokens.css, contém cor fixa', () => {
    const achados: string[] = [];
    expect(Object.keys(FOLHAS).length).toBeGreaterThan(5);
    for (const [arq, css] of Object.entries(FOLHAS)) {
      if (arq.endsWith('tokens.css')) continue;
      const texto = css.replace(/\/\*[\s\S]*?\*\//g, '');
      const m = texto.match(/#[0-9a-f]{3,8}\b|rgba?\(|hsla?\(/gi);
      if (m) achados.push(`${arq}: ${m.join(', ')}`);
    }
    expect(achados).toEqual([]);
  });
});

// ---------- leitura dos tokens ----------
function bloco(inicio: RegExp): Record<string, string> {
  const m = inicio.exec(TOKENS);
  if (!m) throw new Error(`bloco não encontrado: ${inicio}`);
  const corpo = TOKENS.slice(m.index + m[0].length, TOKENS.indexOf('\n}', m.index));
  const vars: Record<string, string> = {};
  for (const d of corpo.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) vars[d[1]] = d[2].trim();
  return vars;
}

const CLARO = bloco(/:root\s*\{/);
const ESCURO = { ...CLARO, ...bloco(/:root\[data-tema='escuro'\]\s*\{/) };

function resolver(vars: Record<string, string>, valor: string): string {
  let v = valor;
  for (let i = 0; i < 10; i++) {
    const m = /^var\((--[\w-]+)\)$/.exec(v);
    if (!m) return v;
    v = vars[m[1]];
  }
  throw new Error(`var() circular: ${valor}`);
}

function luminancia(hex: string): number {
  const h = hex.replace('#', '');
  const [r, g, b] = [0, 2, 4].map((i) => {
    const c = parseInt(h.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contraste(a: string, b: string): number {
  const [x, y] = [luminancia(a), luminancia(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}

const GRUPOS = [
  'identificacao', 'cotas', 'producao', 'regularizacao', 'amortecimento', 'conferencia',
  'furos', 'totais', 'problemas', 'legenda',
];

type Par = { texto: string; fundo: string; minimo: number };
const PARES: Par[] = [
  { texto: '--cor-texto', fundo: '--cor-placa', minimo: 4.5 },
  { texto: '--cor-texto', fundo: '--cor-campo', minimo: 4.5 },
  { texto: '--cor-texto', fundo: '--cor-fundo', minimo: 4.5 },
  { texto: '--cor-texto-2', fundo: '--cor-placa', minimo: 4.5 },
  { texto: '--cor-laterita-texto', fundo: '--cor-fundo', minimo: 4.5 },
  ...GRUPOS.map((g) => ({ texto: `--faixa-${g}-texto`, fundo: `--faixa-${g}`, minimo: 4.5 })),
  { texto: '--cor-borda', fundo: '--cor-fundo', minimo: 3 },
  // marcador "!" da linha com erro (Furos)
  { texto: '--cor-sobre-laterita', fundo: '--status-nao-perfurado', minimo: 4.5 },
];

/** Mistura de `a` (percentual) com `b`, como o color-mix(in srgb) do CSS. */
function misturar(a: string, pct: number, b: string): string {
  const canais = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const [x, y] = [canais(a), canais(b)];
  const m = x.map((c, i) => Math.round((c * pct + y[i] * (100 - pct)) / 100));
  return '#' + m.map((c) => c.toString(16).padStart(2, '0')).join('');
}

describe.each([
  ['claro', CLARO],
  ['escuro', ESCURO],
] as const)('contraste no tema %s', (_nome, vars) => {
  it.each(PARES)('$texto sobre $fundo >= $minimo', ({ texto, fundo, minimo }) => {
    expect(vars[texto], texto).toBeDefined();
    expect(vars[fundo], fundo).toBeDefined();
    const r = contraste(resolver(vars, vars[texto]), resolver(vars, vars[fundo]));
    expect(r).toBeGreaterThanOrEqual(minimo);
  });
});

describe.each([
  ['claro', CLARO],
  ['escuro', ESCURO],
] as const)('linha com erro da grade de furos no tema %s', (_nome, vars) => {
  const cor = (token: string) => resolver(vars, vars[token]);
  it.each(['--cor-texto', '--cor-texto-2'])('%s sobre o destaque da linha >= 4.5', (token) => {
    // GradeFuros.css: color-mix(in srgb, var(--status-nao-perfurado) 18%, var(--cor-placa))
    const fundo = misturar(cor('--status-nao-perfurado'), 18, cor('--cor-placa'));
    expect(contraste(cor(token), fundo)).toBeGreaterThanOrEqual(4.5);
  });
});
