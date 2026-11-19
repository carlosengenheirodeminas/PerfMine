/** O arquivo pedido não existe mais no caminho informado (apagado ou movido). */
export class ArquivoNaoEncontrado extends Error {
  readonly caminho: string;
  constructor(caminho: string) {
    super(`O arquivo ${caminho} não foi encontrado. Ele foi apagado ou movido; abra-o pelo botão Abrir.`);
    this.name = 'ArquivoNaoEncontrado';
    this.caminho = caminho;
  }
}

/** Erro do Tauri/Windows para "arquivo ou pasta não existe": código 2 ou 3, que não muda com o idioma do Windows. */
export function indicaArquivoAusente(erro: unknown): boolean {
  const texto = erro instanceof Error ? erro.message : String(erro);
  return /os error (2|3)\b/i.test(texto) || /\b(ENOENT|no such file)\b/i.test(texto);
}
