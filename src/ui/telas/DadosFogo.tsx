import { useEffect, useId, useRef, useState } from 'react';
import type { Epsg, ParametrosFogo } from '../../core/tipos';
import type { BlocoInclinacao } from '../../core/validacao';
import { lerPreferencias } from '../../plataforma/arquivos';
import { lerNumeroBR, mensagemNumeroAmbiguo, numeroAmbiguo } from '../../saidas/importacao';
import { lerTolerancia } from '../acoesMedicao';
import { Campo } from '../componentes/Campo';
import { Painel } from '../componentes/Painel';
import { useCalculos, useEstado } from '../estado';
import './DadosFogo.css';

const MSG_NUMERO = 'Digite um número, por exemplo 302 ou 302,5.';
const AJUDA_INCLINACAO = 'Ângulo do furo em relação à vertical. 0° = furo vertical.';

/** Id estável do campo de inclinação de cada bloco (para focar a partir de outras telas). */
export const idInclinacao = (bloco: BlocoInclinacao) => `pm-dados-incl-${bloco}`;

/** Só apresentação: vírgula decimal, sem separador de milhar para não atrapalhar a digitação. */
function formatar(valor: number): string {
  return valor.toLocaleString('pt-BR', { useGrouping: false, maximumFractionDigits: 6 });
}

interface CampoNumeroProps {
  rotulo: string;
  unidade?: string;
  valor: number;
  aoMudar: (v: number) => void;
  id?: string;
  title?: string;
  className?: string;
  nota?: { nivel: 'erro' | 'aviso'; texto: string };
  /** Regra de leitura do campo; sem ela vale qualquer número finito. */
  ler?: (texto: string) => { ok: true; valor: number } | { ok: false; erro: string };
}

/** Qualquer número finito; "1.250" (ambíguo) tem mensagem própria. */
function lerQualquerNumero(texto: string): { ok: true; valor: number } | { ok: false; erro: string } {
  if (numeroAmbiguo(texto)) return { ok: false, erro: mensagemNumeroAmbiguo(texto) };
  const n = lerNumeroBR(texto);
  return n === null || !Number.isFinite(n) ? { ok: false, erro: MSG_NUMERO } : { ok: true, valor: n };
}

/** Mantém o texto digitado; só números válidos chegam ao estado. */
function CampoNumero({ rotulo, unidade, valor, aoMudar, id, title, className, nota, ler = lerQualquerNumero }: CampoNumeroProps) {
  const [texto, setTexto] = useState(() => formatar(valor));
  const [erro, setErro] = useState<string | undefined>();
  const ultimoEnviado = useRef(valor);

  // Valor trocado por fora (abrir outro fogo): reescreve o texto.
  useEffect(() => {
    if (valor !== ultimoEnviado.current) {
      ultimoEnviado.current = valor;
      setTexto(formatar(valor));
      setErro(undefined);
    }
  }, [valor]);

  return (
    <Campo
      rotulo={rotulo}
      unidade={unidade}
      id={id}
      title={title}
      className={className}
      nota={nota}
      inputMode="decimal"
      autoComplete="off"
      value={texto}
      erro={erro}
      onChange={(e) => {
        const bruto = e.target.value;
        setTexto(bruto);
        const leitura = ler(bruto);
        if (!leitura.ok) {
          setErro(leitura.erro);
          return;
        }
        setErro(undefined);
        ultimoEnviado.current = leitura.valor;
        aoMudar(leitura.valor);
      }}
    />
  );
}

/** Inclinação de um bloco: o aviso ou erro da validação aparece junto do campo. */
function CampoInclinacao({ bloco, valor, aoMudar }: { bloco: BlocoInclinacao; valor: number; aoMudar: (v: number) => void }) {
  const { problemas } = useCalculos();
  const p = problemas.find((x) => x.linha === 0 && x.bloco === bloco);
  return (
    <CampoNumero
      id={idInclinacao(bloco)}
      className="pm-dados__incl"
      rotulo="Inclinação (°)"
      title={AJUDA_INCLINACAO}
      valor={valor}
      aoMudar={aoMudar}
      nota={p && { nivel: p.nivel, texto: p.mensagem }}
    />
  );
}

const FUSOS: { epsg: Epsg; rotulo: string }[] = [
  { epsg: 31980, rotulo: '20S (EPSG 31980)' },
  { epsg: 31981, rotulo: '21S (EPSG 31981)' },
  { epsg: 31982, rotulo: '22S (EPSG 31982)' },
];

