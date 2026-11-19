import { useEffect } from 'react';
import type { ReactNode } from 'react';
import { getCurrentWindow } from '@tauri-apps/api/window';
import { gravarPreferencias, lerPreferencias } from '../plataforma/arquivos';
import { abrirFogo, confirmarPerda, novoFogo, salvarFogo } from './acoes';
import { acaoDoAtalho } from './atalhos';
import { Boom } from './componentes/Boom';
import { Botao } from './componentes/Botao';
import { Fase } from './componentes/Fase';
import { useComemoracao } from './comemoracao';
import { problemasDosFuros, useEstado } from './estado';
import { FASES, fasesConcluidas } from './fases';
import { iniciarGatilhos } from './gatilhos';
import { useMensagens } from './mensagens';
import { Lua, Nuvem, Perfuratriz, Sol } from './pixel';
import { Sprite } from './pixel/Sprite';
import { tocar } from './sons';
import { aplicarTema } from './tema/tema';
import './Casca.css';

// Alto-falante original; ligado tem ondas, mudo não.
const SOM_LIGADO = [
  '....k...........',
  '...kk.....k.....',
  '..kwk......k....',
  'kkwwk..k...k....',
  'kwwwk...k...k...',
  'kwwwk...k...k...',
  'kkwwk..k...k....',
  '..kwk......k....',
  '...kk.....k.....',
  '....k...........',
];
const SOM_MUDO = [
  '....k...........',
  '...kk...........',
  '..kwk...........',
  'kkwwk...........',
  'kwwwk...........',
  'kwwwk...........',
  'kkwwk...........',
  '..kwk...........',
  '...kk...........',
  '....k...........',
];

/** Atalhos de teclado e confirmação ao fechar a janela com alterações. */
function useAtalhosEJanela() {
  useEffect(() => {
    const aoTeclar = (e: KeyboardEvent) => {
      const acao = acaoDoAtalho(e);
      if (!acao) return;
      e.preventDefault();
      if (acao === 'novo') void novoFogo();
      else if (acao === 'abrir') void abrirFogo();
      else if (acao === 'salvar') void salvarFogo();
      else useEstado.getState().irPara('imprimir');
    };
    window.addEventListener('keydown', aoTeclar);
    return () => window.removeEventListener('keydown', aoTeclar);
  }, []);

  useEffect(() => {
    let cancelado = false;
    let desfazer: (() => void) | undefined;
    try {
      getCurrentWindow()
        .onCloseRequested(async (evento) => {
          if (!(await confirmarPerda())) evento.preventDefault();
        })
        .then((un) => {
          if (cancelado) un();
          else desfazer = un;
        })
        .catch(() => undefined);
    } catch {
      // fora do Tauri (navegador, testes): sem janela para controlar
    }
    return () => {
      cancelado = true;
      desfazer?.();
    };
  }, []);
}

/** Viram true no primeiro clique do usuário depois da montagem (mesmo que ele volte ao valor de antes). */
let usuarioAlternou = false;
let usuarioAlternouSom = false;

/** Preferências são a fonte da verdade do tema e do mudo; o localStorage é só a cópia do tema para abrir sem piscar. */
function usePreferencias() {
  const tema = useEstado((s) => s.tema);
  useEffect(() => {
    let cancelado = false;
    usuarioAlternou = false;
    usuarioAlternouSom = false;
    lerPreferencias()
      .then((p) => {
        if (cancelado) return;
        // se o usuário já alternou, a escolha dele vale mais que as preferências lidas tarde
        if (!usuarioAlternou && p.tema !== useEstado.getState().tema) useEstado.setState({ tema: p.tema });
        if (!usuarioAlternouSom && p.mudo !== useEstado.getState().mudo) useEstado.setState({ mudo: p.mudo });
      })
      .catch(() => undefined);
    return () => {
      cancelado = true;
    };
  }, []);
  useEffect(() => {
    aplicarTema(tema);
  }, [tema]);
}

async function alternarETemaGravar() {
  usuarioAlternou = true;
  useEstado.getState().alternarTema();
  try {
    const prefs = await lerPreferencias();
    await gravarPreferencias({ ...prefs, tema: useEstado.getState().tema });
  } catch (e) {
    console.warn('Não foi possível gravar o tema nas preferências.', e);
  }
}

async function alternarSomEGravar() {
  usuarioAlternouSom = true;
  useEstado.getState().alternarMudo();
  // "clique" é o feedback de que o som voltou; ao desligar, silêncio
  if (!useEstado.getState().mudo) tocar('clique');
  try {
    const prefs = await lerPreferencias();
    await gravarPreferencias({ ...prefs, mudo: useEstado.getState().mudo });
  } catch (e) {
    console.warn('Não foi possível gravar o som nas preferências.', e);
  }
}

