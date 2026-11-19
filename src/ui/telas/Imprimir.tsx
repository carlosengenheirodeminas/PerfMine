import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { salvarPdf } from '../../plataforma/arquivos';
import { gerarPdfCroqui } from '../../saidas/pdfCroqui';
import type { OpcoesCroqui } from '../../saidas/pdfCroqui';
import { gerarPdfMedicao } from '../../saidas/pdfMedicao';
import type { BlocoInclinacao } from '../../core/validacao';
import type { Projeto } from '../../core/tipos';
import type { Folha } from '../../geo/escala';
import { Botao } from '../componentes/Botao';
import { Painel } from '../componentes/Painel';
import { comemorar } from '../comemoracao';
import { useCalculos, useEstado } from '../estado';
import type { PdfsSalvos } from '../estado';
import {
  ESCALA_FONTE_MAX,
  ESCALA_FONTE_MIN,
  classificarErros,
  escalaFonteEfetiva,
  nomeSugeridoPdf,
  passoEscalaFonte,
  percentualFonte,
  textoSobreposicao,
} from '../imprimir/regras';
import { tocarGatilho } from '../gatilhos';
import { useMensagens } from '../mensagens';
import { layoutDoCroqui } from '../croqui/quadro';
import { furoValido } from '../croqui/rotulos';
import { mapeamentoDaImagem } from '../mapa/imagem';
import { useImagemExibivelComMotivo } from '../mapa/useImagemExibivel';
import { useCompacto } from '../useCompacto';
import './DadosFogo.css';
import './Imprimir.css';

/** Espera depois da última escolha antes de regerar os PDFs. */
export const ATRASO_PREVIA_MS = 300;

type Aba = 'medicao' | 'croqui';
const ABAS: { id: Aba; rotulo: string }[] = [
  { id: 'medicao', rotulo: 'Planilha de Medição' },
  { id: 'croqui', rotulo: 'Croqui' },
];

const AVISO_SEM_IMAGEM = 'Alinhe uma imagem na fase 1-3 Mapa para usá-la no croqui';
const MSG_SEM_FUROS = 'Cole ou importe os furos na fase 1-2 Furos.';
const MSG_NAO_CABE =
  'O fogo não cabe na folha nem em 1:5000. Confira as coordenadas (algum furo muito longe dos outros?) ou use a folha A3.';

interface PdfPronto {
  bytes: ArrayBuffer;
  url: string;
}
interface Saida {
  /** Entradas que geraram estes PDFs; só valem enquanto forem as mesmas da tela (projeto, folha, fundo e imagem). */
  chave: { projeto: Projeto; opcoes: OpcoesCroqui };
  medicao: PdfPronto;
  croqui: PdfPronto;
  sobreposicoes: number;
}

const revogar = (s: Saida | null) => {
  if (!s) return;
  URL.revokeObjectURL(s.medicao.url);
  URL.revokeObjectURL(s.croqui.url);
};

