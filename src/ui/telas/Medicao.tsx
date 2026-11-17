import { memo, useEffect, useId, useMemo, useRef, useState } from 'react';
import type { KeyboardEvent } from 'react';
import { resumirConferencia } from '../../core/conferencia';
import type { ResultadoConferencia, StatusFuro } from '../../core/conferencia';
import type { Furo } from '../../core/tipos';
import {
  confirmarMedicao,
  formatarDesvio,
  formatarMetros,
  formatarPercentualOk,
  lerTolerancia,
  textoMedicao,
} from '../acoesMedicao';
import type { CampoMedicao } from '../acoesMedicao';
import { Campo } from '../componentes/Campo';
import { Painel } from '../componentes/Painel';
import { Selo } from '../componentes/Selo';
import { useCalculos, useEstado } from '../estado';
import { useCompacto } from '../useCompacto';
import './DadosFogo.css';
import './Medicao.css';

const STATUS: StatusFuro[] = ['ok', 'raso', 'profundo', 'fechado', 'nao_perfurado', 'nao_medido'];

const idMedida = (campo: CampoMedicao, linha: number) => `pm-med-${campo}-${linha}`;
const ROTULO: Record<CampoMedicao, string> = { perf: 'Perf.', desmonte: 'Desmonte' };

interface CelulaProps {
  linha: number; // 1-based
  campo: CampoMedicao;
  nomeFuro: string;
  valor: number | null | undefined;
  ultima: boolean;
}

/** Texto livre enquanto em foco; grava só com Enter ou ao sair da célula. Esc cancela. */
function CelulaMedida({ linha, campo, nomeFuro, valor, ultima }: CelulaProps) {
  const idErro = useId();
  const [rascunho, setRascunho] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const emEdicao = useRef<string | null>(null);
  const salvo = textoMedicao(valor);

  const mudar = (t: string) => {
    emEdicao.current = t;
    setRascunho(t);
    setErro(null);
  };
  const encerrar = () => {
    emEdicao.current = null;
    setRascunho(null);
  };
  /** Devolve true se gravou (ou nada havia a gravar). */
  const confirmar = (): boolean => {
    const t = emEdicao.current;
    if (t === null) return true;
    if (t === salvo) {
      // nada mudou: não grava (nem arredonda valores com mais de 6 decimais)
      encerrar();
      return true;
    }
    const leitura = confirmarMedicao(linha - 1, campo, t);
    if (!leitura.ok) {
      setErro(leitura.erro);
      return false;
    }
    encerrar();
    return true;
  };
  const aoTeclar = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      encerrar();
      setErro(null);
      e.currentTarget.select();
      return;
    }
    if (e.key !== 'Enter') return;
    e.preventDefault();
    if (!confirmar()) return; // erro: o foco fica na célula para corrigir
    const proximo =
      campo === 'perf'
        ? idMedida('desmonte', linha)
        : ultima
          ? idMedida('desmonte', linha)
          : idMedida('perf', linha + 1);
    document.getElementById(proximo)?.focus();
  };

  return (
    <>
      <input
        id={idMedida(campo, linha)}
        className="pm-med__celula"
        aria-label={`${ROTULO[campo]} do furo ${nomeFuro}`}
        aria-invalid={erro ? true : undefined}
        aria-describedby={erro ? idErro : undefined}
        inputMode="decimal"
        autoComplete="off"
        spellCheck={false}
        value={rascunho ?? salvo}
        onFocus={(e) => {
          mudar(salvo);
          e.currentTarget.select();
        }}
        onChange={(e) => mudar(e.target.value)}
        onBlur={() => {
          if (!confirmar()) encerrar(); // erro: volta ao valor salvo e a mensagem fica
        }}
        onKeyDown={aoTeclar}
      />
      {erro && (
        <span id={idErro} role="alert" className="pm-med__erro">
          {erro}
        </span>
      )}
    </>
  );
}

interface LinhaProps {
  furo: Furo;
  linha: number;
  objetiva: number;
  conferencia: ResultadoConferencia;
  ultima: boolean;
}

const Linha = memo(function Linha({ furo, linha, objetiva, conferencia, ultima }: LinhaProps) {
  return (
    <tr className="pm-med__linha">
      <th scope="row" className="pm-med__furo">
        {furo.nome}
      </th>
      <td className="pm-med__objetiva">{formatarMetros(objetiva)}</td>
      <td className="pm-med__medida">
        <CelulaMedida linha={linha} campo="perf" nomeFuro={furo.nome} valor={furo.perf} ultima={ultima} />
      </td>
      <td className="pm-med__medida">
        <CelulaMedida linha={linha} campo="desmonte" nomeFuro={furo.nome} valor={furo.desmonte} ultima={ultima} />
      </td>
      <td>{formatarDesvio(conferencia.desvioPerf)}</td>
      <td>{formatarDesvio(conferencia.desvioDesmonte)}</td>
      <td>{formatarDesvio(conferencia.desvioDesmontePerf)}</td>
      <td className="pm-med__status">
        <Selo status={conferencia.status} />
      </td>
    </tr>
  );
});

