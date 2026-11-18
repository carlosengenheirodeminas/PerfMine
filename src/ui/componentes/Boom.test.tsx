import { act, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Boom, DURACAO_BOOM_MS } from './Boom';

function reduzido(ligado: boolean) {
  vi.stubGlobal('matchMedia', (q: string) => ({
    matches: ligado && q.includes('prefers-reduced-motion'),
    media: q,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }));
}

beforeEach(() => {
  vi.useFakeTimers();
  reduzido(false);
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const boom = (c: HTMLElement) => c.querySelector('.pm-boom');

describe('<Boom>', () => {
  it('dura no máximo 1,5 s', () => {
    expect(DURACAO_BOOM_MS).toBeLessThanOrEqual(1500);
  });

  it('não aparece antes do primeiro disparo', () => {
    const { container } = render(<Boom disparo={0} />);
    expect(boom(container)).toBeNull();
  });

  it('um disparo novo mostra a animação, decorativa e sem capturar o ponteiro, e some sozinha', () => {
    const { container, rerender } = render(<Boom disparo={0} />);
    rerender(<Boom disparo={1} />);
    const el = boom(container) as HTMLElement;
    expect(el).not.toBeNull();
    expect(el.getAttribute('aria-hidden')).toBe('true');
    expect(el.getAttribute('data-animacao')).toBe('movimento');
    expect(el.querySelector('svg')?.getAttribute('shape-rendering')).toBe('crispEdges');
    act(() => void vi.advanceTimersByTime(DURACAO_BOOM_MS - 1));
    expect(boom(container)).not.toBeNull();
    act(() => void vi.advanceTimersByTime(2));
    expect(boom(container)).toBeNull();
  });

  it('com prefers-reduced-motion: quadro parado (sem animação) e some no mesmo prazo', () => {
    reduzido(true);
    const { container, rerender } = render(<Boom disparo={0} />);
    rerender(<Boom disparo={1} />);
    const el = boom(container) as HTMLElement;
    expect(el.getAttribute('data-animacao')).toBe('parada');
    act(() => void vi.advanceTimersByTime(DURACAO_BOOM_MS + 1));
    expect(boom(container)).toBeNull();
  });

  it('novo disparo no meio da animação reinicia o prazo', () => {
    const { container, rerender } = render(<Boom disparo={0} />);
    rerender(<Boom disparo={1} />);
    act(() => void vi.advanceTimersByTime(DURACAO_BOOM_MS - 100));
    rerender(<Boom disparo={2} />);
    act(() => void vi.advanceTimersByTime(500));
    expect(boom(container)).not.toBeNull();
    act(() => void vi.advanceTimersByTime(DURACAO_BOOM_MS));
    expect(boom(container)).toBeNull();
  });

  it('montar já com contador > 0 (ex.: remontagem) não dispara', () => {
    const { container } = render(<Boom disparo={3} />);
    expect(boom(container)).toBeNull();
  });
});
