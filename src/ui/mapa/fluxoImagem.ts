import { ask } from '@tauri-apps/plugin-dialog';
import { create } from 'zustand';
import type { PontoControle } from '../../core/tipos';
import { escolherImagem, lerBinario } from '../../plataforma/arquivos';
import { useEstado } from '../estado';
import { useMensagens } from '../mensagens';
import { ehTiff } from './carregarArquivo';
import { analisarGeoTiff } from './imagem';

export const OPACIDADE_PADRAO = 0.8;

/** Pedido para abrir o modo de alinhamento da foto `caminho` (com os pontos já marcados, se houver). */
interface EstadoFluxo {
  alinhar: { caminho: string; pontos?: PontoControle[] } | null;
  abrirAlinhamento(caminho: string, pontos?: PontoControle[]): void;
  fechar(): void;
}

export const useFluxoImagem = create<EstadoFluxo>((set) => ({
  alinhar: null,
  abrirAlinhamento: (caminho, pontos) => set({ alinhar: { caminho, pontos } }),
  fechar: () => set({ alinhar: null }),
}));

// O alinhamento pertence a um fogo e à tela Mapa: fogo novo/aberto ou outra tela o descarta.
useEstado.subscribe((estado, anterior) => {
  if (!useFluxoImagem.getState().alinhar) return;
  if (estado.geracao !== anterior.geracao || estado.tela !== 'mapa') useFluxoImagem.getState().fechar();
});

/** Leva o usuário ao modo de alinhamento por pontos de controle (na tela Mapa). */
export function usarComoFoto(caminho: string, pontos?: PontoControle[]): void {
  useEstado.getState().irPara('mapa');
  useFluxoImagem.getState().abrirAlinhamento(caminho, pontos);
}

export function avisarImagemAusente(caminho: string): void {
  useMensagens.getState().avisar({
    tipo: 'erro',
    texto: `Imagem não encontrada: ${caminho}.`,
    acao: { rotulo: 'Localizar imagem…', aoClicar: localizarImagem },
  });
}

export function avisarProblemaGeoTiff(caminho: string, mensagem: string): void {
  useMensagens.getState().avisar({
    tipo: 'erro',
    texto: mensagem,
    acao: { rotulo: 'Usar como foto comum', aoClicar: () => usarComoFoto(caminho) },
  });
}

/**
 * Chamada ao abrir um .perf: confere se a imagem salva ainda existe e, no GeoTIFF, se o fuso combina.
 * Nunca impede o fogo de abrir; só avisa.
 */
export async function verificarImagemSalva(): Promise<void> {
  const { projeto } = useEstado.getState();
  const img = projeto.imagem;
  if (!img) return;
  let bytes: ArrayBuffer;
  try {
    bytes = await lerBinario(img.caminho);
  } catch {
    avisarImagemAusente(img.caminho);
    return;
  }
  if (img.tipo === 'geotiff') {
    const r = await analisarGeoTiff(bytes, projeto.fogo.fusoEpsg);
    if (r.situacao !== 'ok') avisarProblemaGeoTiff(img.caminho, r.mensagem);
    else if (r.aviso) useMensagens.getState().avisar({ tipo: 'info', texto: r.aviso });
  }
}

/** Escolhe de novo o arquivo da imagem salva, mantendo tipo, pontos de controle e opacidade. */
export async function localizarImagem(): Promise<void> {
  const atual = useEstado.getState().projeto.imagem;
  if (!atual) return;
  const caminho = await escolherImagem();
  if (!caminho) return;
  useEstado.getState().definirImagem({ ...atual, caminho });
  useMensagens.getState().limpar();
  await verificarImagemSalva();
}

/** Botão "Carregar imagem…": GeoTIFF compatível entra direto; foto (ou GeoTIFF recusado) vai para os pontos de controle. */
export async function carregarImagemNova(): Promise<void> {
  const caminho = await escolherImagem();
  if (!caminho) return;
  if (!ehTiff(caminho)) {
    usarComoFoto(caminho);
    return;
  }
  let bytes: ArrayBuffer;
  try {
    bytes = await lerBinario(caminho);
  } catch (e) {
    useMensagens.getState().avisar({
      tipo: 'erro',
      texto: `Não foi possível ler a imagem ${caminho}: ${e instanceof Error ? e.message : String(e)}`,
    });
    return;
  }
  const { projeto, definirImagem } = useEstado.getState();
  const r = await analisarGeoTiff(bytes, projeto.fogo.fusoEpsg);
  if (r.situacao !== 'ok') {
    avisarProblemaGeoTiff(caminho, r.mensagem);
    return;
  }
  useMensagens.getState().limpar();
  definirImagem({ caminho, tipo: 'geotiff', opacidade: OPACIDADE_PADRAO });
  if (r.aviso) useMensagens.getState().avisar({ tipo: 'info', texto: r.aviso });
}

export async function removerImagem(): Promise<void> {
  const ok = await ask('Remover a imagem de drone deste fogo? Os furos não mudam.', {
    title: 'PerfMine',
    kind: 'warning',
    okLabel: 'Remover',
    cancelLabel: 'Cancelar',
  });
  if (!ok) return;
  useEstado.getState().definirImagem(undefined);
  useMensagens.getState().limpar();
}
