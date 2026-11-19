import { describe, it, expect } from 'vitest';
import * as XLSX from 'xlsx';
import gabarito from '../../tests/fixtures/gabarito-fogo-1234.json';
import { importarArquivo, importarTexto, lerNumeroBR, mensagemNumeroAmbiguo, numeroAmbiguo } from './importacao';

describe('lerNumeroBR', () => {
  it.each([
    ['8273100,50', 8273100.5],
    ['8.273.100,50', 8273100.5],
    ['8273100.50', 8273100.5],
    ['8,273,100.50', 8273100.5],
    ['311,45', 311.45],
    [' 312 ', 312],
    ['-1,5', -1.5],
    ['−1,5', -1.5],
    ['8 273 100,50', 8273100.5],
  ])('%s -> %s', (entrada, esperado) => {
    expect(lerNumeroBR(entrada)).toBe(esperado);
  });

  it.each([[''], ['abc'], ['1,2,3']])('%s -> null', (entrada) => {
    expect(lerNumeroBR(entrada)).toBeNull();
  });

  it.each([
    ['1.250,00', 1250],
    ['1250', 1250],
    ['311.45', 311.45],
    ['8273100.500', 8273100.5],
    ['12.5', 12.5],
    ['1.2500', 1.25],
    ['1.250.000', 1250000],
  ])('%s continua aceito -> %s', (entrada, esperado) => {
    expect(numeroAmbiguo(entrada)).toBe(false);
    expect(lerNumeroBR(entrada)).toBe(esperado);
  });

  it.each([['1.250'], ['1.025'], ['-2.500'], ['−2.500'], ['+999.999'], [' 1.250 ']])('%s é ambíguo e recusado', (entrada) => {
    expect(numeroAmbiguo(entrada)).toBe(true);
    expect(lerNumeroBR(entrada)).toBeNull();
  });

  it('a mensagem traz o texto digitado e as duas leituras possíveis', () => {
    expect(mensagemNumeroAmbiguo('1.250')).toBe('"1.250" é ambíguo: escreva 1250 ou 1,25.');
    expect(mensagemNumeroAmbiguo('1.025')).toBe('"1.025" é ambíguo: escreva 1025 ou 1,025.');
    expect(mensagemNumeroAmbiguo('-2.500')).toBe('"-2.500" é ambíguo: escreva -2500 ou -2,5.');
  });
});

describe('importarTexto', () => {
  it('cola do Excel com cabeçalho e linha em branco', () => {
    const r = importarTexto(
      'Furo\tNorte\tLeste\tCota\n1\t8273100,0\t600200,0\t311,85\n\nrc1 \t8273116\t600204,5\t313,6\n',
    );
    expect(r.furos.map((f) => f.nome)).toEqual(['1', 'RC1']);
    expect(r.furos[0].cota).toBe(311.85);
    expect(r.ignoradas).toEqual([1]);
  });

  it('CSV com ponto e vírgula', () => {
    const r = importarTexto('1;8273100,5;600200;311,85');
    expect(r.furos[0].norte).toBe(8273100.5);
  });

  it('importa linha com cota ilegível como NaN', () => {
    const r = importarTexto('1;8273100,5;600200;31x,5');
    expect(r.furos).toHaveLength(1);
    expect(r.furos[0].cota).toBeNaN();
    expect(r.ambiguos).toEqual([]);
  });

  it('número ambíguo ("1.250") entra como NaN e vem listado com a linha e o texto', () => {
    const r = importarTexto('1;8273100,5;600200;311,85\n2;8273104,5;600200;1.250');
    expect(r.furos).toHaveLength(2);
    expect(r.furos[1].cota).toBeNaN();
    expect(r.ambiguos).toEqual([{ linha: 2, texto: '1.250' }]);
  });

  it('XLSX: texto "1.250" é ambíguo; número 1250 não muda', async () => {
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.aoa_to_sheet([['Furo', 'Norte', 'Leste', 'Cota'], ['1', 8273100.5, 600200, '1.250'], ['2', 8273104.5, 600200, 1250]]),
      'P',
    );
    const r = await importarArquivo('x.xlsx', XLSX.write(wb, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer);
    expect(r.furos[0].cota).toBeNaN();
    expect(r.furos[1].cota).toBe(1250);
    expect(r.ambiguos).toEqual([{ linha: 2, texto: '1.250' }]);
  });
});

