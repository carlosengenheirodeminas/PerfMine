import * as XLSX from 'xlsx';
import type { Furo } from '../core/tipos';
import { normalizarNome } from '../core/furos';

/** Número que o texto escreveu de forma ambígua, com a linha (1-based) do arquivo ou da colagem. */
export interface NumeroAmbiguo {
  linha: number;
  texto: string;
}

export interface ResultadoImportacao {
  furos: Furo[];
  ignoradas: number[];
  ambiguos: NumeroAmbiguo[];
}

type Celula = string | number | boolean | Date | null | undefined;

const semEspacos = (texto: string) => texto.replace(/[\s   ]+/g, '');
const PADRAO_AMBIGUO = /^([+\-−]?)(\d{1,3})\.(\d{3})$/;

/**
 * "1.250" pode ser mil duzentos e cinquenta (milhar) ou um e vinte e cinco centésimos (decimal).
 * Só vale para UM ponto, nenhuma vírgula e exatamente 3 dígitos depois do ponto, com até 3 antes dele.
 */
export function numeroAmbiguo(texto: string): boolean {
  return PADRAO_AMBIGUO.test(semEspacos(texto));
}

/** Mensagem para o número ambíguo, com o texto digitado e as duas leituras possíveis. */
export function mensagemNumeroAmbiguo(texto: string): string {
  const m = PADRAO_AMBIGUO.exec(semEspacos(texto));
  if (!m) return `"${texto.trim()}" não é um número válido.`;
  const [, sinal, inteiro, decimais] = m;
  const aparado = decimais.replace(/0+$/, '');
  return `"${texto.trim()}" é ambíguo: escreva ${sinal}${inteiro}${decimais} ou ${sinal}${inteiro},${aparado === '' ? '0' : aparado}.`;
}

/** Lê número em formato brasileiro ou internacional. Inválido, ambíguo ("1.250") ou vazio → null. */
export function lerNumeroBR(texto: string): number | null {
  if (numeroAmbiguo(texto)) return null;
  let t = texto.replace(/[\s\u00A0\u2009\u202F]+/g, '');
  if (t === '') return null;
  let sinal = 1;
  if (t[0] === '+' || t[0] === '-' || t[0] === '−') {
    if (t[0] !== '+') sinal = -1;
    t = t.slice(1);
  }
  if (!/^[0-9.,]+$/.test(t) || !/[0-9]/.test(t)) return null;

  const pontos = t.split('.').length - 1;
  const virgulas = t.split(',').length - 1;
  let normal: string;
  if (pontos > 0 && virgulas > 0) {
    const decimal = t.lastIndexOf('.') > t.lastIndexOf(',') ? '.' : ',';
    const outro = decimal === '.' ? ',' : '.';
    normal = t.split(outro).join('');
    if (normal.split(decimal).length > 2) return null;
    normal = normal.replace(decimal, '.');
  } else if (virgulas > 0) {
    if (virgulas > 1) return null;
    normal = t.replace(',', '.');
  } else if (pontos > 1) {
    normal = t.split('.').join('');
  } else {
    normal = t;
  }
  const n = Number(normal) * sinal;
  return Number.isFinite(n) ? n : null;
}

function numeroDaCelula(c: Celula): number | null {
  if (typeof c === 'number') return Number.isFinite(c) ? c : null;
  if (typeof c === 'string') return lerNumeroBR(c);
  return null;
}

function textoDaCelula(c: Celula): string {
  return c === null || c === undefined ? '' : String(c).trim();
}

type Campo = 'nome' | 'norte' | 'leste' | 'cota';
type Colunas = Record<Campo, number>;

const SINONIMOS: Record<string, Campo> = {
  furo: 'nome', nome: 'nome',
  norte: 'norte', n: 'norte', y: 'norte',
  leste: 'leste', este: 'leste', e: 'leste', x: 'leste',
  cota: 'cota', z: 'cota', elevacao: 'cota',
};

/** Título sem maiúsculas, acentos, espaços e unidades entre parênteses: "Norte (m)" → "norte". */
function normalizarTitulo(c: Celula): string {
  return textoDaCelula(c)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\([^)]*\)/g, '')
    .replace(/\s+/g, '');
}

const LINHAS_PARA_PROCURAR_TITULO = 10;

