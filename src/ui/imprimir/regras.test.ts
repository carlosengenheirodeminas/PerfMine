import { describe, expect, it } from 'vitest';
import {
  ESCALA_FONTE_MAX,
  ESCALA_FONTE_MIN,
  classificarErros,
  escalaFonteEfetiva,
  nomeSugeridoPdf,
  passoEscalaFonte,
  percentualFonte,
  textoSobreposicao,
} from './regras';

describe('passoEscalaFonte', () => {
  it('anda de 0,1 em 0,1 sem erro de ponto flutuante', () => {
    expect(passoEscalaFonte(1, 1)).toBe(1.1);
    expect(passoEscalaFonte(1.1, 1)).toBe(1.2);
    expect(passoEscalaFonte(0.8, 1)).toBe(0.9);
    expect(passoEscalaFonte(1, -1)).toBe(0.9);
    expect(passoEscalaFonte(0.9, -1)).toBe(0.8);
  });
  it('trava nos limites 0,7 e 1,5', () => {
    expect(ESCALA_FONTE_MIN).toBe(0.7);
    expect(ESCALA_FONTE_MAX).toBe(1.5);
    expect(passoEscalaFonte(0.7, -1)).toBe(0.7);
    expect(passoEscalaFonte(1.5, 1)).toBe(1.5);
    expect(passoEscalaFonte(0.2, 1)).toBe(0.7);
    expect(passoEscalaFonte(9, -1)).toBe(1.5);
  });
  it('mostra o valor em porcentagem inteira', () => {
    expect(percentualFonte(1)).toBe('100%');
    expect(percentualFonte(0.7)).toBe('70%');
    expect(percentualFonte(1.1)).toBe('110%');
  });
});

describe('textoSobreposicao', () => {
  it('singular e plural; nada quando é zero', () => {
    expect(textoSobreposicao(0)).toBeNull();
    expect(textoSobreposicao(1)).toBe('1 rótulo sobreposto — experimente A3 ou diminuir a fonte');
    expect(textoSobreposicao(3)).toBe('3 rótulos sobrepostos — experimente A3 ou diminuir a fonte');
  });
});

describe('nomeSugeridoPdf', () => {
  it('usa o número do fogo', () => {
    expect(nomeSugeridoPdf('1234', 'medicao')).toBe('Fogo_1234_Medicao.pdf');
    expect(nomeSugeridoPdf(' 1234 ', 'croqui')).toBe('Fogo_1234_Croqui.pdf');
  });
  it('troca caracteres proibidos em nome de arquivo e aceita número vazio', () => {
    expect(nomeSugeridoPdf('12/34:A', 'croqui')).toBe('Fogo_12_34_A_Croqui.pdf');
    expect(nomeSugeridoPdf('', 'medicao')).toBe('Fogo_Medicao.pdf');
  });
});

describe('classificarErros', () => {
  const erro = (extra: object) => ({ nivel: 'erro' as const, codigo: 'nome_vazio' as const, linha: 1, mensagem: 'x', ...extra });
  it('erro de furo vai para a fase 1-2; erro de parâmetro (bloco) para a 1-1', () => {
    expect(classificarErros([])).toEqual({ furos: false, dados: false });
    expect(classificarErros([erro({})])).toEqual({ furos: true, dados: false });
    expect(classificarErros([erro({ codigo: 'inclinacao_invalida', linha: 0, bloco: 'producao' })])).toEqual({ furos: false, dados: true });
    expect(classificarErros([erro({}), erro({ linha: 0, bloco: 'amortecimento' })])).toEqual({ furos: true, dados: true });
  });
  it('avisos não contam', () => {
    expect(classificarErros([erro({ nivel: 'aviso' })])).toEqual({ furos: false, dados: false });
  });
});

describe('escalaFonteEfetiva', () => {
  it('limita a [0,7; 1,5] e trata zero, negativo e não finito como 1', () => {
    expect(escalaFonteEfetiva(0)).toBe(1);
    expect(escalaFonteEfetiva(-2)).toBe(1);
    expect(escalaFonteEfetiva(NaN)).toBe(1);
    expect(escalaFonteEfetiva(Infinity)).toBe(1);
    expect(escalaFonteEfetiva(2.0)).toBe(1.5);
    expect(escalaFonteEfetiva(0.65)).toBe(0.7);
    expect(escalaFonteEfetiva(0.3)).toBe(0.7);
    expect(escalaFonteEfetiva(1.1)).toBe(1.1);
    expect(escalaFonteEfetiva(1)).toBe(1);
  });
});
