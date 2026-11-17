import { describe, it, expect } from 'vitest';
import { gerarFogo } from '../../tests/fixtures/gerarFogo';
import { classificarFuro, profundidadeObjetiva } from '../core/furos';
import { fogoGabarito } from '../ui/croqui/gabaritoParaTeste';

describe('gerarFogo (fixture)', () => {
  it('é determinístico', () => {
    expect(gerarFogo(100, 4, 4.5)).toEqual(gerarFogo(100, 4, 4.5));
  });
  it('gera n furos com nomes únicos e começa em (8273100, 600200)', () => {
    const f = gerarFogo(300, 4, 4.5);
    expect(f).toHaveLength(300);
    expect(new Set(f.map((x) => x.nome)).size).toBe(300);
    expect(f[0].norte).toBe(8273100);
    expect(f[0].leste).toBe(600200);
    f.forEach((x) => {
      // RC (regularização na praça) fica no banco de cima: cota + altura do banco (10 m por padrão)
      const base = classificarFuro(x.nome) === 'regularizacao_praca' ? 322 : 312;
      expect(x.cota).toBeGreaterThanOrEqual(base - 0.6);
      expect(x.cota).toBeLessThanOrEqual(base + 0.6);
    });
  });
  it('todos os furos têm profundidade objetiva > 0 com cota objetiva 302 e banco de 10 m', () => {
    for (const [n, a, e] of [[20, 3, 3.5], [100, 4, 4.5], [300, 5, 6]] as const) {
      const fogo = { ...fogoGabarito, cotaObjetiva: 302, alturaBanco: 10 };
      const profs = gerarFogo(n, a, e).map((x) => profundidadeObjetiva(x, fogo));
      expect(profs.every((p) => p > 0)).toBe(true);
    }
  });
  it('altura do banco é parâmetro opcional (padrão 10)', () => {
    const rc = (alt?: number) => gerarFogo(100, 4, 4.5, alt).find((x) => x.nome === 'RC1')!.cota;
    expect(rc(15) - rc()).toBeCloseTo(5, 6);
  });
  it('os últimos 10% são E/RC/RB/A e os demais produção', () => {
    const f = gerarFogo(100, 4, 4.5);
    const tipos = f.map((x) => classificarFuro(x.nome));
    expect(tipos.slice(0, 90).every((t) => t === 'producao')).toBe(true);
    const fim = new Set(tipos.slice(90));
    expect([...fim].sort()).toEqual(['amortecimento', 'extra', 'regularizacao_pe', 'regularizacao_praca']);
  });
});
