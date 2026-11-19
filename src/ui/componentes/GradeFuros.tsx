import { memo, useMemo, useRef, useState } from 'react';
import type { KeyboardEvent } from 'react';
import { normalizarNome, ROTULO_TIPO, ROTULO_TIPO_CURTO } from '../../core/furos';
import type { Furo, TipoFuro } from '../../core/tipos';
import { lerNumeroBR, mensagemNumeroAmbiguo, numeroAmbiguo } from '../../saidas/importacao';
import { apagarFuro, atualizarCelula } from '../acoesFuros';
import type { ColunaFuro } from '../acoesFuros';
import { useCalculos, useEstado } from '../estado';
import { formatarInclinacao } from '../formatos';
import { SimboloTipo } from './SimboloTipo';
import './GradeFuros.css';

export const idCelula = (coluna: ColunaFuro, linha: number) => `pm-furos-${coluna}-${linha}`;

const fmt = (n: number, min: number, max = min) =>
  Number.isFinite(n) ? n.toLocaleString('pt-BR', { minimumFractionDigits: min, maximumFractionDigits: max }) : '';
/** Medida calculada: uma casa, ou "—" quando não existe (inclinação inválida). */
const fmtMedida = (n: number) => (Number.isFinite(n) ? fmt(n, 1) : '—');
/** Texto de edição: vírgula decimal, sem separador de milhar. */
const fmtEdicao = (n: number) =>
  Number.isFinite(n) ? n.toLocaleString('pt-BR', { useGrouping: false, maximumFractionDigits: 6 }) : '';

interface CelulaProps {
  linha: number; // 1-based
  coluna: ColunaFuro;
  valor: string | number;
  aoConfirmar: (coluna: ColunaFuro, texto: string) => void;
}

/** Texto livre enquanto em foco; só confirma (e recalcula) ao sair da célula ou com Enter. */
function Celula({ linha, coluna, valor, aoConfirmar }: CelulaProps) {
  const [rascunho, setRascunho] = useState<string | null>(null);
  const emEdicao = useRef<string | null>(null);
  const numerico = typeof valor === 'number';
  const rotulo = { nome: 'Nome do furo', norte: 'Norte', leste: 'Leste', cota: 'Cota' }[coluna];
  const inicial = typeof valor === 'number' ? fmtEdicao(valor) : valor;
  const exibido = typeof valor === 'number' ? fmt(valor, 2) : valor;

  const mudar = (t: string) => {
    emEdicao.current = t;
    setRascunho(t);
  };
  const confirmar = () => {
    const t = emEdicao.current;
    if (t === null) return;
    emEdicao.current = null;
    setRascunho(null);
    if (t !== inicial) aoConfirmar(coluna, t);
  };
  const aoTeclar = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    confirmar();
    document.getElementById(idCelula(coluna, linha + 1))?.focus();
  };

  return (
    <input
      id={idCelula(coluna, linha)}
      className="pm-furos__celula"
      aria-label={`${rotulo} da linha ${linha}`}
      aria-invalid={numerico && !Number.isFinite(valor) ? true : undefined}
      inputMode={numerico ? 'decimal' : 'text'}
      autoComplete="off"
      spellCheck={false}
      value={rascunho ?? exibido}
      onFocus={(e) => {
        mudar(inicial);
        e.currentTarget.select();
      }}
      onChange={(e) => mudar(e.target.value)}
      onBlur={confirmar}
      onKeyDown={aoTeclar}
    />
  );
}

interface LinhaProps {
  furo: Furo;
  linha: number;
  tipo: TipoFuro;
  altura: number;
  inclinacao: number;
  comprimento: number;
  erro: boolean;
  /** Mensagem de número ambíguo digitado numa célula (null limpa). */
  aoAvisar: (mensagem: string | null) => void;
}

