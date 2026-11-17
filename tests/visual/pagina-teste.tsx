// Página só para os testes visuais (Playwright): desenha o CroquiSvg em escala de impressão (1 mm = 1 mm de CSS)
// e expõe funções para varrer estilos e gerar PDFs no navegador real, com canvas e medição de texto verdadeiros.
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { analisarGeoTiff, mapeamentoGeoTiff } from '../../src/ui/mapa/imagem';
import { CroquiSvg } from '../../src/ui/croqui/CroquiSvg';
import { ESTILO_PADRAO } from '../../src/ui/croqui/estiloCroqui';
import type { EstiloCroqui } from '../../src/ui/croqui/estiloCroqui';
import { layoutDoCroqui, sobreposicoesDoCroqui } from '../../src/ui/croqui/quadro';
import { rasterParaExibicao } from '../../src/geo/geotiff';
import { gerarPdfCroqui, imagemEmCinza } from '../../src/saidas/pdfCroqui';
import { casosCalibracao, montarCaso } from '../fixtures/fogosCalibracao';

const casos = casosCalibracao();
const raiz = createRoot(document.getElementById('quadro')!);

export interface PedidoDesenho {
  caso: number;
  estilo?: Partial<EstiloCroqui>;
  folha?: 'A4' | 'A3';
}

function desenhar({ caso, estilo, folha = 'A4' }: PedidoDesenho) {
  const c = casos[caso];
  const { calc } = montarCaso(c);
  const layout = layoutDoCroqui(c.furos, calc.poligono, folha);
  const est = { ...ESTILO_PADRAO, ...estilo };
  const quadro = document.getElementById('quadro')!;
  quadro.style.width = `${layout.areaUtilMm.largura}mm`;
  quadro.style.height = `${layout.areaUtilMm.altura}mm`;
  flushSync(() => {
    raiz.render(
      <CroquiSvg
        furos={c.furos}
        tipos={calc.tipos}
        profundidades={calc.profundidades}
        poligono={calc.poligono}
        escala={layout.escala}
        areaMm={layout.areaUtilMm}
        estilo={est}
        grade
        legenda
        modo="impressao"
      />,
    );
  });
  return {
    nome: c.nome,
    escala: layout.escala,
    orientacao: layout.orientacao,
    area: layout.areaUtilMm,
    sobreposicoes: sobreposicoesDoCroqui(c.furos, calc.poligono, calc.profundidades, layout.escala, layout.areaUtilMm, est),
  };
}

/** Sobreposições de cada estilo em cada fogo (sem desenhar): é a mesma conta do desenho. */
function varrer(estilos: EstiloCroqui[]) {
  const pre = casos.map((c) => {
    const { calc } = montarCaso(c);
    return { c, calc, layout: layoutDoCroqui(c.furos, calc.poligono, 'A4') };
  });
  return {
    fogos: pre.map((p) => ({ nome: p.c.nome, escala: p.layout.escala, orientacao: p.layout.orientacao, furos: p.c.furos.length })),
    linhas: estilos.map((e) => ({
      estilo: e,
      sobreposicoes: pre.map((p) => sobreposicoesDoCroqui(p.c.furos, p.calc.poligono, p.calc.profundidades, p.layout.escala, p.layout.areaUtilMm, e)),
    })),
  };
}

function base64(doc: { output(tipo: 'datauristring'): string }) {
  return doc.output('datauristring').split('base64,')[1];
}

async function pdf(caso: number, folha: 'A4' | 'A3') {
  const { projeto, calc } = montarCaso(casos[caso]);
  const r = await gerarPdfCroqui(projeto, calc, { fundo: 'branco', folha });
  return { base64: base64(r.doc), paginas: r.doc.getNumberOfPages(), escala: r.layout.escala, sobreposicoes: r.sobreposicoes };
}

