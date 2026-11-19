import { ask } from '@tauri-apps/plugin-dialog';
import type { Furo } from '../core/tipos';
import { escolherPlanilha, lerBinario } from '../plataforma/arquivos';
import { importarArquivo, importarTexto, mensagemNumeroAmbiguo } from '../saidas/importacao';
import type { ResultadoImportacao } from '../saidas/importacao';
import { create } from 'zustand';
import { temErroCritico, validarFuros } from '../core/validacao';
import { useEstado } from './estado';
import { tocarGatilho } from './gatilhos';
import { useMensagens } from './mensagens';

const MAX_LINHAS_LISTADAS = 15;
const MAX_AMBIGUOS_LISTADOS = 3;

/** Contador de importações bem-sucedidas: as pepitas do painel de totais piscam a cada incremento. */
export const useImportacoes = create<{ n: number }>(() => ({ n: 0 }));
function piscar() {
  useImportacoes.setState((s) => ({ n: s.n + 1 }));
}

function plural(n: number, singular: string, pluralTxt: string): string {
  return n === 1 ? singular : pluralTxt;
}

function textoDoErro(e: unknown): string {
  return e instanceof Error ? e.message : String(e);
}

function listarLinhas(linhas: number[]): string {
  const vistas = linhas.slice(0, MAX_LINHAS_LISTADAS).join(', ');
  const resto = linhas.length - MAX_LINHAS_LISTADAS;
  return resto > 0 ? `${vistas} e mais ${resto}` : vistas;
}

/** Texto do resultado de uma colagem ou importação. */
export function mensagemImportacao(r: ResultadoImportacao): string {
  const n = r.furos.length;
  let texto = `${n} ${plural(n, 'furo importado', 'furos importados')}.`;
  if (r.ignoradas.length > 0) {
    texto += ` ${plural(r.ignoradas.length, 'Linha ignorada', 'Linhas ignoradas')}: ${listarLinhas(r.ignoradas)}.`;
  }
  for (const a of r.ambiguos.slice(0, MAX_AMBIGUOS_LISTADOS)) {
    texto += ` Linha ${a.linha}: ${mensagemNumeroAmbiguo(a.texto)}`;
  }
  const resto = r.ambiguos.length - MAX_AMBIGUOS_LISTADOS;
  if (resto > 0) texto += ` E mais ${resto} ${plural(resto, 'número ambíguo', 'números ambíguos')}.`;
  return texto;
}

const MSG_NENHUM_FURO =
  'Nenhum furo reconhecido. Confira se as colunas são Furo, Norte, Leste e Cota, nessa ordem, e se Norte, Leste e Cota são números.';

/** Aplica o resultado: acrescenta (colagem) ou substitui (arquivo). Devolve quantos furos entraram. */
function aplicar(r: ResultadoImportacao, substituir: boolean): number {
  const { avisar } = useMensagens.getState();
  if (r.furos.length === 0) {
    avisar({ tipo: 'erro', texto: MSG_NENHUM_FURO });
    return 0;
  }
  const { projeto, definirFuros } = useEstado.getState();
  const furos = substituir ? r.furos : [...projeto.furos, ...r.furos];
  // O som vem antes de gravar os furos: assim ele vale no lugar do "fase" ou do "erro" que a mudança de estado dispararia.
  // Decide pelos erros dos FUROS: um erro de parâmetro que já existia (ex.: inclinação) não é culpa desta importação.
  const comErro = temErroCritico(validarFuros(furos, projeto.fogo));
  tocarGatilho(comErro ? 'erro' : 'moeda');
  definirFuros(furos);
  // número ambíguo deixa a linha com erro: a mensagem fica até ser fechada
  avisar({ tipo: r.ambiguos.length > 0 ? 'erro' : 'info', texto: mensagemImportacao(r) });
  piscar();
  return r.furos.length;
}

/** Colagem do Excel: os furos entram no fim da lista. */
export function colarTexto(texto: string): number {
  return aplicar(importarTexto(texto), false);
}

/** Importa CSV/XLSX escolhido pelo usuário. Devolve quantos furos entraram. */
export async function importarPlanilha(): Promise<number> {
  try {
    const caminho = await escolherPlanilha();
    if (!caminho) return 0;
    const nome = caminho.split(/[\\/]/).pop() ?? caminho;
    const resultado = await importarArquivo(nome, await lerBinario(caminho));
    const existentes = useEstado.getState().projeto.furos.length;
    if (existentes > 0 && resultado.furos.length > 0) {
      const confirmado = await ask(`Substituir os ${existentes} furos atuais pelos do arquivo?`, {
        title: 'PerfMine',
        kind: 'warning',
        okLabel: 'Substituir',
        cancelLabel: 'Cancelar',
      });
      if (!confirmado) return 0;
    }
    return aplicar(resultado, true);
  } catch (e) {
    useMensagens.getState().avisar({ tipo: 'erro', texto: `Não foi possível ler a planilha: ${textoDoErro(e).replace(/\.$/, '')}.` });
    return 0;
  }
}

export async function limparFuros(): Promise<void> {
  const n = useEstado.getState().projeto.furos.length;
  if (n === 0) return;
  try {
    const confirmado = await ask(`Apagar todos os ${n} furos deste fogo?`, {
      title: 'PerfMine',
      kind: 'warning',
      okLabel: 'Apagar',
      cancelLabel: 'Cancelar',
    });
    if (confirmado) useEstado.getState().definirFuros([]);
  } catch (e) {
    useMensagens.getState().avisar({ tipo: 'erro', texto: `Não foi possível apagar os furos: ${textoDoErro(e).replace(/\.$/, '')}.` });
  }
}

/**
 * Colagem em qualquer lugar da tela Furos. Um valor só dentro de uma célula fica com o campo;
 * colagem dentro de outros campos (fora da grade) também não é tocada.
 */
export function tratarColagem(e: ClipboardEvent): void {
  const texto = e.clipboardData?.getData('text');
  if (!texto) return;
  const alvo = e.target as HTMLElement | null;
  const emCampo = !!alvo && /^(INPUT|TEXTAREA|SELECT)$/.test(alvo.tagName);
  if (emCampo) {
    if (!alvo.closest('#pm-furos-grade')) return;
    if (!/[\t\r\n]/.test(texto.replace(/[\r\n]+$/, ''))) return;
  }
  e.preventDefault();
  colarTexto(texto);
}

export function apagarFuro(indice: number): void {
  const { projeto, definirFuros } = useEstado.getState();
  definirFuros(projeto.furos.filter((_, i) => i !== indice));
}

export type ColunaFuro = 'nome' | 'norte' | 'leste' | 'cota';

/** Troca um campo de um furo, sem alterar os demais objetos da lista. */
export function atualizarCelula(indice: number, campo: ColunaFuro, valor: string | number): void {
  const { projeto, definirFuros } = useEstado.getState();
  definirFuros(projeto.furos.map((f, i): Furo => (i === indice ? { ...f, [campo]: valor } : f)));
}
