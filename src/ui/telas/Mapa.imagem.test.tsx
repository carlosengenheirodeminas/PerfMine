import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import malha from '../../../tests/fixtures/malha-4x6-60furos.json';

vi.mock('../mapa/carregarArquivo', async (importar) => ({
  ...(await importar<typeof import('../mapa/carregarArquivo')>()),
  prepararImagem: vi.fn(async (_c: string, tipo: string) => ({
    href: 'blob:imagem-de-teste',
    largura: 525,
    altura: 645,
    info:
      tipo === 'geotiff'
        ? { epsg: 31981, largura: 525, altura: 645, origem: { leste: 195795, norte: 8002266 }, pixelX: 0.2, pixelY: 0.2 }
        : undefined,
  })),
}));
vi.mock('@tauri-apps/plugin-dialog', () => ({ ask: vi.fn(async () => true), open: vi.fn(), save: vi.fn() }));
vi.mock('../../plataforma/arquivos', () => ({ escolherImagem: vi.fn(), lerBinario: vi.fn() }));

import { ask } from '@tauri-apps/plugin-dialog';
import { novoProjeto } from '../../core/projeto';
import type { Projeto } from '../../core/tipos';
import { useEstado } from '../estado';
import { useFluxoImagem } from '../mapa/fluxoImagem';
import { Mapa } from './Mapa';

const furos = malha.furos.map((f) => ({ nome: f.nome, norte: f.norte, leste: f.leste, cota: f.cota }));
const CONTROLE = [
  { px: 1356.8, py: 1415.5, norte: 8002171.018, leste: 195848.13, furo: '1' },
  { px: 361, py: 504, norte: 8002223.0, leste: 195825.0 },
];

function abrir(imagem: Projeto['imagem']) {
  useEstado.setState({ projeto: { ...novoProjeto(), furos, imagem }, caminho: null, alterado: false, tela: 'mapa' });
}
const imagemSvg = (c: HTMLElement) => c.querySelector('svg image');

beforeEach(() => {
  vi.clearAllMocks();
  useFluxoImagem.setState({ alinhar: null });
});

describe('Mapa com imagem de drone', () => {
  it('sem imagem: camada desabilitada, sem controle de opacidade, só "Carregar imagem…"', () => {
    abrir(undefined);
    render(<Mapa />);
    expect((screen.getByRole('checkbox', { name: 'Imagem' }) as HTMLInputElement).disabled).toBe(true);
    expect(screen.queryByLabelText(/Opacidade da imagem/)).toBeNull();
    expect(screen.getByRole('button', { name: 'Carregar imagem…' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Remover imagem' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Realinhar foto' })).toBeNull();
  });

  it('GeoTIFF: desenha a imagem sob o polígono e os furos, com opacidade 0,8, e não oferece Realinhar', async () => {
    abrir({ caminho: 'C:\\d\\orto.tif', tipo: 'geotiff', opacidade: 0.8 });
    const { container } = render(<Mapa />);
    await waitFor(() => expect(imagemSvg(container)).not.toBeNull());
    const img = imagemSvg(container)!;
    expect(img.getAttribute('opacity')).toBe('0.8');
    expect(img.getAttribute('href')).toBe('blob:imagem-de-teste');
    expect(img.getAttribute('transform')).toMatch(/^matrix\(/);
    // a imagem vem antes do polígono e dos furos no SVG
    const svg = container.querySelector('svg')!;
    const ordem = [...svg.querySelectorAll('image, path.pm-croqui__poligono, [data-furo]')];
    expect(ordem[0]).toBe(img);
    expect((screen.getByRole('checkbox', { name: 'Imagem' }) as HTMLInputElement).checked).toBe(true);
    expect(screen.queryByRole('button', { name: 'Realinhar foto' })).toBeNull();
  });

  it('o controle de opacidade grava em projeto.imagem.opacidade', async () => {
    abrir({ caminho: 'C:\\d\\orto.tif', tipo: 'geotiff', opacidade: 0.8 });
    const { container } = render(<Mapa />);
    await waitFor(() => expect(imagemSvg(container)).not.toBeNull());
    const barra = screen.getByLabelText(/Opacidade da imagem/) as HTMLInputElement;
    expect(barra.value).toBe('80');
    act(() => {
      // jsdom: dispara o evento de mudança do React com o valor novo
      const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
      set.call(barra, '35');
      barra.dispatchEvent(new Event('input', { bubbles: true }));
    });
    expect(useEstado.getState().projeto.imagem?.opacidade).toBe(0.35);
    expect(imagemSvg(container)!.getAttribute('opacity')).toBe('0.35');
  });

  it('desligar a camada Imagem esconde a imagem sem apagar do projeto', async () => {
    const user = userEvent.setup();
    abrir({ caminho: 'C:\\d\\orto.tif', tipo: 'geotiff', opacidade: 0.8 });
    const { container } = render(<Mapa />);
    await waitFor(() => expect(imagemSvg(container)).not.toBeNull());
    await user.click(screen.getByRole('checkbox', { name: 'Imagem' }));
    expect(imagemSvg(container)).toBeNull();
    expect(useEstado.getState().projeto.imagem).toBeDefined();
  });

  it('foto com 2 pontos de controle: desenha e oferece Realinhar foto, que abre o alinhamento com os pontos', async () => {
    const user = userEvent.setup();
    abrir({ caminho: 'C:\\d\\foto.jpg', tipo: 'foto', pontosControle: CONTROLE, opacidade: 0.8 });
    const { container } = render(<Mapa />);
    await waitFor(() => expect(imagemSvg(container)).not.toBeNull());
    await user.click(screen.getByRole('button', { name: 'Realinhar foto' }));
    expect(useFluxoImagem.getState().alinhar).toEqual({ caminho: 'C:\\d\\foto.jpg', pontos: CONTROLE });
    expect(await screen.findByLabelText('Furo do ponto 1')).toBeTruthy();
    expect((screen.getByLabelText('Furo do ponto 1') as HTMLSelectElement).value).toBe('1');
    expect(screen.getByText('Ajuste calculado (2 pontos)')).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(useEstado.getState().projeto.imagem?.pontosControle).toEqual(CONTROLE);
    expect(useFluxoImagem.getState().alinhar).toBeNull();
  });

  it('Remover imagem pergunta antes e apaga só a imagem', async () => {
    const user = userEvent.setup();
    abrir({ caminho: 'C:\\d\\orto.tif', tipo: 'geotiff', opacidade: 0.8 });
    render(<Mapa />);
    await user.click(screen.getByRole('button', { name: 'Remover imagem' }));
    expect(ask).toHaveBeenCalled();
    await waitFor(() => expect(useEstado.getState().projeto.imagem).toBeUndefined());
    expect(useEstado.getState().projeto.furos).toHaveLength(60);
  });

  it('Remover imagem respeita o Cancelar do diálogo', async () => {
    const user = userEvent.setup();
    vi.mocked(ask).mockResolvedValueOnce(false);
    abrir({ caminho: 'C:\\d\\orto.tif', tipo: 'geotiff', opacidade: 0.8 });
    render(<Mapa />);
    await user.click(screen.getByRole('button', { name: 'Remover imagem' }));
    expect(useEstado.getState().projeto.imagem).toBeDefined();
  });
});
