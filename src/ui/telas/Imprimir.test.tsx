import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../plataforma/arquivos', () => ({
  salvarPdf: vi.fn(),
  escolherImagem: vi.fn(),
  lerBinario: vi.fn(),
  lerPreferencias: vi.fn(async () => ({ recentes: [], litologias: [], mudo: false, tema: 'claro' })),
  gravarPreferencias: vi.fn(async () => undefined),
}));
vi.mock('../sons', () => ({ tocar: vi.fn() }));
vi.mock('../../saidas/pdfMedicao', () => ({ gerarPdfMedicao: vi.fn() }));
vi.mock('../../saidas/pdfCroqui', () => ({ gerarPdfCroqui: vi.fn() }));
vi.mock('../mapa/carregarArquivo', async (importar) => ({
  ...(await importar<typeof import('../mapa/carregarArquivo')>()),
  prepararImagem: vi.fn(async () => ({ href: 'blob:imagem-de-teste', largura: 525, altura: 645 })),
}));

import { novoProjeto } from '../../core/projeto';
import type { Furo, Projeto } from '../../core/tipos';
import { salvarPdf } from '../../plataforma/arquivos';
import { gerarPdfCroqui } from '../../saidas/pdfCroqui';
import { gerarPdfMedicao } from '../../saidas/pdfMedicao';
import { ErroImagem, prepararImagem } from '../mapa/carregarArquivo';
import { fogoGabarito, furosGabarito } from '../croqui/gabaritoParaTeste';
import { useComemoracao } from '../comemoracao';
import { useEstado } from '../estado';
import { tocar } from '../sons';
import { useMensagens } from '../mensagens';
import { Imprimir, aoConcluirImpressao } from './Imprimir';

const BYTES_MEDICAO = new Uint8Array([1, 1, 1]).buffer;
const BYTES_CROQUI = new Uint8Array([2, 2, 2]).buffer;
const CONTROLE = [
  { px: 1356.8, py: 1415.5, norte: 8002171.018, leste: 195848.13, furo: '1' },
  { px: 361, py: 504, norte: 8002223.0, leste: 195825.0 },
];

let urls = 0;
const revogados: string[] = [];

const pdfFalso = (bytes: ArrayBuffer) => ({ output: vi.fn(() => bytes) });

function abrir(furos: Furo[] = furosGabarito, extra: Partial<Projeto> = {}) {
  useEstado.setState({
    projeto: { ...novoProjeto(), fogo: fogoGabarito, furos, ...extra },
    caminho: null,
    alterado: false,
    tela: 'imprimir',
    pdfsSalvos: { medicao: false, croqui: false },
    focoInclinacao: null,
  });
}

function croquiRetorna(sobreposicoes: number) {
  vi.mocked(gerarPdfCroqui).mockImplementation(
    async () => ({ doc: pdfFalso(BYTES_CROQUI), layout: {}, sobreposicoes }) as never,
  );
}

beforeEach(() => {
  urls = 0;
  revogados.length = 0;
  vi.clearAllMocks();
  useMensagens.getState().limpar();
  URL.createObjectURL = vi.fn(() => `blob:pdf-${++urls}`);
  URL.revokeObjectURL = vi.fn((u: string) => void revogados.push(u));
  vi.mocked(gerarPdfMedicao).mockImplementation(() => pdfFalso(BYTES_MEDICAO) as never);
  croquiRetorna(0);
  abrir();
});

const botaoMedicao = () => screen.getByRole('button', { name: 'Salvar PDF da Medição' }) as HTMLButtonElement;
const botaoCroqui = () => screen.getByRole('button', { name: 'Salvar PDF do Croqui' }) as HTMLButtonElement;
const aguardarPdfs = () => waitFor(() => expect(botaoCroqui().disabled).toBe(false));
const ultimaChamadaCroqui = () => vi.mocked(gerarPdfCroqui).mock.calls.at(-1)!;

