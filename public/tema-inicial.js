// Cópia mínima de temaInicial()/aplicarTema() (src/ui/tema/tema.ts), sem módulos, para rodar antes da primeira pintura.
// Mantenha a chave igual a CHAVE_TEMA.
try {
  if (localStorage.getItem('perfmine.tema') === 'escuro') document.documentElement.dataset.tema = 'escuro';
} catch (e) {
  // armazenamento bloqueado: abre no tema claro
}
