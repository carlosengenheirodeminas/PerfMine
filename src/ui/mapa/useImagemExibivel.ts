import { useEffect, useState } from 'react';
import type { Epsg } from '../../core/tipos';
import { ErroImagem, prepararImagem } from './carregarArquivo';
import type { ImagemExibivel } from './carregarArquivo';
import { avisarImagemAusente, avisarProblemaGeoTiff } from './fluxoImagem';
import { useMensagens } from '../mensagens';

/**
 * Carrega a imagem do `caminho` e devolve o Blob URL pronto. Revoga o URL quando o caminho muda ou a tela sai.
 * `caminho` null = nada a carregar. Falhas viram mensagem (imagem ausente, fuso diferente) e o resultado fica null.
 */
export function useImagemExibivel(caminho: string | null, tipo: 'geotiff' | 'foto', epsgFogo: Epsg): ImagemExibivel | null {
  return useImagemExibivelComMotivo(caminho, tipo, epsgFogo).imagem;
}

/** Igual a `useImagemExibivel`, e também devolve o motivo (texto pronto) quando a imagem não pôde ser aberta. */
export function useImagemExibivelComMotivo(
  caminho: string | null,
  tipo: 'geotiff' | 'foto',
  epsgFogo: Epsg,
): { imagem: ImagemExibivel | null; motivo: string | null } {
  const [pronta, setPronta] = useState<{ chave: string; imagem: ImagemExibivel } | null>(null);
  const [falha, setFalha] = useState<{ chave: string; motivo: string } | null>(null);
  const chave = caminho ? `${tipo}|${epsgFogo}|${caminho}` : null;

  useEffect(() => {
    if (!caminho || !chave) return;
    let ativo = true;
    let href: string | null = null;
    prepararImagem(caminho, tipo, epsgFogo).then(
      (imagem) => {
        if (!ativo) {
          URL.revokeObjectURL(imagem.href);
          return;
        }
        href = imagem.href;
        setFalha(null);
        setPronta({ chave, imagem });
      },
      (e: unknown) => {
        if (!ativo) return;
        if (e instanceof ErroImagem && e.motivo === 'ausente') {
          setFalha({ chave, motivo: e.message });
          avisarImagemAusente(caminho);
        } else if (e instanceof ErroImagem) {
          setFalha({ chave, motivo: e.message });
          avisarProblemaGeoTiff(caminho, e.message);
        } else {
          const texto = `Não foi possível abrir a imagem ${caminho}: ${e instanceof Error ? e.message : String(e)}`;
          setFalha({ chave, motivo: texto });
          useMensagens.getState().avisar({ tipo: 'erro', texto });
        }
      },
    );
    return () => {
      ativo = false;
      if (href) URL.revokeObjectURL(href);
    };
  }, [caminho, tipo, epsgFogo, chave]);

  return {
    imagem: pronta && pronta.chave === chave ? pronta.imagem : null,
    motivo: falha && falha.chave === chave ? falha.motivo : null,
  };
}
