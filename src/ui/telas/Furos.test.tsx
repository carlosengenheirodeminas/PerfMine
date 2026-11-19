import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import gabarito from '../../../tests/fixtures/gabarito-fogo-1234.json';

vi.mock('@tauri-apps/plugin-dialog', () => ({ ask: vi.fn() }));
vi.mock('../../plataforma/arquivos', () => ({
  escolherPlanilha: vi.fn(),
  lerBinario: vi.fn(),
  lerPreferencias: vi.fn(async () => ({ recentes: [], litologias: [], mudo: false, tema: 'claro' })),
  gravarPreferencias: vi.fn(async () => undefined),
}));
vi.mock('../../saidas/importacao', async (importOriginal) => {
  const original = await importOriginal<typeof import('../../saidas/importacao')>();
  return { ...original, importarArquivo: vi.fn(original.importarArquivo) };
});

import { ask } from '@tauri-apps/plugin-dialog';
import { novoProjeto } from '../../core/projeto';
import type { Furo, ParametrosFogo } from '../../core/tipos';
import { escolherPlanilha, lerBinario } from '../../plataforma/arquivos';
import { importarArquivo } from '../../saidas/importacao';
import { useImportacoes } from '../acoesFuros';
import { useEstado } from '../estado';
import { useMensagens } from '../mensagens';
import { DadosFogo, idInclinacao } from './DadosFogo';
import { Furos } from './Furos';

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
  const base = novoProjeto();
  useEstado.setState({
    projeto: { ...base, fogo: fogoGabarito, furos },
    caminho: null,
    alterado: false,
    tela: 'furos',
  });
}

function colar(texto: string) {
  const grade = screen.getByLabelText(/Grade de furos/);
  fireEvent.paste(grade, { clipboardData: { getData: () => texto } });
}

const TEXTO_FOCO_3 = [
  'Furo\tNorte\tLeste\tCota',
  '',
  '1\t8.273.100,00\t600.200,00\t311,85',
  '',
  '2\t8.273.100,00\t600.204,50\t311,61',
  '',
].join('\r\n');

const linhasDaGrade = () => screen.getAllByRole('row').slice(1);
const bytes = (t: string) => new TextEncoder().encode(t).buffer as ArrayBuffer;

beforeEach(() => {
  carregar([]);
  useMensagens.setState({ mensagem: null });
  useImportacoes.setState({ n: 0 });
  vi.mocked(ask).mockReset();
  vi.mocked(escolherPlanilha).mockReset();
  vi.mocked(lerBinario).mockReset();
});

