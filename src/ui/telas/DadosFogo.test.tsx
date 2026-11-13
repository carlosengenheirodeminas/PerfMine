import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../plataforma/arquivos', () => ({
  lerPreferencias: vi.fn(async () => ({ recentes: [], litologias: ['Itabirito', 'Hematita'], mudo: false, tema: 'claro' })),
  gravarPreferencias: vi.fn(async () => undefined),
}));

import { novoProjeto } from '../../core/projeto';
import { useEstado } from '../estado';
import { DadosFogo } from './DadosFogo';

beforeEach(() => {
  useEstado.setState({ projeto: novoProjeto(), caminho: null, alterado: false, tela: 'dados', mudo: false });
});

describe('DadosFogo', () => {
  it('cada painel recebe a classe do seu grupo', () => {
    render(<DadosFogo />);
    const casos: [string, string][] = [
      ['Identificação', 'identificacao'],
      ['Cotas e malha', 'cotas'],
      ['Produção', 'producao'],
      ['Amortecimento', 'amortecimento'],
      ['Conferência', 'conferencia'],
    ];
    for (const [nome, grupo] of casos) {
      expect(screen.getByRole('region', { name: nome }).classList.contains(`pm-painel--${grupo}`)).toBe(true);
    }
  });

  it('digitar 302 em Cota objetiva atualiza o projeto', async () => {
    const user = userEvent.setup();
    render(<DadosFogo />);
    const campo = screen.getByLabelText('Cota objetiva');
    await user.clear(campo);
    await user.type(campo, '302');
    expect(useEstado.getState().projeto.fogo.cotaObjetiva).toBe(302);
    expect(useEstado.getState().alterado).toBe(true);
  });

  it('digitar 302,5 grava 302.5', async () => {
    const user = userEvent.setup();
    render(<DadosFogo />);
    const campo = screen.getByLabelText('Cota objetiva');
    await user.clear(campo);
    await user.type(campo, '302,5');
    expect(useEstado.getState().projeto.fogo.cotaObjetiva).toBe(302.5);
  });

  it('texto inválido mostra erro e mantém o último valor válido', async () => {
    const user = userEvent.setup();
    render(<DadosFogo />);
    const campo = screen.getByLabelText('Cota objetiva');
    await user.clear(campo);
    await user.type(campo, '302');
    await user.type(campo, 'abc');
    expect(screen.getByText('Digite um número, por exemplo 302 ou 302,5.')).toBeTruthy();
    expect(useEstado.getState().projeto.fogo.cotaObjetiva).toBe(302);
  });

  it('o fuso mostra 20S, 21S e 22S com 21S padrão', () => {
    render(<DadosFogo />);
    const sel = screen.getByLabelText('Fuso') as HTMLSelectElement;
    const textos = Array.from(sel.options).map((o) => o.textContent);
    expect(textos).toEqual(['20S (EPSG 31980)', '21S (EPSG 31981)', '22S (EPSG 31982)']);
    expect(sel.value).toBe('31981');
  });

  it('trocar o fuso grava o EPSG', async () => {
    const user = userEvent.setup();
    render(<DadosFogo />);
    await user.selectOptions(screen.getByLabelText('Fuso'), '31982');
    expect(useEstado.getState().projeto.fogo.fusoEpsg).toBe(31982);
  });

  it('sugere litologias das preferências', async () => {
    const { container } = render(<DadosFogo />);
    await vi.waitFor(() => {
      expect(container.querySelectorAll('datalist option')).toHaveLength(2);
    });
  });
});