/** Fogo da malha de 60 furos sobre o ortomosaico sintético (GeoTIFF em EPSG 31981), fundo em tons de cinza. */
async function pdfComImagem(folha: 'A4' | 'A3') {
  const caso = casos.findIndex((c) => c.nome.startsWith('malha-4x6'));
  const { projeto, calc } = montarCaso(casos[caso]);
  const resposta = await fetch('/tests/fixtures/drone/ortomosaico_fogo60_EPSG31981_reduzido.tif');
  const bytes = await resposta.arrayBuffer();
  const analise = await analisarGeoTiff(bytes, 31981);
  if (analise.situacao !== 'ok') throw new Error(analise.mensagem);
  const raster = await rasterParaExibicao(bytes);
  const canvas = document.createElement('canvas');
  canvas.width = raster.width;
  canvas.height = raster.height;
  canvas.getContext('2d')!.putImageData(raster, 0, 0);
  const imagemDataUrl = canvas.toDataURL('image/png');
  const mapeamentoImagem = mapeamentoGeoTiff(analise.info, raster.width, raster.height);
  const r = await gerarPdfCroqui(projeto, calc, { fundo: 'imagem', folha, imagemDataUrl, mapeamentoImagem });
  return { base64: base64(r.doc), paginas: r.doc.getNumberOfPages(), escala: r.layout.escala, sobreposicoes: r.sobreposicoes };
}

/** Converte o ortomosaico para cinza e devolve a maior diferença entre canais R, G e B (0 = cinza puro). */
async function diferencaMaximaCanais() {
  const bytes = await (await fetch('/tests/fixtures/drone/ortomosaico_fogo60_EPSG31981_reduzido.tif')).arrayBuffer();
  const raster = await rasterParaExibicao(bytes);
  const origem = document.createElement('canvas');
  origem.width = raster.width;
  origem.height = raster.height;
  origem.getContext('2d')!.putImageData(raster, 0, 0);
  const cinza = await imagemEmCinza(origem.toDataURL('image/png'));
  const img = new Image();
  await new Promise<void>((ok) => {
    img.onload = () => ok();
    img.src = cinza;
  });
  const c = document.createElement('canvas');
  c.width = img.naturalWidth;
  c.height = img.naturalHeight;
  const ctx = c.getContext('2d')!;
  ctx.drawImage(img, 0, 0);
  const d = ctx.getImageData(0, 0, c.width, c.height).data;
  let maior = 0;
  let colorido = 0;
  for (let i = 0; i < d.length; i += 4) {
    const m = Math.max(Math.abs(d[i] - d[i + 1]), Math.abs(d[i + 1] - d[i + 2]), Math.abs(d[i] - d[i + 2]));
    if (m > maior) maior = m;
    if (Math.abs(raster.data[i] - raster.data[i + 1]) > 20) colorido++;
  }
  return { maior, pixelsColoridosNaOrigem: colorido, lado: Math.max(c.width, c.height) };
}

/** Largura real (mm) de cada rótulo, medida pelo navegador, contra a caixa que o posicionador reservou. */
function medirRotulos() {
  const textos = [...document.querySelectorAll<SVGTextElement>('text[data-rotulo]')];
  const excessos: { texto: string; real: number; caixa: number }[] = [];
  for (const t of textos) {
    const [, , w] = (t.getAttribute('data-rotulo') ?? '0 0 0 0').split(' ').map(Number);
    const real = t.getComputedTextLength();
    if (real > w * 1.005 + 0.01) excessos.push({ texto: t.textContent ?? '', real, caixa: w });
  }
  const tamanhos = textos.map((t) => parseFloat(t.getAttribute('font-size') ?? '0') * (72 / 25.4));
  return { total: textos.length, excessos, menorFontePt: tamanhos.length ? Math.min(...tamanhos) : 0 };
}

const api = { estiloPadrao: () => ESTILO_PADRAO, desenhar, varrer, pdf, pdfComImagem, medirRotulos, diferencaMaximaCanais };
(window as unknown as { croqui: typeof api }).croqui = api;
document.title = 'pronto';
