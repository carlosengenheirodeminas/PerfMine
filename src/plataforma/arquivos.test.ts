import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('@tauri-apps/plugin-fs', () => ({
  readTextFile: vi.fn(),
  readFile: vi.fn(),
  writeTextFile: vi.fn(),
  writeFile: vi.fn(),
  rename: vi.fn(),
  mkdir: vi.fn(),
}));
vi.mock('@tauri-apps/plugin-dialog', () => ({ open: vi.fn(), save: vi.fn() }));
vi.mock('@tauri-apps/api/path', () => ({
  appConfigDir: vi.fn(async () => 'C:\\cfg'),
  join: vi.fn(async (...p: string[]) => p.join('\\')),
}));
vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn() }));

import * as fs from '@tauri-apps/plugin-fs';
import * as dialog from '@tauri-apps/plugin-dialog';
import { invoke } from '@tauri-apps/api/core';
import { abrirProjeto, salvarProjeto, salvarPdf, lerBinario, escolherImagem, arquivoInicial } from './arquivos';
import { novoProjeto, serializarProjeto, ErroProjeto } from '../core/projeto';
import { ArquivoNaoEncontrado } from './erros';

const escritas = () => vi.mocked(fs.writeTextFile).mock.calls;
const escritasPrefs = () => escritas().filter((c) => String(c[0]).includes('recentes.json'));

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(fs.readTextFile).mockRejectedValue(new Error('nao existe'));
  vi.mocked(fs.writeTextFile).mockResolvedValue(undefined);
  vi.mocked(fs.rename).mockResolvedValue(undefined);
  vi.mocked(fs.mkdir).mockResolvedValue(undefined);
});

describe('salvarProjeto', () => {
  it('grava o .tmp e depois renomeia para o caminho final', async () => {
    const ordem: string[] = [];
    vi.mocked(fs.writeTextFile).mockImplementation(async (c) => {
      ordem.push(`write:${String(c)}`);
    });
    vi.mocked(fs.rename).mockImplementation(async (a, b) => {
      ordem.push(`rename:${String(a)}->${String(b)}`);
    });
    const r = await salvarProjeto(novoProjeto(), 'C:\\x\\Fogo_1.perf');
    expect(r).toBe('C:\\x\\Fogo_1.perf');
    expect(ordem.slice(0, 2)).toEqual([
      'write:C:\\x\\Fogo_1.perf.tmp',
      'rename:C:\\x\\Fogo_1.perf.tmp->C:\\x\\Fogo_1.perf',
    ]);
  });

  it('projeto invalido lanca ErroProjeto e nada e gravado', async () => {
    const p = novoProjeto();
    p.fogo.cotaObjetiva = NaN;
    await expect(salvarProjeto(p, 'C:\\x\\a.perf')).rejects.toBeInstanceOf(ErroProjeto);
    await expect(salvarProjeto(p, 'C:\\x\\a.perf')).rejects.toMatchObject({ codigo: 'invalido' });
    expect(fs.writeTextFile).not.toHaveBeenCalled();
    expect(fs.rename).not.toHaveBeenCalled();
    expect(dialog.save).not.toHaveBeenCalled();
  });

  it('sem caminho e dialogo cancelado devolve null sem gravar', async () => {
    vi.mocked(dialog.save).mockResolvedValue(null);
    expect(await salvarProjeto(novoProjeto())).toBeNull();
    expect(fs.writeTextFile).not.toHaveBeenCalled();
    expect(fs.rename).not.toHaveBeenCalled();
  });

  it('sugere Fogo_<numero>.perf no dialogo', async () => {
    vi.mocked(dialog.save).mockResolvedValue(null);
    const p = novoProjeto();
    p.fogo.numero = '1234';
    await salvarProjeto(p);
    expect(vi.mocked(dialog.save).mock.calls[0][0]?.defaultPath).toBe('Fogo_1234.perf');
    await salvarProjeto(novoProjeto());
    expect(vi.mocked(dialog.save).mock.calls[1][0]?.defaultPath).toBe('Fogo.perf');
  });

  it('acrescenta .perf quando o caminho escolhido nao tem', async () => {
    vi.mocked(dialog.save).mockResolvedValue('C:\\x\\Fogo_1');
    const r = await salvarProjeto(novoProjeto());
    expect(r).toBe('C:\\x\\Fogo_1.perf');
    expect(escritas()[0][0]).toBe('C:\\x\\Fogo_1.perf.tmp');
    expect(vi.mocked(fs.rename).mock.calls[0]).toEqual(['C:\\x\\Fogo_1.perf.tmp', 'C:\\x\\Fogo_1.perf']);
  });

  it('nao duplica a extensao em maiusculas', async () => {
    vi.mocked(dialog.save).mockResolvedValue('C:\\x\\FOGO.PERF');
    expect(await salvarProjeto(novoProjeto())).toBe('C:\\x\\FOGO.PERF');
  });

  it('falha ao gravar preferencias nao derruba o salvamento', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.mocked(fs.writeTextFile).mockImplementation(async (c) => {
      if (String(c).includes('recentes.json')) throw new Error('disco cheio');
    });
    expect(await salvarProjeto(novoProjeto(), 'C:\\x\\a.perf')).toBe('C:\\x\\a.perf');
    expect(vi.mocked(fs.rename).mock.calls[0]).toEqual(['C:\\x\\a.perf.tmp', 'C:\\x\\a.perf']);
  });

  it('registra o caminho nos recentes', async () => {
    await salvarProjeto(novoProjeto(), 'C:\\x\\a.perf');
    const prefs = escritasPrefs();
    expect(prefs.length).toBeGreaterThan(0);
    expect(JSON.parse(prefs[0][1] as string).recentes[0]).toBe('C:\\x\\a.perf');
  });
});