const Linha = memo(function Linha({ furo, linha, tipo, altura, inclinacao, comprimento, erro, aoAvisar }: LinhaProps) {
  const confirmar = (coluna: ColunaFuro, texto: string) => {
    if (coluna === 'nome') {
      atualizarCelula(linha - 1, coluna, normalizarNome(texto));
      return;
    }
    if (numeroAmbiguo(texto)) {
      // não grava: o valor anterior fica e a mensagem diz como escrever
      aoAvisar(`Linha ${linha}: ${mensagemNumeroAmbiguo(texto)}`);
      return;
    }
    aoAvisar(null);
    atualizarCelula(linha - 1, coluna, lerNumeroBR(texto) ?? NaN);
  };
  return (
    <tr className={erro ? 'pm-furos__linha pm-furos__linha--erro' : 'pm-furos__linha'}>
      <td className="pm-furos__n pm-furos__esq">
        {erro ? (
          <span role="img" aria-label="Linha com erro" className="pm-furos__alerta">
            !
          </span>
        ) : (
          linha
        )}
      </td>
      <td className="pm-furos__esq pm-furos__nome">
        <Celula linha={linha} coluna="nome" valor={furo.nome} aoConfirmar={confirmar} />
      </td>
      <td>
        <Celula linha={linha} coluna="norte" valor={furo.norte} aoConfirmar={confirmar} />
      </td>
      <td>
        <Celula linha={linha} coluna="leste" valor={furo.leste} aoConfirmar={confirmar} />
      </td>
      <td>
        <Celula linha={linha} coluna="cota" valor={furo.cota} aoConfirmar={confirmar} />
      </td>
      <td className="pm-furos__esq">
        <span className="pm-furos__tipo" title={ROTULO_TIPO[tipo]}>
          <SimboloTipo tipo={tipo} />
          <span aria-hidden="true">{ROTULO_TIPO_CURTO[tipo]}</span>
          <span className="pm-furos__so-leitor">{ROTULO_TIPO[tipo]}</span>
        </span>
      </td>
      <td className="pm-furos__alt">{fmtMedida(altura)}</td>
      <td className="pm-furos__incl">{formatarInclinacao(inclinacao)}</td>
      <td className="pm-furos__prof">{fmtMedida(comprimento)}</td>
      <td className="pm-furos__apagar">
        <button
          type="button"
          className="pm-furos__apagar-botao"
          aria-label={`Apagar furo ${furo.nome || '(sem nome)'} (linha ${linha})`}
          onClick={() => apagarFuro(linha - 1)}
        >
          ×
        </button>
      </td>
    </tr>
  );
});

export function GradeFuros() {
  const furos = useEstado((s) => s.projeto.furos);
  const { tipos, alturas, inclinacoes, profundidades, problemas } = useCalculos();
  const [ambiguo, setAmbiguo] = useState<string | null>(null);

  // Linhas com erro; nome repetido destaca todas as linhas com aquele nome.
  const linhasComErro = useMemo(() => {
    const conj = new Set<number>();
    const repetidos = new Set<string>();
    for (const p of problemas) {
      if (p.nivel !== 'erro') continue;
      conj.add(p.linha);
      if (p.codigo === 'nome_repetido' && p.furo) repetidos.add(p.furo);
    }
    if (repetidos.size > 0) {
      furos.forEach((f, i) => {
        if (repetidos.has(normalizarNome(f.nome))) conj.add(i + 1);
      });
    }
    return conj;
  }, [problemas, furos]);

  return (
    <div
      id="pm-furos-grade"
      className="pm-furos__rolagem"
      tabIndex={0}
      role="group"
      aria-label="Grade de furos: cole aqui com Ctrl+V"
    >
      {ambiguo && (
        <p role="alert" className="pm-furos__ambiguo">
          {ambiguo}
        </p>
      )}
      <table className="pm-furos__tabela">
        <colgroup>
          <col className="pm-furos__col-n" />
          <col className="pm-furos__col-nome" />
          <col className="pm-furos__col-norte" />
          <col className="pm-furos__col-leste" />
          <col className="pm-furos__col-cota" />
          <col className="pm-furos__col-tipo" />
          <col className="pm-furos__col-alt" />
          <col className="pm-furos__col-incl" />
          <col className="pm-furos__col-prof" />
          <col className="pm-furos__col-apagar" />
        </colgroup>
        <thead>
          <tr>
            <th scope="col" className="pm-furos__esq">
              #
            </th>
            <th scope="col" className="pm-furos__esq">
              Furo
            </th>
            <th scope="col">Norte (m)</th>
            <th scope="col">Leste (m)</th>
            <th scope="col">Cota (m)</th>
            <th scope="col" className="pm-furos__esq">
              Tipo
            </th>
            {/* janela pequena: título curto na tela; o nome completo (com a unidade) fica no aria-label */}
            <th scope="col" aria-label="Altura vertical (m)">
              <span className="pm-furos__th-longo">Altura vertical (m)</span>
              <span className="pm-furos__th-curto">Altura</span>
            </th>
            <th scope="col" aria-label="Inclinação (°)" title="Inclinação em relação à vertical (°)">
              <span className="pm-furos__th-longo">Inclinação</span>
              <span className="pm-furos__th-curto">Incl.</span>
            </th>
            <th scope="col" aria-label="Comprimento (m)">
              <span className="pm-furos__th-longo">Comprimento (m)</span>
              <span className="pm-furos__th-curto">Compr.</span>
            </th>
            <th scope="col" className="pm-furos__apagar">
              <span className="pm-furos__so-leitor">Apagar</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {furos.map((f, i) => (
            <Linha
              // o índice é a identidade da linha: os nomes podem se repetir
              key={i}
              furo={f}
              linha={i + 1}
              tipo={tipos[i]}
              altura={alturas[i]}
              inclinacao={inclinacoes[i]}
              comprimento={profundidades[i]}
              erro={linhasComErro.has(i + 1)}
              aoAvisar={setAmbiguo}
            />
          ))}
        </tbody>
      </table>
      {furos.length === 0 && (
        <p className="pm-furos__vazio">Cole aqui as colunas Furo, Norte, Leste e Cota copiadas do Excel (Ctrl+V).</p>
      )}
    </div>
  );
}
