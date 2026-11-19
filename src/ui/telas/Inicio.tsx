import { useEffect, useRef, useState } from 'react';
import { lerPreferencias } from '../../plataforma/arquivos';
import { abrirFogo, novoFogo } from '../acoes';
import { Botao } from '../componentes/Botao';
import { Painel } from '../componentes/Painel';
import { Pepita } from '../pixel';
import './Inicio.css';

function nomeDoArquivo(caminho: string): string {
  return caminho.split(/[\\/]/).pop() ?? caminho;
}

export function Inicio() {
  const [recentes, setRecentes] = useState<string[]>([]);

  const ativo = useRef(true);
  const recarregar = () =>
    lerPreferencias()
      .then((p) => ativo.current && setRecentes(p.recentes))
      .catch(() => undefined);

  useEffect(() => {
    ativo.current = true;
    void recarregar();
    return () => {
      ativo.current = false;
    };
  }, []);

  // Fogo apagado ou movido sai da lista de recentes: relê depois de tentar abrir.
  const abrirRecente = async (caminho: string) => {
    await abrirFogo(caminho);
    void recarregar();
  };

  return (
    <div className="pm-inicio">
      <header className="pm-inicio__cab">
        <h1>Planeje a perfuração do fogo</h1>
        <p>Cadastre os furos, confira a medição de campo e gere o croqui e o relatório em PDF.</p>
      </header>

      <div className="pm-inicio__acoes">
        <Botao variante="primario" onClick={() => void novoFogo()}>
          Novo fogo
        </Botao>
        <Botao onClick={() => void abrirFogo()}>Abrir fogo…</Botao>
      </div>

      <Painel titulo="Fogos recentes" detalhe={recentes.length > 0 ? `${recentes.length}` : undefined}>
        {recentes.length === 0 ? (
          <p className="pm-inicio__vazio">Nenhum fogo aberto ainda. Crie um novo fogo ou abra um arquivo .perf.</p>
        ) : (
          <ul className="pm-inicio__lista">
            {recentes.map((caminho) => (
              <li key={caminho}>
                <button type="button" className="pm-inicio__item" onClick={() => void abrirRecente(caminho)}>
                  <Pepita escala={2} />
                  <span className="pm-inicio__nome">{nomeDoArquivo(caminho)}</span>
                  <span className="pm-inicio__caminho">{caminho}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </Painel>
    </div>
  );
}
