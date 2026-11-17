import { z } from 'zod';
import type { Projeto } from './tipos';

export const EXTENSAO_PROJETO = 'perf';
export const VERSAO_PROJETO = 2;

export type CodigoErroProjeto = 'versao_futura' | 'corrompido' | 'invalido';

export class ErroProjeto extends Error {
  readonly codigo: CodigoErroProjeto;
  constructor(codigo: CodigoErroProjeto, mensagem: string) {
    super(mensagem);
    this.name = 'ErroProjeto';
    this.codigo = codigo;
    Object.setPrototypeOf(this, ErroProjeto.prototype);
  }
}

const MSG_VERSAO_FUTURA = 'Este arquivo foi criado por uma versão mais nova do PerfMine. Atualize o app para abri-lo.';
const MSG_CORROMPIDO = 'O arquivo do fogo está corrompido ou incompleto e não pode ser aberto. Nada foi alterado no arquivo.';

// Célula numérica do furo: JSON grava NaN como null; ao ler, null volta a ser NaN
// (célula inválida que a validação da Tarefa 3 sinaliza), sem tratar como arquivo corrompido.
const celula = z.union([z.number(), z.nan(), z.null()]).transform((v) => v ?? NaN);

const pontoUTM = z.object({ norte: z.number(), leste: z.number() });

const esquemaFuro = z.object({
  nome: z.string(),
  norte: celula,
  leste: celula,
  cota: celula,
  perf: z.number().nullable().optional(),
  desmonte: z.number().nullable().optional(),
});

const esquemaPontoControle = z.object({
  px: z.number(),
  py: z.number(),
  norte: z.number(),
  leste: z.number(),
  furo: z.string().optional(),
});

const esquemaProjeto = z.object({
  versao: z.literal(2),
  fogo: z.object({
    numero: z.string(),
    poligono: z.string(),
    dataMarcacao: z.string(),
    litologia: z.string(),
    operador: z.string(),
    turno: z.string(),
    fusoEpsg: z.union([z.literal(31980), z.literal(31981), z.literal(31982)]),
    cotaObjetiva: z.number(),
    alturaBanco: z.number(),
    malha: z.object({ afastamento: z.number(), espacamento: z.number() }),
    producao: z.object({ diametroPol: z.number(), subfuracao: z.number(), inclinacao: z.number().finite() }),
    amortecimento: z.object({ diametroPol: z.number(), subfuracao: z.number(), espacamento: z.number(), inclinacao: z.number().finite() }),
    regularizacao: z.object({ inclinacao: z.number().finite() }),
    tolerancia: z.number(),
  }),
  furos: z.array(esquemaFuro),
  poligonoFogo: z.object({ automatico: z.boolean(), vertices: z.array(pontoUTM) }),
  imagem: z
    .object({
      caminho: z.string(),
      tipo: z.union([z.literal('geotiff'), z.literal('foto')]),
      pontosControle: z.array(esquemaPontoControle).optional(),
      opacidade: z.number(),
    })
    .optional(),
  croqui: z.object({ escalaFonte: z.number() }),
});

function dataLocalHoje(): string {
  const d = new Date();
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  return `${d.getFullYear()}-${mm}-${dd}`;
}

export function novoProjeto(): Projeto {
  return {
    versao: 2,
    fogo: {
      numero: '',
      poligono: '',
      dataMarcacao: dataLocalHoje(),
      litologia: '',
      operador: '',
      turno: '',
      fusoEpsg: 31981,
      cotaObjetiva: 0,
      alturaBanco: 10,
      malha: { afastamento: 4, espacamento: 4.5 },
      producao: { diametroPol: 3.5, subfuracao: 1.0, inclinacao: 0 },
      amortecimento: { diametroPol: 3, subfuracao: 0.5, espacamento: 2, inclinacao: 0 },
      regularizacao: { inclinacao: 0 },
      tolerancia: 0.5,
    },
    furos: [],
    poligonoFogo: { automatico: true, vertices: [] },
    croqui: { escalaFonte: 1 },
  };
}

