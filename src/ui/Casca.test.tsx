import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../plataforma/arquivos', () => ({
  lerPreferencias: vi.fn(async () => ({ recentes: [], litologias: [], mudo: false, tema: 'claro' })),
  gravarPreferencias: vi.fn(async () => undefined),
  abrirProjeto: vi.fn(),
  salvarProjeto: vi.fn(),
}));
vi.mock('./sons', () => ({ tocar: vi.fn() }));
vi.mock('@tauri-apps/plugin-dialog', () => ({ ask: vi.fn(), open: vi.fn(), save: vi.fn() }));

import { gravarPreferencias, lerPreferencias } from '../plataforma/arquivos';
import { novoProjeto } from '../core/projeto';
import { Casca } from './Casca';
import { useEstado } from './estado';
import { useMensagens } from './mensagens';
import { tocar } from './sons';

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(lerPreferencias).mockImplementation(async () => ({ recentes: [], litologias: [], mudo: false, tema: 'claro' }));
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

  it('alternar duas vezes antes das preferências não deixa a leitura tardia desfazer a escolha', async () => {
    const user = userEvent.setup();
    let resolver: (p: Awaited<ReturnType<typeof lerPreferencias>>) => void = () => undefined;
    vi.mocked(lerPreferencias).mockImplementationOnce(() => new Promise((r) => (resolver = r)));
    render(<Casca>conteúdo</Casca>);
    const botao = screen.getByRole('button', { name: 'Tema escuro' });
    await user.click(botao);
    await user.click(botao);
    resolver({ recentes: [], litologias: [], mudo: false, tema: 'escuro' });
    await act(async () => undefined);
    expect(botao.getAttribute('aria-pressed')).toBe('false');
    expect(document.documentElement.dataset.tema).toBe('claro');
  });
});

describe('mensagem com ação', () => {
  it('mostra o botão da ação ao lado do alerta e o aciona ao clicar', async () => {
    const user = userEvent.setup();
    const aoClicar = vi.fn();
    render(<Casca>conteúdo</Casca>);
    act(() =>
      useMensagens.getState().avisar({
        tipo: 'erro',
        texto: 'Imagem não encontrada: C:xoto.jpg.',
        acao: { rotulo: 'Localizar imagem…', aoClicar },
      }),
    );
    expect(screen.getByRole('alert').textContent).toContain('Imagem não encontrada: C:xoto.jpg.');
    await user.click(screen.getByRole('button', { name: 'Localizar imagem…' }));
    expect(aoClicar).toHaveBeenCalledTimes(1);
  });
});

describe('botão de som', () => {
  it('lê o mudo das preferências na abertura', async () => {
    vi.mocked(lerPreferencias).mockResolvedValueOnce({ recentes: [], litologias: [], mudo: true, tema: 'claro' });
    render(<Casca>conteúdo</Casca>);
    await act(async () => undefined);
    expect(useEstado.getState().mudo).toBe(true);
    expect(screen.getByRole('button', { name: 'Som desligado' }).getAttribute('aria-pressed')).toBe('true');
  });

  it('ao alternar, grava o mudo nas preferências, sem tocar no resto delas', async () => {
    vi.mocked(lerPreferencias).mockResolvedValue({ recentes: ['a.perf'], litologias: ['x'], mudo: false, tema: 'escuro' });
    const user = userEvent.setup();
    render(<Casca>conteúdo</Casca>);
    await user.click(screen.getByRole('button', { name: 'Som ligado' }));
    expect(useEstado.getState().mudo).toBe(true);
    expect(gravarPreferencias).toHaveBeenCalledWith({ recentes: ['a.perf'], litologias: ['x'], mudo: true, tema: 'escuro' });
    expect(useEstado.getState().alterado).toBe(false);
  });

  it('preferência lida tarde não desfaz o clique do usuário', async () => {
    const user = userEvent.setup();
    let resolver: (p: Awaited<ReturnType<typeof lerPreferencias>>) => void = () => undefined;
    vi.mocked(lerPreferencias).mockImplementationOnce(() => new Promise((r) => (resolver = r)));
    render(<Casca>conteúdo</Casca>);
    await user.click(screen.getByRole('button', { name: 'Som ligado' }));
    resolver({ recentes: [], litologias: [], mudo: false, tema: 'claro' });
    await act(async () => undefined);
    expect(useEstado.getState().mudo).toBe(true);
  });

  it('"clique" só ao LIGAR o som (não ao desligar)', async () => {
    const user = userEvent.setup();
    vi.mocked(lerPreferencias).mockResolvedValue({ recentes: [], litologias: [], mudo: true, tema: 'claro' });
    useEstado.setState({ mudo: true });
    render(<Casca>conteúdo</Casca>);
    await act(async () => undefined);
    await user.click(screen.getByRole('button', { name: 'Som desligado' }));
    expect(useEstado.getState().mudo).toBe(false);
    expect(tocar).toHaveBeenCalledTimes(1);
    expect(tocar).toHaveBeenCalledWith('clique');
    await user.click(screen.getByRole('button', { name: 'Som ligado' }));
    expect(useEstado.getState().mudo).toBe(true);
    expect(tocar).toHaveBeenCalledTimes(1);
  });
});

describe('botões de fase da cava', () => {
  it('tocam "clique" ao navegar; outros botões (Salvar, tema) não', async () => {
    const user = userEvent.setup();
    useEstado.setState({ tela: 'dados' });
    render(<Casca>conteúdo</Casca>);
    await user.click(screen.getByRole('button', { name: /1-2/ }));
    expect(useEstado.getState().tela).toBe('furos');
    expect(tocar).toHaveBeenCalledTimes(1);
    expect(tocar).toHaveBeenCalledWith('clique');
    await user.click(screen.getByRole('button', { name: 'Tema escuro' }));
    expect(tocar).toHaveBeenCalledTimes(1);
  });
});

describe('comemoração na casca', () => {
  it('mostra o <Boom> quando a comemoração dispara', async () => {
    const { comemorar } = await import('./comemoracao');
    const { container } = render(<Casca>conteúdo</Casca>);
    expect(container.querySelector('.pm-boom')).toBeNull();
    act(() => comemorar());
    expect(container.querySelector('.pm-boom')).not.toBeNull();
  });
});
