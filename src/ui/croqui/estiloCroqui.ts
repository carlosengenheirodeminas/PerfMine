/** Tamanhos do desenho do croqui. Fontes em pontos; símbolo e afastamento em milímetros de papel. */
export interface EstiloCroqui {
  fonteNomePt: number;
  fonteProfPt: number;
  raioSimboloMm: number;
  afastamentoRotuloMm: number;
}

// Valores iniciais; a Tarefa 18 calibra com fogos de 20, 100 e 300 furos.
export const ESTILO_PADRAO: EstiloCroqui = {
  fonteNomePt: 8,
  fonteProfPt: 7,
  raioSimboloMm: 1.2,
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
