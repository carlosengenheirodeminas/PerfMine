import { useEffect, useMemo, useRef, useState } from 'react';
import type { KeyboardEvent, PointerEvent } from 'react';
import type { Furo, PontoControle } from '../../core/tipos';
import { numeroAmbiguo } from '../../saidas/importacao';
import { Botao } from '../componentes/Botao';
import { Painel } from '../componentes/Painel';
import { furoValido } from '../croqui/rotulos';
import { DISTANCIA_MINIMA_PX, avaliarAlinhamento, formatarMetros, pertoDeOutro } from './imagem';
import type { PontoEditavel } from './imagem';
import { VISTA_INICIAL, ajuste, arrastar, pixelParaMm, transformacao, zoomEm } from './vista';
import type { Tamanho, Vista } from './vista';
import './ModoAlinhamento.css';

interface Props {
  /** Blob URL da foto (ou do GeoTIFF convertido para exibição). */
  href: string;
  largura: number;
  altura: number;
  furos: Furo[];
  pontosIniciais?: PontoControle[];
  aoAplicar(pontos: PontoControle[]): void;
  aoCancelar(): void;
}

const RAIO_MARCA_PX = 8;
const LIMITE_ARRASTE_PX = 4;
/** Texto que volta a ser lido por lerNumeroBR: "195.825" (leste inteiro) seria ambíguo, então ganha a vírgula ("195.825,0"). */
function formatarCoordenada(n: number): string {
  const texto = n.toLocaleString('pt-BR', { maximumFractionDigits: 3 });
  return numeroAmbiguo(texto) ? n.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 3 }) : texto;
}

function deControle(p: PontoControle, furos: Furo[]): PontoEditavel {
  const existe = p.furo !== undefined && furos.some((f) => f.nome === p.furo);
  return {
    px: p.px,
    py: p.py,
    furo: existe ? p.furo! : '',
    norte: existe ? '' : formatarCoordenada(p.norte),
    leste: existe ? '' : formatarCoordenada(p.leste),
  };
}

