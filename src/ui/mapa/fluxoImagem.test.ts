// @vitest-environment node
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { writeArrayBuffer } from 'geotiff';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../plataforma/arquivos', () => ({
  abrirProjeto: vi.fn(),
  lerBinario: vi.fn(),
  escolherImagem: vi.fn(),
  lerPreferencias: vi.fn(async () => ({ recentes: [], litologias: [], mudo: false, tema: 'claro' })),
  gravarPreferencias: vi.fn(async () => undefined),
}));
vi.mock('@tauri-apps/plugin-dialog', () => ({ ask: vi.fn(async () => true), open: vi.fn(), save: vi.fn() }));

import { novoProjeto } from '../../core/projeto';
import type { Projeto } from '../../core/tipos';
import { abrirProjeto, escolherImagem, lerBinario } from '../../plataforma/arquivos';
import { abrirFogo, novoFogo } from '../acoes';
import { useEstado } from '../estado';
import { useMensagens } from '../mensagens';
import { carregarImagemNova, localizarImagem, usarComoFoto, useFluxoImagem } from './fluxoImagem';

const PASTA = resolve(__dirname, '../../../tests/fixtures/drone');
const bytes = (nome: string): ArrayBuffer => {
  const b = readFileSync(resolve(PASTA, nome));
  return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer;
};

const pontos = [
  { px: 10, py: 10, norte: 100, leste: 100, furo: '1' },
  { px: 500, py: 300, norte: 130, leste: 160, furo: '24' },
];

function projetoComImagem(imagem: Projeto['imagem']): Projeto {
  return { ...novoProjeto(), fogo: { ...novoProjeto().fogo, fusoEpsg: 31981 }, imagem };
}

beforeEach(() => {
  vi.clearAllMocks();
  useEstado.setState({ projeto: novoProjeto(), caminho: null, alterado: false, tela: 'inicio' });
  useMensagens.setState({ mensagem: null });
  useFluxoImagem.setState({ alinhar: null });
});

describe('abrir um .perf com imagem ausente', () => {
  it('o fogo abre mesmo assim e aparece o alerta com a ação de localizar', async () => {
    const proj = projetoComImagem({ caminho: 'C:\\drone\\foto.jpg', tipo: 'foto', pontosControle: pontos, opacidade: 0.6 });
    vi.mocked(abrirProjeto).mockResolvedValue({ caminho: 'C:\\f.perf', projeto: proj });
    vi.mocked(lerBinario).mockRejectedValue(new Error('arquivo não existe'));
    await abrirFogo('C:\\f.perf');
    expect(useEstado.getState().caminho).toBe('C:\\f.perf');
    expect(useEstado.getState().projeto.imagem?.caminho).toBe('C:\\drone\\foto.jpg');
    const m = useMensagens.getState().mensagem!;
    expect(m.tipo).toBe('erro');
    expect(m.texto).toBe('Imagem não encontrada: C:\\drone\\foto.jpg.');
    expect(m.acao?.rotulo).toBe('Localizar imagem…');
  });

  it('Localizar imagem troca só o caminho, mantém tipo, pontos e opacidade, e limpa o alerta', async () => {
    const proj = projetoComImagem({ caminho: 'C:\\drone\\foto.jpg', tipo: 'foto', pontosControle: pontos, opacidade: 0.6 });
    vi.mocked(abrirProjeto).mockResolvedValue({ caminho: 'C:\\f.perf', projeto: proj });
    vi.mocked(lerBinario).mockRejectedValueOnce(new Error('sem arquivo'));
    await abrirFogo('C:\\f.perf');
    vi.mocked(escolherImagem).mockResolvedValue('D:\\novo\\foto.jpg');
    vi.mocked(lerBinario).mockResolvedValue(new ArrayBuffer(4));
    await useMensagens.getState().mensagem!.acao!.aoClicar();
    expect(useEstado.getState().projeto.imagem).toEqual({ caminho: 'D:\\novo\\foto.jpg', tipo: 'foto', pontosControle: pontos, opacidade: 0.6 });
    expect(useMensagens.getState().mensagem).toBeNull();
  });

  it('cancelar o diálogo de localizar não muda nada', async () => {
    useEstado.setState({ projeto: projetoComImagem({ caminho: 'C:\\a.jpg', tipo: 'foto', pontosControle: pontos, opacidade: 0.8 }) });
    vi.mocked(escolherImagem).mockResolvedValue(null);
    await localizarImagem();
    expect(useEstado.getState().projeto.imagem?.caminho).toBe('C:\\a.jpg');
    expect(useEstado.getState().alterado).toBe(false);
  });
});

