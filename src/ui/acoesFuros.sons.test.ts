import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('./sons', () => ({ tocar: vi.fn() }));
vi.mock('@tauri-apps/plugin-dialog', () => ({ ask: vi.fn(), open: vi.fn(), save: vi.fn() }));
vi.mock('../plataforma/arquivos', () => ({
  escolherPlanilha: vi.fn(),
  lerBinario: vi.fn(),
  lerPreferencias: vi.fn(async () => ({ recentes: [], litologias: [], mudo: false, tema: 'claro' })),
  gravarPreferencias: vi.fn(async () => undefined),
}));

import { novoProjeto } from '../core/projeto';
import { colarTexto } from './acoesFuros';
import { fogoGabarito } from './croqui/gabaritoParaTeste';
import { useEstado } from './estado';
import { iniciarGatilhos, reiniciarGatilhos } from './gatilhos';
import { useMensagens } from './mensagens';
import { tocar } from './sons';

const OK = '1\t8002171,5\t195848,1\t311,45\n2\t8002175,5\t195848,1\t311,45';
const NOME_REPETIDO = '1\t8002171,5\t195848,1\t311,45\n1\t8002175,5\t195848,1\t311,45';

beforeEach(() => {
  vi.clearAllMocks();
  reiniciarGatilhos();
  useMensagens.getState().limpar();
  useEstado.setState({ projeto: { ...novoProjeto(), fogo: fogoGabarito }, geracao: 5, pdfsSalvos: { medicao: false, croqui: false } });
});

describe('importação: moeda ou erro', () => {
  it('importação sem erro crítico toca "moeda" uma vez (e nenhuma "fase" junto)', () => {
    const parar = iniciarGatilhos();
    expect(colarTexto(OK)).toBe(2);
    parar();
    expect(tocar).toHaveBeenCalledTimes(1);
    expect(tocar).toHaveBeenCalledWith('moeda');
  });

  it('importação que cria erro crítico toca "erro" no lugar da moeda, uma vez só', () => {
    const parar = iniciarGatilhos();
    expect(colarTexto(NOME_REPETIDO)).toBe(2);
    parar();
    expect(tocar).toHaveBeenCalledTimes(1);
    expect(tocar).toHaveBeenCalledWith('erro');
  });

  it('erro crítico preexistente de parâmetro (inclinação) não transforma importação válida em "erro"', () => {
    const fogo = { ...fogoGabarito, producao: { ...fogoGabarito.producao, inclinacao: 95 } };
    useEstado.setState({ projeto: { ...novoProjeto(), fogo } });
    const parar = iniciarGatilhos();
    expect(colarTexto(OK)).toBe(2);
    parar();
    expect(tocar).toHaveBeenCalledTimes(1);
    expect(tocar).toHaveBeenCalledWith('moeda');
  });

  it('colagem sem nenhum furo reconhecido: sem moeda', () => {
    expect(colarTexto('texto qualquer sem colunas')).toBe(0);
    expect(tocar).not.toHaveBeenCalledWith('moeda');
  });
});
