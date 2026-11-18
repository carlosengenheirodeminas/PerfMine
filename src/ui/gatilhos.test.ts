import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('./sons', () => ({ tocar: vi.fn() }));

import { novoProjeto } from '../core/projeto';
import type { Furo } from '../core/tipos';
import { fogoGabarito, furosGabarito } from './croqui/gabaritoParaTeste';
import { useEstado } from './estado';
import { instantaneo, iniciarGatilhos, reiniciarGatilhos, tocarGatilho, transicoes } from './gatilhos';
import type { Instantaneo } from './gatilhos';
import { tocar } from './sons';

const base = (p: Partial<Instantaneo> = {}): Instantaneo => ({
  geracao: 1,
  erros: 0,
  fases: { dados: false, furos: false, mapa: false, medicao: false, imprimir: false },
  ...p,
});
const com = (fases: Partial<Instantaneo['fases']>, extra: Partial<Instantaneo> = {}) =>
  base({ ...extra, fases: { ...base().fases, ...fases } });

describe('transicoes (função pura)', () => {
  it('sem mudança, silêncio', () => {
    expect(transicoes(base(), base())).toBeNull();
  });

  it('abrir ou criar fogo (geração diferente) não toca, mesmo com fases prontas e erros', () => {
    const pronto = com({ dados: true, furos: true, mapa: true, medicao: true }, { geracao: 2, erros: 3 });
    expect(transicoes(base(), pronto)).toBeNull();
  });

  it('erro crítico 0 -> 1 toca "erro" uma vez; continuar acima de 0 não repete', () => {
    expect(transicoes(base({ erros: 0 }), base({ erros: 1 }))).toBe('erro');
    expect(transicoes(base({ erros: 1 }), base({ erros: 2 }))).toBeNull();
    expect(transicoes(base({ erros: 2 }), base({ erros: 1 }))).toBeNull();
    expect(transicoes(base({ erros: 1 }), base({ erros: 0 }))).toBeNull();
  });

  it('fase que passa de não concluída para concluída toca "fase"', () => {
    expect(transicoes(com({ dados: false }), com({ dados: true }))).toBe('fase');
  });

  it('fase que já estava concluída não toca; fase que deixa de estar concluída não toca', () => {
    expect(transicoes(com({ dados: true }), com({ dados: true }))).toBeNull();
    expect(transicoes(com({ dados: true }), com({ dados: false }))).toBeNull();
  });

  it('duas fases concluindo juntas dão um som só', () => {
    expect(transicoes(com({}), com({ furos: true, mapa: true }))).toBe('fase');
  });

  it('1-5 concluída não toca "fase" (o boom substitui)', () => {
    expect(transicoes(com({ imprimir: false }), com({ imprimir: true }))).toBeNull();
  });

  it('erro e fase no mesmo passo: só o erro', () => {
    expect(transicoes(com({}), com({ dados: true }, { erros: 1 }))).toBe('erro');
  });
});

describe('tocarGatilho: sem sons em cascata', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.mocked(tocar).mockClear();
    reiniciarGatilhos();
  });
  afterEach(() => vi.useRealTimers());

  it('um segundo som disparado no mesmo instante é descartado', () => {
    tocarGatilho('moeda');
    tocarGatilho('fase');
    tocarGatilho('erro');
    expect(tocar).toHaveBeenCalledTimes(1);
    expect(tocar).toHaveBeenCalledWith('moeda');
  });

  it('passado o intervalo, volta a tocar', () => {
    tocarGatilho('moeda');
    vi.advanceTimersByTime(500);
    tocarGatilho('fase');
    expect(tocar).toHaveBeenCalledTimes(2);
  });

  it('o boom nunca é descartado', () => {
    tocarGatilho('fase');
    tocarGatilho('boom');
    expect(tocar).toHaveBeenLastCalledWith('boom');
  });
});

describe('iniciarGatilhos (ligado ao estado)', () => {
  const COMPLETO = { ...novoProjeto(), fogo: fogoGabarito, furos: furosGabarito };
  let parar: () => void;

  beforeEach(() => {
    vi.useFakeTimers();
    vi.mocked(tocar).mockClear();
    reiniciarGatilhos();
    useEstado.setState({ projeto: novoProjeto(), geracao: 10, pdfsSalvos: { medicao: false, croqui: false } });
    parar = iniciarGatilhos();
  });
  afterEach(() => {
    parar();
    vi.useRealTimers();
  });

  const furoRuim: Furo = { ...furosGabarito[0] };

  it('abrir um fogo pronto (carregar) não toca nada', () => {
    useEstado.getState().carregar(COMPLETO, 'C:\\x.perf');
    expect(tocar).not.toHaveBeenCalled();
  });

  it('depois de abrir, completar uma fase toca "fase" uma vez', () => {
    useEstado.getState().carregar({ ...novoProjeto(), fogo: { ...fogoGabarito, numero: '' }, furos: furosGabarito }, 'C:\\x.perf');
    expect(tocar).not.toHaveBeenCalled();
    useEstado.getState().atualizarFogo({ numero: '1234' });
    expect(tocar).toHaveBeenCalledTimes(1);
    expect(tocar).toHaveBeenCalledWith('fase');
  });

  it('criar erro crítico (nome repetido) toca "erro" uma vez, não a cada edição', () => {
    useEstado.getState().carregar(COMPLETO, 'C:\\x.perf');
    useEstado.getState().definirFuros([...furosGabarito, furoRuim]);
    expect(tocar).toHaveBeenCalledTimes(1);
    expect(tocar).toHaveBeenCalledWith('erro');
    vi.advanceTimersByTime(1000);
    useEstado.getState().atualizarFogo({ litologia: 'x' });
    useEstado.getState().definirFuros([...furosGabarito, furoRuim, { ...furosGabarito[1] }]);
    expect(tocar).toHaveBeenCalledTimes(1);
  });

  it('salvar os dois PDFs (1-5) não toca "fase"', () => {
    useEstado.getState().carregar(COMPLETO, 'C:\\x.perf');
    useEstado.getState().marcarPdfSalvo('medicao');
    useEstado.getState().marcarPdfSalvo('croqui');
    expect(tocar).not.toHaveBeenCalled();
  });

  it('instantaneo conta só erros críticos (avisos não contam)', () => {
    const s = useEstado.getState();
    expect(instantaneo({ ...s, projeto: COMPLETO }).erros).toBe(0);
  });
});
