import { describe, it, expect } from 'vitest';
import gabarito from '../../tests/fixtures/gabarito-fogo-1234.json';
import type { Furo, ParametrosFogo } from './tipos';
import { validarFuros, validarParametros, temErroCritico, type Problema } from './validacao';

const fogo: ParametrosFogo = {
  numero: String(gabarito.fogo.numero),
  poligono: gabarito.fogo.poligono,
  dataMarcacao: gabarito.fogo.dataMarcacao,
  litologia: '',
  operador: '',
  turno: '',
  fusoEpsg: gabarito.fogo.fusoEpsg as ParametrosFogo['fusoEpsg'],
  cotaObjetiva: gabarito.fogo.cotaObjetiva,
  alturaBanco: gabarito.fogo.alturaBanco,
  malha: gabarito.fogo.malha,
  producao: { ...gabarito.fogo.producao, inclinacao: 0 },
  amortecimento: { ...gabarito.fogo.amortecimento, inclinacao: 0 },
  regularizacao: { inclinacao: 0 },
  tolerancia: 0.5,
};

const gabaritoFuros: Furo[] = gabarito.furos.map((f) => ({ nome: String(f.furo), norte: f.norte, leste: f.leste, cota: f.cota }));

const BASE_NORTE = 8273100;
const BASE_LESTE = 600000;
const cotaOk = fogo.cotaObjetiva + 10;

function furo(nome: string, dNorte = 0, dLeste = 0, cota = cotaOk): Furo {
  return { nome, norte: BASE_NORTE + dNorte, leste: BASE_LESTE + dLeste, cota };
}

describe('validarFuros', () => {
  it('nome repetido -> erro', () => {
    const p = validarFuros([furo('1'), furo('1', 0, 4)], fogo);
    const rep = p.filter((x) => x.codigo === 'nome_repetido');
    expect(rep).toHaveLength(1);
    expect(rep[0].nivel).toBe('erro');
    expect(rep[0].linha).toBe(2);
    expect(rep[0].mensagem).toContain('Furo 1 repetido nas linhas 1 e 2');
  });

  it('nome vazio -> erro', () => {
    const p = validarFuros([furo('1'), furo('  ', 0, 4)], fogo);
    const v = p.find((x) => x.codigo === 'nome_vazio');
    expect(v?.nivel).toBe('erro');
    expect(v?.linha).toBe(2);
  });

  it('Leste fora da faixa UTM -> erro', () => {
    const p = validarFuros([{ ...furo('1'), leste: 100000 }], fogo);
    const v = p.find((x) => x.codigo === 'fora_utm');
    expect(v?.nivel).toBe('erro');
    expect(v?.linha).toBe(1);
  });

  it('cota igual à objetiva num furo RB -> profundidade não positiva (erro)', () => {
    const p = validarFuros([furo('RB1', 0, 0, fogo.cotaObjetiva)], fogo);
    const v = p.find((x) => x.codigo === 'profundidade_nao_positiva');
    expect(v?.nivel).toBe('erro');
    expect(v?.furo).toBe('RB1');
  });

  it('NaN na cota -> número inválido (erro)', () => {
    const p = validarFuros([furo('1', 0, 0, NaN)], fogo);
    const v = p.find((x) => x.codigo === 'numero_invalido');
    expect(v?.nivel).toBe('erro');
    expect(v?.mensagem).toContain('Cota');
    expect(p.some((x) => x.codigo === 'profundidade_nao_positiva')).toBe(false);
  });

  it('concordância: um campo no singular, dois ou três no plural', () => {
    const msg = (f: Furo) => validarFuros([f], fogo).find((x) => x.codigo === 'numero_invalido')?.mensagem;
    expect(msg({ ...furo('1'), cota: NaN })).toBe(
      'Linha 1: Cota não é número válido. Digite apenas números, com vírgula decimal.',
    );
    expect(msg({ ...furo('1'), norte: NaN, leste: NaN })).toBe(
      'Linha 1: Norte e Leste não são números válidos. Digite apenas números, com vírgula decimal.',
    );
    expect(msg({ nome: '1', norte: NaN, leste: NaN, cota: NaN })).toBe(
      'Linha 1: Norte, Leste e Cota não são números válidos. Digite apenas números, com vírgula decimal.',
    );
  });

  it("nome 'X9' -> fora do padrão (aviso)", () => {
    const p = validarFuros([furo('X9')], fogo);
    const v = p.find((x) => x.codigo === 'nome_fora_padrao');
    expect(v?.nivel).toBe('aviso');
    expect(v?.furo).toBe('X9');
  });

  it('furo a 30 m do mais próximo, malha 4 x 4,5 -> isolado (aviso)', () => {
    const f: ParametrosFogo = { ...fogo, malha: { afastamento: 4, espacamento: 4.5 } };
    const p = validarFuros([furo('1'), furo('2', 0, 4), furo('3', 0, 34)], f);
    const iso = p.filter((x) => x.codigo === 'furo_isolado');
    expect(iso).toHaveLength(1);
    expect(iso[0].nivel).toBe('aviso');
    expect(iso[0].linha).toBe(3);
    expect(iso[0].mensagem).toContain('22,5');
  });

  it('o gabarito inteiro não tem problemas', () => {
    expect(validarFuros(gabaritoFuros, fogo)).toEqual([]);
  });
});

