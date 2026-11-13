import { ROTULO_STATUS } from '../../core/conferencia';
import type { StatusFuro } from '../../core/conferencia';
import './Selo.css';

const LETRA: Record<StatusFuro, string> = {
  ok: 'O',
  raso: 'R',
  profundo: 'P',
  nao_perfurado: 'X',
  fechado: 'F',
  nao_medido: '–',
};

export function Selo({ status }: { status: StatusFuro }) {
  const rotulo = ROTULO_STATUS[status];
  return (
    <span role="img" aria-label={`Status: ${rotulo}`} className={`pm-selo pm-selo--${status}`}>
      <span className="pm-selo__letra" aria-hidden="true">
        {LETRA[status]}
      </span>
      <span className="pm-selo__texto" aria-hidden="true">
        {rotulo}
      </span>
    </span>
  );
}
