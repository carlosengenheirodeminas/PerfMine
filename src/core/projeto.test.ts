// @vitest-environment node
import { describe, it, expect, vi, afterEach } from 'vitest';
import gabarito from '../../tests/fixtures/gabarito-fogo-1234.json';
import type { Furo, Projeto } from './tipos';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { novoProjeto, serializarProjeto, lerProjeto, ErroProjeto, EXTENSAO_PROJETO, VERSAO_PROJETO } from './projeto';
import { conferirFuro } from './conferencia';
import { profundidadeObjetiva } from './furos';

const TEXTO_V1 = readFileSync(resolve(process.cwd(), 'tests/fixtures/projeto-v1-com-medicao.perf'), 'utf-8');

function projetoCompleto(): Projeto {
  const p = novoProjeto();
  p.fogo = {
    ...p.fogo,
    numero: String(gabarito.fogo.numero),
    poligono: gabarito.fogo.poligono,
    dataMarcacao: gabarito.fogo.dataMarcacao,
    fusoEpsg: gabarito.fogo.fusoEpsg as Projeto['fogo']['fusoEpsg'],
    cotaObjetiva: gabarito.fogo.cotaObjetiva,
    alturaBanco: gabarito.fogo.alturaBanco,
    malha: gabarito.fogo.malha,
    producao: { ...gabarito.fogo.producao, inclinacao: 15 },
    amortecimento: { ...gabarito.fogo.amortecimento, inclinacao: 0 },
    regularizacao: { inclinacao: 10 },
  };
  p.furos = gabarito.furos.map((f) => ({ nome: String(f.furo), norte: f.norte, leste: f.leste, cota: f.cota }));
  p.furos[0] = { ...p.furos[0], perf: 10.5, desmonte: 10.2 };
  p.furos[1] = { ...p.furos[1], perf: 0, desmonte: null };
  p.poligonoFogo = { automatico: false, vertices: [{ norte: 1, leste: 2 }, { norte: 3, leste: 4 }, { norte: 5, leste: 6 }] };
  p.imagem = {
    caminho: 'C:\\fotos\\fogo1234.jpg',
    tipo: 'foto',
    opacidade: 0.7,
    pontosControle: [
      { px: 10, py: 20, norte: 8273100.5, leste: 500100.25, furo: '1' },
      { px: 300, py: 40, norte: 8273110, leste: 500150 },
      { px: 150, py: 400, norte: 8273050, leste: 500120, furo: '7' },
    ],
  };
  p.croqui = { escalaFonte: 1.25 };
  return p;
}

afterEach(() => vi.useRealTimers());

describe('novoProjeto', () => {
  it('traz os padrões da spec', () => {
    const p = novoProjeto();
    expect(p.versao).toBe(2);
    expect(VERSAO_PROJETO).toBe(2);
    expect(p.fogo.fusoEpsg).toBe(31981);
    expect(p.fogo.tolerancia).toBe(0.5);
    expect(p.fogo.malha).toEqual({ afastamento: 4, espacamento: 4.5 });
    expect(p.fogo.producao).toEqual({ diametroPol: 3.5, subfuracao: 1.0, inclinacao: 0 });
    expect(p.fogo.amortecimento).toEqual({ diametroPol: 3, subfuracao: 0.5, espacamento: 2, inclinacao: 0 });
    expect(p.fogo.regularizacao).toEqual({ inclinacao: 0 });
    expect(p.fogo.alturaBanco).toBe(10);
    expect(p.fogo.cotaObjetiva).toBe(0);
    expect([p.fogo.numero, p.fogo.poligono, p.fogo.litologia, p.fogo.operador, p.fogo.turno]).toEqual(['', '', '', '', '']);
    expect(p.furos).toEqual([]);
    expect(p.poligonoFogo).toEqual({ automatico: true, vertices: [] });
    expect(p.imagem).toBeUndefined();
    expect(p.croqui).toEqual({ escalaFonte: 1 });
  });

  it('dataMarcacao é a data local de hoje, mesmo à noite', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 10, 12, 21, 30)); // 12/11/2026 21h30 local
    expect(novoProjeto().fogo.dataMarcacao).toBe('2026-11-12');
  });

  it('exporta a extensão', () => expect(EXTENSAO_PROJETO).toBe('perf'));
});

