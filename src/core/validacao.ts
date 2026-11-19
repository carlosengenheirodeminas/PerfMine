import type { Furo, ParametrosFogo } from './tipos';
import { normalizarNome, profundidadeObjetiva } from './furos';

export type CodigoProblema =
  | 'nome_vazio' | 'nome_repetido' | 'numero_invalido' | 'fora_utm'
  | 'profundidade_nao_positiva' | 'nome_fora_padrao' | 'furo_isolado'
  | 'inclinacao_alta' | 'inclinacao_invalida';

/** Bloco de parâmetros que tem inclinação própria. */
export type BlocoInclinacao = 'producao' | 'regularizacao' | 'amortecimento';

export interface Problema {
  nivel: 'erro' | 'aviso';
  codigo: CodigoProblema;
  linha: number; // 1-based; 0 = parâmetro do fogo (sem linha na grade)
  /** Problema de parâmetro: bloco a que se refere (para a tela achar o campo sem ler a mensagem). */
  bloco?: BlocoInclinacao;
  furo?: string;
  mensagem: string;
}

const LESTE_MIN = 166_000;
const LESTE_MAX = 834_000;
const NORTE_MIN = 0;
const NORTE_MAX = 10_000_000;
const PADROES_NOME = [/^\d+$/, /^E\d+$/, /^RC\d+$/, /^RB\d+$/, /^A\d+$/];

const fmt = (n: number) => n.toLocaleString('pt-BR');

export function validarFuros(furos: Furo[], fogo: ParametrosFogo): Problema[] {
  const problemas: Problema[] = [];
  const primeiraLinha = new Map<string, number>();
  const validos: { linha: number; norte: number; leste: number }[] = [];

  furos.forEach((f, i) => {
    const linha = i + 1;
    const nome = normalizarNome(f.nome);

    if (nome === '') {
      problemas.push({
        nivel: 'erro', codigo: 'nome_vazio', linha,
        mensagem: `Linha ${linha} sem nome de furo. Informe o nome ou apague a linha.`,
      });
    } else {
      const primeira = primeiraLinha.get(nome);
      if (primeira === undefined) {
        primeiraLinha.set(nome, linha);
      } else {
        problemas.push({
          nivel: 'erro', codigo: 'nome_repetido', linha, furo: nome,
          mensagem: `Furo ${nome} repetido nas linhas ${primeira} e ${linha}. Renomeie ou apague uma das linhas.`,
        });
      }
      if (!PADROES_NOME.some((p) => p.test(nome))) {
        problemas.push({
          nivel: 'aviso', codigo: 'nome_fora_padrao', linha, furo: nome,
          mensagem: `Furo ${nome} fora do padrão de nomes (número, E, RC, RB ou A seguidos de número). Confira se o nome está correto.`,
        });
      }
    }

    const invalidos = [
      ['Norte', f.norte], ['Leste', f.leste], ['Cota', f.cota],
    ].filter(([, v]) => !Number.isFinite(v)).map(([c]) => c as string);
    if (invalidos.length > 0) {
      const lista = invalidos.length === 1 ? invalidos[0] : `${invalidos.slice(0, -1).join(', ')} e ${invalidos[invalidos.length - 1]}`;
      const predicado = invalidos.length === 1 ? 'não é número válido' : 'não são números válidos';
      problemas.push({
        nivel: 'erro', codigo: 'numero_invalido', linha, furo: nome || undefined,
        mensagem: `Linha ${linha}: ${lista} ${predicado}. Digite apenas números, com vírgula decimal.`,
      });
      return;
    }

    validos.push({ linha, norte: f.norte, leste: f.leste });
    const rotulo = nome || `da linha ${linha}`;

    if (f.leste < LESTE_MIN || f.leste > LESTE_MAX || f.norte < NORTE_MIN || f.norte > NORTE_MAX) {
      problemas.push({
        nivel: 'erro', codigo: 'fora_utm', linha, furo: nome || undefined,
        mensagem: `Furo ${rotulo} fora da faixa UTM Sul (Leste ${fmt(LESTE_MIN)} a ${fmt(LESTE_MAX)}, Norte 0 a ${fmt(NORTE_MAX)}). Corrija Norte e Leste.`,
      });
    }

    // Inclinação inválida dá NaN: a falha é do parâmetro (validarParametros), não de cada furo.
    if (profundidadeObjetiva(f, fogo) <= 0) {
      problemas.push({
        nivel: 'erro', codigo: 'profundidade_nao_positiva', linha, furo: nome || undefined,
        mensagem: `Furo ${rotulo} com profundidade objetiva menor ou igual a zero. Confira a cota do furo e a cota objetiva.`,
      });
    }
  });

  if (validos.length >= 2) {
    const limite = 5 * Math.max(fogo.malha.afastamento, fogo.malha.espacamento);
    for (const a of validos) {
      let menor = Infinity;
      for (const b of validos) {
        if (b === a) continue;
        menor = Math.min(menor, Math.hypot(a.norte - b.norte, a.leste - b.leste));
      }
      if (menor > limite) {
        const f = furos[a.linha - 1];
        const nome = normalizarNome(f.nome);
        problemas.push({
          nivel: 'aviso', codigo: 'furo_isolado', linha: a.linha, furo: nome || undefined,
          mensagem: `Furo ${nome || `da linha ${a.linha}`} a ${fmt(menor)} m do furo mais próximo (limite ${fmt(limite)} m). Confira Norte e Leste.`,
        });
      }
    }
  }

  return problemas.sort((x, y) => x.linha - y.linha);
}