/** Procura, entre as primeiras linhas não vazias, a que traz os 4 títulos (em qualquer coluna). */
function acharCabecalho(linhas: Celula[][]): { indice: number; colunas: Colunas } | null {
  let vistas = 0;
  for (let i = 0; i < linhas.length && vistas < LINHAS_PARA_PROCURAR_TITULO; i++) {
    if (linhas[i].every((c) => textoDaCelula(c) === '')) continue;
    vistas++;
    const achados: Partial<Colunas> = {};
    linhas[i].forEach((c, j) => {
      const campo = SINONIMOS[normalizarTitulo(c)];
      if (campo && achados[campo] === undefined) achados[campo] = j;
    });
    if (achados.nome !== undefined && achados.norte !== undefined && achados.leste !== undefined && achados.cota !== undefined) {
      return { indice: i, colunas: achados as Colunas };
    }
  }
  return null;
}

const COLUNAS_POSICAO: Colunas = { nome: 0, norte: 1, leste: 2, cota: 3 };

/** Rotina única para texto e planilha: cada item de `linhas` é a linha N+1 do original. */
function processarLinhas(linhas: Celula[][]): ResultadoImportacao {
  const furos: Furo[] = [];
  const ignoradas: number[] = [];
  const ambiguos: NumeroAmbiguo[] = [];
  const achado = acharCabecalho(linhas);
  const col = achado?.colunas ?? COLUNAS_POSICAO;
  let primeiraNaoVazia = true;
  linhas.forEach((celulas, i) => {
    if (celulas.every((c) => textoDaCelula(c) === '')) return;
    const numeroLinha = i + 1;
    if (achado) {
      if (i <= achado.indice) {
        ignoradas.push(numeroLinha); // título do arquivo, linhas acima e o próprio cabeçalho
        return;
      }
      // numeração sem dados (como na planilha original): nem furo, nem aviso
      const mapeadas = Object.values(col) as number[];
      if (mapeadas.every((j) => textoDaCelula(celulas[j]) === '')) return;
      if (celulas.length <= Math.max(...mapeadas)) {
        ignoradas.push(numeroLinha); // linha curta demais para os campos do cabeçalho
        return;
      }
    } else {
      const cabecalho = primeiraNaoVazia;
      primeiraNaoVazia = false;
      const norteAmbiguo = typeof celulas[1] === 'string' && numeroAmbiguo(celulas[1]);
      if (cabecalho && numeroDaCelula(celulas[1]) === null && !norteAmbiguo) {
        ignoradas.push(numeroLinha);
        return;
      }
      if (celulas.length < 4) {
        ignoradas.push(numeroLinha);
        return;
      }
    }
    const num = (c: Celula) => {
      if (typeof c === 'string' && numeroAmbiguo(c)) ambiguos.push({ linha: numeroLinha, texto: c.trim() });
      return numeroDaCelula(c) ?? NaN;
    };
    furos.push({
      nome: normalizarNome(textoDaCelula(celulas[col.nome])),
      norte: num(celulas[col.norte]),
      leste: num(celulas[col.leste]),
      cota: num(celulas[col.cota]),
    });
  });
  return { furos, ignoradas, ambiguos };
}

function semAspas(campo: string): string {
  const t = campo.trim();
  return t.length >= 2 && t.startsWith('"') && t.endsWith('"') ? t.slice(1, -1).trim() : t;
}

export function importarTexto(texto: string): ResultadoImportacao {
  const linhas = texto.split(/\r\n|\n|\r/);
  const separador = linhas.some((l) => l.includes('\t')) ? '\t' : linhas.some((l) => l.includes(';')) ? ';' : ',';
  return processarLinhas(linhas.map((l) => l.split(separador).map(semAspas)));
}

function decodificar(bytes: ArrayBuffer): string {
  let texto: string;
  try {
    texto = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    texto = new TextDecoder('windows-1252').decode(bytes);
  }
  return texto.replace(/^\uFEFF/, '');
}

export async function importarArquivo(nome: string, bytes: ArrayBuffer): Promise<ResultadoImportacao> {
  const ext = /\.[^.\/]*$/.exec(nome)?.[0].toLowerCase() ?? '';
  if (ext === '.csv' || ext === '.txt') return importarTexto(decodificar(bytes));
  if (ext === '.xlsx' || ext === '.xlsm' || ext === '.xls') {
    const livro = XLSX.read(new Uint8Array(bytes), { type: 'array' });
    const planilha = livro.Sheets[livro.SheetNames[0]];
    if (!planilha) return { furos: [], ignoradas: [], ambiguos: [] };
    // blankrows: true mantém a numeração das linhas do arquivo original; defval: null completa células finais vazias (como o CSV).
    const linhas = XLSX.utils.sheet_to_json<Celula[]>(planilha, { header: 1, blankrows: true, raw: true, defval: null });
    return processarLinhas(linhas);
  }
  throw new Error(`Formato de arquivo não suportado: ${ext || nome}. Use CSV, TXT, XLSX, XLSM ou XLS.`);
}