describe('colunas pelo título do cabeçalho', () => {
  const alvo = gabarito.furos.slice(0, 3);
  const aoaNumerado = [
    ['#', 'Furo', 'Norte (m)', 'Leste (m)', 'Cota (m)'],
    ...alvo.map((f, i) => [i + 1, 'F-' + String(i + 1).padStart(2, '0'), f.norte, f.leste, f.cota]),
  ];
  const esperado = alvo.map((f, i) => ({
    nome: 'F-' + String(i + 1).padStart(2, '0'),
    norte: f.norte,
    leste: f.leste,
    cota: f.cota,
  }));
  const xlsx = (aoa: unknown[][], tipo: 'xlsx' | 'xlsm' = 'xlsx') => {
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(aoa), 'Coordenadas');
    return XLSX.write(wb, { type: 'array', bookType: tipo }) as ArrayBuffer;
  };

  it('XLSX com coluna # antes de Furo: lê nome, norte, leste e cota certos', async () => {
    const r = await importarArquivo('coordenadas_furos.xlsx', xlsx(aoaNumerado));
    expect(r.furos).toEqual(esperado);
    expect(r.ignoradas).toEqual([1]);
  });

  it('colar com a coluna # antes de Furo', () => {
    const texto = aoaNumerado.map((l) => l.join('\t')).join('\n');
    const r = importarTexto(texto);
    expect(r.furos).toHaveLength(3);
    expect(r.furos[0]).toEqual({ nome: 'F-01', norte: alvo[0].norte, leste: alvo[0].leste, cota: alvo[0].cota });
  });

  it('colunas em outra ordem (Cota | Leste | Norte | Furo) são mapeadas pelo título', () => {
    const r = importarTexto('Cota;Leste;Norte;Furo\n311,85;600200;8273100,5;7\n');
    expect(r.furos).toEqual([{ nome: '7', norte: 8273100.5, leste: 600200, cota: 311.85 }]);
    expect(r.ignoradas).toEqual([1]);
  });

  it('aceita sinônimos, acentos e maiúsculas (Nome, N, E, Elevação)', () => {
    const r = importarTexto('NOME\tN\tE\tElevação (m)\nA1\t10\t20\t30\n');
    expect(r.furos).toEqual([{ nome: 'A1', norte: 10, leste: 20, cota: 30 }]);
  });

  it('linhas numeradas sem dados não criam furo fantasma nem entram em ignoradas', async () => {
    const aoa = [...aoaNumerado, [4, null, null, null, null], [5, null, null, null, null]];
    const r = await importarArquivo('croqui.xlsx', xlsx(aoa));
    expect(r.furos).toEqual(esperado);
    expect(r.ignoradas).toEqual([1]);
  });

  it('linha de título acima do cabeçalho é ignorada', () => {
    const r = importarTexto('Coordenadas do fogo 1234\n\nFuro;Norte;Leste;Cota\n1;10;20;30\n');
    expect(r.furos).toEqual([{ nome: '1', norte: 10, leste: 20, cota: 30 }]);
    expect(r.ignoradas).toEqual([1, 3]);
  });

  it('sem cabeçalho reconhecível vale a regra antiga (4 primeiras colunas)', () => {
    const r = importarTexto('1;10;20;30\n2;11;21;31\n');
    expect(r.furos).toHaveLength(2);
    expect(r.ignoradas).toEqual([]);
  });

  it('aceita .xlsm (planilha antiga do curso)', async () => {
    const r = await importarArquivo('Croqui de Perfuração.XLSM', xlsx(aoaNumerado, 'xlsm'));
    expect(r.furos).toEqual(esperado);
  });

  it('XLSX com célula final vazia vira furo com cota inválida, como no CSV', async () => {
    const aoa = [
      ['#', 'Furo', 'Norte (m)', 'Leste (m)', 'Cota (m)'],
      [1, 'F-01', 10, 20, 30],
      [2, 'F-02', 11, 21], // Cota em branco: a célula nem existe na planilha
    ];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(aoa), 'Coordenadas');
    const bytes = XLSX.write(wb, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer;
    const r = await importarArquivo('furos.xlsx', bytes);
    expect(r.ignoradas).toEqual([1]);
    expect(r.furos).toHaveLength(2);
    expect(r.furos[1].nome).toBe('F-02');
    expect(r.furos[1].cota).toBeNaN();
    const csv = importarTexto('#;Furo;Norte (m);Leste (m);Cota (m)\n2;F-02;11;21;');
    expect(csv.furos[0].cota).toBeNaN();
  });
});

describe('importarArquivo', () => {
  it('lê XLSX com cabeçalho e os 3 primeiros furos do gabarito', async () => {
    const alvo = gabarito.furos.slice(0, 3);
    const aoa = [['Furo', 'Norte', 'Leste', 'Cota'], ...alvo.map((f) => [f.furo, f.norte, f.leste, f.cota])];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(aoa), 'Furos');
    const bytes = XLSX.write(wb, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer;
    const r = await importarArquivo('furos.xlsx', bytes);
    expect(r.ignoradas).toEqual([1]);
    expect(r.furos).toEqual(alvo.map((f) => ({ nome: f.furo, norte: f.norte, leste: f.leste, cota: f.cota })));
  });

  it('lê CSV em windows-1252 (Excel pt-BR)', async () => {
    const texto = 'Furo;Norte;Leste;Cota;Coordenação\r\n1;8273100,5;600200;311,85;x\r\n';
    const bytes = Uint8Array.from(Array.from(texto, (c) => c.charCodeAt(0))); // latin1
    const r = await importarArquivo('FUROS.CSV', bytes.buffer);
    expect(r.ignoradas).toEqual([1]);
    expect(r.furos).toEqual([{ nome: '1', norte: 8273100.5, leste: 600200, cota: 311.85 }]);
  });

  it('recusa extensão não suportada', async () => {
    await expect(importarArquivo('furos.pdf', new ArrayBuffer(0))).rejects.toThrow(/não suportado/);
  });
});
