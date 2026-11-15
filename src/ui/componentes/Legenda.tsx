import type { TipoFuro } from '../../core/tipos';
import { Painel } from './Painel';
import { SimboloTipo } from './SimboloTipo';
import './Legenda.css';

const PADROES: { nome: string; tipo: TipoFuro; rotulo: string; formula: string }[] = [
  { nome: '1, 2, 3…', tipo: 'producao', rotulo: 'Produção', formula: 'cota − cota objetiva + subfuração da produção' },
  { nome: 'E1, E2…', tipo: 'extra', rotulo: 'Extra', formula: 'cota − cota objetiva + subfuração da produção' },
  { nome: 'RC1, RC2…', tipo: 'regularizacao_praca', rotulo: 'Regularização na praça', formula: 'cota − (cota objetiva + altura do banco)' },
  { nome: 'RB1, RB2…', tipo: 'regularizacao_pe', rotulo: 'Regularização no pé do banco', formula: 'cota − cota objetiva' },
  { nome: 'A1, A2…', tipo: 'amortecimento', rotulo: 'Amortecimento', formula: 'cota − cota objetiva + subfuração do amortecimento' },
];

/** Explica os nomes aceitos. Aberta com a grade vazia; fechada quando já há furos. */
export function LegendaNomes({ aberta }: { aberta: boolean }) {
  return (
    <Painel titulo="Nomes dos furos" grupo="legenda" className="pm-legenda">
      <details open={aberta} className="pm-legenda__detalhes">
        <summary>Como o nome define o tipo</summary>
        <ul className="pm-legenda__lista">
          {PADROES.map((p) => (
            <li key={p.nome}>
              <SimboloTipo tipo={p.tipo} />
              <div>
                <b>{p.nome}</b> <span className="pm-legenda__tipo">{p.rotulo}</span>
                <span className="pm-legenda__formula">{p.formula}</span>
              </div>
            </li>
          ))}
        </ul>
        <p className="pm-legenda__nota">
          Maiúsculas e espaços não importam (rc 1 = RC1). Outros nomes, como F-01, contam como produção e aparecem como aviso.
        </p>
      </details>
    </Painel>
  );
}
