import type { ResumoConferencia } from '../core/conferencia';
import { lerNumeroBR, mensagemNumeroAmbiguo, numeroAmbiguo } from '../saidas/importacao';
import { useEstado } from './estado';

export const MSG_PROFUNDIDADE = 'Digite a profundidade em metros, por exemplo 10,5.';
export const MSG_NEGATIVA = 'A profundidade não pode ser negativa.';
export const MSG_TOLERANCIA = 'Digite a tolerância em metros, maior que zero, por exemplo 0,5.';

export type CampoMedicao = 'perf' | 'desmonte';

export type LeituraMedicao = { ok: true; valor: number | null } | { ok: false; erro: string };

/** Campo vazio = não medido (null). Texto que não é número, negativo ou infinito = erro; nunca NaN. */
export function lerMedicao(texto: string): LeituraMedicao {
  if (texto.trim() === '') return { ok: true, valor: null };
  const n = lerNumeroBR(texto);
  if (numeroAmbiguo(texto)) return { ok: false, erro: mensagemNumeroAmbiguo(texto) };
  if (n === null || !Number.isFinite(n)) return { ok: false, erro: MSG_PROFUNDIDADE };
  if (n < 0) return { ok: false, erro: MSG_NEGATIVA };
  return { ok: true, valor: n };
}

export type LeituraTolerancia = { ok: true; valor: number } | { ok: false; erro: string };

/** Tolerância da conferência: número maior que zero. Usada na Medição e em Dados do fogo. */
export function lerTolerancia(texto: string): LeituraTolerancia {
  const n = lerNumeroBR(texto);
  if (numeroAmbiguo(texto)) return { ok: false, erro: mensagemNumeroAmbiguo(texto) };
  if (n === null || !Number.isFinite(n) || n <= 0) return { ok: false, erro: MSG_TOLERANCIA };
  return { ok: true, valor: n };
}

const decimais = (n: number, casas: number, grupos = true) =>
  n.toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas, useGrouping: grupos });

/** Texto de edição: vírgula decimal, sem milhar; null vira campo vazio. */
export function textoMedicao(valor: number | null | undefined): string {
  if (valor === null || valor === undefined || !Number.isFinite(valor)) return '';
  return valor.toLocaleString('pt-BR', { useGrouping: false, maximumFractionDigits: 6 });
}

/** Objetiva e outros metros exibidos com 1 decimal; "—" quando não há valor. */
export function formatarMetros(valor: number | null | undefined): string {
  return valor === null || valor === undefined || !Number.isFinite(valor) ? '—' : decimais(valor, 1);
}

/** Desvio com sinal explícito e 2 decimais: "+0,40", "−0,20", "0,00"; "—" quando nulo. */
export function formatarDesvio(valor: number | null): string {
  if (valor === null || !Number.isFinite(valor)) return '—';
  const texto = decimais(Math.abs(valor), 2);
  if (valor === 0 || texto === decimais(0, 2)) return texto;
  return `${valor > 0 ? '+' : '−'}${texto}`;
}

/** "66,7%"; "—" quando nenhum furo foi medido. */
export function formatarPercentualOk(resumo: ResumoConferencia, total: number): string {
  const medidos = total - resumo.nao_medido;
  return medidos > 0 ? `${decimais(resumo.percentualOk, 1)}%` : '—';
}

/** Grava a medição do furo da linha (0-based). Devolve a leitura para a tela mostrar o erro. */
export function confirmarMedicao(indice: number, campo: CampoMedicao, texto: string): LeituraMedicao {
  const leitura = lerMedicao(texto);
  if (!leitura.ok) return leitura;
  const atual = useEstado.getState().projeto.furos[indice]?.[campo] ?? null;
  if (atual !== leitura.valor) useEstado.getState().atualizarMedicaoIndice(indice, campo, leitura.valor);
  return leitura;
}
