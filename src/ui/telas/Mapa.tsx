import { useEffect, useMemo, useRef, useState } from 'react';
import type { KeyboardEvent, PointerEvent } from 'react';
import type { PontoUTM } from '../../core/tipos';
import { areaPoligono } from '../../geo/poligono';
import { Botao } from '../componentes/Botao';
import { CroquiSvg } from '../croqui/CroquiSvg';
import { calcularQuadro, layoutDoCroqui } from '../croqui/quadro';
import { ESTILO_PADRAO, estiloComEscala } from '../croqui/estiloCroqui';
import { furoValido } from '../croqui/rotulos';
import { useCalculos, useEstado } from '../estado';
import { escalaFonteEfetiva } from '../imprimir/regras';
import { useCompacto } from '../useCompacto';
import { AlinharFoto, BotoesImagem } from '../mapa/CarregarImagem';
import { useFluxoImagem } from '../mapa/fluxoImagem';
import { mapeamentoDaImagem, matrizSvg } from '../mapa/imagem';
import { useImagemExibivel } from '../mapa/useImagemExibivel';
import { VISTA_INICIAL, ajuste, arrastar, barraEscala, pixelParaMm, transformacao, zoomEm } from '../mapa/vista';
import type { Tamanho, Vista } from '../mapa/vista';
import './DadosFogo.css';
import './Mapa.css';

const PX_POR_MM_PADRAO = 96 / 25.4;
const RAIO_ALCA_PX = 7;

type Camada = 'poligono' | 'furos' | 'rotulos' | 'grade' | 'legenda' | 'imagem';
const CAMADAS: { id: Camada; rotulo: string }[] = [
  { id: 'poligono', rotulo: 'Polígono' },
  { id: 'furos', rotulo: 'Furos' },
  { id: 'rotulos', rotulo: 'Rótulos' },
  { id: 'grade', rotulo: 'Grade UTM' },
  { id: 'legenda', rotulo: 'Legenda' },
];

const formatarArea = (m2: number) =>
  `${m2.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} m²`;