describe('ida e volta', () => {
  it('lerProjeto(serializarProjeto(p)) devolve o mesmo projeto', () => {
    const p = projetoCompleto();
    expect(lerProjeto(serializarProjeto(p))).toEqual(p);
  });

  it('projeto novo também faz ida e volta', () => {
    const p = novoProjeto();
    expect(lerProjeto(serializarProjeto(p))).toEqual(p);
  });

  it('célula inválida (NaN) volta como NaN e não é arquivo corrompido', () => {
    const p = projetoCompleto();
    p.furos[2] = { ...p.furos[2], cota: NaN };
    const lido = lerProjeto(serializarProjeto(p));
    expect(Number.isNaN(lido.furos[2].cota)).toBe(true);
    expect(lido.furos[2].nome).toBe(p.furos[2].nome);
  });
});

describe('serializarProjeto', () => {
  it('usa indentação de 2 espaços', () => {
    expect(serializarProjeto(novoProjeto())).toContain('\n  "versao": 2');
  });

  it('não grava valores derivados', () => {
    const texto = serializarProjeto(projetoCompleto());
    expect(texto).not.toContain('"profundidade');
    expect(texto).not.toContain('"tipo": "producao"');
    expect(texto).not.toMatch(/"status"/);
    expect(texto).not.toMatch(/"profundidade"/);
  });

  it('descarta chaves extras (tipo/profundidade/status) de um furo', () => {
    const p = projetoCompleto();
    p.furos[0] = { ...p.furos[0], tipo: 'producao', profundidade: 10.5, status: 'OK' } as Furo;
    const texto = serializarProjeto(p);
    const obj = JSON.parse(texto);
    expect(Object.keys(obj.furos[0]).sort()).toEqual(['cota', 'desmonte', 'leste', 'nome', 'norte', 'perf']);
    expect(texto).not.toContain('"profundidade"');
    expect(texto).not.toContain('"status"');
    expect(texto).not.toMatch(/"tipo": "producao"/);
  });
});

describe('lerProjeto', () => {
  it('versão futura', () => {
    const texto = JSON.stringify({ ...projetoCompleto(), versao: 3 });
    try {
      lerProjeto(texto);
      expect.unreachable();
    } catch (e) {
      expect(e).toBeInstanceOf(ErroProjeto);
      expect((e as ErroProjeto).codigo).toBe('versao_futura');
      expect((e as ErroProjeto).message).toContain('versão mais nova');
    }
  });

  it('versão futura é detectada mesmo com o resto incompatível', () => {
    expect(() => lerProjeto('{"versao": 3, "novo": true}')).toThrow(expect.objectContaining({ codigo: 'versao_futura' }));
  });

  it.each([['JSON quebrado', '{abc'], ['incompleto', '{"versao":1}'], ['não é objeto', '[1,2]'], ['vazio', '']])(
    'corrompido: %s',
    (_n, texto) => {
      try {
        lerProjeto(texto);
        expect.unreachable();
      } catch (e) {
        expect(e).toBeInstanceOf(ErroProjeto);
        expect((e as ErroProjeto).codigo).toBe('corrompido');
        expect((e as ErroProjeto).message).toContain('corrompido');
      }
    },
  );

  it('EPSG fora da lista é corrompido', () => {
    const p = JSON.parse(serializarProjeto(projetoCompleto()));
    p.fogo.fusoEpsg = 4326;
    expect(() => lerProjeto(JSON.stringify(p))).toThrow(expect.objectContaining({ codigo: 'corrompido' }));
  });
});