describe('Imprimir: erros críticos', () => {
  it('erro nos furos: avisa, desabilita os dois botões e não gera PDF; o botão leva à fase 1-2', async () => {
    abrir([...furosGabarito, { ...furosGabarito[0] }]); // nome repetido
    const user = userEvent.setup();
    render(<Imprimir />);
    expect(screen.getByText('Corrija os erros na fase 1-2 Furos')).toBeTruthy();
    expect(botaoMedicao().disabled).toBe(true);
    expect(botaoCroqui().disabled).toBe(true);
    expect(screen.queryByTitle('Pré-visualização do PDF')).toBeNull();
    await new Promise((r) => setTimeout(r, 400));
    expect(gerarPdfMedicao).not.toHaveBeenCalled();
    expect(gerarPdfCroqui).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: /Ir para 1-2 Furos/ }));
    expect(useEstado.getState().tela).toBe('furos');
  });

  it('erro de inclinação: "fase 1-1 Dados", leva a Dados do fogo e pede o foco do campo', async () => {
    const fogo = { ...fogoGabarito, producao: { ...fogoGabarito.producao, inclinacao: 95 } };
    abrir(furosGabarito, { fogo });
    const user = userEvent.setup();
    render(<Imprimir />);
    expect(screen.getByText('Corrija os erros na fase 1-1 Dados')).toBeTruthy();
    expect(screen.queryByText('Corrija os erros na fase 1-2 Furos')).toBeNull();
    expect(botaoCroqui().disabled).toBe(true);
    await user.click(screen.getByRole('button', { name: /Ir para 1-1 Dados/ }));
    expect(useEstado.getState().tela).toBe('dados');
    expect(useEstado.getState().focoInclinacao).toBe('producao');
  });

  it('os dois erros juntos mostram os dois avisos', () => {
    const fogo = { ...fogoGabarito, producao: { ...fogoGabarito.producao, inclinacao: 95 } };
    abrir([...furosGabarito, { ...furosGabarito[0] }], { fogo });
    render(<Imprimir />);
    expect(screen.getByText('Corrija os erros na fase 1-2 Furos')).toBeTruthy();
    expect(screen.getByText('Corrija os erros na fase 1-1 Dados')).toBeTruthy();
  });
});

describe('Imprimir: fogo sem furos utilizáveis', () => {
  it('sem furos: pede para colar ou importar, não gera PDF, desabilita Salvar e o botão leva à fase 1-2', async () => {
    abrir([]);
    const user = userEvent.setup();
    render(<Imprimir />);
    expect(screen.getByText('Cole ou importe os furos na fase 1-2 Furos.')).toBeTruthy();
    expect(botaoMedicao().disabled).toBe(true);
    expect(botaoCroqui().disabled).toBe(true);
    expect(screen.queryByTitle('Pré-visualização do PDF')).toBeNull();
    await new Promise((r) => setTimeout(r, 400));
    expect(gerarPdfMedicao).not.toHaveBeenCalled();
    expect(gerarPdfCroqui).not.toHaveBeenCalled();
    expect(tocar).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: /Ir para 1-2 Furos/ }));
    expect(useEstado.getState().tela).toBe('furos');
  });

  it('nenhum furo com coordenadas finitas: o mesmo bloqueio', async () => {
    abrir([{ nome: '1', norte: NaN, leste: NaN, cota: 311 }]);
    render(<Imprimir />);
    expect(screen.getByText('Cole ou importe os furos na fase 1-2 Furos.')).toBeTruthy();
    expect(botaoCroqui().disabled).toBe(true);
    await new Promise((r) => setTimeout(r, 400));
    expect(gerarPdfCroqui).not.toHaveBeenCalled();
  });

  it('com furos válidos a mensagem não aparece', async () => {
    render(<Imprimir />);
    expect(screen.queryByText('Cole ou importe os furos na fase 1-2 Furos.')).toBeNull();
    await aguardarPdfs();
  });
});

describe('Imprimir: fogo que não cabe na folha', () => {
  const MSG = 'O fogo não cabe na folha nem em 1:5000. Confira as coordenadas (algum furo muito longe dos outros?) ou use a folha A3.';

  it('alerta não bloqueante: mostra a mensagem e os PDFs continuam sendo gerados', async () => {
    abrir([...furosGabarito, { nome: '99', norte: furosGabarito[0].norte + 5000, leste: furosGabarito[0].leste, cota: furosGabarito[0].cota }]);
    render(<Imprimir />);
    expect(screen.getByText(MSG)).toBeTruthy();
    await aguardarPdfs();
    expect(botaoMedicao().disabled).toBe(false);
  });

  it('fogo normal não mostra o alerta', async () => {
    render(<Imprimir />);
    await aguardarPdfs();
    expect(screen.queryByText(/não cabe na folha/)).toBeNull();
  });
});

