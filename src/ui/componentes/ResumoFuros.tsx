import { areaPoligono } from '../../geo/poligono';
import { useCalculos } from '../estado';
import { nf, textoFuros } from './PainelTotais';
import './ResumoFuros.css';

export type Sobreposto = 'problemas' | 'legenda' | null;

/** Id do painel sobreposto: os dois botões controlam o mesmo elemento. */
export const ID_SOBREPOSTO = 'pm-furos-sobreposto';

/** Id do botão que abre cada painel (para devolver o foco ao fechar). */
export const idGatilho = (qual: Exclude<Sobreposto, null>) => `pm-resumo-${qual}`;

interface Props {
  aberto: Sobreposto;
  aoAlternar: (qual: Exclude<Sobreposto, null>) => void;
}

/** Linha única para janelas pequenas: totais em texto, e botões que abrem Problemas e Legenda por cima da grade. */
export function ResumoFuros({ aberto, aoAlternar }: Props) {
  const { totais, poligono, problemas } = useCalculos();
  const area = areaPoligono(poligono);
  const erros = problemas.filter((p) => p.nivel === 'erro').length;
  const avisos = problemas.length - erros;
  const partes = [
    textoFuros(totais.totalFuros),
    Number.isFinite(totais.perfuracaoTotalM) ? `${nf(totais.perfuracaoTotalM, 1, 2)} m` : null,
    area > 0 ? `${nf(area, 0, 0)} m²` : null,
  ].filter(Boolean);
  return (
    <div role="group" aria-label="Resumo dos furos" className="pm-resumo">
      <span className="pm-resumo__totais">{partes.join(' · ')}</span>
      <button
        type="button"
        id={idGatilho('problemas')}
        className={`pm-resumo__botao${erros > 0 ? ' pm-resumo__botao--erro' : ''}`}
        aria-expanded={aberto === 'problemas'}
        aria-controls={ID_SOBREPOSTO}
        onClick={() => aoAlternar('problemas')}
      >
        {erros} {erros === 1 ? 'erro' : 'erros'} · {avisos} {avisos === 1 ? 'aviso' : 'avisos'}
      </button>
      <button
        type="button"
        id={idGatilho('legenda')}
        className="pm-resumo__botao"
        aria-expanded={aberto === 'legenda'}
        aria-controls={ID_SOBREPOSTO}
        onClick={() => aoAlternar('legenda')}>
        Nomes dos furos
      </button>
    </div>
  );
}
