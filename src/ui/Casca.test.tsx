import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../plataforma/arquivos', () => ({
  lerPreferencias: vi.fn(async () => ({ recentes: [], litologias: [], mudo: false, tema: 'claro' })),
  gravarPreferencias: vi.fn(async () => undefined),
  abrirProjeto: vi.fn(),
  salvarProjeto: vi.fn(),
}));
vi.mock('@tauri-apps/plugin-dialog', () => ({ ask: vi.fn(), open: vi.fn(), save: vi.fn() }));

import { gravarPreferencias, lerPreferencias } from '../plataforma/arquivos';
import { novoProjeto } from '../core/projeto';
import { Casca } from './Casca';
import { useEstado } from './estado';

beforeEach(() => {
  vi.clearAllMocks();
  localStorage.clear();
  delete document.documentElement.dataset.tema;
  useEstado.setState({ projeto: novoProjeto(), caminho: null, alterado: false, tela: 'inicio', mudo: false, tema: 'claro' });
});

describe('botão de tema', () => {
  it('começa desligado e, ao clicar, aplica o tema escuro e grava a preferência', async () => {
    const user = userEvent.setup();
    render(<Casca>conteúdo</Casca>);
    const botao = screen.getByRole('button', { name: 'Tema escuro' });
    expect(botao.getAttribute('aria-pressed')).toBe('false');
    await user.click(botao);
    expect(botao.getAttribute('aria-pressed')).toBe('true');
    expect(document.documentElement.dataset.tema).toBe('escuro');
    expect(gravarPreferencias).toHaveBeenCalledWith(expect.objectContaining({ tema: 'escuro' }));
    expect(useEstado.getState().alterado).toBe(false);
  });

  it('abrindo no tema escuro, nunca aplica claro e mantém a cópia gravada', () => {
    localStorage.setItem('perfmine.tema', 'escuro');
    document.documentElement.dataset.tema = 'escuro';
    useEstado.setState({ tema: 'escuro' });
    vi.mocked(lerPreferencias).mockImplementationOnce(() => new Promise(() => undefined));
    const vistos: (string | undefined)[] = [];
    const obs = new MutationObserver(() => vistos.push(document.documentElement.dataset.tema));
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ['data-tema'] });
    render(<Casca>conteúdo</Casca>);
    obs.takeRecords().forEach(() => vistos.push(document.documentElement.dataset.tema));
    obs.disconnect();
    expect(vistos).not.toContain('claro');
    expect(document.documentElement.dataset.tema).toBe('escuro');
    expect(localStorage.getItem('perfmine.tema')).toBe('escuro');
  });

  it('preferências que chegam depois do clique não desfazem a escolha do usuário', async () => {
    const user = userEvent.setup();
    let resolver: (p: Awaited<ReturnType<typeof lerPreferencias>>) => void = () => undefined;
    vi.mocked(lerPreferencias).mockImplementationOnce(() => new Promise((r) => (resolver = r)));
    render(<Casca>conteúdo</Casca>);
    const botao = screen.getByRole('button', { name: 'Tema escuro' });
    await user.click(botao);
    resolver({ recentes: [], litologias: [], mudo: false, tema: 'claro' });
    await act(async () => undefined);
    expect(botao.getAttribute('aria-pressed')).toBe('true');
    expect(document.documentElement.dataset.tema).toBe('escuro');
  });
});