function CampoTolerancia() {
  const tolerancia = useEstado((s) => s.projeto.fogo.tolerancia);
  const atualizarFogo = useEstado((s) => s.atualizarFogo);
  const [texto, setTexto] = useState(() => textoMedicao(tolerancia));
  const [erro, setErro] = useState<string | undefined>();
  const salvo = textoMedicao(tolerancia);

  // Valor trocado por fora (abrir outro fogo): reescreve o texto.
  useEffect(() => {
    setTexto(textoMedicao(tolerancia));
    setErro(undefined);
  }, [tolerancia]);

  /** Grava só ao confirmar (Enter ou sair do campo). Inválido: mostra o erro e volta ao valor salvo. */
  const confirmar = () => {
    if (texto === salvo) return;
    const leitura = lerTolerancia(texto);
    if (!leitura.ok) {
      setErro(leitura.erro);
      setTexto(salvo);
      return;
    }
    setErro(undefined);
    atualizarFogo({ tolerancia: leitura.valor });
  };

  return (
    <Campo
      className="pm-med__tolerancia"
      rotulo="Tolerância"
      unidade="m"
      inputMode="decimal"
      autoComplete="off"
      value={texto}
      erro={erro}
      onFocus={(e) => e.currentTarget.select()}
      onChange={(e) => {
        setTexto(e.target.value);
        setErro(undefined);
      }}
      onBlur={confirmar}
      onKeyDown={(e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          confirmar();
        } else if (e.key === 'Escape') {
          setTexto(salvo);
          setErro(undefined);
        }
      }}
    />
  );
}

function Resumo() {
  const { conferencia } = useCalculos();
  const resumo = useMemo(() => resumirConferencia(conferencia), [conferencia]);
  return (
    <Painel titulo="Resumo" grupo="conferencia" className="pm-med__resumo">
      <ul className="pm-med__contagens">
        {STATUS.map((s) => (
          <li key={s}>
            <Selo status={s} />
            <b>{resumo[s]}</b>
          </li>
        ))}
        <li className="pm-med__pct">
          <span>% OK</span>
          <b>{formatarPercentualOk(resumo, conferencia.length)}</b>
        </li>
      </ul>
    </Painel>
  );
}

export function Medicao() {
  const furos = useEstado((s) => s.projeto.furos);
  const { profundidades, conferencia } = useCalculos();
  // 800 px: no notebook de 1508 x 732 a grade precisa de pelo menos 8 linhas visíveis
  const compacto = useCompacto(800);

  return (
    <div className={compacto ? 'pm-med pm-med--compacto' : 'pm-med'}>
      <header className="pm-tela__cab">
        <h1>
          <small>1-4</small>Medição
        </h1>
        <p>Digite a profundidade medida pela perfuração e pelo desmonte. Enter confirma e passa para o próximo campo.</p>
        <CampoTolerancia />
      </header>

      {furos.length === 0 ? (
        <Painel titulo="Furos medidos" grupo="furos">
          <p className="pm-med__vazio">
            Nenhum furo para medir. Cole ou importe os furos na fase 1-2 (Furos) e volte aqui.
          </p>
        </Painel>
      ) : (
        <>
          <Resumo />
          <Painel titulo="Furos medidos" detalhe={`${furos.length} ${furos.length === 1 ? 'furo' : 'furos'}`} grupo="furos" className="pm-med__painel">
            <div className="pm-med__rolagem" role="group" aria-label="Grade de medição">
              <table className="pm-med__tabela">
                <colgroup>
                  <col className="pm-med__col-furo" />
                  <col className="pm-med__col-obj" />
                  <col className="pm-med__col-medida" />
                  <col className="pm-med__col-medida" />
                  <col className="pm-med__col-desvio" />
                  <col className="pm-med__col-desvio" />
                  <col className="pm-med__col-desvio-dif" />
                  <col className="pm-med__col-status" />
                </colgroup>
                <thead>
                  <tr>
                    <th scope="col" className="pm-med__esq">
                      Furo
                    </th>
                    <th scope="col">Objetiva</th>
                    <th scope="col">Perf.</th>
                    <th scope="col">Desmonte</th>
                    <th scope="col">Δ Perf.</th>
                    <th scope="col">Δ Desm.</th>
                    <th scope="col">Δ Desm.−Perf.</th>
                    <th scope="col" className="pm-med__esq">
                      Status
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
                      objetiva={profundidades[i]}
                      conferencia={conferencia[i]}
                      ultima={i === furos.length - 1}
                    />
                  ))}
                </tbody>
              </table>
            </div>
          </Painel>
        </>
      )}
    </div>
  );
}
