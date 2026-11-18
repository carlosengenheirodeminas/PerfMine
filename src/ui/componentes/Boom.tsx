import { useEffect, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import { Explosao } from '../pixel/Explosao';
import './Boom.css';

/** Tempo total em cena; a animação (1,2 s) termina antes e o componente se desmonta sozinho. */
export const DURACAO_BOOM_MS = 1300;

type Cor = 'l' | 'r' | 'c' | 'y';

/**
 * Fragmentos do desmonte, saindo do furo no topo da bancada (grade de 96 x 64 unidades).
 * [x, y, largura, altura, cor, dx, subida, queda]: o fragmento sobe até `subida`,
 * vai até `dx` e cai até `queda` (unidades da grade; negativo = para cima).
 */
const FRAGMENTOS: readonly [number, number, number, number, Cor, number, number, number][] = [
  [44, 40, 4, 4, 'l', -30, -26, 6],
  [48, 40, 3, 3, 'r', -18, -34, 4],
  [50, 40, 5, 5, 'r', 8, -38, 10],
  [46, 40, 3, 3, 'y', 22, -30, 2],
  [52, 40, 4, 4, 'l', 34, -22, 8],
  [42, 40, 3, 3, 'c', -40, -16, 14],
  [54, 40, 3, 3, 'y', 42, -12, 12],
  [47, 40, 6, 5, 'r', -8, -30, 8],
  [45, 40, 3, 3, 'y', -24, -40, 0],
  [51, 40, 3, 3, 'c', 16, -44, -2],
  [49, 40, 4, 4, 'l', 28, -36, 4],
  [43, 40, 4, 3, 'r', -36, -30, 10],
  [50, 40, 2, 2, 'y', 4, -46, -4],
  [47, 40, 2, 2, 'c', -12, -44, -6],
  [53, 40, 5, 4, 'l', 38, -26, 14],
  [41, 40, 2, 2, 'y', -44, -6, 16],
];

/** Nuvens de poeira: [x, y] do centro; cada uma é um cacho de 3 quadrados. */
const POEIRAS: readonly [number, number][] = [
  [32, 38],
  [48, 30],
  [64, 38],
];

function Cena() {
  return (
    <svg className="pm-boom__cena" viewBox="0 0 96 64" shapeRendering="crispEdges" focusable="false">
      {/* bancada: crista de laterita, face de rocha, estratos e o furo carregado */}
      <rect className="pm-boom__k" x="15" y="41" width="66" height="23" />
      <rect className="pm-boom__r" x="16" y="45" width="64" height="19" />
      <rect className="pm-boom__c" x="16" y="52" width="26" height="1" />
      <rect className="pm-boom__c" x="52" y="52" width="28" height="1" />
      <rect className="pm-boom__c" x="16" y="59" width="40" height="1" />
      <rect className="pm-boom__c" x="64" y="59" width="16" height="1" />
      <rect className="pm-boom__l" x="16" y="42" width="64" height="3" />
      <rect className="pm-boom__k" x="46" y="42" width="4" height="4" />

      {POEIRAS.map(([x, y], i) => (
        <g key={i} className="pm-boom__poeira" style={{ ['--i' as string]: i, transformOrigin: `${x}px ${y}px` } as CSSProperties}>
          <rect className="pm-boom__c" x={x - 5} y={y - 1} width="10" height="5" />
          <rect className="pm-boom__d" x={x - 3} y={y - 4} width="7" height="4" />
          <rect className="pm-boom__c" x={x - 1} y={y - 6} width="4" height="3" />
        </g>
      ))}

      {FRAGMENTOS.map(([x, y, w, h, cor, dx, py, fy], i) => (
        <g
          key={i}
          className="pm-boom__frag"
          style={{ ['--dx' as string]: `${dx}px`, ['--py' as string]: `${py}px`, ['--fy' as string]: `${fy}px`, ['--i' as string]: i } as CSSProperties}
        >
          {w >= 3 && <rect className="pm-boom__k" x={x - 1} y={y - 1} width={w + 2} height={h + 2} />}
          <rect className={`pm-boom__${cor}`} x={x} y={y} width={w} height={h} />
        </g>
      ))}

      {/* clarão da carga: cruz de pepita com miolo branco */}
      <g className="pm-boom__clarao" style={{ transformOrigin: '48px 40px' }}>
        <rect className="pm-boom__y" x="36" y="38" width="24" height="4" />
        <rect className="pm-boom__y" x="46" y="26" width="4" height="28" />
        <rect className="pm-boom__y" x="40" y="32" width="4" height="4" />
        <rect className="pm-boom__y" x="52" y="32" width="4" height="4" />
        <rect className="pm-boom__y" x="40" y="44" width="4" height="4" />
        <rect className="pm-boom__y" x="52" y="44" width="4" height="4" />
        <rect className="pm-boom__w" x="45" y="37" width="6" height="6" />
      </g>
    </svg>
  );
}

/**
 * Comemoração do "fogo pronto": desmonte de rocha em pixel art (fragmentos de rocha e laterita, pepitas e poeira
 * saindo de uma bancada). Decorativa e sem captura de ponteiro; some sozinha em DURACAO_BOOM_MS.
 * `disparo` é um contador: cada aumento dispara de novo. Com prefers-reduced-motion mostra só um quadro parado.
 */
export function Boom({ disparo }: { disparo: number }) {
  const anterior = useRef(disparo);
  const [cena, setCena] = useState<{ chave: number; animacao: 'movimento' | 'parada' } | null>(null);

  useEffect(() => {
    if (disparo === anterior.current) return;
    anterior.current = disparo;
    const reduzido = typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    setCena({ chave: disparo, animacao: reduzido ? 'parada' : 'movimento' });
    const prazo = setTimeout(() => setCena(null), DURACAO_BOOM_MS);
    return () => clearTimeout(prazo);
  }, [disparo]);

  if (!cena) return null;
  return (
    <div key={cena.chave} className="pm-boom" aria-hidden="true" data-animacao={cena.animacao}>
      <div className="pm-boom__palco">
        <Cena />
        <div className="pm-boom__texto">
          <Explosao escala={8} />
        </div>
      </div>
    </div>
  );
}
