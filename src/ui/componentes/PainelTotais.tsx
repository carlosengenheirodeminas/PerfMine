import { areaPoligono } from '../../geo/poligono';
import { useCalculos } from '../estado';
import { Pepita } from '../pixel';
import { Painel } from './Painel';
import './PainelTotais.css';

export const nf = (n: number, min: number, max: number) =>
  n.toLocaleString('pt-BR', { minimumFractionDigits: min, maximumFractionDigits: max });

export const textoFuros = (n: number) => `${n} ${n === 1 ? 'furo' : 'furos'}`;

/** `pisca` muda a cada importação: a chave nova reinicia o brilho das pepitas uma vez só. */
export function PainelTotais({ pisca }: { pisca: number }) {
  const { totais, poligono } = useCalculos();
  const area = areaPoligono(poligono);
  const itens: [string, number][] = [
    ['Produção', totais.producao],
    ['Extras', totais.extras],
    ['Regularização', totais.regularizacao],
    ['Amortecimento', totais.amortecimento],
  ];
  return (
    <Painel titulo="Totais" grupo="totais" className="pm-totais">
      <ul className="pm-totais__lista">
        {itens.map(([rotulo, n]) => (
          <li key={rotulo}>
            <span key={pisca} className={pisca > 0 ? 'pm-totais__pepita pm-totais__pepita--pisca' : 'pm-totais__pepita'}>
              <Pepita escala={2} />
            </span>
            {rotulo}
            <b>{n}</b>
          </li>
        ))}
      </ul>
      <dl className="pm-totais__resumo">
        <div>
          <dt>Total</dt>
          <dd>{textoFuros(totais.totalFuros)}</dd>
        </div>
        <div>
          <dt>Perfuração objetiva</dt>
          <dd>{Number.isFinite(totais.perfuracaoTotalM) ? `${nf(totais.perfuracaoTotalM, 1, 2)} m` : '—'}</dd>
        </div>
        <div>
          <dt>Área do fogo</dt>
          <dd>{area > 0 ? `${nf(area, 0, 0)} m²` : '—'}</dd>
        </div>
      </dl>
    </Painel>
  );
}
