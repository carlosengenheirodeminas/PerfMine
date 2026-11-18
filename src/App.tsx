import { useEffect } from 'react';
import { arquivoInicial } from './plataforma/arquivos';
import { abrirFogo } from './ui/acoes';
import { Casca } from './ui/Casca';
import { useEstado } from './ui/estado';
import type { Tela } from './ui/estado';
import { DadosFogo } from './ui/telas/DadosFogo';
import { Furos } from './ui/telas/Furos';
import { Imprimir } from './ui/telas/Imprimir';
import { Inicio } from './ui/telas/Inicio';
import { Mapa } from './ui/telas/Mapa';
import { Medicao } from './ui/telas/Medicao';

function TelaAtual({ tela }: { tela: Tela }) {
  if (tela === 'inicio') return <Inicio />;
  if (tela === 'dados') return <DadosFogo />;
  if (tela === 'furos') return <Furos />;
  if (tela === 'mapa') return <Mapa />;
  if (tela === 'medicao') return <Medicao />;
  return <Imprimir />;
}

function App() {
  const tela = useEstado((s) => s.tela);

  // Duplo clique em um .perf: o Windows entrega o caminho ao abrir o app.
  useEffect(() => {
    arquivoInicial()
      .then((caminho) => (caminho ? abrirFogo(caminho) : undefined))
      .catch(() => undefined);
  }, []);

  return (
    <Casca>
      <TelaAtual tela={tela} />
    </Casca>
  );
}

export default App
