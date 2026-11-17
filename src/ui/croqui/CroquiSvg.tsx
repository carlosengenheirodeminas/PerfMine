import type { ReactNode } from 'react';
import type { ResultadoConferencia, StatusFuro } from '../../core/conferencia';
import { ROTULO_TIPO } from '../../core/furos';
import type { Furo, PontoUTM, TipoFuro } from '../../core/tipos';
import { passoGrade } from '../../geo/escala';
import { FormaTipo } from '../componentes/SimboloTipo';
import type { EstiloCroqui } from './estiloCroqui';
import { calcularQuadro } from './quadro';
import { alturaTextoMm, extensaoFuros, furoValido, posicionarRotulos } from './rotulos';
import './croqui.css';

export interface CroquiProps {
  furos: Furo[];
  tipos: TipoFuro[];
  profundidades: number[];
  poligono: PontoUTM[];
  escala: number;
  areaMm: { largura: number; altura: number };
  estilo: EstiloCroqui;
  conferencia?: ResultadoConferencia[];
  /** Camada de fundo (Tarefa 15): o `transform` já vem calculado em milímetros do SVG. */
  imagem?: { href: string; transform: string; opacidade: number; largura?: number; altura?: number };
  grade: boolean;
  legenda: boolean;
  /** 'tela' usa classes ligadas aos tokens do tema; 'impressao' usa só preto e branco explícitos (PDF). */
  modo: 'tela' | 'impressao';
  /** Camadas que a tela Mapa liga e desliga; tudo ligado por padrão. */
  camadas?: { poligono?: boolean; furos?: boolean; rotulos?: boolean };
  /** Polígono que define o enquadramento (centralização); padrão: `poligono`. A tela Mapa passa o polígono já gravado
   *  para o desenho não deslizar enquanto um vértice é arrastado. */
  poligonoQuadro?: PontoUTM[];
  /** Desenhado por cima de tudo, no mesmo sistema de milímetros do SVG (alças do polígono, por exemplo). */
  sobreposicao?: ReactNode;
}

const TIPOS: TipoFuro[] = ['producao', 'extra', 'regularizacao_praca', 'regularizacao_pe', 'amortecimento'];

const LETRA_STATUS: Partial<Record<StatusFuro, string>> = {
  ok: 'O',
  raso: 'R',
  profundo: 'P',
  nao_perfurado: 'X',
  fechado: 'F',
};

const FONTE_IMPRESSAO = 'Helvetica, Arial, sans-serif';
const PRETO = '#000000';
const BRANCO = '#ffffff';

/** Teto de linhas da grade por eixo, para nenhuma entrada gerar milhares de elementos. */
const MAX_LINHAS_GRADE = 40;

const arred = (n: number) => parseFloat(n.toPrecision(7)); // só enxuga o texto do SVG; não é arredondamento de engenharia

/** Múltiplos de `passo` dentro de [a, b]. */
function multiplos(a: number, b: number, passo: number): number[] {
  const lista: number[] = [];
  for (let v = Math.ceil(a / passo) * passo; v <= b; v += passo) lista.push(v);
  return lista;
}