const INCLINACAO_AVISO = 30;
const INCLINACAO_MAXIMA = 45;
const ORIENTACAO_INCLINACAO = `Use um valor entre 0° e ${INCLINACAO_MAXIMA}° (sem incluir ${INCLINACAO_MAXIMA}°).`;

/** Problemas dos parâmetros do fogo (linha 0, sem furo): por ora, a inclinação de cada bloco. */
export function validarParametros(fogo: ParametrosFogo): Problema[] {
  const blocos: [BlocoInclinacao, string, number][] = [
    ['producao', 'Produção', fogo.producao.inclinacao],
    ['amortecimento', 'Amortecimento', fogo.amortecimento.inclinacao],
    ['regularizacao', 'Regularização', fogo.regularizacao.inclinacao],
  ];
  const problemas: Problema[] = [];
  for (const [chave, bloco, v] of blocos) {
    if (!Number.isFinite(v)) {
      problemas.push({
        nivel: 'erro', codigo: 'inclinacao_invalida', linha: 0, bloco: chave,
        mensagem: `Inclinação do bloco ${bloco} não é número válido. Digite um valor de 0 a ${INCLINACAO_MAXIMA}°, com vírgula decimal.`,
      });
    } else if (v < 0) {
      problemas.push({
        nivel: 'erro', codigo: 'inclinacao_invalida', linha: 0, bloco: chave,
        mensagem: `A inclinação de ${bloco} (−${fmt(-v)}°) não pode ser negativa. ${ORIENTACAO_INCLINACAO}`,
      });
    } else if (v >= INCLINACAO_MAXIMA) {
      problemas.push({
        nivel: 'erro', codigo: 'inclinacao_invalida', linha: 0, bloco: chave,
        mensagem: `A inclinação de ${bloco} (${fmt(v)}°) é alta demais. ${ORIENTACAO_INCLINACAO}`,
      });
    } else if (v > INCLINACAO_AVISO) {
      problemas.push({
        nivel: 'aviso', codigo: 'inclinacao_alta', linha: 0, bloco: chave,
        mensagem: `Inclinação do bloco ${bloco} (${fmt(v)}°) acima de ${INCLINACAO_AVISO}°. Confira se o valor está correto.`,
      });
    }
  }
  return problemas;
}

export function temErroCritico(p: Problema[]): boolean {
  return p.some((x) => x.nivel === 'erro');
}
