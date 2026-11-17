// Só para testes: monta os furos e o fogo do gabarito (calculado pelas fórmulas originais do Excel).
import gabarito from '../../../tests/fixtures/gabarito-fogo-1234.json';
import { profundidadeObjetiva, classificarFuro } from '../../core/furos';
import type { Furo, ParametrosFogo } from '../../core/tipos';

export const fogoGabarito: ParametrosFogo = {
  numero: String(gabarito.fogo.numero),
  poligono: gabarito.fogo.poligono,
  dataMarcacao: gabarito.fogo.dataMarcacao,
  litologia: '',
  operador: '',
  turno: '',
  fusoEpsg: gabarito.fogo.fusoEpsg as ParametrosFogo['fusoEpsg'],
  cotaObjetiva: gabarito.fogo.cotaObjetiva,
  alturaBanco: gabarito.fogo.alturaBanco,
  malha: gabarito.fogo.malha,
  producao: { ...gabarito.fogo.producao, inclinacao: 0 },
  amortecimento: { ...gabarito.fogo.amortecimento, inclinacao: 0 },
  regularizacao: { inclinacao: 0 },
  tolerancia: 0.5,
};

export const furosGabarito: Furo[] = gabarito.furos.map((f) => ({
  nome: String(f.furo),
  norte: f.norte,
  leste: f.leste,
  cota: f.cota,
}));

export const tiposGabarito = furosGabarito.map((f) => classificarFuro(f.nome));
export const profundidadesGabarito = furosGabarito.map((f) => profundidadeObjetiva(f, fogoGabarito));
