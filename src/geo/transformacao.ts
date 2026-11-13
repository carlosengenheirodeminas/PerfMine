import type { PontoControle, PontoUTM } from '../core/tipos';

/** leste = a·u − b·v + tx ; norte = b·u + a·v + ty ; u = px, v = −py (y da imagem cresce para baixo). */
export interface Semelhanca { a: number; b: number; tx: number; ty: number }
export interface ResultadoAjuste { transformacao: Semelhanca; rms: number | null; residuos: number[] }

const EPS = 1e-12;

export function pixelParaUTM(t: Semelhanca, px: number, py: number): PontoUTM {
  const u = px;
  const v = -py;
  return { leste: t.a * u - t.b * v + t.tx, norte: t.b * u + t.a * v + t.ty };
}

export function utmParaPixel(t: Semelhanca, p: PontoUTM): { px: number; py: number } {
  const det = t.a * t.a + t.b * t.b;
  const dl = p.leste - t.tx;
  const dn = p.norte - t.ty;
  const u = (t.a * dl + t.b * dn) / det;
  const v = (t.a * dn - t.b * dl) / det;
  return { px: u, py: -v };
}

export function escalaMetrosPorPixel(t: Semelhanca): number {
  return Math.hypot(t.a, t.b);
}

export function ajustarSemelhanca(pontos: PontoControle[]): ResultadoAjuste {
  const n = pontos.length;
  if (n < 2) {
    throw new Error('São necessários pelo menos 2 pontos de controle. Marque mais um ponto na foto.');
  }

  const uc = pontos.reduce((s, p) => s + p.px, 0) / n;
  const vc = pontos.reduce((s, p) => s - p.py, 0) / n;
  const ec = pontos.reduce((s, p) => s + p.leste, 0) / n;
  const nc = pontos.reduce((s, p) => s + p.norte, 0) / n;

  let suu = 0;
  let see = 0;
  let sa = 0;
  let sb = 0;
  for (const p of pontos) {
    const u = p.px - uc;
    const v = -p.py - vc;
    const e = p.leste - ec;
    const no = p.norte - nc;
    suu += u * u + v * v;
    see += e * e + no * no;
    sa += u * e + v * no;
    sb += u * no - v * e;
  }

  if (suu < EPS) {
    throw new Error('Os pontos de controle estão no mesmo lugar da foto. Marque pontos afastados entre si.');
  }
  if (see < EPS) {
    throw new Error('Os pontos de controle têm as mesmas coordenadas. Associe furos diferentes a cada ponto.');
  }

  const a = sa / suu;
  const b = sb / suu;
  const transformacao: Semelhanca = {
    a,
    b,
    tx: ec - (a * uc - b * vc),
    ty: nc - (b * uc + a * vc),
  };

  const residuos = pontos.map((p) => {
    const q = pixelParaUTM(transformacao, p.px, p.py);
    return Math.hypot(q.leste - p.leste, q.norte - p.norte);
  });
  const rms = n >= 3 ? Math.sqrt(residuos.reduce((s, r) => s + r * r, 0) / n) : null;

  return { transformacao, rms, residuos };
}
