/** Tamanhos do desenho do croqui. Fontes em pontos; símbolo e afastamento em milímetros de papel. */
export interface EstiloCroqui {
  fonteNomePt: number;
  fonteProfPt: number;
  raioSimboloMm: number;
  afastamentoRotuloMm: number;
}

// Calibrado na Tarefa 18 (docs/design/calibracao-croqui.md): maior conjunto, com fontes >= 7 pt, sem sobreposição
// nos seis fogos de teste (20, 100 e 300 furos, gabarito e as duas malhas reais) na escala que o layout escolhe em A4.
export const ESTILO_PADRAO: EstiloCroqui = {
  fonteNomePt: 8.5,
  fonteProfPt: 8.5,
  raioSimboloMm: 0.9,
  afastamentoRotuloMm: 0.8,
};

/** Ajuste fino (`croqui.escalaFonte`): escala fontes e afastamento; o símbolo não muda. */
export function estiloComEscala(e: EstiloCroqui, escalaFonte: number): EstiloCroqui {
  return {
    ...e,
    fonteNomePt: e.fonteNomePt * escalaFonte,
    fonteProfPt: e.fonteProfPt * escalaFonte,
    afastamentoRotuloMm: e.afastamentoRotuloMm * escalaFonte,
  };
}
