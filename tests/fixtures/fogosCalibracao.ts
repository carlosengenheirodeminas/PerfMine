// Só para testes: os seis fogos da calibração visual do croqui (Tarefa 18), com o fogo (parâmetros) de cada um.
import { classificarFuro, profundidadeObjetiva } from '../../src/core/furos';
import type { Furo, ParametrosFogo, PontoUTM, Projeto } from '../../src/core/tipos';
import { folgaPadrao, poligonoAutomatico } from '../../src/geo/poligono';
import { fogoGabarito, furosGabarito } from '../../src/ui/croqui/gabaritoParaTeste';
import { gerarFogo } from './gerarFogo';
import filaJson from './fila-21-furos.json';
import malha60Json from './malha-4x6-60furos.json';

export interface CasoCalibracao {
  nome: string;
  furos: Furo[];
  fogo: ParametrosFogo;
}

type Fixture = { malha: { afastamento: number; espacamento: number }; furos: Furo[] };

const comMalha = (malha: { afastamento: number; espacamento: number }, cotaObjetiva: number): ParametrosFogo => ({
  ...fogoGabarito,
  cotaObjetiva,
  alturaBanco: 10,
  malha,
});

export function casosCalibracao(): CasoCalibracao[] {
  const fila = filaJson as Fixture;
  const malha60 = malha60Json as Fixture;
  return [
    { nome: 'gerarFogo(20, 3, 3,5)', furos: gerarFogo(20, 3, 3.5), fogo: comMalha({ afastamento: 3, espacamento: 3.5 }, 302) },
    { nome: 'gerarFogo(100, 4, 4,5)', furos: gerarFogo(100, 4, 4.5), fogo: comMalha({ afastamento: 4, espacamento: 4.5 }, 302) },
    { nome: 'gerarFogo(300, 5, 6)', furos: gerarFogo(300, 5, 6), fogo: comMalha({ afastamento: 5, espacamento: 6 }, 302) },
    { nome: 'gabarito (34 furos)', furos: furosGabarito, fogo: fogoGabarito },
    { nome: 'fila-21-furos', furos: fila.furos, fogo: comMalha(fila.malha, 759) },
    { nome: 'malha-4x6-60furos', furos: malha60.furos, fogo: comMalha(malha60.malha, 759) },
  ];
}

/** Tudo o que o PDF e o croqui precisam de um caso: projeto, tipos, profundidades e polígono automático. */
export function montarCaso(c: CasoCalibracao) {
  const projeto: Projeto = {
    versao: 2,
    fogo: c.fogo,
    furos: c.furos,
    poligonoFogo: { automatico: true, vertices: [] },
    croqui: { escalaFonte: 1 },
  };
  const poligono: PontoUTM[] = poligonoAutomatico(c.furos, folgaPadrao(c.fogo.malha));
  return {
    projeto,
    calc: {
      tipos: c.furos.map((f) => classificarFuro(f.nome)),
      profundidades: c.furos.map((f) => profundidadeObjetiva(f, c.fogo)),
      poligono,
    },
  };
}
