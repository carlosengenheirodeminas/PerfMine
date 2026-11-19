import { describe, expect, it } from 'vitest';
import type { Furo } from '../../core/tipos';
import { ESTILO_PADRAO, estiloComEscala } from './estiloCroqui';
import filaCadu from '../../../tests/fixtures/fila-21-furos.json';
import malhaPeDeGalinha from '../../../tests/fixtures/malha-4x6-60furos.json';
import { profundidadeObjetiva } from '../../core/furos';
import { calcularQuadro, layoutDoCroqui } from './quadro';
import { folgaPadrao, poligonoAutomatico } from '../../geo/poligono';
import { fogoGabarito, furosGabarito, profundidadesGabarito } from './gabaritoParaTeste';
import { contarSobreposicoes, posicionarFurosMm, posicionarRotulos } from './rotulos';
import type { Rotulo } from './rotulos';

const doisFuros = (distanciaM: number): Furo[] => [
  { nome: '1', norte: 8273100, leste: 600200, cota: 311 },
  { nome: '2', norte: 8273100, leste: 600200 + distanciaM, cota: 311 },
];

const malhaCompacta = (): Furo[] =>
  Array.from({ length: 9 }, (_, i) => ({
    nome: String(i + 1),
    norte: 8273100 + Math.floor(i / 3) * 0.5,
    leste: 600200 + (i % 3) * 0.5,
    cota: 311,
  }));

function sobreposicoes(furos: Furo[], escala: number) {
  const rotulos = posicionarRotulos(furos, furos.map(() => 10.9), escala, ESTILO_PADRAO);
  return contarSobreposicoes(rotulos, posicionarFurosMm(furos, escala), ESTILO_PADRAO.raioSimboloMm);
}

describe('posicionarRotulos', () => {
  it('gera um rótulo de nome e um de profundidade por furo do gabarito a 1:500 (68)', () => {
    const rotulos = posicionarRotulos(furosGabarito, profundidadesGabarito, 500, ESTILO_PADRAO);
    expect(rotulos).toHaveLength(68);
    expect(rotulos.filter((r) => r.texto === '10,9').length).toBeGreaterThan(0);
  });

  it('profundidade NaN (inclinação inválida) escreve "—" no rótulo, nunca "NaN"', () => {
    const rotulos = posicionarRotulos(doisFuros(4), [NaN, 10.9], 500, ESTILO_PADRAO);
    expect(rotulos.some((r) => r.texto.includes('NaN'))).toBe(false);
    const prof1 = rotulos.find((r) => r.indice === 0 && r.tipo === 'prof');
    expect(prof1?.texto).toBe('—');
    expect(rotulos.find((r) => r.indice === 1 && r.tipo === 'prof')?.texto).toBe('10,9');
  });

  it('o nome fica acima do símbolo e a profundidade abaixo', () => {
    const [nome, prof] = posicionarRotulos([doisFuros(4)[0]], [10.9], 500, ESTILO_PADRAO);
    expect(nome.texto).toBe('1');
    expect(prof.texto).toBe('10,9');
    expect(nome.caixaMm.y + nome.caixaMm.h).toBeLessThan(prof.caixaMm.y);
  });

  it('furo sem coordenada válida não ganha rótulo', () => {
    const furos: Furo[] = [...doisFuros(4), { nome: '3', norte: NaN, leste: 1, cota: 1 }];
    expect(posicionarRotulos(furos, [1, 2, 3], 500, ESTILO_PADRAO)).toHaveLength(4);
  });
});

describe('contarSobreposicoes', () => {
  it('é 0 para dois furos a 4 m de distância a 1:250', () => {
    expect(sobreposicoes(doisFuros(4), 250)).toBe(0);
  });

  it('um rótulo nunca conta contra o próprio furo', () => {
    const furos = [doisFuros(4)[0]];
    // afastamento negativo faria a caixa invadir o próprio símbolo
    const estilo = { fonteNomePt: 8, fonteProfPt: 7, raioSimboloMm: 1.2, afastamentoRotuloMm: -1 };
    const rotulos = posicionarRotulos(furos, [10.9], 250, estilo);
    expect(contarSobreposicoes(rotulos, posicionarFurosMm(furos, 250), estilo.raioSimboloMm)).toBe(0);
  });
});