describe('abrirProjeto: arquivo apagado ou movido', () => {
  it.each([
    ['Error', new Error('failed to open file at path: C:\\x\\a.perf with error: O sistema não pode encontrar o arquivo especificado. (os error 2)')],
    ['texto puro do Tauri', 'failed to open file: caminho não encontrado. (os error 3)'],
  ])('erro %s vira ArquivoNaoEncontrado com a mensagem em português', async (_, erro) => {
    vi.mocked(fs.readTextFile).mockRejectedValue(erro);
    const falha = await abrirProjeto('C:\\x\\a.perf').catch((e) => e);
    expect(falha).toBeInstanceOf(ArquivoNaoEncontrado);
    expect(falha.message).toBe('O arquivo C:\\x\\a.perf não foi encontrado. Ele foi apagado ou movido; abra-o pelo botão Abrir.');
    expect(escritasPrefs()).toHaveLength(0); // não entra nos recentes
  });

  it('outro erro de leitura (acesso negado) continua como está', async () => {
    vi.mocked(fs.readTextFile).mockRejectedValue(new Error('Acesso negado. (os error 5)'));
    await expect(abrirProjeto('C:\\x\\a.perf')).rejects.not.toBeInstanceOf(ArquivoNaoEncontrado);
  });
});

describe('abrirProjeto', () => {
  it('texto corrompido lanca ErroProjeto corrompido e nada e gravado', async () => {
    vi.mocked(fs.readTextFile).mockResolvedValue('isto nao e json');
    await expect(abrirProjeto('C:\\x\\a.perf')).rejects.toMatchObject({ codigo: 'corrompido' });
    expect(fs.writeTextFile).not.toHaveBeenCalled();
    expect(fs.rename).not.toHaveBeenCalled();
  });

  it('abre, devolve o projeto e registra nos recentes', async () => {
    const p = novoProjeto();
    vi.mocked(fs.readTextFile).mockImplementation(async (c) => {
      if (String(c).includes('recentes.json')) throw new Error('nao existe');
      return serializarProjeto(p);
    });
    const r = await abrirProjeto('C:\\x\\a.perf');
    expect(r?.caminho).toBe('C:\\x\\a.perf');
    expect(r?.projeto.versao).toBe(2);
    expect(escritasPrefs().length).toBeGreaterThan(0);
  });

  it('sem caminho usa o dialogo; cancelado devolve null', async () => {
    vi.mocked(dialog.open).mockResolvedValue(null);
    expect(await abrirProjeto()).toBeNull();
    expect(fs.readTextFile).not.toHaveBeenCalled();
  });
});

