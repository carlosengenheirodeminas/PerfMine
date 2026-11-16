import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import { novoProjeto } from '../../core/projeto';
import type { Furo } from '../../core/tipos';
import { fogoGabarito, furosGabarito } from '../croqui/gabaritoParaTeste';
import { useEstado } from '../estado';
import { Mapa } from './Mapa';

function carregar(furos: Furo[] = furosGabarito) {
  useEstado.setState({
    projeto: { ...novoProjeto(), fogo: fogoGabarito, furos },
    caminho: null,
    alterado: false,
    tela: 'mapa',
  });
}

beforeEach(() => carregar());

describe('Mapa', () => {
  it('desenha o croqui com os 34 furos do gabarito', () => {
    const { container } = render(<Mapa />);
    expect(container.querySelectorAll('svg [data-furo]')).toHaveLength(34);
  });

  it('Recalcular polígono fica desabilitado no automático e habilita depois de editar', () => {
    render(<Mapa />);
    const botao = screen.getByRole('button', { name: 'Recalcular polígono' }) as HTMLButtonElement;
    expect(botao.disabled).toBe(true);
    act(() => {
      const vertices = [
        { norte: 8273000, leste: 600000 },
        { norte: 8273100, leste: 600000 },
        { norte: 8273100, leste: 600100 },
      ];
      useEstado.getState().definirPoligono(vertices, false);
    });
    expect(botao.disabled).toBe(false);
  });

  it('Recalcular polígono volta ao automático', async () => {
    const user = userEvent.setup();
    useEstado.getState().definirPoligono([{ norte: 1, leste: 1 }], false);
    render(<Mapa />);
    await user.click(screen.getByRole('button', { name: 'Recalcular polígono' }));
    expect(useEstado.getState().projeto.poligonoFogo.automatico).toBe(true);
  });

  it('desligar Rótulos esconde os textos dos furos', async () => {
    const user = userEvent.setup();
    const { container } = render(<Mapa />);
    expect(container.querySelector('svg')?.textContent).toContain('10,9');
    await user.click(screen.getByRole('checkbox', { name: 'Rótulos' }));
    expect(container.querySelector('svg')?.textContent).not.toContain('10,9');
    expect(container.querySelectorAll('svg [data-furo]')).toHaveLength(34);
  });

  it('a camada Imagem fica desabilitada até a Tarefa 15', () => {
    render(<Mapa />);
    expect((screen.getByRole('checkbox', { name: 'Imagem' }) as HTMLInputElement).disabled).toBe(true);
  });

  it('mostra a área do polígono em m²', () => {
    render(<Mapa />);
    expect(screen.getByText(/m²/)).toBeTruthy();
  });

  it('sem furos válidos, mostra o estado vazio apontando para a tela Furos', () => {
    carregar([]);
    render(<Mapa />);
    expect(screen.getByText(/Nenhum furo com coordenadas/)).toBeTruthy();
  });

  it('a roda do mouse muda o zoom e Centralizar restaura', () => {
    const { container } = render(<Mapa />);
    const vista = container.querySelector('.pm-mapa__vista') as HTMLElement;
    const antes = vista.style.transform;
    fireEvent.wheel(container.querySelector('.pm-mapa__quadro') as HTMLElement, { deltaY: -100, clientX: 50, clientY: 50 });
    expect(vista.style.transform).not.toBe(antes);
    fireEvent.click(screen.getByRole('button', { name: 'Centralizar' }));
    expect(vista.style.transform).toBe(antes);
  });
});
