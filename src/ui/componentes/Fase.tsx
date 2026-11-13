import type { ComponentProps } from 'react';
import { Estrela } from '../pixel/Estrela';
import './Fase.css';

type Props = ComponentProps<'button'> & {
  /** Número da fase no formato "1-2". */
  numero: string;
  titulo: string;
  concluida?: boolean;
  ativa?: boolean;
};

export function Fase({ numero, titulo, concluida, ativa, type = 'button', className, ...resto }: Props) {
  return (
    <button
      type={type}
      aria-current={ativa ? 'step' : undefined}
      className={['pm-fase', className].filter(Boolean).join(' ')}
      {...resto}
    >
      <span className="pm-fase__numero">{numero}</span>
      <span className="pm-fase__titulo">{titulo}</span>
      {concluida && (
        <span className="pm-fase__estrela" role="img" aria-label="concluída">
          <Estrela escala={2} />
        </span>
      )}
    </button>
  );
}