describe('estiloComEscala', () => {
  it('multiplica fontes e afastamento, mas não o raio do símbolo', () => {
    const e = estiloComEscala(ESTILO_PADRAO, 1.5);
    expect(e.fonteNomePt).toBeCloseTo(ESTILO_PADRAO.fonteNomePt * 1.5);
    expect(e.fonteProfPt).toBeCloseTo(ESTILO_PADRAO.fonteProfPt * 1.5);
    expect(e.afastamentoRotuloMm).toBeCloseTo(ESTILO_PADRAO.afastamentoRotuloMm * 1.5);
    expect(e.raioSimboloMm).toBe(ESTILO_PADRAO.raioSimboloMm);
  });
});

describe('Rotulo: tipo e índice do furo', () => {
  it('cada rótulo diz se é nome ou profundidade e a qual furo (índice) pertence', () => {
    const rotulos = posicionarRotulos(doisFuros(4), [10.9, 8.2], 500, ESTILO_PADRAO);
    expect(rotulos.map((r) => [r.tipo, r.indice])).toEqual([
      ['nome', 0],
      ['prof', 0],
      ['nome', 1],
      ['prof', 1],
    ]);
  });

  it('furos com o mesmo nome não se anulam: o rótulo só ignora o furo de mesmo índice', () => {
    const caixaMm = { x: 9, y: 9, w: 2, h: 2 };
    const rotulo = { furo: '1', indice: 0, tipo: 'nome' as const, texto: '1', caixaMm };
    const furosMm = [
      { furo: '1', indice: 0, x: 10, y: 10 },
      { furo: '1', indice: 1, x: 10, y: 10 },
    ];
    // só o símbolo do furo de índice 1 conta (o do próprio rótulo é ignorado)
    expect(contarSobreposicoes([rotulo], furosMm, 1.2)).toBe(1);
  });
});

// ---- Tarefa 14b: posicionamento inteligente ----

/** Fogo do Cadu: cota objetiva 759 e subfuração 1,0 dão profundidades de 2 dígitos nos exemplos reais. */
const fogoExemplos = { ...fogoGabarito, cotaObjetiva: 759, producao: { ...fogoGabarito.producao, subfuracao: 1.0 } };
const furosDe = (fx: { furos: Furo[] }): Furo[] => fx.furos;
const profundidadesDe = (furos: Furo[]) => furos.map((f) => profundidadeObjetiva(f, fogoExemplos));

const malhaRetangular = (colunas: number, linhas: number): Furo[] =>
  Array.from({ length: colunas * linhas }, (_, i) => ({
    nome: String(i + 1),
    norte: 8273100 + Math.floor(i / colunas) * 4,
    leste: 600200 + (i % colunas) * 4.5,
    cota: 770,
  }));

function contar(furos: Furo[], profs: number[], escala: number) {
  const rotulos = posicionarRotulos(furos, profs, escala, ESTILO_PADRAO);
  return contarSobreposicoes(rotulos, posicionarFurosMm(furos, escala), ESTILO_PADRAO.raioSimboloMm);
}

/** Distância da caixa ao centro do furo, menos o raio do símbolo (borda a borda). */
function distanciaBordaMm(r: Rotulo, c: { x: number; y: number }, raio: number) {
  const dx = Math.max(r.caixaMm.x - c.x, 0, c.x - (r.caixaMm.x + r.caixaMm.w));
  const dy = Math.max(r.caixaMm.y - c.y, 0, c.y - (r.caixaMm.y + r.caixaMm.h));
  return Math.hypot(dx, dy) - raio;
}