describe('binarios, imagens e arquivo inicial', () => {
  it('lerBinario devolve um ArrayBuffer exato', async () => {
    const base = new Uint8Array([9, 1, 2, 3, 9]);
    vi.mocked(fs.readFile).mockResolvedValue(base.subarray(1, 4) as Uint8Array<ArrayBuffer>);
    const buf = await lerBinario('C:\\x\\f.tif');
    expect(buf.byteLength).toBe(3);
    expect(Array.from(new Uint8Array(buf))).toEqual([1, 2, 3]);
  });

  it('escolherImagem filtra extensoes e trata cancelamento', async () => {
    vi.mocked(dialog.open).mockResolvedValue(null);
    expect(await escolherImagem()).toBeNull();
    const filtros = vi.mocked(dialog.open).mock.calls[0][0]?.filters;
    expect(filtros?.[0].extensions).toEqual(['tif', 'tiff', 'jpg', 'jpeg', 'png']);
    vi.mocked(dialog.open).mockResolvedValue('C:\\x\\foto.png');
    expect(await escolherImagem()).toBe('C:\\x\\foto.png');
  });

  it('arquivoInicial chama o comando Rust', async () => {
    vi.mocked(invoke).mockResolvedValue('C:\\x\\a.perf');
    expect(await arquivoInicial()).toBe('C:\\x\\a.perf');
    expect(invoke).toHaveBeenCalledWith('arquivo_inicial');
    vi.mocked(invoke).mockResolvedValue(null);
    expect(await arquivoInicial()).toBeNull();
  });
});

describe('salvarPdf', () => {
  it('abre o diálogo com filtro PDF e o nome sugerido, grava os bytes e devolve o caminho', async () => {
    vi.mocked(dialog.save).mockResolvedValue('C:/x/Fogo_1_Croqui.pdf');
    vi.mocked(fs.writeFile).mockResolvedValue(undefined);
    const bytes = new Uint8Array([37, 80, 68, 70]);
    const r = await salvarPdf(bytes, 'Fogo_1_Croqui.pdf');
    expect(r).toBe('C:/x/Fogo_1_Croqui.pdf');
    expect(dialog.save).toHaveBeenCalledWith({
      defaultPath: 'Fogo_1_Croqui.pdf',
      filters: [{ name: 'PDF', extensions: ['pdf'] }],
    });
    expect(fs.writeFile).toHaveBeenCalledWith('C:/x/Fogo_1_Croqui.pdf', bytes);
  });

  it('aceita ArrayBuffer e acrescenta .pdf quando falta', async () => {
    vi.mocked(dialog.save).mockResolvedValue('C:/x/saida');
    vi.mocked(fs.writeFile).mockResolvedValue(undefined);
    const buf = new Uint8Array([1, 2, 3]).buffer;
    expect(await salvarPdf(buf, 'a.pdf')).toBe('C:/x/saida.pdf');
    const [caminho, dados] = vi.mocked(fs.writeFile).mock.calls[0];
    expect(caminho).toBe('C:/x/saida.pdf');
    expect(Array.from(dados as Uint8Array)).toEqual([1, 2, 3]);
  });

  it('cancelar o diálogo devolve null e não grava nada', async () => {
    vi.mocked(dialog.save).mockResolvedValue(null);
    expect(await salvarPdf(new Uint8Array([1]), 'a.pdf')).toBeNull();
    expect(fs.writeFile).not.toHaveBeenCalled();
  });
});
