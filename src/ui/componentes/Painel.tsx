import { useId } from 'react';
import type { ComponentProps, ReactNode } from 'react';
import './Painel.css';

export type GrupoPainel =
  | 'identificacao'
  | 'cotas'
  | 'producao'
  | 'regularizacao'
  | 'amortecimento'
  | 'conferencia'
  | 'furos'
  | 'totais'
  | 'problemas'
  | 'legenda';

type Props = Omit<ComponentProps<'section'>, 'title'> & {
  titulo: string;
  /** Texto menor ao lado do título, por exemplo "28 furos". */
  detalhe?: ReactNode;
  /** Cor da faixa do título: cada grupo de dados tem a sua. */
  grupo?: GrupoPainel;
};

export function Painel({ titulo, detalhe, grupo, className, children, ...resto }: Props) {
  const idTitulo = useId();
  return (
    <section
      aria-labelledby={idTitulo}
      className={['pm-painel', grupo && `pm-painel--${grupo}`, className].filter(Boolean).join(' ')}
      {...resto}
    >
      <h2 id={idTitulo} className="pm-painel__titulo">
        {titulo}
        {detalhe !== undefined && <span className="pm-painel__detalhe">{detalhe}</span>}
      </h2>
      {children}
    </section>
  );
}
