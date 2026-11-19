import { open, save } from '@tauri-apps/plugin-dialog';
import { mkdir, readFile, readTextFile, rename, writeFile, writeTextFile } from '@tauri-apps/plugin-fs';
import { appConfigDir, join } from '@tauri-apps/api/path';
import { invoke } from '@tauri-apps/api/core';
import { EXTENSAO_PROJETO, lerProjeto, serializarProjeto } from '../core/projeto';
import type { Projeto } from '../core/tipos';
import { ArquivoNaoEncontrado, indicaArquivoAusente } from './erros';
import { adicionarRecente, normalizarPreferencias, type Preferencias } from './recentes';

const FILTRO_PROJETO = { name: 'Fogo PerfMine', extensions: [EXTENSAO_PROJETO] };
const EXTENSOES_IMAGEM = ['tif', 'tiff', 'jpg', 'jpeg', 'png'];
const EXTENSOES_PLANILHA = ['csv', 'txt', 'xlsx', 'xlsm', 'xls'];
const ARQUIVO_PREFERENCIAS = 'recentes.json';

async function caminhoPreferencias(): Promise<{ pasta: string; arquivo: string }> {
  const pasta = await appConfigDir();
  return { pasta, arquivo: await join(pasta, ARQUIVO_PREFERENCIAS) };
}

/** Grava em `caminho.tmp` e renomeia, para nunca deixar um arquivo pela metade. */
async function gravarAtomico(caminho: string, texto: string): Promise<void> {
  const temporario = caminho + '.tmp';
  await writeTextFile(temporario, texto);
  await rename(temporario, caminho);
}

export async function lerPreferencias(): Promise<Preferencias> {
  try {
    const { arquivo } = await caminhoPreferencias();
    return normalizarPreferencias(JSON.parse(await readTextFile(arquivo)));
  } catch {
    return normalizarPreferencias(null);
  }
}

export async function gravarPreferencias(p: Preferencias): Promise<void> {
  const { pasta, arquivo } = await caminhoPreferencias();
  await mkdir(pasta, { recursive: true });
  await gravarAtomico(arquivo, JSON.stringify(p, null, 2));
}

/** Registra o caminho nos recentes. Falha aqui nunca deve atrapalhar abrir ou salvar. */
async function registrarRecente(caminho: string): Promise<void> {
  try {
    const prefs = await lerPreferencias();
    await gravarPreferencias({ ...prefs, recentes: adicionarRecente(prefs.recentes, caminho) });
  } catch (e) {
    console.warn('Não foi possível atualizar a lista de fogos recentes.', e);
  }
}

export async function abrirProjeto(caminho?: string): Promise<{ caminho: string; projeto: Projeto } | null> {
  let alvo = caminho;
  if (!alvo) {
    const escolhido = await open({ multiple: false, directory: false, filters: [FILTRO_PROJETO] });
    if (typeof escolhido !== 'string') return null;
    alvo = escolhido;
  }
  let texto: string;
  try {
    texto = await readTextFile(alvo);
  } catch (e) {
    if (indicaArquivoAusente(e)) throw new ArquivoNaoEncontrado(alvo);
    throw e;
  }
  const projeto = lerProjeto(texto);
  await registrarRecente(alvo);
  return { caminho: alvo, projeto };
}

export async function salvarProjeto(projeto: Projeto, caminho?: string): Promise<string | null> {
  const texto = serializarProjeto(projeto); // lança ErroProjeto antes de tocar em qualquer arquivo
  let alvo = caminho;
  if (!alvo) {
    const numero = projeto.fogo.numero.trim();
    const escolhido = await save({
      defaultPath: numero ? `Fogo_${numero}.${EXTENSAO_PROJETO}` : `Fogo.${EXTENSAO_PROJETO}`,
      filters: [FILTRO_PROJETO],
    });
    if (!escolhido) return null;
    alvo = escolhido;
  }
  if (!alvo.toLowerCase().endsWith('.' + EXTENSAO_PROJETO)) alvo += '.' + EXTENSAO_PROJETO;
  await gravarAtomico(alvo, texto);
  await registrarRecente(alvo);
  return alvo;
}

/** Salva um PDF já gerado. Devolve o caminho gravado, ou null se o usuário cancelou o diálogo. */
export async function salvarPdf(bytes: ArrayBuffer | Uint8Array, nomeSugerido: string): Promise<string | null> {
  const escolhido = await save({ defaultPath: nomeSugerido, filters: [{ name: 'PDF', extensions: ['pdf'] }] });
  if (!escolhido) return null;
  const alvo = /\.pdf$/i.test(escolhido) ? escolhido : escolhido + '.pdf';
  await writeFile(alvo, bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes));
  return alvo;
}

export async function lerBinario(caminho: string): Promise<ArrayBuffer> {
  const bytes = await readFile(caminho);
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
}

export async function escolherImagem(): Promise<string | null> {
  const escolhido = await open({
    multiple: false,
    directory: false,
    filters: [{ name: 'Imagens', extensions: EXTENSOES_IMAGEM }],
  });
  return typeof escolhido === 'string' ? escolhido : null;
}

export async function escolherPlanilha(): Promise<string | null> {
  const escolhido = await open({
    multiple: false,
    directory: false,
    filters: [{ name: 'Planilha', extensions: EXTENSOES_PLANILHA }],
  });
  return typeof escolhido === 'string' ? escolhido : null;
}

/** `.perf` recebido por duplo clique (primeiro argumento do processo), ou null. */
export async function arquivoInicial(): Promise<string | null> {
  return (await invoke<string | null>('arquivo_inicial')) ?? null;
}
