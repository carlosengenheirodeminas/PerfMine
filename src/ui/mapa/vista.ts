/** Vista do mapa na tela: deslocamento em pixels (x, y) e zoom k, aplicados como translate(x, y) scale(k). */
export interface Vista {
  x: number;
  y: number;
  k: number;
}

export const VISTA_INICIAL: Vista = { x: 0, y: 0, k: 1 };
export const ZOOM_MIN = 0.5;
export const ZOOM_MAX = 40;

const limitar = (k: number) => Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, k));

/** Multiplica o zoom por `fator` mantendo parado o ponto `p` (em pixels do quadro). */
export function zoomEm(v: Vista, fator: number, p: { x: number; y: number }): Vista {
  const k = limitar(v.k * fator);
  const r = k / v.k;
  return { x: p.x - (p.x - v.x) * r, y: p.y - (p.y - v.y) * r, k };
}

export function arrastar(v: Vista, dx: number, dy: number): Vista {
  return { ...v, x: v.x + dx, y: v.y + dy };
}

export const transformacao = (v: Vista) => `translate(${v.x}px, ${v.y}px) scale(${v.k})`;

const NUMEROS_REDONDOS = [1, 2, 5];

/** Comprimento redondo (1, 2, 5 x 10^n metros) cuja barra fica mais perto de `alvoPx` pixels. */
export function barraEscala(pxPorMetro: number, alvoPx: number): { metros: number; px: number } {
  const alvoM = alvoPx / pxPorMetro;
  const dec = Math.pow(10, Math.floor(Math.log10(alvoM)));
  const candidatos = [...NUMEROS_REDONDOS, 10].map((n) => n * dec);
  const metros = candidatos.reduce((a, b) => (Math.abs(b - alvoM) < Math.abs(a - alvoM) ? b : a));
  return { metros, px: metros * pxPorMetro };
}

export interface Tamanho {
  w: number;
  h: number;
}

/** O SVG preenche o quadro e o desenho cabe inteiro (meet): pixels por mm e a folga de centralização. */
export function ajuste(tam: Tamanho, area: { largura: number; altura: number }) {
  const fit = Math.min(tam.w / area.largura, tam.h / area.altura);
  return { fit, offX: (tam.w - area.largura * fit) / 2, offY: (tam.h - area.altura * fit) / 2 };
}

/** Ponto em pixels do quadro (já sem o deslocamento do elemento) -> milímetros do SVG, desfazendo a vista. */
export function pixelParaMm(
  v: Vista,
  p: { x: number; y: number },
  tam: Tamanho,
  area: { largura: number; altura: number },
): { x: number; y: number } {
  const { fit, offX, offY } = ajuste(tam, area);
  return { x: ((p.x - v.x) / v.k - offX) / fit, y: ((p.y - v.y) / v.k - offY) / fit };
}
