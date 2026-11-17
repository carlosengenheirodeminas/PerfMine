import { useId } from 'react';
import type { ComponentProps } from 'react';
import './Campo.css';

type Props = ComponentProps<'input'> & {
  rotulo: string;
  /** Unidade exibida ao lado do campo, por exemplo "m". */
  unidade?: string;
  /** Mensagem de erro: diz o que houve e como corrigir. */
  erro?: string;
  /** Observação que não impede de continuar (aviso) ou aponta um problema vindo do cálculo (erro). Escrita sempre com o nível. */
  nota?: { nivel: 'erro' | 'aviso'; texto: string };
};

export function Campo({ rotulo, unidade, erro, nota, id, className, ...resto }: Props) {
  const idGerado = useId();
  const idCampo = id ?? idGerado;
  const idErro = `${idCampo}-erro`;
  const idNota = `${idCampo}-nota`;
  return (
    <div className={['pm-campo', className].filter(Boolean).join(' ')}>
      <label htmlFor={idCampo} className="pm-campo__rotulo">
        {rotulo}
      </label>
      <div className="pm-campo__linha">
        <input
          {...resto}
          id={idCampo}
          className="pm-campo__entrada"
          aria-invalid={erro ? true : undefined}
          aria-describedby={erro ? idErro : nota ? idNota : resto['aria-describedby']}
        />
        {unidade && <span className="pm-campo__unidade">{unidade}</span>}
      </div>
      {erro && (
        <p id={idErro} className="pm-campo__erro">
          {erro}
        </p>
      )}
      {!erro && nota && (
        <p id={idNota} className={`pm-campo__nota pm-campo__nota--${nota.nivel}`}>
          <b>{nota.nivel === 'erro' ? 'Erro:' : 'Aviso:'}</b> {nota.texto}
        </p>
      )}
    </div>
  );
}
