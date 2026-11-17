/** Inclinação para a tela: "15°" se inteira, "12,5°" se não; "—" quando não é número. Só apresentação. */
export function formatarInclinacao(graus: number): string {
  if (!Number.isFinite(graus)) return '—';
  return `${graus.toLocaleString('pt-BR', { minimumFractionDigits: 0, maximumFractionDigits: 1 })}°`;
}
