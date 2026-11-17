import { describe, it, expect } from 'vitest';
import { gerarFogo } from '../../tests/fixtures/gerarFogo';
import { classificarFuro } from '../core/furos';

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
    f.forEach((x) => { expect(x.cota).toBeGreaterThanOrEqual(311.4); expect(x.cota).toBeLessThanOrEqual(312.6); });
  });
  it('os últimos 10% são E/RC/RB/A e os demais produção', () => {
    const f = gerarFogo(100, 4, 4.5);
    const tipos = f.map((x) => classificarFuro(x.nome));
    expect(tipos.slice(0, 90).every((t) => t === 'producao')).toBe(true);
    const fim = new Set(tipos.slice(90));
    expect([...fim].sort()).toEqual(['amortecimento', 'extra', 'regularizacao_pe', 'regularizacao_praca']);
  });
});
