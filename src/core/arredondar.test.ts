import { describe, it, expect } from 'vitest';
import { arredondarExcel } from './arredondar';

describe('arredondarExcel', () => {
  it.each([
    [311.45 - 302 + 1, 1, 10.5],   // JS ingênuo dá 10.4
    [311.85 - 302 + 1, 1, 10.9],
    [312.15 - 302 + 1, 1, 11.2],   // JS ingênuo dá 11.1
    [-10.45, 1, -10.5],
    [2.5, 0, 3], [-2.5, 0, -3],
    [1.005, 2, 1.01],
    [-0.04, 1, 0],
    [-0.004, 2, 0],
  ])('arredondarExcel(%f, %i) = %f', (v, c, esperado) => expect(arredondarExcel(v, c)).toBe(esperado));
});