export function CroquiSvg(p: CroquiProps) {
  const { furos, tipos, profundidades, poligono, escala, areaMm, estilo, conferencia, imagem, modo } = p;
  const tela = modo === 'tela';
  const camadas = { poligono: true, furos: true, rotulos: true, ...p.camadas };
  const quadro = calcularQuadro(furos, p.poligonoQuadro ?? poligono, escala, areaMm);
  const { dx, dy } = quadro;

  // Cada elemento recebe a classe (tela) ou os atributos de cor explícitos (impressão).
  const cor = (classe: string, impressao: Record<string, string | number>) =>
    tela ? { className: classe } : impressao;
  const textoProps = (classe: string) =>
    tela ? { className: classe } : { fill: PRETO, fontFamily: FONTE_IMPRESSAO };

  const rotulos = camadas.rotulos
    ? posicionarRotulos(furos, profundidades, escala, estilo, { largura: areaMm.largura, altura: areaMm.altura, x: -dx, y: -dy })
    : [];
  const alturaNome = alturaTextoMm(estilo.fonteNomePt);
  const alturaProf = alturaTextoMm(estilo.fonteProfPt);

  const r = estilo.raioSimboloMm;
  const k = r / 5.5; // as formas ocupam ~11 unidades da caixa de 14

  // ---- grade UTM ----
  let grade: ReactNode = null;
  if (p.grade && quadro.origem) {
    // Mesma fonte do enquadramento (furos + p.poligonoQuadro ?? poligono): se o polígono estiver longe dos furos, a folha sai em
    // escala pequena e o passo precisa acompanhar. O teto garante poucas linhas, seja qual for a entrada.
    const ext = extensaoFuros([...furos.filter(furoValido), ...(p.poligonoQuadro ?? poligono).filter(furoValido)]);
    const janelaM = (Math.max(areaMm.largura, areaMm.altura) * escala) / 1000;
    let passo = passoGrade(Math.max(ext.largura, ext.altura, 1));
    if (janelaM / passo > MAX_LINHAS_GRADE) passo = passoGrade(janelaM);
    const noroeste = quadro.deSvg({ x: 0, y: 0 });
    const sudeste = quadro.deSvg({ x: areaMm.largura, y: areaMm.altura });
    const lestes = multiplos(noroeste.leste, sudeste.leste, passo);
    const nortes = multiplos(sudeste.norte, noroeste.norte, passo);
    const fonte = 2.2;
    const traco = { strokeWidth: 0.12 };
    grade = (
      <g {...cor('pm-croqui__grade', { stroke: PRETO, fill: 'none' })} {...traco}>
        {lestes.flatMap((l) =>
          nortes.map((n) => {
            const c = quadro.paraSvg({ leste: l, norte: n });
            return (
              <path key={`${l}-${n}`} d={`M${arred(c.x - 1.5)} ${arred(c.y)}H${arred(c.x + 1.5)}M${arred(c.x)} ${arred(c.y - 1.5)}V${arred(c.y + 1.5)}`} />
            );
          }),
        )}
        {lestes.map((l) => {
          const x = arred(quadro.paraSvg({ leste: l, norte: 0 }).x);
          return (
            <g key={`l${l}`}>
              <path d={`M${x} 0V2M${x} ${areaMm.altura - 2}V${areaMm.altura}`} />
              <text x={x} y={fonte + 2} textAnchor="middle" fontSize={fonte} stroke="none" {...textoProps('pm-croqui__grade-texto')}>
                {l.toLocaleString('pt-BR')}
              </text>
            </g>
          );
        })}
        {nortes.map((n) => {
          const y = arred(quadro.paraSvg({ leste: 0, norte: n }).y);
          return (
            <g key={`n${n}`}>
              <path d={`M0 ${y}H2M${areaMm.largura - 2} ${y}H${areaMm.largura}`} />
              <text x={2.4} y={arred(y - 0.5)} fontSize={fonte} stroke="none" {...textoProps('pm-croqui__grade-texto')}>
                {n.toLocaleString('pt-BR')}
              </text>
            </g>
          );
        })}
      </g>
    );
  }

  // ---- polígono ----
  const vertices = poligono.filter(furoValido).map((v) => quadro.paraSvg(v));
  const caminhoPoligono = vertices.length >= 2
    ? 'M' + vertices.map((v) => `${arred(v.x)} ${arred(v.y)}`).join('L') + 'Z'
    : '';

  // ---- legenda ----
  const linhaLegenda = 4.2;
  const larguraLegenda = 52;
  const alturaLegenda = TIPOS.length * linhaLegenda + 3;
  const legenda = p.legenda && (
    <g transform={`translate(${arred(areaMm.largura - larguraLegenda - 2)} ${arred(areaMm.altura - alturaLegenda - 2)})`}>
      <rect
        width={larguraLegenda}
        height={alturaLegenda}
        strokeWidth={0.25}
        {...cor('pm-croqui__legenda-caixa', { fill: BRANCO, stroke: PRETO })}
      />
      {TIPOS.map((t, i) => (
        <g key={t} transform={`translate(2 ${arred(1.5 + i * linhaLegenda)})`}>
          <g
            transform={`translate(${arred(1.5)} ${arred(1.5)}) scale(${arred(3 / 14)}) translate(-7 -7)`}
            {...(tela ? { className: 'pm-croqui__simbolo' } : {})}
          >
            <FormaTipo tipo={t} cor={tela ? 'currentColor' : PRETO} />
          </g>
          <text x={5} y={2.3} fontSize={2.6} {...textoProps('pm-croqui__texto')}>
            {ROTULO_TIPO[t]}
          </text>
        </g>
      ))}
    </g>
  );

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox={`0 0 ${areaMm.largura} ${areaMm.altura}`}
      {...(tela ? { className: 'pm-croqui', role: 'img', 'aria-label': 'Croqui de perfuração' } : { width: `${areaMm.largura}mm`, height: `${areaMm.altura}mm` })}
    >
      <rect width={areaMm.largura} height={areaMm.altura} {...cor('pm-croqui__fundo', { fill: BRANCO })} />
      {imagem && <image href={imagem.href} transform={imagem.transform} opacity={imagem.opacidade} width={imagem.largura} height={imagem.altura} />}
      {grade}
      {camadas.poligono && caminhoPoligono && (
        <path
          d={caminhoPoligono}
          fill="none"
          strokeWidth={0.35}
          strokeLinejoin="round"
          {...(tela ? { className: 'pm-croqui__poligono' } : { stroke: PRETO, strokeDasharray: '2 1' })}
        />
      )}
      <g transform={`translate(${arred(dx)} ${arred(dy)})`}>
        {camadas.furos &&
          furos.map((f, i) => {
            if (!furoValido(f)) return null;
            const c = quadro.origem ? quadro.paraSvg(f) : { x: 0, y: 0 };
            const status = conferencia?.[i]?.status;
            const letra = status ? LETRA_STATUS[status] : undefined;
            return (
              <g
                key={`${f.nome}-${i}`}
                data-furo={f.nome}
                transform={`translate(${arred(c.x - dx)} ${arred(c.y - dy)})`}
              >
                {tela && status && status !== 'nao_medido' && (
                  <circle r={arred(r * 1.45)} fill="none" strokeWidth={0.45} className={`pm-croqui__anel pm-croqui__anel--${status}`} />
                )}
                <g
                  transform={`scale(${arred(k)}) translate(-7 -7)`}
                  {...(tela ? { className: 'pm-croqui__simbolo' } : {})}
                >
                  <FormaTipo tipo={tipos[i]} cor={tela ? 'currentColor' : PRETO} />
                </g>
                {letra && (
                  <text
                    x={arred(r * 1.9)}
                    y={arred(r * 0.6)}
                    fontSize={arred(r * 1.6)}
                    fontWeight="bold"
                    {...textoProps('pm-croqui__status')}
                  >
                    {letra}
                  </text>
                )}
              </g>
            );
          })}
        {rotulos.map((l, i) => {
          const nome = l.tipo === 'nome';
          const h = nome ? alturaNome : alturaProf;
          return (
            <text
              key={`${l.furo}-${i}`}
              data-rotulo={`${arred(l.caixaMm.x)} ${arred(l.caixaMm.y)} ${arred(l.caixaMm.w)} ${arred(l.caixaMm.h)}`}
              x={arred(l.caixaMm.x + l.caixaMm.w / 2)}
              y={arred(l.caixaMm.y + h * 0.82)}
              textAnchor="middle"
              fontSize={arred(h)}
              fontWeight={nome ? 'bold' : 'normal'}
              {...textoProps('pm-croqui__rotulo')}
            >
              {l.texto}
            </text>
          );
        })}
      </g>
      {legenda}
      {p.sobreposicao}
    </svg>
  );
}
