import type { ComponentProps } from 'react';
import './Botao.css';

export type VarianteBotao = 'primario' | 'secundario' | 'perigo';

type Props = ComponentProps<'button'> & { variante?: VarianteBotao };

export function Botao({ variante = 'secundario', type = 'button', className, ...resto }: Props) {
  const classes = ['pm-botao', `pm-botao--${variante}`, className].filter(Boolean).join(' ');
  return <button type={type} className={classes} {...resto} />;
}
