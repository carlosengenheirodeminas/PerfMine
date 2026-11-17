import { describe, expect, it } from 'vitest';
import { formatarInclinacao } from './formatos';

describe('formatarInclinacao', () => {
  it('inteira sem casa decimal', () => {
    expect(formatarInclinacao(15)).toBe('15°');
    expect(formatarInclinacao(0)).toBe('0°');
  });
  it('não inteira com uma casa e vírgula', () => {
    expect(formatarInclinacao(12.5)).toBe('12,5°');
    expect(formatarInclinacao(12.34)).toBe('12,3°');
  });
  it('NaN e infinito viram traço', () => {
    expect(formatarInclinacao(NaN)).toBe('—');
    expect(formatarInclinacao(Infinity)).toBe('—');
  });
});
