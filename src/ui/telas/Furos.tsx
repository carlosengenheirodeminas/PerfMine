import { useEffect, useMemo, useState } from 'react';
import { importarPlanilha, limparFuros } from '../acoesFuros';
import { Botao } from '../componentes/Botao';
import { GradeFuros, idCelula } from '../componentes/GradeFuros';
import { Painel } from '../componentes/Painel';
import { PainelTotais, textoFuros } from '../componentes/PainelTotais';
import { useCalculos, useEstado } from '../estado';
import './DadosFogo.css';
import './Furos.css';

function irParaLinha(linha: number) {
  const campo = document.getElementById(idCelula('nome', linha));
  if (!campo) return;
  campo.scrollIntoView?.({ block: 'center' });
  campo.focus();
}

function PainelProblemas() {
  const { problemas } = useCalculos();
  // erros primeiro, depois avisos; dentro de cada nível, a ordem das linhas
  const ordenados = useMemo(
    () => [...problemas].sort((a, b) => Number(b.nivel === 'erro') - Number(a.nivel === 'erro') || a.linha - b.linha),
    [problemas],
  );
  const erros = problemas.filter((p) => p.nivel === 'erro').length;
  const avisos = problemas.length - erros;
  const resumo = [
    erros > 0 && `${erros} ${erros === 1 ? 'erro' : 'erros'}`,
    avisos > 0 && `${avisos} ${avisos === 1 ? 'aviso' : 'avisos'}`,
  ]
    .filter(Boolean)
    .join(', ');

  return (
    <Painel titulo="Problemas" detalhe={resumo || undefined} grupo="problemas" className="pm-problemas">
      {ordenados.length === 0 ? (
        <p className="pm-problemas__limpo">Nenhum problema nos furos.</p>
      ) : (
        <ul className="pm-problemas__lista">
          {ordenados.map((p, i) => (
            <li key={i} className={`pm-problema pm-problema--${p.nivel}`}>
              <button type="button" onClick={() => irParaLinha(p.linha)}>
                <span className="pm-problema__nivel">{p.nivel === 'erro' ? 'Erro' : 'Aviso'}</span>
                <span className="pm-problema__texto">{p.mensagem}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </Painel>
  );
}

export function Furos() {
  const total = useEstado((s) => s.projeto.furos.length);
  const [pisca, setPisca] = useState(0);

  // Com a grade vazia, o foco já fica nela: Ctrl+V cola direto.
  useEffect(() => {
    if (useEstado.getState().projeto.furos.length === 0) document.getElementById('pm-furos-grade')?.focus();
  }, []);

  const importar = async () => {
    if ((await importarPlanilha()) > 0) setPisca((n) => n + 1);
  };

  return (
    <div className="pm-furos">
      <header className="pm-tela__cab">
        <h1>
          <small>1-2</small>Furos
        </h1>
        <p>Cole do Excel ou importe um arquivo. O tipo e a profundidade objetiva aparecem na hora.</p>
        <div className="pm-furos__acoes">
          <Botao onClick={() => void importar()}>Importar CSV/Excel</Botao>
          <Botao onClick={() => void limparFuros()} disabled={total === 0}>
            Limpar furos
          </Botao>
        </div>
      </header>

      <div className="pm-furos__corpo">
        <Painel titulo="Lista de furos" detalhe={textoFuros(total)} grupo="furos" className="pm-furos__painel">
          <GradeFuros />
        </Painel>
        <div className="pm-furos__lado">
          <PainelTotais pisca={pisca} />
          <PainelProblemas />
        </div>
      </div>
    </div>
  );
}