const ROTULO_CAMPO_FOGO: Record<string, string> = {
  cotaObjetiva: 'Cota objetiva',
  alturaBanco: 'Altura do banco',
  tolerancia: 'Tolerância',
  'malha.afastamento': 'Afastamento',
  'malha.espacamento': 'Espaçamento',
  'producao.diametroPol': 'Diâmetro (produção)',
  'producao.subfuracao': 'Subfuração (produção)',
  'amortecimento.diametroPol': 'Diâmetro (amortecimento)',
  'amortecimento.subfuracao': 'Subfuração (amortecimento)',
  'amortecimento.espacamento': 'Espaçamento (amortecimento)',
  'producao.inclinacao': 'Inclinação (produção)',
  'amortecimento.inclinacao': 'Inclinação (amortecimento)',
  'regularizacao.inclinacao': 'Inclinação (regularização)',
};
const ROTULO_CAMPO_FURO: Record<string, string> = {
  norte: 'Norte', leste: 'Leste', cota: 'Cota', perf: 'Perf.', desmonte: 'Desmonte',
};

function mensagemInvalido(p: Projeto, caminho: PropertyKey[]): string {
  const prefixo = 'Não foi possível salvar: ';
  const sufixo = ' e salve de novo.';
  const [raiz, a, b] = caminho;
  if (raiz === 'fogo' && typeof a === 'string') {
    const chave = typeof b === 'string' ? `${a}.${b}` : a;
    const rotulo = ROTULO_CAMPO_FOGO[chave];
    if (rotulo) return `${prefixo}o campo ${rotulo} não tem um número válido. Corrija o valor nos Dados do fogo${sufixo}`;
  }
  if (raiz === 'furos' && typeof a === 'number' && typeof b === 'string' && ROTULO_CAMPO_FURO[b]) {
    const nome = p.furos[a]?.nome ?? '';
    return `${prefixo}o furo ${nome} (linha ${a + 1}) tem ${ROTULO_CAMPO_FURO[b]} inválido. Corrija o valor${sufixo}`;
  }
  return `${prefixo}valor inválido em ${caminho.map(String).join('.')}. Corrija o valor${sufixo}`;
}

/** Passa pelo schema antes de gravar: chaves desconhecidas (valores derivados) são descartadas. */
export function serializarProjeto(p: Projeto): string {
  const r = esquemaProjeto.safeParse(p);
  if (!r.success) throw new ErroProjeto('invalido', mensagemInvalido(p, r.error.issues[0].path));
  return JSON.stringify(r.data, null, 2);
}

/** Versão 1 não tinha inclinação: os três blocos abrem com 0° (vertical). Tolerante a arquivo incompleto (o Zod decide depois). */
export function migrarV1ParaV2(bruto: unknown): unknown {
  if (typeof bruto !== 'object' || bruto === null || Array.isArray(bruto)) return bruto;
  const p = bruto as Record<string, unknown>;
  const f = p.fogo;
  if (typeof f !== 'object' || f === null || Array.isArray(f)) return { ...p, versao: 2 };
  const fogo = f as Record<string, unknown>;
  const comInclinacao = (b: unknown): unknown =>
    typeof b === 'object' && b !== null && !Array.isArray(b) ? { ...(b as object), inclinacao: 0 } : b;
  return {
    ...p,
    versao: 2,
    fogo: {
      ...fogo,
      producao: comInclinacao(fogo.producao),
      amortecimento: comInclinacao(fogo.amortecimento),
      regularizacao: { inclinacao: 0 },
    },
  };
}

export function lerProjeto(texto: string): Projeto {
  let bruto: unknown;
  try {
    bruto = JSON.parse(texto);
  } catch {
    throw new ErroProjeto('corrompido', MSG_CORROMPIDO);
  }
  if (typeof bruto === 'object' && bruto !== null && !Array.isArray(bruto)) {
    const v = (bruto as { versao?: unknown }).versao;
    if (typeof v === 'number' && v > VERSAO_PROJETO) throw new ErroProjeto('versao_futura', MSG_VERSAO_FUTURA);
    if (v === 1) bruto = migrarV1ParaV2(bruto);
  }
  const r = esquemaProjeto.safeParse(bruto);
  if (!r.success) throw new ErroProjeto('corrompido', MSG_CORROMPIDO);
  return r.data as Projeto;
}