export function DadosFogo() {
  const fogo = useEstado((s) => s.projeto.fogo);
  const atualizarFogo = useEstado((s) => s.atualizarFogo);
  const [litologias, setLitologias] = useState<string[]>([]);
  const idLitologias = useId();
  const idFuso = useId();

  // Vindo de um problema na tela Furos: leva o foco ao campo de inclinação pedido.
  useEffect(() => {
    const pedido = useEstado.getState().focoInclinacao;
    if (!pedido) return;
    const campo = document.getElementById(idInclinacao(pedido));
    useEstado.getState().pedirFocoInclinacao(null);
    campo?.scrollIntoView?.({ block: 'center' });
    campo?.focus();
  }, []);

  useEffect(() => {
    let ativo = true;
    lerPreferencias()
      .then((p) => ativo && setLitologias(p.litologias))
      .catch(() => undefined);
    return () => {
      ativo = false;
    };
  }, []);

  const texto = (campo: keyof Pick<ParametrosFogo, 'numero' | 'poligono' | 'litologia' | 'operador' | 'turno'>) => ({
    value: fogo[campo],
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => atualizarFogo({ [campo]: e.target.value }),
  });

  return (
    <div className="pm-dados">
      <header className="pm-dados__cab">
        <h1>
          <small>1-1</small>Dados do fogo
        </h1>
        <p>Preencha o cabeçalho e os parâmetros. Eles definem a profundidade objetiva de cada furo, inclusive o efeito da inclinação.</p>
      </header>

      <div className="pm-dados__grade">
        <Painel titulo="Identificação" grupo="identificacao">
          <div className="pm-dados__campos">
            <Campo rotulo="Número do fogo" autoComplete="off" {...texto('numero')} />
            <Campo rotulo="Polígono" autoComplete="off" {...texto('poligono')} />
            <Campo
              rotulo="Data da marcação"
              type="date"
              value={fogo.dataMarcacao}
              onChange={(e) => atualizarFogo({ dataMarcacao: e.target.value })}
            />
            <Campo rotulo="Litologia" autoComplete="off" list={idLitologias} {...texto('litologia')} />
            <datalist id={idLitologias}>
              {litologias.map((l) => (
                <option key={l} value={l} />
              ))}
            </datalist>
            <Campo rotulo="Operador" autoComplete="off" {...texto('operador')} />
            <Campo rotulo="Turno" autoComplete="off" {...texto('turno')} />
          </div>
        </Painel>

        <Painel titulo="Cotas e malha" grupo="cotas">
          <div className="pm-dados__campos">
            <div className="pm-campo">
              <label htmlFor={idFuso} className="pm-campo__rotulo">
                Fuso
              </label>
              <select
                id={idFuso}
                className="pm-campo__entrada"
                value={fogo.fusoEpsg}
                onChange={(e) => atualizarFogo({ fusoEpsg: Number(e.target.value) as Epsg })}
              >
                {FUSOS.map((f) => (
                  <option key={f.epsg} value={f.epsg}>
                    {f.rotulo}
                  </option>
                ))}
              </select>
            </div>
            <CampoNumero rotulo="Cota objetiva" unidade="m" valor={fogo.cotaObjetiva} aoMudar={(v) => atualizarFogo({ cotaObjetiva: v })} />
            <CampoNumero rotulo="Altura do banco" unidade="m" valor={fogo.alturaBanco} aoMudar={(v) => atualizarFogo({ alturaBanco: v })} />
            <CampoNumero
              rotulo="Afastamento"
              unidade="m"
              valor={fogo.malha.afastamento}
              aoMudar={(v) => atualizarFogo({ malha: { ...fogo.malha, afastamento: v } })}
            />
            <CampoNumero
              rotulo="Espaçamento"
              unidade="m"
              valor={fogo.malha.espacamento}
              aoMudar={(v) => atualizarFogo({ malha: { ...fogo.malha, espacamento: v } })}
            />
          </div>
        </Painel>

        <Painel titulo="Produção" grupo="producao">
          <div className="pm-dados__campos">
            <CampoNumero
              rotulo="Diâmetro (produção)"
              unidade="pol"
              valor={fogo.producao.diametroPol}
              aoMudar={(v) => atualizarFogo({ producao: { ...fogo.producao, diametroPol: v } })}
            />
            <CampoNumero
              rotulo="Subfuração (produção)"
              unidade="m"
              valor={fogo.producao.subfuracao}
              aoMudar={(v) => atualizarFogo({ producao: { ...fogo.producao, subfuracao: v } })}
            />
            <CampoInclinacao
              bloco="producao"
              valor={fogo.producao.inclinacao}
              aoMudar={(v) => atualizarFogo({ producao: { ...fogo.producao, inclinacao: v } })}
            />
          </div>
        </Painel>

        <Painel titulo="Regularização (RC e RB)" grupo="regularizacao">
          <div className="pm-dados__campos">
            <CampoInclinacao
              bloco="regularizacao"
              valor={fogo.regularizacao.inclinacao}
              aoMudar={(v) => atualizarFogo({ regularizacao: { ...fogo.regularizacao, inclinacao: v } })}
            />
          </div>
        </Painel>

        <Painel titulo="Amortecimento" grupo="amortecimento">
          <div className="pm-dados__campos">
            <CampoNumero
              rotulo="Diâmetro (amortecimento)"
              unidade="pol"
              valor={fogo.amortecimento.diametroPol}
              aoMudar={(v) => atualizarFogo({ amortecimento: { ...fogo.amortecimento, diametroPol: v } })}
            />
            <CampoNumero
              rotulo="Subfuração (amortecimento)"
              unidade="m"
              valor={fogo.amortecimento.subfuracao}
              aoMudar={(v) => atualizarFogo({ amortecimento: { ...fogo.amortecimento, subfuracao: v } })}
            />
            <CampoNumero
              rotulo="Espaçamento (amortecimento)"
              unidade="m"
              valor={fogo.amortecimento.espacamento}
              aoMudar={(v) => atualizarFogo({ amortecimento: { ...fogo.amortecimento, espacamento: v } })}
            />
            <CampoInclinacao
              bloco="amortecimento"
              valor={fogo.amortecimento.inclinacao}
              aoMudar={(v) => atualizarFogo({ amortecimento: { ...fogo.amortecimento, inclinacao: v } })}
            />
          </div>
        </Painel>

        <Painel titulo="Conferência" grupo="conferencia">
          <div className="pm-dados__campos">
            <CampoNumero
              rotulo="Tolerância"
              unidade="m"
              valor={fogo.tolerancia}
              ler={lerTolerancia}
              aoMudar={(v) => atualizarFogo({ tolerancia: v })}
            />
          </div>
        </Painel>
      </div>
    </div>
  );
}
