// @vitest-environment node
import { describe, it, expect } from 'vitest';
import { gerarPdfMedicao, FUROS_POR_BLOCO, BLOCOS_POR_PAGINA } from './pdfMedicao';
import { calcularTotais, profundidadeObjetiva } from '../core/furos';
import type { Furo, ParametrosFogo, Projeto } from '../core/tipos';
import { fogoGabarito, furosGabarito } from '../ui/croqui/gabaritoParaTeste';
import { gerarFogo } from '../../tests/fixtures/gerarFogo';
import malha60 from '../../tests/fixtures/malha-4x6-60furos.json';

function montar(furos: Furo[], fogo: ParametrosFogo = fogoGabarito) {
  const projeto: Projeto = {
    versao: 1, fogo, furos,
    poligonoFogo: { automatico: true, vertices: [] },
    croqui: { escalaFonte: 1 },
  };
  const calc = { profundidades: furos.map((f) => profundidadeObjetiva(f, fogo)), totais: calcularTotais(furos, fogo) };
  return gerarPdfMedicao(projeto, calc);
}
const conta = (s: string, t: string) => s.split(t).length - 1;

describe('gerarPdfMedicao', () => {
  it('constantes de layout', () => {
    expect(FUROS_POR_BLOCO).toBe(41);
    expect(BLOCOS_POR_PAGINA).toBe(4);
  });
  it('gabarito (34 furos) cabe em 1 página', () => {
    expect(montar(furosGabarito).getNumberOfPages()).toBe(1);
  });
  it('300 furos -> 2 páginas; 1400 furos -> 9 páginas', () => {
    expect(montar(gerarFogo(300, 4, 4.5)).getNumberOfPages()).toBe(2);
    expect(montar(gerarFogo(1400, 4, 4.5)).getNumberOfPages()).toBe(9);
  });
  it('contém os textos obrigatórios e nunca "Britanite"', () => {
    const s = montar(furosGabarito).output();
    for (const t of ['Desmonte', 'Equipe de perfuração', 'Equipe de desmonte', 'Fogo', '1234']) expect(s).toContain(t);
    expect(s).not.toContain('Britanite');
  });
  it('acentos saem corretos', () => {
    const s = montar(furosGabarito).output();
    for (const t of ['Medição', 'Perfuração', 'Polígono', 'Espaçamento', 'Subfuração', 'Diâmetro']) expect(s).toContain(t);
  });
  it('toda página tem "Página X de Y"', () => {
    const doc = montar(gerarFogo(300, 4, 4.5));
    const s = doc.output();
    expect(conta(s, 'de 2)')).toBe(2);
    expect(s).toContain('Página 1 de 2');
    expect(s).toContain('Página 2 de 2');
    const doc9 = montar(gerarFogo(1400, 4, 4.5)).output();
    for (let i = 1; i <= 9; i++) expect(doc9).toContain(`Página ${i} de 9`);
  });
  it('cabeçalho em todas as páginas', () => {
    const s = montar(gerarFogo(300, 4, 4.5)).output();
    expect(conta(s, 'Data da medição')).toBe(2);
    expect(conta(s, 'Total de furos perfurados')).toBe(2);
  });
  it('fixture de 60 furos: 1 página, primeiro e último furo presentes', () => {
    const furos: Furo[] = malha60.furos.map((f) => ({ nome: f.nome, norte: f.norte, leste: f.leste, cota: f.cota }));
    const doc = montar(furos, { ...fogoGabarito, cotaObjetiva: 760 });
    expect(doc.getNumberOfPages()).toBe(1);
    const s = doc.output();
    expect(s).toContain('(1) Tj');
    expect(s).toContain('(60) Tj');
  });
  it('é reproduzível', () => {
    expect(montar(furosGabarito).output()).toBe(montar(furosGabarito).output());
  });
});
