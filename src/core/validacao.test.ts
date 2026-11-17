import { describe, it, expect } from 'vitest';
import gabarito from '../../tests/fixtures/gabarito-fogo-1234.json';
import type { Furo, ParametrosFogo } from './tipos';
import { validarFuros, temErroCritico, type Problema } from './validacao';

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

describe('temErroCritico', () => {
  const erro: Problema = { nivel: 'erro', codigo: 'nome_vazio', linha: 1, mensagem: 'x' };
  const aviso: Problema = { nivel: 'aviso', codigo: 'nome_fora_padrao', linha: 1, mensagem: 'x' };
  it('true com algum erro', () => expect(temErroCritico([aviso, erro])).toBe(true));
  it('false só com avisos ou vazio', () => {
    expect(temErroCritico([aviso])).toBe(false);
    expect(temErroCritico([])).toBe(false);
  });
});
