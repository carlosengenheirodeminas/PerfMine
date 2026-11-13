import { afterEach, describe, expect, it, vi } from 'vitest';
import { CHAVE_TEMA, aplicarTema, temaInicial } from './tema';

afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
  delete document.documentElement.dataset.tema;
});

describe('temaInicial', () => {
  it('é claro com o armazenamento vazio', () => {
    expect(temaInicial()).toBe('claro');
  });

  it('é claro com valor inválido', () => {
    localStorage.setItem(CHAVE_TEMA, 'azul');
    expect(temaInicial()).toBe('claro');
  });

  it('é claro quando getItem lança erro', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('bloqueado');
    });
    expect(temaInicial()).toBe('claro');
  });

  it('é escuro quando escuro está gravado', () => {
    localStorage.setItem(CHAVE_TEMA, 'escuro');
    expect(temaInicial()).toBe('escuro');
  });
});

describe('aplicarTema', () => {
  it('define o atributo na raiz e grava a cópia síncrona', () => {
    aplicarTema('escuro');
    expect(document.documentElement.dataset.tema).toBe('escuro');
    expect(localStorage.getItem(CHAVE_TEMA)).toBe('escuro');
  });

  it('ignora erro de acesso ao gravar', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('bloqueado');
    });
    expect(() => aplicarTema('claro')).not.toThrow();
    expect(document.documentElement.dataset.tema).toBe('claro');
  });
});
