// Só para testes: gera uma malha em quincôncio (pé de galinha) determinística.
import type { Furo } from '../../src/core/tipos';

function prng(semente: number) {
  let s = semente >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * n furos; os últimos 10% recebem nomes E/RC/RB/A em ciclo (E1, RC1, RB1, A1, E2...).
 * Cotas: todos os furos ficam em 312 ± 0,6 m (cota objetiva de teste: 302 m), exceto os RC, que ficam no banco
 * de cima: 312 + alturaBanco ± 0,6. Assim RC = cota - (cotaObjetiva + alturaBanco) também dá profundidade > 0.
 */
export function gerarFogo(n: number, afastamento: number, espacamento: number, alturaBanco = 10): Furo[] {
  const rnd = prng(20261112);
  const porFileira = Math.max(1, Math.ceil(Math.sqrt(n * 1.5)));
  const nEspeciais = Math.floor(n * 0.1);
  const ciclo = ['E', 'RC', 'RB', 'A'];
  const contadores: Record<string, number> = { E: 0, RC: 0, RB: 0, A: 0 };
  const furos: Furo[] = [];
  for (let i = 0; i < n; i++) {
    const fileira = Math.floor(i / porFileira);
    const col = i % porFileira;
    const deslocamento = fileira % 2 === 1 ? espacamento / 2 : 0;
    let nome: string;
    if (i >= n - nEspeciais) {
      const prefixo = ciclo[(i - (n - nEspeciais)) % 4];
      contadores[prefixo]++;
      nome = `${prefixo}${contadores[prefixo]}`;
    } else {
      nome = String(i + 1);
    }
    const cotaBase = nome.startsWith('RC') ? 312 + alturaBanco : 312;
    furos.push({
      nome,
      norte: 8273100 + fileira * afastamento,
      leste: 600200 + col * espacamento + deslocamento,
      cota: Math.round((cotaBase + (rnd() * 2 - 1) * 0.6) * 1000) / 1000,
    });
  }
  return furos;
}
