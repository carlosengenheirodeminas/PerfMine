import { create } from 'zustand';

export interface Mensagem {
  tipo: 'info' | 'erro';
  texto: string;
}

interface EstadoMensagem {
  mensagem: Mensagem | null;
  avisar(m: Mensagem): void;
  limpar(): void;
}

/** Área de mensagens da casca: resultado de salvar e abrir. */
export const useMensagens = create<EstadoMensagem>((set) => ({
  mensagem: null,
  avisar: (mensagem) => set({ mensagem }),
  limpar: () => set({ mensagem: null }),
}));
