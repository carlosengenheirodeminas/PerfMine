import { arredondarExcel } from '../../core/arredondar';
import type { Problema } from '../../core/validacao';

export const ESCALA_FONTE_MIN = 0.7;
export const ESCALA_FONTE_MAX = 1.5;
const PASSO = 0.1;

/** Escala de fonte realmente usada (tela e PDF): limita a [0,7; 1,5]; vazio, zero, negativo ou não finito vale 1. */
export function escalaFonteEfetiva(escala: number): number {
  if (!Number.isFinite(escala) || escala <= 0) return 1;
  return Math.min(ESCALA_FONTE_MAX, Math.max(ESCALA_FONTE_MIN, arredondarExcel(escala, 1)));
}

/** Próxima escala de fonte do croqui: passos de 0,1 entre 0,7 e 1,5. `direcao` = +1 (maior) ou -1 (menor). */
export function passoEscalaFonte(atual: number, direcao: 1 | -1): number {
  const alvo = arredondarExcel(atual + direcao * PASSO, 1);
  return Math.min(ESCALA_FONTE_MAX, Math.max(ESCALA_FONTE_MIN, alvo));
}

export const percentualFonte = (escala: number) => `${arredondarExcel(escala * 100, 0)}%`;

/** Aviso de rótulos que se cruzam na folha e na fonte escolhidas; null quando não há. */
export function textoSobreposicao(n: number): string | null {
  if (n <= 0) return null;
  const sufixo = 'experimente A3 ou diminuir a fonte';
  return n === 1 ? `1 rótulo sobreposto — ${sufixo}` : `${n} rótulos sobrepostos — ${sufixo}`;
}

/** `Fogo_<numero>_Medicao.pdf` / `Fogo_<numero>_Croqui.pdf`, sem caracteres proibidos em nome de arquivo. */
export function nomeSugeridoPdf(numero: string, tipo: 'medicao' | 'croqui'): string {
  const limpo = numero.trim().replace(/[\/:*?"<>|\s]+/g, '_').replace(/^_+|_+$/g, '');
  const sufixo = tipo === 'medicao' ? 'Medicao' : 'Croqui';
  return limpo ? `Fogo_${limpo}_${sufixo}.pdf` : `Fogo_${sufixo}.pdf`;
}

/** Onde estão os erros críticos: nos furos (fase 1-2) ou nos parâmetros do fogo (fase 1-1, problema com `bloco`). */
export function classificarErros(problemas: Problema[]): { furos: boolean; dados: boolean } {
  const erros = problemas.filter((p) => p.nivel === 'erro');
  return { dados: erros.some((p) => p.bloco !== undefined), furos: erros.some((p) => p.bloco === undefined) };
}
