export const ESCALAS = [100, 200, 250, 500, 750, 1000, 1250, 1500, 2000, 2500, 5000];
export type Folha = 'A4' | 'A3';
export type Orientacao = 'retrato' | 'paisagem';
export interface Layout {
  folha: Folha;
  orientacao: Orientacao;
  escala: number;
  areaUtilMm: { largura: number; altura: number };
  /** false quando nem a menor escala da lista (1:5000) comporta o fogo na folha; a escala fica em 1:5000 */
  cabe: boolean;
}

// Área útil em mm: margem de 10 mm e carimbo de 35 mm na base.
const AREAS: Record<Folha, Record<Orientacao, { largura: number; altura: number }>> = {
  A4: { retrato: { largura: 190, altura: 242 }, paisagem: { largura: 277, altura: 155 } },
  A3: { retrato: { largura: 277, altura: 365 }, paisagem: { largura: 400, altura: 242 } },
};

const FOLGA = 1.1;

export function escolherLayout(extensaoM: { largura: number; altura: number }, folha: Folha): Layout {
  const larguraM = extensaoM.largura * FOLGA;
  const alturaM = extensaoM.altura * FOLGA;
  const montar = (orientacao: Orientacao): Layout => {
    const area = AREAS[folha][orientacao];
    const ok = ESCALAS.find((e) => (larguraM * 1000) / e <= area.largura && (alturaM * 1000) / e <= area.altura);
    // não cabe: fica em 1:5000 e `cabe` é false (a tela Imprimir mostra o alerta)
    return { folha, orientacao, escala: ok ?? ESCALAS[ESCALAS.length - 1], areaUtilMm: area, cabe: ok !== undefined };
  };
  const retrato = montar('retrato');
  const paisagem = montar('paisagem');
  // a que cabe vence; entre as que cabem, a de menor escala (mais detalhe); empate: retrato
  if (retrato.cabe !== paisagem.cabe) return retrato.cabe ? retrato : paisagem;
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
