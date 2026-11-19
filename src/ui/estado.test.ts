import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import gabarito from '../../tests/fixtures/gabarito-fogo-1234.json';
import { novoProjeto } from '../core/projeto';
import type { Furo } from '../core/tipos';
import { calcularTudo, useCalculos, useEstado } from './estado';

const furosGabarito: Furo[] = gabarito.furos.map((f) => ({
  nome: String(f.furo), norte: f.norte, leste: f.leste, cota: f.cota,
}));

function fogoDoGabarito() {
  const p = novoProjeto();
  p.fogo.cotaObjetiva = gabarito.fogo.cotaObjetiva;
  p.fogo.alturaBanco = gabarito.fogo.alturaBanco;
  p.fogo.malha = gabarito.fogo.malha;
  p.fogo.producao = { ...gabarito.fogo.producao, inclinacao: 0 };
  p.fogo.amortecimento = { ...gabarito.fogo.amortecimento, inclinacao: 0 };
  p.furos = furosGabarito;
  return p;
}

beforeEach(() => {
  useEstado.setState({ projeto: novoProjeto(), caminho: null, alterado: false, tela: 'inicio', mudo: false, tema: 'claro', pdfsSalvos: { medicao: false, croqui: false } });
});

describe('estado do app', () => {
  it('alternarTema troca claro e escuro sem marcar alterado', () => {
    useEstado.getState().alternarTema();
    expect(useEstado.getState().tema).toBe('escuro');
    useEstado.getState().alternarTema();
    expect(useEstado.getState().tema).toBe('claro');
    expect(useEstado.getState().alterado).toBe(false);
  });

  it('começa limpo', () => {
    const e = useEstado.getState();
    expect(e.alterado).toBe(false);
    expect(e.caminho).toBeNull();
    expect(e.tela).toBe('inicio');
  });

  it('definirFuros marca alterado', () => {
    useEstado.getState().definirFuros([{ nome: '1', norte: 1, leste: 2, cota: 3 }]);
    expect(useEstado.getState().alterado).toBe(true);
    expect(useEstado.getState().projeto.furos).toHaveLength(1);
  });

  it('atualizarMedicaoIndice altera só o furo da posição pedida, mesmo com nomes repetidos', () => {
    useEstado.getState().definirFuros([
      { nome: 'E1', norte: 1, leste: 2, cota: 3 },
      { nome: 'E1', norte: 1, leste: 2, cota: 3 },
    ]);
    useEstado.getState().atualizarMedicaoIndice(1, 'perf', 10.5);
    const [a, b] = useEstado.getState().projeto.furos;
    expect(a.perf).toBeUndefined();
    expect(b.perf).toBe(10.5);
    expect(useEstado.getState().alterado).toBe(true);
  });

  it('carregar e marcarSalvo limpam alterado', () => {
    useEstado.getState().atualizarFogo({ numero: '9' });
    expect(useEstado.getState().alterado).toBe(true);
    useEstado.getState().marcarSalvo('C:\\a.perf');
    expect(useEstado.getState().alterado).toBe(false);
    expect(useEstado.getState().caminho).toBe('C:\\a.perf');
    useEstado.getState().atualizarFogo({ numero: '10' });
    useEstado.getState().carregar(novoProjeto(), 'C:\\b.perf');
    expect(useEstado.getState().alterado).toBe(false);
    expect(useEstado.getState().caminho).toBe('C:\\b.perf');
  });

  it('novo reinicia o projeto', () => {
    useEstado.getState().atualizarFogo({ numero: '9' });
    useEstado.getState().marcarSalvo('C:\\a.perf');
    useEstado.getState().novo();
    const e = useEstado.getState();
    expect(e.projeto.fogo.numero).toBe('');
    expect(e.caminho).toBeNull();
    expect(e.alterado).toBe(false);
  });

  it('irPara muda a tela sem marcar alterado', () => {
    useEstado.getState().irPara('furos');
    expect(useEstado.getState().tela).toBe('furos');
    expect(useEstado.getState().alterado).toBe(false);
  });
});

