export const ESCALAS = [100, 200, 250, 500, 750, 1000, 1250, 1500, 2000, 2500, 5000];
export type Folha = 'A4' | 'A3';
export type Orientacao = 'retrato' | 'paisagem';
export interface Layout { folha: Folha; orientacao: Orientacao; escala: number; areaUtilMm: { largura: number; altura: number } }

// Área útil em mm: margem de 10 mm e carimbo de 35 mm na base.
const AREAS: Record<Folha, Record<Orientacao, { largura: number; altura: number }>> = {
  A4: { retrato: { largura: 190, altura: 242 }, paisagem: { largura: 277, altura: 155 } },
  A3: { retrato: { largura: 277, altura: 365 }, paisagem: { largura: 400, altura: 242 } },
};

const FOLGA = 1.1;

export function escolherLayout(extensaoM: { largura: number; altura: number }, folha: Folha): Layout {
  const larguraM = extensaoM.largura * FOLGA;
  const alturaM = extensaoM.altura * FOLGA;
  const escalaPara = (area: { largura: number; altura: number }): number => {
    const ok = ESCALAS.find((e) => (larguraM * 1000) / e <= area.largura && (alturaM * 1000) / e <= area.altura);
    return ok ?? ESCALAS[ESCALAS.length - 1]; // não cabe: a tela Imprimir avisa
  };
  const retrato: Layout = { folha, orientacao: 'retrato', escala: escalaPara(AREAS[folha].retrato), areaUtilMm: AREAS[folha].retrato };
  const paisagem: Layout = { folha, orientacao: 'paisagem', escala: escalaPara(AREAS[folha].paisagem), areaUtilMm: AREAS[folha].paisagem };
  return paisagem.escala < retrato.escala ? paisagem : retrato;
}

const MANTISSAS = [1, 2, 2.5, 5];

/**
 * Passo da grade UTM (m): o menor da sequência 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000... (1-2-2,5-5 × 10^k)
 * que deixa a extensão com no máximo 8 linhas. Vale para qualquer extensão; inválida (≤ 0, NaN, infinita) -> 5.
 */
export function passoGrade(extensaoM: number): number {
  if (!Number.isFinite(extensaoM) || extensaoM <= 0) return 5;
  for (let k = 0; k < 20; k++) {
    for (const m of MANTISSAS) {
      const p = m * 10 ** k;
      if (p >= 5 && extensaoM / p <= 8) return p;
    }
  }
  return 5 * 10 ** 19;
}
