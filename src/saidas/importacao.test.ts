import { describe, it, expect } from 'vitest';
import * as XLSX from 'xlsx';
import gabarito from '../../tests/fixtures/gabarito-fogo-1234.json';
import { importarArquivo, importarTexto, lerNumeroBR } from './importacao';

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
