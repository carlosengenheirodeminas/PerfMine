import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../core/validacao', async (importOriginal) => {
  const original = await importOriginal<typeof import('../core/validacao')>();
  return { ...original, validarFuros: vi.fn((...args: Parameters<typeof original.validarFuros>) => original.validarFuros(...args)) };
});

import { novoProjeto } from '../core/projeto';
import { validarFuros } from '../core/validacao';
import { gerarFogo } from '../../tests/fixtures/gerarFogo';
import { calcularTudoCacheado, problemasDosFuros, useEstado } from './estado';
import { fasesConcluidas } from './fases';
import { instantaneo } from './gatilhos';

const projetoCom = (n: number) => ({ ...novoProjeto(), furos: gerarFogo(n, 4, 4.5) });

beforeEach(() => {
  vi.mocked(validarFuros).mockClear();
});

describe('cache do último calcularTudo', () => {
  it('duas chamadas com o mesmo projeto validam os furos uma vez só', () => {
    const p = projetoCom(50);
    const a = calcularTudoCacheado(p);
    const b = calcularTudoCacheado(p);
    expect(b).toBe(a);
    expect(validarFuros).toHaveBeenCalledTimes(1);
  });

  it('projeto novo (outra identidade) recalcula', () => {
    const p = projetoCom(50);
    calcularTudoCacheado(p);
    const q = { ...p, furos: [...p.furos] };
    expect(calcularTudoCacheado(q)).not.toBe(calcularTudoCacheado(p));
    expect(validarFuros).toHaveBeenCalledTimes(3);
  });

  it('as fases, os gatilhos e o cálculo da tela dividem a mesma validação', () => {
    const p = projetoCom(50);
    calcularTudoCacheado(p);
    fasesConcluidas(p, { medicao: false, croqui: false }, problemasDosFuros(p));
    instantaneo({ projeto: p, pdfsSalvos: { medicao: false, croqui: false }, geracao: 0 });
    expect(validarFuros).toHaveBeenCalledTimes(1);
  });

  it('o resultado é igual ao do cálculo direto', () => {
    const p = projetoCom(30);
    expect(calcularTudoCacheado(p).profundidades).toEqual(calcularTudoCacheado({ ...p }).profundidades);
    expect(useEstado.getState().projeto).toBeDefined();
  });
});
