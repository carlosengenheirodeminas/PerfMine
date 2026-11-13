import { describe, expect, it } from 'vitest';
import { acaoDoAtalho } from './atalhos';

const tecla = (
  key: string,
  o: Partial<{ ctrlKey: boolean; metaKey: boolean; shiftKey: boolean; altKey: boolean }> = {},
) => ({ key, ctrlKey: false, metaKey: false, shiftKey: false, altKey: false, ...o });

describe('acaoDoAtalho', () => {
  it('Ctrl+S salva', () => expect(acaoDoAtalho(tecla('s', { ctrlKey: true }))).toBe('salvar'));
  it('Ctrl+P imprime', () => expect(acaoDoAtalho(tecla('p', { ctrlKey: true }))).toBe('imprimir'));
  it('Ctrl+N cria e Ctrl+O abre', () => {
    expect(acaoDoAtalho(tecla('n', { ctrlKey: true }))).toBe('novo');
    expect(acaoDoAtalho(tecla('o', { ctrlKey: true }))).toBe('abrir');
  });
  it('aceita Meta e maiúsculas', () => expect(acaoDoAtalho(tecla('S', { metaKey: true }))).toBe('salvar'));
  it('Ctrl+Shift+S não é atalho', () => expect(acaoDoAtalho(tecla('s', { ctrlKey: true, shiftKey: true }))).toBeNull());
  it('Ctrl+Alt+S não é atalho', () => expect(acaoDoAtalho(tecla('s', { ctrlKey: true, altKey: true }))).toBeNull());
  it('tecla sem Ctrl não é atalho', () => expect(acaoDoAtalho(tecla('s'))).toBeNull());
  it('outra tecla com Ctrl não é atalho', () => expect(acaoDoAtalho(tecla('x', { ctrlKey: true }))).toBeNull());
});