const pronto = (bytes: ArrayBuffer): PdfPronto => ({ bytes, url: URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' })) });

/**
 * Chamado quando os DOIS PDFs do fogo aberto acabam de ser salvos (sem erro crítico): boom, animação e aviso.
 * `ultimoCaminho`: onde ficou o PDF salvo por último.
 */
export function aoConcluirImpressao(ultimoCaminho?: string): void {
  tocarGatilho('boom');
  comemorar();
  const onde = ultimoCaminho ? ` Último: ${ultimoCaminho}.` : '';
  useMensagens.getState().avisar({ tipo: 'info', texto: `Fogo pronto! Os dois PDFs foram salvos.${onde}` });
}

/**
 * Gera a Planilha de Medição e o Croqui da escolha atual (com atraso, descartando resultados antigos).
 * `bloqueado`: com erro crítico nada é gerado. O que sai daqui é exatamente o que a tela mostra e salva.
 */
function usePdfs(bloqueado: boolean, opcoes: OpcoesCroqui | null) {
  const projeto = useEstado((s) => s.projeto);
  const calc = useCalculos();
  const [saida, setSaida] = useState<Saida | null>(null);
  const [pendente, setPendente] = useState(false);
  const [falha, setFalha] = useState<string | null>(null);
  const atual = useRef<Saida | null>(null);

  useEffect(() => {
    if (bloqueado || !opcoes) {
      revogar(atual.current);
      atual.current = null;
      setSaida(null);
      setPendente(false);
      return;
    }
    let ativo = true;
    setPendente(true);
    setFalha(null);
    const espera = setTimeout(() => {
      void (async () => {
        try {
          // O PDF usa a mesma escala que a tela mostra (limitada), mesmo que o .perf traga um valor fora da faixa.
          const projetoPdf: Projeto = { ...projeto, croqui: { escalaFonte: escalaFonteEfetiva(projeto.croqui.escalaFonte) } };
          const medicao = gerarPdfMedicao(projeto, { profundidades: calc.profundidades, totais: calc.totais });
          // O croqui desta tela é o de marcação: não leva a conferência.
          const croqui = await gerarPdfCroqui(
            projetoPdf,
            { tipos: calc.tipos, profundidades: calc.profundidades, poligono: calc.poligono },
            opcoes,
          );
          if (!ativo) return;
          // Primeiro os bytes dos dois; só então as URLs. Se um output lançar, nenhuma URL fica sem revogar.
          const bytesMedicao = medicao.output('arraybuffer');
          const bytesCroqui = croqui.doc.output('arraybuffer');
          const nova: Saida = {
            chave: { projeto, opcoes },
            medicao: pronto(bytesMedicao),
            croqui: pronto(bytesCroqui),
            sobreposicoes: croqui.sobreposicoes,
          };
          revogar(atual.current);
          atual.current = nova;
          setSaida(nova);
          setFalha(null);
          setPendente(false);
        } catch (e) {
          if (!ativo) return;
          // Falhou: o PDF anterior é de outra escolha e não pode mais ser salvo.
          revogar(atual.current);
          atual.current = null;
          setSaida(null);
          setFalha(e instanceof Error ? e.message : String(e));
          setPendente(false);
        }
      })();
    }, ATRASO_PREVIA_MS);
    return () => {
      ativo = false;
      clearTimeout(espera);
    };
  }, [bloqueado, opcoes, projeto, calc]);

  useEffect(
    () => () => {
      revogar(atual.current);
      atual.current = null;
    },
    [],
  );

  // Entre a mudança de escolha e o fim da nova geração, a saída é velha e não vale para salvar.
  const atualizada = saida !== null && saida.chave.projeto === projeto && saida.chave.opcoes === opcoes;
  return { saida, atualizada, pendente, falha };
}

interface OpcaoProps<T extends string> {
  nome: string;
  valor: T;
  rotulo: string;
  marcado: boolean;
  desabilitado?: boolean;
  descricao?: string;
  aoEscolher: (v: T) => void;
}

function Opcao<T extends string>({ nome, valor, rotulo, marcado, desabilitado, descricao, aoEscolher }: OpcaoProps<T>) {
  return (
    <label className={desabilitado ? 'pm-imp__opcao pm-imp__opcao--off' : 'pm-imp__opcao'}>
      <input
        type="radio"
        name={nome}
        value={valor}
        checked={marcado}
        disabled={desabilitado}
        aria-describedby={descricao}
        onChange={() => aoEscolher(valor)}
      />
      <span>{rotulo}</span>
    </label>
  );
}

function AvisosDeErro({
  furos,
  dados,
  semFuros,
  bloco,
}: {
  furos: boolean;
  dados: boolean;
  semFuros: boolean;
  bloco: BlocoInclinacao | null;
}) {
  const irPara = useEstado((s) => s.irPara);
  const pedirFoco = useEstado((s) => s.pedirFocoInclinacao);
  return (
    <div className="pm-imp__bloqueio" role="alert">
      {semFuros && (
        <div className="pm-imp__erro">
          <p>{MSG_SEM_FUROS}</p>
          <Botao onClick={() => irPara('furos')}>Ir para 1-2 Furos</Botao>
        </div>
      )}
      {furos && (
        <div className="pm-imp__erro">
          <p>Corrija os erros na fase 1-2 Furos</p>
          <Botao onClick={() => irPara('furos')}>Ir para 1-2 Furos</Botao>
        </div>
      )}
      {dados && (
        <div className="pm-imp__erro">
          <p>Corrija os erros na fase 1-1 Dados</p>
          <Botao
            onClick={() => {
              if (bloco) pedirFoco(bloco);
              irPara('dados');
            }}
          >
            Ir para 1-1 Dados
          </Botao>
        </div>
      )}
    </div>
  );
}

export function Imprimir() {
  const projeto = useEstado((s) => s.projeto);
  const atualizarEscalaFonte = useEstado((s) => s.atualizarEscalaFonte);
  const marcarPdfSalvo = useEstado((s) => s.marcarPdfSalvo);
  const calc = useCalculos();
  const compacto = useCompacto(800);
  const idNota = useId();

  const [aba, setAba] = useState<Aba>('medicao');
  const [folha, setFolha] = useState<Folha>('A4');
  const [fundo, setFundo] = useState<'branco' | 'imagem'>('branco');
  const [salvando, setSalvando] = useState<Aba | null>(null);

  const erros = useMemo(() => classificarErros(calc.problemas), [calc.problemas]);
  // Sem nenhum furo com coordenadas finitas não há o que desenhar nem medir: nada de PDF, de boom ou de estrela.
  const semFuros = useMemo(() => !projeto.furos.some(furoValido), [projeto.furos]);
  const bloqueado = erros.furos || erros.dados || semFuros;
  const blocoComErro = calc.problemas.find((p) => p.nivel === 'erro' && p.bloco)?.bloco ?? null;

  // Imagem do fogo: só serve de fundo se carregou e tem mapeamento válido (GeoTIFF no fuso do fogo, ou foto alinhada).
  const imagemProjeto = projeto.imagem;
  const { imagem: exibida, motivo: motivoImagem } = useImagemExibivelComMotivo(
    imagemProjeto?.caminho ?? null,
    imagemProjeto?.tipo ?? 'foto',
    projeto.fogo.fusoEpsg,
  );
  const mapeamento = useMemo(
    () => (imagemProjeto && exibida ? mapeamentoDaImagem(imagemProjeto.tipo, imagemProjeto.pontosControle, exibida) : null),
    [imagemProjeto, exibida],
  );
  const imagemPronta = exibida !== null && mapeamento !== null;
  const fundoEfetivo: 'branco' | 'imagem' = fundo === 'imagem' && imagemPronta ? 'imagem' : 'branco';
  const imagemPerdida = fundo === 'imagem' && !imagemPronta;

  const opcoes = useMemo<OpcoesCroqui>(
    () =>
      fundoEfetivo === 'imagem' && exibida && mapeamento
        ? { fundo: 'imagem', folha, imagemDataUrl: exibida.href, mapeamentoImagem: mapeamento }
        : { fundo: 'branco', folha },
    [fundoEfetivo, folha, exibida, mapeamento],
  );
  const { saida, atualizada, pendente, falha } = usePdfs(bloqueado, opcoes);

  const naoCabe = useMemo(
    () => !semFuros && !layoutDoCroqui(projeto.furos, calc.poligono, folha).cabe,
    [semFuros, projeto.furos, calc.poligono, folha],
  );
  const escala = escalaFonteEfetiva(projeto.croqui.escalaFonte);
  const aviso = saida && !pendente ? textoSobreposicao(saida.sobreposicoes) : null;
  const podeSalvar = !bloqueado && saida !== null && atualizada && !pendente && salvando === null;

  const salvar = async (qual: Aba) => {
    if (!saida) return;
    setSalvando(qual);
    try {
      const caminho = await salvarPdf(saida[qual].bytes, nomeSugeridoPdf(projeto.fogo.numero, qual));
      if (!caminho) return;
      const jaCompleto = useEstado.getState().pdfsSalvos.medicao && useEstado.getState().pdfsSalvos.croqui;
      marcarPdfSalvo(qual);
      useMensagens.getState().avisar({ tipo: 'info', texto: `PDF salvo em ${caminho}.` });
      const s: PdfsSalvos = useEstado.getState().pdfsSalvos;
      // só na passagem de "não os dois salvos" para "os dois salvos": salvar de novo não repete a festa
      if (!jaCompleto && s.medicao && s.croqui) aoConcluirImpressao(caminho);
    } catch (e) {
      useMensagens.getState().avisar({
        tipo: 'erro',
        texto: `Não foi possível salvar o PDF: ${e instanceof Error ? e.message : String(e)}. Escolha outra pasta e tente de novo.`,
      });
    } finally {
      setSalvando(null);
    }
  };

  const atual = saida?.[aba];

  return (
    <div className={compacto ? 'pm-imp pm-imp--compacto' : 'pm-imp'}>
      <header className="pm-tela__cab">
        <h1>
          <small>1-5</small>Imprimir
        </h1>
        <p>Confira a pré-visualização e salve os dois PDFs, em preto e branco.</p>
      </header>

      <div className="pm-imp__corpo">
        <div className="pm-imp__controles">
          <Painel titulo="Croqui" grupo="producao">
            <div className="pm-imp__ajustes">
              <fieldset className="pm-imp__grupo">
                <legend>Folha</legend>
                <div className="pm-imp__seg">
                  <Opcao nome="folha" valor="A4" rotulo="A4" marcado={folha === 'A4'} aoEscolher={setFolha} />
                  <Opcao nome="folha" valor="A3" rotulo="A3" marcado={folha === 'A3'} aoEscolher={setFolha} />
                </div>
              </fieldset>

              <fieldset className="pm-imp__grupo">
                <legend>Fundo</legend>
                <div className="pm-imp__seg">
                  <Opcao nome="fundo" valor="branco" rotulo="Branco" marcado={fundoEfetivo === 'branco'} aoEscolher={setFundo} />
                  <Opcao
                    nome="fundo"
                    valor="imagem"
                    rotulo="Imagem"
                    marcado={fundoEfetivo === 'imagem'}
                    desabilitado={!imagemPronta}
                    descricao={imagemPronta ? undefined : idNota}
                    aoEscolher={setFundo}
                  />
                </div>
                {!imagemPronta && (
                  <p id={idNota} className={imagemProjeto && motivoImagem ? 'pm-imp__nota pm-imp__nota--alerta' : 'pm-imp__nota'}>
                    {imagemProjeto && motivoImagem ? motivoImagem : AVISO_SEM_IMAGEM}
                  </p>
                )}
                {imagemPerdida && imagemProjeto && (
                  <p className="pm-imp__nota pm-imp__nota--alerta" role="status">
                    {motivoImagem ?? 'A imagem não carregou.'} O croqui sai com fundo branco.
                  </p>
                )}
              </fieldset>

              <div className="pm-imp__grupo">
                <span className="pm-imp__legenda">Fonte dos rótulos</span>
                <div className="pm-imp__fonte">
                  <button
                    type="button"
                    className="pm-botao pm-botao--secundario"
                    aria-label="Fonte menor"
                    disabled={escala <= ESCALA_FONTE_MIN}
                    onClick={() => atualizarEscalaFonte(passoEscalaFonte(escala, -1))}
                  >
                    A-
                  </button>
                  <output className="pm-imp__percentual" aria-live="polite">
                    {percentualFonte(escala)}
                  </output>
                  <button
                    type="button"
                    className="pm-botao pm-botao--secundario"
                    aria-label="Fonte maior"
                    disabled={escala >= ESCALA_FONTE_MAX}
                    onClick={() => atualizarEscalaFonte(passoEscalaFonte(escala, 1))}
                  >
                    A+
                  </button>
                </div>
              </div>

              {naoCabe && (
                <p className="pm-imp__nota pm-imp__nota--alerta" role="status">
                  {MSG_NAO_CABE}
                </p>
              )}
              {aviso && (
                <p className="pm-imp__nota pm-imp__nota--alerta" role="status">
                  {aviso}
                </p>
              )}
            </div>
          </Painel>

          <Painel titulo="Salvar" grupo="totais">
            <div className="pm-imp__salvar">
              <Botao variante="primario" disabled={!podeSalvar} onClick={() => void salvar('medicao')}>
                Salvar PDF da Medição
              </Botao>
              <Botao variante="primario" disabled={!podeSalvar} onClick={() => void salvar('croqui')}>
                Salvar PDF do Croqui
              </Botao>
            </div>
          </Painel>
        </div>

        <Painel titulo="Pré-visualização" grupo="furos" className="pm-imp__previa">
          <div className="pm-imp__abas" role="tablist" aria-label="PDF a conferir">
            {ABAS.map((a) => (
              <button
                key={a.id}
                type="button"
                role="tab"
                aria-selected={aba === a.id}
                className="pm-imp__aba"
                onClick={() => setAba(a.id)}
              >
                {a.rotulo}
              </button>
            ))}
          </div>
          <div className="pm-imp__quadro">
            {bloqueado ? (
              <AvisosDeErro furos={erros.furos} dados={erros.dados} semFuros={semFuros} bloco={blocoComErro} />
            ) : falha ? (
              <p className="pm-imp__vazio" role="alert">
                Não foi possível gerar o PDF: {falha}
              </p>
            ) : atual ? (
              <iframe
                key={atual.url}
                className={pendente ? 'pm-imp__pdf pm-imp__pdf--velho' : 'pm-imp__pdf'}
                title="Pré-visualização do PDF"
                src={`${atual.url}#toolbar=0&navpanes=0&view=Fit`}
              />
            ) : (
              <p className="pm-imp__vazio">Gerando o PDF…</p>
            )}
          </div>
        </Painel>
      </div>
    </div>
  );
}