describe('GeoTIFF em outro fuso', () => {
  it('ao abrir um .perf, alerta (sem sobrepor) e oferece usar como foto comum', async () => {
    const proj = projetoComImagem({ caminho: 'C:\\d\\orto22.tif', tipo: 'geotiff', opacidade: 0.8 });
    vi.mocked(abrirProjeto).mockResolvedValue({ caminho: 'C:\\f.perf', projeto: proj });
    vi.mocked(lerBinario).mockResolvedValue(bytes('ortomosaico_fogo60_EPSG31982_alerta.tif'));
    await abrirFogo('C:\\f.perf');
    const m = useMensagens.getState().mensagem!;
    expect(m.tipo).toBe('erro');
    expect(m.texto).toMatch(/EPSG 31982 \(22S\) e o fogo em 31981 \(21S\)/);
    expect(m.acao?.rotulo).toBe('Usar como foto comum');
    m.acao!.aoClicar();
    expect(useFluxoImagem.getState().alinhar?.caminho).toBe('C:\\d\\orto22.tif');
    expect(useEstado.getState().tela).toBe('mapa');
  });

  it('Carregar imagem… com GeoTIFF em 22S não grava a imagem no projeto', async () => {
    useEstado.setState({ projeto: projetoComImagem(undefined) });
    vi.mocked(escolherImagem).mockResolvedValue('C:\\d\\orto22.tif');
    vi.mocked(lerBinario).mockResolvedValue(bytes('ortomosaico_fogo60_EPSG31982_alerta.tif'));
    await carregarImagemNova();
    expect(useEstado.getState().projeto.imagem).toBeUndefined();
    expect(useMensagens.getState().mensagem?.tipo).toBe('erro');
  });

  it('Carregar imagem… com GeoTIFF em 21S grava a imagem com opacidade 0,8', async () => {
    useEstado.setState({ projeto: projetoComImagem(undefined) });
    vi.mocked(escolherImagem).mockResolvedValue('C:\\d\\orto21.tif');
    vi.mocked(lerBinario).mockResolvedValue(bytes('ortomosaico_fogo60_EPSG31981_reduzido.tif'));
    await carregarImagemNova();
    expect(useEstado.getState().projeto.imagem).toEqual({ caminho: 'C:\\d\\orto21.tif', tipo: 'geotiff', opacidade: 0.8 });
  });

  it('Carregar imagem… com .jpg abre o modo de alinhamento', async () => {
    useEstado.setState({ projeto: projetoComImagem(undefined) });
    vi.mocked(escolherImagem).mockResolvedValue('C:\\d\\foto.JPG');
    await carregarImagemNova();
    expect(useFluxoImagem.getState().alinhar?.caminho).toBe('C:\\d\\foto.JPG');
    expect(useEstado.getState().projeto.imagem).toBeUndefined();
  });
});

describe('alinhamento em andamento não vaza para outro fogo', () => {
  it('abrir outro .perf fecha o alinhamento e não grava nada no fogo novo', async () => {
    useEstado.setState({ projeto: projetoComImagem(undefined), tela: 'mapa' });
    usarComoFoto('C:\\antiga\\foto.jpg');
    expect(useFluxoImagem.getState().alinhar).not.toBeNull();
    const outro = projetoComImagem({ caminho: 'C:\\outro\\foto.jpg', tipo: 'foto', pontosControle: pontos, opacidade: 0.5 });
    vi.mocked(abrirProjeto).mockResolvedValue({ caminho: 'C:\\outro.perf', projeto: outro });
    vi.mocked(lerBinario).mockResolvedValue(new ArrayBuffer(4));
    await abrirFogo('C:\\outro.perf');
    expect(useFluxoImagem.getState().alinhar).toBeNull();
    expect(useEstado.getState().projeto.imagem).toEqual(outro.imagem);
  });

  it('novo fogo fecha o alinhamento', async () => {
    useEstado.setState({ projeto: projetoComImagem(undefined), tela: 'mapa', alterado: false });
    usarComoFoto('C:\\antiga\\foto.jpg');
    await novoFogo();
    expect(useFluxoImagem.getState().alinhar).toBeNull();
    expect(useEstado.getState().projeto.imagem).toBeUndefined();
  });

  it('sair da tela Mapa fecha o alinhamento', () => {
    useEstado.setState({ projeto: projetoComImagem(undefined), tela: 'mapa' });
    usarComoFoto('C:\\antiga\\foto.jpg');
    useEstado.getState().irPara('furos');
    expect(useFluxoImagem.getState().alinhar).toBeNull();
  });
});

describe('GeoTIFF em WGS 84 / UTM do mesmo fuso', () => {
  const tiff = (epsg: number) =>
    writeArrayBuffer(new Uint8Array(100), {
      width: 10,
      height: 10,
      ModelPixelScale: [0.5, 0.5, 0],
      ModelTiepoint: [0, 0, 0, 600000, 8273200, 0],
      ProjectedCSTypeGeoKey: epsg,
    }) as ArrayBuffer;
  const AVISO =
    'A imagem está em WGS 84 / UTM 21S. O PerfMine a usa como SIRGAS 2000 / UTM 21S: a diferença entre os dois é de poucos centímetros.';

  it('carregar imagem nova: entra como GeoTIFF e mostra o aviso (não bloqueia)', async () => {
    useEstado.setState({ projeto: projetoComImagem(undefined) });
    vi.mocked(escolherImagem).mockResolvedValue('C:\\d\\orto_wgs84.tif');
    vi.mocked(lerBinario).mockResolvedValue(tiff(32721));
    await carregarImagemNova();
    expect(useEstado.getState().projeto.imagem).toMatchObject({ caminho: 'C:\\d\\orto_wgs84.tif', tipo: 'geotiff' });
    const m = useMensagens.getState().mensagem!;
    expect(m.tipo).toBe('info');
    expect(m.texto).toBe(AVISO);
  });

  it('ao abrir um .perf com essa imagem, o aviso aparece e o fogo abre', async () => {
    const proj = projetoComImagem({ caminho: 'C:\\d\\orto_wgs84.tif', tipo: 'geotiff', opacidade: 0.8 });
    vi.mocked(abrirProjeto).mockResolvedValue({ caminho: 'C:\\f.perf', projeto: proj });
    vi.mocked(lerBinario).mockResolvedValue(tiff(32721));
    await abrirFogo('C:\\f.perf');
    expect(useMensagens.getState().mensagem?.texto).toBe(AVISO);
  });
});
