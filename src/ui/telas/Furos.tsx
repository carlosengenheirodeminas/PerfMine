import { useEffect, useMemo, useRef, useState } from 'react';
import type { Problema } from '../../core/validacao';
import { importarPlanilha, limparFuros, tratarColagem, useImportacoes } from '../acoesFuros';
import { Botao } from '../componentes/Botao';
import { GradeFuros, idCelula } from '../componentes/GradeFuros';
import { LegendaNomes } from '../componentes/Legenda';
import { Painel } from '../componentes/Painel';
import { PainelTotais, textoFuros } from '../componentes/PainelTotais';
import { ID_SOBREPOSTO, ResumoFuros, idGatilho } from '../componentes/ResumoFuros';
import type { Sobreposto } from '../componentes/ResumoFuros';
import { useCalculos, useEstado } from '../estado';
import { blocoDoProblema, pedirFocoInclinacao } from './DadosFogo';
import { useCompacto } from '../useCompacto';
import './DadosFogo.css';
import './Furos.css';

function irParaLinha(linha: number) {
  const campo = document.getElementById(idCelula('nome', linha));
  if (!campo) return;
  campo.scrollIntoView?.({ block: 'center' });
  campo.focus();
}

/** Problema de linha leva à célula da grade; problema de parâmetro (linha 0) leva ao campo em Dados do fogo. */
function irParaProblema(p: Problema) {
  if (p.linha > 0) {
    irParaLinha(p.linha);
    return;
  }
  const bloco = blocoDoProblema(p.mensagem);
  if (bloco) pedirFocoInclinacao(bloco);
  useEstado.getState().irPara('dados');
}

function PainelProblemas() {
  const { problemas } = useCalculos();
  // erros primeiro, depois avisos; dentro de cada nível, a ordem das linhas
  const ordenados = useMemo(
    () => [...problemas].sort((a, b) => Number(b.nivel === 'erro') - Number(a.nivel === 'erro') || a.linha - b.linha),
    [problemas],
  );
  const erros = problemas.filter((p) => p.nivel === 'erro').length;
  const avisos = problemas.length - erros;
  const resumo = [
    erros > 0 && `${erros} ${erros === 1 ? 'erro' : 'erros'}`,
    avisos > 0 && `${avisos} ${avisos === 1 ? 'aviso' : 'avisos'}`,
  ]
    .filter(Boolean)
    .join(', ');

  return (
    <Painel titulo="Problemas" detalhe={resumo || undefined} grupo="problemas" className="pm-problemas">
      {ordenados.length === 0 ? (
        <p className="pm-problemas__limpo">Nenhum problema nos furos.</p>
      ) : (
        <ul className="pm-problemas__lista">
          {ordenados.map((p, i) => (
            <li key={i} className={`pm-problema pm-problema--${p.nivel}`}>
              <button type="button" onClick={() => irParaProblema(p)}>
                <span className="pm-problema__nivel">{p.nivel === 'erro' ? 'Erro' : 'Aviso'}</span>
                <span className="pm-problema__texto">{p.mensagem}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </Painel>
  );
}

export function Furos() {
  const total = useEstado((s) => s.projeto.furos.length);
  // O contador vive além da tela: só conta o que acontece depois de montar.
  const contador = useImportacoes((s) => s.n);
  const base = useRef(contador);
  const pisca = contador - base.current;
  const compacto = useCompacto();
  // Janela pequena: Problemas e Legenda abrem por cima da grade, um de cada vez.
  // Fechados de início: a legenda aberta cobriria a área de colagem.
  const [aberto, setAberto] = useState<Sobreposto>(null);
  const vazia = total === 0;
  const alternar = (qual: Exclude<Sobreposto, null>) => setAberto((a) => (a === qual ? null : qual));

  // Abrir leva o foco para dentro do painel.
  useEffect(() => {
    if (aberto) document.getElementById(ID_SOBREPOSTO)?.focus();
  }, [aberto]);

  // Esc e clique fora fecham e devolvem o foco ao botão que abriu.
  useEffect(() => {
    if (!aberto) return;
    const devolverFoco = () => document.getElementById(idGatilho(aberto))?.focus();
    const aoTeclar = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setAberto(null);
      devolverFoco();
    };
    const aoClicar = (e: MouseEvent) => {
      const alvo = e.target as Node;
      const faixa = document.getElementById(ID_SOBREPOSTO)?.parentElement;
      if (faixa?.contains(alvo)) return;
      setAberto(null);
      // só pega o foco de volta se o clique não o levou para outro campo
      const ativo = document.activeElement;
      if (!ativo || ativo === document.body) devolverFoco();
    };
    document.addEventListener('keydown', aoTeclar);
    document.addEventListener('click', aoClicar);
    return () => {
      document.removeEventListener('keydown', aoTeclar);
      document.removeEventListener('click', aoClicar);
    };
  }, [aberto]);

  // Com a grade vazia, o foco vai para ela (teclado); a colagem não depende disso.
  useEffect(() => {
    if (useEstado.getState().projeto.furos.length === 0) document.getElementById('pm-furos-grade')?.focus();
  }, []);

  // Ctrl+V vale em qualquer ponto da tela, mesmo com o foco num botão ou no corpo da página.
  useEffect(() => {
    document.addEventListener('paste', tratarColagem);
    return () => document.removeEventListener('paste', tratarColagem);
  }, []);

  return (
    <div className={compacto ? 'pm-furos pm-furos--compacto' : 'pm-furos'}>
      <header className="pm-tela__cab">
        <h1>
          <small>1-2</small>Furos
        </h1>
        <p>Cole do Excel ou importe um arquivo. O tipo, a altura vertical e o comprimento de cada furo aparecem na hora.</p>
        <div className="pm-furos__acoes">
          <Botao onClick={() => void importarPlanilha()}>Importar CSV/Excel</Botao>
          <Botao onClick={() => void limparFuros()} disabled={total === 0}>
            Limpar furos
          </Botao>
        </div>
      </header>

      {compacto && (
        <div className="pm-furos__faixa">
          <ResumoFuros aberto={aberto} aoAlternar={alternar} />
          {aberto && (
            <div id={ID_SOBREPOSTO} className="pm-furos__sobreposto" tabIndex={-1}>
              {aberto === 'problemas' ? <PainelProblemas /> : <LegendaNomes aberta />}
            </div>
          )}
        </div>
      )}

      <div className="pm-furos__corpo">
        <Painel titulo="Lista de furos" detalhe={textoFuros(total)} grupo="furos" className="pm-furos__painel">
          <GradeFuros />
        </Painel>
        {!compacto && (
          <div className="pm-furos__lado">
            {/* com a grade vazia a legenda vem primeiro: é o que o aluno precisa ler antes de colar */}
            {vazia && <LegendaNomes aberta />}
            <PainelTotais pisca={pisca} />
            <PainelProblemas />
            {!vazia && <LegendaNomes aberta={false} />}
          </div>
        )}
      </div>
    </div>
  );
}
