import { create } from 'zustand';

export interface Mensagem {
  tipo: 'info' | 'erro';
  texto: string;
  /** Botão opcional ao lado do texto (ex.: "Localizar imagem…"). */
  acao?: { rotulo: string; aoClicar: () => void | Promise<void> };
}

interface EstadoMensagem {
  mensagem: Mensagem | null;
  avisar(m: Mensagem): void;
  limpar(): void;
}

/** Informações somem sozinhas; erros ficam até serem fechados. */
export const PRAZO_INFO_MS = 6000;

let prazo: ReturnType<typeof setTimeout> | undefined;

/** Área de mensagens da casca: resultado de salvar, abrir e importar. */
export const useMensagens = create<EstadoMensagem>((set, get) => ({
  mensagem: null,
  avisar: (mensagem) => {
    clearTimeout(prazo);
    set({ mensagem });
    if (mensagem.tipo === 'info') {
      prazo = setTimeout(() => {
        if (get().mensagem === mensagem) set({ mensagem: null });
      }, PRAZO_INFO_MS);
    }
  },
  limpar: () => {
    clearTimeout(prazo);
    set({ mensagem: null });
  },
}));
