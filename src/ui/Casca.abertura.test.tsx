import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('../plataforma/arquivos', () => ({
  lerPreferencias: vi.fn(() => new Promise(() => undefined)),
  gravarPreferencias: vi.fn(async () => undefined),
  abrirProjeto: vi.fn(),
  salvarProjeto: vi.fn(),
}));
vi.mock('@tauri-apps/plugin-dialog', () => ({ ask: vi.fn(), open: vi.fn(), save: vi.fn() }));

afterEach(() => {
  localStorage.clear();
  delete document.documentElement.dataset.tema;
});

describe('abertura no tema escuro (caminho real de inicialização)', () => {
  it('com a cópia gravada em escuro, nunca aplica claro e mantém a cópia', async () => {
    // como o main.tsx: a cópia e o atributo já existem antes de o estado e a Casca serem carregados
    localStorage.setItem('perfmine.tema', 'escuro');
    document.documentElement.dataset.tema = 'escuro';
    vi.resetModules();
    // React, testing-library, estado e Casca vêm do mesmo grafo novo; o estado NÃO é preparado à mão
    const { render } = await import('@testing-library/react');
    const { Casca } = await import('./Casca');
    const { useEstado } = await import('./estado');

    const vistos: (string | undefined)[] = [];
    const obs = new MutationObserver(() => vistos.push(document.documentElement.dataset.tema));
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ['data-tema'] });
    const { unmount } = render(<Casca>conteúdo</Casca>);
    await Promise.resolve();
    obs.takeRecords().forEach(() => vistos.push(document.documentElement.dataset.tema));
    obs.disconnect();

    expect(useEstado.getState().tema).toBe('escuro');
    expect(vistos).not.toContain('claro');
    expect(document.documentElement.dataset.tema).toBe('escuro');
    expect(localStorage.getItem('perfmine.tema')).toBe('escuro');
    unmount();
  });
});
