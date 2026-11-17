import type { Furo, PontoControle, Projeto } from '../../core/tipos';
import { Botao } from '../componentes/Botao';
import { useEstado } from '../estado';
import { OPACIDADE_PADRAO, carregarImagemNova, removerImagem, usarComoFoto, useFluxoImagem } from './fluxoImagem';
import { ModoAlinhamento } from './ModoAlinhamento';
import { useImagemExibivel } from './useImagemExibivel';

type ImagemDoProjeto = NonNullable<Projeto['imagem']>;

/** Botões da imagem de drone na tela Mapa. A lógica fica em fluxoImagem.ts. */
export function BotoesImagem({ imagem, desabilitado }: { imagem?: ImagemDoProjeto; desabilitado: boolean }) {
  return (
    <>
      <Botao onClick={() => void carregarImagemNova()} disabled={desabilitado}>
        Carregar imagem…
      </Botao>
      {imagem?.tipo === 'foto' && (
        <Botao onClick={() => usarComoFoto(imagem.caminho, imagem.pontosControle)}>Realinhar foto</Botao>
      )}
      {imagem && (
        <Botao variante="perigo" onClick={() => void removerImagem()}>
          Remover imagem
        </Botao>
      )}
    </>
  );
}

/** Abre a foto escolhida no modo de alinhamento e, ao aplicar, grava a imagem no projeto. */
export function AlinharFoto({ furos }: { furos: Furo[] }) {
  const alinhar = useFluxoImagem((s) => s.alinhar);
  const fechar = useFluxoImagem((s) => s.fechar);
  const definirImagem = useEstado((s) => s.definirImagem);
  const opacidadeAtual = useEstado((s) => s.projeto.imagem?.opacidade);
  const epsg = useEstado((s) => s.projeto.fogo.fusoEpsg);
  const foto = useImagemExibivel(alinhar?.caminho ?? null, 'foto', epsg);
  if (!alinhar) return null;

  const aplicar = (pontosControle: PontoControle[]) => {
    definirImagem({ caminho: alinhar.caminho, tipo: 'foto', pontosControle, opacidade: opacidadeAtual ?? OPACIDADE_PADRAO });
    fechar();
  };

  if (!foto) {
    return (
      <div className="pm-alinha__carregando">
        <p role="status">Abrindo a foto…</p>
        <Botao onClick={fechar}>Cancelar</Botao>
      </div>
    );
  }
  return (
    <ModoAlinhamento
      href={foto.href}
      largura={foto.largura}
      altura={foto.altura}
      furos={furos}
      pontosIniciais={alinhar.pontos}
      aoAplicar={aplicar}
      aoCancelar={fechar}
    />
  );
}
