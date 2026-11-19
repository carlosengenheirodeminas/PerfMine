import { fireEvent, render, screen, within } from '@testing-library/react';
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
      ['Regularização (RC e RB)', 'regularizacao'],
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

  it('número ambíguo "1.250" mostra a mensagem própria e mantém o último valor válido', async () => {
    const user = userEvent.setup();
    render(<DadosFogo />);
    const campo = screen.getByLabelText('Cota objetiva');
    await user.clear(campo);
    await user.type(campo, '302');
    fireEvent.change(campo, { target: { value: '1.250' } });
    expect(screen.getByText('"1.250" é ambíguo: escreva 1250 ou 1,25.')).toBeTruthy();
    expect(screen.queryByText('Digite um número, por exemplo 302 ou 302,5.')).toBeNull();
    expect(useEstado.getState().projeto.fogo.cotaObjetiva).toBe(302);
  });

  it('tolerância -0,5 e 0 são recusadas com a mensagem da Medição; o valor anterior fica', async () => {
    const user = userEvent.setup();
    render(<DadosFogo />);
    const campo = screen.getByLabelText('Tolerância');
    await user.clear(campo);
    await user.type(campo, '0,3');
    expect(useEstado.getState().projeto.fogo.tolerancia).toBe(0.3);
    for (const t of ['-0,5', '0']) {
      await user.clear(campo);
      await user.type(campo, t);
      expect(screen.getByText('Digite a tolerância em metros, maior que zero, por exemplo 0,5.')).toBeTruthy();
      expect(useEstado.getState().projeto.fogo.tolerancia).toBe(0.3);
    }
    await user.clear(campo);
    await user.type(campo, '0,8');
    expect(screen.queryByText(/maior que zero/)).toBeNull();
    expect(useEstado.getState().projeto.fogo.tolerancia).toBe(0.8);
  });

  it('Produção, Regularização (RC e RB) e Amortecimento têm o campo Inclinação (°) com 0 por padrão', () => {
    render(<DadosFogo />);
    for (const painel of ['Produção', 'Regularização (RC e RB)', 'Amortecimento']) {
      const campo = within(screen.getByRole('region', { name: painel })).getByLabelText('Inclinação (°)') as HTMLInputElement;
      expect(campo.value).toBe('0');
    }
    expect(screen.getByRole('region', { name: 'Regularização (RC e RB)' }).classList.contains('pm-painel--regularizacao')).toBe(true);
  });

  it('o campo de inclinação explica o ângulo em um texto de ajuda', () => {
    render(<DadosFogo />);
    const campo = within(screen.getByRole('region', { name: 'Produção' })).getByLabelText('Inclinação (°)');
    expect(campo.getAttribute('title')).toBe('Ângulo do furo em relação à vertical. 0° = furo vertical.');
  });

  it('digitar 12,5 na inclinação da Produção grava 12.5; o dos outros blocos não muda', async () => {
    const user = userEvent.setup();
    render(<DadosFogo />);
    const campo = within(screen.getByRole('region', { name: 'Produção' })).getByLabelText('Inclinação (°)');
    await user.clear(campo);
    await user.type(campo, '12,5');
    const fogo = useEstado.getState().projeto.fogo;
    expect(fogo.producao.inclinacao).toBe(12.5);
    expect(fogo.amortecimento.inclinacao).toBe(0);
    expect(fogo.regularizacao.inclinacao).toBe(0);
  });

  it('inclinação da Regularização e do Amortecimento gravam no bloco certo', async () => {
    const user = userEvent.setup();
    render(<DadosFogo />);
    const reg = within(screen.getByRole('region', { name: 'Regularização (RC e RB)' })).getByLabelText('Inclinação (°)');
    const amo = within(screen.getByRole('region', { name: 'Amortecimento' })).getByLabelText('Inclinação (°)');
    await user.clear(reg);
    await user.type(reg, '5');
    await user.clear(amo);
    await user.type(amo, '10');
    const fogo = useEstado.getState().projeto.fogo;
    expect(fogo.regularizacao.inclinacao).toBe(5);
    expect(fogo.amortecimento.inclinacao).toBe(10);
  });

  it('inclinação "abc" mostra erro no campo e mantém o valor anterior no estado', async () => {
    const user = userEvent.setup();
    render(<DadosFogo />);
    const painel = screen.getByRole('region', { name: 'Produção' });
    const campo = within(painel).getByLabelText('Inclinação (°)');
    await user.clear(campo);
    await user.type(campo, '15');
    await user.type(campo, 'abc');
    expect(within(painel).getByText('Digite um número, por exemplo 302 ou 302,5.')).toBeTruthy();
    expect(useEstado.getState().projeto.fogo.producao.inclinacao).toBe(15);
    await user.clear(campo);
    expect(useEstado.getState().projeto.fogo.producao.inclinacao).toBe(15);
    expect(within(painel).getByText('Digite um número, por exemplo 302 ou 302,5.')).toBeTruthy();
  });

  it('inclinação 35 mostra aviso visível perto do campo, escrito como Aviso', async () => {
    const user = userEvent.setup();
    render(<DadosFogo />);
    const painel = screen.getByRole('region', { name: 'Produção' });
    const campo = within(painel).getByLabelText('Inclinação (°)');
    await user.clear(campo);
    await user.type(campo, '35');
    const nota = within(painel).getByText(/acima de 30°/);
    expect(nota.textContent).toMatch(/^Aviso: /);
    expect(nota.className).toMatch(/--aviso/);
    expect(campo.getAttribute('aria-describedby')).toBe(nota.id);
    // os outros blocos não mostram nada
    expect(within(screen.getByRole('region', { name: 'Amortecimento' })).queryByText(/acima de 30°/)).toBeNull();
  });

  it('inclinação 50 mostra erro escrito como Erro perto do campo', async () => {
    const user = userEvent.setup();
    render(<DadosFogo />);
    const painel = screen.getByRole('region', { name: 'Regularização (RC e RB)' });
    const campo = within(painel).getByLabelText('Inclinação (°)');
    await user.clear(campo);
    await user.type(campo, '50');
    const nota = within(painel).getByText(/Use um valor entre 0° e 45° \(sem incluir 45°\)/);
    expect(nota.textContent).toMatch(/^Erro: /);
    expect(nota.className).toMatch(/--erro/);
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
