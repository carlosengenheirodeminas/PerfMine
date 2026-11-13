import { describe, expect, it } from 'vitest';
import { adicionarLitologia } from './acoes';

describe('adicionarLitologia', () => {
  it('põe a nova no topo e ignora vazias', () => {
    expect(adicionarLitologia(['A'], ' Itabirito ')).toEqual(['Itabirito', 'A']);
    expect(adicionarLitologia(['A'], '   ')).toEqual(['A']);
  });
  it('não repete, sem diferenciar maiúsculas, e sobe a existente', () => {
    expect(adicionarLitologia(['Hematita', 'Itabirito'], 'itabirito')).toEqual(['itabirito', 'Hematita']);
  });
  it('limita a 30', () => {
    const lista = Array.from({ length: 30 }, (_, i) => `L${i}`);
    const r = adicionarLitologia(lista, 'Nova');
    expect(r).toHaveLength(30);
    expect(r[0]).toBe('Nova');
  });
});