describe('Imprimir: falha ao ler os bytes do PDF', () => {
  it('se o croqui lança ao dar o output, nenhuma URL de blob é criada (nada vaza)', async () => {
    vi.mocked(gerarPdfCroqui).mockImplementation(
      async () => ({ doc: { output: vi.fn(() => { throw new Error('sem memória no output'); }) }, layout: {}, sobreposicoes: 0 }) as never,
    );
    render(<Imprimir />);
    expect(await screen.findByText(/Sem memória no output|sem memória no output/)).toBeTruthy();
    expect(urls).toBe(0);
    expect(revogados).toEqual([]);
  });
});

describe('Imprimir: pré-visualização', () => {
  it('gera os dois PDFs, mostra o iframe com o blob e alterna entre as abas', async () => {
    const user = userEvent.setup();
    render(<Imprimir />);
    await aguardarPdfs();
    const quadro = screen.getByTitle('Pré-visualização do PDF');
    const abaCroqui = screen.getByRole('tab', { name: 'Croqui' });
    const abaMedicao = screen.getByRole('tab', { name: 'Planilha de Medição' });
    expect(abaMedicao.getAttribute('aria-selected')).toBe('true');
    expect(quadro.getAttribute('src')).toMatch(/^blob:pdf-\d+/);
    const srcMedicao = quadro.getAttribute('src');
    await user.click(abaCroqui);
    expect(abaCroqui.getAttribute('aria-selected')).toBe('true');
    expect(screen.getByTitle('Pré-visualização do PDF').getAttribute('src')).not.toBe(srcMedicao);
  });

  it('o croqui de marcação não recebe conferência; padrão A4 e fundo branco', async () => {
    render(<Imprimir />);
    await aguardarPdfs();
    const [, calc, opcoes] = ultimaChamadaCroqui();
    expect(calc.conferencia).toBeUndefined();
    expect(opcoes).toMatchObject({ folha: 'A4', fundo: 'branco' });
  });

  it('trocar para A3 regera o croqui em A3', async () => {
    const user = userEvent.setup();
    render(<Imprimir />);
    await aguardarPdfs();
    await user.click(screen.getByRole('radio', { name: 'A3' }));
    await waitFor(() => expect(ultimaChamadaCroqui()[2].folha).toBe('A3'));
  });

  it('várias mudanças seguidas geram um PDF só (debounce) com a última escolha; os blobs antigos são revogados', async () => {
    const user = userEvent.setup();
    render(<Imprimir />);
    await aguardarPdfs();
    const antes = vi.mocked(gerarPdfCroqui).mock.calls.length;
    const criadosAntes = urls;
    await user.click(screen.getByRole('button', { name: 'Fonte maior' }));
    await user.click(screen.getByRole('button', { name: 'Fonte maior' }));
    await user.click(screen.getByRole('button', { name: 'Fonte maior' }));
    await waitFor(() => expect(urls).toBeGreaterThan(criadosAntes));
    await new Promise((r) => setTimeout(r, 400));
    expect(vi.mocked(gerarPdfCroqui).mock.calls.length).toBe(antes + 1);
    expect(ultimaChamadaCroqui()[0].croqui.escalaFonte).toBe(1.3);
    expect(revogados.length).toBe(criadosAntes);
  });

  it('revoga todos os blobs ao desmontar', async () => {
    const { unmount } = render(<Imprimir />);
    await aguardarPdfs();
    const criados = urls;
    unmount();
    expect(revogados.length).toBe(criados);
  });
});

