import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import gabarito from '../../../tests/fixtures/gabarito-fogo-1234.json';
import { novoProjeto } from '../../core/projeto';
import type { Furo, ParametrosFogo } from '../../core/tipos';
import { useEstado } from '../estado';
import { Medicao } from './Medicao';

const fogoGabarito: ParametrosFogo = {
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
const furosGabarito: Furo[] = gabarito.furos.map((f) => ({
  nome: String(f.furo),
  norte: f.norte,
  leste: f.leste,
  cota: f.cota,
}));

function carregar(furos: Furo[]) {
  useEstado.setState({
    projeto: { ...novoProjeto(), fogo: { ...fogoGabarito }, furos },
    caminho: null,
    alterado: false,
    tela: 'medicao',
  });
}

const linhas = () => screen.getAllByRole('row').slice(1);
const perf = (furo: string) => screen.getByLabelText(`Perf. do furo ${furo}`) as HTMLInputElement;
const desm = (furo: string) => screen.getByLabelText(`Desmonte do furo ${furo}`) as HTMLInputElement;
const furoNoEstado = (i: number) => useEstado.getState().projeto.furos[i];
const statusDa = (linha: HTMLElement) => within(linha).getByRole('img', { name: /^Status:/ }).getAttribute('aria-label');

beforeEach(() => carregar(furosGabarito));

describe('Medicao', () => {
  it('Perf. 10,5 + Enter no furo 1 (objetiva 10,9): salva 10.5, foco no Desmonte do mesmo furo, status OK', async () => {
    const user = userEvent.setup();
    render(<Medicao />);
    expect(within(linhas()[0]).getByText('10,9')).toBeTruthy();
    await user.type(perf('1'), '10,5{Enter}');
    expect(furoNoEstado(0).perf).toBe(10.5);
    expect(document.activeElement).toBe(desm('1'));
    expect(statusDa(linhas()[0])).toBe('Status: OK');
  });

  it('Perf. 0 vira "Não perfurado"; apagar o campo volta a "Não medido" com null, nunca 0', async () => {
    const user = userEvent.setup();
    render(<Medicao />);
    await user.type(perf('1'), '0{Enter}');
    expect(furoNoEstado(0).perf).toBe(0);
    expect(statusDa(linhas()[0])).toBe('Status: Não perfurado');
    await user.click(perf('1'));
    await user.clear(perf('1'));
    await user.tab();
    expect(furoNoEstado(0).perf).toBeNull();
    expect(furoNoEstado(0).perf).not.toBe(0);
    expect(statusDa(linhas()[0])).toBe('Status: Não medido');
  });

  it('regra do dono: Perf. vazio e Desmonte 0 = "Não perfurado"', async () => {
    const user = userEvent.setup();
    render(<Medicao />);
    await user.type(desm('1'), '0{Enter}');
    expect(furoNoEstado(0).perf ?? null).toBeNull();
    expect(furoNoEstado(0).desmonte).toBe(0);
    expect(statusDa(linhas()[0])).toBe('Status: Não perfurado');
  });

  it('Perf. 11,2 e Desmonte 10,4 num furo de objetiva 11,0 = "Fechado/assoreado"', async () => {
    const user = userEvent.setup();
    render(<Medicao />);
    const linha = linhas()[9]; // furo 10
    expect(within(linha).getByText('11,0')).toBeTruthy();
    await user.type(perf('10'), '11,2{Enter}');
    await user.type(desm('10'), '10,4{Enter}');
    expect(statusDa(linha)).toBe('Status: Fechado/assoreado');
    expect(within(linha).getByText('−0,60')).toBeTruthy(); // Δ Desm.
  });

  it('o resumo mostra uma contagem por status (zeros incluídos) e o % OK', async () => {
    const user = userEvent.setup();
    render(<Medicao />);
    const resumo = screen.getByRole('region', { name: /Resumo/ });
    expect(within(resumo).getAllByRole('img')).toHaveLength(6);
    expect(within(resumo).getByText(/% OK/).parentElement?.textContent).toMatch(/—/);
    await user.type(perf('1'), '10,5{Enter}{Enter}'); // OK
    await user.type(perf('2'), '9{Enter}{Enter}'); // objetiva 10,6: Raso
    await user.type(perf('3'), '11,3{Enter}{Enter}'); // OK
    const itemOk = within(resumo).getByRole('img', { name: 'Status: OK' }).closest('li')!;
    expect(itemOk.textContent).toMatch(/2/);
    const itemRaso = within(resumo).getByRole('img', { name: 'Status: Raso' }).closest('li')!;
    expect(itemRaso.textContent).toMatch(/1/);
    const itemProfundo = within(resumo).getByRole('img', { name: 'Status: Profundo' }).closest('li')!;
    expect(itemProfundo.textContent).toMatch(/0/);
    expect(within(resumo).getByText(/% OK/).parentElement?.textContent).toMatch(/66,7%/);
  });

  it('texto inválido ("1o,5"): erro na célula, valor anterior mantido, nunca NaN', async () => {
    const user = userEvent.setup();
    render(<Medicao />);
    await user.type(perf('1'), '10,5{Enter}');
    await user.click(perf('1'));
    await user.keyboard('1o,5{Enter}');
    expect(furoNoEstado(0).perf).toBe(10.5);
    expect(perf('1').getAttribute('aria-invalid')).toBe('true');
    expect(screen.getByText('Digite a profundidade em metros, por exemplo 10,5.')).toBeTruthy();
    expect(Number.isNaN(furoNoEstado(0).perf)).toBe(false);
    await user.tab();
    expect(furoNoEstado(0).perf).toBe(10.5);
    expect(perf('1').value).toBe('10,5');
    // digitar de novo um valor válido limpa o erro
    await user.click(perf('1'));
    await user.keyboard('10,6{Enter}');
    expect(perf('1').getAttribute('aria-invalid')).toBeNull();
    expect(furoNoEstado(0).perf).toBe(10.6);
  });

  it('número ambíguo ("1.250") na profundidade e na tolerância: mensagem própria, valor anterior mantido', async () => {
    const user = userEvent.setup();
    render(<Medicao />);
    await user.type(perf('1'), '10,5{Enter}');
    await user.click(perf('1'));
    await user.keyboard('1.250{Enter}');
    expect(furoNoEstado(0).perf).toBe(10.5);
    expect(perf('1').getAttribute('aria-invalid')).toBe('true');
    expect(screen.getByText('"1.250" é ambíguo: escreva 1250 ou 1,25.')).toBeTruthy();
    const tol = screen.getByLabelText('Tolerância') as HTMLInputElement;
    await user.clear(tol);
    await user.type(tol, '1.025{Enter}');
    expect(tol.getAttribute('aria-invalid')).toBe('true');
    expect(screen.getByText('"1.025" é ambíguo: escreva 1025 ou 1,025.')).toBeTruthy();
    expect(useEstado.getState().projeto.fogo.tolerancia).toBe(0.5);
  });

  it('Esc cancela a edição e restaura o valor salvo', async () => {
    const user = userEvent.setup();
    render(<Medicao />);
    await user.type(perf('1'), '10,5{Enter}');
    await user.click(perf('1'));
    await user.keyboard('99{Escape}');
    expect(perf('1').value).toBe('10,5');
    expect(furoNoEstado(0).perf).toBe(10.5);
    await user.tab();
    expect(furoNoEstado(0).perf).toBe(10.5);
  });

  it('Enter navega Perf. → Desmonte → Perf. do próximo furo; no último, fica no Desmonte', async () => {
    const user = userEvent.setup();
    render(<Medicao />);
    await user.click(perf('1'));
    await user.keyboard('{Enter}');
    expect(document.activeElement).toBe(desm('1'));
    await user.keyboard('{Enter}');
    expect(document.activeElement).toBe(perf('2'));
    const ultimo = furosGabarito[furosGabarito.length - 1].nome;
    await user.click(desm(ultimo));
    await user.keyboard('10,5{Enter}');
    expect(document.activeElement).toBe(desm(ultimo));
    expect(furoNoEstado(furosGabarito.length - 1).desmonte).toBe(10.5);
  });

  it('não grava a cada tecla: só ao confirmar', async () => {
    const user = userEvent.setup();
    render(<Medicao />);
    await user.type(perf('1'), '10,');
    expect(furoNoEstado(0).perf ?? null).toBeNull();
    expect(useEstado.getState().alterado).toBe(false);
  });

  it('tolerância inválida ("0" ou "abc"): erro ao confirmar, texto volta ao valor salvo e o fogo não muda', async () => {
    const user = userEvent.setup();
    render(<Medicao />);
    const campo = screen.getByLabelText('Tolerância') as HTMLInputElement;
    await user.clear(campo);
    await user.type(campo, '0{Enter}');
    expect(campo.getAttribute('aria-invalid')).toBe('true');
    expect(campo.value).toBe('0,5');
    expect(useEstado.getState().projeto.fogo.tolerancia).toBe(0.5);
    await user.clear(campo);
    await user.type(campo, 'abc');
    await user.tab();
    expect(campo.getAttribute('aria-invalid')).toBe('true');
    expect(campo.value).toBe('0,5');
    expect(useEstado.getState().projeto.fogo.tolerancia).toBe(0.5);
    await user.clear(campo);
    await user.type(campo, '0,3{Enter}');
    expect(campo.getAttribute('aria-invalid')).toBeNull();
    expect(useEstado.getState().projeto.fogo.tolerancia).toBe(0.3);
  });

  it('tolerância só grava ao confirmar: valores intermediários não reclassificam nem marcam alterado', async () => {
    const user = userEvent.setup();
    render(<Medicao />);
    await user.type(perf('1'), '10,5{Enter}{Enter}'); // OK com 0,5
    useEstado.setState({ alterado: false });
    const campo = screen.getByLabelText('Tolerância');
    await user.clear(campo);
    await user.type(campo, '0,3');
    expect(useEstado.getState().projeto.fogo.tolerancia).toBe(0.5);
    expect(useEstado.getState().alterado).toBe(false);
    expect(statusDa(linhas()[0])).toBe('Status: OK');
    await user.keyboard('{Enter}');
    expect(useEstado.getState().projeto.fogo.tolerancia).toBe(0.3);
    expect(statusDa(linhas()[0])).toBe('Status: Raso');
  });

  it('tolerância: focar e sair sem mudar o texto não grava', async () => {
    const user = userEvent.setup();
    render(<Medicao />);
    await user.click(screen.getByLabelText('Tolerância'));
    await user.tab();
    expect(useEstado.getState().alterado).toBe(false);
  });

  it('profundidade negativa: mensagem própria, valor anterior mantido', async () => {
    const user = userEvent.setup();
    render(<Medicao />);
    await user.type(perf('1'), '10,5{Enter}');
    await user.click(perf('1'));
    await user.keyboard('-3{Enter}');
    expect(screen.getByText('A profundidade não pode ser negativa.')).toBeTruthy();
    expect(perf('1').getAttribute('aria-invalid')).toBe('true');
    expect(furoNoEstado(0).perf).toBe(10.5);
    await user.keyboard('{Control>}a{/Control}1o{Enter}');
    expect(screen.getByText('Digite a profundidade em metros, por exemplo 10,5.')).toBeTruthy();
  });

  it('focar e sair de uma célula sem mudar o texto não grava (nem arredonda valores com mais de 6 decimais)', async () => {
    const user = userEvent.setup();
    useEstado.setState({
      projeto: {
        ...useEstado.getState().projeto,
        furos: furosGabarito.map((f, i) => (i === 0 ? { ...f, perf: 10.12345678 } : f)),
      },
    });
    render(<Medicao />);
    await user.click(perf('1'));
    await user.tab();
    await user.click(desm('1'));
    await user.tab();
    expect(furoNoEstado(0).perf).toBe(10.12345678);
    expect(furoNoEstado(0).desmonte ?? null).toBeNull();
    expect(useEstado.getState().alterado).toBe(false);
  });

  it('desvios com sinal explícito, duas casas e "—" quando faltam dados', async () => {
    const user = userEvent.setup();
    render(<Medicao />);
    await user.type(perf('1'), '11,3{Enter}'); // +0,40; só Perf.: Δ Desm. e Δ Desm.−Perf. ficam "—"
    const l1 = linhas()[0];
    expect(within(l1).getByText('+0,40')).toBeTruthy();
    expect(within(l1).getAllByText('—')).toHaveLength(2);
    await user.type(desm('1'), '11,1{Enter}'); // Δ Desm. +0,20; Δ Desm.−Perf. −0,20
    expect(within(l1).getByText('+0,20')).toBeTruthy();
    expect(within(l1).getByText('−0,20')).toBeTruthy();
    await user.type(perf('2'), '10,6{Enter}'); // objetiva 10,6: 0,00
    expect(within(linhas()[1]).getByText('0,00')).toBeTruthy();
  });

  it('nomes repetidos: a medição vale só para a linha editada', async () => {
    const user = userEvent.setup();
    carregar([
      { nome: '1', norte: 8273100, leste: 600200, cota: 311.85 },
      { nome: '1', norte: 8273100, leste: 600204.5, cota: 311.61 },
    ]);
    render(<Medicao />);
    const campos = screen.getAllByLabelText('Perf. do furo 1');
    await user.type(campos[1], '10,5{Enter}');
    expect(furoNoEstado(0).perf ?? null).toBeNull();
    expect(furoNoEstado(1).perf).toBe(10.5);
  });

  it('furo com coordenada inválida continua na lista e pode ser medido', async () => {
    const user = userEvent.setup();
    carregar([{ nome: 'X1', norte: NaN, leste: NaN, cota: 311.85 }]);
    render(<Medicao />);
    await user.type(perf('X1'), '10,5{Enter}');
    expect(furoNoEstado(0).perf).toBe(10.5);
  });

  it('sem furos: orienta a ir para a tela Furos', () => {
    carregar([]);
    render(<Medicao />);
    expect(screen.getByText(/Nenhum furo para medir/)).toBeTruthy();
    expect(screen.getByText(/fase 1-2/)).toBeTruthy();
  });
});

describe('Medicao: inclinação', () => {
  function comProducao(inclinacao: number, furos: Furo[] = furosGabarito) {
    carregar(furos);
    const p = useEstado.getState().projeto;
    useEstado.setState({
      projeto: { ...p, fogo: { ...p.fogo, producao: { ...p.fogo.producao, inclinacao } } },
    });
  }

  it('a coluna Objetiva mostra o comprimento: 11,2 no furo 1 com produção a 15°', () => {
    comProducao(15);
    render(<Medicao />);
    expect(within(linhas()[0]).getByText('11,2')).toBeTruthy();
    expect(within(linhas()[0]).queryByText('10,9')).toBeNull();
  });

  it('inclinação inválida: Objetiva mostra —, Perf. medido vira "Não medido" e sem desvios', async () => {
    const user = userEvent.setup();
    comProducao(NaN, furosGabarito.slice(0, 1));
    render(<Medicao />);
    await user.type(perf('1'), '10,5{Enter}');
    const linha = linhas()[0];
    expect(within(linha).getAllByText('—').length).toBeGreaterThanOrEqual(4); // Objetiva e os três desvios
    expect(statusDa(linha)).toBe('Status: Não medido');
  });

  it('inclinação inválida: Perf. 0 continua "Não perfurado"', async () => {
    const user = userEvent.setup();
    comProducao(NaN, furosGabarito.slice(0, 1));
    render(<Medicao />);
    await user.type(perf('1'), '0{Enter}');
    expect(statusDa(linhas()[0])).toBe('Status: Não perfurado');
  });
});