describe('Furos', () => {
  it('colar do Excel na grade vazia cria 2 linhas e mostra a profundidade objetiva 10,9', () => {
    render(<Furos />);
    expect(screen.getByText(/Cole aqui as colunas Furo, Norte, Leste e Cota/)).toBeTruthy();
    colar(TEXTO_FOCO_3);
    const linhas = linhasDaGrade();
    expect(linhas).toHaveLength(2);
    // a 0°, altura vertical e comprimento coincidem
    expect(within(linhas[0]).getAllByText('10,9')).toHaveLength(2);
    expect(linhas[0].querySelector('.pm-furos__prof')?.textContent).toBe('10,9');
    expect(useEstado.getState().projeto.furos).toHaveLength(2);
    expect(useMensagens.getState().mensagem?.texto).toMatch(/2 furos importados\./);
  });

  it('furo repetido destaca as duas linhas; clicar no problema foca a linha', async () => {
    const user = userEvent.setup();
    carregar([
      { nome: '1', norte: 8273100, leste: 600200, cota: 311.85 },
      { nome: '1', norte: 8273100, leste: 600204.5, cota: 311.61 },
    ]);
    render(<Furos />);
    const linhas = linhasDaGrade();
    expect(linhas[0].className).toMatch(/--erro/);
    expect(linhas[1].className).toMatch(/--erro/);
    const problema = screen.getByText(/Furo 1 repetido nas linhas 1 e 2/);
    await user.click(problema);
    expect(document.activeElement).toBe(screen.getByLabelText('Nome do furo da linha 2'));
  });

  it('o painel de totais mostra 34 furos e 335,6 m com o gabarito', () => {
    carregar(furosGabarito);
    render(<Furos />);
    const totais = screen.getByRole('region', { name: /Totais/ });
    expect(within(totais).getByText('34 furos')).toBeTruthy();
    expect(within(totais).getByText('335,6 m')).toBeTruthy();
    expect(within(totais).getByText(/m²$/)).toBeTruthy();
  });

  it('colar em grade com furos acrescenta no fim', () => {
    carregar(furosGabarito.slice(0, 3));
    render(<Furos />);
    colar(TEXTO_FOCO_3);
    expect(useEstado.getState().projeto.furos.map((f) => f.nome)).toEqual(['1', '2', '3', '1', '2']);
  });

  it('colar uma célula só dentro de um campo deixa o navegador colar no campo', () => {
    carregar(furosGabarito.slice(0, 3));
    render(<Furos />);
    const campo = screen.getByLabelText('Cota da linha 1');
    const ev = fireEvent.paste(campo, { clipboardData: { getData: () => '311,85' } });
    expect(ev).toBe(true); // sem preventDefault
    expect(useEstado.getState().projeto.furos).toHaveLength(3);
  });

  it('digitar 31x,5 na Cota guarda NaN e mostra o problema de número inválido', async () => {
    const user = userEvent.setup();
    carregar(furosGabarito.slice(0, 3));
    render(<Furos />);
    const campo = screen.getByLabelText('Cota da linha 2');
    await user.clear(campo);
    await user.type(campo, '31x,5{Enter}');
    expect(Number.isNaN(useEstado.getState().projeto.furos[1].cota)).toBe(true);
    expect(useEstado.getState().projeto.furos).toHaveLength(3);
    expect(screen.getByText(/Linha 2: Cota não é número válido/)).toBeTruthy();
    expect(linhasDaGrade()[1].className).toMatch(/--erro/);
  });

  it('colar número ambíguo ("1.250"): a mensagem cita a linha e as duas leituras, e a linha fica com erro', () => {
    render(<Furos />);
    colar('1\t8273100,0\t600200,0\t311,85\n2\t8273104,5\t600200,0\t1.250');
    const m = useMensagens.getState().mensagem;
    expect(m?.tipo).toBe('erro');
    expect(m?.texto).toContain('Linha 2: "1.250" é ambíguo: escreva 1250 ou 1,25.');
    expect(Number.isNaN(useEstado.getState().projeto.furos[1].cota)).toBe(true);
  });

  it('digitar "1.250" na Cota: mostra a mensagem de ambiguidade e mantém o valor anterior', async () => {
    const user = userEvent.setup();
    carregar(furosGabarito.slice(0, 3));
    render(<Furos />);
    const antes = useEstado.getState().projeto.furos[1].cota;
    const campo = screen.getByLabelText('Cota da linha 2');
    await user.clear(campo);
    await user.type(campo, '1.250{Enter}');
    expect(useEstado.getState().projeto.furos[1].cota).toBe(antes);
    expect(screen.getByRole('alert').textContent).toContain('"1.250" é ambíguo: escreva 1250 ou 1,25.');
    // um valor válido depois limpa o aviso
    const campo2 = screen.getByLabelText('Cota da linha 2');
    await user.clear(campo2);
    await user.type(campo2, '311,45{Enter}');
    expect(useEstado.getState().projeto.furos[1].cota).toBe(311.45);
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('Enter confirma a célula, normaliza o nome e vai para a linha de baixo', async () => {
    const user = userEvent.setup();
    carregar(furosGabarito.slice(0, 3));
    render(<Furos />);
    const campo = screen.getByLabelText('Nome do furo da linha 1');
    await user.clear(campo);
    await user.type(campo, ' rc 9{Enter}');
    expect(useEstado.getState().projeto.furos[0].nome).toBe('RC9');
    expect(document.activeElement).toBe(screen.getByLabelText('Nome do furo da linha 2'));
  });

  it('o botão de apagar remove aquela linha', async () => {
    const user = userEvent.setup();
    carregar(furosGabarito.slice(0, 3));
    render(<Furos />);
    await user.click(screen.getByRole('button', { name: 'Apagar furo 2 (linha 2)' }));
    expect(useEstado.getState().projeto.furos.map((f) => f.nome)).toEqual(['1', '3']);
  });

  it('importar com furos existentes e cancelar na confirmação mantém os furos', async () => {
    const user = userEvent.setup();
    carregar(furosGabarito);
    vi.mocked(escolherPlanilha).mockResolvedValue('C:\\dados\\fogo.csv');
    vi.mocked(lerBinario).mockResolvedValue(bytes('9\t8273100\t600200\t311,85'));
    vi.mocked(ask).mockResolvedValue(false);
    render(<Furos />);
    await user.click(screen.getByRole('button', { name: 'Importar CSV/Excel' }));
    await waitFor(() => expect(ask).toHaveBeenCalled());
    expect(vi.mocked(ask).mock.calls[0][0]).toMatch(/Substituir os 34 furos atuais/);
    expect(useEstado.getState().projeto.furos).toHaveLength(34);
  });

  it('importar e confirmar substitui os furos', async () => {
    const user = userEvent.setup();
    carregar(furosGabarito);
    vi.mocked(escolherPlanilha).mockResolvedValue('C:\\dados\\fogo.csv');
    vi.mocked(lerBinario).mockResolvedValue(bytes('9\t8273100\t600200\t311,85'));
    vi.mocked(ask).mockResolvedValue(true);
    render(<Furos />);
    await user.click(screen.getByRole('button', { name: 'Importar CSV/Excel' }));
    await waitFor(() => expect(useEstado.getState().projeto.furos).toHaveLength(1));
    expect(useEstado.getState().projeto.furos[0].nome).toBe('9');
  });

  it('formato não suportado vira mensagem de erro, sem quebrar', async () => {
    const user = userEvent.setup();
    vi.mocked(escolherPlanilha).mockResolvedValue('C:\\dados\\fogo.doc');
    vi.mocked(lerBinario).mockResolvedValue(bytes('x'));
    render(<Furos />);
    await user.click(screen.getByRole('button', { name: 'Importar CSV/Excel' }));
    await waitFor(() => expect(useMensagens.getState().mensagem).not.toBeNull());
    const m = useMensagens.getState().mensagem!;
    expect(m.tipo).toBe('erro');
    expect(m.texto).toMatch(/^Não foi possível ler a planilha: Formato de arquivo não suportado/);
    expect(screen.getByLabelText(/Grade de furos/)).toBeTruthy();
  });

  it('planilha corrompida vira mensagem de erro, sem quebrar', async () => {
    const user = userEvent.setup();
    vi.mocked(escolherPlanilha).mockResolvedValue('C:\\dados\\fogo.xlsx');
    vi.mocked(lerBinario).mockResolvedValue(bytes('lixo'));
    vi.mocked(importarArquivo).mockRejectedValueOnce(new Error('Arquivo corrompido'));
    render(<Furos />);
    await user.click(screen.getByRole('button', { name: 'Importar CSV/Excel' }));
    await waitFor(() => expect(useMensagens.getState().mensagem?.tipo).toBe('erro'));
    expect(useMensagens.getState().mensagem?.texto).toBe('Não foi possível ler a planilha: Arquivo corrompido.');
  });

  it('cancelar o diálogo de arquivo não faz nada', async () => {
    const user = userEvent.setup();
    vi.mocked(escolherPlanilha).mockResolvedValue(null);
    render(<Furos />);
    await user.click(screen.getByRole('button', { name: 'Importar CSV/Excel' }));
    await waitFor(() => expect(escolherPlanilha).toHaveBeenCalled());
    expect(lerBinario).not.toHaveBeenCalled();
    expect(useMensagens.getState().mensagem).toBeNull();
  });

  it('avisa as linhas ignoradas da colagem', () => {
    render(<Furos />);
    colar('Furo\tNorte\tLeste\tCota\n1\t8273100\t600200\t311,85\nlixo\n2\t8273100\t600204\t311,61');
    const texto = useMensagens.getState().mensagem?.texto ?? '';
    expect(texto).toMatch(/2 furos importados\./);
    expect(texto).toMatch(/Linhas ignoradas: 1, 3\./);
  });

  it('Limpar furos pede confirmação e só apaga se confirmado', async () => {
    const user = userEvent.setup();
    carregar(furosGabarito.slice(0, 3));
    vi.mocked(ask).mockResolvedValueOnce(false).mockResolvedValueOnce(true);
    render(<Furos />);
    await user.click(screen.getByRole('button', { name: 'Limpar furos' }));
    await waitFor(() => expect(ask).toHaveBeenCalledTimes(1));
    expect(useEstado.getState().projeto.furos).toHaveLength(3);
    await user.click(screen.getByRole('button', { name: 'Limpar furos' }));
    await waitFor(() => expect(useEstado.getState().projeto.furos).toHaveLength(0));
  });

  it('os três painéis recebem a classe do seu grupo', () => {
    render(<Furos />);
    const casos: [RegExp, string][] = [
      [/Lista de furos/, 'furos'],
      [/Totais/, 'totais'],
      [/Problemas/, 'problemas'],
    ];
    for (const [nome, grupo] of casos) {
      expect(screen.getByRole('region', { name: nome }).classList.contains(`pm-painel--${grupo}`)).toBe(true);
    }
  });
});

describe('Furos: inclinação', () => {
  function comInclinacoes(producao: number, amortecimento: number, regularizacao: number, furos = furosGabarito) {
    carregar(furos);
    const p = useEstado.getState().projeto;
    useEstado.setState({
      projeto: {
        ...p,
        fogo: {
          ...p.fogo,
          producao: { ...p.fogo.producao, inclinacao: producao },
          amortecimento: { ...p.fogo.amortecimento, inclinacao: amortecimento },
          regularizacao: { inclinacao: regularizacao },
        },
      },
    });
  }

  it('a grade tem Altura vertical, Incl. e Comprimento no lugar de Prof. objetiva', () => {
    comInclinacoes(15, 10, 0);
    render(<Furos />);
    const cab = within(screen.getAllByRole('row')[0]);
    for (const nome of ['Altura vertical (m)', 'Inclinação (°)', 'Comprimento (m)']) {
      expect(cab.getByRole('columnheader', { name: nome })).toBeTruthy();
    }
    expect(cab.queryByRole('columnheader', { name: /Prof\. objetiva/ })).toBeNull();
  });

  it('furo 1 com produção a 15°: altura 10,9, incl. 15° e comprimento 11,2', () => {
    comInclinacoes(15, 10, 0);
    render(<Furos />);
    const linha = within(linhasDaGrade()[0]);
    expect(linha.getByText('10,9')).toBeTruthy();
    expect(linha.getByText('15°')).toBeTruthy();
    expect(linha.getByText('11,2')).toBeTruthy();
  });

  it('inclinação não inteira aparece com uma casa e vírgula; a regularização mostra 0°', () => {
    comInclinacoes(12.5, 0, 0, [
      { nome: '1', norte: 8273100, leste: 600200, cota: 311.85 },
      { nome: 'RC1', norte: 8273102, leste: 600200, cota: 311.85 },
    ]);
    render(<Furos />);
    expect(within(linhasDaGrade()[0]).getByText('12,5°')).toBeTruthy();
    expect(within(linhasDaGrade()[1]).getByText('0°')).toBeTruthy();
  });

  it('o painel de totais soma comprimentos: 346,1 m com 15°, 10° e 0°', () => {
    comInclinacoes(15, 10, 0);
    render(<Furos />);
    const totais = screen.getByRole('region', { name: /Totais/ });
    expect(within(totais).getByText('346,1 m')).toBeTruthy();
  });

  it('inclinação inválida (NaN): colunas Incl. e Comprimento mostram —, totais mostram — e o erro aparece', () => {
    comInclinacoes(NaN, 0, 0, furosGabarito.slice(0, 1));
    render(<Furos />);
    const linha = within(linhasDaGrade()[0]);
    expect(linha.getAllByText('—')).toHaveLength(2);
    expect(linha.getByText('10,9')).toBeTruthy(); // a altura vertical não depende do ângulo
    expect(within(screen.getByRole('region', { name: /Totais/ })).getByText('—')).toBeTruthy();
    expect(screen.getByText(/Inclinação do bloco Produção não é número válido/)).toBeTruthy();
  });

  it('o resumo compacto mostra o comprimento total', () => {
    comInclinacoes(15, 10, 0);
    vi.stubGlobal('matchMedia', (q: string) => ({
      matches: true,
      media: q,
      addEventListener: () => {},
      removeEventListener: () => {},
    }));
    try {
      render(<Furos />);
      expect(within(screen.getByRole('group', { name: /Resumo dos furos/ })).getByText(/34 furos · 346,1 m/)).toBeTruthy();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('problema de parâmetro (linha 0) leva a Dados do fogo e foca a inclinação daquele bloco', async () => {
    const user = userEvent.setup();
    comInclinacoes(0, 35, 0, furosGabarito.slice(0, 3));
    const { unmount } = render(<Furos />);
    await user.click(screen.getByText(/Inclinação do bloco Amortecimento \(35°\) acima de 30°/));
    expect(useEstado.getState().tela).toBe('dados');
    unmount();
    render(<DadosFogo />);
    const campo = within(screen.getByRole('region', { name: 'Amortecimento' })).getByLabelText('Inclinação (°)');
    expect(document.activeElement).toBe(campo);
    expect(campo.id).toBe(idInclinacao('amortecimento'));
  });

  it('o mesmo vale no painel de problemas da janela pequena', async () => {
    vi.stubGlobal('matchMedia', (q: string) => ({
      matches: true,
      media: q,
      addEventListener: () => {},
      removeEventListener: () => {},
    }));
    try {
      const user = userEvent.setup();
      comInclinacoes(0, 0, 35, furosGabarito.slice(0, 3));
      const { unmount } = render(<Furos />);
      await user.click(screen.getByRole('button', { name: /erros? · \d+ avisos?/ }));
      await user.click(screen.getByText(/Inclinação do bloco Regularização \(35°\)/));
      expect(useEstado.getState().tela).toBe('dados');
      unmount();
      render(<DadosFogo />);
      expect(document.activeElement).toBe(document.getElementById(idInclinacao('regularizacao')));
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('problema de linha continua levando à célula da grade', async () => {
    const user = userEvent.setup();
    comInclinacoes(35, 0, 0, [
      { nome: '1', norte: 8273100, leste: 600200, cota: 311.85 },
      { nome: '1', norte: 8273100, leste: 600204.5, cota: 311.61 },
    ]);
    render(<Furos />);
    await user.click(screen.getByText(/Furo 1 repetido nas linhas 1 e 2/));
    expect(useEstado.getState().tela).toBe('furos');
    expect(document.activeElement).toBe(screen.getByLabelText('Nome do furo da linha 2'));
  });
});

describe('Furos: colar em qualquer ponto da tela', () => {
  const colarNoCorpo = (alvo: Element, texto: string) =>
    fireEvent.paste(alvo, { clipboardData: { getData: () => texto } });

  it('depois de Limpar furos, colar no corpo da página cria as linhas', async () => {
    const user = userEvent.setup();
    carregar(furosGabarito.slice(0, 3));
    vi.mocked(ask).mockResolvedValue(true);
    render(<Furos />);
    await user.click(screen.getByRole('button', { name: 'Limpar furos' }));
    await waitFor(() => expect(useEstado.getState().projeto.furos).toHaveLength(0));
    colarNoCorpo(document.body, TEXTO_FOCO_3);
    expect(useEstado.getState().projeto.furos).toHaveLength(2);
  });

  it('com furos e o foco num botão da barra, colar acrescenta', () => {
    carregar(furosGabarito.slice(0, 3));
    render(<Furos />);
    const botao = screen.getByRole('button', { name: 'Importar CSV/Excel' });
    botao.focus();
    colarNoCorpo(botao, TEXTO_FOCO_3);
    expect(useEstado.getState().projeto.furos).toHaveLength(5);
  });

  it('colar em um campo fora da grade não é capturado', () => {
    carregar([]);
    render(<Furos />);
    const fora = document.createElement('input');
    document.body.appendChild(fora);
    const ev = colarNoCorpo(fora, TEXTO_FOCO_3);
    expect(ev).toBe(true);
    expect(useEstado.getState().projeto.furos).toHaveLength(0);
    fora.remove();
  });

  it('desmontar a tela remove o ouvinte de colagem', () => {
    carregar([]);
    const { unmount } = render(<Furos />);
    unmount();
    colarNoCorpo(document.body, TEXTO_FOCO_3);
    expect(useEstado.getState().projeto.furos).toHaveLength(0);
  });

  it('colar faz as pepitas piscarem', () => {
    render(<Furos />);
    expect(document.querySelector('.pm-totais__pepita--pisca')).toBeNull();
    colar(TEXTO_FOCO_3);
    expect(document.querySelector('.pm-totais__pepita--pisca')).not.toBeNull();
  });

  it('voltar à tela com o contador já maior que zero não faz as pepitas piscarem', () => {
    useImportacoes.setState({ n: 3 });
    render(<Furos />);
    expect(document.querySelector('.pm-totais__pepita--pisca')).toBeNull();
    colar(TEXTO_FOCO_3);
    expect(document.querySelector('.pm-totais__pepita--pisca')).not.toBeNull();
  });

  it('erro no diálogo de Limpar vira mensagem, sem rejeição solta', async () => {
    const user = userEvent.setup();
    carregar(furosGabarito.slice(0, 3));
    vi.mocked(ask).mockRejectedValue(new Error('diálogo indisponível'));
    render(<Furos />);
    await user.click(screen.getByRole('button', { name: 'Limpar furos' }));
    await waitFor(() => expect(useMensagens.getState().mensagem?.tipo).toBe('erro'));
    expect(useEstado.getState().projeto.furos).toHaveLength(3);
  });

  it('o nome do arquivo na mensagem não traz a pasta (barra invertida e normal)', async () => {
    const user = userEvent.setup();
    vi.mocked(lerBinario).mockResolvedValue(bytes('x'));
    render(<Furos />);
    for (const caminho of ['C:\\dados\\fogo', 'C:/dados/fogo']) {
      vi.mocked(escolherPlanilha).mockResolvedValue(caminho);
      useMensagens.setState({ mensagem: null });
      await user.click(screen.getByRole('button', { name: 'Importar CSV/Excel' }));
      await waitFor(() => expect(useMensagens.getState().mensagem).not.toBeNull());
      const texto = useMensagens.getState().mensagem!.texto;
      expect(texto).toMatch(/: fogo\./);
      expect(texto).not.toMatch(/dados/);
    }
  });
});

describe('Furos: tipo e legenda', () => {
  it('a coluna Tipo mostra o rótulo curto e expõe o completo', () => {
    carregar([
      { nome: '1', norte: 8273100, leste: 600200, cota: 311.85 },
      { nome: 'E1', norte: 8273101, leste: 600200, cota: 311.85 },
      { nome: 'RC1', norte: 8273102, leste: 600200, cota: 311.85 },
      { nome: 'RB1', norte: 8273103, leste: 600200, cota: 311.85 },
      { nome: 'A1', norte: 8273104, leste: 600200, cota: 311.85 },
    ]);
    render(<Furos />);
    const linhas = linhasDaGrade();
    const curtos = ['Produção', 'Extra', 'Reg. praça', 'Reg. pé', 'Amortecimento'];
    const completos = ['Produção', 'Extra', 'Regularização (praça)', 'Regularização (pé do banco)', 'Amortecimento'];
    linhas.forEach((l, i) => {
      const tipo = within(l).getByTitle(completos[i]);
      expect(tipo.querySelector('span[aria-hidden="true"]')?.textContent).toBe(curtos[i]);
      expect(tipo.textContent).toContain(completos[i]); // nome acessível completo
    });
  });

  it('a legenda dos nomes aparece aberta com a grade vazia e lista os 5 padrões', () => {
    render(<Furos />);
    const legenda = screen.getByRole('region', { name: /Nomes dos furos/ });
    const detalhes = legenda.querySelector('details');
    expect(detalhes?.open).toBe(true);
    for (const nome of ['1, 2, 3…', 'E1, E2…', 'RC1, RC2…', 'RB1, RB2…', 'A1, A2…']) {
      expect(within(legenda).getByText(nome)).toBeTruthy();
    }
    expect(within(legenda).getByText('cota − (cota objetiva + altura do banco)')).toBeTruthy();
    expect(within(legenda).getByText(/rc 1 = RC1/)).toBeTruthy();
    expect(legenda.querySelectorAll('svg').length).toBeGreaterThanOrEqual(5);
  });

  it('a legenda fica fechada quando há furos', () => {
    carregar(furosGabarito.slice(0, 3));
    render(<Furos />);
    const legenda = screen.getByRole('region', { name: /Nomes dos furos/ });
    expect(legenda.querySelector('details')?.open).toBe(false);
  });
});

describe('Furos em janela pequena', () => {
  function janelaPequena() {
    vi.stubGlobal('matchMedia', (q: string) => ({
      matches: true,
      media: q,
      addEventListener: () => {},
      removeEventListener: () => {},
    }));
  }
  const restaurar = () => vi.unstubAllGlobals();

  it('mostra o resumo em uma linha e abre Problemas por cima da grade', async () => {
    janelaPequena();
    try {
      const user = userEvent.setup();
      carregar(furosGabarito.slice(0, 3));
      render(<Furos />);
      expect(screen.queryByRole('region', { name: /Totais/ })).toBeNull();
      const resumo = screen.getByRole('group', { name: /Resumo dos furos/ });
      expect(within(resumo).getByText(/3 furos/)).toBeTruthy();
      expect(screen.queryByRole('region', { name: /Problemas/ })).toBeNull();
      await user.click(within(resumo).getByRole('button', { name: /erros? · \d+ avisos?/ }));
      expect(screen.getByRole('region', { name: /Problemas/ })).toBeTruthy();
      await user.click(within(resumo).getByRole('button', { name: /Nomes dos furos/ }));
      expect(screen.queryByRole('region', { name: /Problemas/ })).toBeNull();
      expect(screen.getByRole('region', { name: /Nomes dos furos/ })).toBeTruthy();
    } finally {
      restaurar();
    }
  });

  it('com a grade vazia a legenda NÃO abre sozinha: o botão fica visível', () => {
    janelaPequena();
    try {
      render(<Furos />);
      expect(screen.queryByRole('region', { name: /Nomes dos furos/ })).toBeNull();
      const botao = screen.getByRole('button', { name: /Nomes dos furos/ });
      expect(botao.getAttribute('aria-expanded')).toBe('false');
    } finally {
      restaurar();
    }
  });

  it('abrir leva o foco ao painel; aria-controls aponta para ele; Esc fecha e devolve o foco ao botão', async () => {
    janelaPequena();
    try {
      const user = userEvent.setup();
      carregar(furosGabarito.slice(0, 3));
      render(<Furos />);
      const botao = screen.getByRole('button', { name: /Nomes dos furos/ });
      await user.click(botao);
      const painel = document.getElementById(botao.getAttribute('aria-controls')!);
      expect(painel).toBeTruthy();
      expect(painel!.contains(screen.getByRole('region', { name: /Nomes dos furos/ }))).toBe(true);
      expect(document.activeElement).toBe(painel);
      expect(botao.getAttribute('aria-expanded')).toBe('true');
      await user.keyboard('{Escape}');
      expect(screen.queryByRole('region', { name: /Nomes dos furos/ })).toBeNull();
      expect(document.activeElement).toBe(botao);
      expect(botao.getAttribute('aria-expanded')).toBe('false');
    } finally {
      restaurar();
    }
  });

  it('clique fora fecha e devolve o foco ao botão; abrir o outro fecha o primeiro', async () => {
    janelaPequena();
    try {
      const user = userEvent.setup();
      carregar(furosGabarito.slice(0, 3));
      render(<Furos />);
      const legenda = screen.getByRole('button', { name: /Nomes dos furos/ });
      const problemas = screen.getByRole('button', { name: /erros? · \d+ avisos?/ });
      await user.click(legenda);
      await user.click(problemas);
      expect(screen.queryByRole('region', { name: /Nomes dos furos/ })).toBeNull();
      expect(screen.getByRole('region', { name: /Problemas/ })).toBeTruthy();
      await user.click(document.body);
      expect(screen.queryByRole('region', { name: /Problemas/ })).toBeNull();
      expect(document.activeElement).toBe(problemas);
    } finally {
      restaurar();
    }
  });
});