describe('Imprimir: nunca salva PDF de escolha antiga', () => {
  it('se a regeração falha, o PDF anterior some e Salvar fica desabilitado com o erro visível', async () => {
    const user = userEvent.setup();
    render(<Imprimir />);
    await aguardarPdfs();
    vi.mocked(gerarPdfCroqui).mockRejectedValue(new Error('sem memória'));
    await user.click(screen.getByRole('radio', { name: 'A3' }));
    expect(await screen.findByText(/Não foi possível gerar o PDF: sem memória/)).toBeTruthy();
    expect(botaoMedicao().disabled).toBe(true);
    expect(botaoCroqui().disabled).toBe(true);
    expect(screen.queryByTitle('Pré-visualização do PDF')).toBeNull();
    expect(revogados.length).toBe(urls);
  });

  it('a falha some quando a nova geração começa e o salvar volta ao fim dela', async () => {
    const user = userEvent.setup();
    render(<Imprimir />);
    await aguardarPdfs();
    vi.mocked(gerarPdfCroqui).mockRejectedValueOnce(new Error('sem memória'));
    await user.click(screen.getByRole('radio', { name: 'A3' }));
    await screen.findByText(/sem memória/);
    await user.click(screen.getByRole('radio', { name: 'A4' }));
    await waitFor(() => expect(screen.queryByText(/sem memória/)).toBeNull());
    await aguardarPdfs();
  });

  it('logo depois de trocar A4 para A3, antes do atraso, Salvar já está desabilitado', async () => {
    const user = userEvent.setup();
    render(<Imprimir />);
    await aguardarPdfs();
    await user.click(screen.getByRole('radio', { name: 'A3' }));
    expect(botaoCroqui().disabled).toBe(true);
    expect(botaoMedicao().disabled).toBe(true);
    await aguardarPdfs();
  });

  it('escalaFonte inválida no projeto: a tela e o PDF usam o mesmo valor limitado', async () => {
    abrir(furosGabarito, { croqui: { escalaFonte: 2 } });
    render(<Imprimir />);
    expect(screen.getByText('150%')).toBeTruthy();
    await aguardarPdfs();
    expect(ultimaChamadaCroqui()[0].croqui.escalaFonte).toBe(1.5);
  });
});

describe('Imprimir: aviso de sobreposição', () => {
  it('plural, sem bloquear o salvar', async () => {
    croquiRetorna(3);
    render(<Imprimir />);
    expect(await screen.findByText('3 rótulos sobrepostos — experimente A3 ou diminuir a fonte')).toBeTruthy();
    expect(botaoCroqui().disabled).toBe(false);
  });

  it('singular', async () => {
    croquiRetorna(1);
    render(<Imprimir />);
    expect(await screen.findByText('1 rótulo sobreposto — experimente A3 ou diminuir a fonte')).toBeTruthy();
  });

  it('sem sobreposição não há aviso', async () => {
    render(<Imprimir />);
    await aguardarPdfs();
    expect(screen.queryByText(/sobrepost/)).toBeNull();
  });
});

describe('Imprimir: tamanho da fonte', () => {
  it('A+ e A− gravam em croqui.escalaFonte, mostram % e desabilitam nos limites', async () => {
    const user = userEvent.setup();
    render(<Imprimir />);
    const mais = screen.getByRole('button', { name: 'Fonte maior' }) as HTMLButtonElement;
    const menos = screen.getByRole('button', { name: 'Fonte menor' }) as HTMLButtonElement;
    expect(screen.getByText('100%')).toBeTruthy();
    await user.click(mais);
    expect(useEstado.getState().projeto.croqui.escalaFonte).toBe(1.1);
    expect(useEstado.getState().alterado).toBe(true);
    expect(screen.getByText('110%')).toBeTruthy();
    for (let i = 0; i < 4; i++) await user.click(mais);
    expect(useEstado.getState().projeto.croqui.escalaFonte).toBe(1.5);
    expect(mais.disabled).toBe(true);
    for (let i = 0; i < 8; i++) await user.click(menos);
    expect(useEstado.getState().projeto.croqui.escalaFonte).toBe(0.7);
    expect(menos.disabled).toBe(true);
    expect(screen.getByText('70%')).toBeTruthy();
  });
});

