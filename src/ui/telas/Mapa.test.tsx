import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { novoProjeto } from '../../core/projeto';
import type { Furo } from '../../core/tipos';
import { fogoGabarito, furosGabarito } from '../croqui/gabaritoParaTeste';
import { layoutDoCroqui } from '../croqui/quadro';
import { calcularTudo, useEstado } from '../estado';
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

  it('escala de fonte fora da faixa (5) é limitada como no PDF: os rótulos saem com o mesmo tamanho de 1,5', () => {
    const fonte = (escalaFonte: number) => {
      useEstado.setState((s) => ({ projeto: { ...s.projeto, croqui: { escalaFonte } } }));
      const { container, unmount } = render(<Mapa />);
      const tamanho = container.querySelector('text[data-rotulo]')?.getAttribute('fontSize') ?? container.querySelector('text[data-rotulo]')?.getAttribute('font-size');
      unmount();
      return tamanho;
    };
    const limite = fonte(1.5);
    expect(limite).toBeTruthy();
    expect(fonte(5)).toBe(limite);
    expect(fonte(0)).toBe(fonte(1));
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

  it('polígono manual muito distante dos furos não gera milhares de elementos SVG (grade UTM limitada)', () => {
    useEstado.getState().definirPoligono([{ norte: 1, leste: 1 }], false);
    const { container } = render(<Mapa />);
    expect(container.querySelectorAll('svg *').length).toBeLessThan(1000);
  });

  it('desligar Rótulos esconde os textos dos furos', async () => {
    const user = userEvent.setup();
    const { container } = render(<Mapa />);
    expect(container.querySelector('svg')?.textContent).toContain('10,9');
    await user.click(screen.getByRole('checkbox', { name: 'Rótulos' }));
    expect(container.querySelector('svg')?.textContent).not.toContain('10,9');
    expect(container.querySelectorAll('svg [data-furo]')).toHaveLength(34);
  });

  it('a camada Imagem fica desabilitada enquanto não há imagem carregada', () => {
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

describe('Mapa: arraste dos vértices', () => {
  const LARGURA = 800;
  const ALTURA = 400;

  beforeEach(() => {
    // jsdom não faz layout: o quadro do mapa passa a medir 800 x 400 px, na origem da janela
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(LARGURA);
    vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(ALTURA);
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({
      x: 0, y: 0, left: 0, top: 0, right: LARGURA, bottom: ALTURA, width: LARGURA, height: ALTURA, toJSON: () => ({}),
    });
  });
  afterEach(() => vi.restoreAllMocks());

  const evento = (tipo: string, x: number, y: number) =>
    new MouseEvent(tipo, { clientX: x, clientY: y, button: 0, bubbles: true, cancelable: true });

  function preparar() {
    const original = useEstado.getState().definirPoligono;
    const espiao = vi.fn(original);
    useEstado.setState({ definirPoligono: espiao });
    const { container } = render(<Mapa />);
    const projeto = useEstado.getState().projeto;
    const calc = calcularTudo(projeto);
    const layout = layoutDoCroqui(projeto.furos, calc.poligono, 'A4');
    const { largura, altura } = layout.areaUtilMm;
    const fit = Math.min(LARGURA / largura, ALTURA / altura);
    const alca = container.querySelector('.pm-mapa__alca') as SVGCircleElement;
    const quadro = container.querySelector('.pm-mapa__quadro') as HTMLElement;
    // posição da alça em pixels (vista inicial: sem zoom nem deslocamento)
    const px = (LARGURA - largura * fit) / 2 + Number(alca.getAttribute('cx')) * fit;
    const py = (ALTURA - altura * fit) / 2 + Number(alca.getAttribute('cy')) * fit;
    return { espiao, calc, layout, fit, alca, quadro, px, py };
  }

  it('o vértice acompanha o ponteiro sem deriva, mesmo arrastando para fora (extremo do polígono)', () => {
    const { espiao, calc, layout, fit, alca, quadro, px, py } = preparar();
    const original = calc.poligono[0];
    const mover = (x: number, y: number) => act(() => void quadro.dispatchEvent(evento('pointermove', x, y)));

    act(() => void alca.dispatchEvent(evento('pointerdown', px, py)));
    mover(px - 20, py - 10);
    mover(px - 60, py - 25);
    mover(px - 80, py - 40); // para fora do desenho: o extremo muda a extensão do polígono
    expect(espiao).not.toHaveBeenCalled();
    act(() => void quadro.dispatchEvent(evento('pointerup', px - 80, py - 40)));

    expect(espiao).toHaveBeenCalledTimes(1);
    const [vertices, automatico] = espiao.mock.calls[0];
    expect(automatico).toBe(false);
    const m = (layout.escala / 1000) / fit; // metros por pixel
    expect(vertices[0].leste).toBeCloseTo(original.leste - 80 * m, 6);
    expect(vertices[0].norte).toBeCloseTo(original.norte + 40 * m, 6);
    expect(vertices).toHaveLength(calc.poligono.length);
    expect(vertices[1]).toEqual(calc.poligono[1]);
  });

  it('clicar na alça sem mover não grava nada', () => {
    const { espiao, alca, quadro, px, py } = preparar();
    act(() => void alca.dispatchEvent(evento('pointerdown', px, py)));
    act(() => void quadro.dispatchEvent(evento('pointerup', px, py)));
    expect(espiao).not.toHaveBeenCalled();
    expect(useEstado.getState().projeto.poligonoFogo.automatico).toBe(true);
  });
});