export function Mapa() {
  const projeto = useEstado((s) => s.projeto);
  const definirPoligono = useEstado((s) => s.definirPoligono);
  const definirImagem = useEstado((s) => s.definirImagem);
  const irPara = useEstado((s) => s.irPara);
  const calc = useCalculos();
  const compacto = useCompacto();

  const [ligadas, setLigadas] = useState<Record<Camada, boolean>>({
    poligono: true,
    furos: true,
    rotulos: true,
    grade: true,
    legenda: true,
    imagem: true,
  });
  const [vista, setVista] = useState<Vista>(VISTA_INICIAL);
  const [tam, setTam] = useState<Tamanho>({ w: 0, h: 0 });
  const [rascunho, setRascunho] = useState<PontoUTM[] | null>(null);
  const quadroRef = useRef<HTMLDivElement>(null);
  const pan = useRef<{ x: number; y: number } | null>(null);
  const alca = useRef<number | null>(null);

  const validos = useMemo(() => projeto.furos.filter(furoValido), [projeto.furos]);
  const layout = useMemo(() => layoutDoCroqui(projeto.furos, calc.poligono, 'A4'), [projeto.furos, calc.poligono]);
  const { escala, areaUtilMm: areaMm } = layout;
  const estilo = useMemo(() => estiloComEscala(ESTILO_PADRAO, escalaFonteEfetiva(projeto.croqui.escalaFonte)), [projeto.croqui.escalaFonte]);
  const poligono = rascunho ?? calc.poligono;
  // O enquadramento usa só o polígono já gravado: durante o arraste ele não muda e a alça não escorrega.
  const quadro = useMemo(() => calcularQuadro(projeto.furos, calc.poligono, escala, areaMm), [projeto.furos, calc.poligono, escala, areaMm]);
  const conferencia = projeto.furos.some((f) => f.perf != null || f.desmonte != null) ? calc.conferencia : undefined;
  const vazio = validos.length === 0;

  const imagemProjeto = projeto.imagem;
  const alinhando = useFluxoImagem((s) => s.alinhar !== null);
  const exibida = useImagemExibivel(imagemProjeto?.caminho ?? null, imagemProjeto?.tipo ?? 'foto', projeto.fogo.fusoEpsg);
  const imagemSvg = useMemo(() => {
    if (!imagemProjeto || !exibida || !quadro.origem) return undefined;
    const mapa = mapeamentoDaImagem(imagemProjeto.tipo, imagemProjeto.pontosControle, exibida);
    if (!mapa) return undefined;
    return {
      href: exibida.href,
      transform: matrizSvg(mapa, quadro),
      opacidade: imagemProjeto.opacidade,
      largura: exibida.largura,
      altura: exibida.altura,
    };
  }, [imagemProjeto, exibida, quadro]);

  // Tamanho do quadro: o SVG se encaixa nele; a vista (zoom/arraste) é aplicada por cima.
  useEffect(() => {
    const el = quadroRef.current;
    if (!el) return;
    const medir = () => setTam({ w: el.clientWidth, h: el.clientHeight });
    medir();
    if (typeof ResizeObserver === 'undefined') return;
    const obs = new ResizeObserver(medir);
    obs.observe(el);
    return () => obs.disconnect();
  }, [vazio, alinhando]);

  // A roda precisa de ouvinte não passivo para impedir a rolagem da página.
  useEffect(() => {
    const el = quadroRef.current;
    if (!el) return;
    const aoRoda = (e: WheelEvent) => {
      e.preventDefault();
      const r = el.getBoundingClientRect();
      const fator = Math.exp(-e.deltaY * 0.0015);
      setVista((v) => zoomEm(v, fator, { x: e.clientX - r.left, y: e.clientY - r.top }));
    };
    el.addEventListener('wheel', aoRoda, { passive: false });
    return () => el.removeEventListener('wheel', aoRoda);
  }, [vazio, alinhando]);

  const fit = tam.w > 0 && tam.h > 0 ? ajuste(tam, areaMm).fit : PX_POR_MM_PADRAO;
  const pxPorMetro = (fit * vista.k * 1000) / escala;
  const barra = barraEscala(pxPorMetro, 110);
  const raioAlcaMm = RAIO_ALCA_PX / (fit * vista.k);

  const centro = () => ({ x: (tam.w || 0) / 2, y: (tam.h || 0) / 2 });
  const aoTeclar = (e: KeyboardEvent) => {
    const passo = 40;
    if (e.key === '+' || e.key === '=') setVista((v) => zoomEm(v, 1.25, centro()));
    else if (e.key === '-' || e.key === '_') setVista((v) => zoomEm(v, 1 / 1.25, centro()));
    else if (e.key === 'ArrowLeft') setVista((v) => arrastar(v, passo, 0));
    else if (e.key === 'ArrowRight') setVista((v) => arrastar(v, -passo, 0));
    else if (e.key === 'ArrowUp') setVista((v) => arrastar(v, 0, passo));
    else if (e.key === 'ArrowDown') setVista((v) => arrastar(v, 0, -passo));
    else return;
    e.preventDefault();
  };

  const aoPressionar = (e: PointerEvent) => {
    if (e.button !== 0) return;
    pan.current = { x: e.clientX, y: e.clientY };
    (e.currentTarget as Element).setPointerCapture?.(e.pointerId);
  };
  const aoMover = (e: PointerEvent) => {
    if (alca.current !== null) {
      const r = quadroRef.current!.getBoundingClientRect();
      const mm = pixelParaMm(vista, { x: e.clientX - r.left, y: e.clientY - r.top }, tam, areaMm);
      const utm = quadro.deSvg(mm);
      const i = alca.current;
      setRascunho((atual) => (atual ?? poligono).map((v, j) => (j === i ? utm : v)));
      return;
    }
    if (!pan.current) return;
    const dx = e.clientX - pan.current.x;
    const dy = e.clientY - pan.current.y;
    pan.current = { x: e.clientX, y: e.clientY };
    setVista((v) => arrastar(v, dx, dy));
  };
  const aoSoltar = () => {
    pan.current = null;
    if (alca.current !== null) {
      alca.current = null;
      // só grava se algum vértice realmente mudou (um clique na alça não vira polígono manual)
      const mudou = rascunho?.some((v, i) => v.norte !== calc.poligono[i]?.norte || v.leste !== calc.poligono[i]?.leste);
      if (rascunho && mudou) definirPoligono(rascunho, false);
      setRascunho(null);
    }
  };

  const alcas = (
    <g>
      {poligono.filter(furoValido).map((v, i) => {
        const c = quadro.paraSvg(v);
        return (
          <circle
            key={i}
            className="pm-mapa__alca"
            cx={c.x}
            cy={c.y}
            r={raioAlcaMm}
            strokeWidth={raioAlcaMm * 0.3}
            onPointerDown={(e) => {
              e.stopPropagation();
              if (e.button !== 0) return;
              alca.current = i;
              (e.currentTarget as Element).setPointerCapture?.(e.pointerId);
            }}
          />
        );
      })}
    </g>
  );

  return (
    <div className={compacto ? 'pm-mapa pm-mapa--compacto' : 'pm-mapa'}>
      <header className="pm-tela__cab">
        <h1>
          <small>1-3</small>Mapa
        </h1>
        <p>Arraste o mapa, use a roda para aproximar e puxe os vértices para ajustar o polígono.</p>
        <div className="pm-mapa__acoes">
          <Botao onClick={() => setVista(VISTA_INICIAL)}>Centralizar</Botao>
          <Botao
            onClick={() => definirPoligono([], true)}
            disabled={projeto.poligonoFogo.automatico}
          >
            Recalcular polígono
          </Botao>
          <BotoesImagem imagem={imagemProjeto} desabilitado={vazio} />
        </div>
      </header>

      {!alinhando && (
        <div className="pm-mapa__barra">
          <fieldset className="pm-mapa__camadas">
            <legend>Camadas</legend>
            {CAMADAS.map((c) => (
              <label key={c.id} className="pm-mapa__camada">
                <input
                  type="checkbox"
                  checked={ligadas[c.id]}
                  onChange={() => setLigadas((l) => ({ ...l, [c.id]: !l[c.id] }))}
                />
                {c.rotulo}
              </label>
            ))}
            <label className={imagemProjeto ? 'pm-mapa__camada' : 'pm-mapa__camada pm-mapa__camada--off'}>
              <input
                type="checkbox"
                checked={ligadas.imagem && !!imagemSvg}
                disabled={!imagemSvg}
                onChange={() => setLigadas((l) => ({ ...l, imagem: !l.imagem }))}
              />
              Imagem
            </label>
          </fieldset>
          {imagemProjeto && (
            <label className="pm-mapa__opacidade">
              Opacidade da imagem
              <input
                type="range"
                min={0}
                max={100}
                step={5}
                value={Math.round(imagemProjeto.opacidade * 100)}
                onChange={(e) => definirImagem({ ...imagemProjeto, opacidade: Number(e.target.value) / 100 })}
              />
              <output>{Math.round(imagemProjeto.opacidade * 100)}%</output>
            </label>
          )}
          {!vazio && (
            <p className="pm-mapa__dados">
              Escala 1:{escala} (A4) · Polígono {formatarArea(areaPoligono(poligono))}
            </p>
          )}
        </div>
      )}

      {vazio ? (
        <div className="pm-mapa__vazio">
          <p>Nenhum furo com coordenadas. Cole ou importe os furos na fase 1-2 Furos.</p>
          <Botao variante="primario" onClick={() => irPara('furos')}>
            Ir para Furos
          </Botao>
        </div>
      ) : alinhando ? (
        <AlinharFoto furos={projeto.furos} />
      ) : (
        <div
          ref={quadroRef}
          className="pm-mapa__quadro"
          tabIndex={0}
          aria-label="Mapa do fogo. Use + e − para aproximar e as setas para mover."
          onKeyDown={aoTeclar}
          onPointerDown={aoPressionar}
          onPointerMove={aoMover}
          onPointerUp={aoSoltar}
          onPointerCancel={aoSoltar}
        >
          <div className="pm-mapa__vista" style={{ transform: transformacao(vista) }}>
            <CroquiSvg
              furos={projeto.furos}
              tipos={calc.tipos}
              profundidades={calc.profundidades}
              poligono={poligono}
              poligonoQuadro={calc.poligono}
              escala={escala}
              areaMm={areaMm}
              estilo={estilo}
              imagem={ligadas.imagem ? imagemSvg : undefined}
              conferencia={conferencia}
              grade={ligadas.grade}
              legenda={ligadas.legenda}
              modo="tela"
              camadas={{ poligono: ligadas.poligono, furos: ligadas.furos, rotulos: ligadas.rotulos }}
              sobreposicao={ligadas.poligono ? alcas : undefined}
            />
          </div>
          <div className="pm-mapa__norte" aria-label="Norte para cima">
            <svg width="22" height="30" viewBox="0 0 22 30" aria-hidden="true" shapeRendering="crispEdges">
              <path d="M11 1 L19 22 L11 17 L3 22Z" fill="currentColor" />
            </svg>
            <b>N</b>
          </div>
          <div className="pm-mapa__escala" aria-label={`Escala gráfica: ${barra.metros} metros`}>
            <span className="pm-mapa__escala-barra" style={{ width: barra.px }} />
            <span>{barra.metros.toLocaleString('pt-BR')} m</span>
          </div>
        </div>
      )}
    </div>
  );
}
