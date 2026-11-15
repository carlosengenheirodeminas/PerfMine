import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useMensagens } from './mensagens';

beforeEach(() => {
  vi.useFakeTimers();
  useMensagens.setState({ mensagem: null });
});
afterEach(() => vi.useRealTimers());

describe('mensagens', () => {
  it('mensagem de informação some sozinha depois de 6 s', () => {
    useMensagens.getState().avisar({ tipo: 'info', texto: '21 furos importados.' });
    vi.advanceTimersByTime(5900);
    expect(useMensagens.getState().mensagem?.texto).toBe('21 furos importados.');
    vi.advanceTimersByTime(200);
    expect(useMensagens.getState().mensagem).toBeNull();
  });

  it('mensagem de erro fica até ser fechada', () => {
    useMensagens.getState().avisar({ tipo: 'erro', texto: 'Falha ao abrir.' });
    vi.advanceTimersByTime(60_000);
    expect(useMensagens.getState().mensagem?.texto).toBe('Falha ao abrir.');
    useMensagens.getState().limpar();
    expect(useMensagens.getState().mensagem).toBeNull();
  });

  it('o prazo de uma mensagem antiga não apaga a mensagem nova', () => {
    useMensagens.getState().avisar({ tipo: 'info', texto: 'primeira' });
    vi.advanceTimersByTime(4000);
    useMensagens.getState().avisar({ tipo: 'info', texto: 'segunda' });
    vi.advanceTimersByTime(3000); // a primeira venceria aqui
    expect(useMensagens.getState().mensagem?.texto).toBe('segunda');
    vi.advanceTimersByTime(3100);
    expect(useMensagens.getState().mensagem).toBeNull();
  });

  it('um erro novo não é apagado pelo prazo da informação anterior', () => {
    useMensagens.getState().avisar({ tipo: 'info', texto: 'ok' });
    useMensagens.getState().avisar({ tipo: 'erro', texto: 'falhou' });
    vi.advanceTimersByTime(10_000);
    expect(useMensagens.getState().mensagem?.texto).toBe('falhou');
  });
});