describe('Imprimir: fundo com imagem', () => {
  it('sem imagem no projeto: desabilitado, com a explicação', () => {
    render(<Imprimir />);
    expect((screen.getByRole('radio', { name: 'Imagem' }) as HTMLInputElement).disabled).toBe(true);
    expect(screen.getByText('Alinhe uma imagem na fase 1-3 Mapa para usá-la no croqui')).toBeTruthy();
  });

  it('foto alinhada: habilita e o croqui recebe imagem e mapeamento', async () => {
    abrir(furosGabarito, { imagem: { caminho: 'C:\\d\\foto.jpg', tipo: 'foto', pontosControle: CONTROLE, opacidade: 0.8 } });
    const user = userEvent.setup();
    render(<Imprimir />);
    const radio = screen.getByRole('radio', { name: 'Imagem' }) as HTMLInputElement;
    await waitFor(() => expect(radio.disabled).toBe(false));
    await user.click(radio);
    await waitFor(() => expect(ultimaChamadaCroqui()[2].fundo).toBe('imagem'));
    const opcoes = ultimaChamadaCroqui()[2];
    expect(opcoes.imagemDataUrl).toBe('blob:imagem-de-teste');
    expect(opcoes.mapeamentoImagem).toBeTruthy();
  });

  it('GeoTIFF em outro fuso: mostra a mensagem real do motivo, não só "A imagem não carregou"', async () => {
    const motivo = 'A imagem está em EPSG 31982 (22S) e o fogo em 31981 (21S). O PerfMine não reprojeta imagens: exporte o ortomosaico no fuso do fogo ou use-a como foto comum, com pontos de controle.';
    vi.mocked(prepararImagem).mockRejectedValueOnce(new ErroImagem(motivo, 'geotiff'));
    abrir(furosGabarito, { imagem: { caminho: 'C:\\d\\orto22.tif', tipo: 'geotiff', opacidade: 0.8 } });
    render(<Imprimir />);
    expect(await screen.findByText(motivo)).toBeTruthy();
    expect(screen.queryByText('Alinhe uma imagem na fase 1-3 Mapa para usá-la no croqui')).toBeNull();
    expect((screen.getByRole('radio', { name: 'Imagem' }) as HTMLInputElement).disabled).toBe(true);
  });

  it('imagem escolhida que deixa de carregar: o aviso traz o motivo e diz que o croqui sai em branco', async () => {
    const motivo = 'Imagem não encontrada: C:\\d\\foto.jpg.';
    abrir(furosGabarito, { imagem: { caminho: 'C:\\d\\foto.jpg', tipo: 'foto', pontosControle: CONTROLE, opacidade: 0.8 } });
    const user = userEvent.setup();
    render(<Imprimir />);
    const radio = screen.getByRole('radio', { name: 'Imagem' }) as HTMLInputElement;
    await waitFor(() => expect(radio.disabled).toBe(false));
    await user.click(radio);
    vi.mocked(prepararImagem).mockRejectedValueOnce(new ErroImagem(motivo, 'ausente'));
    act(() => useEstado.setState((s) => ({ projeto: { ...s.projeto, fogo: { ...s.projeto.fogo, fusoEpsg: 31982 } } })));
    expect(await screen.findByText(`${motivo} O croqui sai com fundo branco.`)).toBeTruthy();
  });

  it('foto sem pontos de controle suficientes continua desabilitada', async () => {
    abrir(furosGabarito, { imagem: { caminho: 'C:\\d\\foto.jpg', tipo: 'foto', pontosControle: [], opacidade: 0.8 } });
    render(<Imprimir />);
    await new Promise((r) => setTimeout(r, 50));
    expect((screen.getByRole('radio', { name: 'Imagem' }) as HTMLInputElement).disabled).toBe(true);
  });
});

describe('Imprimir: salvar', () => {
  it('Medição: grava os bytes gerados com o nome sugerido e marca a fase', async () => {
    vi.mocked(salvarPdf).mockResolvedValue('C:\\x\\Fogo_1234_Medicao.pdf');
    const user = userEvent.setup();
    render(<Imprimir />);
    await aguardarPdfs();
    await user.click(botaoMedicao());
    await waitFor(() => expect(useEstado.getState().pdfsSalvos.medicao).toBe(true));
    expect(salvarPdf).toHaveBeenCalledWith(BYTES_MEDICAO, 'Fogo_1234_Medicao.pdf');
    expect(useEstado.getState().pdfsSalvos.croqui).toBe(false);
  });

  it('Croqui: o PDF salvo é o mesmo da pré-visualização (nenhuma nova geração)', async () => {
    vi.mocked(salvarPdf).mockResolvedValue('C:\\x\\Fogo_1234_Croqui.pdf');
    const user = userEvent.setup();
    render(<Imprimir />);
    await aguardarPdfs();
    const geracoes = vi.mocked(gerarPdfCroqui).mock.calls.length;
    await user.click(botaoCroqui());
    await waitFor(() => expect(useEstado.getState().pdfsSalvos.croqui).toBe(true));
    expect(salvarPdf).toHaveBeenCalledWith(BYTES_CROQUI, 'Fogo_1234_Croqui.pdf');
    expect(vi.mocked(gerarPdfCroqui).mock.calls.length).toBe(geracoes);
  });

  it('cancelar o diálogo não marca nada', async () => {
    vi.mocked(salvarPdf).mockResolvedValue(null);
    const user = userEvent.setup();
    render(<Imprimir />);
    await aguardarPdfs();
    await user.click(botaoCroqui());
    await waitFor(() => expect(salvarPdf).toHaveBeenCalled());
    expect(useEstado.getState().pdfsSalvos).toEqual({ medicao: false, croqui: false });
  });

  it('falha ao gravar mostra mensagem de erro e não marca', async () => {
    vi.mocked(salvarPdf).mockRejectedValue(new Error('disco cheio'));
    const user = userEvent.setup();
    render(<Imprimir />);
    await aguardarPdfs();
    await user.click(botaoMedicao());
    await waitFor(() => expect(useMensagens.getState().mensagem?.texto).toMatch(/disco cheio/));
    expect(useEstado.getState().pdfsSalvos.medicao).toBe(false);
  });

  it('mudar o projeto depois de salvar zera a marca', async () => {
    vi.mocked(salvarPdf).mockResolvedValue('C:\\x\\a.pdf');
    const user = userEvent.setup();
    render(<Imprimir />);
    await aguardarPdfs();
    await user.click(botaoMedicao());
    await waitFor(() => expect(useEstado.getState().pdfsSalvos.medicao).toBe(true));
    act(() => useEstado.getState().atualizarEscalaFonte(1.2));
    expect(useEstado.getState().pdfsSalvos.medicao).toBe(false);
  });
});

