/** Paleta dos sprites (mesmos hex dos tokens; atributos SVG não resolvem var()). */
export const PALETA: Record<string, string> = {
  k: '#2B1D17', // contorno
  l: '#B5462B', // laterita
  y: '#F2C14E', // pepita
  r: '#6B5A4E', // rocha
  c: '#A08C7A', // rocha clara
  w: '#FFFFFF',
  b: '#CDEBF8', // sombra de nuvem
  g: '#8A8A8A',
};

export type SpriteProps = {
  /** Fator inteiro de ampliação (1 pixel do sprite = `escala` pixels de tela). */
  escala?: number;
};

type Props = SpriteProps & { mapa: readonly string[] };

/** Desenha um mapa de caracteres (um por pixel) como SVG com bordas nítidas. */
export function Sprite({ mapa, escala = 4 }: Props) {
  const altura = mapa.length;
  const largura = mapa[0].length;
  const retangulos: { x: number; y: number; w: number; cor: string; contorno: boolean }[] = [];
  mapa.forEach((linha, y) => {
    let x = 0;
    while (x < linha.length) {
      const ch = linha[x];
      const cor = PALETA[ch];
      if (!cor) {
        x++;
        continue;
      }
      let fim = x + 1;
      while (fim < linha.length && linha[fim] === ch) fim++;
      retangulos.push({ x, y, w: fim - x, cor, contorno: ch === 'k' });
      x = fim;
    }
  });
  return (
    <svg
      width={largura * escala}
      height={altura * escala}
      viewBox={`0 0 ${largura} ${altura}`}
      shapeRendering="crispEdges"
      aria-hidden="true"
      focusable="false"
      style={{ display: 'block' }}
    >
      {retangulos.map((r, i) => (
        <rect key={i} x={r.x} y={r.y} width={r.w} height={1} fill={r.cor} style={r.contorno ? { fill: 'var(--cor-sprite-contorno, ' + r.cor + ')' } : undefined} />
      ))}
    </svg>
  );
}
