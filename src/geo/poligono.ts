import type { PontoUTM } from '../core/tipos';

// Eixos: x = leste, y = norte. "Anti-horário" é neste referencial.

const TOLERANCIA_BORDA_M = 1e-9;

function produtoVetorial(o: PontoUTM, a: PontoUTM, b: PontoUTM): number {
  // Diferenças relativas a `o`: evita perda de precisão com UTM (~8e6 / ~6e5).
  return (a.leste - o.leste) * (b.norte - o.norte) - (a.norte - o.norte) * (b.leste - o.leste);
}

/** Envoltória convexa (monotone chain), anti-horária, sem pontos repetidos nem colineares. */
export function envoltoriaConvexa(pts: PontoUTM[]): PontoUTM[] {
  const ordenados = [...pts].sort((a, b) => a.leste - b.leste || a.norte - b.norte);
  const unicos = ordenados.filter(
    (q, i) => i === 0 || q.leste !== ordenados[i - 1].leste || q.norte !== ordenados[i - 1].norte,
  );
  if (unicos.length <= 2) return unicos.map((q) => ({ ...q }));

  const montar = (lista: PontoUTM[]): PontoUTM[] => {
    const cadeia: PontoUTM[] = [];
    for (const q of lista) {
      while (cadeia.length >= 2 && produtoVetorial(cadeia[cadeia.length - 2], cadeia[cadeia.length - 1], q) <= 0) {
        cadeia.pop();
      }
      cadeia.push(q);
    }
    cadeia.pop();
    return cadeia;
  };

  const inferior = montar(unicos);
  const superior = montar([...unicos].reverse());
  const casco = [...inferior, ...superior];
  // Todos colineares: as duas cadeias dão os mesmos dois extremos.
  if (casco.length <= 2) return [unicos[0], unicos[unicos.length - 1]].map((q) => ({ ...q }));
  return casco.map((q) => ({ ...q }));
}

/** Folga padrão do polígono automático: 0,5 × max(afastamento, espaçamento). */
export function folgaPadrao(malha: { afastamento: number; espacamento: number }): number {
  return 0.5 * Math.max(malha.afastamento, malha.espacamento);
}

/** Polígono do fogo: cada furo vira um octógono de apótema `folga`; devolve a envoltória convexa deles. */
export function poligonoAutomatico(furos: PontoUTM[], folga: number): PontoUTM[] {
  if (furos.length === 0) return [];
  const r = folga / Math.cos(Math.PI / 8);
  const pontos: PontoUTM[] = [];
  for (const f of furos) {
    for (let k = 0; k < 8; k++) {
      const teta = (k * Math.PI) / 4;
      pontos.push({ leste: f.leste + r * Math.cos(teta), norte: f.norte + r * Math.sin(teta) });
    }
  }
  return envoltoriaConvexa(pontos);
}

/** Área pela fórmula de Gauss (shoelace), valor absoluto, em m². */
export function areaPoligono(v: PontoUTM[]): number {
  if (v.length < 3) return 0;
  const o = v[0];
  let soma = 0;
  for (let i = 0; i < v.length; i++) {
    const a = v[i];
    const b = v[(i + 1) % v.length];
    soma += (a.leste - o.leste) * (b.norte - o.norte) - (b.leste - o.leste) * (a.norte - o.norte);
  }
  return Math.abs(soma) / 2;
}

function distanciaAoSegmento(p: PontoUTM, a: PontoUTM, b: PontoUTM): number {
  const dx = b.leste - a.leste;
  const dy = b.norte - a.norte;
  const px = p.leste - a.leste;
  const py = p.norte - a.norte;
  const comp2 = dx * dx + dy * dy;
  const t = comp2 === 0 ? 0 : Math.max(0, Math.min(1, (px * dx + py * dy) / comp2));
  return Math.hypot(px - t * dx, py - t * dy);
}

/** Ponto dentro de polígono qualquer (par-ímpar). Borda e vértice contam como dentro. */
export function pontoDentro(p: PontoUTM, v: PontoUTM[]): boolean {
  if (v.length < 3) return false;
  for (let i = 0; i < v.length; i++) {
    if (distanciaAoSegmento(p, v[i], v[(i + 1) % v.length]) <= TOLERANCIA_BORDA_M) return true;
  }
  let dentro = false;
  for (let i = 0, j = v.length - 1; i < v.length; j = i++) {
    const a = v[i];
    const b = v[j];
    if (a.norte > p.norte !== b.norte > p.norte) {
      const xCruz = a.leste + ((p.norte - a.norte) * (b.leste - a.leste)) / (b.norte - a.norte);
      if (p.leste < xCruz) dentro = !dentro;
    }
  }
  return dentro;
}