/** Anti-objetivo da spec: nenhum rótulo longe do seu furo (a ponto de parecer de outro). */
function expectJuntoDoFuro(furos: Furo[], rotulos: Rotulo[], escala: number) {
  const mm = posicionarFurosMm(furos, escala);
  for (const r of rotulos) {
    const lado = Math.max(r.caixaMm.w, r.caixaMm.h);
    const d = distanciaBordaMm(r, mm.find((m) => m.indice === r.indice)!, ESTILO_PADRAO.raioSimboloMm);
    expect(d).toBeLessThanOrEqual(2 * ESTILO_PADRAO.afastamentoRotuloMm + lado);
  }
}

describe('posicionamento sem sobreposição (Tarefa 14b)', () => {
  it('fila do Cadu (21 furos a ~3 m, quase norte-sul) a 1:500: 0 sobreposições e rótulos junto dos furos', () => {
    const furos = furosDe(filaCadu);
    expect(furos).toHaveLength(21);
    const profs = profundidadesDe(furos);
    const escala = 500;
    const rotulos = posicionarRotulos(furos, profs, escala, ESTILO_PADRAO);
    const mm = posicionarFurosMm(furos, escala);
    expect(contarSobreposicoes(rotulos, mm, ESTILO_PADRAO.raioSimboloMm)).toBe(0);
    expectJuntoDoFuro(furos, rotulos, escala);
  });

  it('malha em pé de galinha 4 x 6 m (60 furos) na escala que o layout escolhe para A4: 0 sobreposições', () => {
    const furos = furosDe(malhaPeDeGalinha);
    expect(furos).toHaveLength(60);
    const { escala } = layoutDoCroqui(furos, [], 'A4');
    const profs = profundidadesDe(furos);
    expect(contar(furos, profs, escala)).toBe(0);
    expectJuntoDoFuro(furos, posicionarRotulos(furos, profs, escala, ESTILO_PADRAO), escala);
  });

  it('gabarito na escala que o layout escolhe para A4 (1:200): 0 sobreposições, com a folha', () => {
    const poligono = poligonoAutomatico(furosGabarito, folgaPadrao(fogoGabarito.malha));
    const { escala, areaUtilMm } = layoutDoCroqui(furosGabarito, poligono, 'A4');
    const { dx, dy } = calcularQuadro(furosGabarito, poligono, escala, areaUtilMm);
    const area = { largura: areaUtilMm.largura, altura: areaUtilMm.altura, x: -dx, y: -dy };
    const rotulos = posicionarRotulos(furosGabarito, profundidadesGabarito, escala, ESTILO_PADRAO, area);
    expect(escala).toBe(200);
    expect(contarSobreposicoes(rotulos, posicionarFurosMm(furosGabarito, escala), ESTILO_PADRAO.raioSimboloMm)).toBe(0);
    expectJuntoDoFuro(furosGabarito, rotulos, escala);
  });

  it('gabarito a 1:500 com o estilo inicial (8/7 pt, raio 1,2 mm): 0 sobreposições com a métrica real da Helvetica (a estimativa antiga de 0,6 do corpo por letra dava 3)', () => {
    // O furo 20 e o A2 ficam a 4,3 mm. Valor exato para pegar piora; se melhorar, atualize.
    const inicial = { fonteNomePt: 8, fonteProfPt: 7, raioSimboloMm: 1.2, afastamentoRotuloMm: 0.8 };
    const rotulos = posicionarRotulos(furosGabarito, profundidadesGabarito, 500, inicial);
    expect(contarSobreposicoes(rotulos, posicionarFurosMm(furosGabarito, 500), inicial.raioSimboloMm)).toBe(0);
  });

  it('malha 4 x 4,5 m de 100 furos a 1:500: 0 sobreposições', () => {
    const furos = malhaRetangular(10, 10);
    const profs = profundidadesDe(furos);
    expect(contar(furos, profs, 500)).toBe(0);
    expectJuntoDoFuro(furos, posicionarRotulos(furos, profs, 500, ESTILO_PADRAO), 500);
  });

  it('caso impossível (nuvem 3 x 3 a 0,5 m, 1:1000) continua com sobreposição, mas devolve um par de rótulos por furo', () => {
    const furos = malhaCompacta();
    // cada furo tem um par (2 caixas) ou, na linha única, uma caixa só "nome profundidade"; todos os furos ganham rótulo
    const rotulos = posicionarRotulos(furos, furos.map(() => 10.9), 1000, ESTILO_PADRAO);
    expect(new Set(rotulos.map((r) => r.indice)).size).toBe(furos.length);
    expect(rotulos.filter((r) => r.tipo === 'prof').length + rotulos.filter((r) => r.texto.includes(' ')).length).toBe(furos.length);
    expect(rotulos).toHaveLength(14); // medido com o ESTILO_PADRAO calibrado (8,5/8,5 pt): 5 pares + 4 linhas únicas
    expect(sobreposicoes(furos, 1000)).toBeGreaterThan(0);
  });

  it('dois furos a 0,5 m a 1:1000: os rótulos vão para fora e não se cruzam', () => {
    expect(sobreposicoes(doisFuros(0.5), 1000)).toBe(0);
  });

  it('é determinístico: duas chamadas com a mesma entrada dão o mesmo resultado', () => {
    const furos = furosDe(filaCadu);
    const profs = profundidadesDe(furos);
    expect(posicionarRotulos(furos, profs, 500, ESTILO_PADRAO)).toEqual(posicionarRotulos(furos, profs, 500, ESTILO_PADRAO));
  });

  it('1.500 furos (malha 4 x 4,5 m) terminam em menos de 1 s', () => {
    const furos = malhaRetangular(30, 50);
    const profs = profundidadesDe(furos);
    const t0 = performance.now();
    const rotulos = posicionarRotulos(furos, profs, 500, ESTILO_PADRAO);
    const ms = performance.now() - t0;
    expect(rotulos.length).toBeGreaterThanOrEqual(1500);
    expect(ms).toBeLessThan(1000);
  });

  it('com areaMm, nenhuma caixa sai da área quando há candidata que caiba', () => {
    // dois furos nas pontas de uma área folgada: o padrão (nome acima) sairia pelo topo do furo mais ao norte
    const furos = doisFuros(8);
    const escala = 500;
    const areaMm = { largura: 40, altura: 12 };
    // sem deslocamento informado, a área é centralizada na extensão dos furos (altura 0 -> y centro = 6)
    const rotulos = posicionarRotulos(furos, [10.9, 10.9], escala, ESTILO_PADRAO, areaMm);
    const mm = posicionarFurosMm(furos, escala);
    const xs = mm.map((m) => m.x);
    const largura = Math.max(...xs) - Math.min(...xs);
    const x0 = -((areaMm.largura - largura) / 2 - Math.min(...xs));
    const y0 = -(areaMm.altura / 2 - mm[0].y);
    for (const r of rotulos) {
      expect(r.caixaMm.x).toBeGreaterThanOrEqual(x0);
      expect(r.caixaMm.y).toBeGreaterThanOrEqual(y0);
      expect(r.caixaMm.x + r.caixaMm.w).toBeLessThanOrEqual(x0 + areaMm.largura);
      expect(r.caixaMm.y + r.caixaMm.h).toBeLessThanOrEqual(y0 + areaMm.altura);
    }
  });

  it('com areaMm justa em cima, o rótulo do furo no topo vai para o lado em vez de sair da folha', () => {
    const furos: Furo[] = [{ nome: '1', norte: 8273100, leste: 600200, cota: 311 }];
    const areaMm = { largura: 30, altura: 6, x: -15, y: -3 }; // furo no centro; sem espaço acima nem abaixo para o par empilhado
    const [nome] = posicionarRotulos(furos, [10.9], 500, ESTILO_PADRAO, areaMm);
    expect(nome.caixaMm.y).toBeGreaterThanOrEqual(-3);
    expect(nome.caixaMm.y + nome.caixaMm.h).toBeLessThanOrEqual(3);
  });
});