describe('Imprimir: comemoração', () => {
  it('só depois dos DOIS PDFs salvos: toca o boom, dispara a animação e avisa; a fase 1-5 não toca "fase"', async () => {
    vi.mocked(salvarPdf).mockResolvedValue('C:\\x\\a.pdf');
    const antes = useComemoracao.getState().n;
    const user = userEvent.setup();
    render(<Imprimir />);
    await aguardarPdfs();
    await user.click(botaoMedicao());
    await waitFor(() => expect(useEstado.getState().pdfsSalvos.medicao).toBe(true));
    expect(tocar).not.toHaveBeenCalled();
    expect(useComemoracao.getState().n).toBe(antes);
    await user.click(botaoCroqui());
    await waitFor(() => expect(useEstado.getState().pdfsSalvos.croqui).toBe(true));
    expect(tocar).toHaveBeenCalledTimes(1);
    expect(tocar).toHaveBeenCalledWith('boom');
    expect(useComemoracao.getState().n).toBe(antes + 1);
    expect(useMensagens.getState().mensagem).toMatchObject({ tipo: 'info', texto: 'Fogo pronto! Os dois PDFs foram salvos. Último: C:\\x\\a.pdf.' });
  });

  it('salvar de novo com os dois já salvos não repete o boom; mudar o projeto e salvar os dois volta a comemorar', async () => {
    vi.mocked(salvarPdf).mockResolvedValue('C:\\x\\a.pdf');
    const antes = useComemoracao.getState().n;
    const user = userEvent.setup();
    render(<Imprimir />);
    await aguardarPdfs();
    await user.click(botaoMedicao());
    await waitFor(() => expect(useEstado.getState().pdfsSalvos.medicao).toBe(true));
    await user.click(botaoCroqui());
    await waitFor(() => expect(useEstado.getState().pdfsSalvos.croqui).toBe(true));
    expect(tocar).toHaveBeenCalledTimes(1);
    await user.click(botaoCroqui());
    await waitFor(() => expect(salvarPdf).toHaveBeenCalledTimes(3));
    await user.click(botaoMedicao());
    await waitFor(() => expect(salvarPdf).toHaveBeenCalledTimes(4));
    expect(tocar).toHaveBeenCalledTimes(1);
    expect(useComemoracao.getState().n).toBe(antes + 1);
    act(() => useEstado.getState().atualizarEscalaFonte(1.2));
    expect(useEstado.getState().pdfsSalvos).toEqual({ medicao: false, croqui: false });
    await aguardarPdfs();
    await user.click(botaoMedicao());
    await waitFor(() => expect(useEstado.getState().pdfsSalvos.medicao).toBe(true));
    await user.click(botaoCroqui());
    await waitFor(() => expect(useComemoracao.getState().n).toBe(antes + 2));
  });

  it('aoConcluirImpressao chama o boom e a comemoração', () => {
    const antes = useComemoracao.getState().n;
    aoConcluirImpressao();
    expect(tocar).toHaveBeenCalledWith('boom');
    expect(useComemoracao.getState().n).toBe(antes + 1);
  });
});
