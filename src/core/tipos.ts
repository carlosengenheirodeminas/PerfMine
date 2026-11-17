export type TipoFuro = 'producao' | 'extra' | 'regularizacao_praca' | 'regularizacao_pe' | 'amortecimento';
export type Epsg = 31980 | 31981 | 31982;
export interface PontoUTM { norte: number; leste: number }
export interface Furo { nome: string; norte: number; leste: number; cota: number; perf?: number | null; desmonte?: number | null }
export interface ParametrosFogo {
  numero: string; poligono: string; dataMarcacao: string; litologia: string; operador: string; turno: string;
  fusoEpsg: Epsg; cotaObjetiva: number; alturaBanco: number;
  malha: { afastamento: number; espacamento: number };
  producao: { diametroPol: number; subfuracao: number; inclinacao: number };
  amortecimento: { diametroPol: number; subfuracao: number; espacamento: number; inclinacao: number };
  regularizacao: { inclinacao: number };
  tolerancia: number;
}
export interface PontoControle { px: number; py: number; norte: number; leste: number; furo?: string }
export interface Projeto {
  versao: 2; fogo: ParametrosFogo; furos: Furo[];
  poligonoFogo: { automatico: boolean; vertices: PontoUTM[] };
  imagem?: { caminho: string; tipo: 'geotiff' | 'foto'; pontosControle?: PontoControle[]; opacidade: number };
  croqui: { escalaFonte: number };
}