describe('validarParametros (inclinação)', () => {
  const com = (producao: number, amortecimento = 0, regularizacao = 0): ParametrosFogo => ({
    ...fogo,
    producao: { ...fogo.producao, inclinacao: producao },
    amortecimento: { ...fogo.amortecimento, inclinacao: amortecimento },
    regularizacao: { inclinacao: regularizacao },
  });

  it('0° e 30° não geram problema', () => {
    expect(validarParametros(com(0))).toEqual([]);
    expect(validarParametros(com(30, 30, 30))).toEqual([]);
  });

  it.each([30.1, 44.9])('%s° gera aviso inclinacao_alta', (v) => {
    const p = validarParametros(com(v));
    expect(p).toHaveLength(1);
    expect(p[0]).toMatchObject({ nivel: 'aviso', codigo: 'inclinacao_alta', linha: 0 });
    expect(p[0].furo).toBeUndefined();
  });

  it('mensagem de aviso cita bloco e valor com vírgula', () => {
    expect(validarParametros(com(35))[0].mensagem).toBe(
      'Inclinação do bloco Produção (35°) acima de 30°. Confira se o valor está correto.',
    );
    expect(validarParametros(com(30.5))[0].mensagem).toContain('(30,5°)');
  });

  it.each([45, -1, NaN, 60])('%s° gera erro inclinacao_invalida', (v) => {
    const p = validarParametros(com(0, v));
    expect(p).toHaveLength(1);
    expect(p[0]).toMatchObject({ nivel: 'erro', codigo: 'inclinacao_invalida', linha: 0 });
  });

  it('mensagem de erro do amortecimento a 45°', () => {
    expect(validarParametros(com(0, 45))[0].mensagem).toBe(
      'A inclinação de Amortecimento (45°) é alta demais. Use um valor entre 0° e 45° (sem incluir 45°).',
    );
    expect(validarParametros(com(60))[0].mensagem).toBe(
      'A inclinação de Produção (60°) é alta demais. Use um valor entre 0° e 45° (sem incluir 45°).',
    );
  });

  it('mensagem de erro da inclinação negativa', () => {
    expect(validarParametros(com(-5))[0].mensagem).toBe(
      'A inclinação de Produção (−5°) não pode ser negativa. Use um valor entre 0° e 45° (sem incluir 45°).',
    );
  });

  it('um problema por bloco com problema, citando Regularização', () => {
    const p = validarParametros(com(35, 50, -2));
    expect(p.map((x) => x.codigo)).toEqual(['inclinacao_alta', 'inclinacao_invalida', 'inclinacao_invalida']);
    expect(p[2].mensagem).toContain('Regularização');
  });

  it('cada problema de inclinação traz o bloco (chave), independente do texto da mensagem', () => {
    const p = validarParametros(com(35, 50, -2));
    expect(p.map((x) => x.bloco)).toEqual(['producao', 'amortecimento', 'regularizacao']);
    expect(validarParametros(com(0, NaN))[0].bloco).toBe('amortecimento');
    expect(validarParametros(com(0, 0, 60))[0].bloco).toBe('regularizacao');
  });

  it('inclinação inválida não gera profundidade_nao_positiva por furo', () => {
    const p = validarFuros(gabaritoFuros, com(60));
    expect(p.some((x) => x.codigo === 'profundidade_nao_positiva')).toBe(false);
  });

  it('com inclinação válida, profundidade_nao_positiva continua valendo', () => {
    const p = validarFuros([furo('RB1', 0, 0, fogo.cotaObjetiva)], com(15, 0, 15));
    expect(p.some((x) => x.codigo === 'profundidade_nao_positiva')).toBe(true);
  });
});

describe('temErroCritico', () => {
  const erro: Problema = { nivel: 'erro', codigo: 'nome_vazio', linha: 1, mensagem: 'x' };
  const aviso: Problema = { nivel: 'aviso', codigo: 'nome_fora_padrao', linha: 1, mensagem: 'x' };
  it('true com algum erro', () => expect(temErroCritico([aviso, erro])).toBe(true));
  it('false só com avisos ou vazio', () => {
    expect(temErroCritico([aviso])).toBe(false);
    expect(temErroCritico([])).toBe(false);
  });
});