export function ModoAlinhamento({ href, largura, altura, furos, pontosIniciais, aoAplicar, aoCancelar }: Props) {
  const validos = useMemo(() => furos.filter(furoValido), [furos]);
  const [pontos, setPontos] = useState<PontoEditavel[]>(() => (pontosIniciais ?? []).map((p) => deControle(p, furos)));
  const [vista, setVista] = useState<Vista>(VISTA_INICIAL);
  const [tam, setTam] = useState<Tamanho>({ w: 0, h: 0 });
  const [aviso, setAviso] = useState<string | null>(null);
  const quadroRef = useRef<HTMLDivElement>(null);
  const toque = useRef<{ x: number; y: number; andou: number } | null>(null);

  const area = { largura, altura };
  // Sem tamanho medido (primeiro quadro, testes), 1 pixel de tela = 1 pixel da foto.
  const tamEfetivo: Tamanho = tam.w > 0 && tam.h > 0 ? tam : { w: largura, h: altura };
  const { fit } = ajuste(tamEfetivo, area);
  const pxPorPixelFoto = fit * vista.k;

  useEffect(() => {
    const el = quadroRef.current;
    if (!el) return;
    const medir = () => setTam({ w: el.clientWidth, h: el.clientHeight });
    medir();
    if (typeof ResizeObserver === 'undefined') return;
    const obs = new ResizeObserver(medir);
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  useEffect(() => {
    const el = quadroRef.current;
    if (!el) return;
    const aoRoda = (e: WheelEvent) => {
      e.preventDefault();
      const r = el.getBoundingClientRect();
      setVista((v) => zoomEm(v, Math.exp(-e.deltaY * 0.0015), { x: e.clientX - r.left, y: e.clientY - r.top }));
    };
    el.addEventListener('wheel', aoRoda, { passive: false });
    return () => el.removeEventListener('wheel', aoRoda);
  }, []);

  const av = useMemo(() => avaliarAlinhamento(pontos, validos), [pontos, validos]);
  const podeAplicar = av.controle.length >= 2 && av.ajuste !== null && av.errosCampo.length === 0;

  const marcar = (clientX: number, clientY: number) => {
    const r = quadroRef.current!.getBoundingClientRect();
    const p = pixelParaMm(vista, { x: clientX - r.left, y: clientY - r.top }, tamEfetivo, area);
    if (p.x < 0 || p.y < 0 || p.x > largura || p.y > altura) return;
    if (pertoDeOutro(pontos, p.x, p.y, DISTANCIA_MINIMA_PX / pxPorPixelFoto)) {
      setAviso(`Ponto muito perto de outro (menos de ${DISTANCIA_MINIMA_PX} px na tela). Aproxime a foto com a roda e clique em outro lugar.`);
      return;
    }
    setAviso(null);
    setPontos((l) => [...l, { px: p.x, py: p.y, furo: '', norte: '', leste: '' }]);
  };

  const aoPressionar = (e: PointerEvent) => {
    if (e.button !== 0) return;
    toque.current = { x: e.clientX, y: e.clientY, andou: 0 };
    (e.currentTarget as Element).setPointerCapture?.(e.pointerId);
  };
  const aoMover = (e: PointerEvent) => {
    const t = toque.current;
    if (!t) return;
    const dx = e.clientX - t.x;
    const dy = e.clientY - t.y;
    t.x = e.clientX;
    t.y = e.clientY;
    t.andou += Math.abs(dx) + Math.abs(dy);
    if (t.andou >= LIMITE_ARRASTE_PX) setVista((v) => arrastar(v, dx, dy));
  };
  const aoSoltar = (e: PointerEvent) => {
    const t = toque.current;
    toque.current = null;
    if (t && t.andou < LIMITE_ARRASTE_PX && e.type === 'pointerup') marcar(e.clientX, e.clientY);
  };
  const centro = () => ({ x: tamEfetivo.w / 2, y: tamEfetivo.h / 2 });
  const aoTeclar = (e: KeyboardEvent) => {
    if (e.key === '+' || e.key === '=') setVista((v) => zoomEm(v, 1.25, centro()));
    else if (e.key === '-' || e.key === '_') setVista((v) => zoomEm(v, 1 / 1.25, centro()));
    else if (e.key === 'ArrowLeft') setVista((v) => arrastar(v, 40, 0));
    else if (e.key === 'ArrowRight') setVista((v) => arrastar(v, -40, 0));
    else if (e.key === 'ArrowUp') setVista((v) => arrastar(v, 0, 40));
    else if (e.key === 'ArrowDown') setVista((v) => arrastar(v, 0, -40));
    else return;
    e.preventDefault();
  };

  const alterar = (i: number, parcial: Partial<PontoEditavel>) =>
    setPontos((l) => l.map((p, j) => (j === i ? { ...p, ...parcial } : p)));
  const remover = (i: number) => {
    setAviso(null);
    setPontos((l) => l.filter((_, j) => j !== i));
  };
  const escolherFuro = (i: number, nome: string) => {
    const f = validos.find((x) => x.nome === nome);
    if (f && pontos.some((p, j) => j !== i && p.furo === nome)) {
      setAviso(`O furo ${nome} já está em outro ponto de controle. Escolha outro furo.`);
      return;
    }
    setAviso(null);
    alterar(i, f ? { furo: nome, norte: formatarCoordenada(f.norte), leste: formatarCoordenada(f.leste) } : { furo: '', norte: '', leste: '' });
  };

  const raio = RAIO_MARCA_PX / pxPorPixelFoto;

  return (
    <div className="pm-alinha">
      <div className="pm-alinha__quadro-caixa">
        <div
          ref={quadroRef}
          className="pm-alinha__quadro"
          tabIndex={0}
          aria-label="Foto do drone. Clique para marcar um ponto de controle; use a roda ou + e − para aproximar e as setas para mover."
          onKeyDown={aoTeclar}
          onPointerDown={aoPressionar}
          onPointerMove={aoMover}
          onPointerUp={aoSoltar}
          onPointerCancel={aoSoltar}
        >
          <div className="pm-alinha__vista" style={{ transform: transformacao(vista) }}>
            <svg viewBox={`0 0 ${largura} ${altura}`} width="100%" height="100%" aria-hidden="true">
              <image href={href} width={largura} height={altura} />
              {pontos.map((p, i) => (
                <g key={i} className="pm-alinha__marca" data-ponto={i + 1}>
                  <circle cx={p.px} cy={p.py} r={raio} strokeWidth={raio * 0.3} />
                  <path
                    d={`M${p.px - raio * 1.8} ${p.py}H${p.px + raio * 1.8}M${p.px} ${p.py - raio * 1.8}V${p.py + raio * 1.8}`}
                    strokeWidth={raio * 0.2}
                  />
                  <text x={p.px + raio * 1.2} y={p.py - raio * 1.2} fontSize={raio * 1.9} strokeWidth={raio * 0.5}>
                    {i + 1}
                  </text>
                </g>
              ))}
            </svg>
          </div>
        </div>
      </div>

      <aside className="pm-alinha__lateral">
        <Painel titulo="Pontos de controle" detalhe={`${pontos.length}`} grupo="cotas" className="pm-alinha__painel">
          <div className="pm-alinha__corpo">
            <p className="pm-alinha__ajuda">
              Clique na foto sobre um ponto que você conhece e diga qual furo é ele, ou digite Norte e Leste. Use 3 pontos ou mais, bem
              espalhados pela foto.
            </p>
            {aviso && (
              <p role="status" className="pm-alinha__aviso">
                {aviso}
              </p>
            )}
            {pontos.length === 0 && <p className="pm-alinha__vazio">Nenhum ponto ainda.</p>}
            <ol className="pm-alinha__lista">
              {pontos.map((p, i) => {
                const n = i + 1;
                const r = av.residuos[i];
                const erroNorte = av.errosCampo.find((e) => e.indice === i && e.campo === 'norte');
                const erroLeste = av.errosCampo.find((e) => e.indice === i && e.campo === 'leste');
                const completo = av.indices.includes(i);
                return (
                  <li key={i} className="pm-alinha__ponto">
                    <div className="pm-alinha__ponto-cab">
                      <b>Ponto {n}</b>
                      <span>
                        px {Math.round(p.px).toLocaleString('pt-BR')}, py {Math.round(p.py).toLocaleString('pt-BR')}
                      </span>
                      <Botao className="pm-alinha__remover" onClick={() => remover(i)} aria-label={`Remover ponto ${n}`}>
                        Remover
                      </Botao>
                    </div>
                    <label className="pm-alinha__campo">
                      <span>Furo</span>
                      <select aria-label={`Furo do ponto ${n}`} value={p.furo} onChange={(e) => escolherFuro(i, e.target.value)}>
                        <option value="">Digitar Norte e Leste</option>
                        {validos.map((f, k) => (
                          <option key={`${f.nome}-${k}`} value={f.nome}>
                            {f.nome}
                          </option>
                        ))}
                      </select>
                    </label>
                    <div className="pm-alinha__coords">
                      <label className="pm-alinha__campo">
                        <span>Norte</span>
                        <input
                          aria-label={`Norte do ponto ${n}`}
                          inputMode="decimal"
                          value={p.norte}
                          disabled={p.furo !== ''}
                          aria-invalid={erroNorte ? true : undefined}
                          onChange={(e) => alterar(i, { norte: e.target.value })}
                        />
                      </label>
                      <label className="pm-alinha__campo">
                        <span>Leste</span>
                        <input
                          aria-label={`Leste do ponto ${n}`}
                          inputMode="decimal"
                          value={p.leste}
                          disabled={p.furo !== ''}
                          aria-invalid={erroLeste ? true : undefined}
                          onChange={(e) => alterar(i, { leste: e.target.value })}
                        />
                      </label>
                    </div>
                    {r !== null ? (
                      <p className="pm-alinha__residuo">Resíduo: {formatarMetros(r)}</p>
                    ) : (
                      !completo &&
                      !erroNorte &&
                      !erroLeste && <p className="pm-alinha__residuo pm-alinha__residuo--pendente">Falta o furo ou as coordenadas.</p>
                    )}
                  </li>
                );
              })}
            </ol>

            {(av.errosCampo.length > 0 || av.erroAjuste) && (
              <ul role="alert" className="pm-alinha__erros">
                {av.errosCampo.map((e) => (
                  <li key={`${e.indice}-${e.campo}`}>{e.mensagem}</li>
                ))}
                {av.erroAjuste && <li>{av.erroAjuste}</li>}
              </ul>
            )}

            <div className="pm-alinha__resultado" aria-live="polite">
              {av.status ? (
                <>
                  <p className="pm-alinha__status">{av.status}</p>
                  {av.escala && <p>{av.escala}</p>}
                </>
              ) : (
                !av.erroAjuste &&
                av.errosCampo.length === 0 && <p>Marque e associe pelo menos 2 pontos para calcular o ajuste.</p>
              )}
            </div>
          </div>
          <div className="pm-alinha__rodape">
            <Botao variante="primario" disabled={!podeAplicar} onClick={() => aoAplicar(av.controle)}>
              Aplicar
            </Botao>
            <Botao onClick={aoCancelar}>Cancelar</Botao>
          </div>
        </Painel>
      </aside>
    </div>
  );
}
