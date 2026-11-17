import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../plataforma/arquivos', () => ({
  lerPreferencias: vi.fn(async () => ({ recentes: [], litologias: [], mudo: false, tema: 'claro' })),
  gravarPreferencias: vi.fn(async () => undefined),
  escolherPlanilha: vi.fn(),
  lerBinario: vi.fn(),
}));
vi.mock('@tauri-apps/plugin-dialog', () => ({ ask: vi.fn() }));
vi.mock('../../core/validacao', async (importOriginal) => {
  const original = await importOriginal<typeof import('../../core/validacao')>();
  return { ...original, validarParametros: vi.fn(original.validarParametros) };
});

import { novoProjeto } from '../../core/projeto';
import { validarParametros } from '../../core/validacao';
import { useEstado } from '../estado';
import { DadosFogo } from './DadosFogo';
import { Furos } from './Furos';

/** O texto da mensagem não pode ser o elo entre o problema e o campo: só `bloco` conta. */
beforeEach(() => {
  useEstado.setState({
    projeto: { ...novoProjeto(), furos: [{ nome: '1', norte: 8273100, leste: 600200, cota: 311.85 }] },
    caminho: null,
    alterado: false,
    tela: 'furos',
    focoInclinacao: null,
  });
  vi.mocked(validarParametros).mockReturnValue([
    { nivel: 'aviso', codigo: 'inclinacao_alta', linha: 0, bloco: 'amortecimento', mensagem: 'teste' },
  ]);
});

afterEach(() => vi.mocked(validarParametros).mockReset());

describe('problema de parâmetro identifica o bloco por `bloco`, não pelo texto', () => {
  it('a nota aparece no campo do bloco certo mesmo com a mensagem "teste"', () => {
    render(<DadosFogo />);
    const amort = within(screen.getByRole('region', { name: 'Amortecimento' }));
    expect(amort.getByText('teste')).toBeTruthy();
    expect(within(screen.getByRole('region', { name: 'Produção' })).queryByText('teste')).toBeNull();
    expect(within(screen.getByRole('region', { name: 'Regularização (RC e RB)' })).queryByText('teste')).toBeNull();
  });

  it('clicar no problema leva a Dados do fogo e foca o campo do bloco; o pedido é limpo depois', async () => {
    const user = userEvent.setup();
    const { unmount } = render(<Furos />);
    await user.click(screen.getByText('teste'));
    expect(useEstado.getState().tela).toBe('dados');
    expect(useEstado.getState().focoInclinacao).toBe('amortecimento');
    unmount();
    render(<DadosFogo />);
    const campo = within(screen.getByRole('region', { name: 'Amortecimento' })).getByLabelText('Inclinação (°)');
    expect(document.activeElement).toBe(campo);
    expect(useEstado.getState().focoInclinacao).toBeNull();
  });
});
