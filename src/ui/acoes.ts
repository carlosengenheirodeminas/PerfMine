import { ask } from '@tauri-apps/plugin-dialog';
import { ErroProjeto } from '../core/projeto';
import { abrirProjeto, gravarPreferencias, lerPreferencias, salvarProjeto } from '../plataforma/arquivos';
import { ArquivoNaoEncontrado } from '../plataforma/erros';
import { removerRecente } from '../plataforma/recentes';
import { useEstado } from './estado';
import { verificarImagemSalva } from './mapa/fluxoImagem';
import { useMensagens } from './mensagens';

const MAX_LITOLOGIAS = 30;

/** Insere a litologia no topo, sem repetir (sem diferenciar maiúsculas), até o limite. */
export function adicionarLitologia(lista: string[], litologia: string): string[] {
  const nova = litologia.trim();
  if (!nova) return lista;
  const chave = nova.toLocaleLowerCase('pt-BR');
  return [nova, ...lista.filter((l) => l.toLocaleLowerCase('pt-BR') !== chave)].slice(0, MAX_LITOLOGIAS);
}

/** Pergunta antes de descartar alterações não salvas. true = pode continuar. */
export async function confirmarPerda(): Promise<boolean> {
  if (!useEstado.getState().alterado) return true;
  return ask('Há alterações não salvas neste fogo. Deseja continuar e perder as alterações?', {
    title: 'PerfMine',
    kind: 'warning',
    okLabel: 'Continuar',
    cancelLabel: 'Cancelar',
  });
}

function textoDoErro(e: unknown): string {
  return e instanceof Error ? e.message : String(e);
}

export async function novoFogo(): Promise<void> {
  if (!(await confirmarPerda())) return;
  const { novo, irPara } = useEstado.getState();
  novo();
  irPara('dados');
  useMensagens.getState().limpar();
}

/** Sem `caminho`, abre o diálogo de escolha de arquivo. */
export async function abrirFogo(caminho?: string): Promise<void> {
  if (!(await confirmarPerda())) return;
  try {
    const r = await abrirProjeto(caminho);
    if (!r) return;
    const { carregar, irPara } = useEstado.getState();
    carregar(r.projeto, r.caminho);
    irPara('dados');
    useMensagens.getState().limpar();
    // O fogo já está aberto; imagem ausente ou em outro fuso só gera aviso.
    await verificarImagemSalva();
  } catch (e) {
    if (e instanceof ArquivoNaoEncontrado) await esquecerRecente(e.caminho);
    useMensagens.getState().avisar({
      tipo: 'erro',
      texto: e instanceof ErroProjeto || e instanceof ArquivoNaoEncontrado ? e.message : `Não foi possível abrir o arquivo: ${textoDoErro(e)}`,
    });
  }
}

/** Fogo apagado ou movido: sai da lista de fogos recentes (lê, tira e grava; as outras preferências ficam). */
async function esquecerRecente(caminho: string): Promise<void> {
  try {
    const prefs = await lerPreferencias();
    await gravarPreferencias({ ...prefs, recentes: removerRecente(prefs.recentes, caminho) });
  } catch (e) {
    console.warn('Não foi possível tirar o fogo da lista de recentes.', e);
  }
}

async function lembrarLitologia(litologia: string): Promise<void> {
  try {
    const prefs = await lerPreferencias();
    const litologias = adicionarLitologia(prefs.litologias, litologia);
    await gravarPreferencias({ ...prefs, litologias });
  } catch (e) {
    console.warn('Não foi possível guardar a litologia nas sugestões.', e);
  }
}

export async function salvarFogo(): Promise<void> {
  const { projeto, caminho, marcarSalvo } = useEstado.getState();
  try {
    const salvo = await salvarProjeto(projeto, caminho ?? undefined);
    if (salvo === null) return;
    marcarSalvo(salvo);
    useMensagens.getState().avisar({ tipo: 'info', texto: `Fogo salvo em ${salvo}.` });
    await lembrarLitologia(projeto.fogo.litologia);
  } catch (e) {
    useMensagens.getState().avisar({
      tipo: 'erro',
      texto: e instanceof ErroProjeto ? e.message : `Não foi possível salvar o arquivo: ${textoDoErro(e)}`,
    });
  }
}
