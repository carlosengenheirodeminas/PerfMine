import { create } from 'zustand';

/** Contador de comemorações: o <Boom> da casca anima a cada incremento. */
export const useComemoracao = create<{ n: number }>(() => ({ n: 0 }));

export function comemorar(): void {
  useComemoracao.setState((s) => ({ n: s.n + 1 }));
}