function Cabecalho() {
  const tela = useEstado((s) => s.tela);
  const fogo = useEstado((s) => s.projeto.fogo);
  const alterado = useEstado((s) => s.alterado);
  const mudo = useEstado((s) => s.mudo);
  const tema = useEstado((s) => s.tema);
  const escuro = tema === 'escuro';
  const irPara = useEstado((s) => s.irPara);
  const aberto = tela !== 'inicio';
  const fuso = { 31980: '20S', 31981: '21S', 31982: '22S' }[fogo.fusoEpsg];

  return (
    <header className="pm-topo">
      <span className="pm-topo__nuvem" style={{ left: '47%', top: 6 }}>
        <Nuvem escala={4} />
      </span>
      <span className="pm-topo__nuvem" style={{ left: '72%', top: 26 }}>
        <Nuvem escala={3} />
      </span>
      <button type="button" className="pm-marca" onClick={() => irPara('inicio')} aria-label="PerfMine, ir para o início">
        <Perfuratriz escala={2} />
        <span>PerfMine</span>
      </button>
      {aberto && (
        <ul className="pm-chips" aria-label="Fogo aberto">
          <li className="pm-chip">
            <b>Fogo</b>
            <span className="pm-chip__valor" title={fogo.numero || undefined}>
              {fogo.numero || '—'}
            </span>
          </li>
          {fogo.poligono && (
            <li className="pm-chip">
              <b>Polígono</b>
              <span className="pm-chip__valor" title={fogo.poligono}>
                {fogo.poligono}
              </span>
            </li>
          )}
          <li className="pm-chip">
            <b>Fuso</b>
            <span className="pm-chip__valor" title={fuso}>
              {fuso}
            </span>
          </li>
        </ul>
      )}
      <div className="pm-topo__acoes">
        {aberto && (
          <Botao variante="primario" onClick={() => void salvarFogo()}>
            {alterado ? 'Salvar *' : 'Salvar'}
          </Botao>
        )}
        <Botao
          className="pm-topo__som"
          aria-pressed={mudo}
          aria-label={mudo ? 'Som desligado' : 'Som ligado'}
          onClick={() => void alternarSomEGravar()}
        >
          <Sprite mapa={mudo ? SOM_MUDO : SOM_LIGADO} escala={2} />
        </Botao>
        <Botao
          className="pm-topo__tema"
          aria-pressed={escuro}
          aria-label="Tema escuro"
          onClick={() => void alternarETemaGravar()}
        >
          {escuro ? <Sol escala={2} /> : <Lua escala={2} />}
        </Botao>
      </div>
    </header>
  );
}

function Cava() {
  const tela = useEstado((s) => s.tela);
  const projeto = useEstado((s) => s.projeto);
  const irPara = useEstado((s) => s.irPara);
  const pdfsSalvos = useEstado((s) => s.pdfsSalvos);
  const concluidas = fasesConcluidas(projeto, pdfsSalvos, problemasDosFuros(projeto));
  const aberto = tela !== 'inicio';

  return (
    <nav className="pm-cava" aria-label="Fases do fogo">
      <ol>
        {FASES.map((f, i) => (
          <li key={f.tela} className="pm-banco" style={{ ['--i' as string]: i }}>
            <Fase
              numero={f.numero}
              titulo={f.titulo}
              ativa={tela === f.tela}
              concluida={aberto && concluidas[f.tela]}
              onClick={() => {
                tocar('clique');
                irPara(f.tela);
              }}
            />
            {tela === f.tela && (
              <span className="pm-banco__perfuratriz">
                <Perfuratriz escala={2} />
              </span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}

function Mensagens() {
  const mensagem = useMensagens((s) => s.mensagem);
  const limpar = useMensagens((s) => s.limpar);
  if (!mensagem) return null;
  const erro = mensagem.tipo === 'erro';
  return (
    <div role={erro ? 'alert' : 'status'} className={`pm-mensagem pm-mensagem--${mensagem.tipo}`}>
      <span>{mensagem.texto}</span>
      {mensagem.acao && (
        <button type="button" className="pm-mensagem__acao" onClick={() => void mensagem.acao?.aoClicar()}>
          {mensagem.acao.rotulo}
        </button>
      )}
      <button type="button" className="pm-mensagem__fechar" onClick={limpar} aria-label="Fechar mensagem">
        ×
      </button>
    </div>
  );
}

export function Casca({ children }: { children: ReactNode }) {
  useAtalhosEJanela();
  usePreferencias();
  useEffect(() => iniciarGatilhos(), []);
  const comemoracao = useComemoracao((s) => s.n);
  return (
    <div className="pm-casca">
      <Cabecalho />
      <div className="pm-miolo">
        <Cava />
        <main className="pm-trabalho">
          <Mensagens />
          {children}
        </main>
      </div>
      <Boom disparo={comemoracao} />
      <footer className="pm-estratos" aria-hidden="true" />
    </div>
  );
}
