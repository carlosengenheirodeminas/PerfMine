import { describe, expect, it } from 'vitest';
import { novoProjeto } from '../core/projeto';
import type { Projeto } from '../core/tipos';
import { FASES, fasesConcluidas } from './fases';

function projetoCom(mod: (p: Projeto) => void): Projeto {
  const p = novoProjeto();
  mod(p);
  return p;
}

describe('FASES', () => {
  it('lista as cinco fases na ordem', () => {
    expect(FASES.map((f) => [f.numero, f.tela])).toEqual([
      ['1-1', 'dados'], ['1-2', 'furos'], ['1-3', 'mapa'], ['1-4', 'medicao'], ['1-5', 'imprimir'],
    ]);
  });
});

describe('fasesConcluidas', () => {
  it('1-1 Dados: número preenchido e cota objetiva > 0', () => {
    expect(fasesConcluidas(novoProjeto()).dados).toBe(false);
    expect(fasesConcluidas(projetoCom((p) => { p.fogo.numero = '1234'; })).dados).toBe(false);
    expect(fasesConcluidas(projetoCom((p) => { p.fogo.numero = '1234'; p.fogo.cotaObjetiva = 302; })).dados).toBe(true);
  });

  it('1-2 Furos: há furos e nenhum erro crítico', () => {
    expect(fasesConcluidas(novoProjeto()).furos).toBe(false);
    const bom = projetoCom((p) => {
      p.fogo.cotaObjetiva = 302;
      p.furos = [{ nome: '1', norte: 8273100, leste: 600200, cota: 311 }];
    });
    expect(fasesConcluidas(bom).furos).toBe(true);
    const ruim = projetoCom((p) => {
      p.fogo.cotaObjetiva = 302;
      p.furos = [
        { nome: '1', norte: 8273100, leste: 600200, cota: 311 },
        { nome: '1', norte: 8273104, leste: 600200, cota: 311 },
      ];
    });
    expect(fasesConcluidas(ruim).furos).toBe(false);
  });

  it('1-3 Mapa: algum furo com norte e leste finitos', () => {
    expect(fasesConcluidas(novoProjeto()).mapa).toBe(false);
    expect(fasesConcluidas(projetoCom((p) => { p.furos = [{ nome: '1', norte: NaN, leste: 1, cota: 1 }]; })).mapa).toBe(false);
    expect(fasesConcluidas(projetoCom((p) => { p.furos = [{ nome: '1', norte: 1, leste: 1, cota: 1 }]; })).mapa).toBe(true);
  });

  it('1-4 Medição: há furos e nenhum não medido', () => {
    expect(fasesConcluidas(novoProjeto()).medicao).toBe(false);
    const naoMedido = projetoCom((p) => { p.furos = [{ nome: '1', norte: 1, leste: 1, cota: 311 }]; });
    expect(fasesConcluidas(naoMedido).medicao).toBe(false);
    const medido = projetoCom((p) => { p.furos = [{ nome: '1', norte: 1, leste: 1, cota: 311, perf: 10 }]; });
    expect(fasesConcluidas(medido).medicao).toBe(true);
  });

  it('1-5 Imprimir: só quando os dois PDFs foram salvos nesta sessão', () => {
    const p = novoProjeto();
    expect(fasesConcluidas(p).imprimir).toBe(false);
    expect(fasesConcluidas(p, { medicao: true, croqui: false }).imprimir).toBe(false);
    expect(fasesConcluidas(p, { medicao: false, croqui: true }).imprimir).toBe(false);
    expect(fasesConcluidas(p, { medicao: true, croqui: true }).imprimir).toBe(true);
  });
});
