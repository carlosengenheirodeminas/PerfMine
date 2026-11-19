import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@tauri-apps/plugin-dialog', () => ({ ask: vi.fn(async () => true) }));
vi.mock('../plataforma/arquivos', () => ({
  abrirProjeto: vi.fn(),
  salvarProjeto: vi.fn(),
  lerPreferencias: vi.fn(),
  gravarPreferencias: vi.fn(async () => undefined),
  lerBinario: vi.fn(),
  escolherImagem: vi.fn(),
}));

import { abrirProjeto, gravarPreferencias, lerPreferencias } from '../plataforma/arquivos';
import { ArquivoNaoEncontrado } from '../plataforma/erros';
import { abrirFogo, adicionarLitologia } from './acoes';
import { useEstado } from './estado';
import { useMensagens } from './mensagens';

describe('adicionarLitologia', () => {
  it('põe a nova no topo e ignora vazias', () => {
    expect(adicionarLitologia(['A'], ' Itabirito ')).toEqual(['Itabirito', 'A']);
    expect(adicionarLitologia(['A'], '   ')).toEqual(['A']);
  });
  it('não repete, sem diferenciar maiúsculas, e sobe a existente', () => {
    expect(adicionarLitologia(['Hematita', 'Itabirito'], 'itabirito')).toEqual(['itabirito', 'Hematita']);
  });
  it('limita a 30', () => {
    const lista = Array.from({ length: 30 }, (_, i) => `L${i}`);
    const r = adicionarLitologia(lista, 'Nova');
    expect(r).toHaveLength(30);
    expect(r[0]).toBe('Nova');
  });
});

describe('abrirFogo: fogo recente apagado ou movido', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useMensagens.getState().limpar();
    useEstado.setState({ alterado: false, tela: 'inicio' });
  });

  it('mostra a mensagem em português e tira o item da lista de recentes, preservando o resto das preferências', async () => {
    const sumido = 'C:\\fogos\\Fogo_7.perf';
    vi.mocked(abrirProjeto).mockRejectedValue(new ArquivoNaoEncontrado(sumido));
    vi.mocked(lerPreferencias).mockResolvedValue({
      recentes: ['C:\\fogos\\A.perf', sumido, 'C:\\fogos\\C.perf'],
      litologias: ['Itabirito'],
      mudo: true,
      tema: 'escuro',
    });
    await abrirFogo(sumido);
    const m = useMensagens.getState().mensagem!;
    expect(m.tipo).toBe('erro');
    expect(m.texto).toBe(`O arquivo ${sumido} não foi encontrado. Ele foi apagado ou movido; abra-o pelo botão Abrir.`);
    expect(gravarPreferencias).toHaveBeenCalledTimes(1);
    expect(gravarPreferencias).toHaveBeenCalledWith({
      recentes: ['C:\\fogos\\A.perf', 'C:\\fogos\\C.perf'],
      litologias: ['Itabirito'],
      mudo: true,
      tema: 'escuro',
    });
    expect(useEstado.getState().tela).toBe('inicio');
  });

  it('falha ao gravar as preferências não esconde a mensagem do arquivo ausente', async () => {
    vi.mocked(abrirProjeto).mockRejectedValue(new ArquivoNaoEncontrado('C:\\x.perf'));
    vi.mocked(lerPreferencias).mockResolvedValue({ recentes: ['C:\\x.perf'], litologias: [], mudo: false, tema: 'claro' });
    vi.mocked(gravarPreferencias).mockRejectedValueOnce(new Error('disco cheio'));
    await abrirFogo('C:\\x.perf');
    expect(useMensagens.getState().mensagem?.texto).toMatch(/^O arquivo C:\\x\.perf não foi encontrado/);
  });
});
