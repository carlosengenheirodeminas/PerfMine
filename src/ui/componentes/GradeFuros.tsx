import { memo, useMemo, useRef, useState } from 'react';
import type { ClipboardEvent, KeyboardEvent, ReactElement } from 'react';
import { normalizarNome, ROTULO_TIPO } from '../../core/furos';
import type { Furo, TipoFuro } from '../../core/tipos';
import { lerNumeroBR } from '../../saidas/importacao';
import { apagarFuro, atualizarCelula, colarTexto } from '../acoesFuros';
import type { ColunaFuro } from '../acoesFuros';
import { useCalculos, useEstado } from '../estado';
import './GradeFuros.css';

export const idCelula = (coluna: ColunaFuro, linha: number) => `pm-furos-${coluna}-${linha}`;

const fmt = (n: number, min: number, max = min) =>
  Number.isFinite(n) ? n.toLocaleString('pt-BR', { minimumFractionDigits: min, maximumFractionDigits: max }) : '';
/** Texto de edição: vírgula decimal, sem separador de milhar. */
const fmtEdicao = (n: number) =>
  Number.isFinite(n) ? n.toLocaleString('pt-BR', { useGrouping: false, maximumFractionDigits: 6 }) : '';

function SimboloTipo({ tipo }: { tipo: TipoFuro }) {
  // Mesmos símbolos do croqui; a cor segue o texto do tema.
  const formas: Record<TipoFuro, ReactElement> = {
    producao: <circle cx="7" cy="7" r="5" fill="currentColor" />,
    extra: <circle cx="7" cy="7" r="4.5" fill="none" stroke="currentColor" strokeWidth="2" />,
    regularizacao_praca: <rect x="2" y="2" width="10" height="10" fill="currentColor" />,
    regularizacao_pe: <rect x="2.5" y="2.5" width="9" height="9" fill="none" stroke="currentColor" strokeWidth="2" />,
    amortecimento: <path d="M7 1.5 L12.5 12 H1.5Z" fill="currentColor" />,
  };
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true" className="pm-furos__simbolo">
      {formas[tipo]}
    </svg>
  );
}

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
  profundidade: number;
  erro: boolean;
}

const Linha = memo(function Linha({ furo, linha, tipo, profundidade, erro }: LinhaProps) {
  const confirmar = (coluna: ColunaFuro, texto: string) => {
    if (coluna === 'nome') atualizarCelula(linha - 1, coluna, normalizarNome(texto));
    else atualizarCelula(linha - 1, coluna, lerNumeroBR(texto) ?? NaN);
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
        <span className="pm-furos__tipo">
          <SimboloTipo tipo={tipo} />
          {ROTULO_TIPO[tipo]}
        </span>
      </td>
      <td className="pm-furos__prof">{Number.isFinite(profundidade) ? fmt(profundidade, 1) : '—'}</td>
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
  const { tipos, profundidades, problemas } = useCalculos();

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

  const aoColar = (e: ClipboardEvent<HTMLDivElement>) => {
    const texto = e.clipboardData.getData('text');
    if (!texto) return;
    const dentroDeCelula = (e.target as HTMLElement).tagName === 'INPUT';
    const multicelula = /[\t\r\n]/.test(texto.replace(/[\r\n]+$/, ''));
    if (dentroDeCelula && !multicelula) return; // um valor só: comportamento normal do campo
    e.preventDefault();
    colarTexto(texto);
  };

  return (
    <div
      id="pm-furos-grade"
      className="pm-furos__rolagem"
      tabIndex={0}
      role="group"
      aria-label="Grade de furos: cole aqui com Ctrl+V"
      onPaste={aoColar}
    >
      <table className="pm-furos__tabela">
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
            <th scope="col">Prof. objetiva (m)</th>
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
              profundidade={profundidades[i]}
              erro={linhasComErro.has(i + 1)}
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
