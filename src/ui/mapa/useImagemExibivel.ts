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
  const [pronta, setPronta] = useState<{ chave: string; imagem: ImagemExibivel } | null>(null);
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
        setPronta({ chave, imagem });
      },
      (e: unknown) => {
        if (!ativo) return;
        if (e instanceof ErroImagem && e.motivo === 'ausente') avisarImagemAusente(caminho);
        else if (e instanceof ErroImagem) avisarProblemaGeoTiff(caminho, e.message);
        else {
          useMensagens.getState().avisar({
            tipo: 'erro',
            texto: `Não foi possível abrir a imagem ${caminho}: ${e instanceof Error ? e.message : String(e)}`,
          });
        }
      },
    );
    return () => {
      ativo = false;
      if (href) URL.revokeObjectURL(href);
    };
  }, [caminho, tipo, epsgFogo, chave]);

  return pronta && pronta.chave === chave ? pronta.imagem : null;
}