describe('ErroProjeto', () => {
  it('é Error, instanceof funciona e tem nome', () => {
    const e = new ErroProjeto('corrompido', 'x');
    expect(e).toBeInstanceOf(Error);
    expect(e).toBeInstanceOf(ErroProjeto);
    expect(e.name).toBe('ErroProjeto');
    expect(e.codigo).toBe('corrompido');
    expect(e.message).toBe('x');
  });
});

describe('serializarProjeto com valor inválido', () => {
  it('campo do fogo inválido gera ErroProjeto "invalido" nomeando o campo', () => {
    const p = projetoCompleto();
    p.fogo.cotaObjetiva = NaN;
    try {
      serializarProjeto(p);
      expect.unreachable();
    } catch (e) {
      expect(e).toBeInstanceOf(ErroProjeto);
      expect((e as ErroProjeto).codigo).toBe('invalido');
      expect((e as ErroProjeto).message).toContain('Cota objetiva');
    }
  });

  it('medição inválida de um furo nomeia o furo, a linha e o campo', () => {
    const p = projetoCompleto();
    p.furos[2] = { ...p.furos[2], perf: Infinity };
    try {
      serializarProjeto(p);
      expect.unreachable();
    } catch (e) {
      expect(e).toBeInstanceOf(ErroProjeto);
      expect((e as ErroProjeto).codigo).toBe('invalido');
      expect((e as ErroProjeto).message).toContain(`furo ${p.furos[2].nome} (linha 3)`);
      expect((e as ErroProjeto).message).toContain('Perf.');
    }
  });

  it('outro campo cai na mensagem genérica com o caminho', () => {
    const p = projetoCompleto();
    p.croqui.escalaFonte = NaN;
    expect(() => serializarProjeto(p)).toThrow(/croqui\.escalaFonte/);
  });
});

describe('versão 2 e migração da versão 1', () => {
  it('ida e volta com inclinações 15 / 0 / 10 sem perda', () => {
    const p = projetoCompleto();
    const volta = lerProjeto(serializarProjeto(p));
    expect(volta).toEqual(p);
    expect([volta.fogo.producao.inclinacao, volta.fogo.amortecimento.inclinacao, volta.fogo.regularizacao.inclinacao]).toEqual([15, 0, 10]);
  });

  it('lê a versão 1: inclinação 0 nos três blocos, versão 2, furos e medições iguais', () => {
    const v1 = JSON.parse(TEXTO_V1);
    const p = lerProjeto(TEXTO_V1);
    expect(p.versao).toBe(2);
    expect(p.fogo.producao.inclinacao).toBe(0);
    expect(p.fogo.amortecimento.inclinacao).toBe(0);
    expect(p.fogo.regularizacao).toEqual({ inclinacao: 0 });
    expect(p.furos).toEqual(v1.furos);
    expect(p.furos[1].perf).toBe(0);
    expect(p.furos[1].desmonte).toBeNull();
    expect(p.fogo.producao.diametroPol).toBe(v1.fogo.producao.diametroPol);
  });

  it('serializar um projeto lido da versão 1 grava versao 2', () => {
    expect(serializarProjeto(lerProjeto(TEXTO_V1))).toContain('"versao": 2');
  });

  it('status da conferência do arquivo v1 não muda após a migração', () => {
    const p = lerProjeto(TEXTO_V1);
    const status = p.furos.map((f) => conferirFuro(profundidadeObjetiva(f, p.fogo), f.perf, f.desmonte, p.fogo.tolerancia).status);
    expect(status).toEqual(['ok', 'nao_perfurado', 'fechado']);
  });

  it('versão 3 dá versao_futura', () => {
    try {
      lerProjeto(JSON.stringify({ versao: 3 }));
      expect.unreachable();
    } catch (e) {
      expect(e).toBeInstanceOf(ErroProjeto);
      expect((e as ErroProjeto).codigo).toBe('versao_futura');
    }
  });

  it('serializar com inclinação inválida (NaN) nomeia o campo', () => {
    const p = projetoCompleto();
    p.fogo.regularizacao.inclinacao = NaN;
    expect(() => serializarProjeto(p)).toThrow(/Inclinação \(regularização\)/);
  });
});