describe('useCalculos', () => {
  it('com os furos do gabarito retorna 34 furos', () => {
    useEstado.setState({ projeto: fogoDoGabarito() });
    const { result } = renderHook(() => useCalculos());
    expect(result.current.totais.totalFuros).toBe(34);
    expect(result.current.tipos).toHaveLength(34);
    expect(result.current.profundidades).toHaveLength(34);
    expect(result.current.conferencia).toHaveLength(34);
    expect(result.current.poligono.length).toBeGreaterThan(2);
  });

  it('o polígono automático ignora furo com norte NaN', () => {
    const p = fogoDoGabarito();
    useEstado.setState({ projeto: p });
    const esperado = renderHook(() => useCalculos()).result.current.poligono;
    act(() => {
      useEstado.setState({
        projeto: { ...p, furos: [...p.furos, { nome: '99', norte: NaN, leste: 600000, cota: 300 }] },
      });
    });
    const { result } = renderHook(() => useCalculos());
    expect(result.current.poligono).toEqual(esperado);
    expect(result.current.poligono.every((v) => Number.isFinite(v.norte) && Number.isFinite(v.leste))).toBe(true);
  });

  it('com polígono manual usa os vértices gravados', () => {
    const p = fogoDoGabarito();
    const vertices = [{ norte: 1, leste: 1 }, { norte: 2, leste: 2 }, { norte: 1, leste: 3 }];
    useEstado.setState({ projeto: { ...p, poligonoFogo: { automatico: false, vertices } } });
    const { result } = renderHook(() => useCalculos());
    expect(result.current.poligono).toEqual(vertices);
  });
});

describe('calcularTudo com inclinação', () => {
  it('expõe alturas (verticais, arredondadas) e comprimentos', () => {
    const p = fogoDoGabarito();
    p.fogo.producao.inclinacao = 15;
    const c = calcularTudo(p);
    expect(c.alturas).toHaveLength(34);
    expect(c.alturas[0]).toBe(10.9);
    expect(c.profundidades[0]).toBe(11.2);
  });

  it('inclui os problemas dos parâmetros (linha 0) junto com os dos furos', () => {
    const p = fogoDoGabarito();
    p.fogo.amortecimento.inclinacao = -1;
    const c = calcularTudo(p);
    const inv = c.problemas.find((x) => x.codigo === 'inclinacao_invalida');
    expect(inv?.linha).toBe(0);
    expect(c.totais.perfuracaoTotalM).toBeNaN();
  });
});

describe('tema inicial do estado', () => {
  afterEach(() => localStorage.clear());

  it('nasce igual à cópia gravada (escuro), para não clarear na abertura', async () => {
    localStorage.setItem('perfmine.tema', 'escuro');
    vi.resetModules();
    const { useEstado: novo } = await import('./estado');
    expect(novo.getState().tema).toBe('escuro');
  });
});

describe('PDFs salvos (estado de sessão, fase 1-5)', () => {
  it('marcarPdfSalvo marca um de cada vez e não altera o projeto', () => {
    const antes = useEstado.getState().projeto;
    useEstado.getState().marcarPdfSalvo('medicao');
    expect(useEstado.getState().pdfsSalvos).toEqual({ medicao: true, croqui: false });
    useEstado.getState().marcarPdfSalvo('croqui');
    expect(useEstado.getState().pdfsSalvos).toEqual({ medicao: true, croqui: true });
    expect(useEstado.getState().projeto).toBe(antes);
    expect(useEstado.getState().alterado).toBe(false);
  });

  it('zera ao Novo, ao Abrir e quando o projeto muda depois de salvar', () => {
    const marcar = () => {
      useEstado.getState().marcarPdfSalvo('medicao');
      useEstado.getState().marcarPdfSalvo('croqui');
    };
    const zerado = { medicao: false, croqui: false };
    marcar();
    useEstado.getState().novo();
    expect(useEstado.getState().pdfsSalvos).toEqual(zerado);
    marcar();
    useEstado.getState().carregar(novoProjeto(), 'C:/x.perf');
    expect(useEstado.getState().pdfsSalvos).toEqual(zerado);
    marcar();
    useEstado.getState().atualizarFogo({ numero: '9' });
    expect(useEstado.getState().pdfsSalvos).toEqual(zerado);
    marcar();
    useEstado.getState().atualizarEscalaFonte(1.1);
    expect(useEstado.getState().pdfsSalvos).toEqual(zerado);
  });

  it('atualizarEscalaFonte grava em croqui.escalaFonte e marca alterado', () => {
    useEstado.getState().atualizarEscalaFonte(0.9);
    expect(useEstado.getState().projeto.croqui.escalaFonte).toBe(0.9);
    expect(useEstado.getState().alterado).toBe(true);
  });
});
